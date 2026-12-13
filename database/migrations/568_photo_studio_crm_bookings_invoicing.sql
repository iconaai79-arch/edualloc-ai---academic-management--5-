-- Migration 568: Photographer Business Portal — Service Packages, Client CRM, Bookings & Deposit/Balance Invoicing
ALTER TABLE public.photo_marketplace_settings
    ADD COLUMN IF NOT EXISTS booking_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00 CHECK (booking_commission_pct >= 0 AND booking_commission_pct <= 100);

CREATE TABLE IF NOT EXISTS public.photo_service_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'wedding',
    description TEXT,
    price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
    deposit_pct NUMERIC(5, 2) NOT NULL DEFAULT 30.00 CHECK (deposit_pct >= 0 AND deposit_pct <= 100),
    duration_hours NUMERIC(5, 1),
    deliverables TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_packages_photographer ON public.photo_service_packages (photographer_id, is_active);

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
CREATE INDEX IF NOT EXISTS idx_photo_clients_photographer ON public.photo_clients (photographer_id);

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
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    deposit_required NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (deposit_required >= 0),
    amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (amount_paid >= 0),
    booking_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
    status VARCHAR(30) NOT NULL DEFAULT 'inquiry'
        CHECK (status IN ('inquiry', 'quoted', 'deposit_paid', 'confirmed', 'shot', 'editing', 'delivered', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_bookings_photographer ON public.photo_bookings (photographer_id, status);
CREATE INDEX IF NOT EXISTS idx_photo_bookings_date ON public.photo_bookings (photographer_id, event_date);

CREATE TABLE IF NOT EXISTS public.photo_booking_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.photo_bookings(id) ON DELETE CASCADE,
    photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
    payment_type VARCHAR(20) NOT NULL DEFAULT 'deposit' CHECK (payment_type IN ('deposit', 'balance', 'full')),
    payment_method VARCHAR(20) NOT NULL DEFAULT 'mpesa',
    gross_amount NUMERIC(12, 2) NOT NULL CHECK (gross_amount > 0),
    commission_pct_applied NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
    platform_commission NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    photographer_earning NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    mpesa_receipt VARCHAR(60),
    checkout_request_id TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_photo_booking_payments_booking ON public.photo_booking_payments (booking_id);

NOTIFY pgrst, 'reload schema';
