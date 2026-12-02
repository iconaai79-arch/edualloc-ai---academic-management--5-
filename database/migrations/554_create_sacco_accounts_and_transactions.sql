-- Migration 554: Create and standardize sacco_accounts and sacco_transactions with dual snake_case & camelCase columns
-- Resolves PostgreSQL error 42P01: relation "sacco_accounts" does not exist

CREATE TABLE IF NOT EXISTS public.sacco_accounts (
    id TEXT PRIMARY KEY DEFAULT ('sacco_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    farmer_id TEXT,
    "farmerId" TEXT,
    account_type TEXT DEFAULT 'savings',
    "accountType" TEXT DEFAULT 'savings',
    balance NUMERIC(15, 2) DEFAULT 0.00,
    interest_rate NUMERIC(5, 2) DEFAULT 0.00,
    "interestRate" NUMERIC(5, 2) DEFAULT 0.00,
    status TEXT DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);

CREATE TABLE IF NOT EXISTS public.sacco_transactions (
    id TEXT PRIMARY KEY DEFAULT ('sacco_tx_' || substr(md5(random()::text || clock_timestamp()::text), 1, 16)),
    institution_id TEXT,
    "institutionId" TEXT,
    account_id TEXT,
    "accountId" TEXT,
    transaction_type TEXT DEFAULT 'deposit',
    "transactionType" TEXT DEFAULT 'deposit',
    amount NUMERIC(15, 2) DEFAULT 0.00,
    is_automatic_deduction BOOLEAN DEFAULT FALSE,
    "isAutomaticDeduction" BOOLEAN DEFAULT FALSE,
    transaction_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "transactionDate" TEXT,
    reference TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TEXT,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TEXT
);

-- Ensure all columns exist if tables predated this migration
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS farmer_id TEXT;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "farmerId" TEXT;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS account_type TEXT DEFAULT 'savings';
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "accountType" TEXT DEFAULT 'savings';
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS balance NUMERIC(15, 2) DEFAULT 0.00;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS interest_rate NUMERIC(5, 2) DEFAULT 0.00;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "interestRate" NUMERIC(5, 2) DEFAULT 0.00;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sacco_accounts ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS institution_id TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS account_id TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "accountId" TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS transaction_type TEXT DEFAULT 'deposit';
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "transactionType" TEXT DEFAULT 'deposit';
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS amount NUMERIC(15, 2) DEFAULT 0.00;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS is_automatic_deduction BOOLEAN DEFAULT FALSE;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "isAutomaticDeduction" BOOLEAN DEFAULT FALSE;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS transaction_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "transactionDate" TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS reference TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sacco_transactions ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sacco_accounts_inst ON public.sacco_accounts(institution_id);
CREATE INDEX IF NOT EXISTS idx_sacco_accounts_farmer ON public.sacco_accounts(farmer_id);
CREATE INDEX IF NOT EXISTS idx_sacco_accounts_status ON public.sacco_accounts(status);
CREATE INDEX IF NOT EXISTS idx_sacco_transactions_inst ON public.sacco_transactions(institution_id);
CREATE INDEX IF NOT EXISTS idx_sacco_transactions_account ON public.sacco_transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_sacco_transactions_date ON public.sacco_transactions(transaction_date DESC);

-- Permissive RLS & grants
ALTER TABLE public.sacco_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sacco_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sacco_accounts_all_access" ON public.sacco_accounts;
CREATE POLICY "sacco_accounts_all_access" ON public.sacco_accounts
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "sacco_transactions_all_access" ON public.sacco_transactions;
CREATE POLICY "sacco_transactions_all_access" ON public.sacco_transactions
    FOR ALL
    USING (true)
    WITH CHECK (true);

GRANT ALL ON public.sacco_accounts TO anon, authenticated, service_role;
GRANT ALL ON public.sacco_transactions TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
