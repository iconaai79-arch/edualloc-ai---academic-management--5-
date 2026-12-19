-- 573_photo_cloud_vault.sql
-- Standalone resellable Cloud Vault storage for photographers (separate from temporary Event Sales Storage).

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

CREATE INDEX IF NOT EXISTS idx_photo_vault_subs_photographer
    ON public.photo_vault_subscriptions (photographer_id, status, expires_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_photo_vault_folders_photographer
    ON public.photo_vault_folders (photographer_id, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_photo_vault_files_folder
    ON public.photo_vault_files (folder_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_photo_vault_files_photographer
    ON public.photo_vault_files (photographer_id);

CREATE TABLE IF NOT EXISTS public.photo_vault_blobs (
    storage_key TEXT PRIMARY KEY,
    content_type TEXT DEFAULT 'application/octet-stream',
    data_base64 TEXT NOT NULL,
    size_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default resellable Cloud Vault plans (Google One competitive pricing in KES, idempotent)
INSERT INTO public.photo_vault_plans
    (code, name, description, quota_gb, monthly_price_kes, annual_price_kes, storage_class, wholesale_cost_per_gb_kes, max_file_size_mb, allow_raw_files, allow_client_galleries, is_popular, is_active, sort_order)
VALUES
    ('starter_100gb', 'Starter Vault (100 GB)', '100 GB studio storage at Google One pricing — paid via M-Pesa/Wallet with client galleries & 1-click Event Archive.', 100, 300, 3000, 'b2_archive', 0.78, 200, TRUE, TRUE, FALSE, TRUE, 1),
    ('pro_250gb', 'Studio Pro (250 GB)', '250 GB high-speed Cloudflare R2 vault with branded client galleries, PIN lock & RAW backup.', 250, 750, 7500, 'r2_standard', 1.95, 350, TRUE, TRUE, TRUE, TRUE, 2),
    ('agency_1tb', 'Agency / Wedding Pro (1 TB)', '1 TB studio drive for wedding photographers & agencies delivering full-resolution albums.', 1000, 2200, 22000, 'r2_standard', 1.95, 500, TRUE, TRUE, FALSE, TRUE, 3),
    ('archive_2tb', 'RAW Archive Vault (2 TB)', '2 TB cold-tier archive built on Backblaze B2 for long-term RAW (CR2/NEF/ARW) & 4K video backups.', 2000, 3500, 35000, 'b2_archive', 0.78, 1024, TRUE, TRUE, FALSE, TRUE, 4)
ON CONFLICT (code) DO NOTHING;

-- Upgrade untouched legacy starter_50gb seed to 100 GB @ KES 300/mo if present
UPDATE public.photo_vault_plans
SET name = 'Starter Vault (100 GB)',
    description = '100 GB studio storage at Google One pricing — paid via M-Pesa/Wallet with client galleries & 1-click Event Archive.',
    quota_gb = 100,
    monthly_price_kes = 300,
    annual_price_kes = 3000,
    storage_class = 'b2_archive',
    wholesale_cost_per_gb_kes = 0.78,
    updated_at = NOW()
WHERE code = 'starter_50gb' AND quota_gb = 50 AND monthly_price_kes = 350;
