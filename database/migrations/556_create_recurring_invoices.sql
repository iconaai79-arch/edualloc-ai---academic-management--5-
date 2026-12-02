-- Migration 556: Create and standardize recurring_invoices table
-- Resolves PostgreSQL error 42P01: relation "recurring_invoices" does not exist

CREATE TABLE IF NOT EXISTS public.recurring_invoices (
    id TEXT PRIMARY KEY,
    institution_id TEXT DEFAULT 'GLOBAL',
    profile_name TEXT,
    client_id TEXT,
    client_name TEXT,
    client_email TEXT,
    client_phone TEXT,
    client_tax_pin TEXT,
    client_address TEXT,
    frequency TEXT DEFAULT 'monthly',
    interval_count INTEGER DEFAULT 1,
    day_of_month TEXT,
    start_date TEXT,
    next_run_date TEXT,
    end_date TEXT,
    max_occurrences INTEGER,
    occurrences_generated INTEGER DEFAULT 0,
    payment_terms_days INTEGER DEFAULT 14,
    items JSONB DEFAULT '[]'::jsonb,
    subtotal NUMERIC DEFAULT 0,
    tax_rate NUMERIC DEFAULT 0,
    tax_amount NUMERIC DEFAULT 0,
    discount_amount NUMERIC DEFAULT 0,
    total_amount NUMERIC DEFAULT 0,
    currency TEXT DEFAULT 'KES',
    notes TEXT,
    terms TEXT,
    status TEXT DEFAULT 'active',
    auto_issue BOOLEAN DEFAULT true,
    auto_send_email BOOLEAN DEFAULT false,
    auto_send_sms BOOLEAN DEFAULT false,
    auto_send_whatsapp BOOLEAN DEFAULT false,
    last_run_date TEXT,
    last_invoice_id TEXT,
    last_invoice_number TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS institution_id TEXT DEFAULT 'GLOBAL';
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS profile_name TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_name TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_email TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_phone TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_tax_pin TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_address TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS frequency TEXT DEFAULT 'monthly';
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS interval_count INTEGER DEFAULT 1;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS day_of_month TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS start_date TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS next_run_date TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS end_date TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS max_occurrences INTEGER;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS occurrences_generated INTEGER DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS payment_terms_days INTEGER DEFAULT 14;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS tax_rate NUMERIC DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS tax_amount NUMERIC DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'KES';
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS terms TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_issue BOOLEAN DEFAULT true;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_email BOOLEAN DEFAULT false;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_sms BOOLEAN DEFAULT false;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_whatsapp BOOLEAN DEFAULT false;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_run_date TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_invoice_id TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_invoice_number TEXT;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_recurring_invoices_due ON public.recurring_invoices (institution_id, status, next_run_date);

ALTER TABLE public.recurring_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recurring_invoices_all_access" ON public.recurring_invoices;
CREATE POLICY "recurring_invoices_all_access" ON public.recurring_invoices
    FOR ALL
    USING (true)
    WITH CHECK (true);

GRANT ALL ON public.recurring_invoices TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
