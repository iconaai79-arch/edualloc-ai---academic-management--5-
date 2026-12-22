import type { VercelRequest, VercelResponse } from '@vercel/node';

let _pgPool: any = null;
let _schemaReady = false;

const getPgPool = async () => {
    if (_pgPool) return _pgPool;
    const connectionString =
        process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        process.env.VITE_DATABASE_URL ||
        process.env.SUPABASE_DB_URL;
    if (!connectionString) return null;

    const pgModule: any = await import('pg');
    const Pool = pgModule.Pool || pgModule.default?.Pool || null;
    if (!Pool) return null;

    const cleanConn = connectionString.trim();
    const isLocal =
        cleanConn.includes('localhost') ||
        cleanConn.includes('127.0.0.1') ||
        cleanConn.includes('postgres:') ||
        cleanConn.includes('sslmode=disable');

    _pgPool = new Pool({
        connectionString: cleanConn,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: 6,
        idleTimeoutMillis: 15000,
        connectionTimeoutMillis: 8000,
    });
    return _pgPool;
};

const ensureNgoTables = async (pool: any) => {
    if (_schemaReady) return;
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.ngo_programs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            name VARCHAR(160) NOT NULL,
            program_type VARCHAR(50) NOT NULL DEFAULT 'sponsorship',
            donor_name VARCHAR(160),
            budget_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            start_date DATE,
            end_date DATE,
            status VARCHAR(30) NOT NULL DEFAULT 'active',
            description TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_programs_inst ON public.ngo_programs (institution_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_sponsors (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            name VARCHAR(160) NOT NULL,
            sponsor_type VARCHAR(40) NOT NULL DEFAULT 'individual',
            email VARCHAR(160),
            phone VARCHAR(40),
            country VARCHAR(80) DEFAULT 'Kenya',
            total_pledged_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            notes TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_sponsors_inst ON public.ngo_sponsors (institution_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_grants (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            sponsor_id UUID REFERENCES public.ngo_sponsors(id) ON DELETE SET NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            amount_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            payment_method VARCHAR(30) NOT NULL DEFAULT 'bank',
            reference_no VARCHAR(120),
            received_date DATE NOT NULL DEFAULT CURRENT_DATE,
            notes TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_grants_inst ON public.ngo_grants (institution_id, received_date DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_beneficiaries (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            sponsor_id UUID REFERENCES public.ngo_sponsors(id) ON DELETE SET NULL,
            beneficiary_type VARCHAR(40) NOT NULL DEFAULT 'student',
            full_name VARCHAR(180) NOT NULL,
            phone VARCHAR(40),
            location VARCHAR(160),
            status VARCHAR(30) NOT NULL DEFAULT 'active',
            metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_beneficiaries_inst ON public.ngo_beneficiaries (institution_id, beneficiary_type, created_at DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_disbursements (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            beneficiary_id UUID REFERENCES public.ngo_beneficiaries(id) ON DELETE CASCADE,
            disbursement_type VARCHAR(40) NOT NULL DEFAULT 'school_fees',
            amount_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            payment_method VARCHAR(30) NOT NULL DEFAULT 'mpesa',
            payment_ref VARCHAR(120),
            recipient_account VARCHAR(160),
            academic_term VARCHAR(60),
            status VARCHAR(25) NOT NULL DEFAULT 'pending',
            notes TEXT,
            disbursed_date DATE NOT NULL DEFAULT CURRENT_DATE,
            created_by VARCHAR(140),
            approved_by VARCHAR(140),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_disbursements_inst ON public.ngo_disbursements (institution_id, disbursed_date DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_expenses (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            category VARCHAR(60) NOT NULL DEFAULT 'field_transport',
            description TEXT NOT NULL,
            amount_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            payment_method VARCHAR(30) NOT NULL DEFAULT 'cash',
            voucher_no VARCHAR(80),
            payee_name VARCHAR(160),
            is_float_topup BOOLEAN NOT NULL DEFAULT FALSE,
            status VARCHAR(25) NOT NULL DEFAULT 'approved',
            expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
            recorded_by VARCHAR(140),
            approved_by VARCHAR(140),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_expenses_inst ON public.ngo_expenses (institution_id, expense_date DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_staff (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            full_name VARCHAR(160) NOT NULL,
            role_title VARCHAR(120) NOT NULL DEFAULT 'Program Officer',
            employment_type VARCHAR(30) NOT NULL DEFAULT 'full_time',
            phone VARCHAR(40),
            mpesa_number VARCHAR(40),
            bank_account VARCHAR(120),
            kra_pin VARCHAR(40),
            nssf_no VARCHAR(40),
            shif_no VARCHAR(40),
            gross_salary_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            default_allowance_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            status VARCHAR(25) NOT NULL DEFAULT 'active',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_staff_inst ON public.ngo_staff (institution_id, status);

        CREATE TABLE IF NOT EXISTS public.ngo_payroll_items (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            staff_id UUID NOT NULL REFERENCES public.ngo_staff(id) ON DELETE CASCADE,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            pay_month VARCHAR(7) NOT NULL,
            gross_salary_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            allowances_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            paye_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            nssf_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            shif_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            housing_levy_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            other_deductions_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            net_pay_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            status VARCHAR(25) NOT NULL DEFAULT 'draft',
            payment_method VARCHAR(30) DEFAULT 'mpesa',
            payment_ref VARCHAR(120),
            paid_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (institution_id, staff_id, pay_month)
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_payroll_inst ON public.ngo_payroll_items (institution_id, pay_month DESC);

        CREATE TABLE IF NOT EXISTS public.ngo_inventory_items (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            sku VARCHAR(60),
            name VARCHAR(180) NOT NULL,
            category VARCHAR(50) NOT NULL DEFAULT 'school_supplies',
            unit VARCHAR(30) NOT NULL DEFAULT 'Pcs',
            qty_in_stock NUMERIC(14, 2) NOT NULL DEFAULT 0,
            reorder_level NUMERIC(14, 2) NOT NULL DEFAULT 10,
            unit_value_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            location VARCHAR(140) DEFAULT 'Main Store',
            notes TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_inventory_inst ON public.ngo_inventory_items (institution_id, category);

        CREATE TABLE IF NOT EXISTS public.ngo_inventory_movements (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id TEXT NOT NULL,
            item_id UUID NOT NULL REFERENCES public.ngo_inventory_items(id) ON DELETE CASCADE,
            movement_type VARCHAR(30) NOT NULL DEFAULT 'stock_in',
            quantity NUMERIC(14, 2) NOT NULL DEFAULT 0,
            unit_value_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
            program_id UUID REFERENCES public.ngo_programs(id) ON DELETE SET NULL,
            beneficiary_id UUID REFERENCES public.ngo_beneficiaries(id) ON DELETE SET NULL,
            staff_id UUID REFERENCES public.ngo_staff(id) ON DELETE SET NULL,
            source_or_recipient VARCHAR(180),
            reference_no VARCHAR(100),
            notes TEXT,
            movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
            recorded_by VARCHAR(140),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_ngo_inv_mov_inst ON public.ngo_inventory_movements (institution_id, movement_date DESC, created_at DESC);
    `);
    _schemaReady = true;
};

/** Kenya statutory payroll helper (PAYE, NSSF, SHIF 2.75%, Housing Levy 1.5%) — volunteers get flat net stipend */
function computeKenyaStatutory(gross: number, allowances: number, employmentType: string, otherDeductions = 0) {
    const totalGross = Math.max(0, Number(gross || 0)) + Math.max(0, Number(allowances || 0));
    const other = Math.max(0, Number(otherDeductions || 0));

    if (employmentType === 'volunteer') {
        const net = Math.max(0, Math.round((totalGross - other) * 100) / 100);
        return { paye: 0, nssf: 0, shif: 0, housingLevy: 0, netPay: net };
    }

    // NSSF (6% capped at KES 2,160 Tier I+II standard cap)
    const nssf = Math.min(2160, Math.round(totalGross * 0.06 * 100) / 100);
    // SHIF 2.75% (min KES 300 if gross > 0)
    const shif = totalGross > 0 ? Math.max(300, Math.round(totalGross * 0.0275 * 100) / 100) : 0;
    // Affordable Housing Levy 1.5%
    const housingLevy = Math.round(totalGross * 0.015 * 100) / 100;

    // Taxable pay after NSSF, SHIF & Housing Levy
    const taxable = Math.max(0, totalGross - nssf - shif - housingLevy);
    let tax = 0;
    if (taxable > 0) {
        const b1 = Math.min(taxable, 24000);
        tax += b1 * 0.1;
        if (taxable > 24000) {
            const b2 = Math.min(taxable - 24000, 8333);
            tax += b2 * 0.25;
        }
        if (taxable > 32333) {
            const b3 = Math.min(taxable - 32333, 467667);
            tax += b3 * 0.3;
        }
        if (taxable > 500000) {
            const b4 = Math.min(taxable - 500000, 300000);
            tax += b4 * 0.325;
        }
        if (taxable > 800000) {
            tax += (taxable - 800000) * 0.35;
        }
    }
    const paye = Math.max(0, Math.round((tax - 2400) * 100) / 100);
    const netPay = Math.max(0, Math.round((totalGross - nssf - shif - housingLevy - paye - other) * 100) / 100);

    return { paye, nssf, shif, housingLevy, netPay };
}

const nullableUuid = (v: any): string | null => {
    const s = String(v || '').trim();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? s : null;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) return res.status(500).json({ error: 'Database connection unavailable.' });

    const action = String(req.query.action || req.body?.action || '').trim();
    const institutionId = String(req.query.institutionId || req.body?.institutionId || '').trim();
    if (!institutionId) {
        return res.status(400).json({ error: 'institutionId is required.' });
    }

    try {
        await ensureNgoTables(pool);

        // -------------------------------------------------------------------
        // GET: Full NGO Overview (Programs, Beneficiaries, Sponsors, Grants,
        //      Disbursements, Cash Expenses, Staff, Payroll, Inventory & KPIs)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'overview') {
            const [
                programsRes,
                sponsorsRes,
                grantsRes,
                beneficiariesRes,
                disbursementsRes,
                expensesRes,
                staffRes,
                payrollRes,
                inventoryRes,
                movementsRes,
            ] = await Promise.all([
                pool.query(`SELECT * FROM public.ngo_programs WHERE institution_id = $1 ORDER BY created_at DESC`, [institutionId]),
                pool.query(`SELECT * FROM public.ngo_sponsors WHERE institution_id = $1 ORDER BY created_at DESC`, [institutionId]),
                pool.query(
                    `SELECT g.*, s.name AS sponsor_name, p.name AS program_name
                     FROM public.ngo_grants g
                     LEFT JOIN public.ngo_sponsors s ON s.id = g.sponsor_id
                     LEFT JOIN public.ngo_programs p ON p.id = g.program_id
                     WHERE g.institution_id = $1 ORDER BY g.received_date DESC, g.created_at DESC LIMIT 200`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT b.*, p.name AS program_name, s.name AS sponsor_name
                     FROM public.ngo_beneficiaries b
                     LEFT JOIN public.ngo_programs p ON p.id = b.program_id
                     LEFT JOIN public.ngo_sponsors s ON s.id = b.sponsor_id
                     WHERE b.institution_id = $1 ORDER BY b.created_at DESC`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT d.*, p.name AS program_name, b.full_name AS beneficiary_name, b.beneficiary_type
                     FROM public.ngo_disbursements d
                     LEFT JOIN public.ngo_programs p ON p.id = d.program_id
                     LEFT JOIN public.ngo_beneficiaries b ON b.id = d.beneficiary_id
                     WHERE d.institution_id = $1 ORDER BY d.disbursed_date DESC, d.created_at DESC LIMIT 300`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT e.*, p.name AS program_name
                     FROM public.ngo_expenses e
                     LEFT JOIN public.ngo_programs p ON p.id = e.program_id
                     WHERE e.institution_id = $1 ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 300`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT st.*, p.name AS program_name
                     FROM public.ngo_staff st
                     LEFT JOIN public.ngo_programs p ON p.id = st.program_id
                     WHERE st.institution_id = $1 ORDER BY st.created_at DESC`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT pi.*, st.full_name AS staff_name, st.role_title, st.employment_type, st.mpesa_number, p.name AS program_name
                     FROM public.ngo_payroll_items pi
                     JOIN public.ngo_staff st ON st.id = pi.staff_id
                     LEFT JOIN public.ngo_programs p ON p.id = pi.program_id
                     WHERE pi.institution_id = $1 ORDER BY pi.pay_month DESC, st.full_name ASC LIMIT 400`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT inv.*, p.name AS program_name
                     FROM public.ngo_inventory_items inv
                     LEFT JOIN public.ngo_programs p ON p.id = inv.program_id
                     WHERE inv.institution_id = $1 ORDER BY inv.name ASC`,
                    [institutionId]
                ),
                pool.query(
                    `SELECT m.*, inv.name AS item_name, inv.unit AS item_unit, p.name AS program_name,
                            b.full_name AS beneficiary_name, st.full_name AS staff_name
                     FROM public.ngo_inventory_movements m
                     JOIN public.ngo_inventory_items inv ON inv.id = m.item_id
                     LEFT JOIN public.ngo_programs p ON p.id = m.program_id
                     LEFT JOIN public.ngo_beneficiaries b ON b.id = m.beneficiary_id
                     LEFT JOIN public.ngo_staff st ON st.id = m.staff_id
                     WHERE m.institution_id = $1 ORDER BY m.movement_date DESC, m.created_at DESC LIMIT 300`,
                    [institutionId]
                ),
            ]);

            const programs = programsRes.rows || [];
            const grants = grantsRes.rows || [];
            const disbursements = disbursementsRes.rows || [];
            const expenses = expensesRes.rows || [];
            const payroll = payrollRes.rows || [];
            const inventory = inventoryRes.rows || [];
            const beneficiaries = beneficiariesRes.rows || [];

            const totalGrantsReceived = grants.reduce((s: number, g: any) => s + Number(g.amount_kes || 0), 0);
            const totalDisbursed = disbursements
                .filter((d: any) => d.status === 'paid')
                .reduce((s: number, d: any) => s + Number(d.amount_kes || 0), 0);
            const totalExpensesPaid = expenses
                .filter((e: any) => !e.is_float_topup && e.status === 'paid')
                .reduce((s: number, e: any) => s + Number(e.amount_kes || 0), 0);
            const pettyCashIn = expenses
                .filter((e: any) => e.is_float_topup && e.payment_method === 'cash')
                .reduce((s: number, e: any) => s + Number(e.amount_kes || 0), 0);
            const pettyCashOut = expenses
                .filter((e: any) => !e.is_float_topup && e.payment_method === 'cash' && e.status === 'paid')
                .reduce((s: number, e: any) => s + Number(e.amount_kes || 0), 0);
            const totalPayrollPaid = payroll
                .filter((p: any) => p.status === 'paid')
                .reduce((s: number, p: any) => s + Number(p.net_pay_kes || 0), 0);
            const totalStoreValue = inventory.reduce(
                (s: number, i: any) => s + Number(i.qty_in_stock || 0) * Number(i.unit_value_kes || 0),
                0
            );
            const lowStockCount = inventory.filter((i: any) => Number(i.qty_in_stock || 0) <= Number(i.reorder_level || 0)).length;

            // Compute per-program utilization
            const programsWithStats = programs.map((prog: any) => {
                const disbursed = disbursements
                    .filter((d: any) => d.program_id === prog.id && d.status === 'paid')
                    .reduce((s: number, d: any) => s + Number(d.amount_kes || 0), 0);
                const exp = expenses
                    .filter((e: any) => e.program_id === prog.id && !e.is_float_topup && e.status === 'paid')
                    .reduce((s: number, e: any) => s + Number(e.amount_kes || 0), 0);
                const sal = payroll
                    .filter((pi: any) => pi.program_id === prog.id && pi.status === 'paid')
                    .reduce((s: number, pi: any) => s + Number(pi.gross_salary_kes || 0) + Number(pi.allowances_kes || 0), 0);
                const benCount = beneficiaries.filter((b: any) => b.program_id === prog.id).length;
                return {
                    ...prog,
                    disbursed_kes: disbursed,
                    expenses_kes: exp,
                    salaries_kes: sal,
                    total_spent_kes: disbursed + exp + sal,
                    beneficiary_count: benCount,
                };
            });

            return res.status(200).json({
                programs: programsWithStats,
                sponsors: sponsorsRes.rows || [],
                grants,
                beneficiaries,
                disbursements,
                expenses,
                staff: staffRes.rows || [],
                payroll,
                inventory,
                movements: movementsRes.rows || [],
                kpis: {
                    totalGrantsReceived,
                    totalDisbursed,
                    totalExpensesPaid,
                    totalPayrollPaid,
                    remainingBalance: totalGrantsReceived - (totalDisbursed + totalExpensesPaid + totalPayrollPaid),
                    pettyCashBalance: pettyCashIn - pettyCashOut,
                    totalStoreValue,
                    lowStockCount,
                    beneficiaryCounts: {
                        total: beneficiaries.length,
                        students: beneficiaries.filter((b: any) => b.beneficiary_type === 'student').length,
                        projects: beneficiaries.filter((b: any) => b.beneficiary_type === 'community_project').length,
                        groups: beneficiaries.filter((b: any) => b.beneficiary_type === 'group').length,
                        households: beneficiaries.filter((b: any) => b.beneficiary_type === 'household').length,
                    },
                },
            });
        }

        // -------------------------------------------------------------------
        // POST: Programs
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_program') {
            const b = req.body || {};
            if (!String(b.name || '').trim()) return res.status(400).json({ error: 'Program name is required.' });
            const id = nullableUuid(b.id);
            if (id) {
                const { rows } = await pool.query(
                    `UPDATE public.ngo_programs
                     SET name=$1, program_type=$2, donor_name=$3, budget_kes=$4, start_date=$5, end_date=$6, status=$7, description=$8, updated_at=NOW()
                     WHERE id=$9 AND institution_id=$10 RETURNING *`,
                    [b.name.trim(), b.programType || 'sponsorship', b.donorName || null, Number(b.budgetKes || 0), b.startDate || null, b.endDate || null, b.status || 'active', b.description || null, id, institutionId]
                );
                return res.status(200).json({ program: rows[0] });
            }
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_programs (institution_id, name, program_type, donor_name, budget_kes, start_date, end_date, status, description)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
                [institutionId, b.name.trim(), b.programType || 'sponsorship', b.donorName || null, Number(b.budgetKes || 0), b.startDate || null, b.endDate || null, b.status || 'active', b.description || null]
            );
            return res.status(200).json({ program: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Sponsors & Grants
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_sponsor') {
            const b = req.body || {};
            if (!String(b.name || '').trim()) return res.status(400).json({ error: 'Sponsor/Donor name is required.' });
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_sponsors (institution_id, name, sponsor_type, email, phone, country, total_pledged_kes, notes)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
                [institutionId, b.name.trim(), b.sponsorType || 'individual', b.email || null, b.phone || null, b.country || 'Kenya', Number(b.totalPledgedKes || 0), b.notes || null]
            );
            return res.status(200).json({ sponsor: rows[0] });
        }

        if (req.method === 'POST' && action === 'record_grant') {
            const b = req.body || {};
            const amount = Number(b.amountKes || 0);
            if (amount <= 0) return res.status(400).json({ error: 'Grant amount must be greater than 0.' });
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_grants (institution_id, sponsor_id, program_id, amount_kes, payment_method, reference_no, received_date, notes)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
                [institutionId, nullableUuid(b.sponsorId), nullableUuid(b.programId), amount, b.paymentMethod || 'bank', b.referenceNo || null, b.receivedDate || new Date().toISOString().slice(0, 10), b.notes || null]
            );
            return res.status(200).json({ grant: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Beneficiaries (Students, Community Projects, Groups, Households)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_beneficiary') {
            const b = req.body || {};
            if (!String(b.fullName || '').trim()) return res.status(400).json({ error: 'Beneficiary name is required.' });
            const id = nullableUuid(b.id);
            const meta = b.metadata && typeof b.metadata === 'object' ? b.metadata : {};
            if (id) {
                const { rows } = await pool.query(
                    `UPDATE public.ngo_beneficiaries
                     SET program_id=$1, sponsor_id=$2, beneficiary_type=$3, full_name=$4, phone=$5, location=$6, status=$7, metadata=$8::jsonb, updated_at=NOW()
                     WHERE id=$9 AND institution_id=$10 RETURNING *`,
                    [nullableUuid(b.programId), nullableUuid(b.sponsorId), b.beneficiaryType || 'student', b.fullName.trim(), b.phone || null, b.location || null, b.status || 'active', JSON.stringify(meta), id, institutionId]
                );
                return res.status(200).json({ beneficiary: rows[0] });
            }
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_beneficiaries (institution_id, program_id, sponsor_id, beneficiary_type, full_name, phone, location, status, metadata)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) RETURNING *`,
                [institutionId, nullableUuid(b.programId), nullableUuid(b.sponsorId), b.beneficiaryType || 'student', b.fullName.trim(), b.phone || null, b.location || null, b.status || 'active', JSON.stringify(meta)]
            );
            return res.status(200).json({ beneficiary: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Disbursements (Beneficiary Payouts)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_disbursement') {
            const b = req.body || {};
            const amount = Number(b.amountKes || 0);
            if (amount <= 0) return res.status(400).json({ error: 'Disbursement amount must be greater than 0.' });
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_disbursements
                    (institution_id, program_id, beneficiary_id, disbursement_type, amount_kes, payment_method, payment_ref, recipient_account, academic_term, status, notes, disbursed_date, created_by)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
                [
                    institutionId,
                    nullableUuid(b.programId),
                    nullableUuid(b.beneficiaryId),
                    b.disbursementType || 'school_fees',
                    amount,
                    b.paymentMethod || 'mpesa',
                    b.paymentRef || null,
                    b.recipientAccount || null,
                    b.academicTerm || null,
                    b.status || 'pending',
                    b.notes || null,
                    b.disbursedDate || new Date().toISOString().slice(0, 10),
                    b.createdBy || null,
                ]
            );
            return res.status(200).json({ disbursement: rows[0] });
        }

        if (req.method === 'POST' && action === 'update_disbursement_status') {
            const { id, status, paymentRef, approvedBy } = req.body || {};
            if (!nullableUuid(id) || !['pending', 'approved', 'paid', 'rejected'].includes(String(status))) {
                return res.status(400).json({ error: 'Valid id and status are required.' });
            }
            const { rows } = await pool.query(
                `UPDATE public.ngo_disbursements
                 SET status=$1, payment_ref=COALESCE(NULLIF($2, ''), payment_ref), approved_by=COALESCE($3, approved_by), updated_at=NOW()
                 WHERE id=$4 AND institution_id=$5 RETURNING *`,
                [status, String(paymentRef || '').trim(), approvedBy || null, id, institutionId]
            );
            return res.status(200).json({ disbursement: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Cash & Operating Expenses (Petty Cash + Vouchers)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_expense') {
            const b = req.body || {};
            const amount = Number(b.amountKes || 0);
            if (amount <= 0 || !String(b.description || '').trim()) {
                return res.status(400).json({ error: 'Description and valid amount are required.' });
            }
            const isFloatTopup = Boolean(b.isFloatTopup);
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_expenses
                    (institution_id, program_id, category, description, amount_kes, payment_method, voucher_no, payee_name, is_float_topup, status, expense_date, recorded_by)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
                [
                    institutionId,
                    nullableUuid(b.programId),
                    isFloatTopup ? 'petty_cash_float' : (b.category || 'field_transport'),
                    b.description.trim(),
                    amount,
                    b.paymentMethod || 'cash',
                    b.voucherNo || null,
                    b.payeeName || null,
                    isFloatTopup,
                    isFloatTopup ? 'paid' : (b.status || 'paid'),
                    b.expenseDate || new Date().toISOString().slice(0, 10),
                    b.recordedBy || null,
                ]
            );
            return res.status(200).json({ expense: rows[0] });
        }

        if (req.method === 'POST' && action === 'update_expense_status') {
            const { id, status, approvedBy } = req.body || {};
            if (!nullableUuid(id) || !['pending', 'approved', 'paid', 'rejected'].includes(String(status))) {
                return res.status(400).json({ error: 'Valid id and status are required.' });
            }
            const { rows } = await pool.query(
                `UPDATE public.ngo_expenses SET status=$1, approved_by=COALESCE($2, approved_by), updated_at=NOW()
                 WHERE id=$3 AND institution_id=$4 RETURNING *`,
                [status, approvedBy || null, id, institutionId]
            );
            return res.status(200).json({ expense: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Staff & Monthly Payroll
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_staff') {
            const b = req.body || {};
            if (!String(b.fullName || '').trim()) return res.status(400).json({ error: 'Staff name is required.' });
            const id = nullableUuid(b.id);
            if (id) {
                const { rows } = await pool.query(
                    `UPDATE public.ngo_staff
                     SET program_id=$1, full_name=$2, role_title=$3, employment_type=$4, phone=$5, mpesa_number=$6,
                         bank_account=$7, kra_pin=$8, nssf_no=$9, shif_no=$10, gross_salary_kes=$11, default_allowance_kes=$12, status=$13, updated_at=NOW()
                     WHERE id=$14 AND institution_id=$15 RETURNING *`,
                    [
                        nullableUuid(b.programId), b.fullName.trim(), b.roleTitle || 'Program Officer', b.employmentType || 'full_time',
                        b.phone || null, b.mpesaNumber || b.phone || null, b.bankAccount || null, b.kraPin || null,
                        b.nssfNo || null, b.shifNo || null, Number(b.grossSalaryKes || 0), Number(b.defaultAllowanceKes || 0),
                        b.status || 'active', id, institutionId,
                    ]
                );
                return res.status(200).json({ staff: rows[0] });
            }
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_staff
                    (institution_id, program_id, full_name, role_title, employment_type, phone, mpesa_number, bank_account, kra_pin, nssf_no, shif_no, gross_salary_kes, default_allowance_kes, status)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
                [
                    institutionId, nullableUuid(b.programId), b.fullName.trim(), b.roleTitle || 'Program Officer', b.employmentType || 'full_time',
                    b.phone || null, b.mpesaNumber || b.phone || null, b.bankAccount || null, b.kraPin || null,
                    b.nssfNo || null, b.shifNo || null, Number(b.grossSalaryKes || 0), Number(b.defaultAllowanceKes || 0),
                    b.status || 'active',
                ]
            );
            return res.status(200).json({ staff: rows[0] });
        }

        if (req.method === 'POST' && action === 'generate_payroll') {
            const payMonth = String(req.body?.payMonth || new Date().toISOString().slice(0, 7)).slice(0, 7);
            const staffRes = await pool.query(
                `SELECT * FROM public.ngo_staff WHERE institution_id = $1 AND status = 'active'`,
                [institutionId]
            );
            let generated = 0;
            for (const st of staffRes.rows || []) {
                const gross = Number(st.gross_salary_kes || 0);
                const allow = Number(st.default_allowance_kes || 0);
                const calc = computeKenyaStatutory(gross, allow, st.employment_type || 'full_time', 0);
                const ins = await pool.query(
                    `INSERT INTO public.ngo_payroll_items
                        (institution_id, staff_id, program_id, pay_month, gross_salary_kes, allowances_kes, paye_kes, nssf_kes, shif_kes, housing_levy_kes, other_deductions_kes, net_pay_kes, status)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,0,$11,'draft')
                     ON CONFLICT (institution_id, staff_id, pay_month) DO NOTHING
                     RETURNING id`,
                    [institutionId, st.id, st.program_id || null, payMonth, gross, allow, calc.paye, calc.nssf, calc.shif, calc.housingLevy, calc.netPay]
                );
                if (ins.rows.length) generated++;
            }
            return res.status(200).json({ ok: true, payMonth, generated });
        }

        if (req.method === 'POST' && action === 'mark_payroll_status') {
            const { id, status, paymentMethod, paymentRef } = req.body || {};
            if (!nullableUuid(id) || !['draft', 'approved', 'paid'].includes(String(status))) {
                return res.status(400).json({ error: 'Valid payroll item id and status required.' });
            }
            const { rows } = await pool.query(
                `UPDATE public.ngo_payroll_items
                 SET status=$1,
                     payment_method=COALESCE(NULLIF($2, ''), payment_method),
                     payment_ref=COALESCE(NULLIF($3, ''), payment_ref),
                     paid_at=CASE WHEN $1 = 'paid' THEN COALESCE(paid_at, NOW()) ELSE paid_at END,
                     updated_at=NOW()
                 WHERE id=$4 AND institution_id=$5 RETURNING *`,
                [status, String(paymentMethod || ''), String(paymentRef || '').trim(), id, institutionId]
            );
            return res.status(200).json({ item: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Inventory & Relief Store
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_inventory_item') {
            const b = req.body || {};
            if (!String(b.name || '').trim()) return res.status(400).json({ error: 'Item name is required.' });
            const id = nullableUuid(b.id);
            if (id) {
                const { rows } = await pool.query(
                    `UPDATE public.ngo_inventory_items
                     SET program_id=$1, sku=$2, name=$3, category=$4, unit=$5, reorder_level=$6, unit_value_kes=$7, location=$8, notes=$9, updated_at=NOW()
                     WHERE id=$10 AND institution_id=$11 RETURNING *`,
                    [nullableUuid(b.programId), b.sku || null, b.name.trim(), b.category || 'school_supplies', b.unit || 'Pcs', Number(b.reorderLevel || 10), Number(b.unitValueKes || 0), b.location || 'Main Store', b.notes || null, id, institutionId]
                );
                return res.status(200).json({ item: rows[0] });
            }
            const initQty = Math.max(0, Number(b.qtyInStock || 0));
            const { rows } = await pool.query(
                `INSERT INTO public.ngo_inventory_items
                    (institution_id, program_id, sku, name, category, unit, qty_in_stock, reorder_level, unit_value_kes, location, notes)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
                [institutionId, nullableUuid(b.programId), b.sku || null, b.name.trim(), b.category || 'school_supplies', b.unit || 'Pcs', initQty, Number(b.reorderLevel || 10), Number(b.unitValueKes || 0), b.location || 'Main Store', b.notes || null]
            );
            const item = rows[0];
            if (item && initQty > 0) {
                await pool.query(
                    `INSERT INTO public.ngo_inventory_movements
                        (institution_id, item_id, movement_type, quantity, unit_value_kes, program_id, source_or_recipient, notes, recorded_by)
                     VALUES ($1,$2,'stock_in',$3,$4,$5,'Opening Stock','Initial store balance',$6)`,
                    [institutionId, item.id, initQty, Number(item.unit_value_kes || 0), item.program_id || null, b.recordedBy || null]
                );
            }
            return res.status(200).json({ item });
        }

        if (req.method === 'POST' && action === 'record_inventory_movement') {
            const b = req.body || {};
            const itemId = nullableUuid(b.itemId);
            const qty = Number(b.quantity || 0);
            const mType = String(b.movementType || 'stock_in');
            if (!itemId || qty <= 0 || !['stock_in', 'distribute', 'asset_assign', 'asset_return', 'adjustment'].includes(mType)) {
                return res.status(400).json({ error: 'Valid itemId, movementType, and positive quantity are required.' });
            }

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const itemRes = await client.query(
                    `SELECT * FROM public.ngo_inventory_items WHERE id = $1 AND institution_id = $2 FOR UPDATE`,
                    [itemId, institutionId]
                );
                const item = itemRes.rows[0];
                if (!item) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Inventory item not found.' });
                }

                const isOut = mType === 'distribute' || mType === 'asset_assign';
                const currentQty = Number(item.qty_in_stock || 0);
                if (isOut && currentQty < qty) {
                    await client.query('ROLLBACK');
                    return res.status(409).json({ error: `Not enough stock. Only ${currentQty} ${item.unit} available.` });
                }

                const nextQty = isOut ? currentQty - qty : currentQty + qty;
                const unitVal = b.unitValueKes !== undefined && Number(b.unitValueKes) > 0
                    ? Number(b.unitValueKes)
                    : Number(item.unit_value_kes || 0);

                await client.query(
                    `UPDATE public.ngo_inventory_items SET qty_in_stock = $1, unit_value_kes = $2, updated_at = NOW() WHERE id = $3`,
                    [nextQty, unitVal, itemId]
                );

                const movRes = await client.query(
                    `INSERT INTO public.ngo_inventory_movements
                        (institution_id, item_id, movement_type, quantity, unit_value_kes, program_id, beneficiary_id, staff_id, source_or_recipient, reference_no, notes, movement_date, recorded_by)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
                    [
                        institutionId,
                        itemId,
                        mType,
                        qty,
                        unitVal,
                        nullableUuid(b.programId) || item.program_id || null,
                        nullableUuid(b.beneficiaryId),
                        nullableUuid(b.staffId),
                        b.sourceOrRecipient || null,
                        b.referenceNo || null,
                        b.notes || null,
                        b.movementDate || new Date().toISOString().slice(0, 10),
                        b.recordedBy || null,
                    ]
                );

                await client.query('COMMIT');
                return res.status(200).json({ ok: true, qtyInStock: nextQty, movement: movRes.rows[0] });
            } catch (err) {
                await client.query('ROLLBACK');
                throw err;
            } finally {
                client.release();
            }
        }

        return res.status(400).json({ error: `Unsupported action: ${action}` });
    } catch (err: any) {
        console.error('[api/ngo-management] Error:', err);
        return res.status(500).json({ error: err?.message || 'Internal server error' });
    }
}
