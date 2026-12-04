import test from 'node:test';
import assert from 'node:assert/strict';
import {
    escapeHtml,
    sanitizeInput,
    maskPii,
    isUserAuthorized,
} from './securityUtils.ts';

test('escapeHtml escapes XSS characters and handles null/undefined/numbers', () => {
    assert.equal(escapeHtml(null), '');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml(42), '42');
    assert.equal(
        escapeHtml(`<script>alert("x" & 'y')</script>`),
        '&lt;script&gt;alert(&quot;x&quot; &amp; &#039;y&#039;)&lt;/script&gt;'
    );
});

test('sanitizeInput strips script tags and SQL injection fragments', () => {
    assert.equal(sanitizeInput(''), '');
    assert.equal(
        sanitizeInput('  Hello <script>evil()</script> World --; DROP TABLE users; '),
        'Hello  World TABLE users;'
    );
});

test('maskPii obscures phone numbers, emails, and national IDs', () => {
    assert.equal(maskPii('0712345678', 'phone'), '0712 *** *** 78');
    assert.equal(maskPii('12345', 'phone'), '***');
    assert.equal(maskPii('bursar@school.ac.ke', 'email'), 'b***r@school.ac.ke');
    assert.equal(maskPii('ab@x.ke', 'email'), '***@x.ke');
    assert.equal(maskPii('34567890', 'id'), '34****90');
    assert.equal(maskPii('1234', 'id'), '****');
});

test('isUserAuthorized grants super_admin and checks allowedRoles strictly', () => {
    assert.equal(isUserAuthorized(null, ['admin']), false);
    assert.equal(isUserAuthorized('super_admin', ['bursar']), true);
    assert.equal(isUserAuthorized('security', ['security', 'admin']), true);
    assert.equal(isUserAuthorized('student', ['security', 'admin']), false);
});
