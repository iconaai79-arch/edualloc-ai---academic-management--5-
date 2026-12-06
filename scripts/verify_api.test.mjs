import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { spawn } from 'node:child_process';
import pingHandler from '../api/ping.js';

function getFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.unref();
        srv.on('error', reject);
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            const port = typeof addr === 'object' && addr ? addr.port : 39876;
            srv.close(() => resolve(port));
        });
    });
}

test('api/ping handler responds with status 200 and ok payload', () => {
    let statusCode = 0;
    let body = null;
    const res = {
        status(code) {
            statusCode = code;
            return this;
        },
        json(payload) {
            body = payload;
            return this;
        },
    };
    pingHandler({}, res);
    assert.equal(statusCode, 200);
    assert.deepEqual(body, { status: 'ok', message: 'API infrastructure is working' });
});

test('server.js serves /health, /ping, and CORS preflight on ephemeral port', async () => {
    const port = await getFreePort();
    const proc = spawn(process.execPath, ['server.js'], {
        env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('server.js startup timed out')), 8000);
            proc.stdout.on('data', chunk => {
                if (chunk.toString().includes('Running on http://')) {
                    clearTimeout(timer);
                    resolve();
                }
            });
            proc.on('exit', code => {
                clearTimeout(timer);
                reject(new Error(`server.js exited early with code ${code}`));
            });
        });

        const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
        assert.equal(healthRes.status, 200);
        assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(healthRes.headers.get('x-frame-options'), 'SAMEORIGIN');
        assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
        const healthJson = await healthRes.json();
        assert.equal(healthJson.status, 'ok');
        assert.equal(healthJson.app, 'EduAI Automation');

        const pingRes = await fetch(`http://127.0.0.1:${port}/ping`);
        assert.equal(pingRes.status, 200);
        const pingJson = await pingRes.json();
        assert.equal(pingJson.status, 'ok');

        const optRes = await fetch(`http://127.0.0.1:${port}/health`, { method: 'OPTIONS' });
        assert.equal(optRes.status, 200);
        assert.equal(optRes.headers.get('access-control-allow-origin'), '*');
    } finally {
        proc.kill();
    }
});
