import test from 'node:test';
import assert from 'node:assert/strict';
import {
    parseOpeningAmt,
    toOpeningIsoDate,
    isCalendarYearPeriod,
    getFyOpeningBalanceKey,
    resolveCalendarOpeningBalance,
    resolveFinancialYearOpeningBalance,
    computePeriodStudentBalances,
} from './openingBalanceUtils.ts';

test('parseOpeningAmt handles numbers, currency strings, negatives, and invalid values', () => {
    assert.equal(parseOpeningAmt(1500), 1500);
    assert.equal(parseOpeningAmt('KSh 12,500.50'), 12500.5);
    assert.equal(parseOpeningAmt('-3,200'), -3200);
    assert.equal(parseOpeningAmt(''), 0);
    assert.equal(parseOpeningAmt(null), 0);
    assert.equal(parseOpeningAmt(undefined), 0);
    assert.equal(parseOpeningAmt(Number.NaN), 0);
    assert.equal(parseOpeningAmt(Number.POSITIVE_INFINITY), 0);
});

test('toOpeningIsoDate normalizes ISO timestamps, Date instances, and rejects invalid dates', () => {
    assert.equal(toOpeningIsoDate('2026-01-15T08:30:00Z'), '2026-01-15');
    assert.equal(toOpeningIsoDate(new Date('2025-07-01T00:00:00Z')), '2025-07-01');
    assert.equal(toOpeningIsoDate('not-a-date'), '');
    assert.equal(toOpeningIsoDate(''), '');
    assert.equal(toOpeningIsoDate(null), '');
});

test('isCalendarYearPeriod identifies Jan 1 - Dec 31 calendar periods only', () => {
    assert.equal(isCalendarYearPeriod('2026-01-01', '2026-12-31'), true);
    assert.equal(isCalendarYearPeriod('2025-07-01', '2026-06-30'), false);
    assert.equal(isCalendarYearPeriod('2025-01-01', '2026-12-31'), false);
    assert.equal(isCalendarYearPeriod('', '2026-12-31'), false);
});

test('getFyOpeningBalanceKey uses date-range key when dates exist and falls back to id', () => {
    assert.equal(
        getFyOpeningBalanceKey({ id: 'fy-1', startDate: '2025-07-01', endDate: '2026-06-30' }),
        'fy:2025-07-01_2026-06-30'
    );
    assert.equal(getFyOpeningBalanceKey({ id: 'fy-only' }), 'fy-only');
    assert.equal(getFyOpeningBalanceKey(null), '');
});

test('resolveCalendarOpeningBalance prioritizes openingBalancesByYear and handles legacy fallback', () => {
    const curYear = String(new Date().getFullYear());
    const student = {
        metadata: {
            openingBalancesByYear: {
                '2025': 4000,
                '2026': -1200,
            },
            openingBalance: 9999,
            openingBalanceYear: '2024',
        },
    };

    assert.equal(resolveCalendarOpeningBalance(student, '2025'), 4000);
    assert.equal(resolveCalendarOpeningBalance(student, '2026'), -1200);
    assert.equal(resolveCalendarOpeningBalance(student, '2024'), 9999);
    assert.equal(resolveCalendarOpeningBalance(student, '2023'), 0);

    const legacyCurYearStudent = { metadata: { openingBalance: 2500 } };
    assert.equal(resolveCalendarOpeningBalance(legacyCurYearStudent, curYear), 2500);
    assert.equal(resolveCalendarOpeningBalance(legacyCurYearStudent, '1999'), 0);
});

test('resolveFinancialYearOpeningBalance prioritizes openingBalancesByFy date key, then id key, then fallbacks', () => {
    const fy = { id: 'fy-2526', startDate: '2025-07-01', endDate: '2026-06-30', status: 'Active' };
    const studentDateKey = {
        metadata: {
            openingBalancesByFy: {
                'fy:2025-07-01_2026-06-30': 7500,
                'fy-2526': 5000,
            },
            openingBalancesByYear: { '2025': 1000 },
        },
    };
    assert.equal(resolveFinancialYearOpeningBalance(studentDateKey, fy), 7500);

    const studentIdKey = {
        metadata: {
            openingBalancesByFy: { 'fy-2526': 5000 },
            openingBalancesByYear: { '2025': 1000 },
        },
    };
    assert.equal(resolveFinancialYearOpeningBalance(studentIdKey, fy), 5000);

    const calFy = { id: 'cal-2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'Active' };
    const calStudent = { metadata: { openingBalancesByYear: { '2026': 3200 } } };
    assert.equal(resolveFinancialYearOpeningBalance(calStudent, calFy), 3200);

    const preMigrationStudent = { metadata: { openingBalancesByYear: { '2025': 1800 } } };
    assert.equal(resolveFinancialYearOpeningBalance(preMigrationStudent, fy), 1800);

    const activeLegacyStudent = { metadata: { openingBalance: 4200 } };
    assert.equal(resolveFinancialYearOpeningBalance(activeLegacyStudent, fy), 4200);
});

test('computePeriodStudentBalances scopes invoices/receipts by date, skips cancelled/quotes, and resolves adm fallback & overpayments', () => {
    const students = [
        { id: 's1', admissionNumber: 'ADM-001', metadata: { openingBalancesByYear: { '2026': 1000 } } },
        { id: 's2', admissionNumber: 'ADM-002', metadata: { openingBalancesByYear: { '2026': 0 } } },
    ];
    const invoices = [
        { id: 'i1', studentId: 's1', issueDate: '2026-02-01', totalAmount: 5000, status: 'Issued' },
        { id: 'i2', studentId: 's1', issueDate: '2026-03-01', totalAmount: 9000, status: 'Cancelled' },
        { id: 'i3', studentId: 's1', issueDate: '2026-03-05', totalAmount: 3000, status: 'Quote' },
        { id: 'i4', studentId: 's1', issueDate: '2025-12-31', totalAmount: 4000, status: 'Issued' },
        { id: 'i5', admissionNumber: 'adm-002', issueDate: '2026-01-15', totalAmount: 2000, status: 'Issued' },
    ];
    const receipts = [
        { id: 'r1', studentId: 's1', paymentDate: '2026-02-15', amountPaid: 3500 },
        { id: 'r2', studentId: 's1', paymentDate: '2025-11-10', amountPaid: 1000 },
        { id: 'r3', admissionNumber: 'ADM-002', paymentDate: '2026-04-01', amountPaid: 2500 },
        { id: 'r4', studentId: 's2', paymentDate: '2026-04-02', amountPaid: 0 },
    ];

    const balances = computePeriodStudentBalances(students, invoices, receipts, {
        mode: 'calendar_year',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        calendarYear: '2026',
    });

    assert.deepEqual(balances.get('s1'), {
        openingBf: 1000,
        invoiced: 5000,
        paid: 3500,
        closingBalance: 2500,
    });

    assert.deepEqual(balances.get('s2'), {
        openingBf: 0,
        invoiced: 2000,
        paid: 2500,
        closingBalance: -500,
    });
});
