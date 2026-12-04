import test from 'node:test';
import assert from 'node:assert/strict';
import {
    sumPayrollLineItems,
    normalizePayrollLineItems,
    computeKenyaStatutoryDeductions,
    computePayslipSummary,
} from './hrPayrollUtils.ts';

test('sumPayrollLineItems sums arrays and handles numbers, null, and NaN safely', () => {
    assert.equal(sumPayrollLineItems(12500), 12500);
    assert.equal(
        sumPayrollLineItems([
            { name: 'House Allowance', amount: 8000 },
            { name: 'Commuter Allowance', amount: '4500' },
            { name: 'Invalid', amount: 'not-a-number' },
        ]),
        12500
    );
    assert.equal(sumPayrollLineItems(null), 0);
    assert.equal(sumPayrollLineItems(undefined), 0);
    assert.equal(sumPayrollLineItems(Number.NaN), 0);
});

test('normalizePayrollLineItems converts numeric totals and filters zero items', () => {
    assert.deepEqual(normalizePayrollLineItems(5000, 'House Allowance'), [
        { name: 'House Allowance', amount: 5000 },
    ]);
    assert.deepEqual(
        normalizePayrollLineItems([
            { name: 'PAYE', amount: 6200 },
            { name: 'Zeroed', amount: 0 },
        ]),
        [{ name: 'PAYE', amount: 6200 }]
    );
    assert.deepEqual(normalizePayrollLineItems(0), []);
});

test('computeKenyaStatutoryDeductions computes NSSF, SHIF, Housing Levy, and PAYE accurately', () => {
    // Zero pay produces zero deductions
    const zero = computeKenyaStatutoryDeductions(0);
    assert.equal(zero.totalStatutory, 0);
    assert.equal(zero.netPay, 0);

    // KES 50,000 gross pay
    const res = computeKenyaStatutoryDeductions(50000);
    assert.equal(res.nssf, 3000); // 6% of 50,000
    assert.equal(res.shif, 1375); // 2.75% of 50,000
    assert.equal(res.housingLevy, 750); // 1.5% of 50,000
    assert.equal(res.taxablePay, 44875); // 50000 - 3000 - 1375 - 750
    // Gross PAYE: 24000*0.10 (2400) + 8333*0.25 (2083.25) + 12542*0.30 (3762.6) = 8245.85 -> 8246
    assert.equal(res.grossPaye, 8246);
    assert.equal(res.paye, 5846); // 8246 - 2400 personal relief
    assert.equal(res.netPay, 50000 - (3000 + 1375 + 750 + 5846));
});

test('computeKenyaStatutoryDeductions enforces SHIF minimum and NSSF cap', () => {
    const low = computeKenyaStatutoryDeductions(8000);
    assert.equal(low.shif, 300); // min 300 instead of 220
    assert.equal(low.paye, 0); // covered by personal relief

    const high = computeKenyaStatutoryDeductions(150000);
    assert.equal(high.nssf, 4320); // capped at 6% of 72,000
});

test('computePayslipSummary handles array-based and numeric allowances/deductions without NaN', () => {
    const summary = computePayslipSummary({
        basicPay: 45000,
        allowances: [
            { name: 'House', amount: 10000 },
            { name: 'Transport', amount: 5000 },
        ],
        deductions: [
            { name: 'PAYE', amount: 8000 },
            { name: 'NSSF', amount: 3600 },
        ],
    });
    assert.equal(summary.basicSalary, 45000);
    assert.equal(summary.allowancesTotal, 15000);
    assert.equal(summary.grossSalary, 60000);
    assert.equal(summary.deductionsTotal, 11600);
    assert.equal(summary.netSalary, 48400);
    assert.equal(summary.allowancesItems.length, 2);
    assert.equal(summary.deductionsItems.length, 2);
});
