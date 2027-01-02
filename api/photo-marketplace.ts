import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { signSessionToken, verifySessionToken } from './_sessionAuth';
import { trySendAutoStudioSms } from './_photoSmsHelper';
import { extractCallerUserId, isResellerManagingTargetUser, logStudioActivity, requireStudioAccess, resolveStudioAccess } from './_photoTeamAuth';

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
                ADD COLUMN IF NOT EXISTS retention_days INTEGER NOT NULL DEFAULT 7,
                ADD COLUMN IF NOT EXISTS smart_hd_compression BOOLEAN NOT NULL DEFAULT TRUE,
                ADD COLUMN IF NOT EXISTS booking_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                ADD COLUMN IF NOT EXISTS print_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
                ADD COLUMN IF NOT EXISTS lab_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                ADD COLUMN IF NOT EXISTS default_photographer_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 3.00,
                ADD COLUMN IF NOT EXISTS grace_period_days INTEGER NOT NULL DEFAULT 2,
                ADD COLUMN IF NOT EXISTS auto_tier_storage_enabled BOOLEAN NOT NULL DEFAULT TRUE,
                ADD COLUMN IF NOT EXISTS low_sales_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 1.50,
                ADD COLUMN IF NOT EXISTS pro_sales_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 6.00,
                ADD COLUMN IF NOT EXISTS vip_sales_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 10.00,
                ADD COLUMN IF NOT EXISTS low_sales_threshold_kes NUMERIC(12, 2) NOT NULL DEFAULT 2000.00,
                ADD COLUMN IF NOT EXISTS pro_sales_threshold_kes NUMERIC(12, 2) NOT NULL DEFAULT 15000.00,
                ADD COLUMN IF NOT EXISTS vip_sales_threshold_kes NUMERIC(12, 2) NOT NULL DEFAULT 50000.00;
            ALTER TABLE public.photo_marketplace_settings
                DROP CONSTRAINT IF EXISTS photo_marketplace_settings_retention_days_check;
            ALTER TABLE public.photo_photographers
                ADD COLUMN IF NOT EXISTS storage_quota_override_gb NUMERIC(8, 2),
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
            CREATE TABLE IF NOT EXISTS public.photo_print_studios (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id VARCHAR(120) NOT NULL UNIQUE,
                studio_name VARCHAR(160) NOT NULL,
                owner_name VARCHAR(160),
                phone_number VARCHAR(30) NOT NULL,
                mpesa_phone_number VARCHAR(30),
                email VARCHAR(160),
                town VARCHAR(120) NOT NULL DEFAULT 'Nairobi',
                address TEXT,
                working_hours VARCHAR(120) DEFAULT 'Mon–Sat 8:00 AM – 7:00 PM',
                express_fee NUMERIC(10, 2) NOT NULL DEFAULT 150.00,
                delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 250.00,
                is_verified BOOLEAN NOT NULL DEFAULT TRUE,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                available_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                total_earned NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                total_withdrawn NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            ALTER TABLE public.photo_print_studios
                ADD COLUMN IF NOT EXISTS total_withdrawn NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
            CREATE TABLE IF NOT EXISTS public.photo_print_studio_withdrawals (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                studio_id UUID NOT NULL REFERENCES public.photo_print_studios(id) ON DELETE CASCADE,
                gross_amount NUMERIC(12, 2) NOT NULL,
                transfer_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                net_amount NUMERIC(12, 2) NOT NULL,
                mpesa_phone_number VARCHAR(30) NOT NULL,
                status VARCHAR(25) NOT NULL DEFAULT 'requested',
                provider_reference VARCHAR(120),
                failure_reason TEXT,
                requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                processed_at TIMESTAMPTZ
            );
            CREATE TABLE IF NOT EXISTS public.photo_print_studio_rates (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                studio_id UUID NOT NULL REFERENCES public.photo_print_studios(id) ON DELETE CASCADE,
                name VARCHAR(120) NOT NULL,
                category VARCHAR(30) NOT NULL DEFAULT 'print',
                size_label VARCHAR(60) NOT NULL,
                finish VARCHAR(40) NOT NULL DEFAULT 'glossy',
                wholesale_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                turnaround_hours INTEGER NOT NULL DEFAULT 24,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_lab_jobs (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                job_ref VARCHAR(24) NOT NULL UNIQUE,
                studio_id UUID NOT NULL REFERENCES public.photo_print_studios(id) ON DELETE CASCADE,
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                source_order_id UUID REFERENCES public.photo_orders(id) ON DELETE SET NULL,
                photographer_name VARCHAR(160),
                photographer_phone VARCHAR(30),
                urgency VARCHAR(20) NOT NULL DEFAULT 'standard',
                fulfillment_method VARCHAR(20) NOT NULL DEFAULT 'pickup',
                delivery_address TEXT,
                notes TEXT,
                subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                express_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                delivery_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                gross_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                lab_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
                platform_commission NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                studio_earning NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                payment_method VARCHAR(25) NOT NULL DEFAULT 'pay_on_pickup',
                payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
                status VARCHAR(25) NOT NULL DEFAULT 'submitted',
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_lab_job_items (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                job_id UUID NOT NULL REFERENCES public.photo_lab_jobs(id) ON DELETE CASCADE,
                photo_id UUID REFERENCES public.photo_items(id) ON DELETE SET NULL,
                original_path TEXT,
                thumb_url TEXT,
                file_name VARCHAR(180),
                rate_id UUID REFERENCES public.photo_print_studio_rates(id) ON DELETE SET NULL,
                product_name VARCHAR(120) NOT NULL,
                size_label VARCHAR(60) NOT NULL,
                finish VARCHAR(40) NOT NULL DEFAULT 'glossy',
                frame_color VARCHAR(40),
                quantity INTEGER NOT NULL DEFAULT 1,
                unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                line_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                notes TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            -- ── Independent MC (Master of Ceremonies) Marketplace Tables ──
            CREATE TABLE IF NOT EXISTS public.photo_mc_profiles (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id VARCHAR(120) NOT NULL UNIQUE,
                stage_name VARCHAR(160) NOT NULL,
                full_name VARCHAR(160),
                phone_number VARCHAR(30) NOT NULL,
                mpesa_phone_number VARCHAR(30),
                email VARCHAR(160),
                town VARCHAR(120) NOT NULL DEFAULT 'Nairobi',
                county VARCHAR(120),
                languages TEXT[] NOT NULL DEFAULT ARRAY['English','Swahili'],
                categories TEXT[] NOT NULL DEFAULT ARRAY['wedding','corporate'],
                bio TEXT,
                reel_url TEXT,
                avatar_url TEXT,
                referral_code VARCHAR(32) NOT NULL UNIQUE,
                is_verified BOOLEAN NOT NULL DEFAULT FALSE,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
                rating_count INTEGER NOT NULL DEFAULT 0,
                available_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                total_earned NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                total_withdrawn NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_mc_packages (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                mc_id UUID NOT NULL REFERENCES public.photo_mc_profiles(id) ON DELETE CASCADE,
                title VARCHAR(160) NOT NULL,
                event_type VARCHAR(40) NOT NULL DEFAULT 'wedding',
                duration_hours NUMERIC(4, 1),
                price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                deposit_pct NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
                deliverables TEXT,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_mc_bookings (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                mc_id UUID NOT NULL REFERENCES public.photo_mc_profiles(id) ON DELETE CASCADE,
                photographer_id UUID,
                event_id UUID,
                package_id UUID REFERENCES public.photo_mc_packages(id) ON DELETE SET NULL,
                booked_by_type VARCHAR(20) NOT NULL DEFAULT 'client',
                client_name VARCHAR(160) NOT NULL,
                client_phone VARCHAR(30) NOT NULL,
                client_email VARCHAR(160),
                event_title VARCHAR(180) NOT NULL,
                event_type VARCHAR(40),
                event_date DATE,
                venue VARCHAR(180),
                total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                deposit_required NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                mc_gallery_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00,
                status VARCHAR(25) NOT NULL DEFAULT 'inquiry',
                notes TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_mc_cues (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                event_id UUID NOT NULL,
                mc_id UUID REFERENCES public.photo_mc_profiles(id) ON DELETE SET NULL,
                sort_order INTEGER NOT NULL DEFAULT 0,
                start_time VARCHAR(20),
                duration_mins INTEGER,
                title VARCHAR(180) NOT NULL,
                speaker_or_vip TEXT,
                photo_needed BOOLEAN NOT NULL DEFAULT TRUE,
                status VARCHAR(20) NOT NULL DEFAULT 'pending',
                alert_sent_at TIMESTAMPTZ,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            CREATE TABLE IF NOT EXISTS public.photo_mc_withdrawals (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                mc_id UUID NOT NULL REFERENCES public.photo_mc_profiles(id) ON DELETE CASCADE,
                gross_amount NUMERIC(12, 2) NOT NULL,
                transfer_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
                net_amount NUMERIC(12, 2) NOT NULL,
                mpesa_phone_number VARCHAR(30) NOT NULL,
                status VARCHAR(25) NOT NULL DEFAULT 'requested',
                provider_reference VARCHAR(120),
                failure_reason TEXT,
                requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                processed_at TIMESTAMPTZ
            );
            ALTER TABLE public.photo_events
                ADD COLUMN IF NOT EXISTS mc_id UUID,
                ADD COLUMN IF NOT EXISTS mc_stage_name VARCHAR(160),
                ADD COLUMN IF NOT EXISTS mc_referral_code VARCHAR(32),
                ADD COLUMN IF NOT EXISTS mc_commission_pct NUMERIC(5, 2) DEFAULT 5.00;
            ALTER TABLE public.photo_orders
                ADD COLUMN IF NOT EXISTS referral_code VARCHAR(32),
                ADD COLUMN IF NOT EXISTS mc_id UUID,
                ADD COLUMN IF NOT EXISTS mc_commission_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00;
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
    const requestedUserId = String(req.query?.userId || (req.body as any)?.userId || '').trim();
    if (auth && auth.startsWith('eduai_v1.')) {
        const claims = verifySessionToken(auth);
        if (claims?.id) {
            const role = String(claims.role || '');
            const rLower = role.toLowerCase();
            if ((rLower === 'super_admin' || rLower === 'superadmin') && requestedUserId) {
                return { userId: requestedUserId, role };
            }
            return { userId: String(claims.id), role };
        }
    }
    const uid = extractCallerUserId(req);
    return { userId: uid, role: null };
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
        retention_days: 7,
        grace_period_days: 2,
        default_photographer_quota_gb: 3,
        auto_tier_storage_enabled: true,
        low_sales_quota_gb: 1.5,
        pro_sales_quota_gb: 6,
        vip_sales_quota_gb: 10,
        low_sales_threshold_kes: 2000,
        pro_sales_threshold_kes: 15000,
        vip_sales_threshold_kes: 50000,
        smart_hd_compression: true,
        booking_commission_pct: 3,
        print_commission_pct: 5,
        lab_commission_pct: 3,
    };
};

const computePhotographerStorageState = async (pool: any, photographer: any, settingsRow: any) => {
    const pid = photographer?.id;
    const defaultGb = Math.max(0.5, Number(settingsRow.default_photographer_quota_gb ?? 3));
    const lowGb = Math.max(0.25, Number(settingsRow.low_sales_quota_gb ?? 1.5));
    const proGb = Math.max(defaultGb, Number(settingsRow.pro_sales_quota_gb ?? 6));
    const vipGb = Math.max(proGb, Number(settingsRow.vip_sales_quota_gb ?? 10));
    const lowThresh = Math.max(0, Number(settingsRow.low_sales_threshold_kes ?? 2000));
    const proThresh = Math.max(lowThresh, Number(settingsRow.pro_sales_threshold_kes ?? 15000));
    const vipThresh = Math.max(proThresh, Number(settingsRow.vip_sales_threshold_kes ?? 50000));
    const baseRetention = Math.max(1, Math.floor(Number(settingsRow.retention_days ?? 7)));
    const graceDays = Math.max(0, Math.floor(Number(settingsRow.grace_period_days ?? 2)));
    const autoTier = settingsRow.auto_tier_storage_enabled !== false;

    const [usageRes, salesRes] = await Promise.all([
        pool.query(
            `SELECT COALESCE(SUM(COALESCE(file_size_bytes, 0)), 0)::BIGINT AS used_bytes,
                    COUNT(*) FILTER (WHERE COALESCE(original_path, '') <> '')::BIGINT AS active_photos
             FROM public.photo_items WHERE photographer_id = $1`,
            [pid]
        ).catch(() => ({ rows: [{ used_bytes: 0, active_photos: 0 }] })),
        pool.query(
            `SELECT COALESCE(SUM(COALESCE(gross_amount, 0)), 0)::NUMERIC AS sales_30d
             FROM public.photo_orders
             WHERE photographer_id = $1 AND status = 'paid'
               AND COALESCE(paid_at, created_at) >= NOW() - INTERVAL '30 days'`,
            [pid]
        ).catch(() => ({ rows: [{ sales_30d: 0 }] })),
    ]);

    const usedBytes = Number(usageRes.rows[0]?.used_bytes || 0);
    const activePhotos = Number(usageRes.rows[0]?.active_photos || 0);
    const sales30d = round2(Number(salesRes.rows[0]?.sales_30d || 0));
    const createdMs = photographer?.created_at ? new Date(photographer.created_at).getTime() : Date.now();
    const ageDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86400000));
    const manualOverrideGb = photographer?.storage_quota_override_gb != null && Number(photographer.storage_quota_override_gb) > 0
        ? Number(photographer.storage_quota_override_gb)
        : null;

    let quotaGb = defaultGb;
    let tier = 'Standard';
    let effectiveRetentionDays = baseRetention;
    let nextTierName: string | null = 'Pro Seller';
    let nextTierGb: number | null = proGb;
    let nextTierSalesNeeded = Math.max(0, round2(proThresh - sales30d));

    if (manualOverrideGb !== null) {
        quotaGb = manualOverrideGb;
        tier = 'Admin Override';
        nextTierName = null;
        nextTierGb = null;
        nextTierSalesNeeded = 0;
    } else if (!autoTier) {
        quotaGb = defaultGb;
        tier = 'Standard';
        nextTierName = null;
        nextTierGb = null;
        nextTierSalesNeeded = 0;
    } else if (sales30d >= vipThresh) {
        quotaGb = vipGb;
        tier = 'VIP Top Seller';
        effectiveRetentionDays = Math.max(baseRetention, Math.min(30, baseRetention * 3));
        nextTierName = null;
        nextTierGb = null;
        nextTierSalesNeeded = 0;
    } else if (sales30d >= proThresh) {
        quotaGb = proGb;
        tier = 'Pro Seller';
        effectiveRetentionDays = Math.max(baseRetention, Math.min(21, baseRetention * 2));
        nextTierName = 'VIP Top Seller';
        nextTierGb = vipGb;
        nextTierSalesNeeded = Math.max(0, round2(vipThresh - sales30d));
    } else if (ageDays > 14 && sales30d < lowThresh) {
        quotaGb = lowGb;
        tier = 'Starter (Low Sales)';
        effectiveRetentionDays = Math.min(5, baseRetention);
        nextTierName = 'Standard';
        nextTierGb = defaultGb;
        nextTierSalesNeeded = Math.max(0, round2(lowThresh - sales30d));
    }

    const quotaBytes = Math.round(quotaGb * 1024 * 1024 * 1024);
    return {
        usedBytes,
        activePhotos,
        quotaGb,
        quotaBytes,
        tier,
        sales30d,
        retentionDays: effectiveRetentionDays,
        gracePeriodDays: graceDays,
        totalDeleteDays: effectiveRetentionDays + graceDays,
        nextTierName,
        nextTierGb,
        nextTierSalesNeeded,
        isOverride: manualOverrideGb !== null,
        storageQuotaOverrideGb: manualOverrideGb,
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

interface EventS3Config {
    provider: 'r2' | 's3';
    endpoint: string;
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
}

const cleanEnvVal = (v?: string) => (v || '').trim().replace(/^['"]|['"]$/g, '');

const getEventOriginalS3Config = (providerHint?: 'r2' | 's3'): EventS3Config | null => {
    const r2Account = cleanEnvVal(process.env.R2_ACCOUNT_ID);
    const r2Key = cleanEnvVal(process.env.R2_ACCESS_KEY_ID);
    const r2Secret = cleanEnvVal(process.env.R2_SECRET_ACCESS_KEY);
    const r2Bucket = cleanEnvVal(process.env.R2_VAULT_BUCKET || process.env.R2_BUCKET_NAME);
    const r2Cfg: EventS3Config | null = (r2Account && r2Key && r2Secret && r2Bucket)
        ? {
            provider: 'r2',
            endpoint: `https://${r2Account}.r2.cloudflarestorage.com`,
            bucket: r2Bucket,
            region: 'auto',
            accessKeyId: r2Key,
            secretAccessKey: r2Secret,
        }
        : null;

    const s3Endpoint = cleanEnvVal(process.env.VAULT_S3_ENDPOINT).replace(/\/$/, '');
    const s3Key = cleanEnvVal(process.env.VAULT_S3_ACCESS_KEY);
    const s3Secret = cleanEnvVal(process.env.VAULT_S3_SECRET_KEY);
    const s3Bucket = cleanEnvVal(process.env.VAULT_S3_BUCKET);
    const b2Cfg: EventS3Config | null = (s3Endpoint && s3Key && s3Secret && s3Bucket)
        ? {
            provider: 's3',
            endpoint: s3Endpoint,
            bucket: s3Bucket,
            region: cleanEnvVal(process.env.VAULT_S3_REGION) || 'us-east-1',
            accessKeyId: s3Key,
            secretAccessKey: s3Secret,
        }
        : null;

    if (providerHint === 's3') return b2Cfg || r2Cfg;
    // Prefer zero-egress Cloudflare R2 for public event originals (high read/download traffic)
    return r2Cfg || b2Cfg;
};

const hmacSha256 = (key: Buffer | string, data: string) =>
    crypto.createHmac('sha256', key).update(data, 'utf8').digest();

const sha256HexStr = (data: string) =>
    crypto.createHash('sha256').update(data, 'utf8').digest('hex');

const encodeRfc3986 = (str: string) =>
    encodeURIComponent(str).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const signEventS3Url = (
    cfg: EventS3Config,
    method: 'PUT' | 'GET' | 'DELETE',
    objectKey: string,
    expiresSeconds = 900
): string => {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const host = new URL(cfg.endpoint).host;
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

    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256HexStr(canonicalRequest)].join('\n');
    const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, cfg.region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

    return `${cfg.endpoint}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
};

const parseS3OriginalPath = (relPath: string): { provider: 'r2' | 's3'; key: string } | null => {
    const raw = String(relPath || '').trim();
    if (raw.startsWith('r2:')) return { provider: 'r2', key: raw.slice(3) };
    if (raw.startsWith('s3:')) return { provider: 's3', key: raw.slice(3) };
    return null;
};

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
    // Support direct R2 / Backblaze B2 object keys prefixed with r2: or s3:
    const s3Ref = parseS3OriginalPath(relPath);
    if (s3Ref) {
        const cfg = getEventOriginalS3Config(s3Ref.provider);
        if (!cfg) return null;
        try {
            const getUrl = signEventS3Url(cfg, 'GET', s3Ref.key, 300);
            const resp = await fetch(getUrl);
            if (!resp.ok) return null;
            const buf = Buffer.from(await resp.arrayBuffer());
            const lowerKey = s3Ref.key.toLowerCase();
            const contentType = lowerKey.endsWith('.png') ? 'image/png' : lowerKey.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
            return { buffer: buf, contentType };
        } catch {
            return null;
        }
    }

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
    const s3Ref = parseS3OriginalPath(relPath);
    if (s3Ref) {
        const cfg = getEventOriginalS3Config(s3Ref.provider);
        if (cfg) {
            try {
                const delUrl = signEventS3Url(cfg, 'DELETE', s3Ref.key, 120);
                await fetch(delUrl, { method: 'DELETE' }).catch(() => null);
            } catch { /* ignore */ }
        }
        return;
    }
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
                referralCode,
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
            let photographerEarning = round2(grossAmount - platformCommission);
            const effectiveCommissionPct = grossAmount > 0 ? round2((platformCommission / grossAmount) * 100) : softCommissionPct;

            // Resolve MC referral code commission (deducted from photographer's net share; self-referrals blocked)
            const cleanRefCode = String(referralCode || ev.mc_referral_code || '').trim().toUpperCase();
            let resolvedMcId: string | null = null;
            let mcCommissionAmount = 0;
            if (cleanRefCode && grossAmount > 0) {
                try {
                    const mcRes = await pool.query(
                        `SELECT id, phone_number, mpesa_phone_number FROM public.photo_mc_profiles WHERE UPPER(referral_code) = $1 AND is_active = TRUE LIMIT 1`,
                        [cleanRefCode]
                    );
                    const mcRow = mcRes.rows[0];
                    if (mcRow) {
                        const mcPhoneTail = String(mcRow.phone_number || '').replace(/\D/g, '').slice(-9);
                        const buyerTail = cleanPhone.replace(/\D/g, '').slice(-9);
                        const isSelf = mcPhoneTail.length >= 9 && buyerTail.length >= 9 && mcPhoneTail === buyerTail;
                        if (!isSelf) {
                            const mcPct = Math.min(30, Math.max(0, Number(ev.mc_commission_pct ?? 5)));
                            const calcMc = round2(grossAmount * (mcPct / 100));
                            if (calcMc > 0 && calcMc <= photographerEarning) {
                                resolvedMcId = mcRow.id;
                                mcCommissionAmount = calcMc;
                                photographerEarning = round2(photographerEarning - mcCommissionAmount);
                            }
                        }
                    }
                } catch (_) {}
            }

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
                    fulfillment_method, delivery_address, fulfillment_status,
                    referral_code, mc_id, mc_commission_amount
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
                RETURNING *
            `, [
                orderRef, ev.id, ev.photographer_id, cleanPhone, buyerName ? String(buyerName).trim().slice(0, 120) : null,
                pricingMode, Math.max(downloadablePhotoIds.length, resolvedPrintLines.reduce((s, l) => s + l.quantity, 0)),
                grossAmount, effectiveCommissionPct,
                platformCommission, photographerEarning, grossAmount === 0 ? 'paid' : 'pending',
                grossAmount === 0 ? new Date().toISOString() : null,
                orderKind, softCopyAmount, printAmount, deliveryFee,
                cleanFulfillment, deliveryAddress ? String(deliveryAddress).trim().slice(0, 300) : null, initialFulfillmentStatus,
                cleanRefCode || null, resolvedMcId, mcCommissionAmount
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

                    // Credit MC referral commission immediately upon confirmed payment
                    const mcComm = Number(order.mc_commission_amount || 0);
                    if (order.mc_id && mcComm > 0) {
                        await pool.query(`
                            UPDATE public.photo_mc_profiles
                               SET available_balance = available_balance + $2,
                                   total_earned = total_earned + $2,
                                   updated_at = NOW()
                             WHERE id = $1
                        `, [order.mc_id, mcComm]).catch(() => {});
                    }

                    // Phase 2 Auto-SMS: Event Order Receipt + Link (non-blocking, skips if disabled/no credits)
                    if (order.buyer_phone) {
                        const metaRes = await pool.query(
                            `SELECT ph.display_name, ph.business_name, ph.phone_number, e.title AS event_title
                             FROM public.photo_photographers ph
                             LEFT JOIN public.photo_events e ON e.id = $2
                             WHERE ph.id = $1 LIMIT 1`,
                            [order.photographer_id, order.event_id]
                        ).catch(() => ({ rows: [] }));
                        const meta = metaRes.rows[0] || {};
                        const baseOrigin = String(process.env.PUBLIC_PORTAL_URL || 'https://portal.eduai.co.ke').replace(/\/$/, '');
                        await trySendAutoStudioSms({
                            pool,
                            photographerId: order.photographer_id,
                            trigger: 'order_receipt',
                            recipientPhone: order.buyer_phone,
                            recipientName: order.buyer_name || null,
                            vars: {
                                studio: meta.business_name || meta.display_name || 'Studio',
                                amount: Number(order.gross_amount || 0).toLocaleString(),
                                event: meta.event_title || 'event',
                                ref: order.order_ref || '',
                                phone: meta.phone_number || '',
                                link: `${baseOrigin}/?view=photos`,
                            },
                        });
                    }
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
            const lowerFn = fileName.toLowerCase();
            const imageMime = lowerFn.endsWith('.png')
                ? 'image/png'
                : lowerFn.endsWith('.webp')
                    ? 'image/webp'
                    : (file.contentType && file.contentType.startsWith('image/') ? file.contentType : 'image/jpeg');
            // Send real image MIME type + Content-Disposition: attachment so Android DownloadManager saves as .jpg (never .bin)
            res.setHeader('Content-Type', imageMime);
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'private, no-store');
            return res.status(200).send(file.buffer);
        }

        if (action === 'demo_download' && req.method === 'GET') {
            const rawFile = String(req.query.file || '').trim();
            const safeFile = path.basename(rawFile);
            if (!safeFile || !/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(safeFile)) {
                return res.status(400).json({ error: 'Invalid demo photo filename.' });
            }
            const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
            const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'portal.eduai.co.ke').split(',')[0].trim();
            const staticUrl = `${proto}://${host}/showcase/photos/${encodeURIComponent(safeFile)}`;
            const up = await fetch(staticUrl);
            if (!up.ok) return res.status(404).json({ error: 'Demo photo not found.' });
            const buf = Buffer.from(await up.arrayBuffer());
            const lowerSafe = safeFile.toLowerCase();
            const demoMime = lowerSafe.endsWith('.png') ? 'image/png' : lowerSafe.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
            res.setHeader('Content-Type', demoMime);
            res.setHeader('Content-Disposition', `attachment; filename="${safeFile}"`);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'public, max-age=3600');
            return res.status(200).send(buf);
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
            const labPct = Math.min(100, Math.max(0, Number(s.labCommissionPct ?? 3) || 0));
            await pool.query(`
                INSERT INTO public.photo_marketplace_settings (
                    id, is_enabled, commission_pct, min_withdrawal, payout_hold_hours,
                    download_expiry_hours, max_downloads_per_photo, watermark_text,
                    require_id_verification, storage_quota_gb, retention_days, smart_hd_compression,
                    booking_commission_pct, print_commission_pct, lab_commission_pct,
                    default_photographer_quota_gb, grace_period_days, auto_tier_storage_enabled,
                    low_sales_quota_gb, pro_sales_quota_gb, vip_sales_quota_gb,
                    low_sales_threshold_kes, pro_sales_threshold_kes, vip_sales_threshold_kes,
                    updated_by, updated_at
                ) VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,NOW())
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
                    lab_commission_pct = EXCLUDED.lab_commission_pct,
                    default_photographer_quota_gb = EXCLUDED.default_photographer_quota_gb,
                    grace_period_days = EXCLUDED.grace_period_days,
                    auto_tier_storage_enabled = EXCLUDED.auto_tier_storage_enabled,
                    low_sales_quota_gb = EXCLUDED.low_sales_quota_gb,
                    pro_sales_quota_gb = EXCLUDED.pro_sales_quota_gb,
                    vip_sales_quota_gb = EXCLUDED.vip_sales_quota_gb,
                    low_sales_threshold_kes = EXCLUDED.low_sales_threshold_kes,
                    pro_sales_threshold_kes = EXCLUDED.pro_sales_threshold_kes,
                    vip_sales_threshold_kes = EXCLUDED.vip_sales_threshold_kes,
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
                Math.max(1, Math.floor(Number(s.retentionDays ?? 7) || 7)),
                s.smartHdCompression !== false,
                bookingPct,
                printPct,
                labPct,
                Math.max(0.5, Number(s.defaultPhotographerQuotaGb ?? 3) || 3),
                Math.max(0, Math.floor(Number(s.gracePeriodDays ?? 2) || 0)),
                s.autoTierStorageEnabled !== false,
                Math.max(0.25, Number(s.lowSalesQuotaGb ?? 1.5) || 1.5),
                Math.max(1, Number(s.proSalesQuotaGb ?? 6) || 6),
                Math.max(1, Number(s.vipSalesQuotaGb ?? 10) || 10),
                Math.max(0, Number(s.lowSalesThresholdKes ?? 2000) || 0),
                Math.max(0, Number(s.proSalesThresholdKes ?? 15000) || 0),
                Math.max(0, Number(s.vipSalesThresholdKes ?? 50000) || 0),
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

        if ((action === 'cleanup_expired' && req.method === 'POST') || action === 'cron_purge_expired') {
            // Protect paid buyers: skip any photo that still has an unexpired paid download link
            const r = await pool.query(`
                SELECT i.id, i.original_path, i.file_size_bytes, i.event_id
                FROM public.photo_items i
                JOIN public.photo_events e ON e.id = i.event_id
                WHERE COALESCE(i.original_path, '') <> ''
                  AND e.originals_delete_after IS NOT NULL
                  AND e.originals_delete_after < NOW()
                  AND NOT EXISTS (
                      SELECT 1
                      FROM public.photo_order_items oi
                      JOIN public.photo_orders o ON o.id = oi.order_id
                      WHERE oi.photo_id = i.id
                        AND o.status = 'paid'
                        AND oi.expires_at IS NOT NULL
                        AND oi.expires_at > NOW()
                  )
            `);
            let freedBytes = 0;
            for (const row of r.rows) {
                await deleteOriginalFile(pool, row.original_path);
                freedBytes += Number(row.file_size_bytes || 0);
            }
            if (r.rows.length > 0) {
                await pool.query(`UPDATE public.photo_items SET original_path = '', file_size_bytes = 0 WHERE id = ANY($1::uuid[])`, [r.rows.map((x: any) => x.id)]);
            }
            return res.status(200).json({ removedCount: r.rows.length, freedBytes, automated: action === 'cron_purge_expired' });
        }

        if (action === 'photographers_list') {
            const settingsRow = await getSettingsRow(pool);
            const r = await pool.query(`SELECT * FROM public.photo_photographers ORDER BY created_at DESC`);
            const enriched = await Promise.all(
                r.rows.map(async (p: any) => {
                    const st = await computePhotographerStorageState(pool, p, settingsRow);
                    return {
                        ...p,
                        used_bytes: st.usedBytes,
                        effective_quota_gb: st.quotaGb,
                        storage_tier: st.tier,
                        sales_30d: st.sales30d,
                    };
                })
            );
            return res.status(200).json({ photographers: enriched });
        }

        if (action === 'photographer_quota' && req.method === 'POST') {
            const { photographerId, quotaGb } = req.body || {};
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const val = quotaGb === null || quotaGb === '' || quotaGb === undefined ? null : Math.max(0.25, Number(quotaGb));
            await pool.query(`UPDATE public.photo_photographers SET storage_quota_override_gb = $2, updated_at = NOW() WHERE id = $1`, [photographerId, val]);
            return res.status(200).json({ ok: true, storageQuotaOverrideGb: val });
        }

        if (action === 'my_storage') {
            const photographerId = String(req.query.photographerId || req.body?.photographerId || '');
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required.' });
            const [pRes, settingsRow] = await Promise.all([
                pool.query(`SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`, [photographerId]),
                getSettingsRow(pool),
            ]);
            if (!pRes.rows[0]) return res.status(404).json({ error: 'Photographer not found.' });
            const storage = await computePhotographerStorageState(pool, pRes.rows[0], settingsRow);
            return res.status(200).json({ storage });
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
            const caller = getCaller(req);
            let userId = caller.userId;
            const requestedUserId = String(req.query?.userId || '').trim();
            if (userId && requestedUserId && requestedUserId !== userId) {
                // Allow Super Admin or a Reseller managing this photographer's institution
                try {
                    const rawId = userId.replace(/^u_/, '');
                    const r = await pool.query(
                        `SELECT role FROM public.users WHERE id = $1 OR id = $2 LIMIT 1`,
                        [rawId, `u_${rawId}`]
                    );
                    const dbRole = String(r?.rows?.[0]?.role || '').toLowerCase();
                    if (dbRole === 'super_admin' || dbRole === 'superadmin') {
                        userId = requestedUserId;
                    } else if (dbRole === 'reseller' && await isResellerManagingTargetUser(pool, userId, requestedUserId)) {
                        userId = requestedUserId;
                    }
                } catch (_) {}
            }
            if (!userId) return res.status(200).json({ photographer: null, staffContext: null });
            const access = await resolveStudioAccess(pool, userId);
            return res.status(200).json({
                photographer: access?.photographer || null,
                staffContext: access?.staffContext || null,
            });
        }

        if (action === 'studio_signup' && req.method === 'POST') {
            const b = req.body || {};
            const fullName = String(b.fullName || b.displayName || '').trim();
            const studioName = String(b.studioName || b.businessName || fullName).trim();
            const rawEmail = String(b.email || '').trim().toLowerCase();
            const rawPhone = String(b.phoneNumber || b.phone || '').trim();
            const mpesaPhone = String(b.mpesaPhoneNumber || rawPhone).trim();
            const password = String(b.password || '');

            if (!fullName || !rawPhone || !password) {
                return res.status(400).json({ error: 'Full name, phone number, and password are required.' });
            }
            if (password.length < 6) {
                return res.status(400).json({ error: 'Password must be at least 6 characters.' });
            }

            const phoneDigits = rawPhone.replace(/\D/g, '');
            const phone9 = phoneDigits.length >= 9 ? phoneDigits.slice(-9) : phoneDigits;
            if (phone9.length < 9) {
                return res.status(400).json({ error: 'Enter a valid phone number (e.g. 0712 345 678).' });
            }
            const cleanEmail = rawEmail || `studio_${phone9}@photos.eduai.co.ke`;

            // Prevent duplicate account by email or phone
            const dupCheck = await pool.query(
                `SELECT id, email, phone_number FROM public.users
                 WHERE LOWER(COALESCE(email, '')) = $1
                    OR RIGHT(REGEXP_REPLACE(COALESCE(phone_number, ''), '[^0-9]', '', 'g'), 9) = $2
                 LIMIT 1`,
                [cleanEmail, phone9]
            ).catch(() => ({ rows: [] }));
            if (dupCheck.rows?.[0]) {
                return res.status(409).json({ error: 'An account with this email or phone number already exists. Please sign in instead.' });
            }

            const rand = crypto.randomBytes(3).toString('hex');
            const nowMs = Date.now();
            const instId = `inst_${nowMs}_${rand}`;
            const userId = `u_${nowMs}_${rand}`;
            const nowIso = new Date().toISOString();

            const instData = {
                id: instId,
                name: studioName,
                institutionType: 'Event Photography',
                category: 'Event Photography',
                businessSubType: 'Event Photography',
                email: cleanEmail,
                phoneNumber: rawPhone,
                status: 'active',
                createdAt: nowIso,
            };

            const userData = {
                id: userId,
                institutionId: instId,
                name: fullName,
                email: cleanEmail,
                phoneNumber: rawPhone,
                role: 'admin',
                passwordLastUpdated: nowIso,
                category: 'Event Photography',
                businessSubType: 'Event Photography',
            };

            const client = await pool.connect();
            try {
                // Introspect actual columns of public.institutions & public.users so INSERT never aborts the PG transaction
                const colRes = await client.query(
                    `SELECT table_name, column_name
                     FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name IN ('institutions', 'users')`
                );
                const instCols = new Set<string>();
                const userCols = new Set<string>();
                for (const row of colRes.rows || []) {
                    if (row.table_name === 'institutions') instCols.add(String(row.column_name));
                    if (row.table_name === 'users') userCols.add(String(row.column_name));
                }

                const buildDynamicInsert = (table: string, existingCols: Set<string>, candidateValues: Record<string, { val: any; cast?: string }>, onConflict = '') => {
                    const cols: string[] = [];
                    const placeholders: string[] = [];
                    const params: any[] = [];
                    for (const [col, spec] of Object.entries(candidateValues)) {
                        if (existingCols.has(col)) {
                            cols.push(`"${col}"`);
                            params.push(spec.val);
                            placeholders.push(`$${params.length}${spec.cast ? `::${spec.cast}` : ''}`);
                        }
                    }
                    return {
                        sql: `INSERT INTO public."${table}" (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) ${onConflict}`,
                        params,
                    };
                };

                await client.query('BEGIN');

                // 1. Create Event Photography studio institution
                const instInsert = buildDynamicInsert(
                    'institutions',
                    instCols,
                    {
                        id: { val: instId },
                        name: { val: studioName },
                        institution_type: { val: 'Event Photography' },
                        institutionType: { val: 'Event Photography' },
                        category: { val: 'Event Photography' },
                        business_sub_type: { val: 'Event Photography' },
                        businessSubType: { val: 'Event Photography' },
                        email: { val: cleanEmail },
                        phone_number: { val: rawPhone },
                        phoneNumber: { val: rawPhone },
                        status: { val: 'active' },
                        data: { val: JSON.stringify(instData), cast: 'jsonb' },
                        created_at: { val: nowIso, cast: 'timestamptz' },
                        updated_at: { val: nowIso, cast: 'timestamptz' },
                    },
                    'ON CONFLICT (id) DO NOTHING'
                );
                await client.query(instInsert.sql, instInsert.params);

                // 2. Create user account
                const userInsert = buildDynamicInsert(
                    'users',
                    userCols,
                    {
                        id: { val: userId },
                        institution_id: { val: instId },
                        institutionId: { val: instId },
                        name: { val: fullName },
                        email: { val: cleanEmail },
                        phone_number: { val: rawPhone },
                        phoneNumber: { val: rawPhone },
                        role: { val: 'admin' },
                        password: { val: password },
                        password_last_updated: { val: nowIso, cast: 'timestamptz' },
                        passwordLastUpdated: { val: nowIso },
                        status: { val: 'active' },
                        data: { val: JSON.stringify(userData), cast: 'jsonb' },
                        created_at: { val: nowIso, cast: 'timestamptz' },
                        updated_at: { val: nowIso, cast: 'timestamptz' },
                    }
                );
                await client.query(userInsert.sql, userInsert.params);

                // 3. Create photographer profile immediately
                const phRes = await client.query(
                    `INSERT INTO public.photo_photographers (user_id, display_name, business_name, phone_number, email, mpesa_phone_number, verification_status)
                     VALUES ($1, $2, $3, $4, $5, $6, 'verified')
                     RETURNING *`,
                    [userId, fullName, studioName, rawPhone, cleanEmail, mpesaPhone]
                );

                await client.query('COMMIT');

                const signedToken = signSessionToken({
                    sub: userId,
                    role: 'admin',
                    institutionId: instId,
                });

                return res.status(200).json({
                    success: true,
                    token: signedToken,
                    user: {
                        id: userId,
                        institutionId: instId,
                        name: fullName,
                        email: cleanEmail,
                        phoneNumber: rawPhone,
                        role: 'admin',
                        passwordLastUpdated: nowIso,
                        category: 'Event Photography',
                        businessSubType: 'Event Photography',
                    },
                    institution: instData,
                    photographer: phRes.rows[0],
                });
            } catch (txErr: any) {
                await client.query('ROLLBACK').catch(() => {});
                console.error('[api/photo-marketplace] studio_signup error:', txErr);
                return res.status(500).json({ error: txErr?.message || 'Could not create studio account.' });
            } finally {
                client.release();
            }
        }

        if (action === 'photographer_register' && req.method === 'POST') {
            const b = req.body || {};
            if (!b.userId || !b.displayName || !b.phoneNumber) return res.status(400).json({ error: 'Name and phone number are required.' });
            const r = await pool.query(`
                INSERT INTO public.photo_photographers (user_id, display_name, business_name, phone_number, email, mpesa_phone_number, id_number)
                VALUES ($1,$2,$3,$4,$5,$6,$7)
                ON CONFLICT (user_id) DO UPDATE SET
                    display_name = COALESCE(NULLIF(EXCLUDED.display_name, ''), public.photo_photographers.display_name),
                    business_name = COALESCE(EXCLUDED.business_name, public.photo_photographers.business_name),
                    phone_number = COALESCE(NULLIF(EXCLUDED.phone_number, ''), public.photo_photographers.phone_number),
                    email = COALESCE(EXCLUDED.email, public.photo_photographers.email),
                    mpesa_phone_number = COALESCE(NULLIF(EXCLUDED.mpesa_phone_number, ''), public.photo_photographers.mpesa_phone_number),
                    id_number = COALESCE(EXCLUDED.id_number, public.photo_photographers.id_number),
                    updated_at = NOW()
                RETURNING *
            `, [b.userId, String(b.displayName).trim(), b.businessName?.trim() || null, String(b.phoneNumber).trim(), b.email?.trim() || null, String(b.mpesaPhoneNumber || b.phoneNumber).trim(), b.idNumber?.trim() || null]);
            return res.status(200).json({ photographer: r.rows[0] });
        }

        if (action === 'my_events') {
            const photographerId = String(req.query.photographerId || req.body?.photographerId || '');
            const gate = await requireStudioAccess(pool, getCaller(req).userId, photographerId);
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            if (gate.access.staffContext.restrictToAssignedEvents) {
                const assignedIds = gate.access.staffContext.assignedEventIds || [];
                if (assignedIds.length === 0) {
                    return res.status(200).json({ events: [] });
                }
                const r = await pool.query(
                    `SELECT * FROM public.photo_events WHERE photographer_id = $1 AND id = ANY($2::uuid[]) ORDER BY created_at DESC`,
                    [photographerId, assignedIds]
                );
                return res.status(200).json({ events: r.rows });
            }
            const r = await pool.query(`SELECT * FROM public.photo_events WHERE photographer_id = $1 ORDER BY created_at DESC`, [photographerId]);
            return res.status(200).json({ events: r.rows });
        }

        if (action === 'event_create' && req.method === 'POST') {
            const b = req.body || {};
            const { userId: callerUserId } = getCaller(req);
            const gate = await requireStudioAccess(pool, callerUserId, b.photographerId, sc =>
                sc.allowedTabs.includes('events') ? null : 'Your staff role does not have permission to create events.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const actorAccess = gate.access;
            const settingsRow = await getSettingsRow(pool);
            const pRes = await pool.query(`SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`, [b.photographerId]);
            const storageState = pRes.rows[0]
                ? await computePhotographerStorageState(pool, pRes.rows[0], settingsRow)
                : { totalDeleteDays: Math.max(1, Number(settingsRow.retention_days ?? 7)) + Math.max(0, Number(settingsRow.grace_period_days ?? 2)) };
            const baseDate = b.eventDate ? new Date(b.eventDate) : new Date();
            const deleteAfter = new Date((isNaN(baseDate.getTime()) ? Date.now() : Math.max(Date.now(), baseDate.getTime())) + storageState.totalDeleteDays * 86400 * 1000).toISOString();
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
            if (b.photographerId && r.rows[0]) {
                await logStudioActivity(pool, {
                    photographerId: b.photographerId,
                    actorUserId: callerUserId || null,
                    actorStaffId: actorAccess?.staffContext.staffId || null,
                    actorName: actorAccess?.staffContext.fullName || pRes.rows[0]?.display_name || 'Owner',
                    actorRole: actorAccess?.staffContext.role || 'owner',
                    action: 'event_created',
                    targetType: 'event',
                    targetId: r.rows[0].id,
                    summary: `Created event "${r.rows[0].title}"`,
                });
            }
            return res.status(200).json({ event: r.rows[0] });
        }

        if (action === 'event_status' && req.method === 'POST') {
            const { eventId, status } = req.body || {};
            const { userId: callerUserId } = getCaller(req);
            const evRes = await pool.query(`SELECT id, photographer_id, title FROM public.photo_events WHERE id = $1 LIMIT 1`, [eventId]);
            const ev = evRes.rows[0];
            if (!ev) return res.status(404).json({ error: 'Event not found.' });
            const gate = await requireStudioAccess(pool, callerUserId, ev.photographer_id, sc => {
                if (!sc.allowedTabs.includes('events')) return 'Your staff role cannot manage events.';
                if ((status === 'archived' || status === 'closed') && !sc.canDeleteEvents) {
                    return 'Only the Studio Owner or Studio Manager can close or archive events.';
                }
                if (sc.restrictToAssignedEvents && !sc.assignedEventIds.includes(ev.id)) {
                    return 'You can only manage your assigned events.';
                }
                return null;
            });
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const actorAccess = gate.access;
            await pool.query(`UPDATE public.photo_events SET status = $2, updated_at = NOW() WHERE id = $1`, [eventId, status]);
            if (ev) {
                await logStudioActivity(pool, {
                    photographerId: ev.photographer_id,
                    actorUserId: callerUserId || null,
                    actorStaffId: actorAccess?.staffContext.staffId || null,
                    actorName: actorAccess?.staffContext.fullName || 'Owner',
                    actorRole: actorAccess?.staffContext.role || 'owner',
                    action: 'event_status',
                    targetType: 'event',
                    targetId: ev.id,
                    summary: `Set event "${ev.title}" status to ${status}`,
                });
            }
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

        // Fast direct-to-R2/B2 presign for event photo originals (eliminates 33% Base64 bloat & serverless payload caps)
        if (action === 'photo_presign' && req.method === 'POST') {
            const { eventId, photographerId, originalExt = 'jpg', fileSizeBytes = 0 } = req.body || {};
            if (!eventId || !photographerId) return res.status(400).json({ error: 'eventId and photographerId are required.' });

            const gate = await requireStudioAccess(pool, getCaller(req).userId, photographerId, sc => {
                if (!sc.allowedTabs.includes('events')) return 'Your staff role cannot upload event photos.';
                if (sc.restrictToAssignedEvents && !sc.assignedEventIds.includes(eventId)) {
                    return 'You are only permitted to upload photos to your assigned events.';
                }
                return null;
            });
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const evOwnerRes = await pool.query(`SELECT photographer_id FROM public.photo_events WHERE id = $1 LIMIT 1`, [eventId]);
            if (!evOwnerRes.rows[0] || String(evOwnerRes.rows[0].photographer_id) !== String(photographerId)) {
                return res.status(403).json({ error: 'This event does not belong to your studio.' });
            }

            const s3Cfg = getEventOriginalS3Config();
            if (!s3Cfg) {
                return res.status(200).json({ mode: 'base64' });
            }

            const settingsRow = await getSettingsRow(pool);
            const incomingBytes = Math.max(0, Number(fileSizeBytes || 0));

            const pRes = await pool.query(`SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`, [photographerId]);
            if (pRes.rows[0]) {
                const pStorage = await computePhotographerStorageState(pool, pRes.rows[0], settingsRow);
                if (pStorage.usedBytes + incomingBytes > pStorage.quotaBytes) {
                    const usedGb = (pStorage.usedBytes / (1024 ** 3)).toFixed(2);
                    return res.status(413).json({
                        error: `Your ${pStorage.tier} storage limit (${pStorage.quotaGb} GB) is reached (${usedGb} GB used). Delete old events, wait for auto-cleanup, or increase sales / contact Super Admin for more space.`
                    });
                }
            }

            const quotaBytes = Math.max(1, Number(settingsRow.storage_quota_gb ?? 50)) * 1024 * 1024 * 1024;
            const uRes = await pool.query(`SELECT COALESCE(SUM(COALESCE(file_size_bytes, 0)), 0)::BIGINT AS total FROM public.photo_items`);
            if (Number(uRes.rows[0]?.total || 0) + incomingBytes > quotaBytes) {
                return res.status(403).json({ error: `Photo Marketplace platform storage quota (${settingsRow.storage_quota_gb ?? 50} GB) reached.` });
            }

            const ext = String(originalExt || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
            const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const objectKey = `event-originals/${photographerId}/${eventId}/${uid}.${ext}`;
            const uploadUrl = signEventS3Url(s3Cfg, 'PUT', objectKey, 900);

            return res.status(200).json({
                mode: 'presigned_put',
                uploadUrl,
                originalPath: `${s3Cfg.provider}:${objectKey}`,
                storageProvider: s3Cfg.provider,
            });
        }

        if (action === 'photo_upload' && req.method === 'POST') {
            const {
                eventId, photographerId, album, caption, previewUrl,
                originalPath: preUploadedPath, originalBase64, originalContentType,
                originalExt, width, height, fileSizeBytes, faceDescriptors,
            } = req.body || {};
            const s3Ref = preUploadedPath ? parseS3OriginalPath(String(preUploadedPath)) : null;
            if (!eventId || !photographerId || !previewUrl || (!s3Ref && !originalBase64)) {
                return res.status(400).json({ error: 'Missing required photo upload fields.' });
            }
            if (s3Ref && !s3Ref.key.startsWith(`event-originals/${photographerId}/${eventId}/`)) {
                return res.status(403).json({ error: 'Invalid pre-uploaded original path.' });
            }

            const gate = await requireStudioAccess(pool, getCaller(req).userId, photographerId, sc => {
                if (!sc.allowedTabs.includes('events')) return 'Your staff role cannot upload event photos.';
                if (sc.restrictToAssignedEvents && !sc.assignedEventIds.includes(eventId)) {
                    return 'You are only permitted to upload photos to your assigned events.';
                }
                return null;
            });
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const evOwnerRes = await pool.query(`SELECT photographer_id FROM public.photo_events WHERE id = $1 LIMIT 1`, [eventId]);
            if (!evOwnerRes.rows[0] || String(evOwnerRes.rows[0].photographer_id) !== String(photographerId)) {
                return res.status(403).json({ error: 'This event does not belong to your studio.' });
            }

            const settingsRow = await getSettingsRow(pool);
            const incomingBytes = Number(fileSizeBytes || (originalBase64 ? Math.ceil((originalBase64.length * 3) / 4) : 0));

            let finalOriginalPath: string;
            if (s3Ref) {
                finalOriginalPath = `${s3Ref.provider}:${s3Ref.key}`;
            } else {
                // 1. Per-photographer dynamic / 3GB quota enforcement (for legacy Base64 uploads; presigned checked in photo_presign)
                const pRes = await pool.query(`SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`, [photographerId]);
                if (pRes.rows[0]) {
                    const pStorage = await computePhotographerStorageState(pool, pRes.rows[0], settingsRow);
                    if (pStorage.usedBytes + incomingBytes > pStorage.quotaBytes) {
                        const usedGb = (pStorage.usedBytes / (1024 ** 3)).toFixed(2);
                        return res.status(413).json({
                            error: `Your ${pStorage.tier} storage limit (${pStorage.quotaGb} GB) is reached (${usedGb} GB used). Delete old events, wait for auto-cleanup, or increase sales / contact Super Admin for more space.`
                        });
                    }
                }

                // 2. Global platform storage quota enforcement
                const quotaBytes = Math.max(1, Number(settingsRow.storage_quota_gb ?? 50)) * 1024 * 1024 * 1024;
                const uRes = await pool.query(`SELECT COALESCE(SUM(COALESCE(file_size_bytes, 0)), 0)::BIGINT AS total FROM public.photo_items`);
                const usedBytes = Number(uRes.rows[0]?.total || 0);
                if (usedBytes + incomingBytes > quotaBytes) {
                    return res.status(403).json({ error: `Photo Marketplace platform storage quota (${settingsRow.storage_quota_gb ?? 50} GB) reached.` });
                }

                const ext = String(originalExt || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
                const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
                finalOriginalPath = `${photographerId}/${eventId}/${uid}.${ext}`;
                await saveOriginalFile(pool, finalOriginalPath, originalContentType || 'image/jpeg', originalBase64, incomingBytes);
            }

            const descriptorsJson = JSON.stringify(Array.isArray(faceDescriptors) ? faceDescriptors.slice(0, 30) : []);
            const r = await pool.query(`
                INSERT INTO public.photo_items (event_id, photographer_id, album, caption, preview_url, thumb_url, original_path, width, height, file_size_bytes, face_descriptors)
                VALUES ($1,$2,$3,$4,$5,$5,$6,$7,$8,$9,$10::jsonb)
                RETURNING *
            `, [eventId, photographerId, album?.trim() || null, caption?.trim() || null, previewUrl, finalOriginalPath, width || null, height || null, incomingBytes, descriptorsJson]);

            await pool.query(`UPDATE public.photo_events SET cover_photo_url = COALESCE(cover_photo_url, $2) WHERE id = $1`, [eventId, previewUrl]);
            return res.status(200).json({ photo: r.rows[0] });
        }

        if (action === 'photo_index_faces' && req.method === 'POST') {
            const { photoId, faceDescriptors } = req.body || {};
            if (!photoId) return res.status(400).json({ error: 'photoId is required.' });
            const itemRes = await pool.query(`SELECT photographer_id FROM public.photo_items WHERE id = $1 LIMIT 1`, [photoId]);
            if (!itemRes.rows[0]) return res.status(404).json({ error: 'Photo not found.' });
            const gate = await requireStudioAccess(pool, getCaller(req).userId, itemRes.rows[0].photographer_id, sc =>
                sc.allowedTabs.includes('events') ? null : 'Your staff role cannot edit event photos.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const descriptorsJson = JSON.stringify(Array.isArray(faceDescriptors) ? faceDescriptors.slice(0, 30) : []);
            await pool.query(`UPDATE public.photo_items SET face_descriptors = $2::jsonb WHERE id = $1`, [photoId, descriptorsJson]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'photo_hide' && req.method === 'POST') {
            const itemRes = await pool.query(`SELECT photographer_id FROM public.photo_items WHERE id = $1 LIMIT 1`, [req.body?.photoId]);
            if (!itemRes.rows[0]) return res.status(404).json({ error: 'Photo not found.' });
            const gate = await requireStudioAccess(pool, getCaller(req).userId, itemRes.rows[0].photographer_id, sc =>
                sc.allowedTabs.includes('events') ? null : 'Your staff role cannot edit event photos.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            await pool.query(`UPDATE public.photo_items SET is_hidden = $2 WHERE id = $1`, [req.body?.photoId, Boolean(req.body?.isHidden)]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'photo_delete' && req.method === 'POST') {
            const { photoId } = req.body || {};
            const { userId: callerUserId } = getCaller(req);
            const itemRes = await pool.query(`SELECT id, photographer_id, event_id, original_path FROM public.photo_items WHERE id = $1 LIMIT 1`, [photoId]);
            const item = itemRes.rows[0];
            if (!item) return res.status(404).json({ error: 'Photo not found.' });
            const gate = await requireStudioAccess(pool, callerUserId, item.photographer_id, sc =>
                sc.canDeleteEvents ? null : 'Only the Studio Owner or Studio Manager can delete photos.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const actorAccess = gate.access;
            await pool.query(`DELETE FROM public.photo_items WHERE id = $1`, [photoId]);
            // Only delete the stored original that belongs to this photo (never a caller-supplied path)
            const safeOriginalPath = item.original_path || null;
            if (safeOriginalPath) await deleteOriginalFile(pool, safeOriginalPath);
            if (item) {
                await logStudioActivity(pool, {
                    photographerId: item.photographer_id,
                    actorUserId: callerUserId || null,
                    actorStaffId: actorAccess?.staffContext.staffId || null,
                    actorName: actorAccess?.staffContext.fullName || 'Owner',
                    actorRole: actorAccess?.staffContext.role || 'owner',
                    action: 'photo_deleted',
                    targetType: 'photo',
                    targetId: item.id,
                    summary: `Deleted a photo from event`,
                    metadata: { eventId: item.event_id },
                });
            }
            return res.status(200).json({ ok: true });
        }

        if (action === 'my_orders') {
            const photographerId = String(req.query.photographerId || '');
            const gate = await requireStudioAccess(pool, getCaller(req).userId, photographerId, sc =>
                sc.canViewSales ? null : 'Your staff role does not have access to studio sales.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const r = await pool.query(`SELECT * FROM public.photo_orders WHERE photographer_id = $1 ORDER BY created_at DESC LIMIT 200`, [photographerId]);
            return res.status(200).json({ orders: r.rows });
        }

        if (action === 'my_withdrawals') {
            const photographerId = String(req.query.photographerId || '');
            const gate = await requireStudioAccess(pool, getCaller(req).userId, photographerId, sc =>
                sc.canWithdraw ? null : 'Only the Studio Owner can view M-Pesa withdrawals.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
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
            const { userId: callerUserId } = getCaller(req);
            const gate = await requireStudioAccess(pool, callerUserId, photographerId, sc =>
                sc.canWithdraw ? null : 'Only the Studio Owner can request M-Pesa withdrawals.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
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
                await logStudioActivity(pool, {
                    photographerId: ph.id,
                    actorUserId: callerUserId || null,
                    actorName: ph.business_name || ph.display_name || 'Owner',
                    actorRole: 'owner',
                    action: 'withdraw_requested',
                    targetType: 'withdrawal',
                    targetId: wRes.rows[0]?.id || null,
                    summary: `Requested M-Pesa withdrawal of KES ${amt.toLocaleString()}`,
                    metadata: { grossAmount: amt, netAmount: round2(amt - fee) },
                });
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

                        // Phase 2 Auto-SMS: Booking Confirmed (non-blocking, skips if disabled/no credits)
                        if (booking.client_phone) {
                            const phMeta = await pool.query(
                                `SELECT display_name, business_name, phone_number FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                                [pay.photographer_id]
                            ).catch(() => ({ rows: [] }));
                            const studio = phMeta.rows[0]?.business_name || phMeta.rows[0]?.display_name || 'Studio';
                            const bal = Math.max(0, round2(Number(booking.total_amount || 0) - newPaid));
                            const dateStr = booking.event_date ? new Date(booking.event_date).toLocaleDateString('en-KE') : 'TBD';
                            await trySendAutoStudioSms({
                                pool,
                                photographerId: pay.photographer_id,
                                trigger: 'booking_confirmed',
                                recipientPhone: booking.client_phone,
                                recipientName: booking.client_name || null,
                                vars: {
                                    client: booking.client_name || 'there',
                                    studio,
                                    date: dateStr,
                                    ref: booking.booking_ref || '',
                                    paid: newPaid.toLocaleString(),
                                    balance: bal.toLocaleString(),
                                    phone: phMeta.rows[0]?.phone_number || '',
                                },
                            });
                        }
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
            const prevRes = await pool.query(
                `SELECT fulfillment_status FROM public.photo_orders WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [orderId, photographerId]
            );
            const prevStatus = prevRes.rows[0]?.fulfillment_status;

            const r = await pool.query(`
                UPDATE public.photo_orders
                   SET fulfillment_status = $3,
                       fulfillment_notes = COALESCE($4, fulfillment_notes),
                       updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *
            `, [orderId, photographerId, String(fulfillmentStatus), fulfillmentNotes ?? null]);
            const updatedOrder = r.rows[0];

            // Phase 2 Auto-SMS: Print Ready / Dispatched (only on status transition)
            if (
                updatedOrder &&
                ['ready', 'dispatched'].includes(String(fulfillmentStatus)) &&
                prevStatus !== String(fulfillmentStatus) &&
                updatedOrder.buyer_phone
            ) {
                const phMeta = await pool.query(
                    `SELECT display_name, business_name, phone_number FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                    [photographerId]
                ).catch(() => ({ rows: [] }));
                const studio = phMeta.rows[0]?.business_name || phMeta.rows[0]?.display_name || 'Studio';
                await trySendAutoStudioSms({
                    pool,
                    photographerId: String(photographerId),
                    trigger: 'print_ready',
                    recipientPhone: updatedOrder.buyer_phone,
                    recipientName: updatedOrder.buyer_name || null,
                    vars: {
                        client: updatedOrder.buyer_name || 'there',
                        studio,
                        ref: updatedOrder.order_ref || '',
                        phone: phMeta.rows[0]?.phone_number || '',
                    },
                });
            }

            return res.status(200).json({ order: updatedOrder });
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

        // =====================================================================
        // PRINT STUDIO (PHOTO LAB) PARTNER NETWORK ENDPOINTS
        // =====================================================================
        if (action === 'print_studio_me') {
            const { userId } = getCaller(req);
            if (!userId) return res.status(400).json({ error: 'userId is required.' });
            const r = await pool.query(`SELECT * FROM public.photo_print_studios WHERE user_id = $1 LIMIT 1`, [userId]);
            const studio = r.rows[0] || null;
            if (!studio) return res.status(200).json({ studio: null, rates: [] });
            const ratesRes = await pool.query(
                `SELECT * FROM public.photo_print_studio_rates WHERE studio_id = $1 ORDER BY sort_order ASC, wholesale_price ASC`,
                [studio.id]
            );
            return res.status(200).json({ studio, rates: ratesRes.rows });
        }

        if (action === 'print_studio_register' && req.method === 'POST') {
            const { userId } = getCaller(req);
            const { studioName, ownerName, phoneNumber, mpesaPhoneNumber, email, town, address, workingHours, expressFee, deliveryFee } = req.body || {};
            if (!userId || !studioName || !phoneNumber) {
                return res.status(400).json({ error: 'userId, studioName, and phoneNumber are required.' });
            }
            const cleanPhone = normalizePhone(phoneNumber);
            const cleanMpesa = mpesaPhoneNumber ? normalizePhone(mpesaPhoneNumber) : cleanPhone;
            const r = await pool.query(`
                INSERT INTO public.photo_print_studios (
                    user_id, studio_name, owner_name, phone_number, mpesa_phone_number, email,
                    town, address, working_hours, express_fee, delivery_fee, is_verified, is_active
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE,TRUE)
                ON CONFLICT (user_id) DO UPDATE SET
                    studio_name = EXCLUDED.studio_name,
                    owner_name = EXCLUDED.owner_name,
                    phone_number = EXCLUDED.phone_number,
                    mpesa_phone_number = EXCLUDED.mpesa_phone_number,
                    email = EXCLUDED.email,
                    town = EXCLUDED.town,
                    address = EXCLUDED.address,
                    working_hours = EXCLUDED.working_hours,
                    express_fee = EXCLUDED.express_fee,
                    delivery_fee = EXCLUDED.delivery_fee,
                    updated_at = NOW()
                RETURNING *
            `, [
                userId, String(studioName).trim().slice(0, 160), ownerName ? String(ownerName).trim().slice(0, 160) : null,
                cleanPhone, cleanMpesa, email || null,
                String(town || 'Nairobi').trim().slice(0, 120), address || null,
                String(workingHours || 'Mon–Sat 8:00 AM – 7:00 PM').slice(0, 120),
                round2(Math.max(0, Number(expressFee ?? 150))),
                round2(Math.max(0, Number(deliveryFee ?? 250))),
            ]);
            const studio = r.rows[0];
            // Auto-seed wholesale lab rates if brand new studio
            const cnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.photo_print_studio_rates WHERE studio_id = $1`, [studio.id]);
            if (Number(cnt.rows[0]?.cnt || 0) === 0) {
                const defaultRates = [
                    { name: '4×6" Glossy Lab Print', category: 'print', size_label: '4×6"', finish: 'glossy', wholesale_price: 30, turnaround_hours: 4, sort_order: 1 },
                    { name: '5×7" Matte Event Print', category: 'print', size_label: '5×7"', finish: 'matte', wholesale_price: 60, turnaround_hours: 4, sort_order: 2 },
                    { name: '8×10" / A4 Lab Print', category: 'print', size_label: 'A4 (8×10")', finish: 'luster', wholesale_price: 150, turnaround_hours: 6, sort_order: 3 },
                    { name: 'Passport Sheet (Set of 4)', category: 'passport', size_label: '4 Passports', finish: 'glossy', wholesale_price: 80, turnaround_hours: 2, sort_order: 4 },
                    { name: 'A4 Glass & Wood Frame', category: 'frame', size_label: 'A4 Frame', finish: 'framed', wholesale_price: 450, turnaround_hours: 24, sort_order: 5 },
                    { name: 'A3 Laminated Wall Mount', category: 'mount', size_label: 'A3 Mount', finish: 'matte', wholesale_price: 950, turnaround_hours: 24, sort_order: 6 },
                    { name: 'A2 Gallery Wall Canvas', category: 'canvas', size_label: 'A2 Canvas', finish: 'canvas', wholesale_price: 2200, turnaround_hours: 48, sort_order: 7 },
                ];
                for (const dr of defaultRates) {
                    await pool.query(
                        `INSERT INTO public.photo_print_studio_rates (studio_id, name, category, size_label, finish, wholesale_price, turnaround_hours, is_active, sort_order)
                         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)`,
                        [studio.id, dr.name, dr.category, dr.size_label, dr.finish, dr.wholesale_price, dr.turnaround_hours, dr.sort_order]
                    );
                }
            }
            const ratesRes = await pool.query(`SELECT * FROM public.photo_print_studio_rates WHERE studio_id = $1 ORDER BY sort_order ASC, wholesale_price ASC`, [studio.id]);
            return res.status(200).json({ studio, rates: ratesRes.rows });
        }

        if (action === 'print_studios_list') {
            const town = String(req.query.town || '').trim().toLowerCase();
            const r = await pool.query(
                `SELECT * FROM public.photo_print_studios WHERE is_active = TRUE ORDER BY is_verified DESC, studio_name ASC LIMIT 100`
            );
            const studios = town
                ? r.rows.filter((s: any) => String(s.town || '').toLowerCase().includes(town) || String(s.studio_name || '').toLowerCase().includes(town))
                : r.rows;
            const ids = studios.map((s: any) => s.id);
            const ratesMap = new Map<string, any[]>();
            if (ids.length > 0) {
                const rr = await pool.query(
                    `SELECT * FROM public.photo_print_studio_rates WHERE studio_id = ANY($1::uuid[]) AND is_active = TRUE ORDER BY sort_order ASC, wholesale_price ASC`,
                    [ids]
                );
                for (const row of rr.rows) {
                    const arr = ratesMap.get(row.studio_id) || [];
                    arr.push(row);
                    ratesMap.set(row.studio_id, arr);
                }
            }
            return res.status(200).json({
                studios: studios.map((s: any) => ({ ...s, rates: ratesMap.get(s.id) || [] })),
            });
        }

        if (action === 'print_studio_rate_save' && req.method === 'POST') {
            const { id, studioId, name, category, sizeLabel, finish, wholesalePrice, turnaroundHours, isActive, sortOrder } = req.body || {};
            if (!studioId || !name || !sizeLabel) return res.status(400).json({ error: 'studioId, name, and sizeLabel are required.' });
            const cleanPrice = round2(Math.max(0, Number(wholesalePrice || 0)));
            if (id) {
                const r = await pool.query(`
                    UPDATE public.photo_print_studio_rates
                       SET name = $2, category = $3, size_label = $4, finish = $5,
                           wholesale_price = $6, turnaround_hours = $7, is_active = $8,
                           sort_order = $9, updated_at = NOW()
                     WHERE id = $1 AND studio_id = $10
                     RETURNING *
                `, [id, String(name).trim().slice(0, 120), String(category || 'print'), String(sizeLabel).trim().slice(0, 60), String(finish || 'glossy'), cleanPrice, Math.max(1, Number(turnaroundHours || 24)), isActive !== false, Number(sortOrder || 0), studioId]);
                return res.status(200).json({ rate: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.photo_print_studio_rates (studio_id, name, category, size_label, finish, wholesale_price, turnaround_hours, is_active, sort_order)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                RETURNING *
            `, [studioId, String(name).trim().slice(0, 120), String(category || 'print'), String(sizeLabel).trim().slice(0, 60), String(finish || 'glossy'), cleanPrice, Math.max(1, Number(turnaroundHours || 24)), isActive !== false, Number(sortOrder || 0)]);
            return res.status(200).json({ rate: r.rows[0] });
        }

        if (action === 'print_studio_rate_delete' && req.method === 'POST') {
            const { id, studioId } = req.body || {};
            if (!id || !studioId) return res.status(400).json({ error: 'id and studioId are required.' });
            await pool.query(`DELETE FROM public.photo_print_studio_rates WHERE id = $1 AND studio_id = $2`, [id, studioId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'lab_job_create' && req.method === 'POST') {
            const {
                studioId,
                photographerId,
                sourceOrderId,
                urgency = 'standard',
                fulfillmentMethod = 'pickup',
                deliveryAddress = '',
                paymentMethod = 'pay_on_pickup',
                notes = '',
                items = [],
            } = req.body || {};
            if (!studioId || !photographerId || !Array.isArray(items) || items.length === 0) {
                return res.status(400).json({ error: 'studioId, photographerId, and at least one print item are required.' });
            }

            const [studioRes, phRes, settingsRow] = await Promise.all([
                pool.query(`SELECT * FROM public.photo_print_studios WHERE id = $1 LIMIT 1`, [studioId]),
                pool.query(`SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`, [photographerId]),
                getSettingsRow(pool),
            ]);
            const studio = studioRes.rows[0];
            const photographer = phRes.rows[0];
            if (!studio || !studio.is_active) return res.status(404).json({ error: 'Print Studio not found or inactive.' });
            if (!photographer) return res.status(404).json({ error: 'Photographer profile not found.' });

            const ratesRes = await pool.query(`SELECT * FROM public.photo_print_studio_rates WHERE studio_id = $1`, [studio.id]);
            const rateMap = new Map<string, any>(ratesRes.rows.map((r: any) => [String(r.id), r]));

            const resolvedItems: Array<{
                photoId: string | null;
                originalPath: string | null;
                thumbUrl: string | null;
                fileName: string;
                rateId: string | null;
                productName: string;
                sizeLabel: string;
                finish: string;
                frameColor: string | null;
                quantity: number;
                unitPrice: number;
                lineTotal: number;
                notes: string | null;
            }> = [];

            for (let idx = 0; idx < items.length; idx++) {
                const it = items[idx];
                const qty = Math.min(500, Math.max(1, Math.floor(Number(it.quantity) || 1)));
                const rate = it.rateId ? rateMap.get(String(it.rateId)) : null;
                const unitPrice = round2(rate ? Number(rate.wholesale_price || 0) : Math.max(0, Number(it.unitPrice || 0)));
                const productName = rate ? String(rate.name) : String(it.productName || 'Lab Print').slice(0, 120);
                const sizeLabel = rate ? String(rate.size_label) : String(it.sizeLabel || '5×7"').slice(0, 60);
                const finish = String(it.finish || rate?.finish || 'glossy').slice(0, 40);

                let originalPath: string | null = null;
                let thumbUrl: string | null = it.thumbUrl || null;
                let fileName = String(it.fileName || `photo_${idx + 1}.jpg`).slice(0, 180);

                if (it.photoId) {
                    const pRow = (await pool.query(`SELECT original_path, thumb_url, preview_url, caption FROM public.photo_items WHERE id = $1 LIMIT 1`, [it.photoId])).rows[0];
                    if (pRow) {
                        originalPath = pRow.original_path;
                        thumbUrl = thumbUrl || pRow.thumb_url || pRow.preview_url;
                        if (pRow.caption) fileName = String(pRow.caption).slice(0, 180);
                    }
                } else if (it.originalBase64) {
                    const ext = String(it.originalExt || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
                    originalPath = `lab-uploads/${studio.id}/${photographer.id}/${Date.now()}_${idx}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
                    const contentType = String(it.originalContentType || 'image/jpeg');
                    const sizeBytes = Buffer.byteLength(String(it.originalBase64), 'base64');
                    await saveOriginalFile(pool, originalPath, contentType, String(it.originalBase64), sizeBytes);
                }

                resolvedItems.push({
                    photoId: it.photoId || null,
                    originalPath,
                    thumbUrl,
                    fileName,
                    rateId: rate ? String(rate.id) : null,
                    productName,
                    sizeLabel,
                    finish,
                    frameColor: it.frameColor ? String(it.frameColor).slice(0, 40) : null,
                    quantity: qty,
                    unitPrice,
                    lineTotal: round2(unitPrice * qty),
                    notes: it.notes ? String(it.notes).slice(0, 240) : null,
                });
            }

            const subtotal = round2(resolvedItems.reduce((s, i) => s + i.lineTotal, 0));
            const expressFee = urgency === 'express' ? round2(Number(studio.express_fee || 0)) : 0;
            const deliveryFee = fulfillmentMethod === 'delivery' ? round2(Number(studio.delivery_fee || 0)) : 0;
            const grossAmount = round2(subtotal + expressFee + deliveryFee);

            const labCommissionPct = Math.min(100, Math.max(0, Number(settingsRow.lab_commission_pct ?? 3)));
            const platformCommission = round2(grossAmount * (labCommissionPct / 100));
            const studioEarning = round2(grossAmount - platformCommission);

            const cleanPayMethod = paymentMethod === 'wallet' ? 'wallet' : paymentMethod === 'mpesa' ? 'mpesa' : 'pay_on_pickup';
            let paymentStatus: 'pending' | 'paid' = 'pending';

            if (cleanPayMethod === 'wallet') {
                const avail = Number(photographer.available_balance || 0);
                if (avail < grossAmount) {
                    return res.status(400).json({
                        error: `Insufficient photographer wallet balance (Available: KES ${avail.toLocaleString()}, Required: KES ${grossAmount.toLocaleString()}). Choose "Pay on Pickup" or top up via sales.`,
                    });
                }
                await pool.query(
                    `UPDATE public.photo_photographers SET available_balance = available_balance - $2, updated_at = NOW() WHERE id = $1`,
                    [photographer.id, grossAmount]
                );
                await pool.query(
                    `UPDATE public.photo_print_studios SET available_balance = available_balance + $2, total_earned = total_earned + $2, updated_at = NOW() WHERE id = $1`,
                    [studio.id, studioEarning]
                );
                paymentStatus = 'paid';
            }

            const jobRef = `LAB-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            const jobRes = await pool.query(`
                INSERT INTO public.photo_lab_jobs (
                    job_ref, studio_id, photographer_id, source_order_id,
                    photographer_name, photographer_phone, urgency, fulfillment_method, delivery_address, notes,
                    subtotal, express_fee, delivery_fee, gross_amount,
                    lab_commission_pct, platform_commission, studio_earning,
                    payment_method, payment_status, status
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'submitted')
                RETURNING *
            `, [
                jobRef, studio.id, photographer.id, sourceOrderId || null,
                photographer.business_name || photographer.display_name, photographer.phone_number,
                urgency === 'express' ? 'express' : 'standard',
                fulfillmentMethod === 'delivery' ? 'delivery' : 'pickup',
                deliveryAddress ? String(deliveryAddress).trim().slice(0, 300) : null,
                notes ? String(notes).trim().slice(0, 400) : null,
                subtotal, expressFee, deliveryFee, grossAmount,
                labCommissionPct, platformCommission, studioEarning,
                cleanPayMethod, paymentStatus,
            ]);
            const job = jobRes.rows[0];

            for (const ri of resolvedItems) {
                await pool.query(`
                    INSERT INTO public.photo_lab_job_items (
                        job_id, photo_id, original_path, thumb_url, file_name, rate_id,
                        product_name, size_label, finish, frame_color, quantity, unit_price, line_total, notes
                    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                `, [
                    job.id, ri.photoId, ri.originalPath, ri.thumbUrl, ri.fileName, ri.rateId,
                    ri.productName, ri.sizeLabel, ri.finish, ri.frameColor, ri.quantity, ri.unitPrice, ri.lineTotal, ri.notes,
                ]);
            }

            // If forwarded from a client print order, move client order to 'printing'
            if (sourceOrderId) {
                await pool.query(
                    `UPDATE public.photo_orders SET fulfillment_status = 'printing', fulfillment_notes = $2, updated_at = NOW() WHERE id = $1`,
                    [sourceOrderId, `Sent to ${studio.studio_name} (${jobRef})`]
                ).catch(() => {});
            }

            return res.status(200).json({ job: { ...job, items: resolvedItems } });
        }

        if (action === 'lab_jobs_list') {
            const studioId = String(req.query.studioId || '');
            const photographerId = String(req.query.photographerId || '');
            if (!studioId && !photographerId) return res.status(400).json({ error: 'studioId or photographerId is required.' });

            const q = studioId
                ? `SELECT j.*, s.studio_name, s.town AS studio_town, s.phone_number AS studio_phone
                   FROM public.photo_lab_jobs j
                   LEFT JOIN public.photo_print_studios s ON s.id = j.studio_id
                   WHERE j.studio_id = $1 ORDER BY CASE WHEN j.urgency = 'express' AND j.status NOT IN ('collected') THEN 0 ELSE 1 END, j.created_at DESC LIMIT 200`
                : `SELECT j.*, s.studio_name, s.town AS studio_town, s.phone_number AS studio_phone
                   FROM public.photo_lab_jobs j
                   LEFT JOIN public.photo_print_studios s ON s.id = j.studio_id
                   WHERE j.photographer_id = $1 ORDER BY j.created_at DESC LIMIT 200`;
            const jobsRes = await pool.query(q, [studioId || photographerId]);
            const jobIds = jobsRes.rows.map((j: any) => j.id);
            const itemsMap = new Map<string, any[]>();
            if (jobIds.length > 0) {
                const itRes = await pool.query(
                    `SELECT * FROM public.photo_lab_job_items WHERE job_id = ANY($1::uuid[]) ORDER BY created_at ASC`,
                    [jobIds]
                );
                for (const row of itRes.rows) {
                    const arr = itemsMap.get(row.job_id) || [];
                    arr.push(row);
                    itemsMap.set(row.job_id, arr);
                }
            }
            return res.status(200).json({
                jobs: jobsRes.rows.map((j: any) => ({ ...j, items: itemsMap.get(j.id) || [] })),
            });
        }

        if (action === 'lab_job_status' && req.method === 'POST') {
            const { jobId, studioId, status } = req.body || {};
            const allowed = new Set(['submitted', 'printing', 'framing', 'ready', 'dispatched', 'collected']);
            if (!jobId || !studioId || !allowed.has(String(status))) {
                return res.status(400).json({ error: 'Valid jobId, studioId, and status are required.' });
            }
            const r = await pool.query(
                `UPDATE public.photo_lab_jobs SET status = $3, updated_at = NOW() WHERE id = $1 AND studio_id = $2 RETURNING *`,
                [jobId, studioId, String(status)]
            );
            const job = r.rows[0];
            // Sync back to originating client print order if linked
            if (job?.source_order_id) {
                const mappedClientStatus = status === 'ready' ? 'ready'
                    : status === 'dispatched' ? 'dispatched'
                    : status === 'collected' ? 'ready'
                    : 'printing';
                await pool.query(
                    `UPDATE public.photo_orders SET fulfillment_status = $2, updated_at = NOW() WHERE id = $1`,
                    [job.source_order_id, mappedClientStatus]
                ).catch(() => {});
            }
            return res.status(200).json({ job });
        }

        if (action === 'lab_job_mark_paid' && req.method === 'POST') {
            const { jobId, studioId } = req.body || {};
            if (!jobId || !studioId) return res.status(400).json({ error: 'jobId and studioId are required.' });
            const r = await pool.query(
                `UPDATE public.photo_lab_jobs SET payment_status = 'paid', updated_at = NOW() WHERE id = $1 AND studio_id = $2 AND payment_status <> 'paid' RETURNING *`,
                [jobId, studioId]
            );
            if (r.rows[0]) {
                const earning = Number(r.rows[0].studio_earning || 0);
                await pool.query(
                    `UPDATE public.photo_print_studios SET available_balance = available_balance + $2, total_earned = total_earned + $2, updated_at = NOW() WHERE id = $1`,
                    [studioId, earning]
                );
            }
            return res.status(200).json({ ok: true });
        }

        if (action === 'lab_item_download' && req.method === 'GET') {
            const itemId = String(req.query.itemId || '');
            const studioId = String(req.query.studioId || '');
            if (!itemId || !studioId) return res.status(400).json({ error: 'itemId and studioId are required.' });
            const r = await pool.query(`
                SELECT li.*, j.studio_id, pi.original_path AS photo_original_path
                FROM public.photo_lab_job_items li
                JOIN public.photo_lab_jobs j ON j.id = li.job_id
                LEFT JOIN public.photo_items pi ON pi.id = li.photo_id
                WHERE li.id = $1 AND j.studio_id = $2
                LIMIT 1
            `, [itemId, studioId]);
            const row = r.rows[0];
            if (!row) return res.status(404).json({ error: 'Lab print item not found.' });
            const origPath = row.original_path || row.photo_original_path;
            if (!origPath) return res.status(404).json({ error: 'Original high-res file not attached.' });
            const file = await readOriginalFile(pool, origPath);
            if (!file) return res.status(404).json({ error: 'Original file missing from storage.' });
            const cleanSize = String(row.size_label || 'print').replace(/[^a-z0-9]+/gi, '_');
            const cleanFinish = String(row.finish || 'glossy').replace(/[^a-z0-9]+/gi, '_');
            const base = String(row.file_name || 'photo').replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32);
            const downloadName = `${cleanSize}_${cleanFinish}_x${row.quantity || 1}_${base}.jpg`;
            res.setHeader('Content-Type', file.contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
            return res.status(200).send(file.buffer);
        }

        if (action === 'print_studio_admin_list') {
            const r = await pool.query(`SELECT * FROM public.photo_print_studios ORDER BY created_at DESC LIMIT 200`);
            return res.status(200).json({ studios: r.rows });
        }

        if (action === 'print_studio_admin_toggle' && req.method === 'POST') {
            const { studioId, isVerified, isActive } = req.body || {};
            if (!studioId) return res.status(400).json({ error: 'studioId is required.' });
            await pool.query(
                `UPDATE public.photo_print_studios
                    SET is_verified = COALESCE($2, is_verified),
                        is_active = COALESCE($3, is_active),
                        updated_at = NOW()
                  WHERE id = $1`,
                [studioId, typeof isVerified === 'boolean' ? isVerified : null, typeof isActive === 'boolean' ? isActive : null]
            );
            return res.status(200).json({ ok: true });
        }

        if (action === 'print_studio_withdrawals_list') {
            const studioId = String(req.query.studioId || '');
            if (studioId) {
                const r = await pool.query(
                    `SELECT * FROM public.photo_print_studio_withdrawals WHERE studio_id = $1 ORDER BY requested_at DESC LIMIT 100`,
                    [studioId]
                );
                return res.status(200).json({ withdrawals: r.rows });
            }
            const r = await pool.query(`
                SELECT w.*, s.studio_name, s.town AS studio_town
                FROM public.photo_print_studio_withdrawals w
                LEFT JOIN public.photo_print_studios s ON s.id = w.studio_id
                WHERE w.status IN ('requested', 'approved', 'processing')
                ORDER BY w.requested_at ASC
            `);
            return res.status(200).json({ withdrawals: r.rows });
        }

        if (action === 'print_studio_withdraw_request' && req.method === 'POST') {
            const { studioId, amount } = req.body || {};
            const gross = round2(Number(amount || 0));
            if (!studioId || !isFinite(gross) || gross <= 0) return res.status(400).json({ error: 'Enter a valid withdrawal amount.' });

            const [settingsRow, stRes] = await Promise.all([
                getSettingsRow(pool),
                pool.query(`SELECT * FROM public.photo_print_studios WHERE id = $1 LIMIT 1`, [studioId]),
            ]);
            const studio = stRes.rows[0];
            if (!studio) return res.status(404).json({ error: 'Print Studio not found.' });
            const minW = Number(settingsRow.min_withdrawal ?? 200);
            if (gross < minW) return res.status(400).json({ error: `Minimum withdrawal is KES ${minW}.` });
            if (gross > Number(studio.available_balance || 0)) return res.status(400).json({ error: 'Insufficient available balance.' });

            const transferFee = await computePayoutFee(pool, gross);
            const net = round2(Math.max(0, gross - transferFee));
            if (net <= 0) return res.status(400).json({ error: 'Amount must exceed the NCBA transfer fee.' });

            const upd = await pool.query(
                `UPDATE public.photo_print_studios SET available_balance = available_balance - $2, updated_at = NOW() WHERE id = $1 AND available_balance >= $2 RETURNING id`,
                [studio.id, gross]
            );
            if (!upd.rows.length) return res.status(400).json({ error: 'Insufficient available balance.' });

            const wRes = await pool.query(`
                INSERT INTO public.photo_print_studio_withdrawals (studio_id, gross_amount, transfer_fee, net_amount, mpesa_phone_number, status)
                VALUES ($1,$2,$3,$4,$5,'requested')
                RETURNING *
            `, [studio.id, gross, transferFee, net, studio.mpesa_phone_number || studio.phone_number]);
            return res.status(200).json({ withdrawal: wRes.rows[0] });
        }

        if (action === 'print_studio_withdraw_complete' && req.method === 'POST') {
            const { withdrawalId, providerReference } = req.body || {};
            if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId is required.' });
            const r = await pool.query(`
                UPDATE public.photo_print_studio_withdrawals
                   SET status = 'completed', provider_reference = $2, processed_at = NOW()
                 WHERE id = $1 AND status IN ('requested', 'approved', 'processing')
                 RETURNING *
            `, [withdrawalId, providerReference || null]);
            if (r.rows[0]) {
                await pool.query(
                    `UPDATE public.photo_print_studios SET total_withdrawn = COALESCE(total_withdrawn, 0) + $2, updated_at = NOW() WHERE id = $1`,
                    [r.rows[0].studio_id, Number(r.rows[0].gross_amount || 0)]
                );
            }
            return res.status(200).json({ ok: true });
        }

        if (action === 'print_studio_withdraw_reject' && req.method === 'POST') {
            const { withdrawalId, reason } = req.body || {};
            if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId is required.' });
            const r = await pool.query(`
                UPDATE public.photo_print_studio_withdrawals
                   SET status = 'rejected', failure_reason = $2, processed_at = NOW()
                 WHERE id = $1 AND status IN ('requested', 'approved', 'processing')
                 RETURNING *
            `, [withdrawalId, reason || 'Rejected by admin']);
            if (r.rows[0]) {
                await pool.query(
                    `UPDATE public.photo_print_studios SET available_balance = available_balance + $2, updated_at = NOW() WHERE id = $1`,
                    [r.rows[0].studio_id, Number(r.rows[0].gross_amount || 0)]
                );
            }
            return res.status(200).json({ ok: true });
        }

        // =====================================================================
        // INDEPENDENT MC (MASTER OF CEREMONIES) MARKETPLACE ENDPOINTS
        // =====================================================================
        if (action === 'mc_me') {
            const { userId } = getCaller(req);
            if (!userId) return res.status(400).json({ error: 'userId is required.' });
            const r = await pool.query(`SELECT * FROM public.photo_mc_profiles WHERE user_id = $1 LIMIT 1`, [userId]);
            const mc = r.rows[0] || null;
            if (!mc) return res.status(200).json({ mc: null, packages: [] });
            const pkgRes = await pool.query(
                `SELECT * FROM public.photo_mc_packages WHERE mc_id = $1 ORDER BY sort_order ASC, price ASC`,
                [mc.id]
            );
            return res.status(200).json({ mc, packages: pkgRes.rows });
        }

        if (action === 'mc_register' && req.method === 'POST') {
            const { userId } = getCaller(req);
            const { stageName, fullName, phoneNumber, mpesaPhoneNumber, email, town, county, languages, categories, bio, reelUrl, avatarUrl } = req.body || {};
            if (!userId || !stageName || !phoneNumber) {
                return res.status(400).json({ error: 'userId, stageName, and phoneNumber are required.' });
            }
            const cleanPhone = normalizePhone(phoneNumber);
            const cleanMpesa = mpesaPhoneNumber ? normalizePhone(mpesaPhoneNumber) : cleanPhone;
            const safeStage = String(stageName).trim().slice(0, 160);
            const prefix = safeStage.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'MC';
            const refCode = `MC${prefix}${crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 14);
            const langArr = Array.isArray(languages) && languages.length > 0 ? languages.map((x: any) => String(x).trim()).filter(Boolean) : ['English', 'Swahili'];
            const catArr = Array.isArray(categories) && categories.length > 0 ? categories.map((x: any) => String(x).trim().toLowerCase()).filter(Boolean) : ['wedding', 'corporate'];

            const r = await pool.query(`
                INSERT INTO public.photo_mc_profiles (
                    user_id, stage_name, full_name, phone_number, mpesa_phone_number, email,
                    town, county, languages, categories, bio, reel_url, avatar_url, referral_code,
                    is_verified, is_active
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,FALSE,TRUE)
                ON CONFLICT (user_id) DO UPDATE SET
                    stage_name = EXCLUDED.stage_name,
                    full_name = EXCLUDED.full_name,
                    phone_number = EXCLUDED.phone_number,
                    mpesa_phone_number = EXCLUDED.mpesa_phone_number,
                    email = EXCLUDED.email,
                    town = EXCLUDED.town,
                    county = EXCLUDED.county,
                    languages = EXCLUDED.languages,
                    categories = EXCLUDED.categories,
                    bio = EXCLUDED.bio,
                    reel_url = EXCLUDED.reel_url,
                    avatar_url = EXCLUDED.avatar_url,
                    updated_at = NOW()
                RETURNING *
            `, [
                userId, safeStage, fullName ? String(fullName).trim().slice(0, 160) : null,
                cleanPhone, cleanMpesa, email || null,
                String(town || 'Nairobi').trim().slice(0, 120), county ? String(county).trim().slice(0, 120) : null,
                langArr, catArr, bio || null, reelUrl || null, avatarUrl || null, refCode
            ]);
            const mc = r.rows[0];

            // Auto-seed starter MC packages on first registration
            const cnt = await pool.query(`SELECT COUNT(*)::int AS cnt FROM public.photo_mc_packages WHERE mc_id = $1`, [mc.id]);
            if (Number(cnt.rows[0]?.cnt || 0) === 0) {
                const defaultPkgs = [
                    { title: 'Full-Day Wedding MC', event_type: 'wedding', duration_hours: 8, price: 35000, deposit_pct: 30, deliverables: 'Programme curation, crowd games, bridal entrance, reception & cake hosting', sort_order: 1 },
                    { title: 'Ruracio / Traditional Dowry MC', event_type: 'party', duration_hours: 6, price: 25000, deposit_pct: 30, deliverables: 'Cultural protocol hosting, bilingual transitions, guest engagement', sort_order: 2 },
                    { title: 'Corporate Conference / Gala MC', event_type: 'corporate', duration_hours: 6, price: 45000, deposit_pct: 40, deliverables: 'Keynote intros, panel moderation, sponsor shout-outs & awards', sort_order: 3 },
                    { title: 'Graduation / School Event Host', event_type: 'graduation', duration_hours: 5, price: 20000, deposit_pct: 30, deliverables: 'Stage announcements, photo QR promos, family tributes', sort_order: 4 },
                ];
                for (const dp of defaultPkgs) {
                    await pool.query(
                        `INSERT INTO public.photo_mc_packages (mc_id, title, event_type, duration_hours, price, deposit_pct, deliverables, is_active, sort_order)
                         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)`,
                        [mc.id, dp.title, dp.event_type, dp.duration_hours, dp.price, dp.deposit_pct, dp.deliverables, dp.sort_order]
                    );
                }
            }
            const pkgRes = await pool.query(`SELECT * FROM public.photo_mc_packages WHERE mc_id = $1 ORDER BY sort_order ASC, price ASC`, [mc.id]);
            return res.status(200).json({ mc, packages: pkgRes.rows });
        }

        if (action === 'mcs_list') {
            const town = String(req.query.town || '').trim().toLowerCase();
            const eventType = String(req.query.eventType || '').trim().toLowerCase();
            const r = await pool.query(
                `SELECT * FROM public.photo_mc_profiles WHERE is_active = TRUE ORDER BY is_verified DESC, rating_avg DESC, stage_name ASC LIMIT 100`
            );
            let mcs = r.rows;
            if (town) {
                mcs = mcs.filter((m: any) =>
                    String(m.town || '').toLowerCase().includes(town) ||
                    String(m.county || '').toLowerCase().includes(town) ||
                    String(m.stage_name || '').toLowerCase().includes(town)
                );
            }
            if (eventType) {
                mcs = mcs.filter((m: any) => Array.isArray(m.categories) && m.categories.map((c: any) => String(c).toLowerCase()).includes(eventType));
            }
            const ids = mcs.map((m: any) => m.id);
            const pkgMap = new Map<string, any[]>();
            if (ids.length > 0) {
                const pr = await pool.query(
                    `SELECT * FROM public.photo_mc_packages WHERE mc_id = ANY($1::uuid[]) AND is_active = TRUE ORDER BY sort_order ASC, price ASC`,
                    [ids]
                );
                for (const row of pr.rows) {
                    const arr = pkgMap.get(row.mc_id) || [];
                    arr.push(row);
                    pkgMap.set(row.mc_id, arr);
                }
            }
            return res.status(200).json({ mcs: mcs.map((m: any) => ({ ...m, packages: pkgMap.get(m.id) || [] })) });
        }

        if (action === 'mc_package_save' && req.method === 'POST') {
            const { id, mcId, title, eventType, durationHours, price, depositPct, deliverables, isActive, sortOrder } = req.body || {};
            if (!mcId || !title) return res.status(400).json({ error: 'mcId and title are required.' });
            const cleanPrice = round2(Math.max(0, Number(price || 0)));
            const cleanDep = Math.min(100, Math.max(0, Number(depositPct ?? 30)));
            if (id) {
                const r = await pool.query(`
                    UPDATE public.photo_mc_packages
                       SET title = $2, event_type = $3, duration_hours = $4, price = $5,
                           deposit_pct = $6, deliverables = $7, is_active = $8,
                           sort_order = $9, updated_at = NOW()
                     WHERE id = $1 AND mc_id = $10
                     RETURNING *
                `, [id, String(title).trim().slice(0, 160), String(eventType || 'wedding'), durationHours != null ? Number(durationHours) : null, cleanPrice, cleanDep, deliverables || null, isActive !== false, Number(sortOrder || 0), mcId]);
                return res.status(200).json({ pkg: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.photo_mc_packages (mc_id, title, event_type, duration_hours, price, deposit_pct, deliverables, is_active, sort_order)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                RETURNING *
            `, [mcId, String(title).trim().slice(0, 160), String(eventType || 'wedding'), durationHours != null ? Number(durationHours) : null, cleanPrice, cleanDep, deliverables || null, isActive !== false, Number(sortOrder || 0)]);
            return res.status(200).json({ pkg: r.rows[0] });
        }

        if (action === 'mc_package_delete' && req.method === 'POST') {
            const { id, mcId } = req.body || {};
            if (!id || !mcId) return res.status(400).json({ error: 'id and mcId are required.' });
            await pool.query(`DELETE FROM public.photo_mc_packages WHERE id = $1 AND mc_id = $2`, [id, mcId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'mc_earnings') {
            const mcId = String(req.query.mcId || '').trim();
            if (!mcId) return res.status(400).json({ error: 'mcId is required.' });
            const r = await pool.query(`
                SELECT o.id, o.order_ref, o.event_id, e.title AS event_title, o.buyer_name,
                       o.gross_amount, o.mc_commission_amount, o.referral_code, o.status, o.paid_at, o.created_at
                  FROM public.photo_orders o
                  LEFT JOIN public.photo_events e ON e.id = o.event_id
                 WHERE o.mc_id = $1 AND o.status = 'paid'
                 ORDER BY o.paid_at DESC NULLS LAST, o.created_at DESC
                 LIMIT 200
            `, [mcId]);
            return res.status(200).json({ earnings: r.rows });
        }

        if (action === 'mc_withdrawals_list') {
            const mcId = String(req.query.mcId || '').trim();
            if (!mcId) return res.status(400).json({ error: 'mcId is required.' });
            const r = await pool.query(
                `SELECT * FROM public.photo_mc_withdrawals WHERE mc_id = $1 ORDER BY requested_at DESC LIMIT 100`,
                [mcId]
            );
            return res.status(200).json({ withdrawals: r.rows });
        }

        if (action === 'mc_withdraw_request' && req.method === 'POST') {
            const { mcId, amount } = req.body || {};
            const gross = round2(Number(amount || 0));
            if (!mcId || !isFinite(gross) || gross <= 0) return res.status(400).json({ error: 'Enter a valid withdrawal amount.' });

            const [settingsRow, mcRes] = await Promise.all([
                getSettingsRow(pool),
                pool.query(`SELECT * FROM public.photo_mc_profiles WHERE id = $1 LIMIT 1`, [mcId]),
            ]);
            const mc = mcRes.rows[0];
            if (!mc) return res.status(404).json({ error: 'MC profile not found.' });
            const minW = Number(settingsRow.min_withdrawal ?? 200);
            if (gross < minW) return res.status(400).json({ error: `Minimum withdrawal is KES ${minW}.` });
            if (gross > Number(mc.available_balance || 0)) return res.status(400).json({ error: 'Insufficient available balance.' });

            const transferFee = await computePayoutFee(pool, gross);
            const net = round2(Math.max(0, gross - transferFee));
            if (net <= 0) return res.status(400).json({ error: 'Amount must exceed the transfer fee.' });

            const upd = await pool.query(
                `UPDATE public.photo_mc_profiles SET available_balance = available_balance - $2, updated_at = NOW() WHERE id = $1 AND available_balance >= $2 RETURNING id`,
                [mc.id, gross]
            );
            if (!upd.rows.length) return res.status(400).json({ error: 'Insufficient available balance.' });

            const wRes = await pool.query(`
                INSERT INTO public.photo_mc_withdrawals (mc_id, gross_amount, transfer_fee, net_amount, mpesa_phone_number, status)
                VALUES ($1,$2,$3,$4,$5,'requested')
                RETURNING *
            `, [mc.id, gross, transferFee, net, mc.mpesa_phone_number || mc.phone_number]);
            return res.status(200).json({ withdrawal: wRes.rows[0] });
        }

        if (action === 'mc_withdraw_complete' && req.method === 'POST') {
            const { withdrawalId, providerReference } = req.body || {};
            if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId is required.' });
            const r = await pool.query(`
                UPDATE public.photo_mc_withdrawals
                   SET status = 'completed', provider_reference = $2, processed_at = NOW()
                 WHERE id = $1 AND status IN ('requested', 'approved', 'processing')
                 RETURNING *
            `, [withdrawalId, providerReference || null]);
            if (r.rows[0]) {
                await pool.query(
                    `UPDATE public.photo_mc_profiles SET total_withdrawn = COALESCE(total_withdrawn, 0) + $2, updated_at = NOW() WHERE id = $1`,
                    [r.rows[0].mc_id, Number(r.rows[0].gross_amount || 0)]
                );
            }
            return res.status(200).json({ ok: true });
        }

        if (action === 'mc_withdraw_reject' && req.method === 'POST') {
            const { withdrawalId, reason } = req.body || {};
            if (!withdrawalId) return res.status(400).json({ error: 'withdrawalId is required.' });
            const r = await pool.query(`
                UPDATE public.photo_mc_withdrawals
                   SET status = 'rejected', failure_reason = $2, processed_at = NOW()
                 WHERE id = $1 AND status IN ('requested', 'approved', 'processing')
                 RETURNING *
            `, [withdrawalId, reason || 'Rejected by admin']);
            if (r.rows[0]) {
                await pool.query(
                    `UPDATE public.photo_mc_profiles SET available_balance = available_balance + $2, updated_at = NOW() WHERE id = $1`,
                    [r.rows[0].mc_id, Number(r.rows[0].gross_amount || 0)]
                );
            }
            return res.status(200).json({ ok: true });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-marketplace] error:', err);
        return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
    }
}
