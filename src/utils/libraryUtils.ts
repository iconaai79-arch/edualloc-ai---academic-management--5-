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

export interface GradeMatchResult {
    value: string;
    matched: boolean;
    strategy: 'empty' | 'exact' | 'alias' | 'number' | 'ambiguous' | 'unmatched';
    raw: string;
    candidates?: string[];
}

const ROMAN_MAP: Record<string, number> = {
    i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6,
    vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12,
};

const toCanonicalNumber = (token: string): number | null => {
    const clean = String(token || '').toLowerCase().replace(/(st|nd|rd|th)$/i, '').trim();
    if (/^\d+$/.test(clean)) {
        const n = parseInt(clean, 10);
        return Number.isFinite(n) ? n : null;
    }
    return ROMAN_MAP[clean] ?? null;
};

const normalizeGradeTokens = (input: string): string => {
    let s = String(input || '')
        .toLowerCase()
        .replace(/[._-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!s) return '';

    // Handle "<ordinal/num> grade|form|year|class|std" e.g. "9th grade" -> "grade 9"
    const suffixMatch = s.match(/^(\d+(?:st|nd|rd|th)?|[ivx]+)\s+(grade|form|year|class|std|standard)$/i);
    if (suffixMatch) {
        s = `${suffixMatch[2]} ${suffixMatch[1]}`;
    }

    // Expand common Kenyan & international school prefixes
    const prefixMatch = s.match(/^(g|gr|grd|gd|grade|f|fm|form|y|yr|year|std|standard|cls|class|pp|pre\s*primary)\s*(\d+(?:st|nd|rd|th)?|[ivx]+)$/i);
    if (prefixMatch) {
        const rawPrefix = prefixMatch[1].toLowerCase().replace(/\s+/g, '');
        const num = toCanonicalNumber(prefixMatch[2]);
        if (num !== null) {
            if (['g', 'gr', 'grd', 'gd', 'grade'].includes(rawPrefix)) return `grade ${num}`;
            if (['f', 'fm', 'form'].includes(rawPrefix)) return `form ${num}`;
            if (['y', 'yr', 'year'].includes(rawPrefix)) return `year ${num}`;
            if (['std', 'standard'].includes(rawPrefix)) return `standard ${num}`;
            if (['cls', 'class'].includes(rawPrefix)) return `class ${num}`;
            if (['pp', 'preprimary'].includes(rawPrefix)) return `pp ${num}`;
        }
    }

    return s.replace(/\s+/g, ' ').trim();
};

const extractMainGradeNumber = (label: string): number | null => {
    const normalized = normalizeGradeTokens(label);
    if (!normalized) return null;
    // Do not let bare numeric inputs like "1" or "2" accidentally collide with PP1 / PP2 / Playgroup
    if (/^(pp|pre\s*primary|baby|nursery|playgroup)\b/i.test(normalized)) return null;
    const m = normalized.match(/\b(\d+)\b/);
    if (!m) return null;
    return parseInt(m[1], 10);
};

/**
 * Matches free-text Excel grade cells (e.g. "9", "G9", "Grd. 9", "Grade IX", "F2")
 * against the institution's registered live grade names.
 * Avoids guessing when a bare number matches multiple live grades (e.g. both "Grade 1" and "Form 1").
 */
export const matchLiveGradeDetailed = (raw: unknown, liveGrades: string[] = []): GradeMatchResult => {
    const clean = String(raw ?? '').trim();
    if (!clean) {
        return { value: '', matched: false, strategy: 'empty', raw: '' };
    }

    const lower = clean.toLowerCase().replace(/\s+/g, ' ');
    if (lower === 'all' || lower === 'all levels' || lower === 'general' || lower === 'any') {
        return { value: 'All Levels', matched: true, strategy: 'exact', raw: clean };
    }

    const candidatesPool = Array.from(new Set((liveGrades || []).map(g => String(g || '').trim()).filter(Boolean)));
    const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

    // 1. Exact / spacing-insensitive match
    const exactMatch = candidatesPool.find(g => compact(g) === compact(clean));
    if (exactMatch) {
        return { value: exactMatch, matched: true, strategy: 'exact', raw: clean };
    }

    // 2. Prefix / abbreviation / Roman numeral normalization
    const normInput = normalizeGradeTokens(clean);
    if (normInput) {
        const aliasMatch = candidatesPool.find(g => normalizeGradeTokens(g) === normInput);
        if (aliasMatch) {
            return { value: aliasMatch, matched: true, strategy: 'alias', raw: clean };
        }
    }

    // 3. Bare number or bare Roman numeral fallback (e.g. "9", "09", "IX")
    const bareNum = toCanonicalNumber(clean);
    if (bareNum !== null) {
        const matching = candidatesPool.filter(g => {
            if (g.toLowerCase() === 'all levels') return false;
            return extractMainGradeNumber(g) === bareNum;
        });
        if (matching.length === 1) {
            return { value: matching[0], matched: true, strategy: 'number', raw: clean };
        }
        if (matching.length > 1) {
            return { value: clean, matched: false, strategy: 'ambiguous', raw: clean, candidates: matching };
        }
    }

    return { value: clean, matched: false, strategy: 'unmatched', raw: clean };
};

export const matchLiveGrade = (raw: unknown, liveGrades: string[] = []): string =>
    matchLiveGradeDetailed(raw, liveGrades).value;
