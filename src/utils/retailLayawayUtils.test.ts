import test from 'node:test';
import assert from 'node:assert/strict';
import {
    generateLayawayPlanNumber,
    normalizeLayawayPlan,
    normalizeLayawayPayment,
    computeLayawayProgress,
    applyLayawayInstallment,
    canHandOverLayawayPlan,
    computeLayawayCommissions,
    computeLayawayStockDelta,
} from './retailLayawayUtils.ts';

test('generateLayawayPlanNumber formats sequential LP-YYYY-XXXX numbers', () => {
    const year = new Date().getFullYear();
    const num1 = generateLayawayPlanNumber(0);
    assert.ok(num1.startsWith(`LP-${year}-0001-`));
    const num2 = generateLayawayPlanNumber(14);
    assert.equal(num2, `LP-${year}-0015`);
});

test('normalizeLayawayPlan and normalizeLayawayPayment coerce snake_case PG fields and JSON items', () => {
    const plan = normalizeLayawayPlan({
        id: 'rlp_1',
        institution_id: 'inst_ret_1',
        plan_number: 'LP-2026-0001',
        customer_name: 'Alice Wanjiku',
        customer_phone: '0712345678',
        agent_id: 'u_agent_1',
        items: JSON.stringify([{ item_id: 'item_tv', name: 'Smart TV 43"', quantity: '1', unit_price: '25000', base_price: '21000' }]),
        total_amount: '25000.00',
        deposit_amount: '5000.00',
        amount_paid: '5000.00',
        status: 'active',
        stock_reserved: true,
        created_at: '2026-12-01T10:00:00Z'
    });

    assert.equal(plan.institutionId, 'inst_ret_1');
    assert.equal(plan.planNumber, 'LP-2026-0001');
    assert.equal(plan.customerName, 'Alice Wanjiku');
    assert.equal(plan.items.length, 1);
    assert.strictEqual(plan.items[0].itemId, 'item_tv');
    assert.strictEqual(plan.items[0].unitPrice, 25000);
    assert.strictEqual(plan.items[0].basePrice, 21000);
    assert.strictEqual(plan.totalAmount, 25000);
    assert.strictEqual(plan.amountPaid, 5000);
    assert.strictEqual(plan.balanceRemaining, 20000);
    assert.equal(plan.status, 'active');

    const payment = normalizeLayawayPayment({
        id: 'rlpay_1',
        institution_id: 'inst_ret_1',
        plan_id: 'rlp_1',
        amount: '5000.00',
        payment_method: 'mpesa',
        reference_code: 'UAB123XYZ',
        balance_after: '20000.00'
    });
    assert.equal(payment.planId, 'rlp_1');
    assert.strictEqual(payment.amount, 5000);
    assert.equal(payment.paymentMethod, 'mpesa');
    assert.equal(payment.referenceCode, 'UAB123XYZ');
    assert.strictEqual(payment.balanceAfter, 20000);
});

test('applyLayawayInstallment tracks partial progress, rejects overpayment, and marks ready_for_pickup at zero balance', () => {
    const plan = normalizeLayawayPlan({
        id: 'rlp_2',
        institution_id: 'inst_ret_1',
        plan_number: 'LP-2026-0002',
        customer_name: 'Bob Kamau',
        customer_phone: '0722000111',
        items: [{ itemId: 'i1', name: 'Fridge', quantity: 1, unitPrice: 30000, basePrice: 24000 }],
        totalAmount: 30000,
        depositAmount: 10000,
        amountPaid: 10000,
        status: 'active',
        stockReserved: true,
        createdAt: '2026-12-01T10:00:00Z'
    });

    assert.throws(() => applyLayawayInstallment(plan, 25000), /exceeds remaining balance/);
    assert.throws(() => applyLayawayInstallment(plan, 0), /greater than zero/);

    const afterMid = applyLayawayInstallment(plan, 10000);
    assert.strictEqual(afterMid.amountPaid, 20000);
    assert.strictEqual(afterMid.balanceRemaining, 10000);
    assert.equal(afterMid.status, 'active');

    const progress = computeLayawayProgress(30000, afterMid.amountPaid);
    assert.strictEqual(progress.percentPaid, 67);
    assert.equal(progress.isFullyPaid, false);

    const updatedPlan = { ...plan, ...afterMid };
    const afterFinal = applyLayawayInstallment(updatedPlan, 10000);
    assert.strictEqual(afterFinal.amountPaid, 30000);
    assert.strictEqual(afterFinal.balanceRemaining, 0);
    assert.equal(afterFinal.status, 'ready_for_pickup');
});

test('canHandOverLayawayPlan strictly blocks pickup while balance > 0 and allows once ready_for_pickup', () => {
    const activePlan = normalizeLayawayPlan({
        id: 'rlp_3',
        institutionId: 'inst_1',
        planNumber: 'LP-2026-0003',
        customerName: 'Carol',
        customerPhone: '0700111222',
        items: [{ itemId: 'i1', name: 'Phone', quantity: 1, unitPrice: 15000 }],
        totalAmount: 15000,
        amountPaid: 10000,
        status: 'active',
        stockReserved: true,
        createdAt: '2026-12-01T10:00:00Z'
    });
    const gatePending = canHandOverLayawayPlan(activePlan);
    assert.equal(gatePending.allowed, false);
    assert.match(gatePending.reason || '', /Clear remaining balance/);

    const paidPlan = normalizeLayawayPlan({ ...activePlan, amountPaid: 15000, balanceRemaining: 0, status: 'ready_for_pickup' });
    const gateReady = canHandOverLayawayPlan(paidPlan);
    assert.equal(gateReady.allowed, true);

    const handedPlan = normalizeLayawayPlan({ ...paidPlan, status: 'handed_over' });
    assert.equal(canHandOverLayawayPlan(handedPlan).allowed, false);
});

test('computeLayawayCommissions and computeLayawayStockDelta compute completion commissions and reserve/restock deltas', () => {
    const plan = normalizeLayawayPlan({
        id: 'rlp_4',
        institutionId: 'inst_1',
        planNumber: 'LP-2026-0004',
        customerName: 'Dan',
        customerPhone: '0711999888',
        agentId: 'agent_9',
        items: [
            { itemId: 'item_a', name: 'Item A', quantity: 2, unitPrice: 1200, basePrice: 1000 },
            { itemId: 'item_b', name: 'Item B', quantity: 1, unitPrice: 500, basePrice: 500 }
        ],
        totalAmount: 2900,
        amountPaid: 2900,
        status: 'ready_for_pickup',
        stockReserved: true,
        createdAt: '2026-12-01T10:00:00Z'
    });

    const comms = computeLayawayCommissions(plan, 'sale_123');
    assert.equal(comms.length, 1);
    assert.strictEqual(comms[0].commissionAmount, 400);
    assert.equal(comms[0].agentId, 'agent_9');
    assert.equal(comms[0].saleId, 'sale_123');

    const reserve = computeLayawayStockDelta(plan.items, 'reserve');
    assert.strictEqual(reserve.get('item_a'), -2);
    assert.strictEqual(reserve.get('item_b'), -1);

    const restock = computeLayawayStockDelta(plan.items, 'restock');
    assert.strictEqual(restock.get('item_a'), 2);
    assert.strictEqual(restock.get('item_b'), 1);
});
