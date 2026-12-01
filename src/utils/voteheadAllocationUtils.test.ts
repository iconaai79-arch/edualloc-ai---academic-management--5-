import test from 'node:test';
import assert from 'node:assert/strict';
import { computeVoteHeadSplit } from './voteheadAllocationUtils.ts';

const priorities = [
    'Tuition & Academic Fees',
    'Transport / Bus Service',
    'Lunch & Catering',
    'Activity, Sports & Clubs',
];

test('computeVoteHeadSplit falls back to single Tuition allocation when disabled or amount <= 0', () => {
    assert.deepEqual(computeVoteHeadSplit([], 5000, priorities, false), {
        allocations: [{ voteHead: 'Tuition & School Fees', amount: 5000 }],
        summary: 'Tuition: 5,000',
    });
    assert.deepEqual(computeVoteHeadSplit([], 0, priorities, true), {
        allocations: [{ voteHead: 'Tuition & School Fees', amount: 0 }],
        summary: 'Tuition: 0',
    });
});

test('computeVoteHeadSplit allocates in priority order using keyword heuristics and skips paid/cancelled invoices', () => {
    const invoices = [
        {
            id: 'inv-paid',
            status: 'paid',
            items: [{ description: 'School Bus Term 1', amount: 9000 }],
        },
        {
            id: 'inv-cancelled',
            status: 'cancelled',
            items: [{ description: 'Meal Plan', amount: 9000 }],
        },
        {
            id: 'inv-open',
            status: 'issued',
            items: [
                { description: 'Hot Meal Plan', amount: 3000 },
                { description: 'Morning Bus Shuttle', amount: 2000 },
                { description: 'Academic Course Tuition', amount: 4000 },
            ],
        },
    ];

    // Pay 5500 -> clears Tuition (4000), then partial Transport (1500)
    const res = computeVoteHeadSplit(invoices, 5500, priorities, true);
    assert.deepEqual(res.allocations, [
        {
            voteHead: 'Tuition & Academic Fees',
            amount: 4000,
            invoiceId: 'inv-open',
            description: 'Academic Course Tuition',
        },
        {
            voteHead: 'Transport / Bus Service',
            amount: 1500,
            invoiceId: 'inv-open',
            description: 'Morning Bus Shuttle',
        },
    ]);
    assert.equal(res.summary, 'Tuition: 4,000 · Transport: 1,500');
});

test('computeVoteHeadSplit merges overpayments into primary head or emits Prepaid Credit when no invoices exist', () => {
    const invoices = [
        {
            id: 'inv-1',
            status: 'issued',
            items: [
                { description: 'Term 1 Course Fee', amount: 4000 },
                { description: 'Sports Club', amount: 1000 },
            ],
        },
    ];

    // 7000 clears Tuition (4000) + Activity (1000), then merges leftover 2000 into Tuition -> 6000
    const overpaid = computeVoteHeadSplit(invoices, 7000, priorities, true);
    assert.equal(overpaid.allocations.length, 2);
    assert.equal(overpaid.allocations[0].voteHead, 'Tuition & Academic Fees');
    assert.equal(overpaid.allocations[0].amount, 6000);
    assert.equal(overpaid.allocations[1].voteHead, 'Activity, Sports & Clubs');
    assert.equal(overpaid.allocations[1].amount, 1000);

    // No unpaid invoices -> Prepaid / General Fee Credit
    const credit = computeVoteHeadSplit([], 2500, priorities, true);
    assert.deepEqual(credit.allocations, [
        {
            voteHead: 'Tuition & Academic Fees',
            amount: 2500,
            description: 'Prepaid / General Fee Credit',
        },
    ]);
});
