import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeChargeableWeightKg,
    computeDeliverySlaMetrics,
} from './logisticsUtils.ts';

test('computeChargeableWeightKg picks max of actual and volumetric weight', () => {
    assert.deepEqual(
        computeChargeableWeightKg({
            actualWeightKg: 8,
            lengthCm: 50,
            widthCm: 40,
            heightCm: 30,
        }),
        { actualKg: 8, volumetricKg: 12, chargeableKg: 12 }
    );
    assert.deepEqual(
        computeChargeableWeightKg({
            actualWeightKg: 20,
            lengthCm: 40,
            widthCm: 30,
            heightCm: 20,
        }),
        { actualKg: 20, volumetricKg: 4.8, chargeableKg: 20 }
    );
});

test('computeDeliverySlaMetrics computes on-time percentage across delivered shipments', () => {
    assert.deepEqual(
        computeDeliverySlaMetrics([
            { promisedIso: '2026-06-10T18:00:00Z', deliveredIso: '2026-06-10T15:00:00Z' },
            { promisedIso: '2026-06-10T18:00:00Z', deliveredIso: '2026-06-11T09:00:00Z' },
            { promisedIso: '2026-06-12T18:00:00Z' },
        ]),
        { deliveredCount: 2, onTimeCount: 1, slaRatePct: 50 }
    );
});
