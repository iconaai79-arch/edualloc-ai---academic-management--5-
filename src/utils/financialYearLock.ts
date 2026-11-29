export interface FinancialYearPeriod {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    status: 'Active' | 'Closed' | 'Draft' | 'Archived';
    isConfigured?: boolean;
}

/**
 * Normalizes a date input (ISO timestamp, YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, or Date-parseable string)
 * into a canonical YYYY-MM-DD string, or empty string if unparseable.
 */
export const normalizeToIsoDate = (raw: any): string => {
    if (!raw) return '';
    if (raw instanceof Date) {
        return isNaN(raw.getTime()) ? '' : raw.toISOString().slice(0, 10);
    }
    const s = String(raw).trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

    // Handle Kenyan / UK DMY format e.g. 25/11/2025 or 25-11-2025
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[\sT].*)?$/);
    if (dmy) {
        const dayNum = Number(dmy[1]);
        const monthNum = Number(dmy[2]);
        const yearNum = Number(dmy[3]);
        if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
            return `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        }
    }

    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().slice(0, 10);
    }
    return '';
};

/**
 * Determines whether a user is authorized to override a Closed Financial Year lock
 * (with explicit confirmation and audit trail logging).
 */
export const isAuthorizedFyOverrideUser = (user: any): boolean => {
    const role = String(user?.role || '').trim().toLowerCase();
    if (!role) return false;
    const overrideKeywords = ['super', 'admin', 'director', 'principal', 'proprietor', 'owner', 'bursar_admin'];
    return overrideKeywords.some(k => role.includes(k));
};

/**
 * Finds the first Closed or Archived Financial Year period containing the supplied date.
 */
export const findClosedFyForDate = (
    rawDate: any,
    closedPeriods: FinancialYearPeriod[] = []
): FinancialYearPeriod | null => {
    if (!closedPeriods || closedPeriods.length === 0) return null;
    const iso = normalizeToIsoDate(rawDate);
    if (!iso) return null;

    for (const p of closedPeriods) {
        if (p.status !== 'Closed' && p.status !== 'Archived') continue;
        if (!p.startDate || !p.endDate) continue;
        if (iso >= p.startDate && iso <= p.endDate) {
            return p;
        }
    }
    return null;
};

/**
 * Guards a single-date financial posting against Closed/Archived Financial Year periods.
 */
export const checkSingleDateClosedFyGuard = (
    rawDate: any,
    closedPeriods: FinancialYearPeriod[] = [],
    currentUser: any,
    actionLabel: string
): { allowed: boolean; overridden: boolean; closedFy: FinancialYearPeriod | null } => {
    const closedFy = findClosedFyForDate(rawDate, closedPeriods);
    if (!closedFy) {
        return { allowed: true, overridden: false, closedFy: null };
    }

    const iso = normalizeToIsoDate(rawDate) || String(rawDate || '');
    if (isAuthorizedFyOverrideUser(currentUser)) {
        const confirmed = window.confirm(
            `CLOSED FINANCIAL YEAR LOCK\n\n` +
            `The date "${iso}" falls within "${closedFy.name}" (${closedFy.startDate} to ${closedFy.endDate}), which is marked as ${closedFy.status.toUpperCase()}.\n\n` +
            `As an authorized Administrator/Director, do you want to OVERRIDE this lock to ${actionLabel}?\n\n` +
            `Note: This override will be permanently recorded in the Finance Audit Trail.`
        );
        return { allowed: confirmed, overridden: confirmed, closedFy };
    }

    window.alert(
        `CLOSED FINANCIAL YEAR LOCKED\n\n` +
        `Cannot ${actionLabel} dated "${iso}" because "${closedFy.name}" (${closedFy.startDate} to ${closedFy.endDate}) is ${closedFy.status}.\n\n` +
        `Ask a Principal, Director, or System Administrator to reopen the period in Fiscal Settings → Financial Year or authorize an override.`
    );
    return { allowed: false, overridden: false, closedFy };
};
