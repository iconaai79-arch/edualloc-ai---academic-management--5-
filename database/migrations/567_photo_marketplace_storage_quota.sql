-- Migration 567: Photo Marketplace Storage Quota (default 50 GB), Smart HD Compression & 90-Day Retention
ALTER TABLE public.photo_marketplace_settings
    ADD COLUMN IF NOT EXISTS storage_quota_gb NUMERIC(8, 2) NOT NULL DEFAULT 50.00 CHECK (storage_quota_gb > 0),
    ADD COLUMN IF NOT EXISTS retention_days INTEGER NOT NULL DEFAULT 90 CHECK (retention_days >= 7),
    ADD COLUMN IF NOT EXISTS smart_hd_compression BOOLEAN NOT NULL DEFAULT TRUE;

-- Fast aggregate RPC so the Super Admin quota bar never downloads every photo row
CREATE OR REPLACE FUNCTION public.photo_get_storage_usage()
RETURNS TABLE (
    total_bytes BIGINT,
    photo_count BIGINT,
    expired_bytes BIGINT,
    expired_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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
    LEFT JOIN public.photo_events e ON e.id = i.event_id;
$$;

GRANT EXECUTE ON FUNCTION public.photo_get_storage_usage() TO authenticated, anon;

NOTIFY pgrst, 'reload schema';
