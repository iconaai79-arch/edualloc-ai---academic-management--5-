-- Migration 555: Create and standardize reseller_package_configs, reseller_subscription_orders, and reseller_sms_transactions
-- Resolves PostgreSQL error 42P01: relation "reseller_package_configs" does not exist

CREATE TABLE IF NOT EXISTS public.reseller_package_configs (
    id TEXT PRIMARY KEY DEFAULT ('reseller_pkg_cfg_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    reseller_id TEXT,
    "resellerId" TEXT,
    collection_mode TEXT DEFAULT 'platform_ncba',
    "collectionMode" TEXT DEFAULT 'platform_ncba',
    kcb_config JSONB DEFAULT '{}'::jsonb,
    "kcbConfig" JSONB DEFAULT '{}'::jsonb,
    direct_payment_instructions JSONB DEFAULT '{}'::jsonb,
    "directPaymentInstructions" JSONB DEFAULT '{}'::jsonb,
    package_adjustments JSONB DEFAULT '{}'::jsonb,
    "packageAdjustments" JSONB DEFAULT '{}'::jsonb,
    institution_overrides JSONB DEFAULT '{}'::jsonb,
    "institutionOverrides" JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);

CREATE TABLE IF NOT EXISTS public.reseller_subscription_orders (
    id TEXT PRIMARY KEY DEFAULT ('reseller_ord_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    reseller_id TEXT,
    "resellerId" TEXT,
    client_institution_id TEXT,
    "clientInstitutionId" TEXT,
    client_institution_name TEXT,
    "clientInstitutionName" TEXT,
    plan_id TEXT,
    "planId" TEXT,
    plan_name TEXT,
    "planName" TEXT,
    billing_cycle TEXT DEFAULT 'per_term',
    "billingCycle" TEXT DEFAULT 'per_term',
    student_count INTEGER DEFAULT 0,
    "studentCount" INTEGER DEFAULT 0,
    base_rate_per_student NUMERIC(12, 2) DEFAULT 0,
    "baseRatePerStudent" NUMERIC(12, 2) DEFAULT 0,
    client_rate_per_student NUMERIC(12, 2) DEFAULT 0,
    "clientRatePerStudent" NUMERIC(12, 2) DEFAULT 0,
    base_total_amount NUMERIC(15, 2) DEFAULT 0,
    "baseTotalAmount" NUMERIC(15, 2) DEFAULT 0,
    client_total_amount NUMERIC(15, 2) DEFAULT 0,
    "clientTotalAmount" NUMERIC(15, 2) DEFAULT 0,
    reseller_profit NUMERIC(15, 2) DEFAULT 0,
    "resellerProfit" NUMERIC(15, 2) DEFAULT 0,
    sms_allocated INTEGER DEFAULT 0,
    "smsAllocated" INTEGER DEFAULT 0,
    collection_mode TEXT DEFAULT 'platform_ncba',
    "collectionMode" TEXT DEFAULT 'platform_ncba',
    client_payment_reference TEXT,
    "clientPaymentReference" TEXT,
    client_payer_name TEXT,
    "clientPayerName" TEXT,
    client_payer_phone TEXT,
    "clientPayerPhone" TEXT,
    super_admin_payment_reference TEXT,
    "superAdminPaymentReference" TEXT,
    status TEXT DEFAULT 'pending_reseller_settlement',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    completed_at TIMESTAMPTZ,
    "completedAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);

CREATE TABLE IF NOT EXISTS public.reseller_sms_transactions (
    id TEXT PRIMARY KEY DEFAULT ('reseller_sms_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    reseller_id TEXT,
    "resellerId" TEXT,
    reseller_name TEXT,
    "resellerName" TEXT,
    tenant_id TEXT,
    "tenantId" TEXT,
    tenant_name TEXT,
    "tenantName" TEXT,
    units NUMERIC DEFAULT 0,
    rate_per_unit NUMERIC DEFAULT 0,
    "ratePerUnit" NUMERIC DEFAULT 0,
    wholesale_rate NUMERIC DEFAULT 0,
    "wholesaleRate" NUMERIC DEFAULT 0,
    total_amount NUMERIC DEFAULT 0,
    "totalAmount" NUMERIC DEFAULT 0,
    profit NUMERIC DEFAULT 0,
    payment_method TEXT DEFAULT 'mpesa',
    "paymentMethod" TEXT DEFAULT 'mpesa',
    notes TEXT,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Ensure all columns exist if tables predated this migration
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS reseller_id TEXT;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "resellerId" TEXT;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS collection_mode TEXT DEFAULT 'platform_ncba';
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "collectionMode" TEXT DEFAULT 'platform_ncba';
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS kcb_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "kcbConfig" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS direct_payment_instructions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "directPaymentInstructions" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS package_adjustments JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "packageAdjustments" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS institution_overrides JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "institutionOverrides" JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.reseller_package_configs ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS reseller_id TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "resellerId" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_institution_id TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientInstitutionId" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_institution_name TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientInstitutionName" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS plan_id TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "planId" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS plan_name TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "planName" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS billing_cycle TEXT DEFAULT 'per_term';
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "billingCycle" TEXT DEFAULT 'per_term';
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS student_count INTEGER DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "studentCount" INTEGER DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS base_rate_per_student NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "baseRatePerStudent" NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_rate_per_student NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientRatePerStudent" NUMERIC(12, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS base_total_amount NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "baseTotalAmount" NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_total_amount NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientTotalAmount" NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS reseller_profit NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "resellerProfit" NUMERIC(15, 2) DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS sms_allocated INTEGER DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "smsAllocated" INTEGER DEFAULT 0;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS collection_mode TEXT DEFAULT 'platform_ncba';
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "collectionMode" TEXT DEFAULT 'platform_ncba';
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_payment_reference TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientPaymentReference" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_payer_name TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientPayerName" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS client_payer_phone TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "clientPayerPhone" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS super_admin_payment_reference TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "superAdminPaymentReference" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending_reseller_settlement';
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "completedAt" TEXT;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.reseller_subscription_orders ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_rpc_institution_id ON public.reseller_package_configs(institution_id);
CREATE INDEX IF NOT EXISTS idx_rpc_reseller_id ON public.reseller_package_configs(reseller_id);
CREATE INDEX IF NOT EXISTS idx_rso_institution_id ON public.reseller_subscription_orders(institution_id);
CREATE INDEX IF NOT EXISTS idx_rso_reseller_id ON public.reseller_subscription_orders(reseller_id);
CREATE INDEX IF NOT EXISTS idx_rso_client_inst_id ON public.reseller_subscription_orders(client_institution_id);
CREATE INDEX IF NOT EXISTS idx_rso_status ON public.reseller_subscription_orders(status);
CREATE INDEX IF NOT EXISTS idx_rst_reseller_id ON public.reseller_sms_transactions(reseller_id);
CREATE INDEX IF NOT EXISTS idx_rst_tenant_id ON public.reseller_sms_transactions(tenant_id);

-- Permissive RLS & grants
ALTER TABLE public.reseller_package_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reseller_subscription_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reseller_sms_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reseller_package_configs_all_access" ON public.reseller_package_configs;
CREATE POLICY "reseller_package_configs_all_access" ON public.reseller_package_configs
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "reseller_subscription_orders_all_access" ON public.reseller_subscription_orders;
CREATE POLICY "reseller_subscription_orders_all_access" ON public.reseller_subscription_orders
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "reseller_sms_transactions_all_access" ON public.reseller_sms_transactions;
CREATE POLICY "reseller_sms_transactions_all_access" ON public.reseller_sms_transactions
    FOR ALL
    USING (true)
    WITH CHECK (true);

GRANT ALL ON public.reseller_package_configs TO anon, authenticated, service_role;
GRANT ALL ON public.reseller_subscription_orders TO anon, authenticated, service_role;
GRANT ALL ON public.reseller_sms_transactions TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
