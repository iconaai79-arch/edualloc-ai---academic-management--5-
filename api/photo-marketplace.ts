import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { verifySessionToken } from './_sessionAuth';

let _pgPool: any = null;
let _schemaChecked = false;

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
        const isLocal = cleanConnString.includes('localhost') || cleanConnString.includes('127.0.0.1') || cleanConnString.includes('postgres:') || cleanConnString.includes('sslmode=disable');
        _pgPool = new Pool({
            connectionString: cleanConnString,
            ssl: isLocal ? false : { rejectUnauthorized: false },
            max: 6,
            idleTimeoutMillis: 15000,
            connectionTimeoutMillis: 8000,
        });
        return _pgPool;
    } catch (err) {
        console.warn('[api/photo-marketplace] PG pool init failed:', err);
        return null;
    }
};

const ensureAuxTables = async (pool: any) => {
    if (_schemaChecked) return;
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS public.photo_originals_files (
                path TEXT PRIMARY KEY,
                content_type TEXT DEFAULT 'image/jpeg',
                data_base64 TEXT NOT NULL,
                size_bytes BIGINT DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT NOW()
            );
        `);
        await pool.query(`
            ALTER TABLE public.photo_marketplace_settings
                ADD COLUMN IF NOT EXISTS storage_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 50.00,
                ADD COLUMN IF NOT EXISTS retention_days INTEGER NOT NULL DEFAULT 90,
                ADD COLUMN IF NOT EXISTS smart_hd_compression BOOLEAN NOT NULL DEFAULT TRUE,
                ADD COLUMN IF NOT EXISTS booking_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                ADD COLUMN IF NOT EXISTS print_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00;
            ALTER TABLE public.photo_photographers
                ADD COLUMN IF NOT EXISTS studio_slug VARCHAR(80),
                ADD COLUMN IF NOT EXISTS bio TEXT,
                ADD COLUMN IF NOT EXISTS location VARCHAR(160),
                ADD COLUMN IF NOT EXISTS logo_url TEXT,
                ADD COLUMN IF NOT EXISTS cover_url TEXT,
                ADD COLUMN IF NOT EXISTS letterhead_url TEXT,
                ADD COLUMN IF NOT EXISTS footer_image_url TEXT,
                ADD COLUMN IF NOT EXISTS footer_note TEXT,
                ADD COLUMN IF NOT EXISTS accent_color VARCHAR(20) DEFAULT '#4f46e5',
                ADD COLUMN IF NOT EXISTS instagram_url TEXT,
                ADD COLUMN IF NOT EXISTS portfolio_photos JSONB DEFAULT '[]'::jsonb,
                ADD COLUMN IF NOT EXISTS print_delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 250.00,
                ADD COLUMN IF NOT EXISTS include_free_soft_copy_with_print BOOLEAN NOT NULL DEFAULT TRUE;
            ALTER TABLE public.photo_orders
                ADD COLUMN IF NOT EXISTS order_kind VARCHAR(20) NOT NULL DEFAULT 'soft_copy',
                ADD COLUMN IF NOT EXISTS soft_copy_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                ADD COLUMN IF NOT EXISTS print_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                ADD COLUMN IF NOT EXISTS fulfillment_method VARCHAR(20) NOT NULL DEFAULT 'digital',
                ADD COLUMN IF NOT EXISTS delivery_address TEXT,
                ADD COLUMN IF NOT EXISTS fulfillment_status VARCHAR(30) NOT NULL DEFAULT 'completed',
                ADD COLUMN IF NOT EXISTS fulfillment_notes TEXT;
            ALTER TABLE public.photo_items
                ADD COLUMN IF NOT EXISTS face_descriptors JSONB DEFAULT '[]'::jsonb;
        `).catch(() => {});
        await pool.query(`
            CREATE TABLE IF NOT EXISTS public.photo_service_packages (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                title VARCHAR(160) NOT NULL,
                category VARCHAR(60) NOT NULL DEFAULT 'wedding',
                description TEXT,
                price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                deposit_pct NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
                duration_hours NUMERIC(5, 1),
                deliverables TEXT,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_clients (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                name VARCHAR(160) NOT NULL,
                phone_number VARCHAR(25) NOT NULL,
                email VARCHAR(160),
                notes TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_bookings (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                booking_ref VARCHAR(24) NOT NULL UNIQUE,
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                client_id UUID REFERENCES public.photo_clients(id) ON DELETE SET NULL,
                package_id UUID REFERENCES public.photo_service_packages(id) ON DELETE SET NULL,
                client_name VARCHAR(160) NOT NULL,
                client_phone VARCHAR(25) NOT NULL,
                client_email VARCHAR(160),
                event_title VARCHAR(200) NOT NULL,
                event_type VARCHAR(60) NOT NULL DEFAULT 'wedding',
                event_date DATE,
                venue VARCHAR(200),
                total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                deposit_required NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                booking_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                status VARCHAR(30) NOT NULL DEFAULT 'inquiry',
                notes TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_booking_payments (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                booking_id UUID NOT NULL REFERENCES public.photo_bookings(id) ON DELETE CASCADE,
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                payment_type VARCHAR(20) NOT NULL DEFAULT 'deposit',
                payment_method VARCHAR(20) NOT NULL DEFAULT 'mpesa',
                gross_amount NUMERIC(12, 2) NOT NULL,
                commission_pct_applied NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                platform_commission NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                photographer_earning NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                mpesa_receipt VARCHAR(60),
                checkout_request_id TEXT,
                status VARCHAR(20) NOT NULL DEFAULT 'pending',
                paid_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_print_products (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                name VARCHAR(120) NOT NULL,
                category VARCHAR(30) NOT NULL DEFAULT 'print',
                size_label VARCHAR(60) NOT NULL,
                price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                description TEXT,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_print_order_items (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                order_id UUID NOT NULL REFERENCES public.photo_orders(id) ON DELETE CASCADE,
                photo_id UUID NOT NULL REFERENCES public.photo_items(id) ON DELETE CASCADE,
                product_id UUID REFERENCES public.photo_print_products(id) ON DELETE SET NULL,
                product_name VARCHAR(120) NOT NULL,
                size_label VARCHAR(60) NOT NULL,
                category VARCHAR(30) NOT NULL DEFAULT 'print',
                quantity INTEGER NOT NULL DEFAULT 1,
                unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                line_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        `).catch(() => {});
        _schemaChecked = true;
    } catch (e) {
        console.warn('[api/photo-marketplace] aux table check warning:', e);
    }
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const normalizePhone = (raw: string): string => {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('254') && digits.length === 12) return digits;
    if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
    if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
    return digits;
};

const makeSlug = (title: string): string => {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'event';
    return `${base}-${Math.random().toString(36).slice(2, 7)}`;
};

const priceCartServer = (
    event: { price_per_photo: number; bundle_size?: number | null; bundle_price?: number | null; full_album_price?: number | null },
    photoCount: number,
    totalPhotosInEvent: number
): { amount: number; mode: 'per_photo' | 'bundle' | 'full_album' } => {
    const n = Math.max(0, Math.floor(photoCount));
    const perPhoto = n * Number(event.price_per_photo || 0);
    let amount = perPhoto;
    let mode: 'per_photo' | 'bundle' | 'full_album' = 'per_photo';

    if (event.bundle_size && event.bundle_size > 1 && event.bundle_price != null) {
        const blocks = Math.floor(n / event.bundle_size);
        const rest = n - blocks * event.bundle_size;
        const bundled = blocks * Number(event.bundle_price) + rest * Number(event.price_per_photo || 0);
        if (blocks > 0 && bundled < amount) {
            amount = bundled;
            mode = 'bundle';
        }
    }
    if (event.full_album_price != null && totalPhotosInEvent > 0 && n >= totalPhotosInEvent && Number(event.full_album_price) < amount) {
        amount = Number(event.full_album_price);
        mode = 'full_album';
    }
    return { amount: round2(amount), mode };
};

const getCaller = (req: VercelRequest): { userId: string | null; role: string | null } => {
    const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (auth) {
        const claims = verifySessionToken(auth);
        if (claims?.id) return { userId: String(claims.id), role: String(claims.role || '') };
    }
    const fallbackUser = req.body?.userId || req.query.userId;
    return { userId: fallbackUser ? String(fallbackUser) : null, role: null };
};

const getSettingsRow = async (pool: any) => {
    const r = await pool.query(`SELECT * FROM public.photo_marketplace_settings WHERE id = 1 LIMIT 1`);
    return r.rows[0] || {
        is_enabled: true,
        commission_pct: 15,
        min_withdrawal: 200,
        payout_hold_hours: 24,
        download_expiry_hours: 72,
        max_downloads_per_photo: 5,
        watermark_text: 'EduAI Photos',
        require_id_verification: true,
        storage_quota_gb: 50,
        retention_days: 90,
        smart_hd_compression: true,
        booking_commission_pct: 3,
        print_commission_pct: 5,
    };
};

const computePayoutFee = async (pool: any, amount: number): Promise<number> => {
    try {
        const r = await pool.query(`SELECT fee_amount FROM public.calculate_convenience_fee($1, 'TEACHER_WITHDRAWAL')`, [amount]);
        if (r.rows[0]?.fee_amount != null) return round2(Number(r.rows[0].fee_amount));
    } catch {
        // Fallback hybrid rule: KES 10 + 1%, min 10, max 75
    }
    const raw = round2(10 + amount * 0.01);
    return Math.min(75, Math.max(10, raw));
};

const getDiskOriginalsRoot = () => path.join(process.cwd(), 'storage', 'photo-originals');

const saveOriginalFile = async (pool: any, relPath: string, contentType: string, dataBase64: string, sizeBytes: number) => {
    const cleanRel = relPath.replace(/^[\\/]+/, '').replace(/\.\./g, '');
    try {
        const fullPath = path.join(getDiskOriginalsRoot(), cleanRel);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, Buffer.from(dataBase64, 'base64'));
        return;
    } catch {
        // Read-only filesystem (e.g. serverless) -> store in Postgres private table
    }
    await pool.query(
        `INSERT INTO public.photo_originals_files (path, content_type, data_base64, size_bytes)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (path) DO UPDATE SET data_base64 = EXCLUDED.data_base64, size_bytes = EXCLUDED.size_bytes`,
        [cleanRel, contentType, dataBase64, sizeBytes]
    );
};

const readOriginalFile = async (pool: any, relPath: string): Promise<{ buffer: Buffer; contentType: string } | null> => {
    const cleanRel = relPath.replace(/^[\\/]+/, '').replace(/\.\./g, '');
    try {
        const fullPath = path.join(getDiskOriginalsRoot(), cleanRel);
        if (fs.existsSync(fullPath)) {
            const ext = path.extname(fullPath).toLowerCase();
            const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
            return { buffer: fs.readFileSync(fullPath), contentType };
        }
    } catch {
        // fall through to DB
    }
    const r = await pool.query(`SELECT content_type, data_base64 FROM public.photo_originals_files WHERE path = $1 LIMIT 1`, [cleanRel]);
    if (r.rows[0]?.data_base64) {
        return {
            buffer: Buffer.from(r.rows[0].data_base64, 'base64'),
            contentType: r.rows[0].content_type || 'image/jpeg',
        };
    }
    return null;
};

const deleteOriginalFile = async (pool: any, relPath: string) => {
    const cleanRel = relPath.replace(/^[\\/]+/, '').replace(/\.\./g, '');
    try {
        const fullPath = path.join(getDiskOriginalsRoot(), cleanRel);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    } catch { /* ignore */ }
    await pool.query(`DELETE FROM public.photo_originals_files WHERE path = $1`, [cleanRel]).catch(() => {});
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) return res.status(500).json({ error: 'Database service not configured.' });
    await ensureAuxTables(pool);

    const action = String(req.query.action || req.body?.action || '').trim();

    try {
        // =====================================================================
        // PUBLIC GALLERY ENDPOINTS
        // =====================================================================
        if (action === 'events' && req.method === 'GET') {
            const r = await pool.query(`
                SELECT e.id, e.title, e.event_type, e.description, e.event_date, e.venue, e.slug, e.visibility,
                       e.price_per_photo, e.bundle_size, e.bundle_price, e.full_album_price, e.cover_photo_url, e.created_at,
                       json_build_object(
                           'id', p.id, 'display_name', p.display_name, 'business_name', p.business_name,
                           'studio_slug', p.studio_slug, 'logo_url', p.logo_url, 'location', p.location,
                           'phone_number', p.phone_number,
                           'print_delivery_fee', COALESCE(p.print_delivery_fee, 250),
                           'include_free_soft_copy_with_print', COALESCE(p.include_free_soft_copy_with_print, TRUE)
                       ) AS photo_photographers
                FROM public.photo_events e
                LEFT JOIN public.photo_photographers p ON p.id = e.photographer_id
                WHERE e.status = 'published' AND e.visibility = 'public'
                ORDER BY e.event_date DESC NULLS LAST, e.created_at DESC
                LIMIT 60
            `);
            return res.status(200).json({ events: r.rows });
        }

        if (action === 'event' && req.method === 'GET') {
            const slug = String(req.query.slug || '').trim();
            const code = String(req.query.code || '').trim().toUpperCase();
            if (!slug) return res.status(400).json({ error: 'Event slug is required.' });

            const evRes = await pool.query(`
                SELECT e.id, e.photographer_id, e.title, e.event_type, e.description, e.event_date, e.venue, e.slug,
                       e.visibility, e.access_code, e.status, e.price_per_photo, e.bundle_size, e.bundle_price,
                       e.full_album_price, e.cover_photo_url,
                       json_build_object(
                           'id', p.id, 'display_name', p.display_name, 'business_name', p.business_name,
                           'studio_slug', p.studio_slug, 'logo_url', p.logo_url, 'location', p.location,
                           'phone_number', p.phone_number,
                           'print_delivery_fee', COALESCE(p.print_delivery_fee, 250),
                           'include_free_soft_copy_with_print', COALESCE(p.include_free_soft_copy_with_print, TRUE)
                       ) AS photo_photographers
                FROM public.photo_events e
                LEFT JOIN public.photo_photographers p ON p.id = e.photographer_id
                WHERE e.slug = $1
                LIMIT 1
            `, [slug]);
            const ev = evRes.rows[0];
            if (!ev || ev.status !== 'published') return res.status(404).json({ error: 'Event not found or not published.' });

            const safeEvent = { ...ev, access_code: undefined };
            if (ev.visibility === 'code') {
                if (!code || code !== String(ev.access_code || '').trim().toUpperCase()) {
                    return res.status(200).json({ requiresCode: true, invalidCode: Boolean(code), event: safeEvent, photos: [] });
                }
            } else if (ev.visibility === 'private') {
                return res.status(403).json({ error: 'This event gallery is private.' });
            }

            const [phRes, printRes] = await Promise.all([
                pool.query(`
                    SELECT id, event_id, album, caption, preview_url, thumb_url, width, height, face_descriptors, created_at
                    FROM public.photo_items
                    WHERE event_id = $1 AND is_hidden = FALSE
                    ORDER BY created_at ASC
                `, [ev.id]),
                pool.query(`
                    SELECT id, photographer_id, name, category, size_label, price, description, is_active, sort_order
                    FROM public.photo_print_products
                    WHERE photographer_id = $1 AND is_active = TRUE
                    ORDER BY sort_order ASC, price ASC
                `, [ev.photographer_id]).catch(() => ({ rows: [] })),
            ]);
            return res.status(200).json({
                requiresCode: false,
                event: safeEvent,
                photos: phRes.rows,
                printProducts: printRes.rows,
            });
        }

        if (action === 'checkout' && req.method === 'POST') {
            const {
                eventId,
                photoIds = [],
                printItems = [],
                fulfillmentMethod = 'digital',
                deliveryAddress = '',
                buyerPhone,
                buyerName,
                accessCode,
            } = req.body || {};
            const cleanPhone = normalizePhone(buyerPhone);
            const rawSoftIds: string[] = Array.isArray(photoIds) ? photoIds.map(String).filter(Boolean) : [];
            const rawPrintItems: Array<{ photoId: string; productId: string; quantity: number }> = Array.isArray(printItems)
                ? printItems
                    .filter((x: any) => x && x.photoId && x.productId && Number(x.quantity) > 0)
                    .map((x: any) => ({
                        photoId: String(x.photoId),
                        productId: String(x.productId),
                        quantity: Math.min(100, Math.max(1, Math.floor(Number(x.quantity) || 1))),
                    }))
                : [];

            if (!eventId || (rawSoftIds.length === 0 && rawPrintItems.length === 0)) {
                return res.status(400).json({ error: 'Select at least one photo or print item.' });
            }
            if (!cleanPhone || cleanPhone.length < 10) return res.status(400).json({ error: 'Enter a valid M-Pesa phone number.' });

            const settingsRow = await getSettingsRow(pool);
            if (settingsRow.is_enabled === false) return res.status(403).json({ error: 'Photo marketplace is currently paused.' });

            const evRes = await pool.query(`
                SELECT e.*,
                       p.commission_override_pct AS photographer_commission_override,
                       COALESCE(p.print_delivery_fee, 250) AS photographer_delivery_fee,
                       COALESCE(p.include_free_soft_copy_with_print, TRUE) AS include_free_soft_copy_with_print
                FROM public.photo_events e
                LEFT JOIN public.photo_photographers p ON p.id = e.photographer_id
                WHERE e.id = $1 LIMIT 1
            `, [eventId]);
            const ev = evRes.rows[0];
            if (!ev || ev.status !== 'published') return res.status(404).json({ error: 'Event not available for purchase.' });
            if (ev.visibility === 'code' && String(accessCode || '').trim().toUpperCase() !== String(ev.access_code || '').trim().toUpperCase()) {
                return res.status(403).json({ error: 'Valid event access code is required.' });
            }

            const allReferencedPhotoIds = Array.from(new Set([...rawSoftIds, ...rawPrintItems.map(p => p.photoId)]));
            const phRes = await pool.query(
                `SELECT id FROM public.photo_items WHERE event_id = $1 AND is_hidden = FALSE AND id = ANY($2::uuid[])`,
                [ev.id, allReferencedPhotoIds]
            );
            const validPhotoIdSet = new Set<string>(phRes.rows.map((r: any) => String(r.id)));
            const validSoftIds = Array.from(new Set(rawSoftIds)).filter(id => validPhotoIdSet.has(id));
            const validPrintRequests = rawPrintItems.filter(it => validPhotoIdSet.has(it.photoId));

            if (validSoftIds.length === 0 && validPrintRequests.length === 0) {
                return res.status(400).json({ error: 'Selected photos are not available.' });
            }

            // Validate print products from authoritative server catalog
            let resolvedPrintLines: Array<{
                photoId: string;
                productId: string;
                productName: string;
                sizeLabel: string;
                category: string;
                quantity: number;
                unitPrice: number;
                lineTotal: number;
            }> = [];

            if (validPrintRequests.length > 0) {
                const productIds = Array.from(new Set(validPrintRequests.map(i => i.productId)));
                const prodRes = await pool.query(
                    `SELECT id, name, category, size_label, price FROM public.photo_print_products WHERE photographer_id = $1 AND is_active = TRUE AND id = ANY($2::uuid[])`,
                    [ev.photographer_id, productIds]
                );
                const prodMap = new Map<string, any>(prodRes.rows.map((p: any) => [String(p.id), p]));
                for (const reqItem of validPrintRequests) {
                    const prod = prodMap.get(reqItem.productId);
                    if (!prod) continue;
                    const unitPrice = round2(Number(prod.price || 0));
                    resolvedPrintLines.push({
                        photoId: reqItem.photoId,
                        productId: String(prod.id),
                        productName: String(prod.name),
                        sizeLabel: String(prod.size_label),
                        category: String(prod.category || 'print'),
                        quantity: reqItem.quantity,
                        unitPrice,
                        lineTotal: round2(unitPrice * reqItem.quantity),
                    });
                }
                if (resolvedPrintLines.length === 0 && validSoftIds.length === 0) {
                    return res.status(400).json({ error: 'Selected print products are no longer available.' });
                }
            }

            const hasPrints = resolvedPrintLines.length > 0;
            const includeFreeSoft = Boolean(ev.include_free_soft_copy_with_print);
            const printedPhotoIdSet = new Set<string>(resolvedPrintLines.map(l => l.photoId));

            // If free soft copy with print is enabled, don't charge again for soft copy of photos already being printed
            const chargeableSoftIds = includeFreeSoft
                ? validSoftIds.filter(id => !printedPhotoIdSet.has(id))
                : validSoftIds;

            // Downloadable soft-copy photos = explicitly selected soft copies + (if bonus enabled) printed photos
            const downloadablePhotoIds = Array.from(new Set([
                ...validSoftIds,
                ...(includeFreeSoft ? Array.from(printedPhotoIdSet) : []),
            ]));

            const cntRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.photo_items WHERE event_id = $1 AND is_hidden = FALSE`, [ev.id]);
            const totalEventPhotos = cntRes.rows[0]?.cnt || Math.max(chargeableSoftIds.length, 1);

            const { amount: softCopyAmount, mode: pricingMode } = chargeableSoftIds.length > 0
                ? priceCartServer(ev, chargeableSoftIds.length, totalEventPhotos)
                : { amount: 0, mode: 'per_photo' as const };

            const printAmount = round2(resolvedPrintLines.reduce((s, l) => s + l.lineTotal, 0));
            const cleanFulfillment = hasPrints
                ? (fulfillmentMethod === 'delivery' ? 'delivery' : 'pickup')
                : 'digital';
            const deliveryFee = cleanFulfillment === 'delivery' ? round2(Math.max(0, Number(ev.photographer_delivery_fee || 0))) : 0;
            const grossAmount = round2(softCopyAmount + printAmount + deliveryFee);

            const softCommissionPct = [ev.commission_override_pct, ev.photographer_commission_override, settingsRow.commission_pct ?? 15]
                .map(v => (v == null ? null : Number(v)))
                .find(v => v != null && isFinite(v) && v >= 0 && v <= 100) ?? 15;
            const printCommissionPct = Math.min(100, Math.max(0, Number(settingsRow.print_commission_pct ?? 5)));

            const softCommission = round2(softCopyAmount * (softCommissionPct / 100));
            const printCommission = round2((printAmount + deliveryFee) * (printCommissionPct / 100));
            const platformCommission = round2(softCommission + printCommission);
            const photographerEarning = round2(grossAmount - platformCommission);
            const effectiveCommissionPct = grossAmount > 0 ? round2((platformCommission / grossAmount) * 100) : softCommissionPct;

            const orderKind = hasPrints && validSoftIds.length > 0 ? 'mixed' : hasPrints ? 'print' : 'soft_copy';
            const prefix = hasPrints ? 'PRT' : 'PHO';
            const orderRef = `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            const initialFulfillmentStatus = !hasPrints
                ? (grossAmount === 0 ? 'completed' : 'pending_payment')
                : (grossAmount === 0 ? 'paid' : 'pending_payment');

            const ordRes = await pool.query(`
                INSERT INTO public.photo_orders (
                    order_ref, event_id, photographer_id, buyer_phone, buyer_name,
                    pricing_mode, photo_count, gross_amount, commission_pct_applied,
                    platform_commission, photographer_earning, status, paid_at,
                    order_kind, soft_copy_amount, print_amount, delivery_fee,
                    fulfillment_method, delivery_address, fulfillment_status
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
                RETURNING *
            `, [
                orderRef, ev.id, ev.photographer_id, cleanPhone, buyerName ? String(buyerName).trim().slice(0, 120) : null,
                pricingMode, Math.max(downloadablePhotoIds.length, resolvedPrintLines.reduce((s, l) => s + l.quantity, 0)),
                grossAmount, effectiveCommissionPct,
                platformCommission, photographerEarning, grossAmount === 0 ? 'paid' : 'pending',
                grossAmount === 0 ? new Date().toISOString() : null,
                orderKind, softCopyAmount, printAmount, deliveryFee,
                cleanFulfillment, deliveryAddress ? String(deliveryAddress).trim().slice(0, 300) : null, initialFulfillmentStatus
            ]);
            const order = ordRes.rows[0];

            const expiryHours = Number(settingsRow.download_expiry_hours || 72);
            const expiresAt = grossAmount === 0 ? new Date(Date.now() + expiryHours * 3600 * 1000).toISOString() : null;
            const downloads: Array<{ photoId: string; token: string; url: string }> = [];

            for (const photoId of downloadablePhotoIds) {
                const token = crypto.randomBytes(24).toString('hex');
                await pool.query(
                    `INSERT INTO public.photo_order_items (order_id, photo_id, download_token, expires_at) VALUES ($1,$2,$3,$4)`,
                    [order.id, photoId, token, expiresAt]
                );
                downloads.push({ photoId, token, url: `/api/photo-marketplace?action=download&token=${token}` });
            }

            for (const pl of resolvedPrintLines) {
                await pool.query(
                    `INSERT INTO public.photo_print_order_items (order_id, photo_id, product_id, product_name, size_label, category, quantity, unit_price, line_total)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                    [order.id, pl.photoId, pl.productId, pl.productName, pl.sizeLabel, pl.category, pl.quantity, pl.unitPrice, pl.lineTotal]
                );
            }

            return res.status(200).json({
                orderId: order.id,
                orderRef: order.order_ref,
                orderKind,
                grossAmount: Number(order.gross_amount),
                softCopyAmount,
                printAmount,
                deliveryFee,
                pricingMode: order.pricing_mode,
                photoCount: order.photo_count,
                status: order.status,
                downloads: grossAmount === 0 ? downloads : [],
            });
        }

        if (action === 'confirm_payment' && req.method === 'POST') {
            const { orderId, checkoutRequestId, mpesaReceipt } = req.body || {};
            if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

            const ordRes = await pool.query(`SELECT * FROM public.photo_orders WHERE id = $1 LIMIT 1`, [orderId]);
            const order = ordRes.rows[0];
            if (!order) return res.status(404).json({ error: 'Order not found.' });

            const settingsRow = await getSettingsRow(pool);
            const expiryHours = Number(settingsRow.download_expiry_hours || 72);
            const holdHours = Number(settingsRow.payout_hold_hours ?? 24);

            if (order.status !== 'paid') {
                const nowIso = new Date().toISOString();
                const expiresAt = new Date(Date.now() + expiryHours * 3600 * 1000).toISOString();
                const releaseImmediate = holdHours <= 0;

                const upd = await pool.query(`
                    UPDATE public.photo_orders
                       SET status = 'paid',
                           checkout_request_id = COALESCE($2, checkout_request_id),
                           mpesa_receipt = COALESCE($3, mpesa_receipt),
                           paid_at = $4,
                           earning_released_at = $5,
                           fulfillment_status = CASE WHEN COALESCE(order_kind, 'soft_copy') = 'soft_copy' THEN 'completed' ELSE 'paid' END,
                           updated_at = $4
                     WHERE id = $1 AND status = 'pending'
                     RETURNING *
                `, [order.id, checkoutRequestId || null, mpesaReceipt || null, nowIso, releaseImmediate ? nowIso : null]);

                if (upd.rows.length > 0) {
                    await pool.query(`UPDATE public.photo_order_items SET expires_at = $2 WHERE order_id = $1`, [order.id, expiresAt]);
                    const earning = Number(order.photographer_earning || 0);
                    await pool.query(`
                        UPDATE public.photo_photographers
                           SET available_balance = available_balance + $2,
                               pending_balance = pending_balance + $3,
                               total_earned = total_earned + $4,
                               updated_at = NOW()
                         WHERE id = $1
                    `, [order.photographer_id, releaseImmediate ? earning : 0, releaseImmediate ? 0 : earning, earning]);
                }
            }

            const itemsRes = await pool.query(
                `SELECT photo_id, download_token, expires_at FROM public.photo_order_items WHERE order_id = $1`,
                [order.id]
            );
            return res.status(200).json({
                status: 'paid',
                orderRef: order.order_ref,
                downloads: itemsRes.rows.map((i: any) => ({
                    photoId: i.photo_id,
                    token: i.download_token,
                    expiresAt: i.expires_at,
                    url: `/api/photo-marketplace?action=download&token=${i.download_token}`,
                })),
            });
        }

        if (action === 'download' && req.method === 'GET') {
            const token = String(req.query.token || '').trim();
            if (!token) return res.status(400).json({ error: 'Download token is required.' });

            const itemRes = await pool.query(`
                SELECT oi.id, oi.download_count, oi.expires_at, o.status AS order_status, pi.original_path
                FROM public.photo_order_items oi
                JOIN public.photo_orders o ON o.id = oi.order_id
                JOIN public.photo_items pi ON pi.id = oi.photo_id
                WHERE oi.download_token = $1
                LIMIT 1
            `, [token]);
            const item = itemRes.rows[0];
            if (!item) return res.status(404).json({ error: 'Invalid download link.' });
            if (item.order_status !== 'paid') return res.status(403).json({ error: 'Payment has not been confirmed for this photo.' });
            if (item.expires_at && new Date(item.expires_at).getTime() < Date.now()) return res.status(410).json({ error: 'This download link has expired.' });

            const settingsRow = await getSettingsRow(pool);
            const maxDl = Number(settingsRow.max_downloads_per_photo || 5);
            if (Number(item.download_count || 0) >= maxDl) return res.status(410).json({ error: `Download limit (${maxDl}) reached for this photo.` });
            if (!item.original_path) return res.status(404).json({ error: 'Original file has expired or been removed.' });

            const file = await readOriginalFile(pool, item.original_path);
            if (!file) return res.status(404).json({ error: 'Original file not found on storage.' });

            await pool.query(`UPDATE public.photo_order_items SET download_count = download_count + 1 WHERE id = $1`, [item.id]);
            const fileName = path.basename(item.original_path) || 'event-photo.jpg';
            res.setHeader('Content-Type', file.contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
            res.setHeader('Cache-Control', 'private, no-store');
            return res.status(200).send(file.buffer);
        }

        if (action === 'recover_links' && req.method === 'POST') {
            const cleanPhone = normalizePhone(req.body?.buyerPhone);
            if (!cleanPhone || cleanPhone.length < 10) return res.status(400).json({ error: 'Enter a valid phone number.' });

            const r = await pool.query(`
                SELECT o.id, o.order_ref, o.paid_at, e.title AS event_title,
                       COALESCE(json_agg(json_build_object(
                           'photoId', oi.photo_id,
                           'token', oi.download_token,
                           'expiresAt', oi.expires_at,
                           'url', '/api/photo-marketplace?action=download&token=' || oi.download_token
                       )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS downloads
                FROM public.photo_orders o
                LEFT JOIN public.photo_events e ON e.id = o.event_id
                LEFT JOIN public.photo_order_items oi ON oi.order_id = o.id
                WHERE o.buyer_phone = $1 AND o.status = 'paid'
                GROUP BY o.id, e.title
                ORDER BY o.paid_at DESC NULLS LAST
                LIMIT 20
            `, [cleanPhone]);
            return res.status(200).json({
                orders: r.rows.map((row: any) => ({
                    orderRef: row.order_ref,
                    eventTitle: row.event_title || 'Event',
                    paidAt: row.paid_at,
                    downloads: row.downloads || [],
                })),
            });
        }

        if (action === 'report' && req.method === 'POST') {
            const { eventId, photoId, reporterPhone, reason, details } = req.body || {};
            if (!eventId && !photoId) return res.status(400).json({ error: 'Specify an event or photo to report.' });
            await pool.query(
                `INSERT INTO public.photo_reports (event_id, photo_id, reporter_phone, reason, details) VALUES ($1,$2,$3,$4,$5)`,
                [eventId || null, photoId || null, reporterPhone ? normalizePhone(reporterPhone) : null, String(reason || 'privacy').slice(0, 40), details ? String(details).slice(0, 500) : null]
            );
            return res.status(200).json({ ok: true });
        }

        // =====================================================================
        // SETTINGS, STORAGE QUOTA & SUPER ADMIN ENDPOINTS
        // =====================================================================
        if (action === 'settings_get') {
            return res.status(200).json({ settings: await getSettingsRow(pool) });
        }

        if (action === 'settings_save' && req.method === 'POST') {
            const s = req.body?.settings || {};
            const pct = Number(s.commissionPct);
            if (!isFinite(pct) || pct < 0 || pct > 100) return res.status(400).json({ error: 'Commission must be between 0 and 100%.' });
            const bookingPct = Math.min(100, Math.max(0, Number(s.bookingCommissionPct ?? 3) || 0));
            const printPct = Math.min(100, Math.max(0, Number(s.printCommissionPct ?? 5) || 0));
            await pool.query(`
                INSERT INTO public.photo_marketplace_settings (
                    id, is_enabled, commission_pct, min_withdrawal, payout_hold_hours,
                    download_expiry_hours, max_downloads_per_photo, watermark_text,
                    require_id_verification, storage_quota_gb, retention_days, smart_hd_compression,
                    booking_commission_pct, print_commission_pct, updated_by, updated_at
                ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
                ON CONFLICT (id) DO UPDATE SET
                    is_enabled = EXCLUDED.is_enabled,
                    commission_pct = EXCLUDED.commission_pct,
                    min_withdrawal = EXCLUDED.min_withdrawal,
                    payout_hold_hours = EXCLUDED.payout_hold_hours,
                    download_expiry_hours = EXCLUDED.download_expiry_hours,
                    max_downloads_per_photo = EXCLUDED.max_downloads_per_photo,
                    watermark_text = EXCLUDED.watermark_text,
                    require_id_verification = EXCLUDED.require_id_verification,
                    storage_quota_gb = EXCLUDED.storage_quota_gb,
                    retention_days = EXCLUDED.retention_days,
                    smart_hd_compression = EXCLUDED.smart_hd_compression,
                    booking_commission_pct = EXCLUDED.booking_commission_pct,
                    print_commission_pct = EXCLUDED.print_commission_pct,
                    updated_by = EXCLUDED.updated_by,
                    updated_at = NOW()
            `, [
                s.isEnabled !== false, pct, Math.max(0, Number(s.minWithdrawal) || 0),
                Math.max(0, Math.floor(Number(s.payoutHoldHours) || 0)),
                Math.max(1, Math.floor(Number(s.downloadExpiryHours) || 72)),
                Math.max(1, Math.floor(Number(s.maxDownloadsPerPhoto) || 5)),
                String(s.watermarkText || 'EduAI Photos').slice(0, 80),
                s.requireIdVerification !== false,
                Math.max(1, Number(s.storageQuotaGb ?? 50) || 50),
                Math.max(7, Math.floor(Number(s.retentionDays ?? 90) || 90)),
                s.smartHdCompression !== false,
                bookingPct,
                printPct,
                req.body?.updatedBy || null,
            ]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'storage_usage') {
            const r = await pool.query(`
                SELECT
                    COALESCE(SUM(COALESCE(i.file_size_bytes, 0)), 0)::BIGINT AS total_bytes,
                    COUNT(*) FILTER (WHERE COALESCE(i.original_path, '') <> '')::BIGINT AS photo_count,
                    COALESCE(SUM(COALESCE(i.file_size_bytes, 0)) FILTER (
                        WHERE COALESCE(i.original_path, '') <> ''
                          AND e.originals_delete_after IS NOT NULL
                          AND e.originals_delete_after < NOW()
                    ), 0)::BIGINT AS expired_bytes,
                    COUNT(*) FILTER (
                        WHERE COALESCE(i.original_path, '') <> ''
                          AND e.originals_delete_after IS NOT NULL
                          AND e.originals_delete_after < NOW()
                    )::BIGINT AS expired_count
                FROM public.photo_items i
                LEFT JOIN public.photo_events e ON e.id = i.event_id
            `);
            const row = r.rows[0] || {};
            return res.status(200).json({
                totalBytes: Number(row.total_bytes || 0),
                photoCount: Number(row.photo_count || 0),
                expiredBytes: Number(row.expired_bytes || 0),
                expiredCount: Number(row.expired_count || 0),
            });
        }

        if (action === 'cleanup_expired' && req.method === 'POST') {
            const r = await pool.query(`
                SELECT i.id, i.original_path, i.file_size_bytes
                FROM public.photo_items i
                JOIN public.photo_events e ON e.id = i.event_id
                WHERE COALESCE(i.original_path, '') <> ''
                  AND e.originals_delete_after IS NOT NULL
                  AND e.originals_delete_after < NOW()
            `);
            let freedBytes = 0;
            for (const row of r.rows) {
                await deleteOriginalFile(pool, row.original_path);
                freedBytes += Number(row.file_size_bytes || 0);
            }
            if (r.rows.length > 0) {
                await pool.query(`UPDATE public.photo_items SET original_path = '', file_size_bytes = 0 WHERE id = ANY($1::uuid[])`, [r.rows.map((x: any) => x.id)]);
            }
            return res.status(200).json({ removedCount: r.rows.length, freedBytes });
        }

        if (action === 'photographers_list') {
            const r = await pool.query(`SELECT * FROM public.photo_photographers ORDER BY created_at DESC`);
            return res.status(200).json({ photographers: r.rows });
        }

        if (action === 'photographer_verify' && req.method === 'POST') {
            const { photographerId, status } = req.body || {};
            await pool.query(`UPDATE public.photo_photographers SET verification_status = $2, updated_at = NOW() WHERE id = $1`, [photographerId, status]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'photographer_commission' && req.method === 'POST') {
            const { photographerId, pct } = req.body || {};
            await pool.query(`UPDATE public.photo_photographers SET commission_override_pct = $2, updated_at = NOW() WHERE id = $1`, [photographerId, pct ?? null]);
            return res.status(200).json({ ok: true });
        }

        // =====================================================================
        // PHOTOGRAPHER STUDIO ENDPOINTS
        // =====================================================================
        if (action === 'photographer_me') {
            const { userId } = getCaller(req);
            if (!userId) return res.status(200).json({ photographer: null });
            const r = await pool.query(`SELECT * FROM public.photo_photographers WHERE user_id = $1 LIMIT 1`, [userId]);
            return res.status(200).json({ photographer: r.rows[0] || null });
        }

        if (action === 'photographer_register' && req.method === 'POST') {
            const b = req.body || {};
            if (!b.userId || !b.displayName || !b.phoneNumber) return res.status(400).json({ error: 'Name and phone number are required.' });
            const r = await pool.query(`
                INSERT INTO public.photo_photographers (user_id, display_name, business_name, phone_number, email, mpesa_phone_number, id_number)
                VALUES ($1,$2,$3,$4,$5,$6,$7)
                RETURNING *
            `, [b.userId, String(b.displayName).trim(), b.businessName?.trim() || null, String(b.phoneNumber).trim(), b.email?.trim() || null, String(b.mpesaPhoneNumber || b.phoneNumber).trim(), b.idNumber?.trim() || null]);
            return res.status(200).json({ photographer: r.rows[0] });
        }

        if (action === 'my_events') {
            const photographerId = String(req.query.photographerId || req.body?.photographerId || '');
            const r = await pool.query(`SELECT * FROM public.photo_events WHERE photographer_id = $1 ORDER BY created_at DESC`, [photographerId]);
            return res.status(200).json({ events: r.rows });
        }

        if (action === 'event_create' && req.method === 'POST') {
            const b = req.body || {};
            const settingsRow = await getSettingsRow(pool);
            const retentionDays = Math.max(7, Number(settingsRow.retention_days ?? 90));
            const baseDate = b.eventDate ? new Date(b.eventDate) : new Date();
            const deleteAfter = new Date((isNaN(baseDate.getTime()) ? Date.now() : baseDate.getTime()) + retentionDays * 86400 * 1000).toISOString();
            const accessCode = b.visibility === 'code' ? Math.random().toString(36).slice(2, 8).toUpperCase() : null;
            const r = await pool.query(`
                INSERT INTO public.photo_events (
                    photographer_id, title, event_type, description, event_date, venue, slug,
                    visibility, access_code, price_per_photo, bundle_size, bundle_price,
                    full_album_price, institution_id, originals_delete_after
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
                RETURNING *
            `, [
                b.photographerId, String(b.title).trim(), b.eventType || 'other', b.description?.trim() || null,
                b.eventDate || null, b.venue?.trim() || null, makeSlug(String(b.title || 'event')),
                b.visibility || 'public', accessCode, Number(b.pricePerPhoto) || 0,
                b.bundleSize || null, b.bundlePrice ?? null, b.fullAlbumPrice ?? null,
                b.institutionId || null, deleteAfter
            ]);
            return res.status(200).json({ event: r.rows[0] });
        }

        if (action === 'event_status' && req.method === 'POST') {
            const { eventId, status } = req.body || {};
            await pool.query(`UPDATE public.photo_events SET status = $2, updated_at = NOW() WHERE id = $1`, [eventId, status]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'event_photos') {
            const eventId = String(req.query.eventId || '');
            const includeHidden = req.query.includeHidden === '1';
            const r = await pool.query(
                `SELECT * FROM public.photo_items WHERE event_id = $1 ${includeHidden ? '' : 'AND is_hidden = FALSE'} ORDER BY created_at ASC`,
                [eventId]
            );
            return res.status(200).json({ photos: r.rows });
        }

        if (action === 'photo_upload' && req.method === 'POST') {
            const { eventId, photographerId, album, caption, previewUrl, originalBase64, originalContentType, originalExt, width, height, fileSizeBytes, faceDescriptors } = req.body || {};
            if (!eventId || !photographerId || !previewUrl || !originalBase64) return res.status(400).json({ error: 'Missing required photo upload fields.' });

            const settingsRow = await getSettingsRow(pool);
            const quotaBytes = Math.max(1, Number(settingsRow.storage_quota_gb ?? 50)) * 1024 * 1024 * 1024;
            const uRes = await pool.query(`SELECT COALESCE(SUM(COALESCE(file_size_bytes, 0)), 0)::BIGINT AS total FROM public.photo_items`);
            const usedBytes = Number(uRes.rows[0]?.total || 0);
            const incomingBytes = Number(fileSizeBytes || Math.ceil((originalBase64.length * 3) / 4));
            if (usedBytes + incomingBytes > quotaBytes) {
                return res.status(403).json({ error: `Photo Marketplace storage quota (${settingsRow.storage_quota_gb ?? 50} GB) reached.` });
            }

            const ext = String(originalExt || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
            const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const originalPath = `${photographerId}/${eventId}/${uid}.${ext}`;
            await saveOriginalFile(pool, originalPath, originalContentType || 'image/jpeg', originalBase64, incomingBytes);

            const descriptorsJson = JSON.stringify(Array.isArray(faceDescriptors) ? faceDescriptors.slice(0, 30) : []);
            const r = await pool.query(`
                INSERT INTO public.photo_items (event_id, photographer_id, album, caption, preview_url, thumb_url, original_path, width, height, file_size_bytes, face_descriptors)
                VALUES ($1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10::jsonb)
                RETURNING *
            `, [eventId, photographerId, album?.trim() || null, caption?.trim() || null, previewUrl, originalPath, width || null, height || null, incomingBytes, descriptorsJson]);

            await pool.query(`UPDATE public.photo_events SET cover_photo_url = COALESCE(cover_photo_url, $2) WHERE id = $1`, [eventId, previewUrl]);
            return res.status(200).json({ photo: r.rows[0] });
        }

        if (action === 'photo_index_faces' && req.method === 'POST') {
            const { photoId, faceDescriptors } = req.body || {};
            if (!photoId) return res.status(400).json({ error: 'photoId is required.' });
            const descriptorsJson = JSON.stringify(Array.isArray(faceDescriptors) ? faceDescriptors.slice(0, 30) : []);
            await pool.query(`UPDATE public.photo_items SET face_descriptors = $2::jsonb WHERE id = $1`, [photoId, descriptorsJson]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'photo_hide' && req.method === 'POST') {
            await pool.query(`UPDATE public.photo_items SET is_hidden = $2 WHERE id = $1`, [req.body?.photoId, Boolean(req.body?.isHidden)]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'photo_delete' && req.method === 'POST') {
            const { photoId, originalPath } = req.body || {};
            await pool.query(`DELETE FROM public.photo_items WHERE id = $1`, [photoId]);
            if (originalPath) await deleteOriginalFile(pool, originalPath);
            return res.status(200).json({ ok: true });
        }

        if (action === 'my_orders') {
            const photographerId = String(req.query.photographerId || '');
            const r = await pool.query(`SELECT * FROM public.photo_orders WHERE photographer_id = $1 ORDER BY created_at DESC LIMIT 200`, [photographerId]);
            return res.status(200).json({ orders: r.rows });
        }

        if (action === 'my_withdrawals') {
            const photographerId = String(req.query.photographerId || '');
            const r = await pool.query(`SELECT * FROM public.photo_withdrawals WHERE photographer_id = $1 ORDER BY requested_at DESC LIMIT 100`, [photographerId]);
            return res.status(200).json({ withdrawals: r.rows });
        }

        if (action === 'withdraw_list') {
            const r = await pool.query(`
                SELECT w.*, p.display_name AS photographer_name
                FROM public.photo_withdrawals w
                LEFT JOIN public.photo_photographers p ON p.id = w.photographer_id
                WHERE w.status IN ('requested', 'approved', 'processing')
                ORDER BY w.requested_at ASC
            `);
            return res.status(200).json({ withdrawals: r.rows });
        }

        if (action === 'withdraw_request' && req.method === 'POST') {
            const { photographerId, amount } = req.body || {};
            const amt = round2(Number(amount || 0));
            if (!(amt > 0)) return res.status(400).json({ error: 'Enter a valid withdrawal amount.' });

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const phRes = await client.query(`SELECT * FROM public.photo_photographers WHERE id = $1 FOR UPDATE`, [photographerId]);
                const ph = phRes.rows[0];
                if (!ph) throw new Error('Photographer profile not found.');
                const settingsRow = await getSettingsRow(client);
                if (settingsRow.require_id_verification && ph.verification_status !== 'verified') {
                    throw new Error('Your account must be verified before you can withdraw.');
                }
                if (amt < Number(settingsRow.min_withdrawal || 200)) {
                    throw new Error(`Minimum withdrawal is KES ${settingsRow.min_withdrawal}.`);
                }
                if (amt > Number(ph.available_balance || 0)) {
                    throw new Error('Amount is more than your available balance.');
                }
                const fee = await computePayoutFee(client, amt);
                if (amt - fee <= 0) throw new Error('Amount is too small to cover the transfer charge.');

                await client.query(`UPDATE public.photo_photographers SET available_balance = available_balance - $2, updated_at = NOW() WHERE id = $1`, [ph.id, amt]);
                const wRes = await client.query(`
                    INSERT INTO public.photo_withdrawals (photographer_id, gross_amount, transfer_fee, net_amount, mpesa_phone_number, status)
                    VALUES ($1,$2,$3,$4,$5,'requested')
                    RETURNING *
                `, [ph.id, amt, fee, round2(amt - fee), ph.mpesa_phone_number || ph.phone_number]);
                await client.query('COMMIT');
                return res.status(200).json({ withdrawal: wRes.rows[0] });
            } catch (e: any) {
                await client.query('ROLLBACK').catch(() => {});
                return res.status(400).json({ error: e?.message || 'Withdrawal failed.' });
            } finally {
                client.release();
            }
        }

        if (action === 'withdraw_complete' && req.method === 'POST') {
            const { withdrawalId, providerReference } = req.body || {};
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const wRes = await client.query(`SELECT * FROM public.photo_withdrawals WHERE id = $1 FOR UPDATE`, [withdrawalId]);
                const w = wRes.rows[0];
                if (!w || ['completed', 'rejected', 'failed'].includes(w.status)) throw new Error('Withdrawal already finalised.');
                await client.query(`UPDATE public.photo_withdrawals SET status = 'completed', provider_reference = $2, processed_at = NOW() WHERE id = $1`, [w.id, providerReference || null]);
                await client.query(`UPDATE public.photo_photographers SET total_withdrawn = total_withdrawn + $2, updated_at = NOW() WHERE id = $1`, [w.photographer_id, w.gross_amount]);
                await client.query('COMMIT');
                return res.status(200).json({ ok: true });
            } catch (e: any) {
                await client.query('ROLLBACK').catch(() => {});
                return res.status(400).json({ error: e?.message || 'Could not complete withdrawal.' });
            } finally {
                client.release();
            }
        }

        if (action === 'withdraw_reject' && req.method === 'POST') {
            const { withdrawalId, reason, failed } = req.body || {};
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const wRes = await client.query(`SELECT * FROM public.photo_withdrawals WHERE id = $1 FOR UPDATE`, [withdrawalId]);
                const w = wRes.rows[0];
                if (!w || ['completed', 'rejected', 'failed'].includes(w.status)) throw new Error('Withdrawal already finalised.');
                await client.query(`UPDATE public.photo_withdrawals SET status = $2, failure_reason = $3, processed_at = NOW() WHERE id = $1`, [w.id, failed ? 'failed' : 'rejected', reason || null]);
                await client.query(`UPDATE public.photo_photographers SET available_balance = available_balance + $2, updated_at = NOW() WHERE id = $1`, [w.photographer_id, w.gross_amount]);
                await client.query('COMMIT');
                return res.status(200).json({ ok: true });
            } catch (e: any) {
                await client.query('ROLLBACK').catch(() => {});
                return res.status(400).json({ error: e?.message || 'Could not reject withdrawal.' });
            } finally {
                client.release();
            }
        }

        // =====================================================================
        // STUDIO CRM, SERVICE PACKAGES, BOOKINGS & DEPOSIT INVOICING
        // =====================================================================
        if (action === 'packages_list') {
            const photographerId = String(req.query.photographerId || '');
            const activeOnly = req.query.activeOnly === '1';
            if (!photographerId) return res.status(200).json({ packages: [] });
            const r = await pool.query(
                `SELECT * FROM public.photo_service_packages WHERE photographer_id = $1 ${activeOnly ? 'AND is_active = TRUE' : ''} ORDER BY price ASC`,
                [photographerId]
            );
            return res.status(200).json({ packages: r.rows });
        }

        if (action === 'package_save' && req.method === 'POST') {
            const b = req.body || {};
            if (!b.photographerId || !b.title) return res.status(400).json({ error: 'Package title is required.' });
            if (b.id) {
                const r = await pool.query(`
                    UPDATE public.photo_service_packages
                       SET title = $2, category = $3, description = $4, price = $5, deposit_pct = $6,
                           duration_hours = $7, deliverables = $8, is_active = $9, updated_at = NOW()
                     WHERE id = $1 RETURNING *
                `, [b.id, String(b.title).trim(), b.category || 'wedding', b.description || null, Number(b.price) || 0,
                    Math.min(100, Math.max(0, Number(b.depositPct ?? 30))), b.durationHours || null, b.deliverables || null, b.isActive !== false]);
                return res.status(200).json({ pkg: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.photo_service_packages (photographer_id, title, category, description, price, deposit_pct, duration_hours, deliverables, is_active)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
            `, [b.photographerId, String(b.title).trim(), b.category || 'wedding', b.description || null, Number(b.price) || 0,
                Math.min(100, Math.max(0, Number(b.depositPct ?? 30))), b.durationHours || null, b.deliverables || null, b.isActive !== false]);
            return res.status(200).json({ pkg: r.rows[0] });
        }

        if (action === 'package_delete' && req.method === 'POST') {
            await pool.query(`DELETE FROM public.photo_service_packages WHERE id = $1`, [req.body?.packageId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'clients_list') {
            const photographerId = String(req.query.photographerId || '');
            const r = await pool.query(`
                SELECT c.*,
                       COALESCE(SUM(b.total_amount) FILTER (WHERE b.status <> 'cancelled'), 0) AS total_billed,
                       COALESCE(SUM(b.amount_paid) FILTER (WHERE b.status <> 'cancelled'), 0) AS total_paid,
                       COUNT(b.id) FILTER (WHERE b.status <> 'cancelled')::int AS bookings_count
                FROM public.photo_clients c
                LEFT JOIN public.photo_bookings b ON b.client_id = c.id
                WHERE c.photographer_id = $1
                GROUP BY c.id
                ORDER BY c.created_at DESC
            `, [photographerId]);
            return res.status(200).json({ clients: r.rows });
        }

        if (action === 'client_save' && req.method === 'POST') {
            const b = req.body || {};
            if (!b.photographerId || !b.name || !b.phoneNumber) return res.status(400).json({ error: 'Client name and phone are required.' });
            const phone = normalizePhone(b.phoneNumber) || String(b.phoneNumber).trim();
            if (b.id) {
                const r = await pool.query(
                    `UPDATE public.photo_clients SET name=$2, phone_number=$3, email=$4, notes=$5, updated_at=NOW() WHERE id=$1 RETURNING *`,
                    [b.id, String(b.name).trim(), phone, b.email?.trim() || null, b.notes?.trim() || null]
                );
                return res.status(200).json({ client: r.rows[0] });
            }
            const r = await pool.query(
                `INSERT INTO public.photo_clients (photographer_id, name, phone_number, email, notes) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
                [b.photographerId, String(b.name).trim(), phone, b.email?.trim() || null, b.notes?.trim() || null]
            );
            return res.status(200).json({ client: r.rows[0] });
        }

        if (action === 'client_delete' && req.method === 'POST') {
            await pool.query(`DELETE FROM public.photo_clients WHERE id = $1`, [req.body?.clientId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'bookings_list') {
            const photographerId = String(req.query.photographerId || '');
            const r = await pool.query(`SELECT * FROM public.photo_bookings WHERE photographer_id = $1 ORDER BY event_date DESC NULLS LAST, created_at DESC LIMIT 200`, [photographerId]);
            return res.status(200).json({ bookings: r.rows });
        }

        if (action === 'booking_create' && req.method === 'POST') {
            const b = req.body || {};
            const phone = normalizePhone(b.clientPhone);
            if (!b.photographerId || !b.clientName || !phone || !b.eventTitle) {
                return res.status(400).json({ error: 'Client name, phone, and event title are required.' });
            }
            const settingsRow = await getSettingsRow(pool);
            const bookingCommissionPct = Number(settingsRow.booking_commission_pct ?? 3);

            // Auto-link or create Client CRM entry
            let clientId = b.clientId || null;
            if (!clientId) {
                const existing = await pool.query(
                    `SELECT id FROM public.photo_clients WHERE photographer_id = $1 AND phone_number = $2 LIMIT 1`,
                    [b.photographerId, phone]
                );
                if (existing.rows[0]?.id) {
                    clientId = existing.rows[0].id;
                } else {
                    const ins = await pool.query(
                        `INSERT INTO public.photo_clients (photographer_id, name, phone_number, email) VALUES ($1,$2,$3,$4) RETURNING id`,
                        [b.photographerId, String(b.clientName).trim(), phone, b.clientEmail?.trim() || null]
                    );
                    clientId = ins.rows[0].id;
                }
            }

            let totalAmount = round2(Math.max(0, Number(b.totalAmount || 0)));
            let depositRequired = round2(Math.max(0, Number(b.depositRequired ?? 0)));
            if (b.packageId) {
                const pkRes = await pool.query(`SELECT price, deposit_pct FROM public.photo_service_packages WHERE id = $1 LIMIT 1`, [b.packageId]);
                if (pkRes.rows[0]) {
                    if (!(totalAmount > 0)) totalAmount = round2(Number(pkRes.rows[0].price || 0));
                    if (!(depositRequired > 0)) depositRequired = round2(totalAmount * (Number(pkRes.rows[0].deposit_pct ?? 30) / 100));
                }
            }
            if (depositRequired > totalAmount) depositRequired = totalAmount;

            const bookingRef = `BKG-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            const r = await pool.query(`
                INSERT INTO public.photo_bookings (
                    booking_ref, photographer_id, client_id, package_id, client_name, client_phone, client_email,
                    event_title, event_type, event_date, venue, total_amount, deposit_required, amount_paid,
                    booking_commission_pct, status, notes
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,$14,$15,$16)
                RETURNING *
            `, [
                bookingRef, b.photographerId, clientId, b.packageId || null,
                String(b.clientName).trim(), phone, b.clientEmail?.trim() || null,
                String(b.eventTitle).trim(), b.eventType || 'wedding', b.eventDate || null, b.venue?.trim() || null,
                totalAmount, depositRequired, bookingCommissionPct, b.status || 'quoted', b.notes?.trim() || null
            ]);
            return res.status(200).json({ booking: r.rows[0] });
        }

        if (action === 'booking_update_status' && req.method === 'POST') {
            const { bookingId, status, notes } = req.body || {};
            const r = await pool.query(
                `UPDATE public.photo_bookings SET status = COALESCE($2, status), notes = COALESCE($3, notes), updated_at = NOW() WHERE id = $1 RETURNING *`,
                [bookingId, status || null, notes !== undefined ? notes : null]
            );
            return res.status(200).json({ booking: r.rows[0] });
        }

        if (action === 'booking_pay_init' && req.method === 'POST') {
            const { bookingId, amount, paymentType, paymentMethod, mpesaReceipt, manual } = req.body || {};
            const gross = round2(Number(amount || 0));
            if (!bookingId || !(gross > 0)) return res.status(400).json({ error: 'Booking and valid amount are required.' });

            const bRes = await pool.query(`SELECT * FROM public.photo_bookings WHERE id = $1 LIMIT 1`, [bookingId]);
            const booking = bRes.rows[0];
            if (!booking) return res.status(404).json({ error: 'Booking not found.' });

            const pct = manual ? 0 : Number(booking.booking_commission_pct ?? 3);
            const commission = round2(gross * (pct / 100));
            const earning = round2(gross - commission);

            const pRes = await pool.query(`
                INSERT INTO public.photo_booking_payments (
                    booking_id, photographer_id, payment_type, payment_method, gross_amount,
                    commission_pct_applied, platform_commission, photographer_earning, mpesa_receipt, status, paid_at
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *
            `, [
                booking.id, booking.photographer_id, paymentType || 'deposit', paymentMethod || (manual ? 'cash' : 'mpesa'),
                gross, pct, commission, earning, mpesaReceipt || null, manual ? 'paid' : 'pending', manual ? new Date().toISOString() : null
            ]);

            if (manual) {
                const newPaid = round2(Number(booking.amount_paid || 0) + gross);
                const nextStatus = ['inquiry', 'quoted'].includes(booking.status)
                    ? (newPaid >= Number(booking.deposit_required || 0) ? 'confirmed' : 'deposit_paid')
                    : booking.status;
                await pool.query(
                    `UPDATE public.photo_bookings SET amount_paid = $2, status = $3, updated_at = NOW() WHERE id = $1`,
                    [booking.id, newPaid, nextStatus]
                );
            }

            return res.status(200).json({ payment: pRes.rows[0], bookingRef: booking.booking_ref });
        }

        if (action === 'booking_pay_confirm' && req.method === 'POST') {
            const { paymentId, checkoutRequestId, mpesaReceipt } = req.body || {};
            const pRes = await pool.query(`SELECT * FROM public.photo_booking_payments WHERE id = $1 LIMIT 1`, [paymentId]);
            const pay = pRes.rows[0];
            if (!pay) return res.status(404).json({ error: 'Payment record not found.' });

            if (pay.status !== 'paid') {
                const upd = await pool.query(`
                    UPDATE public.photo_booking_payments
                       SET status = 'paid', checkout_request_id = COALESCE($2, checkout_request_id),
                           mpesa_receipt = COALESCE($3, mpesa_receipt), paid_at = NOW()
                     WHERE id = $1 AND status = 'pending' RETURNING *
                `, [pay.id, checkoutRequestId || null, mpesaReceipt || null]);

                if (upd.rows.length > 0) {
                    const bRes = await pool.query(`SELECT * FROM public.photo_bookings WHERE id = $1`, [pay.booking_id]);
                    const booking = bRes.rows[0];
                    if (booking) {
                        const newPaid = round2(Number(booking.amount_paid || 0) + Number(pay.gross_amount || 0));
                        const nextStatus = ['inquiry', 'quoted'].includes(booking.status)
                            ? (newPaid >= Number(booking.deposit_required || 0) ? 'confirmed' : 'deposit_paid')
                            : booking.status;
                        await pool.query(
                            `UPDATE public.photo_bookings SET amount_paid = $2, status = $3, updated_at = NOW() WHERE id = $1`,
                            [booking.id, newPaid, nextStatus]
                        );
                    }
                    const earning = Number(pay.photographer_earning || 0);
                    await pool.query(`
                        UPDATE public.photo_photographers
                           SET available_balance = available_balance + $2, total_earned = total_earned + $2, updated_at = NOW()
                         WHERE id = $1
                    `, [pay.photographer_id, earning]);
                }
            }
            return res.status(200).json({ status: 'paid' });
        }

        if (action === 'photographer_update_branding' && req.method === 'POST') {
            const b = req.body || {};
            if (!b.photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const cleanSlug = b.studioSlug
                ? String(b.studioSlug).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
                : null;
            const r = await pool.query(`
                UPDATE public.photo_photographers
                   SET business_name = COALESCE($2, business_name),
                       studio_slug = $3,
                       bio = $4,
                       location = $5,
                       logo_url = $6,
                       cover_url = $7,
                       letterhead_url = $8,
                       footer_image_url = $9,
                       footer_note = $10,
                       accent_color = $11,
                       instagram_url = $12,
                       portfolio_photos = $13::jsonb,
                       updated_at = NOW()
                 WHERE id = $1
                 RETURNING *
            `, [
                b.photographerId,
                b.businessName?.trim() || null,
                cleanSlug || null,
                b.bio?.trim() || null,
                b.location?.trim() || null,
                b.logoUrl || null,
                b.coverUrl || null,
                b.letterheadUrl || null,
                b.footerImageUrl || null,
                b.footerNote?.trim() || null,
                b.accentColor || '#4f46e5',
                b.instagramUrl?.trim() || null,
                JSON.stringify(Array.isArray(b.portfolioPhotos) ? b.portfolioPhotos.slice(0, 24) : []),
            ]);
            return res.status(200).json({ photographer: r.rows[0] });
        }

        if (action === 'public_studio' && req.method === 'GET') {
            const slug = String(req.query.slug || '').trim().toLowerCase();
            const id = String(req.query.id || '').trim();
            if (!slug && !id) return res.status(400).json({ error: 'Studio slug or id is required.' });

            const phRes = slug
                ? await pool.query(`
                    SELECT id, display_name, business_name, phone_number, email, verification_status,
                           studio_slug, bio, location, logo_url, cover_url, accent_color, instagram_url, portfolio_photos
                    FROM public.photo_photographers
                    WHERE LOWER(studio_slug) = $1 OR id::text = $1
                    LIMIT 1
                `, [slug])
                : await pool.query(`
                    SELECT id, display_name, business_name, phone_number, email, verification_status,
                           studio_slug, bio, location, logo_url, cover_url, accent_color, instagram_url, portfolio_photos
                    FROM public.photo_photographers
                    WHERE id = $1::uuid
                    LIMIT 1
                `, [id]);

            const studio = phRes.rows[0];
            if (!studio || studio.verification_status === 'suspended') {
                return res.status(404).json({ error: 'Photographer studio not found.' });
            }

            const [pkgsRes, evsRes] = await Promise.all([
                pool.query(`SELECT * FROM public.photo_service_packages WHERE photographer_id = $1 AND is_active = TRUE ORDER BY price ASC`, [studio.id]),
                pool.query(`
                    SELECT id, title, event_type, description, event_date, venue, slug, visibility,
                           price_per_photo, bundle_size, bundle_price, full_album_price, cover_photo_url
                    FROM public.photo_events
                    WHERE photographer_id = $1 AND status = 'published' AND visibility IN ('public', 'code')
                    ORDER BY event_date DESC NULLS LAST, created_at DESC
                    LIMIT 30
                `, [studio.id]),
            ]);

            return res.status(200).json({
                studio,
                packages: pkgsRes.rows,
                events: evsRes.rows,
            });
        }

        // =====================================================================
        // PHYSICAL PRINTS, PASSPORTS & FRAMES CATALOG + FULFILLMENT QUEUE
        // =====================================================================
        if (action === 'print_products_list') {
            const photographerId = String(req.query.photographerId || req.body?.photographerId || '');
            const activeOnly = String(req.query.activeOnly || '') === '1';
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const r = await pool.query(
                `SELECT * FROM public.photo_print_products
                 WHERE photographer_id = $1 ${activeOnly ? 'AND is_active = TRUE' : ''}
                 ORDER BY sort_order ASC, price ASC, created_at ASC`,
                [photographerId]
            );
            return res.status(200).json({ products: r.rows });
        }

        if (action === 'print_product_save' && req.method === 'POST') {
            const { id, photographerId, name, category, sizeLabel, price, description, isActive, sortOrder } = req.body || {};
            if (!photographerId || !name || !sizeLabel) {
                return res.status(400).json({ error: 'photographerId, name, and sizeLabel are required.' });
            }
            const cleanPrice = round2(Math.max(0, Number(price || 0)));
            const cleanCat = String(category || 'print').slice(0, 30);
            if (id) {
                const r = await pool.query(`
                    UPDATE public.photo_print_products
                       SET name = $2, category = $3, size_label = $4, price = $5,
                           description = $6, is_active = $7, sort_order = $8, updated_at = NOW()
                     WHERE id = $1 AND photographer_id = $9
                     RETURNING *
                `, [id, String(name).trim().slice(0, 120), cleanCat, String(sizeLabel).trim().slice(0, 60), cleanPrice, description || null, isActive !== false, Number(sortOrder || 0), photographerId]);
                return res.status(200).json({ product: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.photo_print_products (photographer_id, name, category, size_label, price, description, is_active, sort_order)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                RETURNING *
            `, [photographerId, String(name).trim().slice(0, 120), cleanCat, String(sizeLabel).trim().slice(0, 60), cleanPrice, description || null, isActive !== false, Number(sortOrder || 0)]);
            return res.status(200).json({ product: r.rows[0] });
        }

        if (action === 'print_product_delete' && req.method === 'POST') {
            const { id, photographerId } = req.body || {};
            if (!id || !photographerId) return res.status(400).json({ error: 'id and photographerId are required.' });
            await pool.query(`DELETE FROM public.photo_print_products WHERE id = $1 AND photographer_id = $2`, [id, photographerId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'print_catalog_seed_defaults' && req.method === 'POST') {
            const { photographerId } = req.body || {};
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const existing = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.photo_print_products WHERE photographer_id = $1`, [photographerId]);
            if (Number(existing.rows[0]?.cnt || 0) === 0) {
                const defaults = [
                    { name: '4×6" Glossy Print', category: 'print', size_label: '4×6"', price: 100, description: 'Classic postcard-size glossy or matte lab print', sort_order: 1 },
                    { name: '5×7" Standard Event Print', category: 'print', size_label: '5×7"', price: 200, description: 'Most popular wedding & graduation portrait print', sort_order: 2 },
                    { name: '8×10" / A4 Portrait Print', category: 'print', size_label: 'A4 (8×10")', price: 400, description: 'Large high-definition photo paper print', sort_order: 3 },
                    { name: 'Passport Photos (Set of 4)', category: 'passport', size_label: '4 Passports', price: 200, description: 'Official ID & passport cut set of 4 prints', sort_order: 4 },
                    { name: 'A4 Wooden/Glass Framed Print', category: 'frame', size_label: 'A4 Frame', price: 1200, description: 'Printed & mounted in a ready-to-hang glass frame', sort_order: 5 },
                    { name: 'A3 Wall Mount Board', category: 'mount', size_label: 'A3 Mount', price: 2200, description: 'Laminated frameless wooden wall mount (A3)', sort_order: 6 },
                    { name: 'A2 Premium Wall Canvas', category: 'canvas', size_label: 'A2 Canvas', price: 4500, description: 'Gallery-wrapped textured canvas wall art', sort_order: 7 },
                ];
                for (const d of defaults) {
                    await pool.query(
                        `INSERT INTO public.photo_print_products (photographer_id, name, category, size_label, price, description, is_active, sort_order)
                         VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)`,
                        [photographerId, d.name, d.category, d.size_label, d.price, d.description, d.sort_order]
                    );
                }
            }
            const r = await pool.query(`SELECT * FROM public.photo_print_products WHERE photographer_id = $1 ORDER BY sort_order ASC, price ASC`, [photographerId]);
            return res.status(200).json({ products: r.rows });
        }

        if (action === 'print_settings_save' && req.method === 'POST') {
            const { photographerId, printDeliveryFee, includeFreeSoftCopyWithPrint } = req.body || {};
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const r = await pool.query(`
                UPDATE public.photo_photographers
                   SET print_delivery_fee = $2,
                       include_free_soft_copy_with_print = $3,
                       updated_at = NOW()
                 WHERE id = $1
                 RETURNING *
            `, [photographerId, round2(Math.max(0, Number(printDeliveryFee ?? 250))), includeFreeSoftCopyWithPrint !== false]);
            return res.status(200).json({ photographer: r.rows[0] });
        }

        if (action === 'print_orders_list') {
            const photographerId = String(req.query.photographerId || '');
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const ordRes = await pool.query(`
                SELECT o.*, e.title AS event_title
                FROM public.photo_orders o
                LEFT JOIN public.photo_events e ON e.id = o.event_id
                WHERE o.photographer_id = $1
                  AND COALESCE(o.order_kind, 'soft_copy') IN ('print', 'mixed')
                ORDER BY o.created_at DESC
                LIMIT 200
            `, [photographerId]);
            const orderIds = ordRes.rows.map((o: any) => o.id);
            let itemsByOrder = new Map<string, any[]>();
            if (orderIds.length > 0) {
                const itRes = await pool.query(`
                    SELECT poi.*, pi.thumb_url, pi.preview_url, pi.caption, pi.album
                    FROM public.photo_print_order_items poi
                    LEFT JOIN public.photo_items pi ON pi.id = poi.photo_id
                    WHERE poi.order_id = ANY($1::uuid[])
                    ORDER BY poi.created_at ASC
                `, [orderIds]);
                for (const row of itRes.rows) {
                    const arr = itemsByOrder.get(row.order_id) || [];
                    arr.push(row);
                    itemsByOrder.set(row.order_id, arr);
                }
            }
            const orders = ordRes.rows.map((o: any) => ({
                ...o,
                print_items: itemsByOrder.get(o.id) || [],
            }));
            return res.status(200).json({ orders });
        }

        if (action === 'print_order_status' && req.method === 'POST') {
            const { orderId, photographerId, fulfillmentStatus, fulfillmentNotes } = req.body || {};
            const allowed = new Set(['paid', 'printing', 'ready', 'dispatched', 'delivered', 'completed']);
            if (!orderId || !photographerId || !allowed.has(String(fulfillmentStatus))) {
                return res.status(400).json({ error: 'Valid orderId, photographerId, and fulfillmentStatus are required.' });
            }
            const r = await pool.query(`
                UPDATE public.photo_orders
                   SET fulfillment_status = $3,
                       fulfillment_notes = COALESCE($4, fulfillment_notes),
                       updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *
            `, [orderId, photographerId, String(fulfillmentStatus), fulfillmentNotes ?? null]);
            return res.status(200).json({ order: r.rows[0] });
        }

        if (action === 'photographer_download_original' && req.method === 'GET') {
            const photoId = String(req.query.photoId || '');
            const photographerId = String(req.query.photographerId || '');
            if (!photoId || !photographerId) return res.status(400).json({ error: 'photoId and photographerId are required.' });
            const r = await pool.query(
                `SELECT original_path, caption FROM public.photo_items WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [photoId, photographerId]
            );
            const row = r.rows[0];
            if (!row) return res.status(404).json({ error: 'Photo not found.' });
            const file = await readOriginalFile(pool, row.original_path);
            if (!file) return res.status(404).json({ error: 'Original file missing.' });
            const safeName = `${String(row.caption || 'lab-print').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40)}_${photoId.slice(0, 6)}.jpg`;
            res.setHeader('Content-Type', file.contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
            return res.status(200).send(file.buffer);
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-marketplace] error:', err);
        return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
    }
}
