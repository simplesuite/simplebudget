/**
 * Checks for a custom (self-hosted) backend address and key, ported from simpletracker so both apps apply the same rules.
 */

export type BackendUrlResult =
    | { valid: true; url: string; hostname: string; isHttp: boolean; isLocalNetwork: boolean }
    | { valid: false; error: string };

export type BackendKeyResult = { valid: true; key: string } | { valid: false; error: string };

function ipv4Parts(hostname: string): number[] | null {
    const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
    if (!match) return null;
    const parts = match.slice(1).map(Number);
    return parts.every((part) => part <= 255) ? parts : null;
}

/**
 * True for addresses that only exist on the user's own network: localhost, home
 * network names (.local, .lan, .home.arpa, or a bare name like `nas`), private
 * IPv4 ranges, link-local and Tailscale addresses, and the IPv6 equivalents.
 */
export function isLocalNetworkHost(hostname: string): boolean {
    const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (!host) return false;
    if (host === 'localhost' || host.endsWith('.localhost')) return true;
    if (/\.(local|lan|home|internal|home\.arpa)$/.test(host)) return true;

    const ip = ipv4Parts(host);
    if (ip) {
        const [a, b] = ip;
        return a === 127
            || a === 10
            || (a === 172 && b >= 16 && b <= 31)
            || (a === 192 && b === 168)
            || (a === 169 && b === 254)
            || (a === 100 && b >= 64 && b <= 127); // Tailscale / carrier-grade NAT range
    }

    if (host.includes(':')) {
        // IPv6: loopback, unique local (fc00::/7) and link-local (fe80::/10).
        return host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host);
    }

    // A single-label name such as `nas` or `homeserver` only resolves on a local network.
    return !host.includes('.');
}

/**
 * Normalises and checks a backend address. Plain http is accepted for addresses
 * on the user's own network; anything on the public internet must use https,
 * because the email and password would otherwise cross the internet unencrypted.
 */
export function validateBackendUrl(input: string): BackendUrlResult {
    const text = (input ?? '').trim();
    if (!text) return { valid: false, error: 'Enter the address of your backend.' };

    let parsed: URL;
    try {
        parsed = new URL(text);
    } catch {
        return { valid: false, error: 'That does not look like a web address. Include https:// or http://.' };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { valid: false, error: 'The address must start with https:// or http://.' };
    }
    if (parsed.username || parsed.password) {
        return { valid: false, error: 'Remove the username and password from the address.' };
    }
    if (parsed.search || parsed.hash) {
        return { valid: false, error: 'Use the base address only, without a path after "?" or "#".' };
    }

    const isHttp = parsed.protocol === 'http:';
    const isLocalNetwork = isLocalNetworkHost(parsed.hostname);
    if (isHttp && !isLocalNetwork) {
        return {
            valid: false,
            error: 'Addresses outside your local network must use https://, so your password is encrypted on the way.',
        };
    }

    const url = parsed.href.replace(/\/+$/, '');
    return { valid: true, url, hostname: parsed.hostname, isHttp, isLocalNetwork };
}

function jwtRole(token: string): string | null {
    const segments = token.split('.');
    if (segments.length !== 3) return null;
    try {
        const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        if (typeof atob !== 'function') return null;
        const json = atob(padded);
        const role = (JSON.parse(json) as { role?: unknown }).role;
        return typeof role === 'string' ? role : null;
    } catch {
        return null;
    }
}

/**
 * Accepts only a public (anon / publishable) key. A service_role key bypasses all
 * access rules, so refusing it protects users who paste the wrong key.
 */
export function validateBackendKey(input: string): BackendKeyResult {
    const key = (input ?? '').trim();
    if (!key) return { valid: false, error: 'Enter the anon (public) key for your backend.' };
    if (key.startsWith('sb_secret_')) {
        return { valid: false, error: 'That is a secret key. Use the anon (public) key instead.' };
    }
    if (key.startsWith('sb_publishable_') && key.length > 'sb_publishable_'.length) return { valid: true, key };

    const role = jwtRole(key);
    if (role === 'anon') return { valid: true, key };
    if (role === 'service_role') {
        return { valid: false, error: 'That is the service_role key, which must never be used in an app. Use the anon key.' };
    }
    return { valid: false, error: 'That does not look like an anon (public) key.' };
}
