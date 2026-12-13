-- Migration 566: Open Event Photo Marketplace
-- Independent photographers sell soft copies of event photos (watermarked previews, paid M-Pesa checkout,
-- secure delivery of the clean original). Platform commission is controlled by Super Admin.
--
-- Money rules:
--   * platform_commission = gross_amount * commission_pct   (rate snapshot stored on every order)
--   * photographer_earning = gross_amount - platform_commission
--   * payouts reuse the existing convenience fee tariff (convenience_fee_configs, TEACHER_WITHDRAWAL rule)
--     unless a PHOTOGRAPHER_PAYOUT rule is created; fee is borne by the photographer.

-- ============================================================================
-- 0. Allow a PHOTOGRAPHER_PAYOUT fee category (falls back to TEACHER_WITHDRAWAL rule when absent)
-- ============================================================================
DO $$
BEGIN
    IF to_regclass('public.convenience_fee_configs') IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'convenience_fee_configs_applies_to_check') THEN
            ALTER TABLE public.convenience_fee_configs DROP CONSTRAINT convenience_fee_configs_applies_to_check;
        END IF;
        ALTER TABLE public.convenience_fee_configs
            ADD CONSTRAINT convenience_fee_configs_applies_to_check
            CHECK (applies_to IN ('TEACHER_WITHDRAWAL', 'REMEDIAL_PAYOUT', 'FLOAT_TOPUP', 'ALL_PAYOUTS', 'PHOTOGRAPHER_PAYOUT'))
            NOT VALID;
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping convenience_fee_configs constraint update: %', SQLERRM;
END $$;

-- ============================================================================
-- 1. PLATFORM SETTINGS (singleton, Super Admin controlled)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_marketplace_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 15.00 CHECK (commission_pct >= 0 AND commission_pct <= 100),
    min_withdrawal NUMERIC(10, 2) NOT NULL DEFAULT 200.00 CHECK (min_withdrawal >= 0),
    payout_hold_hours INTEGER NOT NULL DEFAULT 24 CHECK (payout_hold_hours >= 0),
    download_expiry_hours INTEGER NOT NULL DEFAULT 72 CHECK (download_expiry_hours > 0),
    max_downloads_per_photo INTEGER NOT NULL DEFAULT 5 CHECK (max_downloads_per_photo > 0),
    watermark_text VARCHAR(80) NOT NULL DEFAULT 'EduAI Photos',
    require_id_verification BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.photo_marketplace_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 2. PHOTOGRAPHERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_photographers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    business_name VARCHAR(160),
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(160),
    mpesa_phone_number VARCHAR(20),
    id_number VARCHAR(40),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
    commission_override_pct NUMERIC(5, 2) CHECK (commission_override_pct IS NULL OR (commission_override_pct >= 0 AND commission_override_pct <= 100)),
    available_balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (available_balance >= 0),
    pending_balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (pending_balance >= 0),
    total_earned NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_earned >= 0),
    total_withdrawn NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_withdrawn >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_photo_photographers_user UNIQUE (user_id)
);

-- ============================================================================
-- 3. EVENTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    event_type VARCHAR(40) NOT NULL DEFAULT 'other',
    description TEXT,
    event_date DATE,
    venue VARCHAR(200),
    slug VARCHAR(80) NOT NULL,
    visibility VARCHAR(20) NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'code', 'private')),
    access_code VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'closed', 'taken_down')),
    price_per_photo NUMERIC(10, 2) NOT NULL DEFAULT 50.00 CHECK (price_per_photo >= 0),
    bundle_size INTEGER CHECK (bundle_size IS NULL OR bundle_size > 1),
    bundle_price NUMERIC(10, 2) CHECK (bundle_price IS NULL OR bundle_price >= 0),
    full_album_price NUMERIC(10, 2) CHECK (full_album_price IS NULL OR full_album_price >= 0),
    commission_override_pct NUMERIC(5, 2) CHECK (commission_override_pct IS NULL OR (commission_override_pct >= 0 AND commission_override_pct <= 100)),
    cover_photo_url TEXT,
    institution_id TEXT,
    originals_delete_after TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_photo_events_slug UNIQUE (slug)
);
CREATE INDEX IF NOT EXISTS idx_photo_events_photographer ON public.photo_events (photographer_id);
CREATE INDEX IF NOT EXISTS idx_photo_events_status ON public.photo_events (status, visibility);

-- ============================================================================
-- 4. PHOTOS (preview is public + watermarked; original path is private storage)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.photo_events(id) ON DELETE CASCADE,
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
    album VARCHAR(120),
    caption VARCHAR(200),
    preview_url TEXT NOT NULL,
    thumb_url TEXT,
    original_path TEXT NOT NULL,
    width INTEGER,
    height INTEGER,
    file_size_bytes BIGINT,
    taken_at TIMESTAMPTZ,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_items_event ON public.photo_items (event_id, is_hidden);

-- ============================================================================
-- 5. ORDERS (written ONLY by the server using the service role; buyers are anonymous)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_ref VARCHAR(24) NOT NULL UNIQUE,
    event_id UUID NOT NULL REFERENCES public.photo_events(id) ON DELETE RESTRICT,
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE RESTRICT,
    buyer_phone VARCHAR(20) NOT NULL,
    buyer_name VARCHAR(120),
    pricing_mode VARCHAR(20) NOT NULL DEFAULT 'per_photo' CHECK (pricing_mode IN ('per_photo', 'bundle', 'full_album')),
    photo_count INTEGER NOT NULL CHECK (photo_count > 0),
    gross_amount NUMERIC(12, 2) NOT NULL CHECK (gross_amount >= 0),
    commission_pct_applied NUMERIC(5, 2) NOT NULL,
    platform_commission NUMERIC(12, 2) NOT NULL CHECK (platform_commission >= 0),
    photographer_earning NUMERIC(12, 2) NOT NULL CHECK (photographer_earning >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
    checkout_request_id TEXT,
    mpesa_receipt VARCHAR(40),
    paid_at TIMESTAMPTZ,
    earning_released_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_orders_event ON public.photo_orders (event_id, status);
CREATE INDEX IF NOT EXISTS idx_photo_orders_photographer ON public.photo_orders (photographer_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_photo_orders_receipt ON public.photo_orders (mpesa_receipt) WHERE mpesa_receipt IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.photo_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.photo_orders(id) ON DELETE CASCADE,
    photo_id UUID NOT NULL REFERENCES public.photo_items(id) ON DELETE RESTRICT,
    download_token VARCHAR(64) NOT NULL UNIQUE,
    download_count INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_photo_order_items UNIQUE (order_id, photo_id)
);

-- ============================================================================
-- 6. WITHDRAWALS (NCBA payout, fee shown to photographer before confirming)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_withdrawals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE RESTRICT,
    gross_amount NUMERIC(12, 2) NOT NULL CHECK (gross_amount > 0),
    transfer_fee NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (transfer_fee >= 0),
    net_amount NUMERIC(12, 2) NOT NULL CHECK (net_amount >= 0),
    mpesa_phone_number VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'processing', 'completed', 'failed', 'rejected')),
    provider_reference TEXT,
    failure_reason TEXT,
    processed_by TEXT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_photo_withdrawals_photographer ON public.photo_withdrawals (photographer_id, status);

-- ============================================================================
-- 7. REPORTS / TAKEDOWN REQUESTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.photo_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID REFERENCES public.photo_events(id) ON DELETE CASCADE,
    photo_id UUID REFERENCES public.photo_items(id) ON DELETE CASCADE,
    reporter_phone VARCHAR(20),
    reason VARCHAR(40) NOT NULL DEFAULT 'privacy',
    details TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'actioned', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. RLS
--    Photographers manage their own rows. Anonymous visitors may only read PUBLISHED, public events and
--    their non-hidden watermarked previews. Orders/withdrawals/download tokens are service-role only
--    (or visible to the owning photographer / super admin for reporting).
-- ============================================================================
ALTER TABLE public.photo_marketplace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_photographers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_reports ENABLE ROW LEVEL SECURITY;

-- settings: anyone may read (needed to show prices/watermark); only super admin writes
DROP POLICY IF EXISTS "photo_settings_read" ON public.photo_marketplace_settings;
CREATE POLICY "photo_settings_read" ON public.photo_marketplace_settings FOR SELECT TO authenticated, anon USING (true);
DROP POLICY IF EXISTS "photo_settings_write" ON public.photo_marketplace_settings;
CREATE POLICY "photo_settings_write" ON public.photo_marketplace_settings FOR ALL TO authenticated
    USING (public.get_curr_user_role()::text = 'super_admin')
    WITH CHECK (public.get_curr_user_role()::text = 'super_admin');

-- photographers: owner or super admin
DROP POLICY IF EXISTS "photo_photographers_owner" ON public.photo_photographers;
CREATE POLICY "photo_photographers_owner" ON public.photo_photographers FOR ALL TO authenticated
    USING (user_id = auth.uid()::text OR public.get_curr_user_role()::text = 'super_admin')
    WITH CHECK (user_id = auth.uid()::text OR public.get_curr_user_role()::text = 'super_admin');

-- events: owner/super admin manage; public may read published public/code events (code is checked server side)
DROP POLICY IF EXISTS "photo_events_owner" ON public.photo_events;
CREATE POLICY "photo_events_owner" ON public.photo_events FOR ALL TO authenticated
    USING (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_events.photographer_id AND p.user_id = auth.uid()::text)
    )
    WITH CHECK (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_events.photographer_id AND p.user_id = auth.uid()::text)
    );
DROP POLICY IF EXISTS "photo_events_public_read" ON public.photo_events;
CREATE POLICY "photo_events_public_read" ON public.photo_events FOR SELECT TO anon, authenticated
    USING (status = 'published' AND visibility = 'public');

-- photos: owner/super admin manage; public may read previews of published public events
DROP POLICY IF EXISTS "photo_items_owner" ON public.photo_items;
CREATE POLICY "photo_items_owner" ON public.photo_items FOR ALL TO authenticated
    USING (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_items.photographer_id AND p.user_id = auth.uid()::text)
    )
    WITH CHECK (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_items.photographer_id AND p.user_id = auth.uid()::text)
    );
DROP POLICY IF EXISTS "photo_items_public_read" ON public.photo_items;
CREATE POLICY "photo_items_public_read" ON public.photo_items FOR SELECT TO anon, authenticated
    USING (
        is_hidden = FALSE
        AND EXISTS (SELECT 1 FROM public.photo_events e WHERE e.id = photo_items.event_id AND e.status = 'published' AND e.visibility = 'public')
    );

-- orders / order items / withdrawals: read-only for the owning photographer and super admin; writes via service role only
DROP POLICY IF EXISTS "photo_orders_read" ON public.photo_orders;
CREATE POLICY "photo_orders_read" ON public.photo_orders FOR SELECT TO authenticated
    USING (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_orders.photographer_id AND p.user_id = auth.uid()::text)
    );
DROP POLICY IF EXISTS "photo_withdrawals_read" ON public.photo_withdrawals;
CREATE POLICY "photo_withdrawals_read" ON public.photo_withdrawals FOR SELECT TO authenticated
    USING (
        public.get_curr_user_role()::text = 'super_admin'
        OR EXISTS (SELECT 1 FROM public.photo_photographers p WHERE p.id = photo_withdrawals.photographer_id AND p.user_id = auth.uid()::text)
    );
-- Withdrawals are created ONLY through photo_request_withdrawal() below (balance lock + server-side fee).
DROP POLICY IF EXISTS "photo_withdrawals_request" ON public.photo_withdrawals;
DROP POLICY IF EXISTS "photo_withdrawals_admin_update" ON public.photo_withdrawals;

-- reports: anyone may file; super admin / owner may read & action
DROP POLICY IF EXISTS "photo_reports_insert" ON public.photo_reports;
CREATE POLICY "photo_reports_insert" ON public.photo_reports FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "photo_reports_admin" ON public.photo_reports;
CREATE POLICY "photo_reports_admin" ON public.photo_reports FOR ALL TO authenticated
    USING (public.get_curr_user_role()::text = 'super_admin')
    WITH CHECK (public.get_curr_user_role()::text = 'super_admin');

-- photo_order_items intentionally has NO client policies (download tokens never leave the server).

-- ============================================================================
-- 9. PRIVATE bucket for clean originals (only when Supabase Storage schema exists)
-- ============================================================================
DO $$
BEGIN
    IF to_regclass('storage.buckets') IS NOT NULL THEN
        EXECUTE 'INSERT INTO storage.buckets (id, name, public) VALUES (''photo-originals'', ''photo-originals'', FALSE) ON CONFLICT (id) DO NOTHING';
    END IF;
END $$;

-- ============================================================================
-- 10. WITHDRAWAL FUNCTIONS (atomic balance lock + server-side NCBA/convenience fee)
-- ============================================================================

-- Photographer requests a cash-out. Fee = existing convenience fee tariff:
-- a dedicated PHOTOGRAPHER_PAYOUT rule if the Super Admin created one, otherwise the Teacher Withdrawal rule.
-- The photographer bears the fee; the gross amount is reserved from their balance immediately.
CREATE OR REPLACE FUNCTION public.photo_request_withdrawal(p_amount NUMERIC)
RETURNS public.photo_withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_ph public.photo_photographers%ROWTYPE;
    v_settings public.photo_marketplace_settings%ROWTYPE;
    v_applies TEXT := 'TEACHER_WITHDRAWAL';
    v_has_photo_rule BOOLEAN := FALSE;
    v_fee NUMERIC := 0;
    v_row public.photo_withdrawals%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN RAISE EXCEPTION 'Invalid amount'; END IF;

    SELECT * INTO v_ph FROM public.photo_photographers WHERE user_id = auth.uid()::text FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Photographer profile not found'; END IF;
    IF v_ph.verification_status = 'suspended' OR v_ph.verification_status = 'rejected' THEN
        RAISE EXCEPTION 'Your account cannot withdraw right now';
    END IF;

    SELECT * INTO v_settings FROM public.photo_marketplace_settings WHERE id = 1;
    IF v_settings.require_id_verification AND v_ph.verification_status <> 'verified' THEN
        RAISE EXCEPTION 'Your account must be verified before you can withdraw';
    END IF;
    IF p_amount < v_settings.min_withdrawal THEN
        RAISE EXCEPTION 'Minimum withdrawal is KES %', v_settings.min_withdrawal;
    END IF;
    IF p_amount > v_ph.available_balance THEN
        RAISE EXCEPTION 'Amount is more than your available balance';
    END IF;
    IF COALESCE(v_ph.mpesa_phone_number, v_ph.phone_number) IS NULL THEN
        RAISE EXCEPTION 'Add an M-Pesa phone number first';
    END IF;

    BEGIN
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'convenience_fee_configs' AND column_name = 'applies_to'
        ) THEN
            EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.convenience_fee_configs WHERE is_active = TRUE AND applies_to = ''PHOTOGRAPHER_PAYOUT'')'
            INTO v_has_photo_rule;
            IF v_has_photo_rule THEN
                v_applies := 'PHOTOGRAPHER_PAYOUT';
            END IF;
        END IF;
        SELECT fee_amount INTO v_fee FROM public.calculate_convenience_fee(p_amount, v_applies);
    EXCEPTION WHEN OTHERS THEN
        v_fee := 0;
    END;
    v_fee := COALESCE(v_fee, 0);
    IF p_amount - v_fee <= 0 THEN RAISE EXCEPTION 'Amount is too small to cover the transfer charge'; END IF;

    UPDATE public.photo_photographers
       SET available_balance = available_balance - p_amount, updated_at = NOW()
     WHERE id = v_ph.id;

    INSERT INTO public.photo_withdrawals (photographer_id, gross_amount, transfer_fee, net_amount, mpesa_phone_number, status)
    VALUES (v_ph.id, p_amount, v_fee, p_amount - v_fee, COALESCE(v_ph.mpesa_phone_number, v_ph.phone_number), 'requested')
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

-- Super Admin: mark a withdrawal paid (after the NCBA transfer succeeded).
CREATE OR REPLACE FUNCTION public.photo_complete_withdrawal(p_withdrawal_id UUID, p_provider_reference TEXT DEFAULT NULL)
RETURNS public.photo_withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_w public.photo_withdrawals%ROWTYPE;
BEGIN
    IF public.get_curr_user_role()::text <> 'super_admin' THEN RAISE EXCEPTION 'Not allowed'; END IF;
    SELECT * INTO v_w FROM public.photo_withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
    IF v_w.status IN ('completed', 'rejected', 'failed') THEN RAISE EXCEPTION 'Withdrawal already finalised'; END IF;

    UPDATE public.photo_withdrawals
       SET status = 'completed', provider_reference = p_provider_reference, processed_by = auth.uid()::text, processed_at = NOW()
     WHERE id = v_w.id RETURNING * INTO v_w;
    UPDATE public.photo_photographers
       SET total_withdrawn = total_withdrawn + v_w.gross_amount, updated_at = NOW()
     WHERE id = v_w.photographer_id;
    RETURN v_w;
END;
$$;

-- Super Admin: reject / mark failed and return the reserved amount to the photographer's balance.
CREATE OR REPLACE FUNCTION public.photo_reject_withdrawal(p_withdrawal_id UUID, p_reason TEXT DEFAULT NULL, p_failed BOOLEAN DEFAULT FALSE)
RETURNS public.photo_withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_w public.photo_withdrawals%ROWTYPE;
BEGIN
    IF public.get_curr_user_role()::text <> 'super_admin' THEN RAISE EXCEPTION 'Not allowed'; END IF;
    SELECT * INTO v_w FROM public.photo_withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
    IF v_w.status IN ('completed', 'rejected', 'failed') THEN RAISE EXCEPTION 'Withdrawal already finalised'; END IF;

    UPDATE public.photo_withdrawals
       SET status = CASE WHEN p_failed THEN 'failed' ELSE 'rejected' END,
           failure_reason = p_reason, processed_by = auth.uid()::text, processed_at = NOW()
     WHERE id = v_w.id RETURNING * INTO v_w;
    UPDATE public.photo_photographers
       SET available_balance = available_balance + v_w.gross_amount, updated_at = NOW()
     WHERE id = v_w.photographer_id;
    RETURN v_w;
END;
$$;

REVOKE ALL ON FUNCTION public.photo_request_withdrawal(NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.photo_complete_withdrawal(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.photo_reject_withdrawal(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.photo_request_withdrawal(NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.photo_complete_withdrawal(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.photo_reject_withdrawal(UUID, TEXT, BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
