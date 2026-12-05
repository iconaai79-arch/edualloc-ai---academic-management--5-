-- Migration 562: Create retail_commission_ledger table for Retail Agency agent commissions
CREATE TABLE IF NOT EXISTS public.retail_commission_ledger (
    id TEXT PRIMARY KEY DEFAULT ('rcl_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    agent_id TEXT,
    "agentId" TEXT,
    sale_id TEXT,
    "saleId" TEXT,
    item_id TEXT,
    "itemId" TEXT,
    serial_number TEXT,
    "serialNumber" TEXT,
    base_price NUMERIC(15, 2) DEFAULT 0,
    "basePrice" NUMERIC(15, 2) DEFAULT 0,
    sold_price NUMERIC(15, 2) DEFAULT 0,
    "soldPrice" NUMERIC(15, 2) DEFAULT 0,
    commission_amount NUMERIC(15, 2) DEFAULT 0,
    "commissionAmount" NUMERIC(15, 2) DEFAULT 0,
    is_paid BOOLEAN DEFAULT false,
    "isPaid" BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rcl_institution_id ON public.retail_commission_ledger(institution_id);
CREATE INDEX IF NOT EXISTS idx_rcl_agent_id ON public.retail_commission_ledger(agent_id);
CREATE INDEX IF NOT EXISTS idx_rcl_sale_id ON public.retail_commission_ledger(sale_id);

ALTER TABLE public.retail_commission_ledger ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'retail_commission_ledger'
          AND policyname = 'retail_commission_ledger_all'
    ) THEN
        CREATE POLICY retail_commission_ledger_all
            ON public.retail_commission_ledger
            FOR ALL
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;

GRANT ALL ON public.retail_commission_ledger TO anon, authenticated, service_role;
