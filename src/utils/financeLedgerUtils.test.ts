import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getInvoiceItems,
    computeInvoiceItemsTotal,
    buildSemesterDateRanges,
    resolveLedgerTermIndex,
    resolveLedgerStudentOpeningBalance,
    buildCashBookEntries,
    computeCashFlowSummary,
    computeFeeRegisterRows,
    computeStudentInstallmentRows,
} from './financeLedgerUtils.ts';

test('getInvoiceItems and computeInvoiceItemsTotal handle arrays, JSON strings, and invalid payloads', () => {
    assert.deepEqual(getInvoiceItems({ voteHeads: [{ name: 'Tuition', amount: 5000 }] }), [
        { name: 'Tuition', amount: 5000 },
    ]);
    assert.equal(
        computeInvoiceItemsTotal({ items: JSON.stringify([{ amount: 1500 }, { amount: '2500' }]) }),
        4000
    );
    assert.deepEqual(getInvoiceItems({ items: '{invalid-json' }), []);
    assert.equal(computeInvoiceItemsTotal(null), 0);
});

test('buildSemesterDateRanges and resolveLedgerTermIndex classify semester dates and calendar fallback', () => {
    const semRanges = buildSemesterDateRanges([
        { startDate: '2026-01-05', endDate: '2026-04-10' },
        { startDate: '2026-05-01', endDate: '2026-08-15' },
        { startDate: '2026-09-01', endDate: '2026-11-30' },
    ]);

    assert.equal(resolveLedgerTermIndex('2026-02-10', semRanges), 0);
    assert.equal(resolveLedgerTermIndex('2026-06-20', semRanges), 1);
    assert.equal(resolveLedgerTermIndex('2026-10-05', semRanges), 2);
    // Outside explicit semester range falls back to month rules
    assert.equal(resolveLedgerTermIndex('2026-12-12', semRanges), 2);
    assert.equal(resolveLedgerTermIndex('', semRanges), 0);
    assert.equal(resolveLedgerTermIndex('invalid-date', []), 0);
});

test('resolveLedgerStudentOpeningBalance supports FY mode and null cumulative fallback', () => {
    const student = {
        metadata: {
            openingBalance: 1200,
            openingBalancesByFy: { 'fy:2025-07-01_2026-06-30': 4500 },
        },
    };
    const fy = { id: 'fy-1', startDate: '2025-07-01', endDate: '2026-06-30', status: 'Active' };

    assert.equal(resolveLedgerStudentOpeningBalance(student, fy), 4500);
    assert.equal(resolveLedgerStudentOpeningBalance(student, null), 1200);
});

test('buildCashBookEntries combines receipts (debits) and expenses (credits) sorted chronologically', () => {
    const receipts = [
        { id: 'rcpt-2', receiptNumber: 'R-002', studentName: 'Alice', paymentDate: '2026-03-10', amountPaid: 3000, paymentMethod: 'M-Pesa' },
    ];
    const expenses = [
        { id: 'exp-1', referenceNumber: 'E-001', description: 'Stationery', category: 'Admin', date: '2026-03-02', amount: 850, paymentMethod: 'Cash' },
    ];

    const entries = buildCashBookEntries(receipts, expenses);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].ref, 'E-001');
    assert.equal(entries[0].debit, 0);
    assert.equal(entries[0].credit, 850);
    assert.equal(entries[1].ref, 'R-002');
    assert.equal(entries[1].debit, 3000);
    assert.equal(entries[1].credit, 0);
});

test('computeCashFlowSummary classifies operating, investing, and financing outflows and nets cash change', () => {
    const receipts = [{ amountPaid: 10000 }, { amountPaid: 5000 }];
    const expenses = [
        { description: 'Teacher Salaries', category: 'Payroll', amount: 6000, date: '2026-02-01T00:00:00Z' },
        { description: 'Lab Computers', category: 'Equipment', amount: 3000, date: '2026-02-05T00:00:00Z' },
        { description: 'Bank Loan Repayment', category: 'Loan', amount: 1500, date: '2026-02-10T00:00:00Z' },
    ];

    const summary = computeCashFlowSummary(receipts, expenses);
    assert.equal(summary.totalInflows, 15000);
    assert.equal(summary.operatingOutflow, 6000);
    assert.equal(summary.investingOutflow, 3000);
    assert.equal(summary.financingOutflow, 1500);
    assert.equal(summary.netOperating, 9000);
    assert.equal(summary.netInvesting, -3000);
    assert.equal(summary.netFinancing, -1500);
    assert.equal(summary.netCashChange, 4500);
});

test('computeFeeRegisterRows aggregates term counts, opening balances, arrears, and prepaids', () => {
    const students = [
        { id: 's1', name: 'Jane Doe', metadata: { openingBalancesByFy: { 'fy:2026-01-01_2026-12-31': 1000 } } },
        { id: 's2', name: 'John Roe', metadata: { openingBalancesByFy: { 'fy:2026-01-01_2026-12-31': 0 } } },
    ];
    const invoices = [
        { id: 'inv-1', studentId: 's1', voteHeads: [{ amount: 4000 }, { amount: 1000 }] },
        { id: 'inv-2', studentId: 's2', items: JSON.stringify([{ amount: 2000 }]) },
    ];
    const receipts = [
        { id: 'r1', studentId: 's1', paymentDate: '2026-02-01', amountPaid: 2000 },
        { id: 'r2', studentId: 's1', paymentDate: '2026-06-15', amountPaid: 1500 },
        { id: 'r3', studentId: 's2', paymentDate: '2026-09-20', amountPaid: 2500 },
    ];
    const fy = { id: 'fy-2026', startDate: '2026-01-01', endDate: '2026-12-31' };

    const rows = computeFeeRegisterRows(students, receipts, invoices, {
        selectedReportFy: fy,
        semRanges: [],
        getStudentAdmNumber: (s) => s.id.toUpperCase(),
        getStudentClassName: () => 'Grade 6',
        getStudentStream: () => 'North',
    });

    assert.equal(rows[0].bf, 1000);
    assert.equal(rows[0].totalInvoiced, 5000);
    assert.equal(rows[0].t1Count, 1);
    assert.equal(rows[0].t1Amount, 2000);
    assert.equal(rows[0].t2Count, 1);
    assert.equal(rows[0].t2Amount, 1500);
    assert.equal(rows[0].totalPaid, 3500);
    assert.equal(rows[0].arrears, 2500);
    assert.equal(rows[0].prepaid, 0);

    assert.equal(rows[1].t3Count, 1);
    assert.equal(rows[1].t3Amount, 2500);
    assert.equal(rows[1].arrears, 0);
    assert.equal(rows[1].prepaid, 500);
});

test('computeStudentInstallmentRows orders receipts chronologically, caps slots at 12, and computes totals & pctPaid', () => {
    const students = [
        { id: 's1', name: 'Jane Doe', metadata: { openingBalance: 1000 } },
        { id: 's2', name: 'Zero Fees', metadata: { openingBalance: 0 } },
    ];
    const invoices = [{ id: 'i1', studentId: 's1', voteHeads: [{ amount: 9000 }] }];
    const receipts = Array.from({ length: 13 }, (_, idx) => ({
        id: `r-${13 - idx}`,
        studentId: 's1',
        paymentDate: `2026-01-${String(13 - idx).padStart(2, '0')}`,
        amountPaid: (13 - idx) * 100,
    }));

    const rows = computeStudentInstallmentRows(students, receipts, invoices, {
        selectedReportFy: null,
        getStudentAdmNumber: (s) => s.id,
    });

    assert.equal(rows[0].expectedFees, 10000);
    assert.equal(rows[0].installments.length, 12);
    assert.equal(rows[0].installments[0], 100);
    assert.equal(rows[0].installments[11], 1200);
    // All 13 receipts summed in totals: 100+200+...+1300 = 9100
    assert.equal(rows[0].totals, 9100);
    assert.equal(rows[0].balance, 900);
    assert.equal(rows[0].pctPaid, 91);

    assert.equal(rows[1].expectedFees, 0);
    assert.equal(rows[1].pctPaid, 0);
});
