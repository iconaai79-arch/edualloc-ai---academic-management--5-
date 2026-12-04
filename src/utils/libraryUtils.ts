import type { LibrarySettings } from '../types';
import { isSyntheticAdmNo, resolveRealStudentAdmNo } from './academicUtils.ts';

/**
 * Safely parses numeric fields (including PostgreSQL decimal strings like "50.00" or "KES 1,250")
 * into finite clamped numbers, preventing NaN persistence or string concatenation.
 */
export const parseLibraryNumber = (val: any, fallback: number = 0, min: number = 0): number => {
    if (typeof val === 'number') {
        if (!Number.isFinite(val)) return fallback;
        return Math.max(min, val);
    }
    if (val === null || val === undefined || val === '') return fallback;
    const cleaned = String(val).replace(/[^0-9.-]/g, '').trim();
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, parsed);
};

/**
 * Computes exact numeric settlement totals for a library fine without string concatenation
 * or negative remaining balances.
 */
export const computeFineSettlement = (
    currentPaid: any,
    fineAmount: any,
    paymentAmount: any
): { paidAmount: number; remaining: number; status: 'unpaid' | 'partially_paid' | 'paid' } => {
    const existingPaid = parseLibraryNumber(currentPaid, 0, 0);
    const totalDue = parseLibraryNumber(fineAmount, 0, 0);
    const payment = parseLibraryNumber(paymentAmount, 0, 0);

    const nextPaid = Math.round((existingPaid + payment) * 100) / 100;
    const remaining = Math.max(0, Math.round((totalDue - nextPaid) * 100) / 100);

    let status: 'unpaid' | 'partially_paid' | 'paid' = 'unpaid';
    if (totalDue === 0 || nextPaid >= totalDue - 1e-6) {
        status = 'paid';
    } else if (nextPaid > 0) {
        status = 'partially_paid';
    }

    return { paidAmount: nextPaid, remaining, status };
};

/**
 * Calculates calendar days overdue and fine amount safely (returns 0 for future or invalid dates).
 */
export const computeOverdueDaysAndFine = (
    dueDate: string | Date | undefined,
    ratePerDay: any,
    referenceDate: Date = new Date()
): { overdueDays: number; fineAmount: number; isOverdue: boolean } => {
    if (!dueDate) return { overdueDays: 0, fineAmount: 0, isOverdue: false };
    const due = dueDate instanceof Date ? new Date(dueDate.getTime()) : new Date(dueDate);
    if (Number.isNaN(due.getTime()) || Number.isNaN(referenceDate.getTime())) {
        return { overdueDays: 0, fineAmount: 0, isOverdue: false };
    }

    const refDay = Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), referenceDate.getUTCDate());
    const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
    const diffDays = Math.floor((refDay - dueDay) / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
        return { overdueDays: 0, fineAmount: 0, isOverdue: false };
    }

    const rate = parseLibraryNumber(ratePerDay, 0, 0);
    const fineAmount = Math.round(diffDays * rate * 100) / 100;
    return { overdueDays: diffDays, fineAmount, isOverdue: true };
};

/**
 * Clamps available book copies to [0, totalQuantity].
 */
export const clampAvailableCopies = (available: any, totalQuantity: any): number => {
    const total = Math.floor(parseLibraryNumber(totalQuantity, 0, 0));
    const avail = Math.floor(parseLibraryNumber(available, 0, 0));
    if (total <= 0) return Math.max(0, avail);
    return Math.min(total, Math.max(0, avail));
};

/**
 * Server-wins merge for library book catalogs: seeds local/IndexedDB cached items first
 * (scoped strictly to institutionId), then overwrites with authoritative server records
 * so stale local stock counts never override live DB availability.
 */
export const mergeServerAndCachedBooks = <
    T extends { id?: string; institution_id?: string; institutionId?: string }
>(
    serverBooks: T[],
    cachedSources: T[][],
    institutionId: string
): T[] => {
    const bookMap = new Map<string, T>();

    const belongsToInst = (item: any) => {
        if (!item || !item.id) return false;
        const itemInst = item.institution_id || item.institutionId;
        return !itemInst || !institutionId || itemInst === institutionId;
    };

    // Seed older/cached sources first so server records win later
    for (const source of cachedSources || []) {
        for (const item of source || []) {
            if (belongsToInst(item)) {
                bookMap.set(String(item.id), { ...item });
            }
        }
    }

    // Authoritative server books overwrite stale cached fields
    for (const srv of serverBooks || []) {
        if (srv && srv.id) {
            const existing = bookMap.get(String(srv.id));
            bookMap.set(String(srv.id), existing ? { ...existing, ...srv } : { ...srv });
        }
    }

    return Array.from(bookMap.values());
};

/**
 * Resolves a patron's canonical real ID (student Admission No or staff Staff ID / Employee No),
 * rejecting synthetic placeholders (ADM-1000, ADM-2026-89CG, STF-2026-89CG, usr_...) and raw UUIDs.
 */
export const resolveLibraryPatronId = (member: any, fallback: string = '—'): string => {
    if (!member) return fallback;

    const adm = resolveRealStudentAdmNo(member);
    if (adm && adm !== 'N/A' && !isSyntheticAdmNo(adm)) {
        return adm;
    }

    const staffCandidates = [
        member.staffId,
        member.staff_id,
        member.employeeNumber,
        member.employee_number,
        member.tscNumber,
        member.tsc_number,
        member.metadata?.staffId,
        member.metadata?.employeeNumber,
        member.user?.staffId,
        member.user?.employeeNumber,
    ];

    for (const cand of staffCandidates) {
        if (cand !== null && cand !== undefined) {
            const s = String(cand).trim();
            if (s && !isSyntheticAdmNo(s) && !/^stf-[a-z0-9]{4,}$/i.test(s)) {
                return s;
            }
        }
    }

    return fallback;
};

/**
 * Sanitizes LibrarySettings numeric fields before saving to PostgreSQL/localStorage.
 */
export const sanitizeLibrarySettings = (raw: any, institutionId: string): LibrarySettings => {
    return {
        ...(raw || {}),
        institutionId: raw?.institutionId || institutionId,
        overdueFinePerDay: Math.round(parseLibraryNumber(raw?.overdueFinePerDay, 0, 0) * 100) / 100,
        maxBooksPerUser: Math.floor(parseLibraryNumber(raw?.maxBooksPerUser, 3, 1)),
        reservationExpiryDays: Math.floor(parseLibraryNumber(raw?.reservationExpiryDays, 3, 1)),
        defaultLendingPeriodDays: Math.floor(parseLibraryNumber(raw?.defaultLendingPeriodDays, 14, 1)),
    };
};
