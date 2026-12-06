import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeHospitalityKpis,
    computeDiningOrderTotals,
    computeFleetTripEfficiency,
} from './hospitalityUtils.ts';

test('computeHospitalityKpis calculates occupancy, ADR, and RevPAR accurately', () => {
    assert.deepEqual(
        computeHospitalityKpis({ totalRooms: 50, occupiedRooms: 40, roomRevenue: 320000 }),
        { occupancyRate: 80, adr: 8000, revPar: 6400 }
    );
    assert.deepEqual(
        computeHospitalityKpis({ totalRooms: 0, occupiedRooms: 0, roomRevenue: 0 }),
        { occupancyRate: 0, adr: 0, revPar: 0 }
    );
});

test('computeDiningOrderTotals computes subtotal, discount, VAT, and grandTotal', () => {
    assert.deepEqual(
        computeDiningOrderTotals(
            [
                { quantity: 2, unitPrice: 1200 },
                { quantity: 1, unitPrice: 600 },
            ],
            16,
            500
        ),
        {
            subtotal: 3000,
            discount: 500,
            taxAmount: 400,
            grandTotal: 2900,
        }
    );
});

test('computeFleetTripEfficiency calculates km/L and cost/km safely', () => {
    assert.deepEqual(computeFleetTripEfficiency(240, 20, 3600), {
        kmPerLiter: 12,
        costPerKm: 15,
    });
    assert.deepEqual(computeFleetTripEfficiency(0, 0, 0), {
        kmPerLiter: 0,
        costPerKm: 0,
    });
});
