import {
    resolveFinancialYearOpeningBalance,
    parseOpeningAmt,
    type OpeningBalanceFyRef,
} from './openingBalanceUtils.ts';

export interface SemesterDateRange {
    start: number;
    end: number;
}

export interface CashBookEntry {
    date: string;
    particulars: string;
    ref: string;
    debit: number;
    credit: number;
    method: string;
}

export interface CashFlowDetail {
    desc: string;
    amount: number;
    date: string;
}

export interface CashFlowSummary {
    totalInflows: number;
    operatingOutflow: number;
    investingOutflow: number;
    financingOutflow: number;
    operatingDetails: CashFlowDetail[];
    investingDetails: CashFlowDetail[];
    financingDetails: CashFlowDetail[];
    netOperating: number;
    netInvesting: number;
    netFinancing: number;
    netCashChange: number;
}

export interface FeeRegisterRow {
    id: string;
    name: string;
    admissionNumber: string;
    class: string;
    stream: string;
    bf: number;
    totalInvoiced: number;
    t1Count: number;
    t1Amount: number;
    t2Count: number;
    t2Amount: number;
    t3Count: number;
    t3Amount: number;
    totalPaid: number;
    prepaid: number;
    arrears: number;
    netBalance: number;
}

export interface StudentInstallmentRow {
    id: string;
    name: string;
    admissionNumber: string;
    expectedFees: number;
    installments: number[];
    totals: number;
    balance: number;
    pctPaid: number;
    receipts: any[];
}

/**
 * Extracts invoice line items (`voteHeads` or `items`), safely parsing JSON strings if needed.
 */
export const getInvoiceItems = (inv: any): any[] => {
    const items = inv?.voteHeads || inv?.items;
    if (!items) return [];
    if (typeof items === 'string') {
        try {
            return JSON.parse(items) || [];
        } catch {
            return [];
        }
    }
    return Array.isArray(items) ? items : [];
};

/**
 * Sums the line-item amounts on a single invoice.
 */
export const computeInvoiceItemsTotal = (inv: any): number => {
    const items = getInvoiceItems(inv);
    let total = 0;
    for (let i = 0; i < items.length; i++) {
        total += Number(items[i]?.amount || 0);
    }
    return total;
};

/**
 * Converts semester metadata into fast numeric epoch ranges for term classification.
 */
export const buildSemesterDateRanges = (semesters: any[] | undefined): SemesterDateRange[] => {
    return (semesters || []).map((sem: any) => ({
        start: sem?.startDate ? new Date(sem.startDate).getTime() : 0,
        end: sem?.endDate ? new Date(sem.endDate).getTime() : 0,
    }));
};

/**
 * Resolves a transaction date to Term 1 (0), Term 2 (1), or Term 3 (2) using semester ranges
 * with Kenyan academic calendar-month fallback (Jan-Apr, May-Aug, Sep-Dec).
 */
export const resolveLedgerTermIndex = (
    dateStr: string,
    semRanges: SemesterDateRange[]
): 0 | 1 | 2 => {
    if (!dateStr) return 0;
    const t = new Date(dateStr).getTime();
    if (isNaN(t)) return 0;

    for (let i = 0; i < semRanges.length; i++) {
        if (semRanges[i].start && semRanges[i].end && t >= semRanges[i].start && t <= semRanges[i].end) {
            return Math.min(i, 2) as 0 | 1 | 2;
        }
    }

    const month = new Date(t).getMonth() + 1;
    if (month >= 1 && month <= 4) return 0;
    if (month >= 5 && month <= 8) return 1;
    return 2;
};

/**
 * Resolves a student's opening balance (B/F) for the active ledger period,
 * or falls back to legacy cumulative openingBalance when no period is selected.
 */
export const resolveLedgerStudentOpeningBalance = (
    student: any,
    selectedReportFy: OpeningBalanceFyRef | null | undefined
): number => {
    if (selectedReportFy) {
        return resolveFinancialYearOpeningBalance(student, selectedReportFy);
    }
    return parseOpeningAmt(student?.metadata?.openingBalance ?? 0);
};

/**
 * Builds chronologically sorted double-entry Cash Book entries from receipts (debits) and expenses (credits).
 */
export const buildCashBookEntries = (
    receipts: any[],
    expenses: any[],
    parseAmt: (v: any) => number = parseOpeningAmt
): CashBookEntry[] => {
    return [
        ...(receipts || []).map((r: any) => ({
            date: String(r.paymentDate || r.payment_date || r.createdAt || r.created_at || ''),
            particulars: `Fee Collection — ${r.studentName || r.payerName || 'Student'}`,
            ref: r.receiptNumber || r.id?.slice(-8),
            debit: parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount ?? 0),
            credit: 0,
            method: r.paymentMethod || r.method || 'Cash',
        })),
        ...(expenses || []).map((e: any) => ({
            date: String(e.date || e.expenseDate || e.expense_date || e.paymentDate || e.payment_date || e.createdAt || e.created_at || ''),
            particulars: `Expense — ${e.description || 'General Expenditure'} (${e.category || 'General'})`,
            ref: e.referenceNumber || e.reference_number || e.id?.slice(-8) || 'EXP',
            debit: 0,
            credit: parseAmt(e.amount ?? 0),
            method: e.paymentMethod || e.payment_method || 'Expense',
        })),
    ].sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
};

/**
 * Categorizes cash inflows and outflows into Operating, Investing, and Financing activities.
 */
export const computeCashFlowSummary = (
    receipts: any[],
    expenses: any[]
): CashFlowSummary => {
    const totalInflows = (receipts || []).reduce((sum: number, r: any) => sum + (r?.amountPaid || 0), 0);

    let operatingOutflow = 0;
    let investingOutflow = 0;
    let financingOutflow = 0;

    const operatingDetails: CashFlowDetail[] = [];
    const investingDetails: CashFlowDetail[] = [];
    const financingDetails: CashFlowDetail[] = [];

    (expenses || []).forEach((e: any) => {
        const category = (e?.category || '').toLowerCase();
        const desc = (e?.description || '').toLowerCase();
        const amount = e?.amount || 0;
        const date = e?.date?.split('T')[0] || '—';

        const isInvesting =
            category.includes('asset') ||
            category.includes('equipment') ||
            category.includes('computer') ||
            category.includes('construction') ||
            category.includes('building') ||
            category.includes('land') ||
            category.includes('furniture') ||
            desc.includes('asset') ||
            desc.includes('equipment') ||
            desc.includes('purchase');
        const isFinancing =
            category.includes('loan') ||
            category.includes('bank') ||
            category.includes('capital') ||
            category.includes('interest') ||
            category.includes('dividend');

        if (isInvesting) {
            investingOutflow += amount;
            investingDetails.push({ desc: e.description, amount, date });
        } else if (isFinancing) {
            financingOutflow += amount;
            financingDetails.push({ desc: e.description, amount, date });
        } else {
            operatingOutflow += amount;
            operatingDetails.push({ desc: e.description, amount, date });
        }
    });

    const netOperating = totalInflows - operatingOutflow;
    const netInvesting = -investingOutflow;
    const netFinancing = -financingOutflow;
    const netCashChange = netOperating + netInvesting + netFinancing;

    return {
        totalInflows,
        operatingOutflow,
        investingOutflow,
        financingOutflow,
        operatingDetails,
        investingDetails,
        financingDetails,
        netOperating,
        netInvesting,
        netFinancing,
        netCashChange,
    };
};

/**
 * Computes O(N + M + I) Fee Register rows with term-by-term receipt breakdowns,
 * period opening balances, arrears, and prepaid credits.
 */
export const computeFeeRegisterRows = (
    students: any[],
    receipts: any[],
    invoices: any[],
    options: {
        selectedReportFy: OpeningBalanceFyRef | null | undefined;
        semRanges: SemesterDateRange[];
        getStudentAdmNumber: (s: any) => string;
        getStudentClassName: (s: any) => string;
        getStudentStream: (s: any) => string;
    }
): FeeRegisterRow[] => {
    const {
        selectedReportFy,
        semRanges,
        getStudentAdmNumber,
        getStudentClassName,
        getStudentStream,
    } = options;

    const receiptsByStudent = new Map<string, any[]>();
    for (let i = 0; i < (receipts || []).length; i++) {
        const r = receipts[i];
        const sId = r.studentId || r.student_id;
        if (sId) {
            let list = receiptsByStudent.get(sId);
            if (!list) {
                list = [];
                receiptsByStudent.set(sId, list);
            }
            list.push(r);
        }
    }

    const invoicesByStudent = new Map<string, any[]>();
    const invoiceTotalCache = new Map<string, number>();
    for (let i = 0; i < (invoices || []).length; i++) {
        const inv = invoices[i];
        const sId = inv.studentId || inv.student_id;
        if (sId) {
            let list = invoicesByStudent.get(sId);
            if (!list) {
                list = [];
                invoicesByStudent.set(sId, list);
            }
            list.push(inv);
        }
        invoiceTotalCache.set(inv.id, computeInvoiceItemsTotal(inv));
    }

    return (students || []).map((s: any) => {
        const sRcpts = receiptsByStudent.get(s.id) || [];
        const sInvs = invoicesByStudent.get(s.id) || [];

        const bf = resolveLedgerStudentOpeningBalance(s, selectedReportFy);
        let totalInvoiced = 0;
        for (let i = 0; i < sInvs.length; i++) {
            totalInvoiced += invoiceTotalCache.get(sInvs[i].id) || 0;
        }

        let t1Amount = 0, t1Count = 0;
        let t2Amount = 0, t2Count = 0;
        let t3Amount = 0, t3Count = 0;

        for (let i = 0; i < sRcpts.length; i++) {
            const rcpt = sRcpts[i];
            const rDate = rcpt.paymentDate || rcpt.createdAt || '';
            const tIdx = resolveLedgerTermIndex(rDate, semRanges);
            const amt = Number(rcpt.amountPaid || 0);

            if (tIdx === 0) {
                t1Amount += amt;
                t1Count++;
            } else if (tIdx === 1) {
                t2Amount += amt;
                t2Count++;
            } else {
                t3Amount += amt;
                t3Count++;
            }
        }

        const totalPaid = t1Amount + t2Amount + t3Amount;
        const netBalance = (bf + totalInvoiced) - totalPaid;
        const prepaid = netBalance < 0 ? Math.abs(netBalance) : 0;
        const arrears = netBalance > 0 ? netBalance : 0;

        return {
            id: s.id,
            name: s.name,
            admissionNumber: getStudentAdmNumber(s),
            class: getStudentClassName(s),
            stream: getStudentStream(s),
            bf,
            totalInvoiced,
            t1Count,
            t1Amount,
            t2Count,
            t2Amount,
            t3Count,
            t3Amount,
            totalPaid,
            prepaid,
            arrears,
            netBalance,
        };
    });
};

/**
 * Computes per-student chronological installment columns (1..12), totals, balances,
 * and percentage paid for the Fee Installment report.
 */
export const computeStudentInstallmentRows = (
    students: any[],
    receipts: any[],
    invoices: any[],
    options: {
        selectedReportFy: OpeningBalanceFyRef | null | undefined;
        getStudentAdmNumber: (s: any) => string;
    }
): StudentInstallmentRow[] => {
    const { selectedReportFy, getStudentAdmNumber } = options;

    const receiptsByStudent = new Map<string, any[]>();
    for (let i = 0; i < (receipts || []).length; i++) {
        const r = receipts[i];
        const sId = r.studentId || r.student_id;
        if (sId) {
            let list = receiptsByStudent.get(sId);
            if (!list) {
                list = [];
                receiptsByStudent.set(sId, list);
            }
            list.push(r);
        }
    }

    const invoicesByStudent = new Map<string, any[]>();
    for (let i = 0; i < (invoices || []).length; i++) {
        const inv = invoices[i];
        const sId = inv.studentId || inv.student_id;
        if (sId) {
            let list = invoicesByStudent.get(sId);
            if (!list) {
                list = [];
                invoicesByStudent.set(sId, list);
            }
            list.push(inv);
        }
    }

    return (students || []).map((s: any) => {
        const sRcpts = [...(receiptsByStudent.get(s.id) || [])].sort((a: any, b: any) => {
            const dA = new Date(a.paymentDate || a.createdAt || 0).getTime();
            const dB = new Date(b.paymentDate || b.createdAt || 0).getTime();
            return dA - dB;
        });

        const sInvs = invoicesByStudent.get(s.id) || [];
        const bf = resolveLedgerStudentOpeningBalance(s, selectedReportFy);
        const totalInvoiced = sInvs.reduce((acc: number, inv: any) => acc + computeInvoiceItemsTotal(inv), 0);
        const expectedFees = bf + totalInvoiced;

        const installments: number[] = Array(12).fill(0);
        sRcpts.forEach((r: any, idx: number) => {
            if (idx < 12) {
                installments[idx] = r.amountPaid || 0;
            }
        });

        const totals = sRcpts.reduce((sum: number, r: any) => sum + (r.amountPaid || 0), 0);
        const balance = expectedFees - totals;
        const pctPaid = expectedFees !== 0 ? Math.round((totals / expectedFees) * 100) : 0;

        return {
            id: s.id,
            name: s.name,
            admissionNumber: getStudentAdmNumber(s),
            expectedFees,
            installments,
            totals,
            balance,
            pctPaid,
            receipts: sRcpts,
        };
    });
};
