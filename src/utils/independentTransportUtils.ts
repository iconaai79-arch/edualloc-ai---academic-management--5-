export type IndependentTripPreference = 'to_school' | 'from_school' | 'both';
export type IndependentBillingCycle = 'monthly' | 'termly';
export type IndependentTripEvent = 'boarded' | 'dropped_off' | 'absent';

export function slugifyOperatorName(name: string): string {
    const base = String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'transporter';
    return base;
}

export function normalizeKenyanPhone(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('254') && digits.length === 12) return digits;
    if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
    if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
    return digits;
}

export function calculateRouteFee(
    route: { monthlyFee: number; termlyFee: number; oneWayPct?: number },
    tripPreference: IndependentTripPreference,
    billingCycle: IndependentBillingCycle
): number {
    const baseFull = billingCycle === 'termly'
        ? Math.max(0, Number(route.termlyFee || 0) || Number(route.monthlyFee || 0) * 3)
        : Math.max(0, Number(route.monthlyFee || 0));

    if (tripPreference === 'both') return Math.round(baseFull * 100) / 100;

    const pct = Number.isFinite(Number(route.oneWayPct))
        ? Math.max(0, Math.min(100, Number(route.oneWayPct)))
        : 60;
    return Math.round(baseFull * (pct / 100) * 100) / 100;
}

export function computeSeatsRemaining(capacity: number, activeSubscriptionsCount: number): number {
    return Math.max(0, Math.floor(Number(capacity || 0)) - Math.max(0, Math.floor(Number(activeSubscriptionsCount || 0))));
}

export function parseSchoolsServed(raw: string | string[]): string[] {
    const list = Array.isArray(raw) ? raw : String(raw || '').split(/[\r\n,;]+/);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of list) {
        const clean = String(item || '').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(clean);
    }
    return out;
}

export function formatBoardingSms(input: {
    operatorName: string;
    studentName: string;
    schoolName: string;
    plateNumber?: string;
    direction: 'to_school' | 'from_school';
    eventType: IndependentTripEvent;
    timeLabel?: string;
}): string {
    const time = input.timeLabel || new Date().toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
    const bus = input.plateNumber ? ` (${input.plateNumber})` : '';
    if (input.eventType === 'boarded') {
        const dest = input.direction === 'to_school' ? `heading to ${input.schoolName}` : 'heading home';
        return `${input.operatorName}: ${input.studentName} boarded${bus} at ${time}, ${dest}.`;
    }
    if (input.eventType === 'dropped_off') {
        const place = input.direction === 'to_school' ? `at ${input.schoolName}` : 'at home drop-off point';
        return `${input.operatorName}: ${input.studentName} safely dropped off ${place}${bus} at ${time}.`;
    }
    return `${input.operatorName}: ${input.studentName} marked ABSENT for the ${input.direction === 'to_school' ? 'morning' : 'evening'} trip at ${time}.`;
}

export function buildParentSignupUrl(origin: string, operatorSlug: string, routeId?: string): string {
    const cleanOrigin = String(origin || '').replace(/\/+$/, '');
    const params = new URLSearchParams();
    params.set('view', 'transport_join');
    params.set('op', operatorSlug);
    if (routeId) params.set('route', routeId);
    return `${cleanOrigin}/?${params.toString()}`;
}

export interface IndependentRouteLike {
    id: string;
    routeName: string;
    monthlyFee: number;
    termlyFee: number;
    oneWayPct?: number;
}

export interface ExistingSubscriptionKeyLike {
    routeId: string;
    studentName: string;
    parentPhone: string;
}

export interface ParsedStudentSubscriptionRow {
    rowNumber: number;
    studentName: string;
    schoolName: string;
    gradeOrClass: string;
    routeInput: string;
    routeId: string;
    routeName: string;
    parentName: string;
    parentPhone: string;
    parentEmail: string;
    pickupLandmark: string;
    dropoffLandmark: string;
    tripPreference: IndependentTripPreference;
    billingCycle: IndependentBillingCycle;
    feeAmount: number;
    status: 'active' | 'pending' | 'paused';
    isDuplicate: boolean;
    errors: string[];
}

export interface ParseStudentRowsResult {
    rows: ParsedStudentSubscriptionRow[];
    summary: {
        total: number;
        valid: number;
        invalid: number;
        duplicates: number;
    };
}

const normalizeHeaderKey = (k: string): string =>
    String(k || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

const HEADER_ALIASES = {
    studentName: ['studentname', 'student', 'learnername', 'learner', 'childname', 'child', 'pupilname', 'pupil', 'fullname', 'name'],
    schoolName: ['schoolname', 'school', 'institution', 'academy'],
    gradeOrClass: ['gradeorclass', 'grade', 'class', 'form', 'level', 'stream'],
    routeName: ['routename', 'route', 'busroute', 'vanroute', 'zone'],
    parentName: ['parentname', 'parent', 'guardianname', 'guardian', 'contactname', 'parentguardian'],
    parentPhone: ['parentphone', 'phone', 'phonenumber', 'mobile', 'mobilenumber', 'contact', 'contactphone', 'guardianphone', 'telephone', 'tel', 'whatsapp', 'mpesaphone'],
    parentEmail: ['parentemail', 'email', 'guardianemail', 'emailaddress'],
    pickupLandmark: ['pickuplandmark', 'pickup', 'landmark', 'estate', 'pickuppoint', 'stage', 'stop', 'address', 'location'],
    dropoffLandmark: ['dropofflandmark', 'dropoff', 'dropoffpoint', 'drop', 'droppoint', 'dropzone', 'droplandmark', 'eveningdrop', 'eveningdropoff', 'homedrop', 'returnstop', 'returnlandmark'],
    tripPreference: ['trippreference', 'trip', 'triptype', 'direction', 'service', 'way', 'schedule', 'mode'],
    billingCycle: ['billingcycle', 'billing', 'cycle', 'frequency', 'plan', 'period'],
    feeAmount: ['feeoverride', 'feeamount', 'fee', 'amount', 'monthlyfee', 'termlyfee', 'price', 'cost', 'rate'],
    status: ['status', 'state', 'subscriptionstatus'],
} as const;

function pickField(normalizedRow: Record<string, string>, aliases: readonly string[]): string {
    for (const alias of aliases) {
        if (normalizedRow[alias] !== undefined && normalizedRow[alias] !== '') {
            return normalizedRow[alias];
        }
    }
    return '';
}

export function parseTripPreference(raw: unknown): IndependentTripPreference {
    const val = String(raw || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
    if (!val) return 'both';
    if (
        val === 'to school' ||
        val.includes('morning') ||
        val.includes('pickup only') ||
        val === 'am' ||
        val === 'am only' ||
        val === 'drop at school'
    ) {
        return 'to_school';
    }
    if (
        val === 'from school' ||
        val.includes('evening') ||
        val.includes('home only') ||
        val.includes('drop only') ||
        val.includes('dropoff only') ||
        val === 'pm' ||
        val === 'pm only'
    ) {
        return 'from_school';
    }
    return 'both';
}

export function parseBillingCycle(raw: unknown): IndependentBillingCycle {
    const val = String(raw || '').toLowerCase().trim();
    if (val.includes('term') || val.includes('quarter')) return 'termly';
    return 'monthly';
}

export function parseSubscriptionStatus(
    raw: unknown,
    fallback: 'active' | 'pending' | 'paused' = 'active'
): 'active' | 'pending' | 'paused' {
    const val = String(raw || '').toLowerCase().trim();
    if (val === 'pending' || val === 'waitlist' || val === 'new') return 'pending';
    if (val === 'paused' || val === 'hold' || val === 'inactive' || val === 'suspended') return 'paused';
    if (val === 'active' || val === 'approved' || val === 'yes') return 'active';
    return fallback;
}

export function matchRouteByName<T extends IndependentRouteLike>(
    routes: T[],
    rawRouteName: string,
    defaultRouteId?: string
): T | null {
    const target = String(rawRouteName || '').toLowerCase().trim();
    if (target) {
        const exact = routes.find(r => r.routeName.toLowerCase().trim() === target || r.id.toLowerCase() === target);
        if (exact) return exact;
        const partial = routes.find(
            r => r.routeName.toLowerCase().includes(target) || target.includes(r.routeName.toLowerCase().trim())
        );
        return partial || null;
    }
    if (defaultRouteId) {
        return routes.find(r => r.id === defaultRouteId) || null;
    }
    return null;
}

function makeSubDuplicateKey(routeId: string, studentName: string, parentPhone: string): string {
    return `${routeId}|${String(studentName || '').toLowerCase().replace(/\s+/g, ' ').trim()}|${normalizeKenyanPhone(parentPhone)}`;
}

export function parseStudentSubscriptionRows(
    rawRows: Record<string, any>[],
    routes: IndependentRouteLike[],
    options: {
        defaultRouteId?: string;
        defaultStatus?: 'active' | 'pending' | 'paused';
        existingSubscriptions?: ExistingSubscriptionKeyLike[];
    } = {}
): ParseStudentRowsResult {
    const defaultStatus = options.defaultStatus || 'active';
    const seenKeys = new Set<string>();
    for (const ex of options.existingSubscriptions || []) {
        seenKeys.add(makeSubDuplicateKey(ex.routeId, ex.studentName, ex.parentPhone));
    }

    const parsed: ParsedStudentSubscriptionRow[] = [];
    let valid = 0;
    let invalid = 0;
    let duplicates = 0;

    rawRows.forEach((rawRow, idx) => {
        const normalized: Record<string, string> = {};
        for (const [k, v] of Object.entries(rawRow || {})) {
            const nk = normalizeHeaderKey(k);
            if (!nk) continue;
            const s = v === null || v === undefined ? '' : String(v).trim();
            if (s !== '' || normalized[nk] === undefined) {
                normalized[nk] = s;
            }
        }

        // Skip completely empty rows
        if (Object.values(normalized).every(v => v === '')) return;

        const studentName = pickField(normalized, HEADER_ALIASES.studentName);
        const schoolName = pickField(normalized, HEADER_ALIASES.schoolName);
        const gradeOrClass = pickField(normalized, HEADER_ALIASES.gradeOrClass);
        const routeInput = pickField(normalized, HEADER_ALIASES.routeName);
        const parentName = pickField(normalized, HEADER_ALIASES.parentName);
        const rawPhone = pickField(normalized, HEADER_ALIASES.parentPhone);
        const parentPhone = normalizeKenyanPhone(rawPhone);
        const parentEmail = pickField(normalized, HEADER_ALIASES.parentEmail);
        const pickupLandmark = pickField(normalized, HEADER_ALIASES.pickupLandmark);
        const dropoffLandmark = pickField(normalized, HEADER_ALIASES.dropoffLandmark);
        const tripPreference = parseTripPreference(pickField(normalized, HEADER_ALIASES.tripPreference));
        const billingCycle = parseBillingCycle(pickField(normalized, HEADER_ALIASES.billingCycle));
        const rawFee = pickField(normalized, HEADER_ALIASES.feeAmount).replace(/[^0-9.]/g, '');
        const parsedFee = rawFee ? Number(rawFee) : 0;
        const status = parseSubscriptionStatus(pickField(normalized, HEADER_ALIASES.status), defaultStatus);

        const matchedRoute = matchRouteByName(routes, routeInput, options.defaultRouteId);
        const errors: string[] = [];
        if (!studentName) errors.push('Missing student name');
        if (!schoolName) errors.push('Missing school name');
        if (!parentName) errors.push('Missing parent name');
        if (!parentPhone || parentPhone.length < 9) errors.push('Invalid/missing parent phone');
        if (!matchedRoute) {
            errors.push(routeInput ? `Route "${routeInput}" not found` : 'No route matched');
        }

        const feeAmount =
            Number.isFinite(parsedFee) && parsedFee > 0
                ? Math.round(parsedFee * 100) / 100
                : matchedRoute
                    ? calculateRouteFee(matchedRoute, tripPreference, billingCycle)
                    : 0;

        let isDuplicate = false;
        if (matchedRoute && studentName && parentPhone && parentPhone.length >= 9) {
            const key = makeSubDuplicateKey(matchedRoute.id, studentName, parentPhone);
            if (seenKeys.has(key)) {
                isDuplicate = true;
                duplicates += 1;
            } else {
                seenKeys.add(key);
            }
        }

        if (errors.length > 0) invalid += 1;
        else valid += 1;

        parsed.push({
            rowNumber: idx + 2, // Excel row number assuming header row 1
            studentName,
            schoolName,
            gradeOrClass,
            routeInput,
            routeId: matchedRoute?.id || '',
            routeName: matchedRoute?.routeName || '',
            parentName,
            parentPhone,
            parentEmail,
            pickupLandmark,
            dropoffLandmark,
            tripPreference,
            billingCycle,
            feeAmount,
            status,
            isDuplicate,
            errors,
        });
    });

    return {
        rows: parsed,
        summary: {
            total: parsed.length,
            valid,
            invalid,
            duplicates,
        },
    };
}
