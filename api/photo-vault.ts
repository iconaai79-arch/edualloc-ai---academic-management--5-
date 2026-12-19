import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';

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
    `);

    await pool.query(`
        INSERT INTO public.photo_vault_plans
            (code, name, description, quota_gb, monthly_price_kes, annual_price_kes, storage_class, wholesale_cost_per_gb_kes, max_file_size_mb, allow_raw_files, allow_client_galleries, is_popular, is_active, sort_order)
        VALUES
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

const getVaultS3Config = (): S3Config | null => {
    const r2Account = process.env.R2_ACCOUNT_ID?.trim();
    const r2Key = process.env.R2_ACCESS_KEY_ID?.trim();
    const r2Secret = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const r2Bucket = (process.env.R2_VAULT_BUCKET || process.env.R2_BUCKET_NAME || '').trim();
    if (r2Account && r2Key && r2Secret && r2Bucket) {
        return {
            provider: 'r2',
            providerLabel: 'Cloudflare R2 (Zero-Egress)',
            endpoint: `https://${r2Account}.r2.cloudflarestorage.com`,
            bucket: r2Bucket,
            region: 'auto',
            accessKeyId: r2Key,
            secretAccessKey: r2Secret,
            publicBaseUrl: process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, ''),
        };
    }

    const s3Endpoint = process.env.VAULT_S3_ENDPOINT?.trim().replace(/\/$/, '');
    const s3Key = process.env.VAULT_S3_ACCESS_KEY?.trim();
    const s3Secret = process.env.VAULT_S3_SECRET_KEY?.trim();
    const s3Bucket = process.env.VAULT_S3_BUCKET?.trim();
    if (s3Endpoint && s3Key && s3Secret && s3Bucket) {
        return {
            provider: 's3',
            providerLabel: s3Endpoint.includes('backblazeb2') ? 'Backblaze B2 (S3)' : 'S3-Compatible Object Storage',
            endpoint: s3Endpoint,
            bucket: s3Bucket,
            region: process.env.VAULT_S3_REGION?.trim() || 'us-east-1',
            accessKeyId: s3Key,
            secretAccessKey: s3Secret,
            publicBaseUrl: process.env.VAULT_PUBLIC_BASE_URL?.trim().replace(/\/$/, ''),
        };
    }
    return null;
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
    expiresSeconds = 900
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
    queryParams.sort((a, b) => a[0].localeCompare(b[0]));
    const canonicalQuery = queryParams
        .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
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

    try {
        await ensureVaultTables(pool);
    } catch (err: any) {
        console.error('[api/photo-vault] Schema init error:', err);
        return res.status(500).json({ error: err?.message || 'Vault schema initialization failed' });
    }

    const action = String(req.query.action || req.body?.action || '').trim();
    const s3Cfg = getVaultS3Config();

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

            const [sub, usageRes, foldersRes, plansRes] = await Promise.all([
                getActiveVaultSubscription(pool, photographerId),
                pool.query(
                    `SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes, COUNT(*)::int AS file_count
                     FROM public.photo_vault_files WHERE photographer_id = $1`,
                    [photographerId]
                ),
                pool.query(
                    `SELECT f.*,
                            COUNT(fi.id)::int AS file_count,
                            COALESCE(SUM(fi.size_bytes), 0)::bigint AS total_bytes
                     FROM public.photo_vault_folders f
                     LEFT JOIN public.photo_vault_files fi ON fi.folder_id = f.id
                     WHERE f.photographer_id = $1
                     GROUP BY f.id
                     ORDER BY f.created_at DESC`,
                    [photographerId]
                ),
                pool.query(`SELECT * FROM public.photo_vault_plans WHERE is_active = TRUE ORDER BY sort_order ASC, quota_gb ASC`),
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

            const files = rows.map((f: any) => ({
                ...f,
                download_url:
                    f.storage_provider !== 'local_db' && s3Cfg
                        ? (s3Cfg.publicBaseUrl ? `${s3Cfg.publicBaseUrl}/${f.storage_key}` : signS3PresignedUrl(s3Cfg, 'GET', f.storage_key, 3600))
                        : `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(f.id)}`,
            }));

            return res.status(200).json({ files });
        }

        // -------------------------------------------------------------------
        // GET: Public Client Delivery Gallery (by share_slug)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'public_gallery') {
            const slug = String(req.query.slug || '').trim();
            const pin = String(req.query.pin || '').trim();
            if (!slug) return res.status(400).json({ error: 'slug is required' });

            const { rows: fRows } = await pool.query(
                `SELECT f.*, ph.display_name, ph.business_name, ph.logo_url, ph.accent_color, ph.phone_number
                 FROM public.photo_vault_folders f
                 JOIN public.photo_photographers ph ON ph.id = f.photographer_id
                 WHERE f.share_slug = $1 AND f.is_shared = TRUE
                 LIMIT 1`,
                [slug]
            );
            const folder = fRows[0];
            if (!folder) return res.status(404).json({ error: 'Gallery not found or sharing is disabled.' });

            const sub = await getActiveVaultSubscription(pool, folder.photographer_id);
            if (!sub || sub.status === 'suspended') {
                return res.status(403).json({ error: 'This studio gallery is currently paused. Please contact your photographer.' });
            }

            if (folder.access_pin && folder.access_pin !== pin) {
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

            const { rows: files } = await pool.query(
                `SELECT id, file_name, content_type, size_bytes, storage_provider, storage_key, is_raw, created_at
                 FROM public.photo_vault_files WHERE folder_id = $1 ORDER BY created_at ASC`,
                [folder.id]
            );

            return res.status(200).json({
                requiresPin: false,
                folder: {
                    id: folder.id,
                    name: folder.name,
                    client_name: folder.client_name,
                    studio_name: folder.business_name || folder.display_name,
                    logo_url: folder.logo_url,
                    phone_number: folder.phone_number,
                },
                files: files.map((f: any) => ({
                    ...f,
                    download_url:
                        f.storage_provider !== 'local_db' && s3Cfg
                            ? (s3Cfg.publicBaseUrl ? `${s3Cfg.publicBaseUrl}/${f.storage_key}` : signS3PresignedUrl(s3Cfg, 'GET', f.storage_key, 3600))
                            : `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(f.id)}&slug=${encodeURIComponent(slug)}`,
                })),
            });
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

            if (file.storage_provider !== 'local_db' && s3Cfg) {
                const signed = signS3PresignedUrl(s3Cfg, 'GET', file.storage_key, 900);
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
            res.setHeader('Content-Type', blob.content_type || file.content_type || 'application/octet-stream');
            res.setHeader('Content-Disposition', `inline; filename="${file.file_name.replace(/"/g, '')}"`);
            res.setHeader('Cache-Control', 'private, max-age=3600');
            return res.status(200).send(buf);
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
            const { photographerId, name, clientName, clientPhone, folderType = 'client_delivery', accessPin, isShared = false } = req.body || {};
            if (!photographerId || !String(name || '').trim()) {
                return res.status(400).json({ error: 'photographerId and folder name are required' });
            }
            const sub = await getActiveVaultSubscription(pool, photographerId);
            if (!sub || sub.status === 'suspended') {
                return res.status(402).json({ error: 'An active Studio Cloud Vault plan is required to create folders.' });
            }
            const slug = makeSlug(String(name));
            const { rows } = await pool.query(
                `INSERT INTO public.photo_vault_folders
                    (photographer_id, name, client_name, client_phone, folder_type, share_slug, access_pin, is_shared)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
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
                ]
            );
            return res.status(200).json({ folder: rows[0] });
        }

        if (req.method === 'POST' && action === 'folder_update') {
            const { folderId, photographerId, name, clientName, accessPin, isShared } = req.body || {};
            if (!folderId || !photographerId) return res.status(400).json({ error: 'folderId and photographerId are required' });
            const { rows } = await pool.query(
                `UPDATE public.photo_vault_folders
                 SET name = COALESCE($1, name),
                     client_name = COALESCE($2, client_name),
                     access_pin = $3,
                     is_shared = COALESCE($4, is_shared),
                     updated_at = NOW()
                 WHERE id = $5 AND photographer_id = $6
                 RETURNING *`,
                [
                    name !== undefined ? String(name).trim() : null,
                    clientName !== undefined ? String(clientName).trim() : null,
                    accessPin === '' ? null : (accessPin ?? null),
                    isShared !== undefined ? Boolean(isShared) : null,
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

            if (s3Cfg) {
                const uploadUrl = signS3PresignedUrl(s3Cfg, 'PUT', storageKey, 900);
                return res.status(200).json({
                    mode: 'presigned',
                    storageProvider: s3Cfg.provider,
                    storageKey,
                    uploadUrl,
                    publicUrl: s3Cfg.publicBaseUrl ? `${s3Cfg.publicBaseUrl}/${storageKey}` : null,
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
