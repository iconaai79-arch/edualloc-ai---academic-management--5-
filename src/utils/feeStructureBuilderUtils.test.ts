import test from 'node:test';
import assert from 'node:assert/strict';
import {
    parseFeeBuilderAmount,
    resolveDefaultCalendarAcademicYearId,
    resolveBuilderSemesters,
    resolveDefaultBuilderCourseId,
    computeFeeBuilderTermTotal,
    computeFeeBuilderYearlyTotal,
} from './feeStructureBuilderUtils.ts';

test('parseFeeBuilderAmount parses numbers, PostgreSQL decimal strings, and currency strings safely', () => {
    assert.equal(parseFeeBuilderAmount(5800), 5800);
    assert.equal(parseFeeBuilderAmount('5800.00'), 5800);
    assert.equal(parseFeeBuilderAmount('KES 5,000.50'), 5000.5);
    assert.equal(parseFeeBuilderAmount('0'), 0);
    assert.equal(parseFeeBuilderAmount(''), 0);
    assert.equal(parseFeeBuilderAmount(null), 0);
    assert.equal(parseFeeBuilderAmount(-100), 0);
});

test('computeFeeBuilderTermTotal and computeFeeBuilderYearlyTotal sum PostgreSQL numeric strings without string concatenation', () => {
    // Regression test for KES 05800.000 / KES 005800.00005000.0000
    const spreadsheetAmounts: Record<string, Record<string, any>> = {
        vh_lunch: { term_1: '5800.00', term_2: '5000.00', term_3: '0' },
        vh_knec: { term_1: '0', term_2: 0, term_3: 0 },
    };
    const semesters = [
        { id: 'term_1', name: 'Term 1' },
        { id: 'term_2', name: 'Term 2' },
        { id: 'term_3', name: 'Term 3' },
    ];

    assert.strictEqual(computeFeeBuilderTermTotal(spreadsheetAmounts, 'term_1'), 5800);
    assert.strictEqual(computeFeeBuilderTermTotal(spreadsheetAmounts, 'term_2'), 5000);
    assert.strictEqual(computeFeeBuilderTermTotal(spreadsheetAmounts, 'term_3'), 0);
    assert.strictEqual(computeFeeBuilderYearlyTotal(spreadsheetAmounts, semesters), 10800);
});

test('computeFeeBuilderTermTotal and YearlyTotal preserve clean 2-decimal precision', () => {
    const spreadsheetAmounts: Record<string, Record<string, any>> = {
        vh_1: { t1: 1250.5, t2: '100.10' },
        vh_2: { t1: 749.5, t2: '200.20' },
    };
    const semesters = [{ id: 't1' }, { id: 't2' }];

    assert.strictEqual(computeFeeBuilderTermTotal(spreadsheetAmounts, 't1'), 2000);
    assert.strictEqual(computeFeeBuilderTermTotal(spreadsheetAmounts, 't2'), 300.3);
    assert.strictEqual(computeFeeBuilderYearlyTotal(spreadsheetAmounts, semesters), 2300.3);
});

test('resolveDefaultCalendarAcademicYearId prefers current calendar year over earlier active years', () => {
    const years = [
        { id: 'ay-2025', name: '2025', startDate: '2025-01-01', endDate: '2025-12-31', status: 'active', isCurrent: true },
        { id: 'ay-2026', name: '2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'inactive' },
    ];
    assert.equal(resolveDefaultCalendarAcademicYearId(years, '2026', '2026-12-01'), 'ay-2026');

    const namedYears = [
        { id: 'ay-prev', name: '2025 Academic Year', startDate: '2025-01-01', endDate: '2025-12-31', status: 'inactive' },
        { id: 'ay-cur', name: '2026 Academic Year', startDate: '2026-01-01', endDate: '2026-12-31', status: 'active' },
    ];
    assert.equal(resolveDefaultCalendarAcademicYearId(namedYears, '2026', '2026-12-01'), 'ay-cur');

    const fallbackYears = [
        { id: 'ay-1', name: 'Termly Cohort A', startDate: '2024-01-01', endDate: '2024-12-31', status: 'inactive' },
        { id: 'ay-2', name: 'Termly Cohort B', startDate: '2025-01-01', endDate: '2025-12-31', status: 'active' },
    ];
    assert.equal(resolveDefaultCalendarAcademicYearId(fallbackYears, '2026', '2026-12-01'), 'ay-2');
    assert.equal(resolveDefaultCalendarAcademicYearId([], '2026'), '');
});

test('resolveBuilderSemesters scopes to academicYearId and falls back when unlinked', () => {
    const semesters = [
        { id: 's1', name: 'Term 1', academicYearId: 'ay-2025' },
        { id: 's2', name: 'Term 1', academicYearId: 'ay-2026' },
        { id: 's3', name: 'Term 2', academicYearId: 'ay-2026' },
    ];
    assert.deepEqual(
        resolveBuilderSemesters(semesters, 'ay-2026').map(s => s.id),
        ['s2', 's3']
    );
    assert.deepEqual(
        resolveBuilderSemesters(semesters, 'ay-2027').map(s => s.id),
        ['s1', 's2', 's3']
    );
});

test('resolveDefaultBuilderCourseId prefers first course with fee structure for the target academic year', () => {
    const courses = [
        { id: 'c1', name: 'Grade 9' },
        { id: 'c2', name: 'Grade 10' },
    ];
    const structures = [
        { id: 'fs-1', courseId: 'c1', academicYearId: 'ay-2025', amount: 4000 },
        { id: 'fs-2', courseId: 'c2', academicYearId: 'ay-2026', amount: '5800.00' },
    ];
    assert.equal(resolveDefaultBuilderCourseId(courses, structures, 'ay-2026'), 'c2');
    assert.equal(resolveDefaultBuilderCourseId(courses, structures, 'ay-2027'), 'c1');
    assert.equal(resolveDefaultBuilderCourseId([], structures, 'ay-2026'), '');
});
