import test from 'node:test';
import assert from 'node:assert/strict';
import { applyYearOverride, parseFinanceExcelDate } from './financeDateUtils.ts';

test('applyYearOverride replaces 4-digit year and clamps Feb 29 on non-leap years', () => {
    assert.equal(applyYearOverride('2025-03-14', '2026'), '2026-03-14');
    assert.equal(applyYearOverride('2024-02-29', '2025'), '2025-02-28');
    assert.equal(applyYearOverride('2024-02-29', '2028'), '2028-02-29');
    assert.equal(applyYearOverride('2025-03-14', ''), '2025-03-14');
    assert.equal(applyYearOverride('2025-03-14', 'abc'), '2025-03-14');
});

test('parseFinanceExcelDate parses Kenya DMY 4-digit and 2-digit formats and auto-flips US MDY when needed', () => {
    assert.equal(parseFinanceExcelDate('25/11/2025'), '2025-11-25');
    assert.equal(parseFinanceExcelDate('05-03-2026'), '2026-03-05');
    assert.equal(parseFinanceExcelDate('08.09.2025'), '2025-09-08');
    assert.equal(parseFinanceExcelDate('03/25/2025'), '2025-03-25');
    assert.equal(parseFinanceExcelDate('14/02/25'), '2025-02-14');
    assert.equal(parseFinanceExcelDate('10/06/98'), '1998-06-10');
});

test('parseFinanceExcelDate handles named months and yearless formats with overrideYear', () => {
    assert.equal(parseFinanceExcelDate('15-Mar-2025'), '2025-03-15');
    assert.equal(parseFinanceExcelDate('March 15th, 2025'), '2025-03-15');
    assert.equal(parseFinanceExcelDate('04 Sept 24'), '2024-09-04');
    assert.equal(parseFinanceExcelDate('12-Feb', '2024'), '2024-02-12');
    assert.equal(parseFinanceExcelDate('05/08', '2025'), '2025-08-05');
});

test('parseFinanceExcelDate handles Excel serials, near-midnight SheetJS Date objects, and blank fallbacks', () => {
    assert.equal(parseFinanceExcelDate(45658), '2025-01-01');
    assert.equal(parseFinanceExcelDate('46023'), '2026-01-01');

    // SheetJS emits 23:59:16 of prior day for some timezone-offset cells
    const nearMidnight = new Date(2025, 0, 14, 23, 59, 16);
    assert.equal(parseFinanceExcelDate(nearMidnight), '2025-01-15');

    const fixedNow = new Date(2026, 2, 10, 9, 0, 0);
    assert.equal(parseFinanceExcelDate('', '2024', fixedNow), '2024-03-10');
    assert.equal(parseFinanceExcelDate(null, undefined, fixedNow), '2026-03-10');
});
