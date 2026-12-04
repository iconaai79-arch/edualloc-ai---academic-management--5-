import test from 'node:test';
import assert from 'node:assert/strict';
import type { Assessment, AssessmentMark, GradeDefinition, GradingSystem } from '../types';
import {
    aggregateSubjectMarks,
    calculateGrade,
    calculateRankings,
    calculateWeightedScore,
    extractClassAndStream,
    extractStreamOnly,
    filterGradesForInstitution,
    formatPercentage,
    getDefaultGradesForInstitution,
    isDemoClassName,
    isGradeOrClassName,
    isPlaceholderEmail,
    isSyntheticAdmNo,
    naturalClassSort,
    normalizeClassName,
    normalizeStreamName,
    resolveRealStudentAdmNo,
    resolveRealStudentClass,
    resolveRealStudentStream,
    resolveStudentCourseAndClassId,
} from './academicUtils.ts';

const buildKcseGradingSystem = (): GradingSystem => {
    const defs: GradeDefinition[] = [
        { id: 'g_e', grade: 'E', minScore: 0, maxScore: 29, points: 1, comment: 'Poor' },
        { id: 'g_dm', grade: 'D-', minScore: 30, maxScore: 34, points: 2, comment: 'Weak' },
        { id: 'g_d', grade: 'D', minScore: 35, maxScore: 39, points: 3, comment: 'Fair' },
        { id: 'g_dp', grade: 'D+', minScore: 40, maxScore: 44, points: 4, comment: 'Fair+' },
        { id: 'g_cm', grade: 'C-', minScore: 45, maxScore: 49, points: 5, comment: 'Below Avg' },
        { id: 'g_c', grade: 'C', minScore: 50, maxScore: 54, points: 6, comment: 'Average' },
        { id: 'g_cp', grade: 'C+', minScore: 55, maxScore: 59, points: 7, comment: 'Good-' },
        { id: 'g_bm', grade: 'B-', minScore: 60, maxScore: 64, points: 8, comment: 'Good' },
        { id: 'g_b', grade: 'B', minScore: 65, maxScore: 69, points: 9, comment: 'Good+' },
        { id: 'g_bp', grade: 'B+', minScore: 70, maxScore: 74, points: 10, comment: 'Very Good-' },
        { id: 'g_am', grade: 'A-', minScore: 75, maxScore: 79, points: 11, comment: 'Very Good' },
        { id: 'g_a', grade: 'A', minScore: 80, maxScore: 100, points: 12, comment: 'Excellent' },
    ];
    return {
        id: 'gs_kcse',
        name: 'KCSE 12-Point',
        definitions: defs,
    };
};

test('calculateGrade handles exact bounds, unsorted definitions, fractional integer-gap scores, and invalid inputs', () => {
    const gs = buildKcseGradingSystem();

    assert.equal(calculateGrade(80, 100, gs)?.grade, 'A');
    assert.equal(calculateGrade(100, 100, gs)?.grade, 'A');
    assert.equal(calculateGrade(79, 100, gs)?.grade, 'A-');
    assert.equal(calculateGrade(0, 100, gs)?.grade, 'E');

    // Fractional averages falling between integer-bounded Kenyan bands (e.g. 79.5% between 75-79 and 80-100)
    const halfAbove79 = calculateGrade(79.5, 100, gs);
    assert.ok(halfAbove79, 'Expected 79.5% to map to a valid grade instead of null');
    assert.equal(halfAbove79?.grade, 'A');

    const point4Above79 = calculateGrade(79.4, 100, gs);
    assert.ok(point4Above79, 'Expected 79.4% to map to a valid grade instead of null');
    assert.equal(point4Above79?.grade, 'A-');

    const gap74_6 = calculateGrade(74.6, 100, gs);
    assert.ok(gap74_6);
    assert.equal(gap74_6?.grade, 'A-');

    // Invalid / out-of-range inputs
    assert.equal(calculateGrade(null, 100, gs), null);
    assert.equal(calculateGrade(Number.NaN, 100, gs), null);
    assert.equal(calculateGrade(50, 0, gs), null);
    assert.equal(calculateGrade(50, 100, null), null);
    assert.equal(calculateGrade(-5, 100, gs), null);
    assert.equal(calculateGrade(50, 100, { ...gs, definitions: [] }), null);
});

test('calculateWeightedScore and formatPercentage compute expected values and null guards', () => {
    assert.equal(calculateWeightedScore(40, 50, 30), 24);
    assert.equal(calculateWeightedScore(40, 50, undefined), 40);
    assert.equal(calculateWeightedScore(null, 50, 30), null);
    assert.equal(calculateWeightedScore(40, 0, 30), null);

    assert.equal(formatPercentage(39, 50), '78.0%');
    assert.equal(formatPercentage(null, 50), 'N/A');
    assert.equal(formatPercentage(30, 0), 'N/A');
});

test('calculateRankings uses competition ranking and float-epsilon tie handling', () => {
    const ranked = calculateRankings([
        { id: 's1', score: 80 },
        { id: 's2', score: 80 + 1e-12 },
        { id: 's3', score: 75 },
        { id: 's4', score: 90 },
    ]);

    assert.deepEqual(
        ranked.map(r => ({ id: r.id, position: r.position })),
        [
            { id: 's4', position: 1 },
            { id: 's2', position: 2 },
            { id: 's1', position: 2 },
            { id: 's3', position: 4 },
        ]
    );
});

test('aggregateSubjectMarks supports raw and weighted aggregation while ignoring null marks', () => {
    const assessments: Assessment[] = [
        {
            id: 'a1',
            lecturerId: 'lec_1',
            title: 'CAT 1',
            type: 'CAT',
            description: 'Term 1 CAT',
            subjectId: 'math',
            term: 1,
            year: 2026,
            maxMarks: 50,
            assessmentDate: '2026-02-01',
            status: 'Published',
            institutionId: 'inst_1',
            createdAt: '2026-02-01T08:00:00Z',
        },
        {
            id: 'a2',
            lecturerId: 'lec_1',
            title: 'End Term',
            type: 'End Term',
            description: 'Term 1 End Term',
            subjectId: 'math',
            term: 1,
            year: 2026,
            maxMarks: 100,
            assessmentDate: '2026-03-20',
            status: 'Published',
            institutionId: 'inst_1',
            createdAt: '2026-03-20T08:00:00Z',
        },
    ];

    const marks: AssessmentMark[] = [
        { id: 'm1', assessmentId: 'a1', studentId: 'stu_1', marks: 40, gradedBy: 'lec_1', timestamp: '2026-02-01T10:00:00Z' },
        { id: 'm2', assessmentId: 'a2', studentId: 'stu_1', marks: 70, gradedBy: 'lec_1', timestamp: '2026-03-20T10:00:00Z' },
        { id: 'm3', assessmentId: 'a1', studentId: 'stu_2', marks: null, gradedBy: 'lec_1', timestamp: '2026-02-01T10:00:00Z' },
    ];

    const raw = aggregateSubjectMarks('stu_1', 'math', assessments, marks);
    assert.ok(raw);
    assert.equal(raw.score, 110);
    assert.equal(raw.maxPossible, 150);
    assert.ok(Math.abs(raw.percentage - (110 / 150) * 100) < 1e-6);

    const weighted = aggregateSubjectMarks('stu_1', 'math', assessments, marks, {
        assessmentWeighting: { a1: 30, a2: 70 },
    } as any);
    assert.ok(weighted);
    assert.ok(Math.abs(weighted.percentage - 73) < 1e-6);

    assert.equal(aggregateSubjectMarks('stu_2', 'math', assessments, marks), null);
});

test('isSyntheticAdmNo and resolveRealStudentAdmNo filter synthetic fallbacks and parse stringified metadata', () => {
    assert.equal(isSyntheticAdmNo(''), true);
    assert.equal(isSyntheticAdmNo('N/A'), true);
    assert.equal(isSyntheticAdmNo('pending'), true);
    assert.equal(isSyntheticAdmNo('usr_171234'), true);
    assert.equal(isSyntheticAdmNo('st_99'), true);
    assert.equal(isSyntheticAdmNo('enr_42'), true);
    assert.equal(isSyntheticAdmNo('ADM-1004'), true);
    assert.equal(isSyntheticAdmNo('ADM-2026-89CG'), true);
    assert.equal(isSyntheticAdmNo('STF-2026-89CG'), true);
    assert.equal(isSyntheticAdmNo('ADM-50966'), true);

    assert.equal(isSyntheticAdmNo('1329'), false);
    assert.equal(isSyntheticAdmNo('KC-2026-042'), false);
    assert.equal(isSyntheticAdmNo('G4/015'), false);

    assert.equal(
        resolveRealStudentAdmNo({ id: 'usr_abc', admissionNo: 'ADM-1001', metadata: '{"admissionNo":"G7/2026/019"}' }),
        'G7/2026/019'
    );
    assert.equal(
        resolveRealStudentAdmNo(
            { id: 'usr_55', name: 'Amina Hassan', admissionNo: 'ADM-2026-99AB' },
            undefined,
            [{ userId: 'usr_55', name: 'Amina Hassan', admissionNumber: '4821' }]
        ),
        '4821'
    );
    assert.equal(resolveRealStudentAdmNo({ id: 'usr_unknown' }), 'N/A');
});

test('class & stream normalization, parsing, and natural sorting helpers', () => {
    assert.deepEqual(extractClassAndStream('Form 4 - B 2026'), {
        className: 'Form 4',
        stream: 'B',
        academicYear: '2026',
    });
    assert.deepEqual(extractClassAndStream('GRADE 10 (Blue)'), {
        className: 'Grade 10',
        stream: 'Blue',
        academicYear: undefined,
    });
    assert.deepEqual(extractClassAndStream('pp 1 red'), {
        className: 'PP1',
        stream: 'Red',
        academicYear: undefined,
    });

    assert.equal(normalizeClassName('FORM 3 WEST 2026'), 'Form 3');
    assert.equal(isGradeOrClassName('GRADE 9'), true);
    assert.equal(isGradeOrClassName('East'), false);

    assert.equal(normalizeStreamName('stream north'), 'North');
    assert.equal(normalizeStreamName('WEST'), 'WEST');
    assert.equal(normalizeStreamName('Grade 8'), '');

    assert.equal(extractStreamOnly('Grade 10 Alpha', 'Grade 10'), 'Alpha');
    assert.equal(isDemoClassName('Grade 10 (8-4-4)'), true);
    assert.equal(isDemoClassName('Form 3'), false);

    assert.deepEqual(
        naturalClassSort(['Form 2', 'Grade 10', 'PP2', 'Grade 2', 'Playgroup', 'Form 1']),
        ['Playgroup', 'PP2', 'Grade 2', 'Grade 10', 'Form 1', 'Form 2']
    );
});

test('resolveRealStudentClass and resolveRealStudentStream resolve direct, enrollment, and course fields', () => {
    const courses = [
        { id: 'c_f3', name: 'Form 3', levels: [{ id: 'lvl_w', name: 'West' }] },
        { id: 'c_g10', name: 'Grade 10', levels: [{ id: 'lvl_a', name: 'Alpha' }] },
    ];
    const enrollments = [
        { userId: 'usr_10', courseId: 'c_f3', courseLevelId: 'lvl_w' },
    ];

    assert.equal(resolveRealStudentClass({ className: 'GRADE 10 East 2026' }), 'Grade 10');
    assert.equal(resolveRealStudentStream({ className: 'GRADE 10 East 2026' }), 'East');

    assert.equal(resolveRealStudentClass({ id: 'usr_10' }, enrollments, courses), 'Form 3');
    assert.equal(resolveRealStudentStream({ id: 'usr_10' }, enrollments, courses), 'West');
});

test('institution grade defaults, filtering, and placeholder email checks', () => {
    assert.equal(isPlaceholderEmail('student_usr_123@eduai.local'), true);
    assert.equal(isPlaceholderEmail('parent@school.ac.ke'), false);

    assert.deepEqual(getDefaultGradesForInstitution({ institutionType: 'Secondary', name: 'Kapsabet High School' }), [
        'Form 1',
        'Form 2',
        'Form 3',
        'Form 4',
    ]);

    const filteredPrimary = filterGradesForInstitution(
        ['PP1', 'Grade 4', 'Form 1', 'Diploma Year 1'],
        { institutionType: 'primary', name: 'St Luke Primary School' }
    );
    assert.deepEqual(filteredPrimary, ['PP1', 'Grade 4']);

    const filteredSecondary = filterGradesForInstitution(
        ['PP1', 'Grade 5', 'Form 1', 'Form 4'],
        { institutionType: 'secondary', name: 'Alliance High School' }
    );
    assert.deepEqual(filteredSecondary, ['Form 1', 'Form 4']);
});

test('resolveStudentCourseAndClassId avoids Grade 10 vs Grade 1 prefix collision and parses JSON metadata', () => {
    const coursesOnlyGrade1 = [
        { id: 'c_g1', name: 'Grade 1', levels: [{ id: 'lvl_1a', name: 'A' }] },
        { id: 'c_g2', name: 'Grade 2', levels: [{ id: 'lvl_2a', name: 'A' }] },
    ];

    // Regression check: "Grade 10" must NEVER collide with "Grade 1"
    const noCollision = resolveStudentCourseAndClassId(
        { className: 'Grade 10', stream: 'East' },
        coursesOnlyGrade1
    );
    assert.deepEqual(noCollision, { courseId: '', classId: '' });

    const coursesBoth = [
        { id: 'c_g1', name: 'Grade 1', levels: [{ id: 'lvl_1e', name: 'East' }] },
        { id: 'c_g10', name: 'Grade 10', levels: [{ id: 'lvl_10w', name: 'West' }, { id: 'lvl_10e', name: 'East' }] },
    ];

    const exactMatch = resolveStudentCourseAndClassId(
        { className: 'Grade 10', stream: 'East' },
        coursesBoth
    );
    assert.deepEqual(exactMatch, { courseId: 'c_g10', classId: 'lvl_10e' });

    const combinedClassAndStream = resolveStudentCourseAndClassId(
        { className: 'Grade 10 West' },
        coursesBoth
    );
    assert.deepEqual(combinedClassAndStream, { courseId: 'c_g10', classId: 'lvl_10w' });

    // JSON-stringified metadata should resolve explicit courseId & classId
    const jsonMetaResolved = resolveStudentCourseAndClassId(
        { metadata: JSON.stringify({ courseId: 'c_g10', courseLevelId: 'lvl_10w' }) },
        coursesBoth
    );
    assert.deepEqual(jsonMetaResolved, { courseId: 'c_g10', classId: 'lvl_10w' });
});
