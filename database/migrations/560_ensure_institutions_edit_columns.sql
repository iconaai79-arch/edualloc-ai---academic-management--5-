-- ============================================================================
-- Migration 560: Ensure Institutions Edit Columns Exist (Dual Snake & Camel)
-- ============================================================================
-- Ensures all columns edited in Super Admin -> EditInstitutionModal exist in
-- public.institutions in both snake_case and quoted camelCase so both Direct PG
-- and PostgREST queries read and write consistent values.

ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS custom_subscription_price JSONB;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "customSubscriptionPrice" JSONB;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS custom_module_pricing JSONB;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "customModulePricing" JSONB;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS custom_sms_price NUMERIC;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "customSmsPrice" NUMERIC;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS sms_balance NUMERIC DEFAULT 0;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "smsBalance" NUMERIC DEFAULT 0;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS subscription_ends_at TIMESTAMPTZ;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "subscriptionEndsAt" TIMESTAMPTZ;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMPTZ;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS is_suspended_for_billing BOOLEAN DEFAULT FALSE;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "isSuspendedForBilling" BOOLEAN DEFAULT FALSE;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS billing_model TEXT DEFAULT 'fixed';
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "billingModel" TEXT DEFAULT 'fixed';
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS rate_per_student NUMERIC DEFAULT 0;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "ratePerStudent" NUMERIC DEFAULT 0;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS is_otp_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "isOtpEnabled" BOOLEAN DEFAULT FALSE;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS school_ownership TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "schoolOwnership" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS business_sub_type TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "businessSubType" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS institution_type TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "institutionType" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS reseller_id TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "resellerId" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS county_id TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS "countyId" TEXT;
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE public.institutions ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

NOTIFY pgrst, 'reload schema';
