export interface ShipmentDimensions {
    actualWeightKg: number;
    lengthCm: number;
    widthCm: number;
    heightCm: number;
}

/**
 * Computes volumetric weight (divisor 5000) and chargeable weight (max of actual vs volumetric).
 */
export function computeChargeableWeightKg(
    dims: ShipmentDimensions,
    divisor: number = 5000
): {
    actualKg: number;
    volumetricKg: number;
    chargeableKg: number;
} {
    const actualKg = Math.max(0, Number(dims.actualWeightKg) || 0);
    const l = Math.max(0, Number(dims.lengthCm) || 0);
    const w = Math.max(0, Number(dims.widthCm) || 0);
    const h = Math.max(0, Number(dims.heightCm) || 0);
    const div = Math.max(1, Number(divisor) || 5000);
    const volumetricKg = Math.round(((l * w * h) / div) * 100) / 100;
    const chargeableKg = Math.max(actualKg, volumetricKg);
    return { actualKg, volumetricKg, chargeableKg };
}

/**
 * Computes delivery on-time SLA rate across completed shipments.
 */
export function computeDeliverySlaMetrics(
    shipments: Array<{ promisedIso: string; deliveredIso?: string }>
): {
    deliveredCount: number;
    onTimeCount: number;
    slaRatePct: number;
} {
    let deliveredCount = 0;
    let onTimeCount = 0;
    for (const s of shipments) {
        if (!s.deliveredIso) continue;
        const promisedMs = Date.parse(s.promisedIso);
        const deliveredMs = Date.parse(s.deliveredIso);
        if (Number.isNaN(promisedMs) || Number.isNaN(deliveredMs)) continue;
        deliveredCount += 1;
        if (deliveredMs <= promisedMs) onTimeCount += 1;
    }
    const slaRatePct = deliveredCount > 0 ? Math.round((onTimeCount / deliveredCount) * 1000) / 10 : 0;
    return { deliveredCount, onTimeCount, slaRatePct };
}
