export interface HospitalityRoomMetricsInput {
    totalRooms: number;
    occupiedRooms: number;
    roomRevenue: number;
}

export interface DiningOrderLine {
    quantity: number;
    unitPrice: number;
}

/**
 * Computes room occupancy rate, Average Daily Rate (ADR), and RevPAR.
 */
export function computeHospitalityKpis(input: HospitalityRoomMetricsInput): {
    occupancyRate: number;
    adr: number;
    revPar: number;
} {
    const totalRooms = Math.max(0, Number(input.totalRooms) || 0);
    const occupiedRooms = Math.max(0, Math.min(totalRooms, Number(input.occupiedRooms) || 0));
    const revenue = Math.max(0, Number(input.roomRevenue) || 0);

    const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 1000) / 10 : 0;
    const adr = occupiedRooms > 0 ? Math.round((revenue / occupiedRooms) * 100) / 100 : 0;
    const revPar = totalRooms > 0 ? Math.round((revenue / totalRooms) * 100) / 100 : 0;
    return { occupancyRate, adr, revPar };
}

/**
 * Computes dining order subtotal, discount, tax, and grand total.
 */
export function computeDiningOrderTotals(
    lines: DiningOrderLine[],
    taxRatePercent: number = 16,
    discountAmount: number = 0
): {
    subtotal: number;
    discount: number;
    taxAmount: number;
    grandTotal: number;
} {
    const subtotal = lines.reduce((sum, line) => {
        const qty = Math.max(0, Number(line.quantity) || 0);
        const price = Math.max(0, Number(line.unitPrice) || 0);
        return sum + qty * price;
    }, 0);
    const discount = Math.max(0, Math.min(subtotal, Number(discountAmount) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const taxAmount = Math.round(taxable * (Math.max(0, taxRatePercent) / 100) * 100) / 100;
    const grandTotal = Math.round((taxable + taxAmount) * 100) / 100;
    return { subtotal, discount, taxAmount, grandTotal };
}

/**
 * Computes fleet fuel efficiency (km per liter) and cost per kilometer.
 */
export function computeFleetTripEfficiency(
    distanceKm: number,
    fuelLiters: number,
    fuelCostTotal: number
): { kmPerLiter: number; costPerKm: number } {
    const km = Math.max(0, Number(distanceKm) || 0);
    const liters = Math.max(0, Number(fuelLiters) || 0);
    const cost = Math.max(0, Number(fuelCostTotal) || 0);
    return {
        kmPerLiter: liters > 0 ? Math.round((km / liters) * 100) / 100 : 0,
        costPerKm: km > 0 ? Math.round((cost / km) * 100) / 100 : 0,
    };
}
