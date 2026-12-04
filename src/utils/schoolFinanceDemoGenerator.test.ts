import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildInvoiceItemsFromPreset,
    buildSchoolFinanceDemoBundle,
    buildStudentDemoStatement,
    DEMO_FEE_PRESETS,
    DEMO_SEMESTERS,
} from './schoolFinanceDemoGenerator.ts';
import { computeFeeBuilderTermTotal, computeFeeBuilderYearlyTotal } from './feeStructureBuilderUtils.ts';
import { computeVoteHeadSplit } from './voteheadAllocationUtils.ts';
import { buildCashBookEntries, computeCashFlowSummary } from './financeLedgerUtils.ts';
import { findClosedFyForDate } from './financialYearLock.ts';

test('DEMO_FEE_PRESETS compute exact Term and Annual totals via feeStructureBuilderUtils', () => {
    const boarder = DEMO_FEE_PRESETS.find(p => p.id === 'boarder')!;
    assert.equal(computeFeeBuilderTermTotal(boarder.amounts, 't1'), 30500);
    assert.equal(computeFeeBuilderTermTotal(boarder.amounts, 't2'), 28000);
    assert.equal(computeFeeBuilderTermTotal(boarder.amounts, 't3'), 23500);
    assert.equal(computeFeeBuilderYearlyTotal(boarder.amounts, DEMO_SEMESTERS), 82000);

    const dayTransport = DEMO_FEE_PRESETS.find(p => p.id === 'day_transport')!;
    assert.equal(computeFeeBuilderTermTotal(dayTransport.amounts, 't1'), 23000);
    assert.equal(computeFeeBuilderYearlyTotal(dayTransport.amounts, DEMO_SEMESTERS), 64600);
});

test('buildSchoolFinanceDemoBundle produces realistic cohort, invoices, receipts, and FY periods', () => {
    const bundle = buildSchoolFinanceDemoBundle("ST. MARY'S MODEL ACADEMY");
    assert.equal(bundle.students.length, 6);
    assert.equal(bundle.invoices.length, 6);
    assert.equal(bundle.receipts.length, 5);
    assert.equal(bundle.expenses.length, 4);
    assert.equal(bundle.financialYears.length, 2);

    const dayTransportItems = buildInvoiceItemsFromPreset(bundle.presets[2].amounts, 't1');
    assert.equal(dayTransportItems.reduce((s, i) => s + i.amount, 0), 23000);
});

test('computeVoteHeadSplit apportions partial and overpaid demo payments across votehead priorities', () => {
    const bundle = buildSchoolFinanceDemoBundle();
    const aminaInv = bundle.invoices.filter(inv => inv.studentId === 'fin_st_3');

    // Amina (Day + Transport): Tuition 11,000 + Transport 5,500 + Lunch 4,000 + Exams 1,500 + Activity 1,000 = 23,000
    const partial = computeVoteHeadSplit(aminaInv, 14000, bundle.voteheadPriorities, true);
    assert.equal(partial.allocations[0].voteHead, 'Tuition & Academic Fees');
    assert.equal(partial.allocations[0].amount, 11000);
    assert.equal(partial.allocations[1].voteHead, 'Transport & Bus');
    assert.equal(partial.allocations[1].amount, 3000);

    const overpaid = computeVoteHeadSplit(aminaInv, 26000, bundle.voteheadPriorities, true);
    const totalAllocated = overpaid.allocations.reduce((s, a) => s + a.amount, 0);
    assert.equal(totalAllocated, 26000);
    assert.equal(overpaid.allocations[0].voteHead, 'Tuition & Academic Fees');
    assert.equal(overpaid.allocations[0].amount, 14000);
});

test('buildStudentDemoStatement and financeLedgerUtils compute accurate statements and Cash Flow', () => {
    const bundle = buildSchoolFinanceDemoBundle();

    // FaithChebet: B/F 4,500 + T1 Invoice 30,500 = 35,000 billed; Bursary 5,000 + M-Pesa 18,000 = 23,000 paid -> 12,000 balance
    const faith = bundle.students[0];
    const stmt = buildStudentDemoStatement(faith, bundle.invoices, bundle.receipts);
    assert.equal(stmt.totalBilled, 35000);
    assert.equal(stmt.totalPaid, 23000);
    assert.equal(stmt.balance, 12000);
    assert.equal(stmt.pctPaid, 66);

    const cashBook = buildCashBookEntries(bundle.receipts, bundle.expenses);
    assert.equal(cashBook.length, 9);

    const summary = computeCashFlowSummary(bundle.receipts, bundle.expenses);
    assert.equal(summary.totalInflows, 109000);
    assert.equal(summary.operatingOutflow, 40900);
    assert.equal(summary.investingOutflow, 24000);
    assert.equal(summary.financingOutflow, 18000);
    assert.equal(summary.netCashChange, 26100);
});

test('findClosedFyForDate flags FY 2025 dates as locked and allows FY 2026 dates', () => {
    const bundle = buildSchoolFinanceDemoBundle();
    const locked = findClosedFyForDate('2025-11-18', bundle.financialYears);
    assert.equal(locked?.id, 'fy_2025');

    const open = findClosedFyForDate('2026-03-15', bundle.financialYears);
    assert.equal(open, null);
});
