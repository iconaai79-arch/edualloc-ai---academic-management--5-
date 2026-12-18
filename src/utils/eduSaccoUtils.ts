/**
 * Parses a numeric value (number or PostgreSQL string like "5000.00") safely to a finite number.
 */
export const parseSaccoNum = (val: any, fallback = 0): number => {
    if (typeof val === 'number') {
        return isNaN(val) || !isFinite(val) ? fallback : val;
    }
    if (val === null || val === undefined || val === '') return fallback;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return isNaN(num) || !isFinite(num) ? fallback : num;
};

/**
 * Computes SACCO loan processing fee, total interest, total repayable, and monthly installment.
 */
export const computeSaccoLoanMath = (
    principal: number,
    monthlyRatePct: number,
    months: number,
    interestType: 'reducing' | 'flat',
    processingFeePct: number
) => {
    const p = Math.max(0, parseSaccoNum(principal, 0));
    const m = Math.max(1, Math.floor(parseSaccoNum(months, 1)));
    const r = Math.max(0, parseSaccoNum(monthlyRatePct, 0)) / 100;
    const processingFee = Math.round((p * Math.max(0, parseSaccoNum(processingFeePct, 0))) / 100);
    const totalInterest = interestType === 'flat'
        ? Math.round(p * r * m)
        : Math.round(p * r * ((m + 1) / 2));
    const totalRepayable = p + totalInterest;
    const monthlyInstallment = Math.ceil(totalRepayable / m);
    return { processingFee, totalInterest, totalRepayable, monthlyInstallment };
};

/**
 * Normalizes an EduSacco member record from camelCase/snake_case DB rows (including legacy `mem43berNumber`)
 * and coerces all numeric balance fields to finite numbers.
 */
export const normalizeSaccoMember = (raw: any, fallbackInstId = 'default_inst'): any => {
    if (!raw || typeof raw !== 'object') return raw;
    const nowIso = new Date().toISOString();
    return {
        ...raw,
        id: String(raw.id || ''),
        institutionId: String(raw.institutionId || raw.institution_id || fallbackInstId),
        userId: String(raw.userId || raw.user_id || ''),
        memberNumber: String(raw.memberNumber || raw.member_number || raw.mem43berNumber || ''),
        name: String(raw.name || 'Staff Member'),
        role: String(raw.role || 'staff'),
        phoneNumber: String(raw.phoneNumber || raw.phone_number || raw.phone || ''),
        email: raw.email ?? undefined,
        nationalId: raw.nationalId ?? raw.national_id ?? undefined,
        occupation: raw.occupation ?? undefined,
        shareCapital: Math.max(0, parseSaccoNum(raw.shareCapital ?? raw.share_capital, 0)),
        savingsBalance: Math.max(0, parseSaccoNum(raw.savingsBalance ?? raw.savings_balance, 0)),
        monthlyContribution: Math.max(0, parseSaccoNum(raw.monthlyContribution ?? raw.monthly_contribution, 0)),
        nextOfKinName: raw.nextOfKinName ?? raw.next_of_kin_name ?? undefined,
        nextOfKinPhone: raw.nextOfKinPhone ?? raw.next_of_kin_phone ?? undefined,
        status: (raw.status || 'active') as 'active' | 'prospect' | 'suspended' | 'exited',
        joinedAt: String(raw.joinedAt || raw.joined_at || raw.createdAt || raw.created_at || nowIso),
        updatedAt: String(raw.updatedAt || raw.updated_at || nowIso),
    };
};

/**
 * Normalizes an EduSacco loan product record from camelCase/snake_case DB rows.
 */
export const normalizeSaccoProduct = (raw: any, fallbackInstId = 'default_inst'): any => {
    if (!raw || typeof raw !== 'object') return raw;
    const rawType = String(raw.interestType || raw.interest_type || 'reducing').toLowerCase();
    return {
        ...raw,
        id: String(raw.id || ''),
        institutionId: String(raw.institutionId || raw.institution_id || fallbackInstId),
        name: String(raw.name || 'Staff Loan'),
        savingsMultiplier: Math.max(0, parseSaccoNum(raw.savingsMultiplier ?? raw.savings_multiplier, 3)),
        monthlyInterestRate: Math.max(0, parseSaccoNum(raw.monthlyInterestRate ?? raw.monthly_interest_rate, 1)),
        interestType: (rawType === 'flat' ? 'flat' : 'reducing') as 'reducing' | 'flat',
        maxMonths: Math.max(1, Math.floor(parseSaccoNum(raw.maxMonths ?? raw.max_months, 12))),
        processingFeePercent: Math.max(0, parseSaccoNum(raw.processingFeePercent ?? raw.processing_fee_percent, 1)),
        isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : raw.is_active !== undefined ? Boolean(raw.is_active) : true,
    };
};

/**
 * Normalizes an EduSacco loan record from camelCase/snake_case DB rows and parses JSON guarantors safely.
 */
export const normalizeSaccoLoan = (raw: any, fallbackInstId = 'default_inst'): any => {
    if (!raw || typeof raw !== 'object') return raw;
    let guarantorsRaw: any[] = [];
    if (Array.isArray(raw.guarantors)) {
        guarantorsRaw = raw.guarantors;
    } else if (typeof raw.guarantors === 'string') {
        try {
            const parsed = JSON.parse(raw.guarantors);
            if (Array.isArray(parsed)) guarantorsRaw = parsed;
        } catch {
            guarantorsRaw = [];
        }
    }
    const guarantors = guarantorsRaw.map(g => ({
        memberId: String(g?.memberId || g?.member_id || ''),
        memberName: String(g?.memberName || g?.member_name || 'Guarantor'),
        phoneNumber: g?.phoneNumber ?? g?.phone_number ?? undefined,
        guaranteedAmount: Math.max(0, parseSaccoNum(g?.guaranteedAmount ?? g?.guaranteed_amount, 0)),
        status: (g?.status || 'pending') as 'pending' | 'accepted' | 'declined',
        otpCode: g?.otpCode ?? g?.otp_code ?? undefined,
        acceptedAt: g?.acceptedAt ?? g?.accepted_at ?? undefined,
    }));

    const rawInterestType = String(raw.interestType || raw.interest_type || 'reducing').toLowerCase();
    const principal = Math.max(0, parseSaccoNum(raw.principal, 0));
    const totalRepayable = Math.max(0, parseSaccoNum(raw.totalRepayable ?? raw.total_repayable, principal));
    const amountPaid = Math.max(0, parseSaccoNum(raw.amountPaid ?? raw.amount_paid, 0));
    const balanceRemaining = raw.balanceRemaining !== undefined || raw.balance_remaining !== undefined
        ? Math.max(0, parseSaccoNum(raw.balanceRemaining ?? raw.balance_remaining, 0))
        : Math.max(0, totalRepayable - amountPaid);

    return {
        ...raw,
        id: String(raw.id || ''),
        institutionId: String(raw.institutionId || raw.institution_id || fallbackInstId),
        memberId: String(raw.memberId || raw.member_id || ''),
        memberName: String(raw.memberName || raw.member_name || 'Staff Member'),
        memberNumber: String(raw.memberNumber || raw.member_number || raw.mem43berNumber || ''),
        productId: String(raw.productId || raw.product_id || ''),
        productName: String(raw.productName || raw.product_name || 'Staff Loan'),
        principal,
        interestRate: Math.max(0, parseSaccoNum(raw.interestRate ?? raw.interest_rate, 0)),
        interestType: (rawInterestType === 'flat' ? 'flat' : 'reducing') as 'reducing' | 'flat',
        months: Math.max(1, Math.floor(parseSaccoNum(raw.months, 12))),
        processingFee: Math.max(0, parseSaccoNum(raw.processingFee ?? raw.processing_fee, 0)),
        totalInterest: Math.max(0, parseSaccoNum(raw.totalInterest ?? raw.total_interest, 0)),
        totalRepayable,
        monthlyInstallment: Math.max(0, parseSaccoNum(raw.monthlyInstallment ?? raw.monthly_installment, 0)),
        amountPaid,
        balanceRemaining,
        guarantors,
        status: (raw.status || 'pending_approval') as 'pending_approval' | 'active' | 'cleared' | 'rejected',
        disbursementMode: raw.disbursementMode ?? raw.disbursement_mode ?? undefined,
        disbursementRef: raw.disbursementRef ?? raw.disbursement_ref ?? undefined,
        disbursedAt: raw.disbursedAt ?? raw.disbursed_at ?? undefined,
        approvedBy: raw.approvedBy ?? raw.approved_by ?? undefined,
        purpose: raw.purpose ?? undefined,
        createdAt: String(raw.createdAt || raw.created_at || new Date().toISOString()),
    };
};

/**
 * Normalizes an EduSacco transaction record from camelCase/snake_case DB rows.
 */
export const normalizeSaccoTransaction = (raw: any, fallbackInstId = 'default_inst'): any => {
    if (!raw || typeof raw !== 'object') return raw;
    return {
        ...raw,
        id: String(raw.id || ''),
        institutionId: String(raw.institutionId || raw.institution_id || fallbackInstId),
        memberId: String(raw.memberId || raw.member_id || ''),
        memberName: String(raw.memberName || raw.member_name || 'Staff Member'),
        memberNumber: String(raw.memberNumber || raw.member_number || raw.mem43berNumber || ''),
        type: (raw.type || 'savings_deposit') as 'savings_deposit' | 'share_capital' | 'loan_disbursement' | 'loan_repayment' | 'dividend' | 'withdrawal',
        amount: Math.max(0, parseSaccoNum(raw.amount, 0)),
        mode: (raw.mode || 'internal') as 'payroll_checkoff' | 'cash' | 'mpesa' | 'bank' | 'ncba' | 'internal',
        reference: String(raw.reference || ''),
        notes: raw.notes ?? undefined,
        recordedBy: String(raw.recordedBy || raw.recorded_by || 'System'),
        createdAt: String(raw.createdAt || raw.created_at || new Date().toISOString()),
    };
};

/**
 * Generates the next unique sequential SAC-XXXX member number based on existing members.
 */
export const generateNextSaccoMemberNumber = (members: Array<{ memberNumber?: string }>): string => {
    let maxNum = 0;
    for (const m of members || []) {
        const match = String(m?.memberNumber || '').match(/(\d+)$/);
        if (match) {
            const n = parseInt(match[1], 10);
            if (!isNaN(n) && n > maxNum) maxNum = n;
        }
    }
    return `SAC-${String(maxNum + 1).padStart(4, '0')}`;
};
