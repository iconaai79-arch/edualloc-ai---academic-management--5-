import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeDormOccupancy,
    computeHouseholdBalance,
    isExeatOverdue,
} from './boardingUtils.ts';

test('computeDormOccupancy calculates available beds and occupancy percentage', () => {
    assert.deepEqual(
        computeDormOccupancy({ id: 'd1', name: 'Kilimanjaro', capacity: 80, occupiedBeds: 64 }),
        { capacity: 80, occupied: 64, available: 16, occupancyRate: 80 }
    );
    assert.deepEqual(
        computeDormOccupancy({ id: 'd2', name: 'Empty', capacity: 0, occupiedBeds: 5 }),
        { capacity: 0, occupied: 0, available: 0, occupancyRate: 0 }
    );
});

test('computeHouseholdBalance computes clearance status and overpayment credit', () => {
    assert.deepEqual(computeHouseholdBalance(25000, 25000), {
        netDue: 0,
        overpaymentCredit: 0,
        clearanceStatus: 'cleared',
    });
    assert.deepEqual(computeHouseholdBalance(25000, 20000, 7000), {
        netDue: 0,
        overpaymentCredit: 2000,
        clearanceStatus: 'cleared',
    });
    assert.deepEqual(computeHouseholdBalance(25000, 10000), {
        netDue: 15000,
        overpaymentCredit: 0,
        clearanceStatus: 'partial',
    });
    assert.deepEqual(computeHouseholdBalance(25000, 0), {
        netDue: 25000,
        overpaymentCredit: 0,
        clearanceStatus: 'unpaid',
    });
});

test('isExeatOverdue flags unreturned active exeats past expected return date', () => {
    assert.equal(
        isExeatOverdue(
            { id: 'e1', studentId: 's1', status: 'out', expectedReturnDate: '2026-06-10' },
            '2026-06-12'
        ),
        true
    );
    assert.equal(
        isExeatOverdue(
            { id: 'e2', studentId: 's1', status: 'returned', expectedReturnDate: '2026-06-10', actualReturnDate: '2026-06-10' },
            '2026-06-12'
        ),
        false
    );
    assert.equal(
        isExeatOverdue(
            { id: 'e3', studentId: 's1', status: 'out', expectedReturnDate: '2026-06-15' },
            '2026-06-12'
        ),
        false
    );
});
