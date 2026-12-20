/**
 * EduAI Studio Cloud Vault — Branded Private Download & Preview Proxy Worker
 *
 * Hides *.r2.cloudflarestorage.com from clients completely by serving signed,
 * expiring links from your own domain (e.g. https://files.eduai.co.ke/d/...).
 *
 * Cloudflare Worker Bindings & Secrets required:
 *   - R2 Bucket Binding:  VAULT_BUCKET  -> eduai-studio-vault
 *   - Secret (env var):   PROXY_SECRET  -> same random value as VAULT_PROXY_SECRET in Vercel
 *
 * Optional Environment Variable:
 *   - ALLOWED_ORIGIN      -> defaults to "*" for public gallery <img> previews
 */

const textEncoder = new TextEncoder();

function timingSafeEqualHex(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

async function computeHmacHex(secret, message) {
    const key = await crypto.subtle.importKey(
        'raw',
        textEncoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );
    const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
    const bytes = new Uint8Array(sigBuf);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

function sanitizeFilename(raw) {
    const cleaned = String(raw || 'download')
        .replace(/[\r\n"]/g, '')
        .replace(/[\\/]+/g, '_')
        .trim()
        .slice(0, 180);
    return cleaned || 'download';
}

function contentDispositionHeader(disp, filename) {
    const mode = disp === 'inline' ? 'inline' : 'attachment';
    const safe = sanitizeFilename(filename);
    const asciiFallback = safe.replace(/[^\x20-\x7E]/g, '_');
    return `${mode}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

function parseByteRange(rangeHeader, totalSize) {
    if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
    const spec = rangeHeader.slice(6).split(',')[0].trim();
    const match = spec.match(/^(\d*)-(\d*)$/);
    if (!match) return null;
    const [, startStr, endStr] = match;
    if (startStr === '' && endStr === '') return null;

    if (startStr === '') {
        const suffix = Number(endStr);
        if (!Number.isFinite(suffix) || suffix <= 0) return null;
        const length = Math.min(suffix, totalSize);
        return { offset: totalSize - length, length };
    }

    const start = Number(startStr);
    const end = endStr === '' ? totalSize - 1 : Math.min(Number(endStr), totalSize - 1);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= totalSize) {
        return null;
    }
    return { offset: start, length: end - start + 1 };
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const allowOrigin = env.ALLOWED_ORIGIN || '*';

        if (request.method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: {
                    'Access-Control-Allow-Origin': allowOrigin,
                    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
                    'Access-Control-Allow-Headers': 'Range, Content-Type',
                    'Access-Control-Max-Age': '86400',
                },
            });
        }

        if (request.method !== 'GET' && request.method !== 'HEAD') {
            return new Response('Method Not Allowed', { status: 405 });
        }

        // Lightweight healthcheck endpoint
        if (url.pathname === '/health') {
            return new Response(JSON.stringify({ ok: true, bucketBound: Boolean(env.VAULT_BUCKET), secretSet: Boolean(env.PROXY_SECRET) }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        if (!url.pathname.startsWith('/d/')) {
            return new Response('Not Found', { status: 404 });
        }

        if (!env.VAULT_BUCKET || !env.PROXY_SECRET) {
            return new Response('Proxy worker is not configured', { status: 500 });
        }

        const rawKeyPath = url.pathname.slice(3);
        let objectKey;
        try {
            objectKey = rawKeyPath.split('/').map(seg => decodeURIComponent(seg)).join('/');
        } catch {
            return new Response('Invalid file path', { status: 400 });
        }

        if (!objectKey || !objectKey.startsWith('vault/') || objectKey.includes('..')) {
            return new Response('Forbidden', { status: 403 });
        }

        const expRaw = url.searchParams.get('exp') || '';
        const name = url.searchParams.get('name') || 'download';
        const disp = url.searchParams.get('disp') === 'inline' ? 'inline' : 'attachment';
        const sig = (url.searchParams.get('sig') || '').toLowerCase();

        const exp = Number(expRaw);
        const nowSec = Math.floor(Date.now() / 1000);
        if (!Number.isInteger(exp) || exp <= 0 || exp < nowSec) {
            return new Response('Link expired. Please refresh the gallery to get a new link.', { status: 403 });
        }
        if (!/^[a-f0-9]{64}$/.test(sig)) {
            return new Response('Invalid signature', { status: 403 });
        }

        const payload = `${objectKey}\n${expRaw}\n${disp}\n${name}`;
        const expectedSig = await computeHmacHex(env.PROXY_SECRET, payload);
        if (!timingSafeEqualHex(sig, expectedSig)) {
            return new Response('Invalid signature', { status: 403 });
        }

        // First fetch metadata / full object
        const rangeHeader = request.headers.get('Range');
        const headObj = rangeHeader ? await env.VAULT_BUCKET.head(objectKey) : null;

        let rangeOpt = undefined;
        let parsedRange = null;
        if (rangeHeader && headObj) {
            parsedRange = parseByteRange(rangeHeader, headObj.size);
            if (!parsedRange) {
                return new Response('Range Not Satisfiable', {
                    status: 416,
                    headers: { 'Content-Range': `bytes */${headObj.size}` },
                });
            }
            rangeOpt = parsedRange;
        }

        const object = request.method === 'HEAD'
            ? (headObj || await env.VAULT_BUCKET.head(objectKey))
            : await env.VAULT_BUCKET.get(objectKey, rangeOpt ? { range: rangeOpt } : undefined);

        if (!object) {
            return new Response('File not found', { status: 404 });
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        if (!headers.get('Content-Type')) {
            headers.set('Content-Type', 'application/octet-stream');
        }
        headers.set('Content-Disposition', contentDispositionHeader(disp, name));
        headers.set('Accept-Ranges', 'bytes');
        headers.set('ETag', object.httpEtag);
        headers.set('Access-Control-Allow-Origin', allowOrigin);
        headers.set('X-Robots-Tag', 'noindex, nofollow');
        headers.set('Cache-Control', disp === 'inline' ? 'private, max-age=1800' : 'private, no-store');

        if (parsedRange && headObj) {
            const start = parsedRange.offset;
            const end = parsedRange.offset + parsedRange.length - 1;
            headers.set('Content-Range', `bytes ${start}-${end}/${headObj.size}`);
            headers.set('Content-Length', String(parsedRange.length));
            return new Response(request.method === 'HEAD' ? null : object.body, { status: 206, headers });
        }

        headers.set('Content-Length', String(object.size));
        return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
    },
};
