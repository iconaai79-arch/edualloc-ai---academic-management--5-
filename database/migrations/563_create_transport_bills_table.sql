-- Migration 563: Create transport_bills table for Private Driver & Transport Billing
CREATE TABLE IF NOT EXISTS public.transport_bills (
    id TEXT PRIMARY KEY DEFAULT ('tb_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    driver_id TEXT,
    "driverId" TEXT,
    vehicle_id TEXT,
    "vehicleId" TEXT,
    bill_date TEXT,
    "billDate" TEXT,
    total_amount NUMERIC(15, 2) DEFAULT 0,
    "totalAmount" NUMERIC(15, 2) DEFAULT 0,
    status TEXT DEFAULT 'pending',
    items JSONB DEFAULT '[]'::jsonb,
    generated_by TEXT,
    "generatedBy" TEXT,
    paid_date TEXT,
    "paidDate" TEXT,
    payment_method TEXT,
    "paymentMethod" TEXT,
    notes TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tb_institution_id ON public.transport_bills(institution_id);
CREATE INDEX IF NOT EXISTS idx_tb_driver_id ON public.transport_bills(driver_id);
CREATE INDEX IF NOT EXISTS idx_tb_vehicle_id ON public.transport_bills(vehicle_id);

ALTER TABLE public.transport_bills ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'transport_bills'
          AND policyname = 'transport_bills_all'
    ) THEN
        CREATE POLICY transport_bills_all
            ON public.transport_bills
            FOR ALL
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;

GRANT ALL ON public.transport_bills TO anon, authenticated, service_role;
