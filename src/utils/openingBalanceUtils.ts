export interface OpeningBalanceFyRef {
    id?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
}

export interface ComputedPeriodStudentBalance {
    openingBf: number;
    invoiced: number;
    paid: number;
    closingBalance: number;
}

/**
 * Parses a money value (number or formatted numeric string) safely to a finite number.
 */
export const parseOpeningAmt = (v: any): number => {
    if (typeof v === 'number') return isNaN(v) || !isFinite(v) ? 0 : v;
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isNaN(n) || !isFinite(n) ? 0 : n;
};

/**
 * Normalizes a date input into a canonical YYYY-MM-DD string, or empty string if invalid.
 */
export const toOpeningIsoDate = (raw: any): string => {
    if (!raw) return '';
    if (raw instanceof Date) {
        return isNaN(raw.getTime()) ? '' : raw.toISOString().slice(0, 10);
    }
    const s = String(raw).trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
};

/**
 * Returns true if the given start/end dates represent an exact Jan 1 – Dec 31 calendar year.
 */
export const isCalendarYearPeriod = (startDate?: string, endDate?: string): boolean => {
    if (!startDate || !endDate) return false;
    const mStart = String(startDate).trim().match(/^(\d{4})-01-01$/);
    const mEnd = String(endDate).trim().match(/^(\d{4})-12-31$/);
    return Boolean(mStart && mEnd && mStart[1] === mEnd[1]);
};

/**
 * Builds a deterministic, date-range-based key for storing Financial Year opening balances.
 */
export const getFyOpeningBalanceKey = (fy: OpeningBalanceFyRef | null | undefined): string => {
    if (!fy) return '';
    if (fy.startDate && fy.endDate) {
        return `fy:${fy.startDate}_${fy.endDate}`;
    }
    return fy.id ? String(fy.id) : '';
};

/**
 * Resolves a student's opening balance for a specific Calendar Year (Jan–Dec),
 * reading from `openingBalancesByYear` with safe legacy `openingBalance` fallback.
 */
export const resolveCalendarOpeningBalance = (student: any, calendarYear: string): number => {
    if (!student) return 0;
    const calYr = String(calendarYear || new Date().getFullYear()).trim();
    const curYrStr = String(new Date().getFullYear());
    const byYr = student?.metadata?.openingBalancesByYear || student?.metadata?.opening_balances_by_year || {};

    if (byYr && typeof byYr === 'object' && byYr[calYr] !== undefined && byYr[calYr] !== null) {
        return parseOpeningAmt(byYr[calYr]);
    }

    const legacyYear = String(student?.metadata?.openingBalanceYear || student?.metadata?.opening_balance_year || '').trim();
    if (legacyYear === calYr || calYr === curYrStr) {
        return parseOpeningAmt(
            student?.metadata?.openingBalance ??
            student?.metadata?.opening_balance ??
            student?.openingBalance ??
            student?.opening_balance ??
            0
        );
    }

    return 0;
};

/**
 * Resolves a student's opening balance for a Financial Year (e.g. Jul–Jun or Jan–Dec),
 * prioritizing the dedicated `openingBalancesByFy` namespace and falling back to
 * `openingBalancesByYear` / legacy `openingBalance` for pre-migration records.
 */
export const resolveFinancialYearOpeningBalance = (
    student: any,
    fy: OpeningBalanceFyRef | null | undefined
): number => {
    if (!student) return 0;
    if (!fy) {
        return resolveCalendarOpeningBalance(student, String(new Date().getFullYear()));
    }

    const byFy = student?.metadata?.openingBalancesByFy || student?.metadata?.opening_balances_by_fy || {};
    const byYr = student?.metadata?.openingBalancesByYear || student?.metadata?.opening_balances_by_year || {};

    const dateKey = getFyOpeningBalanceKey(fy);
    if (dateKey && byFy && typeof byFy === 'object' && byFy[dateKey] !== undefined && byFy[dateKey] !== null) {
        return parseOpeningAmt(byFy[dateKey]);
    }

    if (fy.id && byFy && typeof byFy === 'object' && byFy[fy.id] !== undefined && byFy[fy.id] !== null) {
        return parseOpeningAmt(byFy[fy.id]);
    }

    const startYear = (fy.startDate || '').slice(0, 4);
    const endYear = (fy.endDate || '').slice(0, 4);

    if (isCalendarYearPeriod(fy.startDate, fy.endDate)) {
        return resolveCalendarOpeningBalance(student, startYear || String(new Date().getFullYear()));
    }

    // Backwards-compatibility fallback for pre-migration non-calendar FYs (e.g. Jul–Jun)
    if (startYear && byYr && typeof byYr === 'object' && byYr[startYear] !== undefined && byYr[startYear] !== null) {
        return parseOpeningAmt(byYr[startYear]);
    }

    if (fy.status === 'Active') {
        if (endYear && endYear !== startYear && byYr && typeof byYr === 'object' && byYr[endYear] !== undefined && byYr[endYear] !== null) {
            return parseOpeningAmt(byYr[endYear]);
        }
        return parseOpeningAmt(
            student?.metadata?.openingBalance ??
            student?.metadata?.opening_balance ??
            student?.openingBalance ??
            student?.opening_balance ??
            0
        );
    }

    return 0;
};

/**
 * Computes opening balance, invoiced total, receipts paid, and closing balance
 * for each student within a given Calendar Year or Financial Year date range.
 */
export const computePeriodStudentBalances = (
    students: any[],
    invoices: any[],
    receipts: any[],
    period: {
        mode: 'calendar_year' | 'financial_year';
        startDate: string;
        endDate: string;
        calendarYear?: string;
        fy?: OpeningBalanceFyRef | null;
    }
): Map<string, ComputedPeriodStudentBalance> => {
    const result = new Map<string, ComputedPeriodStudentBalance>();
    const { mode, startDate, endDate, calendarYear, fy } = period;

    const inRange = (rawDate: any): boolean => {
        const iso = toOpeningIsoDate(rawDate);
        if (!iso) return false;
        return iso >= startDate && iso <= endDate;
    };

    const invByStudentId = new Map<string, number>();
    const invByAdm = new Map<string, number>();

    for (const inv of invoices || []) {
        if (!inv) continue;
        const status = String(inv.status || '').toLowerCase().trim();
        if (status === 'cancelled' || status === 'quote') continue;
        if (!inRange(inv.issueDate || inv.issue_date || inv.date || inv.createdAt || inv.created_at)) continue;

        const amt = parseOpeningAmt(inv.totalAmount ?? inv.total_amount ?? inv.amount);
        const sid = String(inv.studentId || inv.student_id || inv.userId || inv.user_id || '').trim();
        const adm = String(
            inv.admissionNumber ||
            inv.admission_number ||
            inv.studentAdmissionNumber ||
            inv.admNo ||
            inv.adm_no ||
            inv.metadata?.admissionNumber ||
            inv.metadata?.admNo ||
            ''
        ).trim().toLowerCase();

        if (sid) {
            invByStudentId.set(sid, (invByStudentId.get(sid) || 0) + amt);
        } else if (adm) {
            invByAdm.set(adm, (invByAdm.get(adm) || 0) + amt);
        }
    }

    const rcptByStudentId = new Map<string, number>();
    const rcptByAdm = new Map<string, number>();

    for (const r of receipts || []) {
        if (!r) continue;
        if (!inRange(r.paymentDate || r.payment_date || r.date || r.createdAt || r.created_at)) continue;

        const amt = parseOpeningAmt(r.amountPaid ?? r.amount_paid ?? r.amount);
        if (amt <= 0) continue;

        const sid = String(r.studentId || r.student_id || r.userId || r.user_id || '').trim();
        const adm = String(
            r.admissionNumber ||
            r.admission_number ||
            r.studentAdmissionNumber ||
            r.admNo ||
            r.adm_no ||
            r.metadata?.admissionNumber ||
            r.metadata?.admNo ||
            ''
        ).trim().toLowerCase();

        if (sid) {
            rcptByStudentId.set(sid, (rcptByStudentId.get(sid) || 0) + amt);
        } else if (adm) {
            rcptByAdm.set(adm, (rcptByAdm.get(adm) || 0) + amt);
        }
    }

    for (const s of students || []) {
        if (!s?.id) continue;
        const sid = String(s.id).trim();
        const adm = String(
            s?.admissionNumber ||
            s?.admission_number ||
            s?.metadata?.admissionNumber ||
            s?.metadata?.admission_number ||
            s?.admNo ||
            s?.registrationNumber ||
            ''
        ).trim().toLowerCase();

        const openingBf =
            mode === 'financial_year'
                ? resolveFinancialYearOpeningBalance(s, fy)
                : resolveCalendarOpeningBalance(s, calendarYear || startDate.slice(0, 4));

        const invoiced =
            (invByStudentId.get(sid) || 0) +
            (adm && !invByStudentId.has(sid) ? (invByAdm.get(adm) || 0) : 0);

        const paid =
            (rcptByStudentId.get(sid) || 0) +
            (adm && !rcptByStudentId.has(sid) ? (rcptByAdm.get(adm) || 0) : 0);

        const closingBalance = Math.round(openingBf + invoiced - paid);
        result.set(sid, { openingBf, invoiced, paid, closingBalance });
    }

    return result;
};
