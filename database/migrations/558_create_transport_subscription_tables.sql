-- ============================================================================
-- Migration 558: Transport Fee Invoices, Subscription Requests & Route Tariffs
-- ============================================================================
-- Ensures public.transport_fee_invoices, public.transport_subscription_requests,
-- and public.transport_route_fee_settings exist with dual snake_case / camelCase
-- columns so both Supabase PostgREST and Direct PG queries work cleanly.

CREATE TABLE IF NOT EXISTS public.transport_fee_invoices (
    id TEXT PRIMARY KEY,
    institution_id TEXT,
    "institutionId" TEXT,
    student_id TEXT,
    "studentId" TEXT,
    student_name TEXT,
    "studentName" TEXT,
    admission_number TEXT,
    "admissionNumber" TEXT,
    route_id TEXT,
    "routeId" TEXT,
    route_name TEXT,
    "routeName" TEXT,
    preference TEXT DEFAULT 'round_trip',
    billing_cycle TEXT DEFAULT 'term',
    "billingCycle" TEXT DEFAULT 'term',
    period TEXT,
    base_amount NUMERIC DEFAULT 0,
    "baseAmount" NUMERIC DEFAULT 0,
    discount_amount NUMERIC DEFAULT 0,
    "discountAmount" NUMERIC DEFAULT 0,
    final_amount NUMERIC DEFAULT 0,
    "finalAmount" NUMERIC DEFAULT 0,
    amount NUMERIC DEFAULT 0,
    paid_amount NUMERIC DEFAULT 0,
    "paidAmount" NUMERIC DEFAULT 0,
    balance NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'pending',
    issued_date TEXT,
    "issuedDate" TEXT,
    due_date TEXT,
    "dueDate" TEXT,
    paid_date TEXT,
    "paidDate" TEXT,
    payment_method TEXT,
    "paymentMethod" TEXT,
    transaction_code TEXT,
    "transactionCode" TEXT,
    receipt_number TEXT,
    "receiptNumber" TEXT,
    parent_phone TEXT,
    "parentPhone" TEXT,
    parent_name TEXT,
    "parentName" TEXT,
    notes TEXT,
    is_opening_balance BOOLEAN DEFAULT FALSE,
    "isOpeningBalance" BOOLEAN DEFAULT FALSE,
    balance_type TEXT,
    "balanceType" TEXT,
    prepayment_amount NUMERIC DEFAULT 0,
    "prepaymentAmount" NUMERIC DEFAULT 0,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tfi_institution_id ON public.transport_fee_invoices(institution_id);
CREATE INDEX IF NOT EXISTS idx_tfi_student_id ON public.transport_fee_invoices(student_id);
CREATE INDEX IF NOT EXISTS idx_tfi_parent_phone ON public.transport_fee_invoices(parent_phone);
CREATE INDEX IF NOT EXISTS idx_tfi_status ON public.transport_fee_invoices(status);

CREATE TABLE IF NOT EXISTS public.transport_subscription_requests (
    id TEXT PRIMARY KEY,
    institution_id TEXT,
    "institutionId" TEXT,
    student_id TEXT,
    "studentId" TEXT,
    student_name TEXT,
    "studentName" TEXT,
    admission_number TEXT,
    "admissionNumber" TEXT,
    parent_name TEXT,
    "parentName" TEXT,
    parent_phone TEXT,
    "parentPhone" TEXT,
    parent_email TEXT,
    "parentEmail" TEXT,
    pickup_landmark TEXT,
    "pickupLandmark" TEXT,
    verification_method TEXT,
    "verificationMethod" TEXT,
    recommended_student_name TEXT,
    "recommendedStudentName" TEXT,
    name_recommendation_status TEXT,
    "nameRecommendationStatus" TEXT,
    route_id TEXT,
    "routeId" TEXT,
    route_name TEXT,
    "routeName" TEXT,
    trip_preference TEXT DEFAULT 'round_trip',
    "tripPreference" TEXT DEFAULT 'round_trip',
    billing_cycle TEXT DEFAULT 'term',
    "billingCycle" TEXT DEFAULT 'term',
    base_amount NUMERIC DEFAULT 0,
    "baseAmount" NUMERIC DEFAULT 0,
    final_amount NUMERIC DEFAULT 0,
    "finalAmount" NUMERIC DEFAULT 0,
    payment_method TEXT DEFAULT 'pay_later',
    "paymentMethod" TEXT DEFAULT 'pay_later',
    status TEXT DEFAULT 'pending',
    approval_status TEXT DEFAULT 'pending',
    "approvalStatus" TEXT DEFAULT 'pending',
    rejection_reason TEXT,
    "rejectionReason" TEXT,
    approved_at TEXT,
    "approvedAt" TEXT,
    approved_by TEXT,
    "approvedBy" TEXT,
    submitted_at TEXT,
    "submittedAt" TEXT,
    period TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tsr_institution_id ON public.transport_subscription_requests(institution_id);
CREATE INDEX IF NOT EXISTS idx_tsr_student_id ON public.transport_subscription_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_tsr_parent_phone ON public.transport_subscription_requests(parent_phone);
CREATE INDEX IF NOT EXISTS idx_tsr_approval_status ON public.transport_subscription_requests(approval_status);

CREATE TABLE IF NOT EXISTS public.transport_route_fee_settings (
    id TEXT PRIMARY KEY,
    institution_id TEXT,
    "institutionId" TEXT,
    route_id TEXT,
    "routeId" TEXT,
    route_name TEXT,
    "routeName" TEXT,
    term_fee NUMERIC DEFAULT 0,
    "termFee" NUMERIC DEFAULT 0,
    monthly_fee NUMERIC DEFAULT 0,
    "monthlyFee" NUMERIC DEFAULT 0,
    one_way_percentage NUMERIC DEFAULT 60,
    "oneWayPercentage" NUMERIC DEFAULT 60,
    currency TEXT DEFAULT 'KES',
    start_point TEXT,
    "startPoint" TEXT,
    end_point TEXT,
    "endPoint" TEXT,
    bus TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_trfs_institution_id ON public.transport_route_fee_settings(institution_id);

GRANT ALL ON public.transport_fee_invoices TO anon, authenticated, service_role;
GRANT ALL ON public.transport_subscription_requests TO anon, authenticated, service_role;
GRANT ALL ON public.transport_route_fee_settings TO anon, authenticated, service_role;
