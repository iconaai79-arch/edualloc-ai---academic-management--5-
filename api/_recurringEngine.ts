import { randomUUID } from 'crypto';

const pad2 = (n: number) => String(n).padStart(2, '0');

export const getTodayYmdServer = (): string => {
    const now = new Date();
    return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(now.getUTCDate())}`;
};

const parseYmd = (ymd?: string): { y: number; m: number; d: number } => {
    const clean = String(ymd || '').trim().slice(0, 10);
    const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
    const now = new Date();
    return { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1, d: now.getUTCDate() };
};

export const addDaysYmdServer = (ymd: string, days: number): string => {
    const { y, m, d } = parseYmd(ymd);
    const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(days || 0)));
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

const addMonthsClampedServer = (
    ymd: string,
    monthsToAdd: number,
    dayOfMonth?: number | string | null
): string => {
    const { y, m, d } = parseYmd(ymd);
    const totalMonths = y * 12 + (m - 1) + monthsToAdd;
    const nextY = Math.floor(totalMonths / 12);
    const nextM = (totalMonths % 12) + 1;
    const maxDay = new Date(Date.UTC(nextY, nextM, 0)).getUTCDate();

    let targetDay = d;
    if (dayOfMonth === 'last') {
        targetDay = maxDay;
    } else if (dayOfMonth !== undefined && dayOfMonth !== null && String(dayOfMonth).trim() !== '') {
        const parsedDom = Number(dayOfMonth);
        if (!isNaN(parsedDom) && parsedDom >= 1 && parsedDom <= 31) {
            targetDay = parsedDom;
        }
    }
    const clampedDay = Math.min(Math.max(1, targetDay), maxDay);
    return `${nextY}-${pad2(nextM)}-${pad2(clampedDay)}`;
};

export const calculateNextRunDateServer = (
    currentYmd: string,
    frequency: string,
    intervalCount: number = 1,
    dayOfMonth?: number | string | null
): string => {
    const step = Math.max(1, Math.trunc(Number(intervalCount) || 1));
    switch (frequency) {
        case 'weekly':
            return addDaysYmdServer(currentYmd, 7 * step);
        case 'biweekly':
            return addDaysYmdServer(currentYmd, 14 * step);
        case 'custom_days':
            return addDaysYmdServer(currentYmd, step);
        case 'monthly':
            return addMonthsClampedServer(currentYmd, 1 * step, dayOfMonth);
        case 'quarterly':
            return addMonthsClampedServer(currentYmd, 3 * step, dayOfMonth);
        case 'semi_annual':
            return addMonthsClampedServer(currentYmd, 6 * step, dayOfMonth);
        case 'annual':
            return addMonthsClampedServer(currentYmd, 12 * step, dayOfMonth);
        default:
            return addMonthsClampedServer(currentYmd, 1 * step, dayOfMonth);
    }
};

const MONTH_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const expandRecurringTokensServer = (
    text: string,
    issueDateYmd: string,
    frequency?: string
): string => {
    if (!text || typeof text !== 'string') return text || '';
    const { y, m, d } = parseYmd(issueDateYmd);
    const monthLong = MONTH_LONG[m - 1] || '';
    const monthShort = MONTH_SHORT[m - 1] || '';
    const quarter = `Q${Math.floor((m - 1) / 3) + 1} ${y}`;

    let period = `${monthLong} ${y}`;
    if (frequency === 'quarterly') period = quarter;
    else if (frequency === 'annual') period = String(y);
    else if (frequency === 'semi_annual') period = m <= 6 ? `H1 ${y}` : `H2 ${y}`;
    else if (frequency === 'weekly' || frequency === 'biweekly') period = `${pad2(d)} ${monthShort} ${y}`;

    return text
        .replace(/\{\{\s*month_short\s*\}\}/gi, monthShort)
        .replace(/\{\{\s*month\s*\}\}/gi, monthLong)
        .replace(/\{\{\s*year\s*\}\}/gi, String(y))
        .replace(/\{\{\s*quarter\s*\}\}/gi, quarter)
        .replace(/\{\{\s*period\s*\}\}/gi, period)
        .replace(/\{\{\s*date\s*\}\}/gi, `${y}-${pad2(m)}-${pad2(d)}`);
};

let _recurringTableEnsured = false;
let _recurringTablePromise: Promise<void> | null = null;

export const ensureRecurringInvoicesTablePg = async (pool: any): Promise<void> => {
    if (_recurringTableEnsured || !pool) return;
    if (_recurringTablePromise) return _recurringTablePromise;
    _recurringTablePromise = (async () => {
        try {
            await pool.query(`
        CREATE TABLE IF NOT EXISTS public.recurring_invoices (
            id TEXT PRIMARY KEY,
            institution_id TEXT DEFAULT 'GLOBAL',
            profile_name TEXT,
            client_id TEXT,
            client_name TEXT,
            client_email TEXT,
            client_phone TEXT,
            client_tax_pin TEXT,
            client_address TEXT,
            frequency TEXT DEFAULT 'monthly',
            interval_count INTEGER DEFAULT 1,
            day_of_month TEXT,
            start_date TEXT,
            next_run_date TEXT,
            end_date TEXT,
            max_occurrences INTEGER,
            occurrences_generated INTEGER DEFAULT 0,
            payment_terms_days INTEGER DEFAULT 14,
            items JSONB DEFAULT '[]'::jsonb,
            subtotal NUMERIC DEFAULT 0,
            tax_rate NUMERIC DEFAULT 0,
            tax_amount NUMERIC DEFAULT 0,
            discount_amount NUMERIC DEFAULT 0,
            total_amount NUMERIC DEFAULT 0,
            currency TEXT DEFAULT 'KES',
            notes TEXT,
            terms TEXT,
            status TEXT DEFAULT 'active',
            auto_issue BOOLEAN DEFAULT true,
            auto_send_email BOOLEAN DEFAULT false,
            auto_send_sms BOOLEAN DEFAULT false,
            auto_send_whatsapp BOOLEAN DEFAULT false,
            last_run_date TEXT,
            last_invoice_id TEXT,
            last_invoice_number TEXT,
            metadata JSONB DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS institution_id TEXT DEFAULT 'GLOBAL';
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS profile_name TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_id TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_name TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_email TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_phone TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_tax_pin TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS client_address TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS frequency TEXT DEFAULT 'monthly';
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS interval_count INTEGER DEFAULT 1;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS day_of_month TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS start_date TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS next_run_date TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS end_date TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS max_occurrences INTEGER;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS occurrences_generated INTEGER DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS payment_terms_days INTEGER DEFAULT 14;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS tax_rate NUMERIC DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS tax_amount NUMERIC DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'KES';
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS notes TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS terms TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_issue BOOLEAN DEFAULT true;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_email BOOLEAN DEFAULT false;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_sms BOOLEAN DEFAULT false;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS auto_send_whatsapp BOOLEAN DEFAULT false;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_run_date TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_invoice_id TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS last_invoice_number TEXT;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
        ALTER TABLE public.recurring_invoices ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
        CREATE INDEX IF NOT EXISTS idx_recurring_invoices_due ON public.recurring_invoices (institution_id, status, next_run_date);
            `);
            _recurringTableEnsured = true;
        } catch (err: any) {
            _recurringTableEnsured = false;
            _recurringTablePromise = null;
            console.warn('[Recurring Engine] Table ensure warning:', err?.message || err);
        }
    })();
    return _recurringTablePromise;
};

const allocateNextDocNumberServer = async (
    pool: any,
    supabase: any,
    institutionId: string,
    docType: 'invoice' | 'quote'
): Promise<string> => {
    const inst = institutionId || 'GLOBAL';
    const isGlobal = inst === 'GLOBAL';
    const defaultPrefix = docType === 'quote' ? 'QUO-' : 'INV-';
    const cleanInst = inst.replace(/^inst_/, '').trim() || 'GLOBAL';
    const nowIso = new Date().toISOString();

    if (pool) {
        try {
            const cfgRes = await pool.query(
                isGlobal
                    ? `SELECT id, prefix, next_number FROM public.finance_numbering_configs WHERE (institution_id = 'GLOBAL' OR institution_id IS NULL) AND LOWER(COALESCE(document_type, '')) = $1 ORDER BY updated_at DESC NULLS LAST LIMIT 1`
                    : `SELECT id, prefix, next_number FROM public.finance_numbering_configs WHERE institution_id IN ($1, $2, $3) AND LOWER(COALESCE(document_type, '')) = $4 ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
                isGlobal ? [docType] : [inst, cleanInst, `inst_${cleanInst}`, docType]
            );
            const row = cfgRes?.rows?.[0];
            if (row) {
                const prefix = row.prefix || defaultPrefix;
                let seq = Number(row.next_number || 1001);
                if (seq >= 1000000 || isNaN(seq)) seq = 1001;
                await pool.query(
                    `UPDATE public.finance_numbering_configs SET next_number = $1, updated_at = NOW() WHERE id = $2`,
                    [seq + 1, row.id]
                ).catch(() => {});
                return `${prefix}${seq}`;
            }

            // Fallback: check company_invoice_settings prefix and seed numbering config
            let fallbackPrefix = defaultPrefix;
            try {
                const setRes = await pool.query(
                    isGlobal
                        ? `SELECT invoice_prefix, quote_prefix FROM public.company_invoice_settings WHERE institution_id = 'GLOBAL' OR institution_id IS NULL LIMIT 1`
                        : `SELECT invoice_prefix, quote_prefix FROM public.company_invoice_settings WHERE institution_id = $1 LIMIT 1`,
                    isGlobal ? [] : [inst]
                );
                const sRow = setRes?.rows?.[0];
                if (sRow) {
                    fallbackPrefix = (docType === 'quote' ? sRow.quote_prefix : sRow.invoice_prefix) || defaultPrefix;
                }
            } catch {}

            const stableId = `num_cfg_${docType}_${cleanInst}`;
            await pool.query(
                `INSERT INTO public.finance_numbering_configs (id, institution_id, document_type, prefix, next_number, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (id) DO NOTHING`,
                [stableId, inst, docType, fallbackPrefix, 1002, nowIso]
            ).catch(() => {});
            return `${fallbackPrefix}1001`;
        } catch {}
    }

    if (supabase) {
        try {
            let q = supabase.from('finance_numbering_configs').select('id, prefix, next_number').eq('document_type', docType);
            q = isGlobal ? q.or('institution_id.eq.GLOBAL,institution_id.is.null') : q.eq('institution_id', inst);
            const { data } = await q.order('updated_at', { ascending: false }).limit(1);
            const row = data?.[0];
            if (row) {
                const prefix = row.prefix || defaultPrefix;
                let seq = Number(row.next_number || 1001);
                if (seq >= 1000000 || isNaN(seq)) seq = 1001;
                await supabase
                    .from('finance_numbering_configs')
                    .update({ next_number: seq + 1, updated_at: nowIso })
                    .eq('id', row.id);
                return `${prefix}${seq}`;
            }
        } catch {}
    }

    return `${defaultPrefix}${Date.now().toString().slice(-6)}`;
};

export interface RecurringRunOptions {
    pool?: any;
    supabase?: any;
    ensureInvoiceColsFn?: (pool: any) => Promise<void>;
    syncLegacyInvoiceColsFn?: (target: any, validCols: Set<string> | null) => void;
    institutionId?: string;
    profileId?: string;
    force?: boolean;
    allInstitutions?: boolean;
    todayYmd?: string;
}

export interface RecurringRunResult {
    generatedCount: number;
    skippedCount: number;
    invoices: any[];
    updatedProfiles: any[];
    generatedPairs: Array<{ profile: any; invoice: any }>;
}

/**
 * Generate due recurring invoices idempotently (via recurringCycleKey), advance schedule dates, and mark completed limits.
 */
export const runDueRecurringInvoicesEngine = async (
    opts: RecurringRunOptions
): Promise<RecurringRunResult> => {
    const {
        pool,
        supabase,
        ensureInvoiceColsFn,
        syncLegacyInvoiceColsFn,
        institutionId,
        profileId,
        force = false,
        allInstitutions = false,
        todayYmd = getTodayYmdServer()
    } = opts;

    const invoicesOut: any[] = [];
    const updatedProfilesOut: any[] = [];
    const generatedPairs: Array<{ profile: any; invoice: any }> = [];
    let skippedCount = 0;

    if (pool) {
        await ensureRecurringInvoicesTablePg(pool);
        if (ensureInvoiceColsFn) await ensureInvoiceColsFn(pool);

        const isGlobal = !institutionId || institutionId === 'GLOBAL';
        let querySql = '';
        let queryParams: any[] = [];

        if (profileId) {
            querySql = `SELECT * FROM public.recurring_invoices WHERE id = $1 LIMIT 1`;
            queryParams = [profileId];
        } else if (allInstitutions) {
            querySql = `SELECT * FROM public.recurring_invoices WHERE status = 'active' AND COALESCE(NULLIF(TRIM(next_run_date), ''), start_date) <= $1 ORDER BY next_run_date ASC`;
            queryParams = [todayYmd];
        } else if (isGlobal) {
            querySql = `SELECT * FROM public.recurring_invoices WHERE status = 'active' AND (institution_id IS NULL OR institution_id = 'GLOBAL') AND COALESCE(NULLIF(TRIM(next_run_date), ''), start_date) <= $1 ORDER BY next_run_date ASC`;
            queryParams = [todayYmd];
        } else {
            querySql = `SELECT * FROM public.recurring_invoices WHERE status = 'active' AND institution_id = $1 AND COALESCE(NULLIF(TRIM(next_run_date), ''), start_date) <= $2 ORDER BY next_run_date ASC`;
            queryParams = [institutionId, todayYmd];
        }

        const profRes = await pool.query(querySql, queryParams);
        const targetProfiles: any[] = profRes?.rows || [];
        if (targetProfiles.length === 0) {
            return { generatedCount: 0, skippedCount: 0, invoices: [], updatedProfiles: [], generatedPairs: [] };
        }

        let validInvCols: Set<string> | null = null;
        try {
            const colRes = await pool.query(
                `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'invoices'`
            );
            if (colRes?.rows?.length) {
                validInvCols = new Set(colRes.rows.map((r: any) => String(r.column_name)));
            }
        } catch {}

        for (const prof of targetProfiles) {
            if (!force && prof.status !== 'active') {
                skippedCount++;
                continue;
            }
            if (prof.status === 'cancelled') {
                skippedCount++;
                continue;
            }

            const issueDate = String(prof.next_run_date || prof.start_date || todayYmd).slice(0, 10);
            if (!force && issueDate > todayYmd) {
                skippedCount++;
                continue;
            }

            const cycleKey = `${prof.id}::${issueDate}`;
            const dupCheck = await pool.query(
                `SELECT id, invoice_number FROM public.invoices WHERE metadata->>'recurringCycleKey' = $1 LIMIT 1`,
                [cycleKey]
            ).catch(() => ({ rows: [] }));

            const existingOcc = Number(prof.occurrences_generated || 0);
            const nextRunAfter = calculateNextRunDateServer(
                issueDate,
                prof.frequency || 'monthly',
                Number(prof.interval_count || 1),
                prof.day_of_month
            );
            const endClean = prof.end_date ? String(prof.end_date).slice(0, 10) : '';
            const maxOcc = prof.max_occurrences ? Number(prof.max_occurrences) : 0;

            if (dupCheck?.rows && dupCheck.rows.length > 0) {
                skippedCount++;
                const nextStatus = (maxOcc > 0 && existingOcc >= maxOcc) || (endClean && nextRunAfter > endClean)
                    ? 'completed'
                    : prof.status;
                if (String(prof.next_run_date || '').slice(0, 10) === issueDate) {
                    const upDup = await pool.query(
                        `UPDATE public.recurring_invoices SET next_run_date = $1, status = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
                        [nextRunAfter, nextStatus, prof.id]
                    ).catch(() => ({ rows: [] }));
                    if (upDup?.rows?.[0]) updatedProfilesOut.push(upDup.rows[0]);
                }
                continue;
            }

            const termsDays = Math.max(0, Number(prof.payment_terms_days ?? 14));
            const dueDate = addDaysYmdServer(issueDate, termsDays);
            const autoIssue = prof.auto_issue !== false;
            const docType = autoIssue ? 'invoice' : 'quote';
            const profInstId = prof.institution_id || 'GLOBAL';
            const invoiceNumber = await allocateNextDocNumberServer(pool, supabase, profInstId, docType);

            let rawItems: any[] = [];
            if (typeof prof.items === 'string') {
                try { rawItems = JSON.parse(prof.items); } catch { rawItems = []; }
            } else if (Array.isArray(prof.items)) {
                rawItems = prof.items;
            }
            const expandedItems = rawItems.map((it: any) => ({
                description: expandRecurringTokensServer(it.description || '', issueDate, prof.frequency),
                quantity: Number(it.quantity) || 1,
                unitPrice: Number(it.unitPrice ?? it.unit_price ?? 0),
                unit_price: Number(it.unitPrice ?? it.unit_price ?? 0),
                amount: Number(it.amount) || 0
            }));

            const subtotal = Number(prof.subtotal ?? expandedItems.reduce((s, x) => s + (Number(x.amount) || 0), 0));
            const taxRate = Number(prof.tax_rate ?? 0);
            const taxAmount = Number(prof.tax_amount ?? 0);
            const discountAmount = Number(prof.discount_amount ?? 0);
            const totalAmount = Number(prof.total_amount ?? Math.max(0, subtotal + taxAmount - discountAmount));
            const expandedNotes = expandRecurringTokensServer(prof.notes || '', issueDate, prof.frequency);
            const invId = `inv_rec_${Date.now()}_${randomUUID().slice(0, 6)}`;
            const nowIso = new Date().toISOString();

            const invPayload: Record<string, any> = {
                id: invId,
                invoice_number: invoiceNumber,
                institution_id: profInstId,
                issue_date: issueDate,
                due_date: dueDate,
                items: expandedItems,
                subtotal,
                tax_rate: taxRate,
                tax_amount: taxAmount,
                discount_amount: discountAmount,
                total_amount: totalAmount,
                amount_paid: 0,
                paid_amount: 0,
                balance: totalAmount,
                status: autoIssue ? 'pending' : 'quote',
                client_id: prof.client_id || null,
                client_name: prof.client_name || 'Corporate Client',
                client_email: prof.client_email || '',
                client_phone: prof.client_phone || '',
                client_tax_pin: prof.client_tax_pin || '',
                client_address: prof.client_address || '',
                currency: prof.currency || 'KES',
                notes: expandedNotes,
                terms: prof.terms || '',
                metadata: {
                    recurringProfileId: prof.id,
                    recurringProfileName: prof.profile_name || 'Recurring Invoice',
                    recurringCycleKey: cycleKey,
                    frequency: prof.frequency,
                    invoiceNumber,
                    invoice_number: invoiceNumber,
                    issueDate,
                    issue_date: issueDate,
                    dueDate,
                    due_date: dueDate,
                    subtotal,
                    taxRate,
                    tax_rate: taxRate,
                    taxAmount,
                    tax_amount: taxAmount,
                    discountAmount,
                    discount_amount: discountAmount,
                    totalAmount,
                    total_amount: totalAmount,
                    clientId: prof.client_id || null,
                    client_id: prof.client_id || null,
                    clientName: prof.client_name || 'Corporate Client',
                    client_name: prof.client_name || 'Corporate Client',
                    clientEmail: prof.client_email || '',
                    clientPhone: prof.client_phone || '',
                    clientTaxPin: prof.client_tax_pin || '',
                    clientAddress: prof.client_address || ''
                },
                created_at: nowIso,
                updated_at: nowIso
            };

            if (syncLegacyInvoiceColsFn && validInvCols) {
                syncLegacyInvoiceColsFn(invPayload, validInvCols);
            }

            const keys = Object.keys(invPayload).filter(k =>
                /^[a-zA-Z0-9_]+$/.test(k) &&
                invPayload[k] !== undefined &&
                (!validInvCols || validInvCols.size === 0 || validInvCols.has(k))
            );
            const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
            const vals = keys.map(k => (invPayload[k] !== null && typeof invPayload[k] === 'object') ? JSON.stringify(invPayload[k]) : invPayload[k]);
            const insertSql = `INSERT INTO public.invoices (${keys.map(k => `"${k}"`).join(', ')}) VALUES (${placeholders}) RETURNING *`;
            const insertedRes = await pool.query(insertSql, vals);
            const createdInv = insertedRes?.rows?.[0] || invPayload;
            invoicesOut.push(createdInv);

            const newOcc = existingOcc + 1;
            const nextStatus = (maxOcc > 0 && newOcc >= maxOcc) || (endClean && nextRunAfter > endClean)
                ? 'completed'
                : (prof.status === 'completed' ? 'completed' : prof.status);
            const profUpRes = await pool.query(
                `UPDATE public.recurring_invoices
                 SET next_run_date = $1,
                     occurrences_generated = $2,
                     last_run_date = $3,
                     last_invoice_id = $4,
                     last_invoice_number = $5,
                     status = $6,
                     updated_at = NOW()
                 WHERE id = $7
                 RETURNING *`,
                [nextRunAfter, newOcc, issueDate, createdInv.id || invId, invoiceNumber, nextStatus, prof.id]
            );
            const updatedProf = profUpRes?.rows?.[0] || {
                ...prof,
                next_run_date: nextRunAfter,
                occurrences_generated: newOcc,
                last_run_date: issueDate,
                last_invoice_id: createdInv.id || invId,
                last_invoice_number: invoiceNumber,
                status: nextStatus
            };
            updatedProfilesOut.push(updatedProf);
            generatedPairs.push({ profile: updatedProf, invoice: createdInv });
        }

        return {
            generatedCount: invoicesOut.length,
            skippedCount,
            invoices: invoicesOut,
            updatedProfiles: updatedProfilesOut,
            generatedPairs
        };
    }

    // Supabase fallback when Direct PG pool is absent
    if (supabase) {
        const isGlobal = !institutionId || institutionId === 'GLOBAL';
        let q = supabase.from('recurring_invoices').select('*');
        if (profileId) {
            q = q.eq('id', profileId);
        } else {
            q = q.eq('status', 'active').lte('next_run_date', todayYmd);
            if (!allInstitutions) {
                q = isGlobal ? q.or('institution_id.eq.GLOBAL,institution_id.is.null') : q.eq('institution_id', institutionId);
            }
        }
        const { data: targetProfiles } = await q;
        for (const prof of (targetProfiles || [])) {
            if (!force && prof.status !== 'active') { skippedCount++; continue; }
            if (prof.status === 'cancelled') { skippedCount++; continue; }
            const issueDate = String(prof.next_run_date || prof.start_date || todayYmd).slice(0, 10);
            if (!force && issueDate > todayYmd) { skippedCount++; continue; }

            const cycleKey = `${prof.id}::${issueDate}`;
            const { data: dupRows } = await supabase
                .from('invoices')
                .select('id')
                .contains('metadata', { recurringCycleKey: cycleKey })
                .limit(1);
            if (dupRows && dupRows.length > 0) {
                skippedCount++;
                continue;
            }

            const termsDays = Math.max(0, Number(prof.payment_terms_days ?? 14));
            const dueDate = addDaysYmdServer(issueDate, termsDays);
            const autoIssue = prof.auto_issue !== false;
            const profInstId = prof.institution_id || 'GLOBAL';
            const invoiceNumber = await allocateNextDocNumberServer(null, supabase, profInstId, autoIssue ? 'invoice' : 'quote');
            const rawItems = typeof prof.items === 'string' ? JSON.parse(prof.items || '[]') : (Array.isArray(prof.items) ? prof.items : []);
            const expandedItems = rawItems.map((it: any) => ({
                description: expandRecurringTokensServer(it.description || '', issueDate, prof.frequency),
                quantity: Number(it.quantity) || 1,
                unitPrice: Number(it.unitPrice ?? it.unit_price ?? 0),
                unit_price: Number(it.unitPrice ?? it.unit_price ?? 0),
                amount: Number(it.amount) || 0
            }));
            const subtotal = Number(prof.subtotal ?? 0);
            const taxRate = Number(prof.tax_rate ?? 0);
            const taxAmount = Number(prof.tax_amount ?? 0);
            const discountAmount = Number(prof.discount_amount ?? 0);
            const totalAmount = Number(prof.total_amount ?? Math.max(0, subtotal + taxAmount - discountAmount));
            const invId = `inv_rec_${Date.now()}_${randomUUID().slice(0, 6)}`;
            const nowIso = new Date().toISOString();

            const invPayload = {
                id: invId,
                invoice_number: invoiceNumber,
                institution_id: profInstId,
                issue_date: issueDate,
                due_date: dueDate,
                items: expandedItems,
                subtotal,
                tax_rate: taxRate,
                tax_amount: taxAmount,
                discount_amount: discountAmount,
                total_amount: totalAmount,
                amount_paid: 0,
                paid_amount: 0,
                balance: totalAmount,
                status: autoIssue ? 'pending' : 'quote',
                client_id: prof.client_id || null,
                client_name: prof.client_name || 'Corporate Client',
                client_email: prof.client_email || '',
                client_phone: prof.client_phone || '',
                client_tax_pin: prof.client_tax_pin || '',
                client_address: prof.client_address || '',
                currency: prof.currency || 'KES',
                notes: expandRecurringTokensServer(prof.notes || '', issueDate, prof.frequency),
                terms: prof.terms || '',
                metadata: { recurringProfileId: prof.id, recurringCycleKey: cycleKey },
                created_at: nowIso,
                updated_at: nowIso
            };
            const { data: insRows } = await supabase.from('invoices').insert(invPayload).select();
            const createdInv = insRows?.[0] || invPayload;
            invoicesOut.push(createdInv);

            const nextRunAfter = calculateNextRunDateServer(issueDate, prof.frequency || 'monthly', Number(prof.interval_count || 1), prof.day_of_month);
            const newOcc = Number(prof.occurrences_generated || 0) + 1;
            const maxOcc = prof.max_occurrences ? Number(prof.max_occurrences) : 0;
            const endClean = prof.end_date ? String(prof.end_date).slice(0, 10) : '';
            const nextStatus = (maxOcc > 0 && newOcc >= maxOcc) || (endClean && nextRunAfter > endClean) ? 'completed' : prof.status;

            const { data: upRows } = await supabase
                .from('recurring_invoices')
                .update({
                    next_run_date: nextRunAfter,
                    occurrences_generated: newOcc,
                    last_run_date: issueDate,
                    last_invoice_id: createdInv.id || invId,
                    last_invoice_number: invoiceNumber,
                    status: nextStatus,
                    updated_at: nowIso
                })
                .eq('id', prof.id)
                .select();
            const updatedProf = upRows?.[0] || prof;
            updatedProfilesOut.push(updatedProf);
            generatedPairs.push({ profile: updatedProf, invoice: createdInv });
        }
    }

    return {
        generatedCount: invoicesOut.length,
        skippedCount,
        invoices: invoicesOut,
        updatedProfiles: updatedProfilesOut,
        generatedPairs
    };
};
