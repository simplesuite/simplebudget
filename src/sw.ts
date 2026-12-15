/// <reference lib="webworker" />

import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';

declare let self: ServiceWorkerGlobalScope;

// =============================================================================
// Workbox Precaching
// =============================================================================

// The __WB_MANIFEST placeholder is replaced by vite-plugin-pwa at build time
// with the list of assets to precache.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Allow the app to trigger skipWaiting via postMessage
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// Claim clients immediately after activation so the new SW controls existing tabs
clientsClaim();

// =============================================================================
// Push Notification Handler
// =============================================================================

/**
 * Payload shape sent by the notification worker:
 * {
 *   title: string;
 *   body: string;
 *   icon?: string;
 *   tag?: string;
 *   data?: { url?: string };
 * }
 */
interface PushPayload {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
    data?: { url?: string };
}

self.addEventListener('push', (event: PushEvent) => {
    if (!event.data) return;

    let payload: PushPayload;
    try {
        payload = event.data.json() as PushPayload;
    } catch {
        // If it's not JSON, treat the text as the body
        payload = {
            title: 'simpleBudget',
            body: event.data.text(),
        };
    }

    const { title, body, icon, tag, data } = payload;

    const options: NotificationOptions = {
        body,
        icon: icon || '/android-chrome-192x192.png',
        tag: tag || 'simplebudget-push',
        data: data || {},
    };

    // waitUntil ensures the SW stays alive until the notification is shown
    event.waitUntil(self.registration.showNotification(title, options));
});

// =============================================================================
// Notification Click Handler
// =============================================================================

self.addEventListener('notificationclick', (event: NotificationEvent) => {
    event.notification.close();

    const origin = self.location.origin;
    const root = new URL('/', origin).href;
    let targetUrl = root;
    const requestedUrl = (event.notification.data as { url?: unknown })?.url;
    if (typeof requestedUrl === 'string') {
        try {
            const url = new URL(requestedUrl, origin);
            if (url.protocol === self.location.protocol && url.origin === origin) targetUrl = url.href;
        } catch {
            // Open the app root when the supplied URL is invalid.
        }
    }

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const client = windows.find(window => new URL(window.url).origin === origin);
        if (client) {
            const target = targetUrl === root ? client : await client.navigate(targetUrl);
            if (target) return target.focus();
        }
        return self.clients.openWindow(targetUrl);
    })());
});
