import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getCanonicalSubjectKey,
    getExamGradeInfo,
    isNonStudentUser,
    isStudentUser,
    matchesYearGroupKey,
    parseExamCsvLine,
} from './examAnalyticsUtils.ts';

test('isNonStudentUser and isStudentUser classify staff vs genuine students accurately', () => {
    assert.equal(isNonStudentUser({ role: 'teacher', name: 'Grace Wanjiku' }), true);
    assert.equal(isNonStudentUser({ tscNumber: 'TSC-44120', name: 'Samuel Rotich' }), true);
    assert.equal(isNonStudentUser({ role: 'parent', name: 'Mary Njoroge' }), true);
    assert.equal(isNonStudentUser({ role: 'student', admissionNumber: '4021' }), false);

    assert.equal(isStudentUser({ role: 'student', name: 'Brian Omondi' }), true);
    assert.equal(isStudentUser({ admissionNumber: 'ADM-2026-01', name: 'Amina Kiprop' }), true);
    assert.equal(isStudentUser({ role: 'teacher', admissionNumber: '1234' }), false);
    assert.equal(isStudentUser({ admissionNumber: 'usr_9988' }), false);
});

test('getExamGradeInfo evaluates Kenyan CBC rubrics and KCSE 12-point grades', () => {
    assert.deepEqual(getExamGradeInfo(84, true), { grade: 'EE', points: 4.0, comment: 'Exceeding Expectations' });
    assert.deepEqual(getExamGradeInfo(68, true), { grade: 'ME', points: 3.0, comment: 'Meeting Expectations' });
    assert.deepEqual(getExamGradeInfo(52, true), { grade: 'AE', points: 2.0, comment: 'Approaching Expectations' });
    assert.deepEqual(getExamGradeInfo(41, true), { grade: 'BE', points: 1.0, comment: 'Below Expectations' });

    assert.equal(getExamGradeInfo(80, false).grade, 'A');
    assert.equal(getExamGradeInfo(75, false).grade, 'A-');
    assert.equal(getExamGradeInfo(62, false).grade, 'B-');
    assert.equal(getExamGradeInfo(45, false).grade, 'C-');
    assert.equal(getExamGradeInfo(25, false).grade, 'E');
});

test('getCanonicalSubjectKey avoids Creative Arts -> CRE false collision and maps standard subjects', () => {
    // Regression check: Creative Arts must map to C/A, NOT CRE
    assert.equal(getCanonicalSubjectKey('Creative Arts & Sports', 'CREAT'), 'C/A');
    assert.equal(getCanonicalSubjectKey('Creative Arts', 'CAS'), 'C/A');
    assert.equal(getCanonicalSubjectKey('Music & Art', 'ART'), 'C/A');

    assert.equal(getCanonicalSubjectKey('Christian Religious Education', 'CRE'), 'CRE');
    assert.equal(getCanonicalSubjectKey('C.R.E', ''), 'CRE');
    assert.equal(getCanonicalSubjectKey('Islamic Religious Education', 'IRE'), 'IRE');
    assert.equal(getCanonicalSubjectKey('Hindu Religious Education', 'HRE'), 'HRE');

    assert.equal(getCanonicalSubjectKey('Mathematics', 'MATH'), 'MATH');
    assert.equal(getCanonicalSubjectKey('Kiswahili Lugha', 'KIS'), 'KISW');
    assert.equal(getCanonicalSubjectKey('Agriculture & Nutrition', 'AGRI'), 'AGR');
    assert.equal(getCanonicalSubjectKey('History & Government', 'HIST'), 'HIST');
});

test('matchesYearGroupKey matches exact, normalized, and space-delimited prefixes without Grade 10 vs Grade 1 collision', () => {
    assert.equal(matchesYearGroupKey('Grade 10', 'Grade 10'), true);
    assert.equal(matchesYearGroupKey('grade10', 'Grade 10'), true);
    assert.equal(matchesYearGroupKey('Grade 10 East', 'Grade 10'), true);
    assert.equal(matchesYearGroupKey('Grade 1', 'Grade 10'), false);
    assert.equal(matchesYearGroupKey('Grade 10', 'Grade 1'), false);
    assert.equal(matchesYearGroupKey('Form 4 West', 'Form 4'), true);
});

test('parseExamCsvLine handles apostrophes in student names, quoted commas, and escaped quotes', () => {
    assert.deepEqual(
        parseExamCsvLine("4021,O'Brien Otieno,Grade 8,85"),
        ['4021', "O'Brien Otieno", 'Grade 8', '85']
    );
    assert.deepEqual(
        parseExamCsvLine("4025,Abdalla's Yahyah,Form 3 West,72,68"),
        ['4025', "Abdalla's Yahyah", 'Form 3 West', '72', '68']
    );
    assert.deepEqual(
        parseExamCsvLine('4022,"Mwangi, Faith",Grade 8,92'),
        ['4022', 'Mwangi, Faith', 'Grade 8', '92']
    );
    assert.deepEqual(
        parseExamCsvLine('4023,"John ""JJ"" Kamau",Grade 8,78'),
        ['4023', 'John "JJ" Kamau', 'Grade 8', '78']
    );
});
