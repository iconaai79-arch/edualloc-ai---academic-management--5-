import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getSessionDateString,
    getSessionQualityScore,
    areSessionsDuplicates,
    detectDuplicateRemedialSessions,
} from './remedialDuplicateUtils.ts';
import {
    isTimeRangeOverlapping,
    isAcademicTeacher,
    extractGradeLevel,
    isAdjacentGrade,
    isSubjectEquivalent,
} from './remedialSubstitutionUtils.ts';

test('getSessionDateString normalizes ISO timestamps to YYYY-MM-DD', () => {
    assert.equal(
        getSessionDateString({ id: '1', startTime: '2026-11-10T07:30:00.000Z' } as any),
        '2026-11-10'
    );
    assert.equal(getSessionDateString({ id: '2' } as any), '');
});

test('getSessionQualityScore prioritizes Paid and approved sessions over In Progress', () => {
    const paid = getSessionQualityScore({
        id: '1',
        status: 'Paid',
        headteacherApproved: true,
        hours: 2,
    } as any);
    const inProgress = getSessionQualityScore({
        id: '2',
        status: 'In Progress',
    } as any);
    assert.ok(paid > inProgress);
});

test('detectDuplicateRemedialSessions clusters matching teacher/date/subject/class and keeps canonical', () => {
    const sPaid = {
        id: 's1',
        teacherId: 't1',
        teacherName: 'Jane Doe',
        subjectName: 'Mathematics',
        className: 'Form 4',
        stream: 'East',
        startTime: '2026-11-10T07:30:00.000Z',
        endTime: '2026-11-10T08:30:00.000Z',
        status: 'Paid',
        hours: 1,
    } as any;
    const sDup = {
        id: 's2',
        teacherId: 't1',
        teacherName: 'Jane Doe',
        subjectName: 'Mathematics',
        className: 'Form 4',
        stream: 'East',
        startTime: '2026-11-10T07:35:00.000Z',
        status: 'Pending Duty Approval',
    } as any;
    const sOther = {
        id: 's3',
        teacherId: 't1',
        teacherName: 'Jane Doe',
        subjectName: 'Physics',
        className: 'Form 4',
        stream: 'East',
        startTime: '2026-11-10T09:00:00.000Z',
        status: 'Paid',
    } as any;

    assert.equal(areSessionsDuplicates(sPaid, sDup), true);
    assert.equal(areSessionsDuplicates(sPaid, sOther), false);

    const res = detectDuplicateRemedialSessions([sDup, sPaid, sOther]);
    assert.equal(res.clusters.length, 1);
    assert.equal(res.clusters[0].canonicalSession.id, 's1');
    assert.deepEqual(res.duplicateSessionIds, ['s2']);
});

test('isTimeRangeOverlapping detects overlapping and adjacent slots accurately', () => {
    assert.equal(isTimeRangeOverlapping('08:00', '09:00', '08:30', '09:30'), true);
    assert.equal(isTimeRangeOverlapping('08:00', '09:00', '09:00', '10:00'), false);
    assert.equal(isTimeRangeOverlapping('14:00', '15:00', '12:00', '13:00'), false);
});

test('isAcademicTeacher admits teachers and rejects support staff roles', () => {
    assert.equal(isAcademicTeacher({ id: 't1', role: 'teacher' }), true);
    assert.equal(isAcademicTeacher({ id: 't2', role: 'dos' }), true);
    assert.equal(isAcademicTeacher({ id: 's1', role: 'driver' }), false);
    assert.equal(isAcademicTeacher({ id: 's2', role: 'teacher', metadata: { staffType: 'support_staff' } }), false);
});

test('extractGradeLevel, isAdjacentGrade, and isSubjectEquivalent match CBC/8-4-4 levels and aliases', () => {
    assert.equal(extractGradeLevel('Grade 8 North'), 'Grade 8');
    assert.equal(extractGradeLevel('Form 3 East'), 'Form 3');
    assert.equal(isAdjacentGrade('Form 3', 'Form 4'), true);
    assert.equal(isAdjacentGrade('Form 1', 'Form 4'), false);
    assert.equal(isSubjectEquivalent('Math', 'Mathematics'), true);
    assert.equal(isSubjectEquivalent('Kiswahili', 'Chemistry'), false);
});
