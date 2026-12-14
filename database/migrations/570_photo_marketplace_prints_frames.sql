-- 570: Photo Marketplace Physical Prints, Passports & Frames Catalog + Fulfillment Queue
-- Adds configurable print/frame commission (default 5%), photographer print price list,
-- delivery settings, and print fulfillment tracking on photo_orders.

ALTER TABLE public.photo_marketplace_settings
    ADD COLUMN IF NOT EXISTS print_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 5.00;

ALTER TABLE public.photo_photographers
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

CREATE INDEX IF NOT EXISTS idx_photo_print_products_photographer
    ON public.photo_print_products (photographer_id, is_active, sort_order);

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

CREATE INDEX IF NOT EXISTS idx_photo_print_order_items_order
    ON public.photo_print_order_items (order_id);
