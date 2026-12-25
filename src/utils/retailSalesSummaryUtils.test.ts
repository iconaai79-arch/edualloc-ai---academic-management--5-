import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUnifiedSalesSummary, normalizePaymentMode } from './retailSalesSummaryUtils.ts';

test('normalizePaymentMode maps common retail payment labels consistently', () => {
    assert.deepEqual(normalizePaymentMode('MPESA STK'), { key: 'mpesa', label: 'M-Pesa' });
    assert.deepEqual(normalizePaymentMode('m-pesa till'), { key: 'mpesa', label: 'M-Pesa' });
    assert.deepEqual(normalizePaymentMode('CASH'), { key: 'cash', label: 'Cash' });
    assert.deepEqual(normalizePaymentMode('Visa Card'), { key: 'card', label: 'Card' });
    assert.deepEqual(normalizePaymentMode('Bank Transfer'), { key: 'bank', label: 'Bank' });
    assert.deepEqual(normalizePaymentMode(''), { key: 'unspecified', label: 'Unspecified' });
});

test('buildUnifiedSalesSummary groups sales by store, agent, and payment mode in one structure', () => {
    const stores: any[] = [
        { id: 'st1', name: 'Main Shop' },
        { id: 'st2', name: 'Westlands Branch' }
    ];
    const users: any[] = [
        { id: 'u1', name: 'Alice' },
        { id: 'u2', name: 'Bob' }
    ];
    const sales: any[] = [
        { id: 's1', storeId: 'st1', agentId: 'u1', paymentMethod: 'M-Pesa', totalAmount: 1000, items: [{ quantity: 2 }], createdAt: '2026-12-01T10:00:00Z' },
        { id: 's2', storeId: 'st1', agentId: 'u1', paymentMethod: 'Cash', totalAmount: 500, items: [{ quantity: 1 }], createdAt: '2026-12-02T10:00:00Z' },
        { id: 's3', storeId: 'st1', agentId: 'u2', paymentMethod: 'M-Pesa', totalAmount: 2000, items: [{ quantity: 4 }], createdAt: '2026-12-03T10:00:00Z' },
        { id: 's4', storeId: 'st2', agentId: 'u2', paymentMethod: 'Card', totalAmount: 3000, items: [{ quantity: 1 }], createdAt: '2026-12-04T10:00:00Z' }
    ];

    const summary = buildUnifiedSalesSummary(sales, stores, users);
    assert.equal(summary.totalRevenue, 6500);
    assert.equal(summary.totalOrders, 4);
    assert.equal(summary.totalUnits, 8);

    // Stores sorted by revenue desc: Main Shop (3500), Westlands (3000)
    assert.equal(summary.stores.length, 2);
    assert.equal(summary.stores[0].storeName, 'Main Shop');
    assert.equal(summary.stores[0].revenue, 3500);
    assert.equal(summary.stores[0].agents.length, 2);
    assert.equal(summary.stores[0].modes.length, 2);
    assert.equal(summary.stores[0].sales.length, 3);
    assert.equal(summary.stores[0].agents[0].agentName, 'Bob');
    assert.equal(summary.stores[0].agents[0].revenue, 2000);

    // Agents sorted by revenue desc: Bob (5000), Alice (1500)
    assert.equal(summary.agents[0].agentName, 'Bob');
    assert.equal(summary.agents[0].revenue, 5000);
    assert.equal(summary.agents[0].stores.length, 2);

    // Modes sorted by revenue desc: M-Pesa (3000), Card (3000), Cash (500)
    assert.equal(summary.modes.length, 3);
    assert.equal(summary.modes.find(m => m.modeKey === 'mpesa')?.revenue, 3000);
    assert.equal(summary.modes.find(m => m.modeKey === 'cash')?.revenue, 500);

    // Filtering by date range + mode works
    const filtered = buildUnifiedSalesSummary(sales, stores, users, {
        startDate: '2026-12-02',
        endDate: '2026-12-04',
        modeKey: 'mpesa'
    });
    assert.equal(filtered.totalOrders, 1);
    assert.equal(filtered.totalRevenue, 2000);
});
