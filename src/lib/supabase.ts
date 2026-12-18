import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { validateBackendKey, validateBackendUrl } from "./backendConfig";

declare global {
    interface Window {
        __SUPABASE_CONFIG__?: { url: string; key: string };
    }
}

const PRODUCTION_URL = "https://psdmjjcvaxejxktqwdcm.supabase.co";
const PRODUCTION_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBzZG1qamN2YXhlanhrdHF3ZGNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NzAzMzA0ODMsImV4cCI6MTk4NTkwNjQ4M30.7Uqw2v3Ny5FvPBRBbbvtcUxJj_ReNDjRBUn6cWlal_o";

/**
 * Config resolution priority:
 * 1. window.__SUPABASE_CONFIG__ (set via public/config.js for self-hosted deployments)
 * 2. localStorage 'supabaseCustomConfig' (per-user runtime override)
 * 3. VITE_SUPABASE_URL / VITE_SUPABASE_KEY env vars (build-time)
 * 4. Hardcoded production defaults
 */
function getSupabaseConfig(): { url: string; key: string } {
    // 1. Self-hosted global config (config.js loaded before the app bundle)
    if (window.__SUPABASE_CONFIG__?.url && window.__SUPABASE_CONFIG__?.key) {
        return { url: window.__SUPABASE_CONFIG__.url, key: window.__SUPABASE_CONFIG__.key };
    }

    // 2. Per-user localStorage override
    const customConfig = localStorage.getItem('supabaseCustomConfig');
    if (customConfig) {
        try {
            const parsed = JSON.parse(customConfig);
            const url = validateBackendUrl(String(parsed?.url ?? ''));
            const key = validateBackendKey(String(parsed?.key ?? ''));
            if (url.valid && key.valid) {
                return { url: url.url, key: key.key };
            }
        } catch {
            // Fall through to removal below
        }
        // Invalid or tampered stored value: drop it and use the defaults.
        localStorage.removeItem('supabaseCustomConfig');
    }

    // 3. Build-time env vars, 4. Production defaults
    return {
        url: import.meta.env.VITE_SUPABASE_URL || PRODUCTION_URL,
        key: import.meta.env.VITE_SUPABASE_KEY || PRODUCTION_KEY,
    };
}

function normalizeBackend(url: string): string {
    return new URL(url).toString().replace(/\/+$/, '');
}

function storageKeyFor(url: string): string {
    // Preserve the existing production session. Custom backends need the full URL
    // because different servers can share the same hostname prefix.
    if (url === PRODUCTION_URL) return 'sb-psdmjjcvaxejxktqwdcm-auth-token';
    return 'simplebudget-auth:' + encodeURIComponent(url);
}

function clientFor(url: string, key: string): SupabaseClient {
    return createClient(url, key, {
        db: { schema: 'public' },
        auth: { storageKey: storageKeyFor(url) },
    });
}

const config = getSupabaseConfig();
let SUPABASE_URL = normalizeBackend(config.url);
let SUPABASE_KEY = config.key;
let supabase = clientFor(SUPABASE_URL, SUPABASE_KEY);

function replaceBackend(url: string, key: string) {
    void supabase.auth.stopAutoRefresh();
    SUPABASE_URL = normalizeBackend(url);
    SUPABASE_KEY = key;
    supabase = clientFor(SUPABASE_URL, key);
}

/** Store a custom backend and reconnect. */
export function setCustomSupabaseConfig(url: string, key: string) {
    const checkedUrl = validateBackendUrl(url);
    if (!checkedUrl.valid) throw new Error(checkedUrl.error);
    const checkedKey = validateBackendKey(key);
    if (!checkedKey.valid) throw new Error(checkedKey.error);
    localStorage.setItem('supabaseCustomConfig', JSON.stringify({ url: checkedUrl.url, key: checkedKey.key }));
    replaceBackend(checkedUrl.url, checkedKey.key);
}

/** Restore the configured default backend. */
export function resetToProductionSupabase() {
    localStorage.removeItem('supabaseCustomConfig');
    const resolved = getSupabaseConfig();
    replaceBackend(resolved.url, resolved.key);
}

/**
 * Returns true if a custom (non-production) Supabase config is active via localStorage.
 */
export function isCustomSupabaseConfig(): boolean {
    return localStorage.getItem('supabaseCustomConfig') !== null;
}

/**
 * Returns true if a self-hosted global config is set via config.js.
 */
export function isSelfHostedConfig(): boolean {
    return !!(window.__SUPABASE_CONFIG__?.url && window.__SUPABASE_CONFIG__?.key);
}

export function getSupabaseStorageKey(): string {
    return storageKeyFor(SUPABASE_URL);
}

/**
 * Checks whether a Supabase auth token exists in localStorage
 * for the currently configured Supabase URL.
 */
export function hasSupabaseSession(): boolean {
    return localStorage.getItem(getSupabaseStorageKey()) !== null;
}

export { supabase, SUPABASE_URL, SUPABASE_KEY };
