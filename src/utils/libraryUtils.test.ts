import test from 'node:test';
import assert from 'node:assert/strict';
import {
    clampAvailableCopies,
    computeFineSettlement,
    computeOverdueDaysAndFine,
    matchLiveGrade,
    matchLiveGradeDetailed,
    mergeServerAndCachedBooks,
    parseLibraryNumber,
    resolveLibraryPatronId,
    sanitizeLibrarySettings,
} from './libraryUtils.ts';

test('parseLibraryNumber parses PostgreSQL decimal strings, currency formatting, and invalid inputs safely', () => {
    assert.equal(parseLibraryNumber('50.00'), 50);
    assert.equal(parseLibraryNumber('KES 1,250.50'), 1250.5);
    assert.equal(parseLibraryNumber(-25, 0, 0), 0);
    assert.equal(parseLibraryNumber('', 14, 1), 14);
    assert.equal(parseLibraryNumber(Number.NaN, 3, 1), 3);
});

test('computeFineSettlement avoids numeric-string concatenation and computes accurate settlement statuses', () => {
    const partial = computeFineSettlement('50.00' as any, '150.00' as any, 50);
    assert.deepEqual(partial, {
        paidAmount: 100,
        remaining: 50,
        status: 'partially_paid',
    });

    const settled = computeFineSettlement(100, 150, 50);
    assert.deepEqual(settled, {
        paidAmount: 150,
        remaining: 0,
        status: 'paid',
    });

    const unpaid = computeFineSettlement(0, 100, 0);
    assert.deepEqual(unpaid, {
        paidAmount: 0,
        remaining: 100,
        status: 'unpaid',
    });
});

test('computeOverdueDaysAndFine computes calendar-day overdue charges safely', () => {
    const ref = new Date('2026-03-10T14:00:00Z');
    assert.deepEqual(computeOverdueDaysAndFine('2026-03-05T08:00:00Z', 20, ref), {
        overdueDays: 5,
        fineAmount: 100,
        isOverdue: true,
    });
    assert.deepEqual(computeOverdueDaysAndFine('2026-03-10T08:00:00Z', 20, ref), {
        overdueDays: 0,
        fineAmount: 0,
        isOverdue: false,
    });
    assert.deepEqual(computeOverdueDaysAndFine('2026-03-15', 20, ref), {
        overdueDays: 0,
        fineAmount: 0,
        isOverdue: false,
    });
    assert.deepEqual(computeOverdueDaysAndFine('invalid-date', 20, ref), {
        overdueDays: 0,
        fineAmount: 0,
        isOverdue: false,
    });
});

test('clampAvailableCopies and sanitizeLibrarySettings enforce safe bounds', () => {
    assert.equal(clampAvailableCopies(12, 10), 10);
    assert.equal(clampAvailableCopies(-2, 10), 0);
    assert.equal(clampAvailableCopies(4, 10), 4);

    const sanitized = sanitizeLibrarySettings(
        {
            overdueFinePerDay: Number.NaN,
            maxBooksPerUser: 0,
            defaultLendingPeriodDays: '21',
            reservationExpiryDays: -1,
        },
        'inst_1'
    );
    assert.equal(sanitized.institutionId, 'inst_1');
    assert.equal(sanitized.overdueFinePerDay, 0);
    assert.equal(sanitized.maxBooksPerUser, 1);
    assert.equal(sanitized.defaultLendingPeriodDays, 21);
    assert.equal(sanitized.reservationExpiryDays, 1);
});

test('mergeServerAndCachedBooks ensures live server stock overrides stale cache while filtering other institutions', () => {
    const serverBooks = [
        { id: 'b1', institutionId: 'inst_1', title: 'Mathematics F3', quantity: 10, available: 2 },
    ];
    const idbCache = [
        { id: 'b1', institutionId: 'inst_1', title: 'Mathematics F3', quantity: 10, available: 8 }, // stale cache!
        { id: 'b2', institutionId: 'inst_1', title: 'Kiswahili Kitukuzwe', quantity: 5, available: 5 }, // offline queued
        { id: 'b_other', institutionId: 'inst_999', title: 'Foreign School Book', quantity: 3, available: 3 },
    ];
    const lsCache = [
        { id: 'b1', institutionId: 'inst_1', title: 'Mathematics F3', quantity: 10, available: 10 }, // even staler!
    ];

    const merged = mergeServerAndCachedBooks(serverBooks, [idbCache, lsCache], 'inst_1');
    assert.equal(merged.length, 2);
    assert.equal(merged.find(b => b.id === 'b1')?.available, 2);
    assert.equal(merged.find(b => b.id === 'b2')?.title, 'Kiswahili Kitukuzwe');
    assert.equal(merged.find(b => b.id === 'b_other'), undefined);
});

test('resolveLibraryPatronId resolves genuine admission/staff IDs and rejects synthetic codes', () => {
    assert.equal(resolveLibraryPatronId({ admissionNumber: '4102' }), '4102');
    assert.equal(resolveLibraryPatronId({ staffId: 'TSC-8821' }), 'TSC-8821');
    assert.equal(resolveLibraryPatronId({ id: 'usr_99', admissionNumber: 'ADM-2026-89CG', staffId: 'STF-2026-89CG' }), '—');
    assert.equal(resolveLibraryPatronId({ id: 'enr_101', admissionNo: 'ADM-1004' }), '—');
    assert.equal(resolveLibraryPatronId({ metadata: '{"admissionNo":"G8/2026/014"}' }), 'G8/2026/014');
});

test('matchLiveGradeDetailed auto-maps numeric shorthands, abbreviations, Roman numerals, and flags ambiguity', () => {
    const kGrades = ['PP1', 'PP2', 'Grade 1', 'Grade 7', 'Grade 8', 'Grade 9', 'Form 1', 'Form 4'];

    // Exact & spacing
    assert.deepEqual(matchLiveGradeDetailed('grade9', kGrades), {
        value: 'Grade 9',
        matched: true,
        strategy: 'exact',
        raw: 'grade9',
    });
    assert.equal(matchLiveGrade('all', kGrades), 'All Levels');

    // Abbreviations & Roman numerals
    assert.equal(matchLiveGrade('G9', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('Grd. 9', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('Grade IX', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('9th Grade', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('F4', kGrades), 'Form 4');
    assert.equal(matchLiveGrade('Form IV', kGrades), 'Form 4');
    assert.equal(matchLiveGrade('PP 2', kGrades), 'PP2');

    // Bare number -> unique live grade
    assert.deepEqual(matchLiveGradeDetailed('9', kGrades), {
        value: 'Grade 9',
        matched: true,
        strategy: 'number',
        raw: '9',
    });
    assert.equal(matchLiveGrade(9, kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('09', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('IX', kGrades), 'Grade 9');
    assert.equal(matchLiveGrade('4', kGrades), 'Form 4');

    // Ambiguous bare number (Grade 1 vs Form 1) -> does NOT silently guess wrong; excludes PP1
    const ambig = matchLiveGradeDetailed('1', kGrades);
    assert.equal(ambig.matched, false);
    assert.equal(ambig.strategy, 'ambiguous');
    assert.deepEqual(ambig.candidates, ['Grade 1', 'Form 1']);

    // Bare 2 should NOT collide with PP2
    const ppOnly = matchLiveGradeDetailed('2', kGrades);
    assert.equal(ppOnly.matched, false);
    assert.equal(ppOnly.strategy, 'unmatched');
});
