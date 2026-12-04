import test from 'node:test';
import assert from 'node:assert/strict';
import {
    computeBmi,
    computeMeanArterialPressure,
    classifyBloodPressure,
    assessVitalsTriageLevel,
} from './edupulseUtils.ts';

test('computeBmi computes kg/m^2 accurately and rejects invalid inputs', () => {
    assert.equal(computeBmi(70, 175), 22.9);
    assert.equal(computeBmi(0, 175), null);
    assert.equal(computeBmi(70, 0), null);
});

test('computeMeanArterialPressure and classifyBloodPressure evaluate BP readings accurately', () => {
    assert.equal(computeMeanArterialPressure(120, 80), 93);
    assert.equal(computeMeanArterialPressure(70, 90), null);
    assert.equal(classifyBloodPressure(118, 76), 'Normal');
    assert.equal(classifyBloodPressure(125, 75), 'Elevated');
    assert.equal(classifyBloodPressure(145, 92), 'Stage 2 Hypertension');
    assert.equal(classifyBloodPressure(185, 122), 'Hypertensive Crisis');
    assert.equal(classifyBloodPressure(84, 54), 'Hypotension');
});

test('assessVitalsTriageLevel flags emergency, urgent, and routine vitals', () => {
    assert.equal(
        assessVitalsTriageLevel({ spo2: 87, heartRate: 118, temperatureC: 37.2 }),
        'emergency'
    );
    assert.equal(
        assessVitalsTriageLevel({ spo2: 96, heartRate: 114, temperatureC: 38.7 }),
        'urgent'
    );
    assert.equal(
        assessVitalsTriageLevel({ spo2: 98, systolicBp: 118, heartRate: 74, temperatureC: 36.8, respiratoryRate: 16 }),
        'routine'
    );
});
