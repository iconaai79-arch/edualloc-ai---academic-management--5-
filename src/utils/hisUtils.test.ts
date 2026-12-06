import test from 'node:test';
import assert from 'node:assert/strict';
import {
    resolveDefaultConsultationFee,
    classifyPharmacyBatchExpiry,
    sortBatchesFefo,
} from './hisUtils.ts';

test('resolveDefaultConsultationFee uses valid custom rates or KES 1000/1500 fallbacks', () => {
    assert.equal(resolveDefaultConsultationFee(false), 1000);
    assert.equal(resolveDefaultConsultationFee(true), 1500);
    assert.equal(resolveDefaultConsultationFee(false, 800, 1200), 800);
    assert.equal(resolveDefaultConsultationFee(true, 800, 1800), 1800);
});

test('classifyPharmacyBatchExpiry detects expired, expiring_soon, and valid stock', () => {
    assert.equal(classifyPharmacyBatchExpiry('2026-05-01', '2026-06-01'), 'expired');
    assert.equal(classifyPharmacyBatchExpiry('2026-07-01', '2026-06-01', 60), 'expiring_soon');
    assert.equal(classifyPharmacyBatchExpiry('2027-01-15', '2026-06-01', 60), 'valid');
});

test('sortBatchesFefo filters out empty/expired batches and orders earliest expiry first', () => {
    const sorted = sortBatchesFefo(
        [
            { id: 'b1', batchNumber: 'B-LATE', expiryDate: '2027-02-01', quantityRemaining: 50 },
            { id: 'b2', batchNumber: 'B-EXP', expiryDate: '2026-05-01', quantityRemaining: 20 },
            { id: 'b3', batchNumber: 'B-ZERO', expiryDate: '2026-08-01', quantityRemaining: 0 },
            { id: 'b4', batchNumber: 'B-SOON', expiryDate: '2026-09-01', quantityRemaining: 15 },
        ],
        '2026-06-01'
    );
    assert.deepEqual(
        sorted.map(b => b.id),
        ['b4', 'b1']
    );
});
