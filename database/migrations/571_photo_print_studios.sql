-- 571: Print Studio (Photo Lab) Partner Network
-- Enables photo labs & framing shops to register wholesale rate cards,
-- receive full-res print jobs from photographers (direct batch or forwarded client orders),
-- track production status, and auto-sync client order fulfillment.

ALTER TABLE public.photo_marketplace_settings
    ADD COLUMN IF NOT EXISTS lab_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 3.00;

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
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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

CREATE INDEX IF NOT EXISTS idx_photo_print_studio_rates_studio
    ON public.photo_print_studio_rates (studio_id, is_active, sort_order);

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

CREATE INDEX IF NOT EXISTS idx_photo_lab_jobs_studio
    ON public.photo_lab_jobs (studio_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_photo_lab_jobs_photographer
    ON public.photo_lab_jobs (photographer_id, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_photo_lab_job_items_job
    ON public.photo_lab_job_items (job_id);
