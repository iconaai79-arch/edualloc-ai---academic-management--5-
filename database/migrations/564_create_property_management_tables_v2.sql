-- Migration 564: Create property_management_properties, property_management_units, and property_management_leases tables
CREATE TABLE IF NOT EXISTS public.property_management_properties (
    id TEXT PRIMARY KEY DEFAULT ('pmp_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    name TEXT,
    address TEXT,
    location TEXT,
    property_type TEXT DEFAULT 'Apartment',
    "propertyType" TEXT DEFAULT 'Apartment',
    total_units INTEGER DEFAULT 0,
    "totalUnits" INTEGER DEFAULT 0,
    landlord_id TEXT,
    "landlordId" TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.property_management_units (
    id TEXT PRIMARY KEY DEFAULT ('pmu_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    property_id TEXT,
    "propertyId" TEXT,
    unit_number TEXT,
    "unitNumber" TEXT,
    unit_type TEXT DEFAULT '1BR',
    "unitType" TEXT DEFAULT '1BR',
    floor_number INTEGER,
    "floorNumber" INTEGER,
    rent_amount NUMERIC(15, 2) DEFAULT 0,
    "rentAmount" NUMERIC(15, 2) DEFAULT 0,
    status TEXT DEFAULT 'Vacant',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.property_management_leases (
    id TEXT PRIMARY KEY DEFAULT ('pml_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    property_id TEXT,
    "propertyId" TEXT,
    unit_id TEXT,
    "unitId" TEXT,
    tenant_id TEXT,
    "tenantId" TEXT,
    start_date TEXT,
    "startDate" TEXT,
    end_date TEXT,
    "endDate" TEXT,
    rent_amount NUMERIC(15, 2) DEFAULT 0,
    "rentAmount" NUMERIC(15, 2) DEFAULT 0,
    deposit_amount NUMERIC(15, 2) DEFAULT 0,
    "depositAmount" NUMERIC(15, 2) DEFAULT 0,
    billing_cycle TEXT DEFAULT 'Monthly',
    "billingCycle" TEXT DEFAULT 'Monthly',
    status TEXT DEFAULT 'Active',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pmp_institution_id ON public.property_management_properties(institution_id);
CREATE INDEX IF NOT EXISTS idx_pmu_institution_id ON public.property_management_units(institution_id);
CREATE INDEX IF NOT EXISTS idx_pmu_property_id ON public.property_management_units(property_id);
CREATE INDEX IF NOT EXISTS idx_pml_institution_id ON public.property_management_leases(institution_id);
CREATE INDEX IF NOT EXISTS idx_pml_unit_id ON public.property_management_leases(unit_id);

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['property_management_properties', 'property_management_units', 'property_management_leases']
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        IF NOT EXISTS (
            SELECT 1 FROM pg_policies
            WHERE schemaname = 'public' AND tablename = tbl AND policyname = tbl || '_all'
        ) THEN
            EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl || '_all', tbl);
        END IF;
        EXECUTE format('GRANT ALL ON public.%I TO anon, authenticated, service_role', tbl);
    END LOOP;
END $$;
