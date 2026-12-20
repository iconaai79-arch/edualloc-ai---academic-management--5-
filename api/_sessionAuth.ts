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
    // Deterministic cross-lambda fallback derived from DB connection string when dedicated secret env is unset
    const dbSeed = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.SUPABASE_DB_URL;
    if (dbSeed && dbSeed.trim().length >= 16) {
        return crypto.createHash('sha256').update(`eduai-session-v1:${dbSeed.trim()}`).digest('hex');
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

const CROSS_TENANT_ROLES = new Set([
    'super_admin',
    'superadmin',
    'super_administrator',
    'superadministrator',
    'system_admin',
    'group_admin',
    'reseller',
    'county_admin',
    'county_staff',
    'constituency_admin',
    'constituency_staff',
]);

/**
 * Enforces server-side tenant isolation on POST/PATCH payloads for single-institution users.
 */
export function enforceTenantPayload<T extends Record<string, any>>(
    payload: T | T[],
    user: { role?: string; institutionId?: string } | null | undefined,
    skipTenancy: boolean = false
): T | T[] {
    if (skipTenancy || !user?.institutionId) return payload;
    const role = String(user.role || '').toLowerCase().trim();
    if (CROSS_TENANT_ROLES.has(role)) return payload;
    const inst = String(user.institutionId).trim();
    if (!inst || inst === 'ALL' || inst === 'SYSTEM' || inst === 'GLOBAL') return payload;

    const lockItem = (item: any) => {
        if (!item || typeof item !== 'object') return item;
        const copy = { ...item };
        if ('institution_id' in copy || !('institutionId' in copy)) {
            copy.institution_id = inst;
        }
        if ('institutionId' in copy) {
            copy.institutionId = inst;
        }
        return copy;
    };

    return Array.isArray(payload) ? payload.map(lockItem) : lockItem(payload);
}

/**
 * Builds Postgres TLS configuration, supporting strict CA verification via PG_SSL_CA or PG_SSL_REJECT_UNAUTHORIZED=true.
 */
export function buildPgSslConfig(disableSsl: boolean): false | { rejectUnauthorized: boolean; ca?: string } {
    if (disableSsl) return false;
    const ca = process.env.PG_SSL_CA?.trim();
    if (ca) {
        return { rejectUnauthorized: true, ca: ca.replace(/\\n/g, '\n') };
    }
    if (process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true') {
        return { rejectUnauthorized: true };
    }
    return { rejectUnauthorized: false };
}

/**
 * Emits structured audit log entries for security-sensitive mutations.
 */
export function logSecurityAudit(event: {
    action: string;
    module: string;
    actorId?: string;
    actorRole?: string;
    institutionId?: string;
    targetIds?: string[];
}): void {
    console.info(
        '[SECURITY AUDIT]',
        JSON.stringify({
            ts: new Date().toISOString(),
            ...event,
        })
    );
}

