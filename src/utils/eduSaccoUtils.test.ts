import test from 'node:test';
import assert from 'node:assert/strict';
import {
    parseSaccoNum,
    computeSaccoLoanMath,
    normalizeSaccoMember,
    normalizeSaccoProduct,
    normalizeSaccoLoan,
    normalizeSaccoTransaction,
    generateNextSaccoMemberNumber,
} from './eduSaccoUtils.ts';

test('normalizeSaccoMember handles legacy mem43berNumber, snake_case PostgreSQL fields, and string numeric coercion', () => {
    const member = normalizeSaccoMember({
        id: 'm1',
        institution_id: 'inst_1',
        user_id: 'u1',
        mem43berNumber: 'SAC-0007',
        name: 'Jane Teacher',
        phone_number: '0712345678',
        share_capital: '2500.00',
        savings_balance: '12000.50',
        monthly_contribution: '3000',
        next_of_kin_name: 'John Teacher',
        next_of_kin_phone: '0700000001',
    });

    assert.equal(member.institutionId, 'inst_1');
    assert.equal(member.userId, 'u1');
    assert.equal(member.memberNumber, 'SAC-0007');
    assert.equal(member.phoneNumber, '0712345678');
    assert.strictEqual(member.shareCapital, 2500);
    assert.strictEqual(member.savingsBalance, 12000.5);
    assert.strictEqual(member.monthlyContribution, 3000);
    assert.equal(member.role, 'staff');
    assert.equal(member.status, 'active');
});

test('normalizeSaccoLoan coerces string numeric fields and parses JSON-encoded guarantors safely', () => {
    const loan = normalizeSaccoLoan({
        id: 'l1',
        member_id: 'm1',
        member_name: 'Jane Teacher',
        member_number: 'SAC-0007',
        product_id: 'p1',
        product_name: 'Emergency',
        principal: '10000.00',
        interest_rate: '1.0',
        interest_type: 'flat',
        months: '5',
        processing_fee: '100.00',
        total_interest: '500.00',
        total_repayable: '10500.00',
        monthly_installment: '2100.00',
        amount_paid: '4200.00',
        guarantors: JSON.stringify([
            { member_id: 'm2', member_name: 'Alice', guaranteed_amount: '5000.00', otp_code: '123456' },
        ]),
    });

    assert.strictEqual(loan.principal, 10000);
    assert.strictEqual(loan.totalRepayable, 10500);
    assert.strictEqual(loan.amountPaid, 4200);
    assert.strictEqual(loan.balanceRemaining, 6300);
    assert.equal(loan.status, 'pending_approval');
    assert.equal(loan.guarantors.length, 1);
    assert.strictEqual(loan.guarantors[0].guaranteedAmount, 5000);
    assert.equal(loan.guarantors[0].otpCode, '123456');
    assert.equal(loan.guarantors[0].status, 'pending');
});

test('normalizeSaccoTransaction and normalizeSaccoProduct handle missing defaults and snake_case', () => {
    const tx = normalizeSaccoTransaction({
        id: 't1',
        member_id: 'm1',
        member_name: 'Jane',
        amount: '1500.00',
    });
    assert.strictEqual(tx.amount, 1500);
    assert.equal(tx.type, 'savings_deposit');
    assert.equal(tx.mode, 'internal');

    const prod = normalizeSaccoProduct({
        id: 'p1',
        name: 'Dev Loan',
        savings_multiplier: '3',
        monthly_interest_rate: '1.5',
        interest_type: 'FLAT',
        max_months: '24',
        processing_fee_percent: '2',
        is_active: false,
    });
    assert.strictEqual(prod.savingsMultiplier, 3);
    assert.strictEqual(prod.monthlyInterestRate, 1.5);
    assert.equal(prod.interestType, 'flat');
    assert.strictEqual(prod.maxMonths, 24);
    assert.equal(prod.isActive, false);
});

test('computeSaccoLoanMath computes reducing and flat loan math accurately', () => {
    const reducing = computeSaccoLoanMath(10000, 1, 6, 'reducing', 1);
    // p=10000, r=0.01, m=6 => processingFee=100, interest=round(10000*0.01*3.5)=350, repayable=10350, monthly=ceil(10350/6)=1725
    assert.deepEqual(reducing, {
        processingFee: 100,
        totalInterest: 350,
        totalRepayable: 10350,
        monthlyInstallment: 1725,
    });

    const flat = computeSaccoLoanMath(10000, 1.5, 4, 'flat', 2);
    // processingFee=200, interest=round(10000*0.015*4)=600, repayable=10600, monthly=2650
    assert.deepEqual(flat, {
        processingFee: 200,
        totalInterest: 600,
        totalRepayable: 10600,
        monthlyInstallment: 2650,
    });
    assert.equal(parseSaccoNum('KES 4,500.75'), 4500.75);
});

test('generateNextSaccoMemberNumber handles empty lists and gaps without duplicates', () => {
    assert.equal(generateNextSaccoMemberNumber([]), 'SAC-0001');
    assert.equal(
        generateNextSaccoMemberNumber([{ memberNumber: 'SAC-0001' }, { memberNumber: 'SAC-0005' }]),
        'SAC-0006'
    );
});
