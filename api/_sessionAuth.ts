import crypto from 'crypto';

export interface SessionTokenClaims {
    sub: string;
    role: string;
    institutionId?: string;
    branchId?: string;
    iat?: number;
    exp?: number;
}

const TOKEN_PREFIX = 'eduai_v1.';
let _ephemeralFallbackSecret: string | null = null;

function getSigningSecret(): string {
    const envSecret =
        process.env.SESSION_SIGNING_SECRET ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
        process.env.JWT_SECRET;
    if (envSecret && envSecret.trim().length >= 16) {
        return envSecret.trim();
    }
    if (!_ephemeralFallbackSecret) {
        _ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');
    }
    return _ephemeralFallbackSecret;
}

function base64UrlEncode(input: Buffer | string): string {
    const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    return Buffer.from(normalized + pad, 'base64');
}

/**
 * Signs an HMAC-SHA256 session token (`eduai_v1.<payload>.<sig>`).
 */
export function signSessionToken(
    claims: Omit<SessionTokenClaims, 'iat' | 'exp'>,
    ttlSeconds: number = 60 * 60 * 24 * 7
): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const payload: SessionTokenClaims = {
        sub: String(claims.sub),
        role: String(claims.role || 'user'),
        ...(claims.institutionId ? { institutionId: String(claims.institutionId) } : {}),
        ...(claims.branchId ? { branchId: String(claims.branchId) } : {}),
        iat: nowSec,
        exp: nowSec + Math.max(60, ttlSeconds),
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const sig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${TOKEN_PREFIX}${encodedPayload}`)
        .digest();
    return `${TOKEN_PREFIX}${encodedPayload}.${base64UrlEncode(sig)}`;
}

/**
 * Verifies an HMAC-SHA256 session token and returns normalized user claims or null.
 */
export function verifySessionToken(
    token: string
): { id: string; role: string; institutionId?: string; branchId?: string } | null {
    if (!token || !token.startsWith(TOKEN_PREFIX)) return null;
    const body = token.slice(TOKEN_PREFIX.length);
    const dotIdx = body.indexOf('.');
    if (dotIdx <= 0) return null;

    const encodedPayload = body.slice(0, dotIdx);
    const encodedSig = body.slice(dotIdx + 1);
    if (!encodedPayload || !encodedSig) return null;

    const expectedSig = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${TOKEN_PREFIX}${encodedPayload}`)
        .digest();
    const providedSig = base64UrlDecode(encodedSig);
    if (providedSig.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

    try {
        const parsed = JSON.parse(base64UrlDecode(encodedPayload).toString('utf8')) as SessionTokenClaims;
        if (!parsed?.sub || !parsed?.exp) return null;
        if (Math.floor(Date.now() / 1000) >= parsed.exp) return null;
        return {
            id: String(parsed.sub),
            role: String(parsed.role || 'user'),
            ...(parsed.institutionId ? { institutionId: String(parsed.institutionId) } : {}),
            ...(parsed.branchId ? { branchId: String(parsed.branchId) } : {}),
        };
    } catch {
        return null;
    }
}

interface RateBucket {
    count: number;
    resetAt: number;
}

const _loginAttempts = new Map<string, RateBucket>();

/**
 * Fixed-window login rate limiter to prevent brute-force credential stuffing.
 */
export function checkLoginRateLimit(
    key: string,
    maxAttempts: number = 10,
    windowMs: number = 15 * 60 * 1000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const now = Date.now();
    const existing = _loginAttempts.get(key);
    if (!existing || now >= existing.resetAt) {
        _loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: Math.max(0, maxAttempts - 1), retryAfterSec: 0 };
    }
    existing.count += 1;
    if (existing.count > maxAttempts) {
        return {
            allowed: false,
            remaining: 0,
            retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
        };
    }
    return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - existing.count),
        retryAfterSec: 0,
    };
}

export function resetLoginRateLimit(key: string): void {
    _loginAttempts.delete(key);
}
