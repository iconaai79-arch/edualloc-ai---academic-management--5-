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
