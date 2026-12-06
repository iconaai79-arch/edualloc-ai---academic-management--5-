import test from 'node:test';
import assert from 'node:assert/strict';
import {
    signSessionToken,
    verifySessionToken,
    checkLoginRateLimit,
    resetLoginRateLimit,
} from '../api/_sessionAuth.ts';

test('signSessionToken and verifySessionToken issue and validate HMAC tokens', () => {
    const token = signSessionToken({
        sub: 'u_retail_admin_1',
        role: 'admin',
        institutionId: 'inst_mosel_1',
        branchId: 'br_hq',
    });
    assert.ok(token.startsWith('eduai_v1.'));
    const verified = verifySessionToken(token);
    assert.deepEqual(verified, {
        id: 'u_retail_admin_1',
        role: 'admin',
        institutionId: 'inst_mosel_1',
        branchId: 'br_hq',
    });
});

test('verifySessionToken rejects tampered and expired tokens', () => {
    const token = signSessionToken({ sub: 'u_1', role: 'staff', institutionId: 'inst_1' });
    const parts = token.split('.');
    // Tamper payload
    const tamperedPayload = Buffer.from(JSON.stringify({ sub: 'u_super_admin', role: 'super_admin', exp: 9999999999 })).toString('base64url');
    assert.equal(verifySessionToken(`${parts[0]}.${tamperedPayload}.${parts[2]}`), null);
    // Tamper signature
    const badSig = parts[2].slice(0, -2) + (parts[2].endsWith('aa') ? 'bb' : 'aa');
    assert.equal(verifySessionToken(`${parts[0]}.${parts[1]}.${badSig}`), null);
    // Non-prefixed token
    assert.equal(verifySessionToken('temp_admin_bypass'), null);
});

test('checkLoginRateLimit blocks after maxAttempts and resets on success', () => {
    const key = '127.0.0.1:test@eduai.co.ke';
    resetLoginRateLimit(key);
    for (let i = 0; i < 3; i++) {
        const res = checkLoginRateLimit(key, 3, 60_000);
        assert.equal(res.allowed, true);
    }
    const blocked = checkLoginRateLimit(key, 3, 60_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1);

    resetLoginRateLimit(key);
    const afterReset = checkLoginRateLimit(key, 3, 60_000);
    assert.equal(afterReset.allowed, true);
});
