import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeProratedRent,
    classifyLeaseExpiry,
    computeLandlordNetPayout,
} from './propertyUtils.ts';

test('computeProratedRent calculates mid-month move-in rent accurately', () => {
    assert.equal(computeProratedRent(30000, 15, 30), 15000);
    assert.equal(computeProratedRent(30000, 0, 30), 0);
    assert.equal(computeProratedRent(30000, 35, 30), 30000);
});

test('classifyLeaseExpiry detects expired, expiring_soon, and active leases', () => {
    assert.equal(classifyLeaseExpiry('2026-05-01', '2026-06-01'), 'expired');
    assert.equal(classifyLeaseExpiry('2026-06-20', '2026-06-01', 30), 'expiring_soon');
    assert.equal(classifyLeaseExpiry('2026-12-31', '2026-06-01', 30), 'active');
    assert.equal(classifyLeaseExpiry('invalid', '2026-06-01'), 'unknown');
});

test('computeLandlordNetPayout deducts management commission and maintenance', () => {
    assert.deepEqual(computeLandlordNetPayout(100000, 10, 5500), {
        grossCollected: 100000,
        managementFee: 10000,
        deductions: 5500,
        netPayout: 84500,
    });
});
