import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildStaffReferralUrl,
    calculateReferralCommission,
    generateStaffReferralCode,
    isSelfReferral
} from './staffReferralUtils.ts';

test('generateStaffReferralCode is deterministic and prefers saved metadata code', () => {
    const code1 = generateStaffReferralCode({ id: 'u_abc123', name: 'Mary Wanjiku' });
    const code2 = generateStaffReferralCode({ id: 'u_abc123', name: 'Mary Wanjiku' });
    assert.equal(code1, code2);
    assert.match(code1, /^MARYW[A-Z0-9]{4}$/);

    const saved = generateStaffReferralCode({ id: 'u_1', name: 'John', metadata: { referralCode: 'john2026' } });
    assert.equal(saved, 'JOHN2026');
});

test('buildStaffReferralUrl builds marketplace, store, and product deep links', () => {
    assert.equal(
        buildStaffReferralUrl('https://eduai.co.ke/', 'MARY1234'),
        'https://eduai.co.ke/?view=marketplace&ref=MARY1234'
    );
    assert.equal(
        buildStaffReferralUrl('https://eduai.co.ke', 'MARY1234', { storeSlug: 'alpha-tech', productId: 'p99' }),
        'https://eduai.co.ke/?store=alpha-tech&product=p99&ref=MARY1234'
    );
});

test('calculateReferralCommission handles percent_sale, percent_margin, flat_per_unit, and disabled state', () => {
    assert.equal(
        calculateReferralCommission({ enabled: true, mode: 'percent_sale', ratePercent: 5 }, { basePrice: 800, soldPrice: 1000, quantity: 2 }),
        100
    );
    assert.equal(
        calculateReferralCommission({ enabled: true, mode: 'percent_margin', ratePercent: 10 }, { basePrice: 800, soldPrice: 1000, quantity: 2 }),
        40
    );
    assert.equal(
        calculateReferralCommission({ enabled: true, mode: 'percent_margin', ratePercent: 10 }, { basePrice: 1200, soldPrice: 1000, quantity: 2 }),
        0
    );
    assert.equal(
        calculateReferralCommission({ enabled: true, mode: 'flat_per_unit', flatAmount: 250 }, { basePrice: 800, soldPrice: 1000, quantity: 3 }),
        750
    );
    assert.equal(
        calculateReferralCommission({ enabled: false, mode: 'percent_sale', ratePercent: 5 }, { basePrice: 800, soldPrice: 1000, quantity: 2 }),
        0
    );
});

test('isSelfReferral blocks matching email or last-9-digit phone number', () => {
    assert.equal(isSelfReferral({ phoneNumber: '+254712345678', email: 'mary@shop.co.ke' }, '0712345678', 'other@x.com'), true);
    assert.equal(isSelfReferral({ phoneNumber: '0700000000', email: 'mary@shop.co.ke' }, '0799999999', 'MARY@shop.co.ke'), true);
    assert.equal(isSelfReferral({ phoneNumber: '0711111111', email: 'mary@shop.co.ke' }, '0722222222', 'buyer@x.com'), false);
});
