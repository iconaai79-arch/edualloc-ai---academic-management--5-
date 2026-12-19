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
        status: (raw.status || 'pending_approval') as 'pending_approval' | 'credit_committee' | 'approved_pending_disbursement' | 'active' | 'cleared' | 'rejected',
        disbursementMode: raw.disbursementMode ?? raw.disbursement_mode ?? undefined,
        disbursementRef: raw.disbursementRef ?? raw.disbursement_ref ?? undefined,
        disbursedAt: raw.disbursedAt ?? raw.disbursed_at ?? undefined,
        approvedBy: raw.approvedBy ?? raw.approved_by ?? undefined,
        collateralType: raw.collateralType ?? raw.collateral_type ?? 'none',
        collateralDescription: raw.collateralDescription ?? raw.collateral_description ?? undefined,
        collateralValue: Math.max(0, parseSaccoNum(raw.collateralValue ?? raw.collateral_value, 0)),
        latePenaltyRatePct: Math.max(0, parseSaccoNum(raw.latePenaltyRatePct ?? raw.late_penalty_rate_pct, 5)),
        approvalHistory: Array.isArray(raw.approvalHistory) ? raw.approvalHistory : Array.isArray(raw.approval_history) ? raw.approval_history : [],
        rejectionReason: raw.rejectionReason ?? raw.rejection_reason ?? undefined,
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

export interface SaccoAmortizationRow {
    installmentNo: number;
    dueDate: string;
    principalPart: number;
    interestPart: number;
    totalDue: number;
    remainingBalance: number;
    latePenalty: number;
    status: 'PAID' | 'OVERDUE' | 'UPCOMING';
}

/**
 * Generates a month-by-month loan amortization schedule with paid/overdue status and late penalties.
 */
export const buildSaccoAmortizationSchedule = (loan: {
    principal: number;
    interestRate: number;
    interestType: 'reducing' | 'flat';
    months: number;
    monthlyInstallment: number;
    totalRepayable: number;
    amountPaid: number;
    disbursedAt?: string;
    createdAt?: string;
    latePenaltyRatePct?: number;
}): SaccoAmortizationRow[] => {
    const months = Math.max(1, Math.floor(loan.months || 1));
    const principal = Math.max(0, Number(loan.principal || 0));
    const rate = Math.max(0, Number(loan.interestRate || 0)) / 100;
    const penaltyPct = Math.max(0, Number(loan.latePenaltyRatePct ?? 5)) / 100;
    const startDate = new Date(loan.disbursedAt || loan.createdAt || Date.now());
    const now = new Date();

    let remainingPrincipal = principal;
    let remainingPaidPool = Math.max(0, Number(loan.amountPaid || 0));
    const rows: SaccoAmortizationRow[] = [];

    for (let i = 1; i <= months; i++) {
        const due = new Date(startDate);
        due.setMonth(due.getMonth() + i);

        let interestPart = 0;
        let principalPart = 0;
        if (loan.interestType === 'flat') {
            interestPart = Math.round(principal * rate * 100) / 100;
            principalPart = Math.round((principal / months) * 100) / 100;
        } else {
            interestPart = Math.round(remainingPrincipal * rate * 100) / 100;
            principalPart = Math.round(Math.max(0, (loan.monthlyInstallment || (principal / months)) - interestPart) * 100) / 100;
            if (i === months || principalPart > remainingPrincipal) {
                principalPart = Math.round(remainingPrincipal * 100) / 100;
            }
        }
        const totalDue = Math.round((principalPart + interestPart) * 100) / 100;
        remainingPrincipal = Math.max(0, Math.round((remainingPrincipal - principalPart) * 100) / 100);

        let status: 'PAID' | 'OVERDUE' | 'UPCOMING' = 'UPCOMING';
        let latePenalty = 0;
        if (remainingPaidPool >= totalDue - 1) {
            status = 'PAID';
            remainingPaidPool = Math.max(0, remainingPaidPool - totalDue);
        } else if (due < now) {
            status = 'OVERDUE';
            const unpaidSlice = Math.max(0, totalDue - remainingPaidPool);
            remainingPaidPool = 0;
            latePenalty = Math.round(unpaidSlice * penaltyPct * 100) / 100;
        } else {
            remainingPaidPool = 0;
        }

        rows.push({
            installmentNo: i,
            dueDate: due.toISOString(),
            principalPart,
            interestPart,
            totalDue,
            remainingBalance: remainingPrincipal,
            latePenalty,
            status,
        });
    }

    return rows;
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
