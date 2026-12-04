export interface TransportPortalSafeUpdateInput {
    parentName?: string;
    parentPhone?: string;
    secondaryPhone?: string;
    parentEmail?: string;
    pickupLandmark?: string;
    recommendedStudentName?: string;
}

export interface TransportPortalNameRecommendation {
    currentName: string;
    recommendedName: string;
    requestedAt: string;
    status: 'pending' | 'approved' | 'dismissed';
}

export interface TransportStatementLedgerEntry {
    date: string;
    description: string;
    debit: number;
    credit: number;
    balance: number;
}

export interface TransportStatementSummary {
    totalInvoiced: number;
    totalPaid: number;
    balance: number;
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

const parseAmount = (val: any): number => {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (val === null || val === undefined || val === '') return 0;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
};

/**
 * Normalizes a Kenyan (or general) phone number to its trailing 9 digits.
 * Handles 9-digit local (`725272487`), `07xx`/`01xx` (`0725272487`), `2547xx`/`+2547xx`,
 * and Excel float `.0` suffixes (`725272487.0`).
 * Returns empty string if fewer than 9 digits remain.
 */
export const normalizeKenyanPhoneLast9 = (raw?: string | number | null): string => {
    if (raw === null || raw === undefined) return '';
    const cleaned = String(raw).trim().replace(/\.0+$/, '');
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 9) return '';
    if (digits.startsWith('254') && digits.length >= 12) {
        return digits.slice(3, 12);
    }
    if (digits.startsWith('0') && digits.length >= 10) {
        return digits.slice(-9);
    }
    return digits.slice(-9);
};

/**
 * Splits multi-number phone strings (e.g. "725272487 / 0711222333") into normalized 9-digit tokens.
 */
export const extractNormalizedPhonesLast9 = (raw?: any): string[] => {
    if (raw === null || raw === undefined) return [];
    const tokens = String(raw).split(/[,;/|\n]+/);
    const out: string[] = [];
    for (const t of tokens) {
        const n = normalizeKenyanPhoneLast9(t);
        if (n && !out.includes(n)) out.push(n);
    }
    if (out.length === 0) {
        const whole = normalizeKenyanPhoneLast9(raw);
        if (whole) out.push(whole);
    }
    return out;
};

/**
 * Formats a Kenyan phone (including 9-digit DB numbers like `725272487` or `+254725272487`) into `07XXXXXXXX`.
 */
export const formatKenyanPhoneLocal = (raw?: string | number | null): string => {
    const trimmed = String(raw ?? '').trim().replace(/\.0+$/, '');
    const last9 = normalizeKenyanPhoneLast9(trimmed);
    if (last9 && (last9.startsWith('7') || last9.startsWith('1'))) {
        return `0${last9}`;
    }
    return trimmed;
};

/**
 * Formats a Kenyan phone into international `254XXXXXXXXX` format for SMS & M-Pesa STK Push.
 */
export const formatKenyanPhoneIntl = (raw?: string | number | null): string => {
    const trimmed = String(raw ?? '').trim().replace(/\.0+$/, '');
    const last9 = normalizeKenyanPhoneLast9(trimmed);
    if (last9 && (last9.startsWith('7') || last9.startsWith('1'))) {
        return `254${last9}`;
    }
    return trimmed.replace(/\D/g, '') || trimmed;
};

/**
 * Masks a phone number for safe display in OTP confirmation prompts (e.g. 0712***678).
 */
export const maskPhoneNumber = (phone: string): string => {
    const clean = String(phone || '').trim();
    if (!clean) return '***';
    const digits = clean.replace(/\D/g, '');
    if (digits.length < 7) return clean;
    if (digits.length === 12 && digits.startsWith('254')) {
        return `+254 ${digits.slice(3, 6)}***${digits.slice(-3)}`;
    }
    if (digits.length >= 9) {
        const prefix = clean.startsWith('+') ? clean.slice(0, 5) : clean.slice(0, 4);
        return `${prefix}***${digits.slice(-3)}`;
    }
    return `${clean.slice(0, 3)}***${clean.slice(-2)}`;
};

/**
 * Returns true if a student row (snake_case or camelCase + metadata) matches the parent's last-9 phone digits.
 * Supports 9-digit DB numbers (e.g. `725272487`), `725272487.0`, and multi-number fields (`725272487 / 0711...`).
 */
export const studentMatchesParentPhone = (student: any, phoneLast9: string): boolean => {
    const target = normalizeKenyanPhoneLast9(phoneLast9);
    if (!target || !student) return false;

    const meta = parseMetadataObject(student.metadata);
    const candidates = [
        student.phoneNumber,
        student.phone_number,
        student.parentPhone,
        student.parent_phone,
        student.guardianPhone,
        student.guardian_phone,
        student.parentPhone2,
        student.parent_phone2,
        student.guardianPhone2,
        student.guardian_phone2,
        student.secondaryPhone,
        student.secondary_phone,
        meta.parentPhone,
        meta.parent_phone,
        meta.guardianPhone,
        meta.guardian_phone,
        meta.fatherPhone,
        meta.father_phone,
        meta.motherPhone,
        meta.mother_phone,
        meta.emergencyPhone,
        meta.emergency_phone,
        meta.phone,
        meta.phoneNumber,
    ];

    return candidates.some(c => extractNormalizedPhonesLast9(c).includes(target));
};

/**
 * Extracts only safe guardian contact updates and pickup details, strictly preserving student.name
 * and placing any student name correction into a pending admin recommendation.
 */
export const extractSafeParentUpdatePayload = (
    student: any,
    input: TransportPortalSafeUpdateInput
): {
    studentNameLocked: string;
    parentFields: {
        parentName?: string;
        parentPhone?: string;
        guardianPhone?: string;
        secondaryPhone?: string;
        parentPhone2?: string;
    };
    metadataPatch: Record<string, any>;
    nameRecommendation: TransportPortalNameRecommendation | null;
} => {
    const s = student || {};
    const existingMeta = parseMetadataObject(s.metadata);
    const studentNameLocked = String(s.name || s.fullName || s.studentName || '').trim();

    const parentName = input.parentName?.trim() || undefined;
    const parentPhone = input.parentPhone?.trim() || undefined;
    const secondaryPhone = input.secondaryPhone?.trim() || undefined;
    const parentEmail = input.parentEmail?.trim() || undefined;
    const pickupLandmark = input.pickupLandmark?.trim() || undefined;
    const recName = input.recommendedStudentName?.trim() || '';

    const parentFields: {
        parentName?: string;
        parentPhone?: string;
        guardianPhone?: string;
        secondaryPhone?: string;
        parentPhone2?: string;
    } = {};

    if (parentName) parentFields.parentName = parentName;
    if (parentPhone) {
        parentFields.parentPhone = parentPhone;
        parentFields.guardianPhone = parentPhone;
    }
    if (secondaryPhone) {
        parentFields.secondaryPhone = secondaryPhone;
        parentFields.parentPhone2 = secondaryPhone;
    }

    let nameRecommendation: TransportPortalNameRecommendation | null = null;
    if (recName && recName.toLowerCase() !== studentNameLocked.toLowerCase()) {
        nameRecommendation = {
            currentName: studentNameLocked,
            recommendedName: recName,
            requestedAt: new Date().toISOString(),
            status: 'pending',
        };
    }

    const metadataPatch: Record<string, any> = {
        ...existingMeta,
        ...(parentName ? { parentName } : {}),
        ...(parentPhone ? { parentPhone, guardianPhone: parentPhone } : {}),
        ...(secondaryPhone ? { secondaryPhone, parentPhone2: secondaryPhone } : {}),
        ...(parentEmail ? { parentEmail } : {}),
        ...(pickupLandmark ? { pickupLandmark } : {}),
        ...(nameRecommendation ? { pendingNameRecommendation: nameRecommendation } : {}),
        lastParentPortalUpdateAt: new Date().toISOString(),
    };

    return {
        studentNameLocked,
        parentFields,
        metadataPatch,
        nameRecommendation,
    };
};

/**
 * Builds a chronological itemized financial statement ledger for a student combining opening balance,
 * school fee invoices, transport invoices (without double-counting), and receipts.
 */
export const buildStudentStatementLedger = (
    student: any,
    invoices: any[] = [],
    receipts: any[] = [],
    transportInvoices: any[] = []
): {
    entries: TransportStatementLedgerEntry[];
    summary: TransportStatementSummary;
} => {
    const s = student || {};
    const meta = parseMetadataObject(s.metadata);
    const rawEvents: Array<{ date: string; description: string; debit: number; credit: number; sortKey: number }> = [];

    const openingBal = parseAmount(
        s.openingBalance ?? s.opening_balance ?? meta.openingBalance ?? meta.opening_balance ?? 0
    );
    if (openingBal > 0) {
        const opDate = String(s.createdAt || s.created_at || new Date().toISOString()).slice(0, 10);
        rawEvents.push({
            date: opDate,
            description: 'Opening Balance Brought Forward',
            debit: round2(openingBal),
            credit: 0,
            sortKey: 0,
        });
    }

    const seenInvoiceKeys = new Set<string>();
    const activeInvoices = (invoices || []).filter(inv => {
        const st = String(inv?.status || '').toLowerCase();
        const tp = String(inv?.type || inv?.invoiceType || '').toLowerCase();
        return st !== 'cancelled' && st !== 'void' && st !== 'rejected' && tp !== 'quote' && tp !== 'quotation';
    });

    for (const inv of activeInvoices) {
        const amt = round2(parseAmount(inv.totalAmount ?? inv.total_amount ?? inv.amount));
        if (amt <= 0) continue;
        const date = String(inv.date || inv.issuedDate || inv.createdAt || inv.created_at || new Date().toISOString()).slice(0, 10);
        const invNo = inv.invoiceNumber || inv.invoice_number || '';
        const desc = inv.description || inv.title || (invNo ? `Fee Invoice (${invNo})` : 'School Fee Invoice');
        if (inv.id) seenInvoiceKeys.add(String(inv.id));
        if (inv.transportSubscriptionId || inv.transport_subscription_id) {
            seenInvoiceKeys.add(String(inv.transportSubscriptionId || inv.transport_subscription_id));
        }
        seenInvoiceKeys.add(`${desc.toLowerCase()}::${amt}`);
        rawEvents.push({
            date,
            description: desc,
            debit: amt,
            credit: 0,
            sortKey: new Date(date).getTime() || 1,
        });
    }

    for (const tInv of transportInvoices || []) {
        const st = String(tInv?.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'void' || st === 'rejected') continue;
        const amt = round2(parseAmount(tInv.finalAmount ?? tInv.final_amount ?? tInv.amount ?? tInv.baseAmount));
        if (amt <= 0) continue;
        const desc = `Transport Fee: ${tInv.routeName || tInv.route_name || 'School Bus'} (${tInv.period || tInv.billingCycle || 'Term'})`;
        if ((tInv.id && seenInvoiceKeys.has(String(tInv.id))) || seenInvoiceKeys.has(`${desc.toLowerCase()}::${amt}`)) {
            continue;
        }
        const date = String(tInv.issuedDate || tInv.issued_date || tInv.createdAt || tInv.created_at || new Date().toISOString()).slice(0, 10);
        seenInvoiceKeys.add(`${desc.toLowerCase()}::${amt}`);
        rawEvents.push({
            date,
            description: desc,
            debit: amt,
            credit: 0,
            sortKey: new Date(date).getTime() || 1,
        });
    }

    const activeReceipts = (receipts || []).filter(rec => {
        const st = String(rec?.status || '').toLowerCase();
        return st !== 'cancelled' && st !== 'void' && st !== 'reversed';
    });

    for (const rec of activeReceipts) {
        const amt = round2(parseAmount(rec.amount ?? rec.amountPaid ?? rec.amount_paid));
        if (amt <= 0) continue;
        const date = String(rec.date || rec.paidAt || rec.createdAt || rec.created_at || new Date().toISOString()).slice(0, 10);
        const method = rec.paymentMethod || rec.payment_method || 'Payment';
        const ref = rec.reference || rec.mpesaCode || rec.receiptNumber || rec.receipt_number || '';
        const desc = rec.description || `Receipt (${method}${ref ? ` - ${ref}` : ''})`;
        rawEvents.push({
            date,
            description: desc,
            debit: 0,
            credit: amt,
            sortKey: (new Date(date).getTime() || 1) + 0.5,
        });
    }

    rawEvents.sort((a, b) => a.sortKey - b.sortKey);

    let running = 0;
    let totalInvoiced = 0;
    let totalPaid = 0;

    const entries: TransportStatementLedgerEntry[] = rawEvents.map(ev => {
        totalInvoiced = round2(totalInvoiced + ev.debit);
        totalPaid = round2(totalPaid + ev.credit);
        running = round2(running + ev.debit - ev.credit);
        return {
            date: ev.date,
            description: ev.description,
            debit: ev.debit,
            credit: ev.credit,
            balance: running,
        };
    });

    return {
        entries,
        summary: {
            totalInvoiced,
            totalPaid,
            balance: round2(totalInvoiced - totalPaid),
        },
    };
};

/**
 * Builds a deterministic, human-readable uppercase short code for a school's transport link
 * (e.g., "KILIMANI-9F2A" or institution code), safe for `/t/<code>`.
 */
export const buildTransportShortCode = (
    institution?: { id?: string; name?: string; code?: string } | null
): string => {
    const rawCode = String(institution?.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (rawCode.length >= 3 && rawCode.length <= 14) {
        return rawCode;
    }

    const words = String(institution?.name || '')
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(w => w && !['SCHOOL', 'ACADEMY', 'HIGH', 'PRIMARY', 'SECONDARY', 'THE', 'OF'].includes(w));
    const prefix = (words[0] || String(institution?.name || 'SCH').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'SCH').slice(0, 8);

    const idAlnum = String(institution?.id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const suffix = idAlnum ? idAlnum.slice(-4) : '';
    return suffix ? `${prefix}-${suffix}` : prefix;
};

/**
 * Extracts a transport short code from `/t/<code>` or `/bus/<code>` URL paths.
 */
export const parseTransportShortPath = (pathname?: string): string | null => {
    const cleanPath = String(pathname || '').trim();
    const match = cleanPath.match(/^\/(?:t|bus)\/([A-Za-z0-9_-]{2,32})\/?$/i);
    return match ? decodeURIComponent(match[1]) : null;
};

const DEMO_ROUTE_NAMES = new Set([
    'route a - main corridor & kilimani',
    'route b - residential suburbs & karen',
    'route c - central shuttle & westlands',
    'route a – kilimani & hurlingham',
    'route b – langata & karen',
    'route c – westlands & spring valley',
    'route 1: nairobi cbd – westlands – school gate',
    'route 2: kilimani – kileleshwa – lavington – school gate',
    'route 3: ngong road – karen – langata – school gate',
    'route 4: thika road – kasarani – roysambu – school gate',
    'route 5: south b – south c – nairobi west – school gate',
]);

/**
 * Returns true if a route record matches one of the hardcoded demo placeholders.
 */
export const isDemoTransportRoute = (route: any): boolean => {
    if (!route || typeof route !== 'object') return false;
    const name = String(route.routeName || route.route_name || route.name || '').trim().toLowerCase();
    if (name && DEMO_ROUTE_NAMES.has(name)) return true;

    const id = String(route.routeId || route.route_id || route.id || '').trim().toLowerCase();
    const bus = String(route.bus || '').toLowerCase();
    const driver = String(route.driver || '').toLowerCase();
    if (/^route_[123]$/.test(id) && (bus.includes('kdc 992p') || bus.includes('kbb 120z') || bus.includes('kdm 441x') || driver.includes('douglas omwamba'))) {
        return true;
    }
    return false;
};

/**
 * Merges configured busRoutes and routeFeeSetting records into unified route options with fees.
 * Filters out demo placeholder routes on real institutions and prioritizes Route Tariffs when present.
 */
export const mergeTransportRoutesAndFees = (
    busRoutes: any[] = [],
    feeSettings: any[] = [],
    defaultOneWayPct = 60,
    options?: { isDemoInstitution?: boolean }
): Array<{
    routeId: string;
    routeName: string;
    termFee: number;
    monthlyFee: number;
    oneWayPercentage: number;
    currency: string;
    startPoint?: string;
    endPoint?: string;
    bus?: string;
}> => {
    const isDemoInst = Boolean(options?.isDemoInstitution);
    const cleanBusRoutes = isDemoInst ? (busRoutes || []) : (busRoutes || []).filter(r => !isDemoTransportRoute(r));
    const cleanFees = isDemoInst ? (feeSettings || []) : (feeSettings || []).filter(f => !isDemoTransportRoute(f));

    const findMatchingBusRoute = (rawFee: any) => {
        const fId = String(rawFee.routeId || rawFee.route_id || rawFee.id || '').trim().toLowerCase();
        const fName = String(rawFee.routeName || rawFee.route_name || rawFee.name || '').trim().toLowerCase();
        return cleanBusRoutes.find(br => {
            const bId = String(br?.routeId || br?.route_id || br?.id || '').trim().toLowerCase();
            const bName = String(br?.routeName || br?.route_name || br?.name || '').trim().toLowerCase();
            return (fId && bId && fId === bId) || (fName && bName && fName === bName);
        });
    };

    const byKey = new Map<string, any>();

    const upsert = (raw: any, preferFeeOverwrite: boolean) => {
        if (!raw || typeof raw !== 'object') return;
        const routeId = String(raw.routeId || raw.route_id || raw.id || '').trim();
        const routeName = String(raw.routeName || raw.route_name || raw.name || '').trim();
        if (!routeId && !routeName) return;

        const matchedBus = preferFeeOverwrite ? findMatchingBusRoute(raw) : null;
        const normId = routeId.toLowerCase();
        const normName = routeName.toLowerCase();
        const existingKey = (normId && byKey.has(`id:${normId}`))
            ? `id:${normId}`
            : Array.from(byKey.keys()).find(k => {
                const entry = byKey.get(k);
                return normName && entry?.routeName?.toLowerCase() === normName;
            });

        const key = existingKey || (normId ? `id:${normId}` : `name:${normName}`);
        const prev = byKey.get(key) || {};

        const termFee = Math.round(parseAmount(raw.termFee ?? raw.term_fee ?? raw.fee ?? raw.amount) * 100) / 100;
        const monthlyFee = Math.round(parseAmount(raw.monthlyFee ?? raw.monthly_fee) * 100) / 100;
        const oneWayPct = parseAmount(raw.oneWayPercentage ?? raw.one_way_percentage) || defaultOneWayPct || 60;

        byKey.set(key, {
            routeId: routeId || prev.routeId || key.replace(/^(id|name):/, ''),
            routeName: routeName || prev.routeName || routeId,
            termFee: preferFeeOverwrite ? (termFee > 0 ? termFee : (prev.termFee || 0)) : (prev.termFee || termFee),
            monthlyFee: preferFeeOverwrite ? (monthlyFee > 0 ? monthlyFee : (prev.monthlyFee || 0)) : (prev.monthlyFee || monthlyFee),
            oneWayPercentage: oneWayPct || prev.oneWayPercentage || defaultOneWayPct || 60,
            currency: String(raw.currency || prev.currency || 'KES'),
            startPoint: raw.startPoint || raw.start_point || matchedBus?.startPoint || matchedBus?.start_point || prev.startPoint || '',
            endPoint: raw.endPoint || raw.end_point || matchedBus?.endPoint || matchedBus?.end_point || prev.endPoint || '',
            bus: raw.bus || matchedBus?.bus || prev.bus || '',
        });
    };

    // Tariff-first: when Route Tariffs are configured, treat them as the authoritative route list
    if (cleanFees.length > 0) {
        for (const f of cleanFees) upsert(f, true);
    } else {
        for (const r of cleanBusRoutes) upsert(r, false);
    }

    return Array.from(byKey.values());
};

function parseMetadataObject(meta: any): Record<string, any> {
    if (!meta) return {};
    if (typeof meta === 'object' && !Array.isArray(meta)) return { ...meta };
    if (typeof meta === 'string') {
        try {
            const parsed = JSON.parse(meta);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
        } catch {
            return {};
        }
    }
    return {};
}

export interface TransportEnrollmentTerm {
    key: string;
    label: string;
    kind: 'current' | 'next';
    termNumber: 1 | 2 | 3;
    year: number;
}

const MONTH_NAME_TO_INDEX: Record<string, number> = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
};

/**
 * Normalizes a term key or period display string (e.g. '2026-T3', 'Term 3 · 2026', 'December 2026')
 * into canonical 'YYYY-T#' format. Returns '' if empty or unparseable.
 */
export const normalizeTransportTermKey = (raw?: string | null): string => {
    const s = String(raw || '').trim();
    if (!s) return '';

    const canonical = s.match(/^(\d{4})-T([123])$/i);
    if (canonical) return `${canonical[1]}-T${canonical[2]}`;

    const yearTerm = s.match(/(\d{4})[\s\-·,/_]*T(?:erm)?\s*([123])\b/i);
    if (yearTerm) return `${yearTerm[1]}-T${yearTerm[2]}`;

    const termYear = s.match(/\bTerm\s*([123])\b[\s\-·,/_]*(\d{4})/i);
    if (termYear) return `${termYear[2]}-T${termYear[1]}`;

    const monthYear = s.match(/\b([a-zA-Z]{3,9})\b[\s\-·,/_]*(\d{4})/);
    if (monthYear) {
        const mIdx = MONTH_NAME_TO_INDEX[monthYear[1].toLowerCase()];
        if (mIdx) {
            const termNo = mIdx <= 4 ? 1 : mIdx <= 8 ? 2 : 3;
            return `${monthYear[2]}-T${termNo}`;
        }
    }

    return '';
};

/**
 * Computes Kenyan 3-term Current Term and Following (Next) Term options.
 */
export const getDefaultTransportTerms = (now: Date = new Date()): [TransportEnrollmentTerm, TransportEnrollmentTerm] => {
    const year = now.getFullYear();
    const monthNum = now.getMonth() + 1;
    const currentTermNo: 1 | 2 | 3 = monthNum <= 4 ? 1 : monthNum <= 8 ? 2 : 3;
    const nextTermNo: 1 | 2 | 3 = currentTermNo === 1 ? 2 : currentTermNo === 2 ? 3 : 1;
    const nextYear = currentTermNo === 3 ? year + 1 : year;

    return [
        {
            key: `${year}-T${currentTermNo}`,
            label: `Term ${currentTermNo} · ${year}`,
            kind: 'current',
            termNumber: currentTermNo,
            year,
        },
        {
            key: `${nextYear}-T${nextTermNo}`,
            label: `Term ${nextTermNo} · ${nextYear}`,
            kind: 'next',
            termNumber: nextTermNo,
            year: nextYear,
        },
    ];
};

export const formatPeriodForTerm = (
    term: Pick<TransportEnrollmentTerm, 'label'>,
    billingCycle: 'term' | 'monthly'
): string => {
    return billingCycle === 'monthly' ? `${term.label} (Monthly)` : term.label;
};

/**
 * Returns true if an admission number value is empty, a placeholder, an internal ID,
 * or a synthetic auto-generated code (e.g. ADM-1000, ADM-2026-89CG, ADM-50966, UUID).
 */
export const isSyntheticPortalAdmNo = (val: any): boolean => {
    if (val === null || val === undefined) return true;
    const strVal = String(val).trim();
    if (!strVal) return true;
    const lower = strVal.toLowerCase();
    if (
        strVal === '—' ||
        strVal === '-' ||
        lower === 'n/a' ||
        lower === 'undefined' ||
        lower === 'null' ||
        lower === 'pending'
    ) {
        return true;
    }
    if (/^(usr_|user_|st_|stu_|enr_|manual_)/i.test(strVal)) {
        return true;
    }
    if (/^ADM-10\d{2,}$/i.test(strVal)) return true;
    if (/^ADM-\d{4}-[A-Za-z0-9]{4}$/i.test(strVal)) return true;
    if (/^STF-\d{4}-[A-Za-z0-9]{4}$/i.test(strVal)) return true;
    if (/^ADM-\d{5,}$/i.test(strVal)) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(strVal)) return true;
    return false;
};

const pickFirstRealAdm = (candidates: any[]): string => {
    for (const c of candidates) {
        if (c !== null && c !== undefined) {
            const s = String(c).trim();
            if (!isSyntheticPortalAdmNo(s)) return s;
        }
    }
    return '';
};

const extractAdmCandidates = (obj: any, meta: Record<string, any>): any[] => {
    if (!obj && !meta) return [];
    const o = obj || {};
    const m = meta || {};
    return [
        o.admission_number,
        o.admissionNumber,
        o.admission_no,
        o.admissionNo,
        o.adm_no,
        o.admNo,
        o.student_admission_number,
        o.studentAdmissionNumber,
        o.registration_number,
        o.registrationNumber,
        o.reg_no,
        o.regNo,
        o.custom_student_id,
        o.customStudentId,
        o.assessment_number,
        o.assessmentNumber,
        o.upi,
        o.nemis,
        m.admissionNumber,
        m.admission_number,
        m.admissionNo,
        m.admission_no,
        m.admNo,
        m.adm_no,
        m.studentAdmissionNumber,
        m.student_admission_number,
        m.registrationNumber,
        m.registration_number,
        m.regNo,
        m.reg_no,
        m.assessmentNo,
        m.assessmentNumber,
    ];
};

/**
 * Resolves the genuine admission number for a student across user record, metadata,
 * student_enrollments record, invoices, and receipts without fabricating synthetic fallbacks.
 */
export const resolvePortalStudentAdmissionNumber = (
    student: any,
    enrollment?: any,
    invoices: any[] = [],
    receipts: any[] = []
): string => {
    const s = student || {};
    const sMeta = parseMetadataObject(s.metadata);
    const e = enrollment || null;
    const eMeta = parseMetadataObject(e?.metadata);

    const fromStudent = pickFirstRealAdm(extractAdmCandidates(s, sMeta));
    if (fromStudent) return fromStudent;

    if (e) {
        const fromEnr = pickFirstRealAdm(extractAdmCandidates(e, eMeta));
        if (fromEnr) return fromEnr;
    }

    for (const inv of invoices || []) {
        const iMeta = parseMetadataObject(inv?.metadata);
        const fromInv = pickFirstRealAdm(extractAdmCandidates(inv, iMeta));
        if (fromInv) return fromInv;
    }

    for (const rec of receipts || []) {
        const rMeta = parseMetadataObject(rec?.metadata);
        const fromRec = pickFirstRealAdm(extractAdmCandidates(rec, rMeta));
        if (fromRec) return fromRec;
    }

    const fromStaffId = pickFirstRealAdm([
        s.staff_id,
        s.staffId,
        sMeta.staffId,
        sMeta.staff_id,
        e?.staff_id,
        e?.staffId,
        eMeta.staffId,
        eMeta.staff_id,
    ]);
    return fromStaffId || '';
};

const isPlaceholderClass = (val: any): boolean => {
    if (val === null || val === undefined) return true;
    const str = String(val).trim();
    if (!str) return true;
    const lower = str.toLowerCase();
    return (
        str === '—' ||
        str === '-' ||
        lower === 'n/a' ||
        lower === 'unclassified' ||
        lower === 'undefined' ||
        lower === 'null' ||
        lower === 'transport enrolment' ||
        lower === 'new enrolment'
    );
};

const pickFirstClass = (candidates: any[]): string => {
    for (const c of candidates) {
        if (!isPlaceholderClass(c)) {
            return String(c).trim();
        }
    }
    return '';
};

const extractClassCandidates = (obj: any, meta: Record<string, any>, includeCourse = true): any[] => {
    const o = obj || {};
    const m = meta || {};
    return [
        o.class_name,
        o.className,
        o.student_class,
        o.studentClass,
        o.grade_level,
        o.gradeLevel,
        o.class_level,
        o.classLevel,
        o.class,
        o.grade,
        o.form,
        o.academic_level,
        o.academicLevel,
        o.course_name,
        o.courseName,
        ...(includeCourse ? [o.course] : []),
        m.className,
        m.class_name,
        m.studentClass,
        m.student_class,
        m.gradeLevel,
        m.grade_level,
        m.classLevel,
        m.class_level,
        m.class,
        m.grade,
        m.form,
        m.academicLevel,
        m.academic_level,
        m.courseName,
        m.course_name,
        ...(includeCourse ? [m.course] : []),
    ];
};

/**
 * Resolves the genuine class (and optional stream) for a student across user record,
 * student_enrollments, courses lookup, and student invoices.
 */
export const resolvePortalStudentClassName = (
    student: any,
    enrollment?: any,
    courses: any[] = [],
    invoices: any[] = []
): string => {
    const s = student || {};
    const sMeta = parseMetadataObject(s.metadata);
    const e = enrollment || null;
    const eMeta = parseMetadataObject(e?.metadata);

    let resolvedClass =
        pickFirstClass(extractClassCandidates(s, sMeta, true)) ||
        (e ? pickFirstClass(extractClassCandidates(e, eMeta, true)) : '');

    if (!resolvedClass && Array.isArray(courses) && courses.length > 0) {
        const courseIds = [
            s.course_id,
            s.courseId,
            s.class_id,
            s.classId,
            sMeta.courseId,
            sMeta.course_id,
            sMeta.classId,
            sMeta.class_id,
            e?.course_id,
            e?.courseId,
            e?.class_id,
            e?.classId,
            eMeta.courseId,
            eMeta.course_id,
            eMeta.classId,
            eMeta.class_id,
        ]
            .map(v => (v === null || v === undefined ? '' : String(v).trim()))
            .filter(Boolean);

        for (const cid of courseIds) {
            const matchedCourse = courses.find(
                c => c && (String(c.id || '').trim() === cid || String(c.code || '').trim() === cid)
            );
            if (matchedCourse) {
                const cName = String(matchedCourse.name || matchedCourse.title || matchedCourse.code || '').trim();
                if (!isPlaceholderClass(cName)) {
                    resolvedClass = cName;
                    break;
                }
            }
        }

        if (!resolvedClass) {
            const levelIds = [
                s.level_id,
                s.levelId,
                s.course_level_id,
                s.courseLevelId,
                sMeta.levelId,
                sMeta.level_id,
                sMeta.courseLevelId,
                sMeta.course_level_id,
                e?.level_id,
                e?.levelId,
                e?.course_level_id,
                e?.courseLevelId,
                eMeta.levelId,
                eMeta.level_id,
                eMeta.courseLevelId,
                eMeta.course_level_id,
            ]
                .map(v => (v === null || v === undefined ? '' : String(v).trim()))
                .filter(Boolean);

            for (const lid of levelIds) {
                for (const c of courses) {
                    const levels = Array.isArray(c?.levels) ? c.levels : [];
                    const lvl = levels.find(
                        (l: any) => l && (String(l.id || '').trim() === lid || String(l.name || '').trim() === lid)
                    );
                    if (lvl) {
                        const cName = String(c.name || c.title || c.code || '').trim();
                        const lName = String(lvl.name || '').trim();
                        if (!isPlaceholderClass(cName) && !isPlaceholderClass(lName) && lName.toLowerCase() !== cName.toLowerCase()) {
                            resolvedClass = `${cName} ${lName}`;
                        } else if (!isPlaceholderClass(cName)) {
                            resolvedClass = cName;
                        } else if (!isPlaceholderClass(lName)) {
                            resolvedClass = lName;
                        }
                        if (resolvedClass) break;
                    }
                }
                if (resolvedClass) break;
            }
        }
    }

    if (!resolvedClass) {
        for (const inv of invoices || []) {
            const iMeta = parseMetadataObject(inv?.metadata);
            const fromInv = pickFirstClass(extractClassCandidates(inv, iMeta, false));
            if (fromInv) {
                resolvedClass = fromInv;
                break;
            }
        }
    }

    if (!resolvedClass) return '';

    const streamRaw = [
        s.stream,
        s.stream_name,
        s.streamName,
        sMeta.stream,
        sMeta.streamName,
        sMeta.stream_name,
        e?.stream,
        e?.stream_name,
        e?.streamName,
        eMeta.stream,
        eMeta.streamName,
        eMeta.stream_name,
    ].find(v => {
        if (v === null || v === undefined) return false;
        const sv = String(v).trim();
        const sl = sv.toLowerCase();
        return Boolean(sv && sv !== '—' && sv !== '-' && sl !== 'n/a' && sl !== 'unassigned' && sl !== 'null' && sl !== 'undefined');
    });

    if (streamRaw) {
        const streamStr = String(streamRaw).trim();
        const normCls = resolvedClass.toLowerCase();
        const normStream = streamStr.toLowerCase();
        if (!normCls.endsWith(` ${normStream}`) && normCls !== normStream && !normCls.includes(`(${normStream})`)) {
            return `${resolvedClass} ${streamStr}`;
        }
    }

    return resolvedClass;
};
