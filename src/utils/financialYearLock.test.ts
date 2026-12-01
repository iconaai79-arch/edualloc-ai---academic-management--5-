import test from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeToIsoDate,
    isAuthorizedFyOverrideUser,
    findClosedFyForDate,
    checkSingleDateClosedFyGuard,
    type FinancialYearPeriod,
} from './financialYearLock.ts';

const samplePeriods: FinancialYearPeriod[] = [
    { id: 'fy-24', name: 'FY 2024', startDate: '2024-01-01', endDate: '2024-12-31', status: 'Closed' },
    { id: 'fy-23', name: 'FY 2023', startDate: '2023-01-01', endDate: '2023-12-31', status: 'Archived' },
    { id: 'fy-25', name: 'FY 2025', startDate: '2025-01-01', endDate: '2025-12-31', status: 'Active' },
    { id: 'fy-26', name: 'FY 2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'Draft' },
];

test('normalizeToIsoDate normalizes ISO, Kenyan DMY, Date objects, and rejects invalid input', () => {
    assert.equal(normalizeToIsoDate('2025-11-25T10:15:00Z'), '2025-11-25');
    assert.equal(normalizeToIsoDate('25/11/2025'), '2025-11-25');
    assert.equal(normalizeToIsoDate('04-03-2026'), '2026-03-04');
    assert.equal(normalizeToIsoDate(new Date('2024-06-15T00:00:00Z')), '2024-06-15');
    assert.equal(normalizeToIsoDate(''), '');
    assert.equal(normalizeToIsoDate('bad-date'), '');
});

test('isAuthorizedFyOverrideUser grants override only to senior admin/leadership roles', () => {
    for (const role of ['Super Admin', 'School Admin', 'Director', 'Principal', 'Proprietor', 'Owner', 'bursar_admin']) {
        assert.equal(isAuthorizedFyOverrideUser({ role }), true, `Expected ${role} to be authorized`);
    }
    for (const role of ['Bursar', 'Finance Officer', 'Teacher', 'Student', '']) {
        assert.equal(isAuthorizedFyOverrideUser({ role }), false, `Expected ${role} NOT to be authorized`);
    }
    assert.equal(isAuthorizedFyOverrideUser(null), false);
});

test('findClosedFyForDate matches Closed and Archived boundaries and ignores Active/Draft', () => {
    assert.equal(findClosedFyForDate('2024-01-01', samplePeriods)?.id, 'fy-24');
    assert.equal(findClosedFyForDate('31/12/2024', samplePeriods)?.id, 'fy-24');
    assert.equal(findClosedFyForDate('2023-07-15', samplePeriods)?.id, 'fy-23');
    assert.equal(findClosedFyForDate('2025-06-01', samplePeriods), null);
    assert.equal(findClosedFyForDate('2026-06-01', samplePeriods), null);
});

test('checkSingleDateClosedFyGuard handles open dates, authorized overrides, and restricted blocks', () => {
    const prevWindow = (globalThis as any).window;
    let confirmCalls = 0;
    let alertCalls = 0;
    let confirmReturn = true;

    (globalThis as any).window = {
        confirm: () => {
            confirmCalls++;
            return confirmReturn;
        },
        alert: () => {
            alertCalls++;
        },
    };

    try {
        // Open date (Active FY)
        const openRes = checkSingleDateClosedFyGuard('2025-05-01', samplePeriods, { role: 'Finance Officer' }, 'post receipt');
        assert.deepEqual(openRes, { allowed: true, overridden: false, closedFy: null });
        assert.equal(confirmCalls, 0);
        assert.equal(alertCalls, 0);

        // Authorized user approves override
        confirmReturn = true;
        const authApprove = checkSingleDateClosedFyGuard('2024-06-01', samplePeriods, { role: 'Principal' }, 'post receipt');
        assert.equal(authApprove.allowed, true);
        assert.equal(authApprove.overridden, true);
        assert.equal(authApprove.closedFy?.id, 'fy-24');
        assert.equal(confirmCalls, 1);

        // Authorized user cancels override
        confirmReturn = false;
        const authCancel = checkSingleDateClosedFyGuard('2024-06-01', samplePeriods, { role: 'School Admin' }, 'post receipt');
        assert.equal(authCancel.allowed, false);
        assert.equal(authCancel.overridden, false);
        assert.equal(confirmCalls, 2);

        // Restricted user blocked with alert
        const restricted = checkSingleDateClosedFyGuard('2024-06-01', samplePeriods, { role: 'Finance Officer' }, 'post receipt');
        assert.equal(restricted.allowed, false);
        assert.equal(restricted.overridden, false);
        assert.equal(restricted.closedFy?.id, 'fy-24');
        assert.equal(alertCalls, 1);
    } finally {
        if (prevWindow === undefined) {
            delete (globalThis as any).window;
        } else {
            (globalThis as any).window = prevWindow;
        }
    }
});
