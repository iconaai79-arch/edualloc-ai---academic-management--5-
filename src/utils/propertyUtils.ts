/**
 * Computes prorated monthly rent when a tenant moves in mid-month.
 */
export function computeProratedRent(
    monthlyRent: number,
    occupiedDays: number,
    daysInMonth: number = 30
): number {
    const rent = Math.max(0, Number(monthlyRent) || 0);
    const totalDays = Math.max(1, Number(daysInMonth) || 30);
    const activeDays = Math.max(0, Math.min(totalDays, Number(occupiedDays) || 0));
    return Math.round(((rent * activeDays) / totalDays) * 100) / 100;
}

/**
 * Classifies lease expiry status relative to a reference date.
 */
export function classifyLeaseExpiry(
    leaseEndIsoDate: string,
    referenceIsoDate: string,
    warningWindowDays: number = 30
): 'expired' | 'expiring_soon' | 'active' | 'unknown' {
    const endMs = Date.parse(leaseEndIsoDate);
    const refMs = Date.parse(referenceIsoDate);
    if (Number.isNaN(endMs) || Number.isNaN(refMs)) return 'unknown';
    const diffDays = (endMs - refMs) / (1000 * 60 * 60 * 24);
    if (diffDays < 0) return 'expired';
    if (diffDays <= Math.max(0, warningWindowDays)) return 'expiring_soon';
    return 'active';
}

/**
 * Computes landlord net remittance after management commission and expenses.
 */
export function computeLandlordNetPayout(
    grossRentCollected: number,
    commissionPercent: number,
    maintenanceDeductions: number = 0
): {
    grossCollected: number;
    managementFee: number;
    deductions: number;
    netPayout: number;
} {
    const grossCollected = Math.max(0, Number(grossRentCollected) || 0);
    const rate = Math.max(0, Math.min(100, Number(commissionPercent) || 0));
    const managementFee = Math.round(grossCollected * (rate / 100) * 100) / 100;
    const deductions = Math.max(0, Number(maintenanceDeductions) || 0);
    const netPayout = Math.round((grossCollected - managementFee - deductions) * 100) / 100;
    return { grossCollected, managementFee, deductions, netPayout };
}
