export interface PharmacyBatchInput {
    id: string;
    batchNumber: string;
    expiryDate: string;
    quantityRemaining: number;
}

/**
 * Resolves the default consultation fee in KES when custom institution settings are unavailable.
 */
export function resolveDefaultConsultationFee(isInsured: boolean, customCashRate?: number, customCoverRate?: number): number {
    const rate = isInsured ? Number(customCoverRate) : Number(customCashRate);
    if (Number.isFinite(rate) && rate > 0) return rate;
    return isInsured ? 1500 : 1000;
}

/**
 * Classifies pharmacy batch expiry status relative to a reference ISO date.
 */
export function classifyPharmacyBatchExpiry(
    expiryIsoDate: string,
    referenceIsoDate: string,
    warningDays: number = 60
): 'expired' | 'expiring_soon' | 'valid' | 'unknown' {
    const expMs = Date.parse(expiryIsoDate);
    const refMs = Date.parse(referenceIsoDate);
    if (Number.isNaN(expMs) || Number.isNaN(refMs)) return 'unknown';
    const diffDays = (expMs - refMs) / (1000 * 60 * 60 * 24);
    if (diffDays < 0) return 'expired';
    if (diffDays <= Math.max(0, warningDays)) return 'expiring_soon';
    return 'valid';
}

/**
 * Sorts available non-expired pharmacy batches in First-Expired, First-Out (FEFO) order.
 */
export function sortBatchesFefo(
    batches: PharmacyBatchInput[],
    referenceIsoDate: string
): PharmacyBatchInput[] {
    const refMs = Date.parse(referenceIsoDate);
    return [...batches]
        .filter(b => {
            if ((Number(b.quantityRemaining) || 0) <= 0) return false;
            const expMs = Date.parse(b.expiryDate);
            if (Number.isNaN(expMs) || Number.isNaN(refMs)) return false;
            return expMs >= refMs;
        })
        .sort((a, b) => Date.parse(a.expiryDate) - Date.parse(b.expiryDate));
}
