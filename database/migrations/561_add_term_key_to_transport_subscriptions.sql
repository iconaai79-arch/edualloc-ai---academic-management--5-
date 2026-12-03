-- ============================================================================
-- Migration 561: Add Canonical term_key / "termKey" to Transport Subscriptions
-- ============================================================================
-- Supports once-per-student-per-term transport enrollment across both Current
-- Term and Following Term (and prevents duplicate enrollment / duplicate invoices).

ALTER TABLE public.transport_subscription_requests ADD COLUMN IF NOT EXISTS term_key TEXT;
ALTER TABLE public.transport_subscription_requests ADD COLUMN IF NOT EXISTS "termKey" TEXT;

ALTER TABLE public.transport_fee_invoices ADD COLUMN IF NOT EXISTS term_key TEXT;
ALTER TABLE public.transport_fee_invoices ADD COLUMN IF NOT EXISTS "termKey" TEXT;

CREATE INDEX IF NOT EXISTS idx_tsr_inst_student_term
    ON public.transport_subscription_requests(institution_id, student_id, term_key);
