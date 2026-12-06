export interface DormSummaryInput {
    id: string;
    name: string;
    capacity: number;
    occupiedBeds: number;
}

export interface ExeatRecordInput {
    id: string;
    studentId: string;
    status: string;
    expectedReturnDate?: string;
    actualReturnDate?: string;
}

/**
 * Computes dormitory occupancy percentage (0-100) and remaining available beds.
 */
export function computeDormOccupancy(dorm: DormSummaryInput): {
    capacity: number;
    occupied: number;
    available: number;
    occupancyRate: number;
} {
    const capacity = Math.max(0, Number(dorm.capacity) || 0);
    const occupied = Math.max(0, Math.min(capacity, Number(dorm.occupiedBeds) || 0));
    const available = Math.max(0, capacity - occupied);
    const occupancyRate = capacity > 0 ? Math.round((occupied / capacity) * 1000) / 10 : 0;
    return { capacity, occupied, available, occupancyRate };
}

/**
 * Calculates net boarding household balance after applying payments and waivers.
 */
export function computeHouseholdBalance(
    totalBilled: number,
    totalPaid: number,
    waiversOrCredits: number = 0
): {
    netDue: number;
    overpaymentCredit: number;
    clearanceStatus: 'cleared' | 'partial' | 'unpaid';
} {
    const billed = Math.max(0, Number(totalBilled) || 0);
    const paid = Math.max(0, Number(totalPaid) || 0) + Math.max(0, Number(waiversOrCredits) || 0);
    const diff = billed - paid;
    if (diff <= 0) {
        return {
            netDue: 0,
            overpaymentCredit: Math.abs(diff),
            clearanceStatus: 'cleared',
        };
    }
    return {
        netDue: diff,
        overpaymentCredit: 0,
        clearanceStatus: paid > 0 ? 'partial' : 'unpaid',
    };
}

/**
 * Determines whether an active exeat pass is overdue as of the reference date.
 */
export function isExeatOverdue(exeat: ExeatRecordInput, referenceIsoDate: string): boolean {
    if (!exeat || exeat.actualReturnDate) return false;
    const status = (exeat.status || '').toLowerCase();
    if (status === 'returned' || status === 'cancelled' || status === 'rejected') return false;
    if (!exeat.expectedReturnDate) return false;
    const expectedMs = Date.parse(exeat.expectedReturnDate);
    const refMs = Date.parse(referenceIsoDate);
    if (Number.isNaN(expectedMs) || Number.isNaN(refMs)) return false;
    return refMs > expectedMs;
}
