-- ============================================================================
-- Migration 559: Bursary Applications & County / NG-CDF Bursary Fund Tables
-- ============================================================================
-- Ensures public.bursary_applications, public.county_bursary_funds,
-- public.ng_cdf_funds, and public.ng_cdf_bursaries exist with dual snake_case
-- and quoted camelCase columns so both Supabase PostgREST and Direct PG queries
-- work cleanly.

CREATE TABLE IF NOT EXISTS public.bursary_applications (
    id TEXT PRIMARY KEY DEFAULT ('bursary_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    student_id TEXT,
    "studentId" TEXT,
    student_name TEXT,
    "studentName" TEXT,
    institution_id TEXT,
    "institutionId" TEXT,
    institution_name TEXT,
    "institutionName" TEXT,
    county_id TEXT,
    "countyId" TEXT,
    amount_requested NUMERIC(15, 2) DEFAULT 0,
    "amountRequested" NUMERIC(15, 2) DEFAULT 0,
    amount_approved NUMERIC(15, 2),
    "amountApproved" NUMERIC(15, 2),
    purpose TEXT,
    status TEXT DEFAULT 'Pending',
    applied_at TEXT,
    "appliedAt" TEXT,
    vetted_at TEXT,
    "vettedAt" TEXT,
    vetted_by TEXT,
    "vettedBy" TEXT,
    disbursed_at TEXT,
    "disbursedAt" TEXT,
    disbursement_ref TEXT,
    "disbursementRef" TEXT,
    documents JSONB DEFAULT '[]'::jsonb,
    vetting_comments TEXT,
    "vettingComments" TEXT,
    application_type TEXT DEFAULT 'Bursary',
    "applicationType" TEXT DEFAULT 'Bursary',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);
CREATE INDEX IF NOT EXISTS idx_bursary_apps_county_id ON public.bursary_applications(county_id);
CREATE INDEX IF NOT EXISTS idx_bursary_apps_institution_id ON public.bursary_applications(institution_id);
CREATE INDEX IF NOT EXISTS idx_bursary_apps_student_id ON public.bursary_applications(student_id);
CREATE INDEX IF NOT EXISTS idx_bursary_apps_status ON public.bursary_applications(status);

CREATE TABLE IF NOT EXISTS public.county_bursary_funds (
    id TEXT PRIMARY KEY DEFAULT ('fund_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    name TEXT,
    county_id TEXT,
    "countyId" TEXT,
    financial_year TEXT,
    "financialYear" TEXT,
    total_budget NUMERIC(15, 2) DEFAULT 0,
    "totalBudget" NUMERIC(15, 2) DEFAULT 0,
    allocated_amount NUMERIC(15, 2) DEFAULT 0,
    "allocatedAmount" NUMERIC(15, 2) DEFAULT 0,
    remaining_amount NUMERIC(15, 2) DEFAULT 0,
    "remainingAmount" NUMERIC(15, 2) DEFAULT 0,
    public_participation_link TEXT,
    "publicParticipationLink" TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);
CREATE INDEX IF NOT EXISTS idx_county_bursary_funds_county_id ON public.county_bursary_funds(county_id);
CREATE INDEX IF NOT EXISTS idx_county_bursary_funds_fy ON public.county_bursary_funds(financial_year);

CREATE TABLE IF NOT EXISTS public.ng_cdf_funds (
    id TEXT PRIMARY KEY DEFAULT ('cdf_fund_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    constituency_id TEXT,
    "constituencyId" TEXT,
    constituency_name TEXT,
    "constituencyName" TEXT,
    financial_year TEXT,
    "financialYear" TEXT,
    total_budget NUMERIC(15, 2) DEFAULT 0,
    "totalBudget" NUMERIC(15, 2) DEFAULT 0,
    allocated_amount NUMERIC(15, 2) DEFAULT 0,
    "allocatedAmount" NUMERIC(15, 2) DEFAULT 0,
    remaining_amount NUMERIC(15, 2) DEFAULT 0,
    "remainingAmount" NUMERIC(15, 2) DEFAULT 0,
    public_participation_link TEXT,
    "publicParticipationLink" TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS constituency_id TEXT;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS constituency_name TEXT;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS financial_year TEXT;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS total_budget NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS allocated_amount NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS remaining_amount NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS public_participation_link TEXT;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.ng_cdf_funds ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_ng_cdf_funds_constituency_id ON public.ng_cdf_funds(constituency_id);
CREATE INDEX IF NOT EXISTS idx_ng_cdf_funds_constituency_name ON public.ng_cdf_funds(constituency_name);

CREATE TABLE IF NOT EXISTS public.ng_cdf_bursaries (
    id TEXT PRIMARY KEY DEFAULT ('cdf_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    student_id TEXT,
    "studentId" TEXT,
    student_name TEXT,
    "studentName" TEXT,
    institution_id TEXT,
    "institutionId" TEXT,
    institution_name TEXT,
    "institutionName" TEXT,
    constituency_name TEXT,
    "constituencyName" TEXT,
    amount_requested NUMERIC(15, 2) DEFAULT 0,
    "amountRequested" NUMERIC(15, 2) DEFAULT 0,
    amount_approved NUMERIC(15, 2),
    "amountApproved" NUMERIC(15, 2),
    purpose TEXT,
    status TEXT DEFAULT 'Pending',
    cheque_number TEXT,
    "chequeNumber" TEXT,
    applied_at TEXT,
    "appliedAt" TEXT,
    vetted_at TEXT,
    "vettedAt" TEXT,
    vetted_by TEXT,
    "vettedBy" TEXT,
    disbursed_at TEXT,
    "disbursedAt" TEXT,
    notes TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS student_id TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS student_name TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS institution_name TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS constituency_name TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS amount_requested NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS amount_approved NUMERIC(15, 2);
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS cheque_number TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS applied_at TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS vetted_at TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS vetted_by TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS disbursed_at TEXT;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.ng_cdf_bursaries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX IF NOT EXISTS idx_ng_cdf_bursaries_institution_id ON public.ng_cdf_bursaries(institution_id);
CREATE INDEX IF NOT EXISTS idx_ng_cdf_bursaries_constituency_name ON public.ng_cdf_bursaries(constituency_name);
CREATE INDEX IF NOT EXISTS idx_ng_cdf_bursaries_student_id ON public.ng_cdf_bursaries(student_id);

DO $$
BEGIN
    GRANT ALL ON public.bursary_applications, public.county_bursary_funds, public.ng_cdf_funds, public.ng_cdf_bursaries TO authenticated, anon, service_role;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
