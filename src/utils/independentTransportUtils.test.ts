import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildParentSignupUrl,
    calculateRouteFee,
    computeSeatsRemaining,
    formatBoardingSms,
    matchRouteByName,
    normalizeKenyanPhone,
    parseBillingCycle,
    parseSchoolsServed,
    parseStudentSubscriptionRows,
    parseTripPreference,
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

test('parseTripPreference, parseBillingCycle, and matchRouteByName normalize Excel values', () => {
    assert.equal(parseTripPreference('Morning Only'), 'to_school');
    assert.equal(parseTripPreference('AM'), 'to_school');
    assert.equal(parseTripPreference('Evening drop'), 'from_school');
    assert.equal(parseTripPreference('Round Trip'), 'both');
    assert.equal(parseTripPreference(''), 'both');

    assert.equal(parseBillingCycle('Termly'), 'termly');
    assert.equal(parseBillingCycle('monthly'), 'monthly');

    const routes = [
        { id: 'r1', routeName: 'Westlands - Kilimani Express', monthlyFee: 5000, termlyFee: 14000, oneWayPct: 60 },
        { id: 'r2', routeName: 'Karen Morning Line', monthlyFee: 6000, termlyFee: 16000, oneWayPct: 50 },
    ];
    assert.equal(matchRouteByName(routes, 'westlands - kilimani express')?.id, 'r1');
    assert.equal(matchRouteByName(routes, 'karen')?.id, 'r2');
    assert.equal(matchRouteByName(routes, '', 'r1')?.id, 'r1');
    assert.equal(matchRouteByName(routes, 'Unknown Route', 'r1'), null);
});

test('parseStudentSubscriptionRows validates, normalizes phones, calculates fees, and flags duplicates', () => {
    const routes = [
        { id: 'r1', routeName: 'Kilimani Route', monthlyFee: 5000, termlyFee: 14000, oneWayPct: 60 },
    ];
    const existing = [
        { routeId: 'r1', studentName: 'Alice Wanjiku', parentPhone: '0711222333' },
    ];
    const result = parseStudentSubscriptionRows(
        [
            {
                'Learner Name': 'Brian Otieno',
                School: 'Greenfield Academy',
                Grade: 'Grade 4',
                Route: 'Kilimani Route',
                'Parent Name': 'John Otieno',
                Mobile: '0722333444',
                Pickup: 'Yaya Centre',
                'Drop-off': 'Kilimani Estate Gate 2',
                Trip: 'Morning Only',
                Cycle: 'Monthly',
            },
            {
                'Student Name': 'Alice Wanjiku',
                School: 'Oasis Primary',
                'Parent Name': 'Mary Wanjiku',
                Phone: '+254711222333',
                'Fee Override': '4,500',
            },
            {
                'Student Name': 'No Phone Kid',
                School: 'Oasis Primary',
                'Parent Name': 'Jane Doe',
                Phone: '',
            },
            { 'Student Name': '', School: '', 'Parent Name': '', Phone: '' },
        ],
        routes,
        { defaultRouteId: 'r1', existingSubscriptions: existing }
    );

    assert.equal(result.summary.total, 3);
    assert.equal(result.summary.valid, 2);
    assert.equal(result.summary.invalid, 1);
    assert.equal(result.summary.duplicates, 1);

    assert.equal(result.rows[0].parentPhone, '254722333444');
    assert.equal(result.rows[0].pickupLandmark, 'Yaya Centre');
    assert.equal(result.rows[0].dropoffLandmark, 'Kilimani Estate Gate 2');
    assert.equal(result.rows[0].tripPreference, 'to_school');
    assert.equal(result.rows[0].feeAmount, 3000);
    assert.equal(result.rows[0].isDuplicate, false);

    assert.equal(result.rows[1].isDuplicate, true);
    assert.equal(result.rows[1].feeAmount, 4500);

    assert.match(result.rows[2].errors.join('; '), /phone/i);
});
