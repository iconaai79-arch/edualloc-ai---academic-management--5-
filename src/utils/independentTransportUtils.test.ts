import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildParentSignupUrl,
    calculateRouteFee,
    computeSeatsRemaining,
    formatBoardingSms,
    normalizeKenyanPhone,
    parseSchoolsServed,
    slugifyOperatorName
} from './independentTransportUtils.ts';

test('slugifyOperatorName and normalizeKenyanPhone handle common inputs', () => {
    assert.equal(slugifyOperatorName('SafeRide School Shuttles!'), 'saferide-school-shuttles');
    assert.equal(normalizeKenyanPhone('0712345678'), '254712345678');
    assert.equal(normalizeKenyanPhone('+254712345678'), '254712345678');
    assert.equal(normalizeKenyanPhone('712345678'), '254712345678');
});

test('calculateRouteFee supports monthly, termly, and one-way percentage discount', () => {
    const route = { monthlyFee: 5000, termlyFee: 14000, oneWayPct: 60 };
    assert.equal(calculateRouteFee(route, 'both', 'monthly'), 5000);
    assert.equal(calculateRouteFee(route, 'to_school', 'monthly'), 3000);
    assert.equal(calculateRouteFee(route, 'from_school', 'termly'), 8400);
    assert.equal(calculateRouteFee({ monthlyFee: 4000, termlyFee: 0 }, 'both', 'termly'), 12000);
});

test('computeSeatsRemaining never drops below zero and parseSchoolsServed deduplicates', () => {
    assert.equal(computeSeatsRemaining(14, 10), 4);
    assert.equal(computeSeatsRemaining(14, 20), 0);
    assert.deepEqual(
        parseSchoolsServed('Greenfield Academy, St. Marys; greenfield academy\nOasis Primary'),
        ['Greenfield Academy', 'St. Marys', 'Oasis Primary']
    );
});

test('formatBoardingSms and buildParentSignupUrl produce clean messages and links', () => {
    const msg = formatBoardingSms({
        operatorName: 'SafeRide Vans',
        studentName: 'Brian',
        schoolName: 'Greenfield Academy',
        plateNumber: 'KCA 123A',
        direction: 'to_school',
        eventType: 'boarded',
        timeLabel: '06:40'
    });
    assert.match(msg, /Brian boarded \(KCA 123A\) at 06:40, heading to Greenfield Academy\./);

    assert.equal(
        buildParentSignupUrl('https://portal.eduai.co.ke/', 'saferide', 'r1'),
        'https://portal.eduai.co.ke/?view=transport_join&op=saferide&route=r1'
    );
});
