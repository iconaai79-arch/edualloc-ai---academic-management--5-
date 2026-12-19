-- Migration 572: Per-Photographer 3GB Storage Quotas, 5-7 Day Auto-Delete Grace Period, and Sales-Tiered Auto-Allocation

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'photo_marketplace_settings_retention_days_check') THEN
        ALTER TABLE public.photo_marketplace_settings DROP CONSTRAINT photo_marketplace_settings_retention_days_check;
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping retention_days constraint drop: %', SQLERRM;
END $$;

ALTER TABLE public.photo_marketplace_settings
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
    ADD CONSTRAINT photo_marketplace_settings_retention_days_check CHECK (retention_days >= 1) NOT VALID;

ALTER TABLE public.photo_photographers
    ADD COLUMN IF NOT EXISTS storage_quota_override_gb NUMERIC(8, 2);

NOTIFY pgrst, 'reload schema';
