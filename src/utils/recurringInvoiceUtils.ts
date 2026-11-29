import type { RecurringInvoice, RecurringInvoiceFrequency, InvoiceItem } from '../types';

export const FREQUENCY_LABELS: Record<RecurringInvoiceFrequency, string> = {
    weekly: 'Weekly',
    biweekly: 'Every 2 Weeks',
    monthly: 'Monthly',
    quarterly: 'Quarterly (3 Months)',
    semi_annual: 'Semi-Annual (6 Months)',
    annual: 'Annual (Yearly)',
    custom_days: 'Custom Days'
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Parse a YYYY-MM-DD prefix safely into UTC date components. Falls back to today UTC.
 */
export const parseYmdParts = (ymd?: string): { y: number; m: number; d: number } => {
    const clean = String(ymd || '').trim().slice(0, 10);
    const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
        return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
    }
    const now = new Date();
    return { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1, d: now.getUTCDate() };
};

export const formatYmdParts = (y: number, m: number, d: number): string =>
    `${y}-${pad2(m)}-${pad2(d)}`;

/**
 * Add whole calendar days in UTC to a YYYY-MM-DD date string.
 */
export const addDaysToYmd = (ymd: string, days: number): string => {
    const { y, m, d } = parseYmdParts(ymd);
    const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(days || 0)));
    return formatYmdParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
};

const daysInMonthUtc = (year: number, month1Based: number): number =>
    new Date(Date.UTC(year, month1Based, 0)).getUTCDate();

/**
 * Advance YYYY-MM-DD by `monthsToAdd` months with month-end clamping and optional dayOfMonth target.
 */
const addMonthsClamped = (
    ymd: string,
    monthsToAdd: number,
    dayOfMonth?: number | 'last' | string | null
): string => {
    const { y, m, d } = parseYmdParts(ymd);
    const totalMonths = y * 12 + (m - 1) + monthsToAdd;
    const nextY = Math.floor(totalMonths / 12);
    const nextM = (totalMonths % 12) + 1;
    const maxDay = daysInMonthUtc(nextY, nextM);

    let targetDay = d;
    if (dayOfMonth === 'last') {
        targetDay = maxDay;
    } else if (dayOfMonth !== undefined && dayOfMonth !== null && dayOfMonth !== '') {
        const parsedDom = Number(dayOfMonth);
        if (!isNaN(parsedDom) && parsedDom >= 1 && parsedDom <= 31) {
            targetDay = parsedDom;
        }
    }
    const clampedDay = Math.min(Math.max(1, targetDay), maxDay);
    return formatYmdParts(nextY, nextM, clampedDay);
};

/**
 * Compute the next scheduled run date given a current YYYY-MM-DD and frequency rule.
 */
export const calculateNextRunDate = (
    currentYmd: string,
    frequency: RecurringInvoiceFrequency,
    intervalCount: number = 1,
    dayOfMonth?: number | 'last' | string | null
): string => {
    const step = Math.max(1, Math.trunc(Number(intervalCount) || 1));
    switch (frequency) {
        case 'weekly':
            return addDaysToYmd(currentYmd, 7 * step);
        case 'biweekly':
            return addDaysToYmd(currentYmd, 14 * step);
        case 'custom_days':
            return addDaysToYmd(currentYmd, step);
        case 'monthly':
            return addMonthsClamped(currentYmd, 1 * step, dayOfMonth);
        case 'quarterly':
            return addMonthsClamped(currentYmd, 3 * step, dayOfMonth);
        case 'semi_annual':
            return addMonthsClamped(currentYmd, 6 * step, dayOfMonth);
        case 'annual':
            return addMonthsClamped(currentYmd, 12 * step, dayOfMonth);
        default:
            return addMonthsClamped(currentYmd, 1 * step, dayOfMonth);
    }
};

/**
 * Preview up to `count` upcoming scheduled invoice issue + due dates for a recurring profile.
 */
export const previewUpcomingRunDates = (
    params: {
        nextRunDate: string;
        frequency: RecurringInvoiceFrequency;
        intervalCount?: number;
        dayOfMonth?: number | 'last' | string | null;
        endDate?: string;
        maxOccurrences?: number;
        occurrencesGenerated?: number;
        paymentTermsDays?: number;
    },
    count: number = 3
): Array<{ issueDate: string; dueDate: string }> => {
    const out: Array<{ issueDate: string; dueDate: string }> = [];
    const terms = Math.max(0, Math.trunc(Number(params.paymentTermsDays ?? 14)));
    const maxOcc = params.maxOccurrences ? Number(params.maxOccurrences) : 0;
    const generated = Number(params.occurrencesGenerated || 0);
    const endClean = params.endDate ? String(params.endDate).trim().slice(0, 10) : '';

    let cursor = String(params.nextRunDate || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cursor)) {
        const now = new Date();
        cursor = formatYmdParts(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
    }

    for (let i = 0; i < count; i++) {
        if (maxOcc > 0 && generated + i >= maxOcc) break;
        if (endClean && cursor > endClean) break;
        out.push({
            issueDate: cursor,
            dueDate: addDaysToYmd(cursor, terms)
        });
        cursor = calculateNextRunDate(cursor, params.frequency, params.intervalCount, params.dayOfMonth);
    }
    return out;
};

const MONTH_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Replace period template placeholders (`{{month}}`, `{{month_short}}`, `{{year}}`, `{{quarter}}`, `{{period}}`, `{{date}}`).
 */
export const expandRecurringTokens = (
    text: string,
    issueDateYmd: string,
    frequency?: RecurringInvoiceFrequency
): string => {
    if (!text || typeof text !== 'string') return text || '';
    const { y, m, d } = parseYmdParts(issueDateYmd);
    const monthLong = MONTH_LONG[m - 1] || '';
    const monthShort = MONTH_SHORT[m - 1] || '';
    const qNum = Math.floor((m - 1) / 3) + 1;
    const quarter = `Q${qNum} ${y}`;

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
        .replace(/\{\{\s*date\s*\}\}/gi, formatYmdParts(y, m, d));
};

/**
 * Estimate monthly recurring revenue contribution (MRR equivalent) for a profile.
 */
export const computeRecurringMrrEquivalent = (profile: Partial<RecurringInvoice>): number => {
    const total = Number(profile.totalAmount || (profile as any).total_amount || 0);
    if (!total || total <= 0) return 0;
    const step = Math.max(1, Number(profile.intervalCount || (profile as any).interval_count || 1));
    switch (profile.frequency) {
        case 'weekly':
            return (total * 52) / (12 * step);
        case 'biweekly':
            return (total * 26) / (12 * step);
        case 'monthly':
            return total / step;
        case 'quarterly':
            return total / (3 * step);
        case 'semi_annual':
            return total / (6 * step);
        case 'annual':
            return total / (12 * step);
        case 'custom_days':
            return (total * 30) / step;
        default:
            return total;
    }
};

/**
 * Normalize a raw recurring_invoices record from API / PostgreSQL into a consistent camelCase+snake_case shape.
 */
export const normalizeRecurringProfile = (raw: any): RecurringInvoice => {
    let items: any = raw?.items;
    if (typeof items === 'string') {
        try { items = JSON.parse(items); } catch { items = []; }
    }
    if (!Array.isArray(items)) items = [];
    const normalizedItems: InvoiceItem[] = items.map((it: any) => {
        const qty = Number(it.quantity) || 1;
        const amt = Number(it.amount);
        let uPrice = Number(it.unitPrice ?? it.unit_price ?? it.rate ?? it.price);
        if (isNaN(uPrice) || uPrice <= 0) {
            uPrice = (!isNaN(amt) && qty > 0) ? amt / qty : 0;
        }
        const finalAmt = !isNaN(amt) && amt >= 0 ? amt : qty * uPrice;
        return {
            description: it.description || it.name || '',
            quantity: qty,
            unitPrice: uPrice,
            amount: finalAmt
        };
    });

    const meta = (typeof raw?.metadata === 'string')
        ? (() => { try { return JSON.parse(raw.metadata); } catch { return {}; } })()
        : (raw?.metadata || {});

    const subtotal = Number(raw?.subtotal ?? meta.subtotal ?? 0);
    const taxRate = Number(raw?.taxRate ?? raw?.tax_rate ?? meta.taxRate ?? 0);
    const taxAmount = Number(raw?.taxAmount ?? raw?.tax_amount ?? meta.taxAmount ?? 0);
    const discountAmount = Number(raw?.discountAmount ?? raw?.discount_amount ?? meta.discountAmount ?? 0);
    const totalAmount = Number(raw?.totalAmount ?? raw?.total_amount ?? meta.totalAmount ?? Math.max(0, subtotal + taxAmount - discountAmount));
    const autoIssueVal = raw?.autoIssue !== undefined
        ? Boolean(raw.autoIssue)
        : (raw?.auto_issue !== undefined ? Boolean(raw.auto_issue) : true);

    return {
        ...raw,
        id: raw?.id || raw?._id || '',
        institutionId: raw?.institutionId || raw?.institution_id || 'GLOBAL',
        profileName: raw?.profileName || raw?.profile_name || meta.profileName || 'Recurring Invoice',
        clientId: raw?.clientId || raw?.client_id || meta.clientId,
        clientName: raw?.clientName || raw?.client_name || meta.clientName || 'Corporate Client',
        clientEmail: raw?.clientEmail || raw?.client_email || meta.clientEmail || '',
        clientPhone: raw?.clientPhone || raw?.client_phone || meta.clientPhone || '',
        clientTaxPin: raw?.clientTaxPin || raw?.client_tax_pin || meta.clientTaxPin || '',
        clientAddress: raw?.clientAddress || raw?.client_address || meta.clientAddress || '',
        frequency: (raw?.frequency || 'monthly') as RecurringInvoiceFrequency,
        intervalCount: Math.max(1, Number(raw?.intervalCount ?? raw?.interval_count ?? 1) || 1),
        dayOfMonth: raw?.dayOfMonth ?? raw?.day_of_month ?? meta.dayOfMonth,
        startDate: String(raw?.startDate || raw?.start_date || '').slice(0, 10),
        nextRunDate: String(raw?.nextRunDate || raw?.next_run_date || raw?.startDate || raw?.start_date || '').slice(0, 10),
        endDate: raw?.endDate || raw?.end_date ? String(raw.endDate || raw.end_date).slice(0, 10) : '',
        maxOccurrences: raw?.maxOccurrences ?? raw?.max_occurrences ? Number(raw.maxOccurrences ?? raw.max_occurrences) : undefined,
        occurrencesGenerated: Number(raw?.occurrencesGenerated ?? raw?.occurrences_generated ?? 0),
        paymentTermsDays: Number(raw?.paymentTermsDays ?? raw?.payment_terms_days ?? 14),
        items: normalizedItems,
        subtotal,
        taxRate,
        taxAmount,
        discountAmount,
        totalAmount,
        currency: raw?.currency || 'KES',
        notes: raw?.notes || '',
        terms: raw?.terms || '',
        status: (raw?.status || 'active') as any,
        autoIssue: autoIssueVal,
        autoSendEmail: Boolean(raw?.autoSendEmail ?? raw?.auto_send_email ?? false),
        autoSendSms: Boolean(raw?.autoSendSms ?? raw?.auto_send_sms ?? false),
        autoSendWhatsapp: Boolean(raw?.autoSendWhatsapp ?? raw?.auto_send_whatsapp ?? false),
        lastRunDate: raw?.lastRunDate || raw?.last_run_date ? String(raw.lastRunDate || raw.last_run_date).slice(0, 10) : '',
        lastInvoiceId: raw?.lastInvoiceId || raw?.last_invoice_id || '',
        lastInvoiceNumber: raw?.lastInvoiceNumber || raw?.last_invoice_number || '',
        metadata: meta,
        createdAt: raw?.createdAt || raw?.created_at,
        updatedAt: raw?.updatedAt || raw?.updated_at
    };
};
