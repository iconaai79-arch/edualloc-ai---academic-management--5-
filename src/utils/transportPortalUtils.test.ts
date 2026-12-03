import test from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeKenyanPhoneLast9,
    extractNormalizedPhonesLast9,
    formatKenyanPhoneLocal,
    formatKenyanPhoneIntl,
    maskPhoneNumber,
    studentMatchesParentPhone,
    extractSafeParentUpdatePayload,
    buildStudentStatementLedger,
    buildTransportShortCode,
    parseTransportShortPath,
    mergeTransportRoutesAndFees,
} from './transportPortalUtils.ts';

test('normalizeKenyanPhoneLast9 normalizes 07xx, +2547xx, and rejects short inputs', () => {
    assert.equal(normalizeKenyanPhoneLast9('0712 345 678'), '712345678');
    assert.equal(normalizeKenyanPhoneLast9('+254712345678'), '712345678');
    assert.equal(normalizeKenyanPhoneLast9('254110998877'), '110998877');
    assert.equal(normalizeKenyanPhoneLast9('07123'), '');
    assert.equal(normalizeKenyanPhoneLast9(null), '');
});

test('maskPhoneNumber obscures middle digits cleanly', () => {
    assert.equal(maskPhoneNumber('0712345678'), '0712***678');
    assert.equal(maskPhoneNumber('+254712345678'), '+254 712***678');
});

test('studentMatchesParentPhone matches snake_case, camelCase, and metadata phones', () => {
    const stuSnake = { id: 'u1', name: 'Amani', parent_phone: '+254722111333' };
    const stuMeta = { id: 'u2', name: 'Baraka', metadata: JSON.stringify({ motherPhone: '0733444555' }) };

    assert.equal(studentMatchesParentPhone(stuSnake, '722111333'), true);
    assert.equal(studentMatchesParentPhone(stuMeta, '0733444555'), true);
    assert.equal(studentMatchesParentPhone(stuMeta, '0799999999'), false);
});

test('extractSafeParentUpdatePayload preserves official student name and queues admin name recommendation', () => {
    const student = {
        id: 'stu_1',
        name: 'John Kamau',
        parentName: 'Mary Kamau',
        parentPhone: '0712345678',
        metadata: { house: 'Simba' },
    };

    const result = extractSafeParentUpdatePayload(student, {
        parentName: 'Mary Wanjiku Kamau',
        parentPhone: '0711222333',
        secondaryPhone: '0700111222',
        parentEmail: 'mary@example.com',
        pickupLandmark: 'Shell Petrol Station Gate B',
        recommendedStudentName: 'John Kamau Njoroge',
    });

    assert.equal(result.studentNameLocked, 'John Kamau');
    assert.equal((result.parentFields as any).name, undefined);
    assert.equal(result.parentFields.parentName, 'Mary Wanjiku Kamau');
    assert.equal(result.parentFields.parentPhone, '0711222333');
    assert.equal(result.parentFields.secondaryPhone, '0700111222');
    assert.equal(result.metadataPatch.house, 'Simba');
    assert.equal(result.metadataPatch.pickupLandmark, 'Shell Petrol Station Gate B');
    assert.ok(result.nameRecommendation);
    assert.equal(result.nameRecommendation?.currentName, 'John Kamau');
    assert.equal(result.nameRecommendation?.recommendedName, 'John Kamau Njoroge');
    assert.equal(result.nameRecommendation?.status, 'pending');
});

test('buildStudentStatementLedger merges tuition invoices, transport invoices, receipts, and skips cancelled/duplicates', () => {
    const student = { id: 'stu_1', openingBalance: 2000, createdAt: '2026-01-01' };
    const invoices = [
        { id: 'inv_1', date: '2026-01-10', description: 'Term 1 Tuition', totalAmount: 15000, status: 'pending' },
        { id: 'inv_void', date: '2026-01-11', description: 'Cancelled Fee', totalAmount: 5000, status: 'cancelled' },
    ];
    const transportInvoices = [
        {
            id: 'tinv_1',
            issuedDate: '2026-01-15',
            routeName: 'Westlands Route',
            period: 'Term 1 · 2026',
            finalAmount: 6500,
            status: 'pending',
        },
    ];
    const receipts = [
        { id: 'rec_1', date: '2026-01-12', paymentMethod: 'M-Pesa', reference: 'UAA1234', amount: 10000, status: 'completed' },
        { id: 'rec_bad', date: '2026-01-13', paymentMethod: 'Cash', amount: 3000, status: 'void' },
    ];

    const { entries, summary } = buildStudentStatementLedger(student, invoices, receipts, transportInvoices);
    assert.equal(entries.length, 4);
    assert.strictEqual(summary.totalInvoiced, 23500);
    assert.strictEqual(summary.totalPaid, 10000);
    assert.strictEqual(summary.balance, 13500);
    assert.strictEqual(entries[entries.length - 1].balance, 13500);
});

test('buildTransportShortCode and parseTransportShortPath generate and parse branded short links', () => {
    assert.equal(buildTransportShortCode({ id: 'inst_1', name: 'Kilimani Academy', code: 'KIL25' }), 'KIL25');
    assert.equal(buildTransportShortCode({ id: 'inst_abc9f2a', name: 'The Kilimani Primary School' }), 'KILIMANI-9F2A');
    assert.equal(parseTransportShortPath('/t/KILIMANI-9F2A'), 'KILIMANI-9F2A');
    assert.equal(parseTransportShortPath('/bus/khs01/'), 'khs01');
    assert.equal(parseTransportShortPath('/dashboard'), null);
});

test('handles 9-digit local phones (725272487), Excel .0 floats, multi-number fields, and formats local/intl', () => {
    assert.equal(normalizeKenyanPhoneLast9('725272487'), '725272487');
    assert.equal(normalizeKenyanPhoneLast9('725272487.0'), '725272487');
    assert.equal(normalizeKenyanPhoneLast9('0725272487'), '725272487');
    assert.equal(normalizeKenyanPhoneLast9('254725272487'), '725272487');
    assert.equal(normalizeKenyanPhoneLast9('+254725272487'), '725272487');
    assert.equal(formatKenyanPhoneLocal('725272487'), '0725272487');
    assert.equal(formatKenyanPhoneIntl('725272487'), '254725272487');

    assert.deepEqual(extractNormalizedPhonesLast9('725272487 / 0711222333'), ['725272487', '711222333']);
    const stu = { id: 's1', name: 'Grace', parent_phone: '725272487.0', metadata: { motherPhone: '711222333' } };
    assert.equal(studentMatchesParentPhone(stu, '0725272487'), true);
    assert.equal(studentMatchesParentPhone(stu, '725272487'), true);
    assert.equal(studentMatchesParentPhone(stu, '+254711222333'), true);
});

test('mergeTransportRoutesAndFees filters demo routes and prioritizes real Route Tariffs enriched with busRoutes', () => {
    const busRoutes = [
        { id: 'route_1', name: 'Route A - Main Corridor & Kilimani', startPoint: 'CBD', bus: 'Bus 01 (KDC 992P)' },
        { id: 'route_2', name: 'Route B - Residential Suburbs & Karen' },
        { id: 'r_real_1', name: 'Kitengela Express', startPoint: 'Yukos Stage', endPoint: 'School Gate' },
        { id: 'r_unbilled', name: 'Syokimau Shuttle', startPoint: 'Katani' },
    ];
    const feeSettings = [
        { routeId: 'r_real_1', routeName: 'Kitengela Express', termFee: 11500, monthlyFee: 4200, currency: 'KES' },
        { routeId: 'r_real_2', routeName: 'Athi River Route', termFee: 13000, monthlyFee: 4800, currency: 'KES' },
    ];
    const merged = mergeTransportRoutesAndFees(busRoutes, feeSettings, 60);
    assert.equal(merged.length, 2);
    assert.equal(merged[0].routeName, 'Kitengela Express');
    assert.strictEqual(merged[0].termFee, 11500);
    assert.equal(merged[0].startPoint, 'Yukos Stage');
    assert.equal(merged[1].routeName, 'Athi River Route');

    const fallbackOnly = mergeTransportRoutesAndFees(busRoutes, [], 60);
    assert.equal(fallbackOnly.length, 2);
    assert.equal(fallbackOnly[0].routeName, 'Kitengela Express');
    assert.equal(fallbackOnly[1].routeName, 'Syokimau Shuttle');
});
