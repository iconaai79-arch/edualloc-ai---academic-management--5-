-- Migration 565: Create county_school_requisitions table
CREATE TABLE IF NOT EXISTS public.county_school_requisitions (
    id TEXT PRIMARY KEY DEFAULT ('csr_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    county_id TEXT,
    "countyId" TEXT,
    institution_id TEXT,
    "institutionId" TEXT,
    institution_name TEXT,
    "institutionName" TEXT,
    requisition_number TEXT,
    "requisitionNumber" TEXT,
    requested_date TEXT,
    "requestedDate" TEXT,
    requested_by TEXT,
    "requestedBy" TEXT,
    requested_by_role TEXT,
    "requestedByRole" TEXT,
    requested_by_phone TEXT,
    "requestedByPhone" TEXT,
    priority TEXT DEFAULT 'medium',
    category TEXT,
    urgency_reason TEXT,
    "urgencyReason" TEXT,
    items JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'pending',
    approved_by TEXT,
    "approvedBy" TEXT,
    approved_date TEXT,
    "approvedDate" TEXT,
    rejection_reason TEXT,
    "rejectionReason" TEXT,
    allocated_manifest_number TEXT,
    "allocatedManifestNumber" TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_csr_institution_id ON public.county_school_requisitions(institution_id);
CREATE INDEX IF NOT EXISTS idx_csr_county_id ON public.county_school_requisitions(county_id);
CREATE INDEX IF NOT EXISTS idx_csr_status ON public.county_school_requisitions(status);

ALTER TABLE public.county_school_requisitions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = 'county_school_requisitions'
          AND policyname = 'county_school_requisitions_all'
    ) THEN
        CREATE POLICY county_school_requisitions_all
            ON public.county_school_requisitions
            FOR ALL
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;

GRANT ALL ON public.county_school_requisitions TO anon, authenticated, service_role;
