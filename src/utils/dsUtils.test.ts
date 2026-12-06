import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeDSCompletionProgress,
    assessNTSAReadiness,
} from './dsUtils.ts';

test('computeDSCompletionProgress calculates theory, practical, and overall completion', () => {
    assert.deepEqual(
        computeDSCompletionProgress({
            theoryCompleted: 8,
            theoryRequired: 10,
            practicalCompleted: 15,
            practicalRequired: 20,
            feeBalance: 0,
        }),
        { theoryPct: 80, practicalPct: 75, overallPct: 77 }
    );
});

test('assessNTSAReadiness reports blockers when requirements are unmet', () => {
    assert.deepEqual(
        assessNTSAReadiness({
            theoryCompleted: 10,
            theoryRequired: 10,
            practicalCompleted: 20,
            practicalRequired: 20,
            feeBalance: 0,
            hasPdl: true,
        }),
        { ready: true, blockers: [] }
    );

    const blocked = assessNTSAReadiness({
        theoryCompleted: 9,
        theoryRequired: 10,
        practicalCompleted: 20,
        practicalRequired: 20,
        feeBalance: 3500,
        hasPdl: false,
    });
    assert.equal(blocked.ready, false);
    assert.deepEqual(blocked.blockers, [
        'Incomplete theory lessons',
        'Outstanding fee balance',
        'Missing Provisional Driving License (PDL)',
    ]);
});
