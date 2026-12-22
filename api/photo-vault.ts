import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import { trySendAutoStudioSms } from './_photoSmsHelper';

let _pgPool: any = null;
let _vaultSchemaChecked = false;

const getPgPool = async () => {
    if (_pgPool) return _pgPool;
    const connectionString =
        process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        process.env.VITE_DATABASE_URL ||
        process.env.SUPABASE_DB_URL;
    if (!connectionString) return null;

    try {
        const pgModule: any = await import('pg');
        const Pool = pgModule.Pool || pgModule.default?.Pool || null;
        if (!Pool) return null;
        const cleanConnString = connectionString.trim();
        const isLocal =
            cleanConnString.includes('localhost') ||
            cleanConnString.includes('127.0.0.1') ||
            cleanConnString.includes('postgres:') ||
            cleanConnString.includes('sslmode=disable');
        _pgPool = new Pool({
            connectionString: cleanConnString,
            ssl: isLocal ? false : { rejectUnauthorized: false },
            max: 6,
            idleTimeoutMillis: 15000,
            connectionTimeoutMillis: 8000,
        });
        return _pgPool;
    } catch (err) {
        console.warn('[api/photo-vault] PG pool init failed:', err);
        return null;
    }
};

const ensureVaultTables = async (pool: any) => {
    if (_vaultSchemaChecked) return;
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.photo_vault_plans (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code VARCHAR(50) UNIQUE NOT NULL,
            name VARCHAR(120) NOT NULL,
            description TEXT,
            quota_gb NUMERIC(10, 2) NOT NULL,
            monthly_price_kes NUMERIC(12, 2) NOT NULL,
            annual_price_kes NUMERIC(12, 2) NOT NULL,
            storage_class VARCHAR(30) NOT NULL DEFAULT 'r2_standard',
            wholesale_cost_per_gb_kes NUMERIC(8, 2) NOT NULL DEFAULT 1.95,
            max_file_size_mb INTEGER NOT NULL DEFAULT 250,
            allow_raw_files BOOLEAN NOT NULL DEFAULT TRUE,
            allow_client_galleries BOOLEAN NOT NULL DEFAULT TRUE,
            is_popular BOOLEAN NOT NULL DEFAULT FALSE,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.photo_vault_subscriptions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            plan_id UUID NOT NULL REFERENCES public.photo_vault_plans(id),
            billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly',
            amount_kes NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
            quota_gb NUMERIC(10, 2) NOT NULL,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            auto_renew_from_wallet BOOLEAN NOT NULL DEFAULT TRUE,
            payment_method VARCHAR(30) NOT NULL DEFAULT 'wallet',
            payment_ref VARCHAR(120),
            starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            expires_at TIMESTAMPTZ NOT NULL,
            grace_until TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.photo_vault_folders (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            name VARCHAR(160) NOT NULL,
            client_name VARCHAR(160),
            client_phone VARCHAR(30),
            folder_type VARCHAR(30) NOT NULL DEFAULT 'client_delivery',
            share_slug VARCHAR(120) UNIQUE,
            access_pin VARCHAR(20),
            is_shared BOOLEAN NOT NULL DEFAULT FALSE,
            source_event_id UUID,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.photo_vault_files (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            folder_id UUID NOT NULL REFERENCES public.photo_vault_folders(id) ON DELETE CASCADE,
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            file_name VARCHAR(255) NOT NULL,
            content_type VARCHAR(120) DEFAULT 'application/octet-stream',
            size_bytes BIGINT NOT NULL DEFAULT 0,
            storage_provider VARCHAR(30) NOT NULL DEFAULT 'r2',
            storage_key TEXT NOT NULL,
            public_url TEXT,
            is_raw BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS public.photo_vault_blobs (
            storage_key TEXT PRIMARY KEY,
            content_type TEXT DEFAULT 'application/octet-stream',
            data_base64 TEXT NOT NULL,
            size_bytes BIGINT DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        ALTER TABLE public.photo_vault_folders
            ADD COLUMN IF NOT EXISTS unlock_fee_kes NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS is_payment_unlocked BOOLEAN NOT NULL DEFAULT TRUE,
            ADD COLUMN IF NOT EXISTS payment_ref VARCHAR(120),
            ADD COLUMN IF NOT EXISTS unlocked_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS selection_mode BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS selection_limit INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS extra_photo_price_kes NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
            ADD COLUMN IF NOT EXISTS selection_deadline TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS selection_submitted_at TIMESTAMPTZ,
            ADD COLUMN IF NOT EXISTS selection_payment_ref VARCHAR(120),
            ADD COLUMN IF NOT EXISTS selection_extra_paid_kes NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
        ALTER TABLE public.photo_vault_files
            ADD COLUMN IF NOT EXISTS is_client_favorite BOOLEAN NOT NULL DEFAULT FALSE,
            ADD COLUMN IF NOT EXISTS client_note TEXT;
        CREATE TABLE IF NOT EXISTS public.photo_vault_notifications (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            kind VARCHAR(40) NOT NULL,
            message TEXT NOT NULL,
            is_read BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);

    await pool.query(`
        INSERT INTO public.photo_vault_plans
            (code, name, description, quota_gb, monthly_price_kes, annual_price_kes, storage_class, wholesale_cost_per_gb_kes, max_file_size_mb, allow_raw_files, allow_client_galleries, is_popular, is_active, sort_order)
        VALUES
            ('personal_40gb', 'Personal Memory Vault (40 GB)', '40 GB personal cloud vault for wedding, graduation & family memories — paid via M-Pesa.', 40, 150, 1500, 'b2_archive', 0.78, 200, FALSE, TRUE, FALSE, FALSE, 0),
            ('starter_100gb', 'Starter Vault (100 GB)', '100 GB studio storage at Google One pricing — paid via M-Pesa/Wallet with client galleries & 1-click Event Archive.', 100, 300, 3000, 'b2_archive', 0.78, 200, TRUE, TRUE, FALSE, TRUE, 1),
            ('pro_250gb', 'Studio Pro (250 GB)', '250 GB high-speed Cloudflare R2 vault with branded client galleries, PIN lock & RAW backup.', 250, 750, 7500, 'r2_standard', 1.95, 350, TRUE, TRUE, TRUE, TRUE, 2),
            ('agency_1tb', 'Agency / Wedding Pro (1 TB)', '1 TB studio drive for wedding photographers & agencies delivering full-resolution albums.', 1000, 2200, 22000, 'r2_standard', 1.95, 500, TRUE, TRUE, FALSE, TRUE, 3),
            ('archive_2tb', 'RAW Archive Vault (2 TB)', '2 TB cold-tier archive built on Backblaze B2 for long-term RAW (CR2/NEF/ARW) & 4K video backups.', 2000, 3500, 35000, 'b2_archive', 0.78, 1024, TRUE, TRUE, FALSE, TRUE, 4)
        ON CONFLICT (code) DO NOTHING;

        DELETE FROM public.photo_vault_plans
        WHERE code = 'starter_50gb'
          AND quota_gb = 50
          AND monthly_price_kes = 350
          AND NOT EXISTS (SELECT 1 FROM public.photo_vault_subscriptions s WHERE s.plan_id = public.photo_vault_plans.id);

        UPDATE public.photo_vault_plans
        SET name = 'Studio Pro (250 GB)', monthly_price_kes = 750, annual_price_kes = 7500, updated_at = NOW()
        WHERE code = 'pro_250gb' AND monthly_price_kes = 950;

        UPDATE public.photo_vault_plans
        SET name = 'Agency / Wedding Pro (1 TB)', monthly_price_kes = 2200, annual_price_kes = 22000, updated_at = NOW()
        WHERE code = 'agency_1tb' AND monthly_price_kes = 2500;

        UPDATE public.photo_vault_plans
        SET monthly_price_kes = 3500, annual_price_kes = 35000, updated_at = NOW()
        WHERE code = 'archive_2tb' AND monthly_price_kes = 3800;
    `);

    _vaultSchemaChecked = true;
};

// ---------------------------------------------------------------------------
// Zero-dependency AWS SigV4 Presigned URL generator (Cloudflare R2 / Backblaze B2 / S3)
// ---------------------------------------------------------------------------
interface S3Config {
    provider: 'r2' | 's3';
    providerLabel: string;
    endpoint: string; // https://<account>.r2.cloudflarestorage.com
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBaseUrl?: string;
}

const cleanEnv = (val?: string) => (val || '').trim().replace(/^["']|["']$/g, '').trim();

const getVaultS3Config = (preferredClass?: string): S3Config | null => {
    const r2Account = cleanEnv(process.env.R2_ACCOUNT_ID);
    const r2Key = cleanEnv(process.env.R2_ACCESS_KEY_ID);
    const r2Secret = cleanEnv(process.env.R2_SECRET_ACCESS_KEY);
    const r2Bucket = cleanEnv(process.env.R2_VAULT_BUCKET || process.env.R2_BUCKET_NAME);
    const r2Cfg: S3Config | null = (r2Account && r2Key && r2Secret && r2Bucket)
        ? {
            provider: 'r2',
            providerLabel: 'Cloudflare R2 (Zero-Egress)',
            endpoint: `https://${r2Account}.r2.cloudflarestorage.com`,
            bucket: r2Bucket,
            region: 'auto',
            accessKeyId: r2Key,
            secretAccessKey: r2Secret,
            publicBaseUrl: cleanEnv(process.env.R2_PUBLIC_BASE_URL).replace(/\/$/, '') || undefined,
        }
        : null;

    const s3Endpoint = cleanEnv(process.env.VAULT_S3_ENDPOINT).replace(/\/$/, '');
    const s3Key = cleanEnv(process.env.VAULT_S3_ACCESS_KEY);
    const s3Secret = cleanEnv(process.env.VAULT_S3_SECRET_KEY);
    const s3Bucket = cleanEnv(process.env.VAULT_S3_BUCKET);
    const b2Cfg: S3Config | null = (s3Endpoint && s3Key && s3Secret && s3Bucket)
        ? {
            provider: 's3',
            providerLabel: s3Endpoint.includes('backblazeb2') ? 'Backblaze B2 (S3)' : 'S3-Compatible Object Storage',
            endpoint: s3Endpoint,
            bucket: s3Bucket,
            region: cleanEnv(process.env.VAULT_S3_REGION) || 'us-east-1',
            accessKeyId: s3Key,
            secretAccessKey: s3Secret,
            publicBaseUrl: cleanEnv(process.env.VAULT_PUBLIC_BASE_URL).replace(/\/$/, '') || undefined,
        }
        : null;

    // Route cold/archive plans (Starter 100GB & RAW Archive 2TB) to Backblaze B2 first when configured
    if (preferredClass === 'b2_archive') {
        return b2Cfg || r2Cfg;
    }
    return r2Cfg || b2Cfg;
};

const hmac = (key: Buffer | string, data: string) =>
    crypto.createHmac('sha256', key).update(data, 'utf8').digest();

const sha256Hex = (data: string) =>
    crypto.createHash('sha256').update(data, 'utf8').digest('hex');

const encodeRfc3986 = (str: string) =>
    encodeURIComponent(str).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const signS3PresignedUrl = (
    cfg: S3Config,
    method: 'PUT' | 'GET' | 'DELETE',
    objectKey: string,
    expiresSeconds = 900,
    extraQueryParams?: Record<string, string>
): string => {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);

    const parsedEndpoint = new URL(cfg.endpoint);
    const host = parsedEndpoint.host;
    const encodedKey = objectKey.split('/').map(encodeRfc3986).join('/');
    const canonicalUri = `/${encodeRfc3986(cfg.bucket)}/${encodedKey}`;
    const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

    const queryParams: [string, string][] = [
        ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
        ['X-Amz-Credential', `${cfg.accessKeyId}/${credentialScope}`],
        ['X-Amz-Date', amzDate],
        ['X-Amz-Expires', String(expiresSeconds)],
        ['X-Amz-SignedHeaders', 'host'],
    ];
    if (extraQueryParams) {
        for (const [k, v] of Object.entries(extraQueryParams)) {
            if (v !== undefined && v !== null && v !== '') {
                queryParams.push([k, v]);
            }
        }
    }
    // AWS SigV4 requires strict UTF-8 / ASCII code-point sorting (NOT localeCompare, which sorts 'r' before 'X')
    const canonicalQuery = queryParams
        .map(([k, v]): [string, string] => [encodeRfc3986(k), encodeRfc3986(v)])
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0))
        .map(([k, v]) => `${k}=${v}`)
        .join('&');

    const canonicalRequest = [
        method,
        canonicalUri,
        canonicalQuery,
        `host:${host}\n`,
        'host',
        'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
        'AWS4-HMAC-SHA256',
        amzDate,
        credentialScope,
        sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, cfg.region);
    const kService = hmac(kRegion, 's3');
    const kSigning = hmac(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

    return `${cfg.endpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
};

const sanitizeDownloadFilename = (raw?: string): string => {
    const cleaned = String(raw || 'download')
        .replace(/[\r\n"]/g, '')
        .replace(/[\\/]+/g, '_')
        .trim()
        .slice(0, 180);
    return cleaned || 'download';
};

const getVaultProxyConfig = (provider?: string): { baseUrl: string; secret: string } | null => {
    if (provider !== 'r2') return null;
    const baseUrl = cleanEnv(process.env.VAULT_PROXY_URL || process.env.R2_DOWNLOAD_PROXY_URL).replace(/\/$/, '');
    const secret = cleanEnv(process.env.VAULT_PROXY_SECRET || process.env.R2_DOWNLOAD_PROXY_SECRET);
    if (!baseUrl || !secret) return null;
    return { baseUrl, secret };
};

const buildVaultFileUrl = (
    cfg: S3Config,
    storageKey: string,
    fileName: string,
    expiresSeconds = 3600,
    disposition: 'attachment' | 'inline' = 'attachment'
): string => {
    const safeName = sanitizeDownloadFilename(fileName);
    const proxyCfg = getVaultProxyConfig(cfg.provider);
    if (proxyCfg) {
        const exp = String(Math.floor(Date.now() / 1000) + expiresSeconds);
        const payload = `${storageKey}\n${exp}\n${disposition}\n${safeName}`;
        const sig = crypto.createHmac('sha256', proxyCfg.secret).update(payload, 'utf8').digest('hex');
        const encodedKey = storageKey.split('/').map(encodeURIComponent).join('/');
        const qs = new URLSearchParams({ exp, name: safeName, disp: disposition, sig });
        return `${proxyCfg.baseUrl}/d/${encodedKey}?${qs.toString()}`;
    }

    if (cfg.publicBaseUrl && disposition === 'inline') {
        const encodedKey = storageKey.split('/').map(encodeRfc3986).join('/');
        return `${cfg.publicBaseUrl}/${encodedKey}`;
    }

    const asciiFallback = safeName.replace(/[^\x20-\x7E]/g, '_');
    return signS3PresignedUrl(cfg, 'GET', storageKey, expiresSeconds, {
        'response-content-disposition': `${disposition}; filename="${asciiFallback}"`,
    });
};

const RAW_EXTS = new Set(['cr2', 'cr3', 'nef', 'arw', 'dng', 'raf', 'orf', 'rw2', 'pef', 'srw', 'tif', 'tiff']);

const isRawFilename = (name: string) => {
    const ext = (name.split('.').pop() || '').toLowerCase();
    return RAW_EXTS.has(ext);
};

const makeSlug = (base: string) => {
    const clean = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'gallery';
    const rand = crypto.randomBytes(3).toString('hex');
    return `${clean}-${rand}`;
};

const sendPlatformSms = async (pool: any, rawPhone: string | null | undefined, message: string): Promise<boolean> => {
    try {
        if (!rawPhone || !message) return false;
        const { rows } = await pool.query(
            `SELECT * FROM public.system_settings ORDER BY updated_at DESC NULLS LAST LIMIT 10`
        ).catch(() => ({ rows: [] }));
        let smsConfig: any = null;
        for (const row of rows || []) {
            if (String(row?.id || '') === 'ping') continue;
            const data = typeof row?.data === 'string'
                ? (() => { try { return JSON.parse(row.data); } catch { return {}; } })()
                : (row?.data || {});
            const candidate = data?.smsConfig || data?.sms_config || row?.sms_config || row?.smsConfig;
            if (candidate && (candidate.apiKey || candidate.api_key || candidate.username || candidate.userId)) {
                smsConfig = candidate;
                break;
            }
        }
        if (!smsConfig) return false;
        let mobile = String(rawPhone).replace(/[^\d]/g, '');
        if (mobile.startsWith('0')) mobile = '254' + mobile.slice(1);
        else if (mobile.length === 9) mobile = '254' + mobile;
        if (mobile.length < 10) return false;

        const provider = smsConfig.provider || 'Zettatel';
        const baseUrl = smsConfig.baseUrl || smsConfig.api_url || (provider === 'Zettatel' ? 'https://sms.zettatel.com/smsapi/send' : 'https://sms.abmis.co.ke/SMSApi/send');
        const params = new URLSearchParams({
            userid: smsConfig.apiKey || smsConfig.api_key || smsConfig.username || smsConfig.userId || '',
            password: smsConfig.apiSecret || smsConfig.api_secret || smsConfig.password || '',
            mobile,
            msg: message,
            senderid: smsConfig.fromNumber || provider,
            msgType: 'text',
            output: 'json',
            sendMethod: 'quick',
            duplicatecheck: 'true',
        });
        const resp = await fetch(`${baseUrl}?${params.toString()}`);
        return resp.ok;
    } catch {
        return false;
    }
};

const getActiveVaultSubscription = async (pool: any, photographerId: string) => {
    const { rows } = await pool.query(
        `SELECT s.*, p.code AS plan_code, p.name AS plan_name, p.storage_class, p.max_file_size_mb,
                p.allow_raw_files, p.allow_client_galleries, p.monthly_price_kes, p.annual_price_kes
         FROM public.photo_vault_subscriptions s
         JOIN public.photo_vault_plans p ON p.id = s.plan_id
         WHERE s.photographer_id = $1
           AND s.status IN ('active', 'grace')
         ORDER BY s.expires_at DESC
         LIMIT 1`,
        [photographerId]
    );
    const sub = rows[0] || null;
    if (!sub) return null;

    const now = Date.now();
    const expiresMs = new Date(sub.expires_at).getTime();
    const graceMs = sub.grace_until ? new Date(sub.grace_until).getTime() : expiresMs + 14 * 86400000;

    if (now > graceMs && sub.status !== 'suspended') {
        await pool.query(`UPDATE public.photo_vault_subscriptions SET status = 'suspended', updated_at = NOW() WHERE id = $1`, [sub.id]);
        return { ...sub, status: 'suspended' };
    }
    if (now > expiresMs && sub.status === 'active') {
        await pool.query(`UPDATE public.photo_vault_subscriptions SET status = 'grace', updated_at = NOW() WHERE id = $1`, [sub.id]);
        return { ...sub, status: 'grace' };
    }
    return sub;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) return res.status(503).json({ error: 'Database unavailable' });

    const action = String(req.query.action || req.body?.action || '').trim();
    const s3Cfg = getVaultS3Config();

    // Fast path: skip heavy DDL schema checks on read-only public gallery requests
    // (if tables don't exist yet on a brand-new DB, the query catch below falls back to ensureVaultTables)
    if (!(req.method === 'GET' && action === 'public_gallery')) {
        try {
            await ensureVaultTables(pool);
        } catch (err: any) {
            console.error('[api/photo-vault] Schema init error:', err);
            return res.status(500).json({ error: err?.message || 'Vault schema initialization failed' });
        }
    }

    try {
        // -------------------------------------------------------------------
        // GET: List available Vault plans
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'plans') {
            const includeInactive = req.query.includeInactive === '1';
            const { rows } = await pool.query(
                `SELECT * FROM public.photo_vault_plans
                 ${includeInactive ? '' : 'WHERE is_active = TRUE'}
                 ORDER BY sort_order ASC, quota_gb ASC`
            );
            return res.status(200).json({
                plans: rows,
                provider: s3Cfg ? { configured: true, name: s3Cfg.providerLabel, mode: s3Cfg.provider } : { configured: false, name: 'Local Vault Fallback (Connect Cloudflare R2 / Backblaze B2 for production scale)', mode: 'local_db' },
            });
        }

        // -------------------------------------------------------------------
        // GET: Photographer's Vault overview (subscription, usage, folders)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'my_vault') {
            const photographerId = String(req.query.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            const [sub, usageRes, foldersRes, plansRes, notifRes] = await Promise.all([
                getActiveVaultSubscription(pool, photographerId),
                pool.query(
                    `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes, COUNT(*)::int AS file_count
                     FROM public.photo_vault_files WHERE photographer_id = $1`,
                    [photographerId]
                ),
                pool.query(
                    `SELECT f.*,
                            COUNT(fi.id)::int AS file_count,
                            COALESCE(SUM(CASE WHEN fi.is_client_favorite THEN 1 ELSE 0 END), 0)::int AS favorite_count,
                            COALESCE(SUM(fi.size_bytes), 0)::bigint AS total_bytes
                     FROM public.photo_vault_folders f
                     LEFT JOIN public.photo_vault_files fi ON fi.folder_id = f.id
                     WHERE f.photographer_id = $1
                     GROUP BY f.id
                     ORDER BY f.created_at DESC`,
                    [photographerId]
                ),
                pool.query(`SELECT * FROM public.photo_vault_plans WHERE is_active = TRUE ORDER BY sort_order ASC, quota_gb ASC`),
                pool.query(
                    `SELECT id, kind, message, is_read, created_at FROM public.photo_vault_notifications
                     WHERE photographer_id = $1 ORDER BY created_at DESC LIMIT 8`,
                    [photographerId]
                ).catch(() => ({ rows: [] })),
            ]);

            const usedBytes = Number(usageRes.rows[0]?.used_bytes || 0);
            const fileCount = Number(usageRes.rows[0]?.file_count || 0);
            const quotaGb = sub ? Number(sub.quota_gb || 0) : 0;
            const quotaBytes = Math.round(quotaGb * 1024 * 1024 * 1024);

            return res.status(200).json({
                subscription: sub,
                usedBytes,
                quotaGb,
                quotaBytes,
                fileCount,
                folders: foldersRes.rows,
                plans: plansRes.rows,
                notifications: notifRes.rows,
                storageMode: s3Cfg ? s3Cfg.provider : 'local_db',
                providerLabel: s3Cfg ? s3Cfg.providerLabel : 'Local Vault Storage',
            });
        }

        // -------------------------------------------------------------------
        // GET: Files inside a Vault folder
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'folder_files') {
            const folderId = String(req.query.folderId || '').trim();
            const photographerId = String(req.query.photographerId || '').trim();
            if (!folderId) return res.status(400).json({ error: 'folderId is required' });

            const { rows } = await pool.query(
                `SELECT * FROM public.photo_vault_files
                 WHERE folder_id = $1 ${photographerId ? 'AND photographer_id = $2' : ''}
                 ORDER BY created_at DESC`,
                photographerId ? [folderId, photographerId] : [folderId]
            );

            const files = rows.map((f: any) => {
                const cfgForFile = f.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
                const localUrl = `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(f.id)}`;
                return {
                    ...f,
                    preview_url:
                        f.storage_provider !== 'local_db' && cfgForFile
                            ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'inline')
                            : `${localUrl}&disp=inline`,
                    download_url:
                        f.storage_provider !== 'local_db' && cfgForFile
                            ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'attachment')
                            : localUrl,
                };
            });

            return res.status(200).json({ files });
        }

        // -------------------------------------------------------------------
        // GET: Public Client Delivery Gallery (by share_slug)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'public_gallery') {
            const slug = String(req.query.slug || '').trim();
            const pin = String(req.query.pin || '').trim();
            if (!slug) return res.status(400).json({ error: 'slug is required' });

            let fRows: any[] = [];
            try {
                const q = await pool.query(
                    `SELECT f.*, ph.display_name, ph.business_name, ph.logo_url, ph.accent_color, ph.phone_number
                     FROM public.photo_vault_folders f
                     JOIN public.photo_photographers ph ON ph.id = f.photographer_id
                     WHERE f.share_slug = $1 AND f.is_shared = TRUE
                     LIMIT 1`,
                    [slug]
                );
                fRows = q.rows || [];
            } catch (err: any) {
                if (err?.code === '42P01') {
                    await ensureVaultTables(pool);
                    const q = await pool.query(
                        `SELECT f.*, ph.display_name, ph.business_name, ph.logo_url, ph.accent_color, ph.phone_number
                         FROM public.photo_vault_folders f
                         JOIN public.photo_photographers ph ON ph.id = f.photographer_id
                         WHERE f.share_slug = $1 AND f.is_shared = TRUE
                         LIMIT 1`,
                        [slug]
                    );
                    fRows = q.rows || [];
                } else {
                    throw err;
                }
            }
            const folder = fRows[0];
            if (!folder) return res.status(404).json({ error: 'Gallery not found or sharing is disabled.' });

            const needsPin = Boolean(folder.access_pin && folder.access_pin !== pin);
            const [sub, filesRes] = await Promise.all([
                getActiveVaultSubscription(pool, folder.photographer_id),
                needsPin
                    ? Promise.resolve({ rows: [] })
                    : pool.query(
                        `SELECT id, file_name, content_type, size_bytes, storage_provider, storage_key, is_raw, is_client_favorite, client_note, created_at
                         FROM public.photo_vault_files WHERE folder_id = $1 ORDER BY created_at ASC`,
                        [folder.id]
                    ),
            ]);

            const isPersonalVault = folder.folder_type === 'personal_vault';
            const isSubSuspended = !sub || sub.status === 'suspended';
            if (isSubSuspended && !isPersonalVault) {
                return res.status(403).json({ error: 'This studio gallery is currently paused. Please contact your photographer.' });
            }

            if (needsPin) {
                res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
                return res.status(200).json({
                    requiresPin: true,
                    folder: {
                        id: folder.id,
                        name: folder.name,
                        client_name: folder.client_name,
                        studio_name: folder.business_name || folder.display_name,
                        logo_url: folder.logo_url,
                    },
                    files: [],
                });
            }

            const files = filesRes.rows || [];
            const unlockFeeKes = Number(folder.unlock_fee_kes || 0);
            const isPaymentUnlocked = (unlockFeeKes <= 0 || Boolean(folder.is_payment_unlocked)) && !(isPersonalVault && isSubSuspended);

            let personalVaultStats: any = null;
            let personalAlbums: any[] = [];
            if (isPersonalVault) {
                const [usageQ, albumsQ] = await Promise.all([
                    pool.query(
                        `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes, COUNT(*)::int AS file_count
                         FROM public.photo_vault_files WHERE photographer_id = $1`,
                        [folder.photographer_id]
                    ).catch(() => ({ rows: [{ used_bytes: 0, file_count: 0 }] })),
                    pool.query(
                        `SELECT f.id, f.name, f.share_slug, f.created_at, COUNT(vf.id)::int AS file_count
                         FROM public.photo_vault_folders f
                         LEFT JOIN public.photo_vault_files vf ON vf.folder_id = f.id
                         WHERE f.photographer_id = $1 AND f.folder_type = 'personal_vault'
                         GROUP BY f.id
                         ORDER BY f.created_at DESC`,
                        [folder.photographer_id]
                    ).catch(() => ({ rows: [] })),
                ]);
                const quotaGb = Number(sub?.quota_gb || 40);
                personalVaultStats = {
                    quotaGb,
                    quotaBytes: Math.round(quotaGb * 1024 * 1024 * 1024),
                    usedBytes: Number(usageQ.rows?.[0]?.used_bytes || 0),
                    fileCount: Number(usageQ.rows?.[0]?.file_count || 0),
                    status: isSubSuspended ? 'expired' : (sub?.status || 'active'),
                    isExpired: isSubSuspended,
                    expiresAt: sub?.expires_at || null,
                    planName: sub?.plan_name || `${quotaGb} GB Personal Memory Vault`,
                };
                personalAlbums = albumsQ.rows || [];
            }

            res.setHeader('Cache-Control', 'private, max-age=15, stale-while-revalidate=60');
            return res.status(200).json({
                requiresPin: false,
                folder: {
                    id: folder.id,
                    name: folder.name,
                    client_name: folder.client_name,
                    studio_name: folder.business_name || folder.display_name,
                    logo_url: folder.logo_url,
                    phone_number: folder.phone_number,
                    unlock_fee_kes: unlockFeeKes,
                    is_payment_unlocked: isPaymentUnlocked,
                    payment_ref: folder.payment_ref || null,
                    folder_type: folder.folder_type || 'client_delivery',
                    selection_mode: Boolean(folder.selection_mode),
                    selection_limit: Number(folder.selection_limit || 0),
                    extra_photo_price_kes: Number(folder.extra_photo_price_kes || 0),
                    selection_deadline: folder.selection_deadline || null,
                    selection_submitted_at: folder.selection_submitted_at || null,
                    selection_payment_ref: folder.selection_payment_ref || null,
                    selection_extra_paid_kes: Number(folder.selection_extra_paid_kes || 0),
                },
                personalVault: personalVaultStats,
                personalAlbums,
                files: files.map((f: any) => {
                    const cfgForFile = f.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
                    const localUrl = `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(f.id)}&slug=${encodeURIComponent(slug)}`;
                    // In Print/Album Selection Mode (or an expired Personal Vault awaiting renewal), let the client view previews
                    // while keeping full-res download_url locked until payment/renewal is completed.
                    const canPreview = isPaymentUnlocked || Boolean(folder.selection_mode) || isPersonalVault;
                    return {
                        ...f,
                        preview_url: canPreview
                            ? (f.storage_provider !== 'local_db' && cfgForFile
                                ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'inline')
                                : `${localUrl}&disp=inline`)
                            : null,
                        download_url: isPaymentUnlocked
                            ? (f.storage_provider !== 'local_db' && cfgForFile
                                ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'attachment')
                                : localUrl)
                            : null,
                    };
                }),
            });
        }

        // -------------------------------------------------------------------
        // POST: Client Proofing — Toggle Favorite / Print Selection & Note
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'toggle_favorite') {
            const { slug, fileId, isFavorite, clientNote } = req.body || {};
            if (!slug || !fileId) return res.status(400).json({ error: 'slug and fileId are required' });

            const lockCheck = await pool.query(
                `SELECT selection_submitted_at FROM public.photo_vault_folders WHERE share_slug = $1 AND is_shared = TRUE LIMIT 1`,
                [slug]
            );
            if (lockCheck.rows[0]?.selection_submitted_at) {
                return res.status(409).json({ error: 'Your final print selection has already been submitted and locked. Contact your photographer to make changes.' });
            }

            const { rows } = await pool.query(
                `UPDATE public.photo_vault_files fi
                 SET is_client_favorite = COALESCE($1, NOT fi.is_client_favorite),
                     client_note = COALESCE($2, fi.client_note)
                 FROM public.photo_vault_folders fo
                 WHERE fi.id = $3 AND fi.folder_id = fo.id AND fo.share_slug = $4 AND fo.is_shared = TRUE
                 RETURNING fi.id, fi.is_client_favorite, fi.client_note`,
                [isFavorite !== undefined ? Boolean(isFavorite) : null, clientNote !== undefined ? String(clientNote).slice(0, 200) : null, fileId, slug]
            );
            if (!rows[0]) return res.status(404).json({ error: 'File not found in shared gallery' });
            return res.status(200).json({ file: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Client Submits Final Print / Album Selection (with auto extra-photo M-Pesa upsell)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'submit_selection') {
            const { slug, paymentRef, clientPhone } = req.body || {};
            if (!slug) return res.status(400).json({ error: 'Gallery slug is required.' });

            const fRes = await pool.query(
                `SELECT f.*, ph.phone_number AS studio_phone, ph.business_name, ph.display_name
                 FROM public.photo_vault_folders f
                 JOIN public.photo_photographers ph ON ph.id = f.photographer_id
                 WHERE f.share_slug = $1 AND f.is_shared = TRUE LIMIT 1`,
                [slug]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Gallery not found.' });
            if (folder.selection_submitted_at) {
                return res.status(200).json({ ok: true, alreadySubmitted: true, submittedAt: folder.selection_submitted_at });
            }

            const countRes = await pool.query(
                `SELECT COUNT(*)::int AS cnt FROM public.photo_vault_files WHERE folder_id = $1 AND is_client_favorite = TRUE`,
                [folder.id]
            );
            const selectedCount = Number(countRes.rows[0]?.cnt || 0);
            if (selectedCount === 0) {
                return res.status(400).json({ error: 'Please select at least 1 photo before submitting your print selection.' });
            }

            const limit = Math.max(0, Number(folder.selection_limit || 0));
            const extraPrice = Math.max(0, Number(folder.extra_photo_price_kes || 0));
            const extraCount = limit > 0 ? Math.max(0, selectedCount - limit) : 0;
            const extraFeeKes = Math.round(extraCount * extraPrice * 100) / 100;
            const cleanRef = paymentRef ? String(paymentRef).trim().toUpperCase().slice(0, 60) : null;

            if (extraFeeKes > 0 && !cleanRef) {
                return res.status(402).json({
                    error: `You selected ${extraCount} extra photo(s) above the ${limit}-photo package limit. Please pay KES ${extraFeeKes.toLocaleString()} via M-Pesa to submit.`,
                    extraCount,
                    extraFeeKes,
                });
            }

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                await client.query(
                    `UPDATE public.photo_vault_folders
                     SET selection_submitted_at = NOW(),
                         selection_payment_ref = COALESCE($1, selection_payment_ref),
                         selection_extra_paid_kes = $2,
                         updated_at = NOW()
                     WHERE id = $3`,
                    [cleanRef, extraFeeKes, folder.id]
                );
                if (extraFeeKes > 0) {
                    const photographerCredit = Math.round(extraFeeKes * 0.95 * 100) / 100;
                    await client.query(
                        `UPDATE public.photo_photographers
                         SET available_balance = available_balance + $1,
                             total_earned = total_earned + $1,
                             updated_at = NOW()
                         WHERE id = $2`,
                        [photographerCredit, folder.photographer_id]
                    );
                }
                const notifMsg = `${folder.client_name || 'Client'} submitted ${selectedCount} print selection(s) for "${folder.name}"${extraFeeKes > 0 ? ` (+${extraCount} extra photos · KES ${extraFeeKes.toLocaleString()} paid, ref ${cleanRef})` : ''}.`;
                await client.query(
                    `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message) VALUES ($1, 'selection_submitted', $2)`,
                    [folder.photographer_id, notifMsg]
                );
                await client.query('COMMIT');

                if (folder.studio_phone) {
                    sendPlatformSms(pool, folder.studio_phone, `EduAI Photo Studio: ${notifMsg}${clientPhone ? ` Client phone: ${clientPhone}` : ''}`).catch(() => {});
                }
                return res.status(200).json({
                    ok: true,
                    selectedCount,
                    extraCount,
                    extraFeeKes,
                    submittedAt: new Date().toISOString(),
                });
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            } finally {
                client.release();
            }
        }

        // -------------------------------------------------------------------
        // POST: Client Activates 40 GB / 100 GB Personal Memory Vault (KES 150/mo)
        // Instant zero-bandwidth album copy + KES 25 photographer referral bonus
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'activate_personal_vault') {
            const {
                clientPhone,
                clientName,
                accessPin,
                billingCycle = 'monthly',
                planCode = 'personal_40gb',
                paymentRef,
                sourceSlug,
                orderRef,
                originUrl,
            } = req.body || {};

            const digits = String(clientPhone || '').replace(/\D/g, '');
            const phone9 = digits.length >= 9 ? digits.slice(-9) : digits;
            if (phone9.length < 9) {
                return res.status(400).json({ error: 'Enter a valid M-Pesa phone number (e.g. 0712 345 678).' });
            }
            const cleanRef = String(paymentRef || '').trim().toUpperCase().slice(0, 60);
            if (!cleanRef) {
                return res.status(400).json({ error: 'M-Pesa payment reference is required.' });
            }
            const formattedPhone = `254${phone9}`;
            const personalUserId = `personal_${phone9}`;
            const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
            const targetCode = planCode === 'starter_100gb' ? 'starter_100gb' : 'personal_40gb';

            const planRes = await pool.query(`SELECT * FROM public.photo_vault_plans WHERE code = $1 LIMIT 1`, [targetCode]);
            const plan = planRes.rows[0] || {
                id: null,
                code: targetCode,
                name: targetCode === 'starter_100gb' ? 'Family Vault (100 GB)' : 'Personal Memory Vault (40 GB)',
                quota_gb: targetCode === 'starter_100gb' ? 100 : 40,
                monthly_price_kes: targetCode === 'starter_100gb' ? 300 : 150,
                annual_price_kes: targetCode === 'starter_100gb' ? 3000 : 1500,
            };
            const quotaGb = Number(plan.quota_gb || 40);
            const amountKes = Number(cycle === 'annual' ? plan.annual_price_kes : plan.monthly_price_kes);
            const durationDays = cycle === 'annual' ? 365 : 30;
            const referralBonusKes = cycle === 'annual' ? 250 : 25;

            const client = await pool.connect();
            try {
                await client.query('BEGIN');

                // 1. Find or create personal vault owner row in photo_photographers
                let ownerRes = await client.query(
                    `SELECT * FROM public.photo_photographers WHERE user_id = $1 LIMIT 1`,
                    [personalUserId]
                );
                let owner = ownerRes.rows[0];
                const displayName = String(clientName || '').trim() || `Personal Vault (${formattedPhone})`;
                if (!owner) {
                    const insOwner = await client.query(
                        `INSERT INTO public.photo_photographers (user_id, display_name, business_name, phone_number, mpesa_phone_number, verification_status)
                         VALUES ($1, $2, $3, $4, $4, 'verified')
                         RETURNING *`,
                        [personalUserId, displayName, `${displayName} — Personal Vault`, formattedPhone]
                    );
                    owner = insOwner.rows[0];
                }

                // 2. Activate or renew personal 40 GB / 100 GB subscription
                const startsAt = new Date();
                const expiresAt = new Date(startsAt.getTime() + durationDays * 86400000);
                const graceUntil = new Date(expiresAt.getTime() + 14 * 86400000);
                await client.query(
                    `UPDATE public.photo_vault_subscriptions
                     SET status = 'cancelled', updated_at = NOW()
                     WHERE photographer_id = $1 AND status IN ('active', 'grace')`,
                    [owner.id]
                );
                if (plan.id) {
                    await client.query(
                        `INSERT INTO public.photo_vault_subscriptions
                            (photographer_id, plan_id, billing_cycle, amount_kes, quota_gb, status, auto_renew_from_wallet, payment_method, payment_ref, starts_at, expires_at, grace_until)
                         VALUES ($1,$2,$3,$4,$5,'active',FALSE,'mpesa',$6,$7,$8,$9)`,
                        [owner.id, plan.id, cycle, amountKes, quotaGb, cleanRef, startsAt.toISOString(), expiresAt.toISOString(), graceUntil.toISOString()]
                    );
                }

                // 3. Zero-bandwidth instant copy of source album into client's Personal Vault
                let referringPhotographerId: string | null = null;
                let folderName = 'My Saved Memories';
                let copiedCount = 0;
                const cleanPin = accessPin ? String(accessPin).trim().slice(0, 12) : null;
                const personalSlug = makeSlug(`${displayName.slice(0, 20)}-vault`);

                let sourceFiles: any[] = [];
                if (sourceSlug) {
                    const srcFRes = await client.query(
                        `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND is_shared = TRUE LIMIT 1`,
                        [String(sourceSlug).trim()]
                    );
                    const srcFolder = srcFRes.rows[0];
                    if (srcFolder) {
                        referringPhotographerId = srcFolder.photographer_id;
                        folderName = srcFolder.name || folderName;
                        const sf = await client.query(
                            `SELECT file_name, content_type, size_bytes, storage_provider, storage_key, public_url, is_raw
                             FROM public.photo_vault_files WHERE folder_id = $1`,
                            [srcFolder.id]
                        );
                        sourceFiles = sf.rows || [];
                    }
                } else if (orderRef) {
                    const ordRes = await client.query(
                        `SELECT o.id, o.photographer_id, e.title AS event_title
                         FROM public.photo_orders o
                         LEFT JOIN public.photo_events e ON e.id = o.event_id
                         WHERE o.order_ref = $1 LIMIT 1`,
                        [String(orderRef).trim()]
                    ).catch(() => ({ rows: [] }));
                    const ord = ordRes.rows?.[0];
                    if (ord) {
                        referringPhotographerId = ord.photographer_id;
                        folderName = ord.event_title ? `${ord.event_title} (Saved)` : folderName;
                    }
                }

                const newFolderRes = await client.query(
                    `INSERT INTO public.photo_vault_folders
                        (photographer_id, name, client_name, client_phone, folder_type, share_slug, access_pin, is_shared, unlock_fee_kes, is_payment_unlocked)
                     VALUES ($1,$2,$3,$4,'personal_vault',$5,$6,TRUE,0,TRUE)
                     RETURNING *`,
                    [owner.id, folderName, displayName, formattedPhone, personalSlug, cleanPin]
                );
                const newFolder = newFolderRes.rows[0];

                for (const sf of sourceFiles) {
                    await client.query(
                        `INSERT INTO public.photo_vault_files
                            (folder_id, photographer_id, file_name, content_type, size_bytes, storage_provider, storage_key, public_url, is_raw)
                         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                        [
                            newFolder.id,
                            owner.id,
                            sf.file_name,
                            sf.content_type || 'image/jpeg',
                            Number(sf.size_bytes || 0),
                            sf.storage_provider || 'r2',
                            sf.storage_key,
                            sf.public_url || null,
                            Boolean(sf.is_raw),
                        ]
                    );
                    copiedCount++;
                }

                // 4. Credit referring photographer KES 25 (or KES 250 annual) referral bonus
                if (referringPhotographerId && referringPhotographerId !== owner.id) {
                    await client.query(
                        `UPDATE public.photo_photographers
                         SET available_balance = available_balance + $1,
                             total_earned = total_earned + $1,
                             updated_at = NOW()
                         WHERE id = $2`,
                        [referralBonusKes, referringPhotographerId]
                    );
                    await client.query(
                        `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                         VALUES ($1, 'referral_bonus', $2)`,
                        [
                            referringPhotographerId,
                            `Referral Bonus! ${displayName} activated a ${quotaGb} GB Personal Memory Vault — KES ${referralBonusKes} credited to your Studio Wallet!`,
                        ]
                    );
                }

                await client.query('COMMIT');

                const baseOrigin = String(originUrl || 'https://portal.eduai.co.ke').replace(/\/$/, '');
                const personalUrl = `${baseOrigin}/?view=vault&slug=${encodeURIComponent(personalSlug)}`;
                const pinText = cleanPin ? ` PIN: ${cleanPin}.` : '';
                sendPlatformSms(
                    pool,
                    formattedPhone,
                    `Your ${quotaGb} GB Personal Memory Vault is active! ${copiedCount > 0 ? `${copiedCount} photo(s) saved safely. ` : ''}Open anytime: ${personalUrl}${pinText}`
                ).catch(() => {});

                return res.status(200).json({
                    ok: true,
                    personalSlug,
                    personalUrl,
                    quotaGb,
                    amountKes,
                    copiedCount,
                    expiresAt: expiresAt.toISOString(),
                });
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            } finally {
                client.release();
            }
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Presign Phone Photo Upload (with duplicate detection)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_upload_presign') {
            const { slug, pin = '', fileName, contentType = 'image/jpeg', sizeBytes = 0 } = req.body || {};
            if (!slug || !fileName) return res.status(400).json({ error: 'slug and fileName are required' });

            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }

            const sub = await getActiveVaultSubscription(pool, folder.photographer_id);
            if (!sub || sub.status === 'suspended') {
                return res.status(402).json({ error: 'Your Personal Memory Vault subscription has expired. Renew via M-Pesa to back up more photos.' });
            }

            const cleanName = String(fileName).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140) || 'photo.jpg';
            const fileSize = Math.max(0, Number(sizeBytes || 0));

            // Automatic duplicate detection: skip re-uploading if same filename & exact byte size already backed up
            const dupRes = await pool.query(
                `SELECT id, file_name, size_bytes FROM public.photo_vault_files
                 WHERE folder_id = $1 AND LOWER(file_name) = LOWER($2) AND size_bytes = $3 LIMIT 1`,
                [folder.id, cleanName, fileSize]
            );
            if (dupRes.rows[0]) {
                return res.status(200).json({ duplicate: true, existingFileId: dupRes.rows[0].id });
            }

            const usageRes = await pool.query(
                `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes FROM public.photo_vault_files WHERE photographer_id = $1`,
                [folder.photographer_id]
            );
            const usedBytes = Number(usageRes.rows[0]?.used_bytes || 0);
            const quotaBytes = Math.round(Number(sub.quota_gb || 40) * 1024 * 1024 * 1024);
            if (usedBytes + fileSize > quotaBytes) {
                return res.status(413).json({ error: `Your ${sub.quota_gb} GB Personal Vault is full. Upgrade to 100 GB Family Vault (KES 300/mo) to keep backing up.` });
            }

            const tierCfg = getVaultS3Config(sub.storage_class || 'b2_archive') || s3Cfg;
            const storageKey = `personal/${folder.photographer_id}/${folder.id}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${cleanName}`;

            if (tierCfg) {
                const uploadUrl = signS3PresignedUrl(tierCfg, 'PUT', storageKey, 900);
                return res.status(200).json({
                    mode: 'presigned_put',
                    uploadUrl,
                    storageProvider: tierCfg.provider,
                    storageKey,
                    publicUrl: tierCfg.publicBaseUrl ? `${tierCfg.publicBaseUrl}/${storageKey}` : null,
                });
            }
            if (fileSize > 4 * 1024 * 1024) {
                return res.status(413).json({ error: 'File too large for fallback storage.' });
            }
            return res.status(200).json({
                mode: 'local_db',
                storageProvider: 'local_db',
                storageKey,
                contentType,
            });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Commit Uploaded Phone Photo
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_upload_commit') {
            const { slug, pin = '', fileName, contentType = 'image/jpeg', sizeBytes = 0, storageProvider = 'r2', storageKey, publicUrl, dataBase64 } = req.body || {};
            if (!slug || !fileName || !storageKey) return res.status(400).json({ error: 'slug, fileName, and storageKey are required' });

            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }

            const { rows } = await pool.query(
                `INSERT INTO public.photo_vault_files
                    (folder_id, photographer_id, file_name, content_type, size_bytes, storage_provider, storage_key, public_url, data_base64, is_raw)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                 RETURNING id, file_name, content_type, size_bytes, storage_provider, storage_key, is_raw, is_client_favorite, client_note, created_at`,
                [
                    folder.id,
                    folder.photographer_id,
                    String(fileName).slice(0, 200),
                    String(contentType),
                    Math.max(0, Number(sizeBytes || 0)),
                    String(storageProvider),
                    String(storageKey),
                    publicUrl || null,
                    storageProvider === 'local_db' ? (dataBase64 || null) : null,
                    isRawFilename(String(fileName)),
                ]
            );
            const f = rows[0];
            const cfgForFile = f.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
            const localUrl = `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(f.id)}&slug=${encodeURIComponent(slug)}`;
            return res.status(200).json({
                file: {
                    ...f,
                    preview_url: f.storage_provider !== 'local_db' && cfgForFile
                        ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'inline')
                        : `${localUrl}&disp=inline`,
                    download_url: f.storage_provider !== 'local_db' && cfgForFile
                        ? buildVaultFileUrl(cfgForFile, f.storage_key, f.file_name, 3600, 'attachment')
                        : localUrl,
                },
            });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Delete Photo to Free Space
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_file_delete') {
            const { slug, pin = '', fileId } = req.body || {};
            if (!slug || !fileId) return res.status(400).json({ error: 'slug and fileId are required' });
            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }
            const fileRowRes = await pool.query(
                `DELETE FROM public.photo_vault_files WHERE id = $1 AND folder_id = $2 RETURNING storage_provider, storage_key`,
                [fileId, folder.id]
            );
            const deletedFile = fileRowRes.rows[0];
            if (deletedFile && deletedFile.storage_provider !== 'local_db' && String(deletedFile.storage_key || '').startsWith('personal/')) {
                const refCheck = await pool.query(
                    `SELECT 1 FROM public.photo_vault_files WHERE storage_key = $1 LIMIT 1`,
                    [deletedFile.storage_key]
                ).catch(() => ({ rows: [{ exists: 1 }] }));
                if (!refCheck.rows.length) {
                    const cfgForFile = deletedFile.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
                    if (cfgForFile) {
                        const delUrl = signS3PresignedUrl(cfgForFile, 'DELETE', deletedFile.storage_key, 120);
                        await fetch(delUrl, { method: 'DELETE' }).catch(() => null);
                    }
                }
            }
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Create New Album inside Client Portal
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_create_album') {
            const { slug, pin = '', albumName } = req.body || {};
            const cleanName = String(albumName || '').trim().slice(0, 80);
            if (!slug || !cleanName) return res.status(400).json({ error: 'slug and albumName are required' });
            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }
            const sub = await getActiveVaultSubscription(pool, folder.photographer_id);
            if (!sub || sub.status === 'suspended') {
                return res.status(402).json({ error: 'Your Personal Memory Vault subscription has expired. Renew via M-Pesa first.' });
            }
            const newSlug = makeSlug(`${cleanName.slice(0, 20)}-vault`);
            const ins = await pool.query(
                `INSERT INTO public.photo_vault_folders
                    (photographer_id, name, client_name, client_phone, folder_type, share_slug, access_pin, is_shared, unlock_fee_kes, is_payment_unlocked)
                 VALUES ($1,$2,$3,$4,'personal_vault',$5,$6,TRUE,0,TRUE)
                 RETURNING id, name, share_slug, created_at`,
                [folder.photographer_id, cleanName, folder.client_name, folder.client_phone, newSlug, folder.access_pin || null]
            );
            return res.status(200).json({
                album: { ...ins.rows[0], file_count: 0 },
            });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Find / Recover My Vault by Phone + PIN
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_vault_lookup') {
            const { phone, pin = '' } = req.body || {};
            const digits = String(phone || '').replace(/\D/g, '');
            const phone9 = digits.length >= 9 ? digits.slice(-9) : digits;
            if (phone9.length < 9) {
                return res.status(400).json({ error: 'Enter the M-Pesa phone number you used to activate your Personal Vault.' });
            }
            const personalUserId = `personal_${phone9}`;
            const ownerRes = await pool.query(
                `SELECT id, display_name FROM public.photo_photographers WHERE user_id = $1 LIMIT 1`,
                [personalUserId]
            );
            const owner = ownerRes.rows[0];
            if (!owner) {
                return res.status(404).json({ error: 'No Personal Memory Vault was found for this phone number.' });
            }
            const foldersRes = await pool.query(
                `SELECT f.id, f.name, f.share_slug, f.access_pin, f.created_at, COUNT(vf.id)::int AS file_count
                 FROM public.photo_vault_folders f
                 LEFT JOIN public.photo_vault_files vf ON vf.folder_id = f.id
                 WHERE f.photographer_id = $1 AND f.folder_type = 'personal_vault' AND f.is_shared = TRUE
                 GROUP BY f.id
                 ORDER BY f.created_at DESC`,
                [owner.id]
            );
            const folders = foldersRes.rows || [];
            if (!folders.length) {
                return res.status(404).json({ error: 'No Personal Memory Vault albums were found for this phone number.' });
            }
            const expectedPin = folders.find((f: any) => f.access_pin)?.access_pin || null;
            if (expectedPin) {
                if (!String(pin || '').trim()) {
                    return res.status(200).json({
                        requiresPin: true,
                        ownerName: owner.display_name,
                        albumCount: folders.length,
                        albums: [],
                    });
                }
                if (expectedPin !== String(pin).trim()) {
                    return res.status(403).json({ error: 'Incorrect vault PIN. Please try again.' });
                }
            }
            return res.status(200).json({
                requiresPin: false,
                ownerName: owner.display_name,
                albums: folders.map((f: any) => ({
                    id: f.id,
                    name: f.name,
                    share_slug: f.share_slug,
                    file_count: Number(f.file_count || 0),
                    created_at: f.created_at,
                })),
            });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Update Album Name & Vault PIN
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_update_settings') {
            const { slug, pin = '', albumName, newPin } = req.body || {};
            if (!slug) return res.status(400).json({ error: 'slug is required' });
            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }

            let updatedName = folder.name;
            if (typeof albumName === 'string' && albumName.trim()) {
                updatedName = albumName.trim().slice(0, 80);
                await pool.query(
                    `UPDATE public.photo_vault_folders SET name = $1, updated_at = NOW() WHERE id = $2`,
                    [updatedName, folder.id]
                );
            }

            let hasPin = Boolean(folder.access_pin);
            if (typeof newPin === 'string') {
                const cleanNewPin = newPin.trim().slice(0, 12) || null;
                await pool.query(
                    `UPDATE public.photo_vault_folders SET access_pin = $1, updated_at = NOW()
                     WHERE photographer_id = $2 AND folder_type = 'personal_vault'`,
                    [cleanNewPin, folder.photographer_id]
                );
                hasPin = Boolean(cleanNewPin);
            }

            return res.status(200).json({ ok: true, albumName: updatedName, hasPin });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Bulk Move or Delete Selected Files
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_bulk_action') {
            const { slug, pin = '', fileIds, operation, targetFolderId } = req.body || {};
            const ids = Array.isArray(fileIds) ? fileIds.map((x: any) => String(x || '').trim()).filter(Boolean) : [];
            if (!slug || !ids.length || !['delete', 'move'].includes(String(operation))) {
                return res.status(400).json({ error: 'slug, fileIds, and valid operation (delete|move) are required' });
            }
            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }

            if (operation === 'move') {
                if (!targetFolderId) return res.status(400).json({ error: 'targetFolderId is required for move' });
                const targetRes = await pool.query(
                    `SELECT id FROM public.photo_vault_folders
                     WHERE id = $1 AND photographer_id = $2 AND folder_type = 'personal_vault' LIMIT 1`,
                    [String(targetFolderId).trim(), folder.photographer_id]
                );
                if (!targetRes.rows[0]) return res.status(404).json({ error: 'Target album not found.' });
                const mv = await pool.query(
                    `UPDATE public.photo_vault_files SET folder_id = $1
                     WHERE folder_id = $2 AND id = ANY($3::uuid[])`,
                    [targetRes.rows[0].id, folder.id, ids]
                );
                return res.status(200).json({ ok: true, affectedCount: mv.rowCount || 0 });
            }

            // Bulk delete + clean up unreferenced personal/ objects in R2/B2
            const delRes = await pool.query(
                `DELETE FROM public.photo_vault_files
                 WHERE folder_id = $1 AND id = ANY($2::uuid[])
                 RETURNING storage_provider, storage_key`,
                [folder.id, ids]
            );
            const deletedRows = delRes.rows || [];
            for (const row of deletedRows) {
                if (row.storage_provider !== 'local_db' && String(row.storage_key || '').startsWith('personal/')) {
                    const refCheck = await pool.query(
                        `SELECT 1 FROM public.photo_vault_files WHERE storage_key = $1 LIMIT 1`,
                        [row.storage_key]
                    ).catch(() => ({ rows: [{ exists: 1 }] }));
                    if (!refCheck.rows.length) {
                        const cfgForFile = row.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
                        if (cfgForFile) {
                            const delUrl = signS3PresignedUrl(cfgForFile, 'DELETE', row.storage_key, 120);
                            await fetch(delUrl, { method: 'DELETE' }).catch(() => null);
                        }
                    }
                }
            }
            return res.status(200).json({ ok: true, affectedCount: deletedRows.length });
        }

        // -------------------------------------------------------------------
        // POST: Personal Memory Vault — Renew or Upgrade Plan via M-Pesa
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'personal_renew') {
            const { slug, pin = '', planCode = 'personal_40gb', billingCycle = 'monthly', paymentRef } = req.body || {};
            if (!slug || !paymentRef) return res.status(400).json({ error: 'slug and paymentRef are required' });
            const fRes = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND folder_type = 'personal_vault' LIMIT 1`,
                [String(slug).trim()]
            );
            const folder = fRes.rows[0];
            if (!folder) return res.status(404).json({ error: 'Personal vault not found.' });
            if (folder.access_pin && folder.access_pin !== String(pin || '').trim()) {
                return res.status(403).json({ error: 'Invalid vault PIN.' });
            }
            const targetCode = planCode === 'starter_100gb' ? 'starter_100gb' : 'personal_40gb';
            const planRes = await pool.query(`SELECT * FROM public.photo_vault_plans WHERE code = $1 LIMIT 1`, [targetCode]);
            const plan = planRes.rows[0];
            if (!plan) return res.status(404).json({ error: 'Plan not found' });

            const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
            const durationDays = cycle === 'annual' ? 365 : 30;
            const amountKes = Number(cycle === 'annual' ? plan.annual_price_kes : plan.monthly_price_kes);
            const startsAt = new Date();
            const expiresAt = new Date(startsAt.getTime() + durationDays * 86400000);
            const graceUntil = new Date(expiresAt.getTime() + 14 * 86400000);

            await pool.query(
                `UPDATE public.photo_vault_subscriptions SET status = 'cancelled', updated_at = NOW()
                 WHERE photographer_id = $1 AND status IN ('active', 'grace')`,
                [folder.photographer_id]
            );
            await pool.query(
                `INSERT INTO public.photo_vault_subscriptions
                    (photographer_id, plan_id, billing_cycle, amount_kes, quota_gb, status, auto_renew_from_wallet, payment_method, payment_ref, starts_at, expires_at, grace_until)
                 VALUES ($1,$2,$3,$4,$5,'active',FALSE,'mpesa',$6,$7,$8,$9)`,
                [folder.photographer_id, plan.id, cycle, amountKes, Number(plan.quota_gb), String(paymentRef).trim().toUpperCase(), startsAt.toISOString(), expiresAt.toISOString(), graceUntil.toISOString()]
            );
            return res.status(200).json({ ok: true, quotaGb: Number(plan.quota_gb), expiresAt: expiresAt.toISOString() });
        }

        // -------------------------------------------------------------------
        // POST: Photographer Reopens a Submitted Print Selection
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'reopen_selection') {
            const { folderId, photographerId } = req.body || {};
            if (!folderId || !photographerId) return res.status(400).json({ error: 'folderId and photographerId are required' });
            const { rows } = await pool.query(
                `UPDATE public.photo_vault_folders
                 SET selection_submitted_at = NULL, updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *`,
                [folderId, photographerId]
            );
            if (!rows[0]) return res.status(404).json({ error: 'Folder not found' });
            return res.status(200).json({ folder: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Client unlocks a payment-gated Vault Delivery Gallery
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'unlock_gallery') {
            const { slug, paymentRef, clientPhone } = req.body || {};
            if (!slug || !String(paymentRef || '').trim()) {
                return res.status(400).json({ error: 'Gallery slug and M-Pesa payment reference are required.' });
            }
            const cleanRef = String(paymentRef).trim().toUpperCase().slice(0, 60);
            const { rows } = await pool.query(
                `SELECT * FROM public.photo_vault_folders WHERE share_slug = $1 AND is_shared = TRUE LIMIT 1`,
                [slug]
            );
            const folder = rows[0];
            if (!folder) return res.status(404).json({ error: 'Gallery not found.' });
            if (folder.is_payment_unlocked || Number(folder.unlock_fee_kes || 0) <= 0) {
                return res.status(200).json({ ok: true, alreadyUnlocked: true });
            }

            const fee = Number(folder.unlock_fee_kes || 0);
            const photographerCredit = Math.round(fee * 0.95 * 100) / 100; // 5% platform delivery fee

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                await client.query(
                    `UPDATE public.photo_vault_folders
                     SET is_payment_unlocked = TRUE, payment_ref = $1, unlocked_at = NOW(), updated_at = NOW()
                     WHERE id = $2`,
                    [cleanRef, folder.id]
                );
                await client.query(
                    `UPDATE public.photo_photographers
                     SET available_balance = available_balance + $1,
                         total_earned = total_earned + $1,
                         updated_at = NOW()
                     WHERE id = $2`,
                    [photographerCredit, folder.photographer_id]
                );
                await client.query(
                    `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                     VALUES ($1, 'gallery_unlocked', $2)`,
                    [
                        folder.photographer_id,
                        `Client unlocked "${folder.name}" (M-Pesa Ref: ${cleanRef}${clientPhone ? ` · ${clientPhone}` : ''}). KES ${photographerCredit.toLocaleString()} credited to your Studio Wallet.`,
                    ]
                );
                await client.query('COMMIT');

                // Phase 2 Auto-SMS: Send unlocked gallery link receipt to client (non-blocking)
                const notifyPhone = clientPhone || folder.client_phone;
                if (notifyPhone) {
                    const phMeta = await pool.query(
                        `SELECT display_name, business_name, phone_number FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                        [folder.photographer_id]
                    ).catch(() => ({ rows: [] }));
                    const studio = phMeta.rows[0]?.business_name || phMeta.rows[0]?.display_name || 'Studio';
                    const baseOrigin = String(process.env.PUBLIC_PORTAL_URL || 'https://portal.eduai.co.ke').replace(/\/$/, '');
                    const link = `${baseOrigin}/?vault=${encodeURIComponent(folder.share_slug)}`;
                    await trySendAutoStudioSms({
                        pool,
                        photographerId: folder.photographer_id,
                        trigger: 'gallery_delivery',
                        recipientPhone: String(notifyPhone),
                        recipientName: folder.client_name || null,
                        vars: {
                            client: folder.client_name || 'there',
                            studio,
                            link,
                            pin: folder.access_pin || '',
                            pin_part: folder.access_pin ? ` PIN: ${folder.access_pin}` : '',
                            fee_part: ' (Paid - Unlocked)',
                            amount: fee.toLocaleString(),
                            phone: phMeta.rows[0]?.phone_number || '',
                        },
                    });
                }

                return res.status(200).json({ ok: true, unlocked: true, paymentRef: cleanRef });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        // -------------------------------------------------------------------
        // GET/POST: Daily Auto-Renew & Expiry Notification Cron
        // -------------------------------------------------------------------
        if (action === 'cron_renew_and_notify') {
            const { rows: subs } = await pool.query(`
                SELECT s.*, p.name AS plan_name, p.monthly_price_kes, p.annual_price_kes,
                       ph.available_balance, ph.display_name, ph.phone_number
                FROM public.photo_vault_subscriptions s
                JOIN public.photo_vault_plans p ON p.id = s.plan_id
                JOIN public.photo_photographers ph ON ph.id = s.photographer_id
                WHERE s.status IN ('active', 'grace')
            `);

            const now = Date.now();
            let autoRenewed = 0;
            let movedToGrace = 0;
            let suspended = 0;
            let remindersSent = 0;

            for (const s of subs) {
                const expMs = new Date(s.expires_at).getTime();
                const graceMs = s.grace_until ? new Date(s.grace_until).getTime() : expMs + 14 * 86400000;
                const daysLeft = Math.ceil((expMs - now) / 86400000);

                if (daysLeft <= 1 && s.auto_renew_from_wallet) {
                    const price = s.billing_cycle === 'annual' ? Number(s.annual_price_kes || 0) : Number(s.monthly_price_kes || 0);
                    const avail = Number(s.available_balance || 0);
                    if (price > 0 && avail >= price) {
                        const durationDays = s.billing_cycle === 'annual' ? 365 : 30;
                        const newExp = new Date(Math.max(now, expMs) + durationDays * 86400000);
                        const newGrace = new Date(newExp.getTime() + 14 * 86400000);
                        await pool.query(
                            `UPDATE public.photo_photographers SET available_balance = available_balance - $1, updated_at = NOW() WHERE id = $2`,
                            [price, s.photographer_id]
                        );
                        await pool.query(
                            `UPDATE public.photo_vault_subscriptions
                             SET status = 'active', expires_at = $1, grace_until = $2, updated_at = NOW()
                             WHERE id = $3`,
                            [newExp.toISOString(), newGrace.toISOString(), s.id]
                        );
                        const msg = `Your ${s.plan_name} Cloud Vault auto-renewed for KES ${price.toLocaleString()} from your Studio Wallet. Valid until ${newExp.toLocaleDateString()}.`;
                        await pool.query(
                            `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                             VALUES ($1, 'auto_renewed', $2)`,
                            [s.photographer_id, msg]
                        );
                        await sendPlatformSms(pool, s.phone_number, `EduAI Cloud Vault: ${msg}`);
                        autoRenewed++;
                        continue;
                    }
                }

                if (now > graceMs && s.status !== 'suspended') {
                    await pool.query(`UPDATE public.photo_vault_subscriptions SET status = 'suspended', updated_at = NOW() WHERE id = $1`, [s.id]);
                    const msg = `Your ${s.plan_name} Cloud Vault is suspended after the 14-day grace period. Renew now to re-enable client galleries & uploads.`;
                    await pool.query(
                        `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                         VALUES ($1, 'suspended', $2)`,
                        [s.photographer_id, msg]
                    );
                    await sendPlatformSms(pool, s.phone_number, `EduAI Cloud Vault: ${msg}`);
                    suspended++;
                    continue;
                }

                if (now > expMs && s.status === 'active') {
                    await pool.query(`UPDATE public.photo_vault_subscriptions SET status = 'grace', updated_at = NOW() WHERE id = $1`, [s.id]);
                    const msg = `Your ${s.plan_name} Cloud Vault expired. You have a 14-day grace period before client links pause. Renew via Wallet or M-Pesa.`;
                    await pool.query(
                        `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                         VALUES ($1, 'grace_started', $2)`,
                        [s.photographer_id, msg]
                    );
                    await sendPlatformSms(pool, s.phone_number, `EduAI Cloud Vault: ${msg}`);
                    movedToGrace++;
                    continue;
                }

                if (daysLeft === 3) {
                    const msg = `Reminder: Your ${s.plan_name} Cloud Vault renews in 3 days (${new Date(s.expires_at).toLocaleDateString()}).`;
                    await pool.query(
                        `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message)
                         VALUES ($1, 'expiring_soon', $2)`,
                        [s.photographer_id, msg]
                    );
                    await sendPlatformSms(pool, s.phone_number, `EduAI Cloud Vault: ${msg}`);
                    remindersSent++;
                }
            }

            // 48h Event Expiry → Cloud Vault upsell (each event falls in the 24–48h window exactly once per daily run)
            let eventUpsellsSent = 0;
            try {
                const { rows: expiring } = await pool.query(`
                    SELECT e.id, e.title, e.photographer_id, ph.phone_number,
                           (SELECT COUNT(*)::int FROM public.photo_items i WHERE i.event_id = e.id) AS photo_count,
                           EXISTS (
                               SELECT 1 FROM public.photo_vault_subscriptions s
                               WHERE s.photographer_id = e.photographer_id AND s.status = 'active'
                           ) AS has_vault
                    FROM public.photo_events e
                    JOIN public.photo_photographers ph ON ph.id = e.photographer_id
                    WHERE e.originals_delete_after IS NOT NULL
                      AND e.originals_delete_after > NOW() + INTERVAL '24 hours'
                      AND e.originals_delete_after <= NOW() + INTERVAL '48 hours'
                `);
                for (const ev of expiring) {
                    if (!ev.photo_count) continue;
                    const msg = ev.has_vault
                        ? `"${ev.title}" (${ev.photo_count} photos) auto-deletes in 48 hours. Tap "Vault" on the event in Photo Studio to keep them permanently in your Cloud Vault.`
                        : `"${ev.title}" (${ev.photo_count} photos) auto-deletes in 48 hours. Save them permanently: Cloud Vault 100 GB for just KES 300/mo. Open Photo Studio > Cloud Vault.`;
                    await pool.query(
                        `INSERT INTO public.photo_vault_notifications (photographer_id, kind, message) VALUES ($1, 'event_expiring', $2)`,
                        [ev.photographer_id, msg]
                    );
                    await sendPlatformSms(pool, ev.phone_number, `EduAI Photos: ${msg}`);
                    eventUpsellsSent++;
                }
            } catch (evErr) {
                console.warn('[api/photo-vault] Event expiry upsell skipped:', evErr);
            }

            // Phase 2 Auto-SMS: 24-hour Shoot Day reminders for confirmed bookings tomorrow
            let bookingRemindersSent = 0;
            try {
                await pool.query(
                    `ALTER TABLE public.photo_bookings ADD COLUMN IF NOT EXISTS reminder_sms_sent_at TIMESTAMPTZ`
                ).catch(() => {});
                const { rows: upcoming } = await pool.query(`
                    SELECT b.id, b.booking_ref, b.photographer_id, b.client_name, b.client_phone, b.event_date, b.venue,
                           ph.display_name, ph.business_name, ph.phone_number AS studio_phone
                    FROM public.photo_bookings b
                    JOIN public.photo_photographers ph ON ph.id = b.photographer_id
                    WHERE b.event_date = (CURRENT_DATE + 1)
                      AND b.status IN ('confirmed', 'deposit_paid')
                      AND b.reminder_sms_sent_at IS NULL
                      AND COALESCE(b.client_phone, '') <> ''
                `);
                for (const bk of upcoming) {
                    const sentRes = await trySendAutoStudioSms({
                        pool,
                        photographerId: bk.photographer_id,
                        trigger: 'booking_reminder',
                        recipientPhone: bk.client_phone,
                        recipientName: bk.client_name || null,
                        vars: {
                            studio: bk.business_name || bk.display_name || 'Studio',
                            date: bk.event_date ? new Date(bk.event_date).toLocaleDateString('en-KE') : 'tomorrow',
                            venue_part: bk.venue ? ` at ${bk.venue}` : '',
                            ref: bk.booking_ref || '',
                            phone: bk.studio_phone || '',
                        },
                    });
                    if (sentRes.sent) {
                        await pool.query(
                            `UPDATE public.photo_bookings SET reminder_sms_sent_at = NOW() WHERE id = $1`,
                            [bk.id]
                        ).catch(() => {});
                        bookingRemindersSent++;
                    }
                }
            } catch (remErr) {
                console.warn('[api/photo-vault] Booking reminder SMS skipped:', remErr);
            }

            return res.status(200).json({ ok: true, autoRenewed, movedToGrace, suspended, remindersSent, eventUpsellsSent, bookingRemindersSent });
        }

        // -------------------------------------------------------------------
        // GET: Download / Stream a Vault file
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'file_download') {
            const fileId = String(req.query.fileId || '').trim();
            if (!fileId) return res.status(400).json({ error: 'fileId is required' });

            const { rows } = await pool.query(`SELECT * FROM public.photo_vault_files WHERE id = $1 LIMIT 1`, [fileId]);
            const file = rows[0];
            if (!file) return res.status(404).json({ error: 'File not found' });

            const disp: 'inline' | 'attachment' = String(req.query.disp || '').toLowerCase() === 'inline' ? 'inline' : 'attachment';
            const cfgForFile = file.storage_provider === 's3' ? getVaultS3Config('b2_archive') : getVaultS3Config('r2_standard');
            if (file.storage_provider !== 'local_db' && cfgForFile) {
                const signed = buildVaultFileUrl(cfgForFile, file.storage_key, file.file_name, 900, disp);
                return res.redirect(302, signed);
            }

            // Check vault_blobs first, then fall back to photo_originals_files (for archived event photos)
            const blobRes = await pool.query(
                `SELECT content_type, data_base64 FROM public.photo_vault_blobs WHERE storage_key = $1 LIMIT 1`,
                [file.storage_key]
            );
            let blob = blobRes.rows[0];
            if (!blob) {
                const origRes = await pool.query(
                    `SELECT content_type, data_base64 FROM public.photo_originals_files WHERE path = $1 LIMIT 1`,
                    [file.storage_key]
                ).catch(() => ({ rows: [] }));
                blob = origRes.rows[0];
            }
            if (!blob && file.public_url) {
                return res.redirect(302, file.public_url);
            }
            if (!blob) return res.status(404).json({ error: 'File payload not found' });

            const buf = Buffer.from(blob.data_base64, 'base64');
            const safeName = sanitizeDownloadFilename(file.file_name).replace(/[^\x20-\x7E]/g, '_');
            res.setHeader('Content-Type', blob.content_type || file.content_type || 'application/octet-stream');
            res.setHeader('Content-Disposition', `${disp}; filename="${safeName}"`);
            res.setHeader('Cache-Control', disp === 'inline' ? 'private, max-age=3600' : 'private, no-store');
            return res.status(200).send(buf);
        }

        // -------------------------------------------------------------------
        // POST: Super Admin — Live R2 / S3 Connection & Permission Diagnostic
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'test_storage') {
            const r2Cfg = getVaultS3Config('r2_standard');
            const b2Cfg = getVaultS3Config('b2_archive');
            const targets: S3Config[] = [];
            if (r2Cfg) targets.push(r2Cfg);
            if (b2Cfg && (!r2Cfg || b2Cfg.endpoint !== r2Cfg.endpoint || b2Cfg.bucket !== r2Cfg.bucket)) {
                targets.push(b2Cfg);
            }

            if (targets.length === 0) {
                return res.status(200).json({
                    ok: false,
                    results: [],
                    hint: 'No R2 or S3 credentials are configured in the server environment yet.',
                });
            }

            const parseXmlTag = (xml: string, tag: string) => {
                const m = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'i'));
                return m ? m[1].trim() : null;
            };

            const results: any[] = [];
            for (const cfg of targets) {
                const testKey = `vault/_healthcheck/ping_${Date.now()}.txt`;
                const out: any = {
                    provider: cfg.providerLabel,
                    mode: cfg.provider,
                    bucket: cfg.bucket,
                    endpoint: cfg.endpoint,
                    region: cfg.region,
                    accessKeyLength: cfg.accessKeyId.length,
                    secretKeyLength: cfg.secretAccessKey.length,
                    putStatus: null,
                    getStatus: null,
                    deleteStatus: null,
                    corsOriginHeader: null,
                    errorCode: null,
                    errorMessage: null,
                    hint: null,
                    ok: false,
                };

                try {
                    // 1. Check OPTIONS CORS preflight
                    const optRes = await fetch(`${cfg.endpoint}/${encodeRfc3986(cfg.bucket)}/${testKey}`, {
                        method: 'OPTIONS',
                        headers: {
                            Origin: 'https://portal.eduai.co.ke',
                            'Access-Control-Request-Method': 'PUT',
                            'Access-Control-Request-Headers': 'content-type',
                        },
                    }).catch(() => null);
                    out.corsOriginHeader = optRes?.headers.get('access-control-allow-origin') || null;

                    // 2. Test signed PUT
                    const putUrl = signS3PresignedUrl(cfg, 'PUT', testKey, 120);
                    const putRes = await fetch(putUrl, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'text/plain' },
                        body: 'eduai-vault-healthcheck',
                    });
                    out.putStatus = putRes.status;

                    if (!putRes.ok) {
                        const xml = await putRes.text().catch(() => '');
                        out.errorCode = parseXmlTag(xml, 'Code');
                        out.errorMessage = parseXmlTag(xml, 'Message') || xml.slice(0, 200);
                        if (out.errorCode === 'SignatureDoesNotMatch') {
                            out.hint = 'Secret Access Key does not match Access Key ID. Copy the 64-character Secret Access Key from Cloudflare (NOT the 40-char Token value), save it in env vars, and redeploy.';
                        } else if (out.errorCode === 'AccessDenied' || out.errorCode === 'Unauthorized') {
                            out.hint = 'Token does not have Object Read & Write permission for this bucket. Create or edit the token in R2 → Manage R2 API Tokens → Object Read & Write on this bucket.';
                        } else if (out.errorCode === 'NoSuchBucket') {
                            out.hint = `Bucket "${cfg.bucket}" was not found under this account. Check R2_VAULT_BUCKET spelling.`;
                        } else if (out.errorCode === 'InvalidAccessKeyId') {
                            out.hint = 'Access Key ID was rejected. Check R2_ACCESS_KEY_ID matches the exact token Access Key ID.';
                        } else {
                            out.hint = `Cloud storage rejected PUT with HTTP ${putRes.status}. Check errorCode/errorMessage above.`;
                        }
                        results.push(out);
                        continue;
                    }

                    // 3. Test signed GET
                    const getUrl = signS3PresignedUrl(cfg, 'GET', testKey, 120);
                    const getRes = await fetch(getUrl, { method: 'GET' });
                    out.getStatus = getRes.status;

                    // 4. Clean up temporary healthcheck file
                    const delUrl = signS3PresignedUrl(cfg, 'DELETE', testKey, 120);
                    const delRes = await fetch(delUrl, { method: 'DELETE' }).catch(() => null);
                    out.deleteStatus = delRes?.status ?? null;

                    out.ok = putRes.ok && getRes.ok;
                    if (out.ok && !out.corsOriginHeader) {
                        out.hint = 'Server PUT/GET succeeded! Add a CORS policy allowing https://portal.eduai.co.ke for browser uploads.';
                    } else if (out.ok) {
                        out.hint = 'PUT, GET, DELETE, and CORS preflight all passed! Direct browser uploads are ready.';
                    }
                } catch (netErr: any) {
                    out.errorCode = 'NetworkError';
                    out.errorMessage = netErr?.message || String(netErr);
                    out.hint = 'Could not reach the storage endpoint from the server.';
                }

                results.push(out);
            }

            return res.status(200).json({
                ok: results.every(r => r.ok),
                results,
            });
        }

        // -------------------------------------------------------------------
        // GET: Super Admin Reseller Overview (P&L, MRR, Plans, Subscribers)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'admin_overview') {
            const [plansRes, subsRes, usageRes] = await Promise.all([
                pool.query(`SELECT * FROM public.photo_vault_plans ORDER BY sort_order ASC, quota_gb ASC`),
                pool.query(`
                    SELECT s.*,
                           p.name AS plan_name, p.code AS plan_code, p.monthly_price_kes, p.wholesale_cost_per_gb_kes, p.storage_class,
                           ph.display_name, ph.business_name, ph.phone_number,
                           COALESCE(u.used_bytes, 0)::bigint AS used_bytes,
                           COALESCE(u.file_count, 0)::int AS file_count
                    FROM public.photo_vault_subscriptions s
                    JOIN public.photo_vault_plans p ON p.id = s.plan_id
                    JOIN public.photo_photographers ph ON ph.id = s.photographer_id
                    LEFT JOIN (
                        SELECT photographer_id, SUM(size_bytes) AS used_bytes, COUNT(*) AS file_count
                        FROM public.photo_vault_files GROUP BY photographer_id
                    ) u ON u.photographer_id = s.photographer_id
                    ORDER BY s.created_at DESC
                `),
                pool.query(`SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes, COUNT(*)::int AS total_files FROM public.photo_vault_files`),
            ]);

            const activeSubs = subsRes.rows.filter((s: any) => s.status === 'active' || s.status === 'grace');
            const mrrKes = activeSubs.reduce((sum: number, s: any) => {
                const monthlyEq = s.billing_cycle === 'annual' ? Number(s.amount_kes || 0) / 12 : Number(s.amount_kes || 0);
                return sum + monthlyEq;
            }, 0);
            const totalQuotaSoldGb = activeSubs.reduce((sum: number, s: any) => sum + Number(s.quota_gb || 0), 0);
            const totalUsedBytes = Number(usageRes.rows[0]?.total_bytes || 0);
            const totalUsedGb = totalUsedBytes / (1024 * 1024 * 1024);

            // Actual wholesale cost is based on ACTUAL GB stored (the core SaaS reseller advantage!)
            const estimatedWholesaleCostKes = activeSubs.reduce((sum: number, s: any) => {
                const usedGb = Number(s.used_bytes || 0) / (1024 * 1024 * 1024);
                const costPerGb = Number(s.wholesale_cost_per_gb_kes || 1.95);
                return sum + usedGb * costPerGb;
            }, 0);
            const estimatedGrossProfitKes = Math.max(0, mrrKes - estimatedWholesaleCostKes);
            const grossMarginPct = mrrKes > 0 ? (estimatedGrossProfitKes / mrrKes) * 100 : 0;

            return res.status(200).json({
                plans: plansRes.rows,
                subscriptions: subsRes.rows,
                metrics: {
                    activeSubscribers: activeSubs.length,
                    mrrKes: Math.round(mrrKes * 100) / 100,
                    totalQuotaSoldGb: Math.round(totalQuotaSoldGb * 100) / 100,
                    totalUsedGb: Math.round(totalUsedGb * 1000) / 1000,
                    totalFiles: Number(usageRes.rows[0]?.total_files || 0),
                    utilizationPct: totalQuotaSoldGb > 0 ? Math.round((totalUsedGb / totalQuotaSoldGb) * 1000) / 10 : 0,
                    estimatedWholesaleCostKes: Math.round(estimatedWholesaleCostKes * 100) / 100,
                    estimatedGrossProfitKes: Math.round(estimatedGrossProfitKes * 100) / 100,
                    grossMarginPct: Math.round(grossMarginPct * 10) / 10,
                    providerConfigured: Boolean(s3Cfg),
                    providerName: s3Cfg ? s3Cfg.providerLabel : 'Local Fallback (Not connected to R2/B2 yet)',
                    proxyConfigured: Boolean(getVaultProxyConfig('r2')),
                    proxyUrl: getVaultProxyConfig('r2')?.baseUrl || null,
                },
            });
        }

        // -------------------------------------------------------------------
        // POST: Super Admin creates/updates a Vault Plan
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'plan_save') {
            const b = req.body || {};
            const code = String(b.code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
            const name = String(b.name || '').trim();
            if (!code || !name) return res.status(400).json({ error: 'Plan code and name are required' });

            const { rows } = await pool.query(
                `INSERT INTO public.photo_vault_plans
                    (code, name, description, quota_gb, monthly_price_kes, annual_price_kes, storage_class,
                     wholesale_cost_per_gb_kes, max_file_size_mb, allow_raw_files, allow_client_galleries, is_popular, is_active, sort_order)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                 ON CONFLICT (code) DO UPDATE SET
                    name = EXCLUDED.name,
                    description = EXCLUDED.description,
                    quota_gb = EXCLUDED.quota_gb,
                    monthly_price_kes = EXCLUDED.monthly_price_kes,
                    annual_price_kes = EXCLUDED.annual_price_kes,
                    storage_class = EXCLUDED.storage_class,
                    wholesale_cost_per_gb_kes = EXCLUDED.wholesale_cost_per_gb_kes,
                    max_file_size_mb = EXCLUDED.max_file_size_mb,
                    allow_raw_files = EXCLUDED.allow_raw_files,
                    allow_client_galleries = EXCLUDED.allow_client_galleries,
                    is_popular = EXCLUDED.is_popular,
                    is_active = EXCLUDED.is_active,
                    sort_order = EXCLUDED.sort_order,
                    updated_at = NOW()
                 RETURNING *`,
                [
                    code,
                    name,
                    String(b.description || ''),
                    Math.max(1, Number(b.quotaGb ?? b.quota_gb ?? 50)),
                    Math.max(0, Number(b.monthlyPriceKes ?? b.monthly_price_kes ?? 350)),
                    Math.max(0, Number(b.annualPriceKes ?? b.annual_price_kes ?? 3500)),
                    String(b.storageClass || b.storage_class || 'r2_standard'),
                    Math.max(0, Number(b.wholesaleCostPerGbKes ?? b.wholesale_cost_per_gb_kes ?? 1.95)),
                    Math.max(5, Number(b.maxFileSizeMb ?? b.max_file_size_mb ?? 250)),
                    b.allowRawFiles !== false,
                    b.allowClientGalleries !== false,
                    Boolean(b.isPopular ?? b.is_popular),
                    b.isActive !== false,
                    Number(b.sortOrder ?? b.sort_order ?? 10),
                ]
            );
            return res.status(200).json({ plan: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Subscribe / Upgrade / Renew a Vault Plan
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'subscribe') {
            const { photographerId, planId, billingCycle = 'monthly', paymentMethod = 'wallet', paymentRef, autoRenewFromWallet = true } = req.body || {};
            if (!photographerId || !planId) return res.status(400).json({ error: 'photographerId and planId are required' });

            const planRes = await pool.query(`SELECT * FROM public.photo_vault_plans WHERE id = $1 LIMIT 1`, [planId]);
            const plan = planRes.rows[0];
            if (!plan) return res.status(404).json({ error: 'Storage plan not found' });

            const cycle = billingCycle === 'annual' ? 'annual' : 'monthly';
            const amountKes = paymentMethod === 'admin_grant'
                ? 0
                : Number(cycle === 'annual' ? plan.annual_price_kes : plan.monthly_price_kes);
            const durationDays = cycle === 'annual' ? 365 : 30;

            const client = await pool.connect();
            try {
                await client.query('BEGIN');

                // Idempotency: if server reconciliation already activated this exact M-Pesa paymentRef, return it cleanly
                const cleanPayRef = paymentRef ? String(paymentRef).trim() : '';
                if (paymentMethod === 'mpesa' && cleanPayRef) {
                    const existingSub = await client.query(
                        `SELECT * FROM public.photo_vault_subscriptions
                         WHERE photographer_id = $1 AND payment_ref = $2 AND status = 'active'
                         ORDER BY created_at DESC LIMIT 1`,
                        [photographerId, cleanPayRef]
                    );
                    if (existingSub.rows[0]) {
                        await client.query('COMMIT');
                        return res.status(200).json({ subscription: existingSub.rows[0], plan, alreadyActivated: true });
                    }
                }

                if (paymentMethod === 'wallet' && amountKes > 0) {
                    const phRes = await client.query(
                        `SELECT available_balance FROM public.photo_photographers WHERE id = $1 FOR UPDATE`,
                        [photographerId]
                    );
                    const avail = Number(phRes.rows[0]?.available_balance || 0);
                    if (avail < amountKes) {
                        await client.query('ROLLBACK');
                        return res.status(400).json({
                            error: `Insufficient Studio Wallet balance (Available: KES ${avail.toLocaleString()}, Required: KES ${amountKes.toLocaleString()}). Choose M-Pesa payment or sell more photos first.`,
                        });
                    }
                    await client.query(
                        `UPDATE public.photo_photographers
                         SET available_balance = available_balance - $1, updated_at = NOW()
                         WHERE id = $2`,
                        [amountKes, photographerId]
                    );
                }

                // Mark previous active/grace subs superseded
                await client.query(
                    `UPDATE public.photo_vault_subscriptions
                     SET status = 'cancelled', updated_at = NOW()
                     WHERE photographer_id = $1 AND status IN ('active', 'grace')`,
                    [photographerId]
                );

                const startsAt = new Date();
                const expiresAt = new Date(startsAt.getTime() + durationDays * 86400000);
                const graceUntil = new Date(expiresAt.getTime() + 14 * 86400000);

                const subRes = await client.query(
                    `INSERT INTO public.photo_vault_subscriptions
                        (photographer_id, plan_id, billing_cycle, amount_kes, quota_gb, status, auto_renew_from_wallet, payment_method, payment_ref, starts_at, expires_at, grace_until)
                     VALUES ($1,$2,$3,$4,$5,'active',$6,$7,$8,$9,$10,$11)
                     RETURNING *`,
                    [
                        photographerId,
                        plan.id,
                        cycle,
                        amountKes,
                        Number(plan.quota_gb),
                        Boolean(autoRenewFromWallet),
                        String(paymentMethod),
                        paymentRef ? String(paymentRef).trim() : (paymentMethod === 'wallet' ? `WALLET-${Date.now()}` : null),
                        startsAt.toISOString(),
                        expiresAt.toISOString(),
                        graceUntil.toISOString(),
                    ]
                );

                await client.query('COMMIT');
                return res.status(200).json({ subscription: subRes.rows[0], plan });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        // -------------------------------------------------------------------
        // POST: Create / Update / Delete Vault Folder
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'folder_create') {
            const {
                photographerId, name, clientName, clientPhone, folderType = 'client_delivery',
                accessPin, isShared = false, unlockFeeKes = 0,
                selectionMode = false, selectionLimit = 0, extraPhotoPriceKes = 0, selectionDeadline = null,
            } = req.body || {};
            if (!photographerId || !String(name || '').trim()) {
                return res.status(400).json({ error: 'photographerId and folder name are required' });
            }
            const sub = await getActiveVaultSubscription(pool, photographerId);
            if (!sub || sub.status === 'suspended') {
                return res.status(402).json({ error: 'An active Studio Cloud Vault plan is required to create folders.' });
            }
            const slug = makeSlug(String(name));
            const fee = Math.max(0, Number(unlockFeeKes || 0));
            const selMode = Boolean(selectionMode) || folderType === 'print_selection';
            const selLimit = Math.max(0, Math.round(Number(selectionLimit || 0)));
            const selExtra = Math.max(0, Number(extraPhotoPriceKes || 0));
            const selDeadline = selectionDeadline ? new Date(selectionDeadline).toISOString() : null;
            const { rows } = await pool.query(
                `INSERT INTO public.photo_vault_folders
                    (photographer_id, name, client_name, client_phone, folder_type, share_slug, access_pin, is_shared, unlock_fee_kes, is_payment_unlocked, selection_mode, selection_limit, extra_photo_price_kes, selection_deadline)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                 RETURNING *`,
                [
                    photographerId,
                    String(name).trim(),
                    clientName ? String(clientName).trim() : null,
                    clientPhone ? String(clientPhone).trim() : null,
                    String(folderType),
                    slug,
                    accessPin ? String(accessPin).trim() : null,
                    Boolean(isShared),
                    fee,
                    fee <= 0,
                    selMode,
                    selLimit,
                    selExtra,
                    selDeadline,
                ]
            );
            return res.status(200).json({ folder: rows[0] });
        }

        if (req.method === 'POST' && action === 'folder_update') {
            const {
                folderId, photographerId, name, clientName, accessPin, isShared,
                selectionMode, selectionLimit, extraPhotoPriceKes, selectionDeadline,
            } = req.body || {};
            if (!folderId || !photographerId) return res.status(400).json({ error: 'folderId and photographerId are required' });
            const { rows } = await pool.query(
                `UPDATE public.photo_vault_folders
                 SET name = COALESCE($1, name),
                     client_name = COALESCE($2, client_name),
                     access_pin = $3,
                     is_shared = COALESCE($4, is_shared),
                     selection_mode = COALESCE($5, selection_mode),
                     selection_limit = COALESCE($6, selection_limit),
                     extra_photo_price_kes = COALESCE($7, extra_photo_price_kes),
                     selection_deadline = COALESCE($8, selection_deadline),
                     updated_at = NOW()
                 WHERE id = $9 AND photographer_id = $10
                 RETURNING *`,
                [
                    name !== undefined ? String(name).trim() : null,
                    clientName !== undefined ? String(clientName).trim() : null,
                    accessPin === '' ? null : (accessPin ?? null),
                    isShared !== undefined ? Boolean(isShared) : null,
                    selectionMode !== undefined ? Boolean(selectionMode) : null,
                    selectionLimit !== undefined ? Math.max(0, Math.round(Number(selectionLimit))) : null,
                    extraPhotoPriceKes !== undefined ? Math.max(0, Number(extraPhotoPriceKes)) : null,
                    selectionDeadline !== undefined ? (selectionDeadline ? new Date(selectionDeadline).toISOString() : null) : null,
                    folderId,
                    photographerId,
                ]
            );
            return res.status(200).json({ folder: rows[0] });
        }

        if (req.method === 'POST' && action === 'folder_delete') {
            const { folderId, photographerId } = req.body || {};
            if (!folderId || !photographerId) return res.status(400).json({ error: 'folderId and photographerId are required' });
            const filesRes = await pool.query(
                `SELECT storage_key FROM public.photo_vault_files WHERE folder_id = $1 AND photographer_id = $2`,
                [folderId, photographerId]
            );
            const keys = filesRes.rows.map((r: any) => r.storage_key).filter(Boolean);
            if (keys.length > 0) {
                await pool.query(`DELETE FROM public.photo_vault_blobs WHERE storage_key = ANY($1::text[])`, [keys]);
            }
            await pool.query(`DELETE FROM public.photo_vault_folders WHERE id = $1 AND photographer_id = $2`, [folderId, photographerId]);
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // POST: Presign Vault Upload (R2/S3 direct PUT or local fallback)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'file_presign') {
            const { photographerId, folderId, fileName, contentType = 'application/octet-stream', sizeBytes = 0 } = req.body || {};
            if (!photographerId || !folderId || !fileName) {
                return res.status(400).json({ error: 'photographerId, folderId, and fileName are required' });
            }

            const sub = await getActiveVaultSubscription(pool, photographerId);
            if (!sub || sub.status !== 'active') {
                return res.status(402).json({ error: 'Your Studio Cloud Vault subscription is inactive or in grace period. Renew to upload new files.' });
            }

            const maxBytes = Number(sub.max_file_size_mb || 250) * 1024 * 1024;
            if (Number(sizeBytes) > maxBytes) {
                return res.status(413).json({ error: `File exceeds your plan max file size of ${sub.max_file_size_mb} MB.` });
            }

            const usageRes = await pool.query(
                `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes FROM public.photo_vault_files WHERE photographer_id = $1`,
                [photographerId]
            );
            const usedBytes = Number(usageRes.rows[0]?.used_bytes || 0);
            const quotaBytes = Math.round(Number(sub.quota_gb || 0) * 1024 * 1024 * 1024);
            if (usedBytes + Number(sizeBytes) > quotaBytes) {
                return res.status(413).json({
                    error: `Studio Vault quota full (${(usedBytes / 1073741824).toFixed(2)} GB / ${sub.quota_gb} GB). Upgrade your Vault plan to upload more files.`,
                });
            }

            const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
            const storageKey = `vault/${photographerId}/${folderId}/${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeName}`;
            const activeS3 = getVaultS3Config(sub.storage_class);

            if (activeS3) {
                const uploadUrl = signS3PresignedUrl(activeS3, 'PUT', storageKey, 900);
                return res.status(200).json({
                    mode: 'presigned',
                    storageProvider: activeS3.provider,
                    storageKey,
                    uploadUrl,
                    publicUrl: activeS3.publicBaseUrl ? `${activeS3.publicBaseUrl}/${storageKey}` : null,
                });
            }

            return res.status(200).json({
                mode: 'inline',
                storageProvider: 'local_db',
                storageKey,
            });
        }

        // -------------------------------------------------------------------
        // POST: Commit Vault File Metadata (and optional inline base64 payload)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'file_commit') {
            const { photographerId, folderId, fileName, contentType = 'application/octet-stream', sizeBytes = 0, storageProvider = 'local_db', storageKey, publicUrl, dataBase64 } = req.body || {};
            if (!photographerId || !folderId || !fileName || !storageKey) {
                return res.status(400).json({ error: 'Missing required file fields' });
            }

            if (storageProvider === 'local_db' && dataBase64) {
                const cleanB64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
                await pool.query(
                    `INSERT INTO public.photo_vault_blobs (storage_key, content_type, data_base64, size_bytes)
                     VALUES ($1,$2,$3,$4)
                     ON CONFLICT (storage_key) DO UPDATE SET data_base64 = EXCLUDED.data_base64, size_bytes = EXCLUDED.size_bytes`,
                    [storageKey, contentType, cleanB64, Number(sizeBytes) || Buffer.byteLength(cleanB64, 'base64')]
                );
            }

            const { rows } = await pool.query(
                `INSERT INTO public.photo_vault_files
                    (folder_id, photographer_id, file_name, content_type, size_bytes, storage_provider, storage_key, public_url, is_raw)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                 RETURNING *`,
                [
                    folderId,
                    photographerId,
                    String(fileName).slice(0, 250),
                    String(contentType),
                    Number(sizeBytes || 0),
                    String(storageProvider),
                    String(storageKey),
                    publicUrl || null,
                    isRawFilename(String(fileName)),
                ]
            );
            return res.status(200).json({ file: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Delete Vault File
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'file_delete') {
            const { fileId, photographerId } = req.body || {};
            if (!fileId || !photographerId) return res.status(400).json({ error: 'fileId and photographerId are required' });

            const { rows } = await pool.query(
                `DELETE FROM public.photo_vault_files WHERE id = $1 AND photographer_id = $2 RETURNING storage_key`,
                [fileId, photographerId]
            );
            const key = rows[0]?.storage_key;
            if (key) {
                await pool.query(`DELETE FROM public.photo_vault_blobs WHERE storage_key = $1`, [key]);
            }
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // POST: 1-Click Archive Expiring Event → Permanent Cloud Vault Folder
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'archive_event') {
            const { photographerId, eventId } = req.body || {};
            if (!photographerId || !eventId) return res.status(400).json({ error: 'photographerId and eventId are required' });

            const sub = await getActiveVaultSubscription(pool, photographerId);
            if (!sub || sub.status !== 'active') {
                return res.status(402).json({
                    error: 'Activate a Studio Cloud Vault plan first to permanently archive expiring event photos.',
                });
            }

            const evRes = await pool.query(
                `SELECT id, title FROM public.photo_events WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [eventId, photographerId]
            );
            const ev = evRes.rows[0];
            if (!ev) return res.status(404).json({ error: 'Event not found' });

            const itemsRes = await pool.query(
                `SELECT id, title, original_path, preview_url, file_size_bytes
                 FROM public.photo_items
                 WHERE event_id = $1 AND photographer_id = $2`,
                [eventId, photographerId]
            );
            const items = itemsRes.rows;
            if (items.length === 0) {
                return res.status(400).json({ error: 'This event has no photos to archive.' });
            }

            const totalArchiveBytes = items.reduce((s: number, it: any) => s + Number(it.file_size_bytes || 0), 0);
            const usageRes = await pool.query(
                `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes FROM public.photo_vault_files WHERE photographer_id = $1`,
                [photographerId]
            );
            const usedBytes = Number(usageRes.rows[0]?.used_bytes || 0);
            const quotaBytes = Math.round(Number(sub.quota_gb || 0) * 1024 * 1024 * 1024);
            if (usedBytes + totalArchiveBytes > quotaBytes) {
                return res.status(413).json({
                    error: `Not enough Studio Vault space to archive this event (${(totalArchiveBytes / 1048576).toFixed(1)} MB needed). Upgrade your Vault plan.`,
                });
            }

            const folderName = `Event Archive: ${ev.title}`;
            const slug = makeSlug(folderName);
            const folderRes = await pool.query(
                `INSERT INTO public.photo_vault_folders
                    (photographer_id, name, folder_type, share_slug, is_shared, source_event_id)
                 VALUES ($1,$2,'event_archive',$3,FALSE,$4)
                 RETURNING *`,
                [photographerId, folderName.slice(0, 155), slug, ev.id]
            );
            const folder = folderRes.rows[0];

            let archivedCount = 0;
            for (const it of items) {
                const origPath = it.original_path || '';
                const newKey = `vault/${photographerId}/${folder.id}/${it.id}.jpg`;

                // Copy original blob into vault_blobs so Event auto-delete never breaks the archived copy!
                const origBlob = origPath
                    ? await pool.query(`SELECT content_type, data_base64, size_bytes FROM public.photo_originals_files WHERE path = $1 LIMIT 1`, [origPath]).catch(() => ({ rows: [] }))
                    : { rows: [] };

                if (origBlob.rows[0]) {
                    await pool.query(
                        `INSERT INTO public.photo_vault_blobs (storage_key, content_type, data_base64, size_bytes)
                         VALUES ($1,$2,$3,$4) ON CONFLICT (storage_key) DO NOTHING`,
                        [newKey, origBlob.rows[0].content_type || 'image/jpeg', origBlob.rows[0].data_base64, Number(origBlob.rows[0].size_bytes || it.file_size_bytes || 0)]
                    );
                }

                await pool.query(
                    `INSERT INTO public.photo_vault_files
                        (folder_id, photographer_id, file_name, content_type, size_bytes, storage_provider, storage_key, public_url, is_raw)
                     VALUES ($1,$2,$3,'image/jpeg',$4,'local_db',$5,$6,FALSE)`,
                    [
                        folder.id,
                        photographerId,
                        `${(it.title || 'photo').replace(/[^a-zA-Z0-9._-]/g, '_')}.jpg`,
                        Number(it.file_size_bytes || 0),
                        newKey,
                        it.preview_url || null,
                    ]
                );
                archivedCount++;
            }

            return res.status(200).json({
                folder,
                archivedCount,
                archivedBytes: totalArchiveBytes,
            });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-vault] Error:', err);
        return res.status(500).json({ error: err?.message || 'Vault API error' });
    }
}
