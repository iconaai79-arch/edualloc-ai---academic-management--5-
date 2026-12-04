import test from 'node:test';
import assert from 'node:assert/strict';
import type { Course, Subject } from '../types';
import {
    isSubjectApplicableToClass,
    isSubjectAssignedToClassStream,
    resolveApplicableSubjectsForClass,
} from './academicSubjectUtils.ts';

test('isSubjectApplicableToClass prevents Grade 10 vs Grade 1 collision and enforces Kenyan CBC/8-4-4 bands', () => {
    const grade1Only = {
        code: 'ENG-LP',
        name: 'English Language Activities',
        targetClasses: ['Grade 1'],
    };

    assert.equal(isSubjectApplicableToClass(grade1Only, 'Grade 1'), true);
    assert.equal(isSubjectApplicableToClass(grade1Only, 'Grade 1 East'), true);
    assert.equal(isSubjectApplicableToClass(grade1Only, 'Grade 10'), false);
    assert.equal(isSubjectApplicableToClass(grade1Only, 'Grade 11'), false);
    assert.equal(isSubjectApplicableToClass(grade1Only, 'Grade 12'), false);

    const chemSec = { code: 'CHEM-SEC', name: 'Chemistry' };
    assert.equal(isSubjectApplicableToClass(chemSec, 'PP1'), false);
    assert.equal(isSubjectApplicableToClass(chemSec, 'Grade 3'), false);
    assert.equal(isSubjectApplicableToClass(chemSec, 'Grade 6'), false);
    assert.equal(isSubjectApplicableToClass(chemSec, 'Grade 8'), false);
    assert.equal(isSubjectApplicableToClass(chemSec, 'Form 3'), true);
    assert.equal(isSubjectApplicableToClass(chemSec, 'Grade 10'), true);

    const envPP = { code: 'ENV-PP', name: 'Environmental Activities' };
    assert.equal(isSubjectApplicableToClass(envPP, 'PP1'), true);
    assert.equal(isSubjectApplicableToClass(envPP, 'Grade 2'), false);

    const hygLP = { code: 'HYG-LP', name: 'Hygiene & Nutrition' };
    assert.equal(isSubjectApplicableToClass(hygLP, 'Grade 2'), true);
    assert.equal(isSubjectApplicableToClass(hygLP, 'Grade 5'), false);

    const sciUP = { code: 'SCI-UP', name: 'Science & Technology' };
    assert.equal(isSubjectApplicableToClass(sciUP, 'Grade 5'), true);
    assert.equal(isSubjectApplicableToClass(sciUP, 'Grade 8'), false);

    const intSciJSS = { code: 'INT-SCI', name: 'Integrated Science' };
    assert.equal(isSubjectApplicableToClass(intSciJSS, 'Grade 8'), true);
    assert.equal(isSubjectApplicableToClass(intSciJSS, 'Form 2'), false);
});

test('isSubjectAssignedToClassStream handles explicit targetClasses, empty arrays, and course levels safely', () => {
    const subGrade1 = {
        id: 's_g1',
        name: 'Literacy',
        code: 'LIT',
        targetClasses: ['Grade 1'],
    } as unknown as Subject;

    assert.equal(isSubjectAssignedToClassStream(subGrade1, 'Grade 1 West'), true);
    assert.equal(isSubjectAssignedToClassStream(subGrade1, 'Grade 10'), false);

    const emptyExplicit = {
        id: 's_empty',
        name: 'Mathematics',
        code: 'MATH',
        targetClasses: [],
    } as unknown as Subject;
    assert.equal(isSubjectAssignedToClassStream(emptyExplicit, 'Grade 4'), false);

    const subFromCourse = { id: 's_up_sci', name: 'Science & Technology', code: 'SCI-UP' } as unknown as Subject;
    const courses: Course[] = [
        {
            id: 'c_g1',
            name: 'Grade 1',
            levels: [{ id: 'l_1a', name: 'Grade 1', subjectIds: ['s_up_sci'] }],
        } as unknown as Course,
    ];
    assert.equal(isSubjectAssignedToClassStream(subFromCourse, 'Grade 1 East', courses), true);
    assert.equal(isSubjectAssignedToClassStream(subFromCourse, 'Grade 10', courses), false);
});

test('resolveApplicableSubjectsForClass resolves stored allocations, deduplicates subjects, and avoids Grade 10 vs Grade 1 collision', () => {
    const subjects = [
        { id: 's1', name: 'Mathematics', code: 'MATH', targetClasses: ['Grade 1', 'Grade 10'] },
        { id: 's1_dup', name: 'Mathematics', code: 'MATH', targetClasses: ['Grade 1'] },
        { id: 's2', name: 'Literacy Activities', code: 'LIT-LP', targetClasses: ['Grade 1'] },
        { id: 's3', name: 'Integrated Science', code: 'INT-SCI', targetClasses: ['Grade 7'] },
    ] as unknown as Subject[];

    const grade10Resolved = resolveApplicableSubjectsForClass('Grade 10', subjects, [], {});
    assert.deepEqual(grade10Resolved.map(s => s.name), ['Mathematics']);

    const grade7Stored = resolveApplicableSubjectsForClass('Grade 7 East', subjects, [], {
        'Grade 7': ['s3', 'Custom coding'],
    });
    assert.deepEqual(
        grade7Stored.map(s => s.name),
        ['Integrated Science', 'Custom coding']
    );
});
