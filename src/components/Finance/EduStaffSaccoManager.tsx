import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { User, Institution, SmsConfig } from '../../types';
import { apiService } from '../../services/apiService';
import { WalletIcon } from '../icons/WalletIcon';
import { BanknotesIcon } from '../icons/BanknotesIcon';
import { UserGroupIcon } from '../icons/UserGroupIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
import { XIcon } from '../icons/XIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { ShieldCheckIcon } from '../icons/ShieldCheckIcon';
import {
    parseSaccoNum,
    computeSaccoLoanMath,
    normalizeSaccoMember,
    normalizeSaccoProduct,
    normalizeSaccoLoan,
    normalizeSaccoTransaction,
    generateNextSaccoMemberNumber,
    buildSaccoAmortizationSchedule,
} from '../../utils/eduSaccoUtils';

export interface EduSaccoMember {
    id: string;
    institutionId: string;
    userId: string;
    memberNumber: string;
    name: string;
    role: string;
    phoneNumber: string;
    email?: string;
    nationalId?: string;
    occupation?: string;
    shareCapital: number;
    savingsBalance: number;
    monthlyContribution: number;
    nextOfKinName?: string;
    nextOfKinPhone?: string;
    status: 'active' | 'prospect' | 'suspended' | 'exited';
    joinedAt: string;
    updatedAt: string;
}

export interface EduSaccoLoanProduct {
    id: string;
    institutionId: string;
    name: string;
    savingsMultiplier: number; // e.g. 3 => up to 3x savings
    monthlyInterestRate: number; // % per month e.g. 1.0
    interestType: 'reducing' | 'flat';
    maxMonths: number;
    processingFeePercent: number;
    isActive: boolean;
}

export interface EduSaccoGuarantor {
    memberId: string;
    memberName: string;
    phoneNumber?: string;
    guaranteedAmount: number;
    status?: 'pending' | 'accepted' | 'declined';
    otpCode?: string;
    acceptedAt?: string;
}

export interface EduSaccoLoan {
    id: string;
    institutionId: string;
    memberId: string;
    memberName: string;
    memberNumber: string;
    productId: string;
    productName: string;
    principal: number;
    interestRate: number;
    interestType: 'reducing' | 'flat';
    months: number;
    processingFee: number;
    totalInterest: number;
    totalRepayable: number;
    monthlyInstallment: number;
    amountPaid: number;
    balanceRemaining: number;
    guarantors: EduSaccoGuarantor[];
    status: 'pending_approval' | 'credit_committee' | 'approved_pending_disbursement' | 'active' | 'cleared' | 'rejected';
    disbursementMode?: 'cash' | 'bank' | 'mpesa' | 'ncba';
    disbursementRef?: string;
    disbursedAt?: string;
    approvedBy?: string;
    purpose?: string;
    collateralType?: 'none' | 'logbook' | 'title_deed' | 'payslip' | 'group_guarantee' | 'chattel';
    collateralDescription?: string;
    collateralValue?: number;
    latePenaltyRatePct?: number;
    approvalHistory?: Array<{
        stage: string;
        action: 'submitted' | 'appraised' | 'committee_approved' | 'disbursed' | 'rejected';
        actor: string;
        notes?: string;
        timestamp: string;
    }>;
    rejectionReason?: string;
    createdAt: string;
}

export interface EduSaccoTransaction {
    id: string;
    institutionId: string;
    memberId: string;
    memberName: string;
    memberNumber: string;
    type: 'savings_deposit' | 'share_capital' | 'loan_disbursement' | 'loan_repayment' | 'dividend' | 'withdrawal';
    amount: number;
    mode: 'payroll_checkoff' | 'cash' | 'mpesa' | 'bank' | 'ncba' | 'internal';
    reference: string;
    notes?: string;
    recordedBy: string;
    createdAt: string;
}

export interface EduSaccoAdminAssignment {
    userId: string;
    name: string;
    email?: string;
    roleTitle: 'SACCO Chairperson' | 'SACCO Treasurer' | 'SACCO Secretary' | 'SACCO Admin';
    assignedBy: string;
    assignedAt: string;
}

export const getLocalStaffSaccoAdmins = (institutionId: string): EduSaccoAdminAssignment[] => {
    if (!institutionId) return [];
    try {
        const raw = localStorage.getItem(`eduai_sacco_access_admins_${institutionId}`);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (_) {}
    return [];
};

export const fetchStaffSaccoAdmins = async (institutionId: string): Promise<EduSaccoAdminAssignment[]> => {
    if (!institutionId) return [];
    try {
        const rows = apiService.fetchModuleRecords
            ? await apiService.fetchModuleRecords<any>('edu_sacco_access_admins', institutionId)
            : [];
        const rec = Array.isArray(rows) ? rows.find((r: any) => r?.id === `sacco_access_${institutionId}` || r?.institutionId === institutionId) : null;
        if (rec && Array.isArray(rec.admins)) {
            try {
                localStorage.setItem(`eduai_sacco_access_admins_${institutionId}`, JSON.stringify(rec.admins));
            } catch (_) {}
            return rec.admins;
        }
    } catch (_) {}
    return getLocalStaffSaccoAdmins(institutionId);
};

interface EduStaffSaccoManagerProps {
    institution: Institution;
    currentUser?: User | null;
    users: User[];
    isSuperAdmin?: boolean;
    onAdminsUpdated?: (admins: EduSaccoAdminAssignment[]) => void;
    smsConfig?: SmsConfig;
    onSendSms?: (recipient: string, message: string, config?: SmsConfig, units?: number, institutionId?: string) => Promise<any>;
    onLogAction?: (msg: string) => Promise<void> | void;
}

const DEFAULT_LOAN_PRODUCTS = (instId: string): EduSaccoLoanProduct[] => [
    {
        id: `sacco_prod_emergency_${instId}`,
        institutionId: instId,
        name: 'Emergency Staff Loan',
        savingsMultiplier: 1,
        monthlyInterestRate: 1.0,
        interestType: 'reducing',
        maxMonths: 6,
        processingFeePercent: 1,
        isActive: true
    },
    {
        id: `sacco_prod_dev_${instId}`,
        institutionId: instId,
        name: 'Normal / Development Loan',
        savingsMultiplier: 3,
        monthlyInterestRate: 1.0,
        interestType: 'reducing',
        maxMonths: 24,
        processingFeePercent: 1.5,
        isActive: true
    },
    {
        id: `sacco_prod_fees_${instId}`,
        institutionId: instId,
        name: 'School Fees / Salary Advance',
        savingsMultiplier: 1.5,
        monthlyInterestRate: 1.5,
        interestType: 'flat',
        maxMonths: 12,
        processingFeePercent: 1,
        isActive: true
    }
];

const computeLoanMath = computeSaccoLoanMath;

export const EduStaffSaccoManager: React.FC<EduStaffSaccoManagerProps> = ({
    institution,
    currentUser,
    users,
    isSuperAdmin: isSuperAdminProp,
    onAdminsUpdated,
    smsConfig,
    onSendSms,
    onLogAction
}) => {
    const instId = institution?.id || 'default_inst';
    const isStandaloneSacco = useMemo(() => {
        const type = String(institution?.institutionType || '').toLowerCase();
        const subType = String(institution?.businessSubType || '').toLowerCase();
        const cat = String((institution as any)?.category || '').toLowerCase();
        return (
            type === 'sacco' ||
            type === 'financial / sacco' ||
            subType === 'sacco' ||
            subType === 'financial sacco' ||
            subType === 'savings & credit' ||
            cat === 'sacco'
        );
    }, [institution]);
    const saccoLabel = isStandaloneSacco ? 'Financial SACCO' : 'Staff SACCO';
    const memberNoun = isStandaloneSacco ? 'Member' : 'Staff';
    const isSuperAdmin = Boolean(
        isSuperAdminProp ||
        currentUser?.role === 'super_admin' ||
        (currentUser as any)?.is_super_admin === true ||
        (typeof window !== 'undefined' && localStorage.getItem('eduai_super_admin_session'))
    );

    // Super Admin Assigned Independent SACCO Admins
    const [assignedAdmins, setAssignedAdmins] = useState<EduSaccoAdminAssignment[]>(() => getLocalStaffSaccoAdmins(instId));
    const [isAdminAssignModalOpen, setIsAdminAssignModalOpen] = useState(false);
    const [adminSearchQuery, setAdminSearchQuery] = useState('');
    const [selectedAdminRoleTitle, setSelectedAdminRoleTitle] = useState<EduSaccoAdminAssignment['roleTitle']>('SACCO Treasurer');

    useEffect(() => {
        let mounted = true;
        fetchStaffSaccoAdmins(instId).then(list => {
            if (mounted) {
                setAssignedAdmins(list);
                onAdminsUpdated?.(list);
            }
        });
        return () => { mounted = false; };
    }, [instId]);

    const saveAssignedAdmins = async (next: EduSaccoAdminAssignment[], logMsg: string) => {
        setAssignedAdmins(next);
        onAdminsUpdated?.(next);
        try {
            localStorage.setItem(`eduai_sacco_access_admins_${instId}`, JSON.stringify(next));
        } catch (_) {}
        await apiService.saveModuleRecord('edu_sacco_access_admins', {
            id: `sacco_access_${instId}`,
            institutionId: instId,
            admins: next,
            updatedAt: new Date().toISOString(),
            updatedBy: currentUser?.name || 'Super Admin',
        }).catch(() => {});
        onLogAction?.(logMsg);
    };

    const handleGrantSaccoAdmin = async (u: User) => {
        if (!isSuperAdmin) return;
        if (assignedAdmins.some(a => a.userId === u.id)) return;
        const entry: EduSaccoAdminAssignment = {
            userId: u.id,
            name: u.name,
            email: u.email,
            roleTitle: selectedAdminRoleTitle,
            assignedBy: currentUser?.name || 'Super Admin',
            assignedAt: new Date().toISOString(),
        };
        const next = [entry, ...assignedAdmins];
        await saveAssignedAdmins(next, `[Staff SACCO Governance] Super Admin granted ${selectedAdminRoleTitle} access to ${u.name}`);
        showBanner('success', `Granted independent Staff SACCO access (${selectedAdminRoleTitle}) to ${u.name}.`);
    };

    const handleRevokeSaccoAdmin = async (userId: string, name: string) => {
        if (!isSuperAdmin) return;
        const next = assignedAdmins.filter(a => a.userId !== userId);
        await saveAssignedAdmins(next, `[Staff SACCO Governance] Super Admin revoked Staff SACCO access from ${name}`);
        showBanner('success', `Revoked Staff SACCO admin access from ${name}.`);
    };
    const [subTab, setSubTab] = useState<'members' | 'loans' | 'checkoff' | 'products' | 'ledger'>('members');
    const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [members, setMembers] = useState<EduSaccoMember[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_members_${instId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed.map(r => normalizeSaccoMember(r, instId));
            }
        } catch (_) {}
        return [];
    });
    const [products, setProducts] = useState<EduSaccoLoanProduct[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_products_${instId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed.map(r => normalizeSaccoProduct(r, instId));
            }
        } catch (_) {}
        return DEFAULT_LOAN_PRODUCTS(instId);
    });
    const [loans, setLoans] = useState<EduSaccoLoan[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_loans_${instId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed.map(r => normalizeSaccoLoan(r, instId));
            }
        } catch (_) {}
        return [];
    });
    const [transactions, setTransactions] = useState<EduSaccoTransaction[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_txns_${instId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed.map(r => normalizeSaccoTransaction(r, instId));
            }
        } catch (_) {}
        return [];
    });

    // Standalone Financial SACCOs allow all registered members; School Staff SACCOs restrict to Teachers & Staff
    const eligibleStaffUsers = useMemo(() => {
        if (isStandaloneSacco) return users || [];
        return (users || []).filter(u => {
            const role = String(u.role || '').toLowerCase();
            return role !== 'student' && role !== 'parent';
        });
    }, [users, isStandaloneSacco]);

    const unenrolledStaff = useMemo(() => {
        const enrolledUserIds = new Set(members.map(m => m.userId));
        return eligibleStaffUsers.filter(u => !enrolledUserIds.has(u.id));
    }, [eligibleStaffUsers, members]);

    // Modals & Form States
    const [isEnrollOpen, setIsEnrollOpen] = useState(false);
    const [enrollMode, setEnrollMode] = useState<'walkin' | 'existing'>(() => (isStandaloneSacco ? 'walkin' : 'existing'));
    const [enrollUserId, setEnrollUserId] = useState('');
    const [walkInName, setWalkInName] = useState('');
    const [walkInPhone, setWalkInPhone] = useState('');
    const [walkInNationalId, setWalkInNationalId] = useState('');
    const [walkInEmail, setWalkInEmail] = useState('');
    const [walkInOccupation, setWalkInOccupation] = useState('');
    const [walkInStatus, setWalkInStatus] = useState<'active' | 'prospect'>('active');
    const [enrollMonthlyContrib, setEnrollMonthlyContrib] = useState(2000);
    const [enrollInitialShares, setEnrollInitialShares] = useState(1000);
    const [enrollKinName, setEnrollKinName] = useState('');
    const [enrollKinPhone, setEnrollKinPhone] = useState('');

    const [depositModalMember, setDepositModalMember] = useState<EduSaccoMember | null>(null);
    const [depositType, setDepositType] = useState<'savings_deposit' | 'share_capital'>('savings_deposit');
    const [depositAmount, setDepositAmount] = useState('');
    const [depositMode, setDepositMode] = useState<'cash' | 'mpesa' | 'bank' | 'ncba'>('mpesa');
    const [depositRef, setDepositRef] = useState('');

    const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
    const [loanMemberId, setLoanMemberId] = useState('');
    const [loanProductId, setLoanProductId] = useState(products[0]?.id || '');
    const [loanCollateralType, setLoanCollateralType] = useState<'none' | 'logbook' | 'title_deed' | 'payslip' | 'group_guarantee' | 'chattel'>('none');
    const [loanCollateralDesc, setLoanCollateralDesc] = useState('');
    const [loanCollateralValue, setLoanCollateralValue] = useState<number>(0);
    const [loanLatePenaltyPct, setLoanLatePenaltyPct] = useState<number>(5);
    const [scheduleLoan, setScheduleLoan] = useState<EduSaccoLoan | null>(null);
    const [stageModalLoan, setStageModalLoan] = useState<EduSaccoLoan | null>(null);
    const [stageNotes, setStageNotes] = useState('');
    const [stageDisbMode, setStageDisbMode] = useState<'mpesa' | 'ncba' | 'bank' | 'cash'>('mpesa');
    const [stageDisbRef, setStageDisbRef] = useState('');
    const [isQrPosterOpen, setIsQrPosterOpen] = useState(false);
    const [stkBusyId, setStkBusyId] = useState<string | null>(null);

    const getGuarantorFreeSavings = (memberId: string): number => {
        const mem = members.find(m => m.id === memberId);
        if (!mem) return 0;
        const encumbered = loans
            .filter(l => l.status === 'active' || l.status === 'pending_approval')
            .reduce((sum, l) => {
                const match = (l.guarantors || []).find(g => g.memberId === memberId && g.status !== 'declined');
                return sum + (match ? Number(match.guaranteedAmount || 0) : 0);
            }, 0);
        return Math.max(0, Math.round((Number(mem.savingsBalance || 0) - encumbered) * 100) / 100);
    };

    const triggerMemberMpesaStk = async (member: { id: string; name: string; phoneNumber?: string; memberNumber?: string }, amount: number, label: string) => {
        const phone = String(member.phoneNumber || '').trim();
        if (!phone) {
            showBanner('error', `${member.name} has no phone number on file for M-Pesa STK Push.`);
            return;
        }
        const amt = Math.round(Number(amount || 0));
        if (amt <= 0) {
            showBanner('error', 'Enter a valid KES amount before sending M-Pesa STK Push.');
            return;
        }
        setStkBusyId(`${member.id}_${label}`);
        try {
            const token = await apiService.getAuthToken().catch(() => null);
            const resp = await fetch('/api/payments?action=stk_push', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({
                    phone,
                    phoneNumber: phone,
                    amount: amt,
                    accountReference: member.memberNumber || `SAC-${member.id.slice(-4)}`,
                    transactionDesc: label,
                    institutionId: instId,
                }),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(data?.error || data?.message || 'M-Pesa STK push failed');
            showBanner('success', `M-Pesa STK prompt (KES ${amt.toLocaleString()}) sent to ${member.name} (${phone}).`);
            onLogAction?.(`Sent M-Pesa STK Push of KES ${amt.toLocaleString()} to ${member.name} (${label})`);
        } catch (err: any) {
            showBanner('error', err?.message || 'Could not trigger M-Pesa STK push. Check M-Pesa config in SACCO Settings.');
        } finally {
            setStkBusyId(null);
        }
    };
    const [loanPrincipal, setLoanPrincipal] = useState<number>(10000);
    const [loanMonths, setLoanMonths] = useState<number>(6);
    const [loanPurpose, setLoanPurpose] = useState('');
    const [loanGuarantorIds, setLoanGuarantorIds] = useState<string[]>([]);

    const [repayLoan, setRepayLoan] = useState<EduSaccoLoan | null>(null);
    const [repayAmount, setRepayAmount] = useState('');
    const [repayMode, setRepayMode] = useState<'payroll_checkoff' | 'mpesa' | 'bank' | 'cash'>('mpesa');
    const [repayRef, setRepayRef] = useState('');

    // Check-Off Month & Dividend State
    const [checkOffMonth, setCheckOffMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [dividendRatePct, setDividendRatePct] = useState<number>(10);
    const [rebateRatePct, setRebateRatePct] = useState<number>(8);
    const [searchMember, setSearchMember] = useState('');

    useEffect(() => {
        if (!instId) return;
        apiService.fetchModuleRecords<EduSaccoMember>('edu_sacco_members', instId)
            .then(recs => {
                if (Array.isArray(recs)) {
                    const normalized = recs.map(r => normalizeSaccoMember(r, instId));
                    setMembers(normalized);
                    try { localStorage.setItem(`eduai_sacco_members_${instId}`, JSON.stringify(normalized)); } catch (_) {}
                }
            }).catch(() => {});

        apiService.fetchModuleRecords<EduSaccoLoanProduct>('edu_sacco_loan_products', instId)
            .then(recs => {
                if (Array.isArray(recs) && recs.length > 0) {
                    const normalized = recs.map(r => normalizeSaccoProduct(r, instId));
                    setProducts(normalized);
                    try { localStorage.setItem(`eduai_sacco_products_${instId}`, JSON.stringify(normalized)); } catch (_) {}
                }
            }).catch(() => {});

        apiService.fetchModuleRecords<EduSaccoLoan>('edu_sacco_loans', instId)
            .then(recs => {
                if (Array.isArray(recs)) {
                    const normalized = recs
                        .map(r => normalizeSaccoLoan(r, instId))
                        .sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0));
                    setLoans(normalized);
                    try { localStorage.setItem(`eduai_sacco_loans_${instId}`, JSON.stringify(normalized)); } catch (_) {}
                }
            }).catch(() => {});

        apiService.fetchModuleRecords<EduSaccoTransaction>('edu_sacco_txns', instId)
            .then(recs => {
                if (Array.isArray(recs)) {
                    const normalized = recs
                        .map(r => normalizeSaccoTransaction(r, instId))
                        .sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0));
                    setTransactions(normalized);
                    try { localStorage.setItem(`eduai_sacco_txns_${instId}`, JSON.stringify(normalized)); } catch (_) {}
                }
            }).catch(() => {});
    }, [instId]);

    useEffect(() => {
        if (products.length > 0 && (!loanProductId || !products.some(p => p.id === loanProductId))) {
            setLoanProductId(products[0].id);
        }
    }, [products, loanProductId]);

    const showBanner = (type: 'success' | 'error', text: string) => {
        setStatusBanner({ type, text });
        setTimeout(() => setStatusBanner(null), 4000);
    };

    const persistMembers = async (next: EduSaccoMember[], changed?: EduSaccoMember) => {
        setMembers(next);
        try { localStorage.setItem(`eduai_sacco_members_${instId}`, JSON.stringify(next)); } catch (_) {}
        if (changed) await apiService.saveModuleRecord('edu_sacco_members', changed).catch(() => {});
    };

    const persistTx = async (tx: EduSaccoTransaction) => {
        setTransactions(prev => {
            const next = [tx, ...prev];
            try { localStorage.setItem(`eduai_sacco_txns_${instId}`, JSON.stringify(next)); } catch (_) {}
            return next;
        });
        await apiService.saveModuleRecord('edu_sacco_txns', tx).catch(() => {});
    };

    const persistLoans = async (next: EduSaccoLoan[], changed?: EduSaccoLoan) => {
        setLoans(next);
        try { localStorage.setItem(`eduai_sacco_loans_${instId}`, JSON.stringify(next)); } catch (_) {}
        if (changed) await apiService.saveModuleRecord('edu_sacco_loans', changed).catch(() => {});
    };

    const handleEnrollStaff = async (e: React.FormEvent, startLoanAfter = false) => {
        e.preventDefault();
        const nowIso = new Date().toISOString();
        const memberNumber = generateNextSaccoMemberNumber(members);
        let newMember: EduSaccoMember;

        if (isStandaloneSacco && enrollMode === 'walkin') {
            if (!walkInName.trim() || !walkInPhone.trim()) {
                showBanner('error', 'Enter the walk-in member full name and phone number.');
                return;
            }
            newMember = {
                id: `sacco_mem_walkin_${Date.now()}`,
                institutionId: instId,
                userId: '',
                memberNumber,
                name: walkInName.trim(),
                role: walkInStatus === 'prospect' ? 'prospect' : 'member',
                phoneNumber: walkInPhone.trim(),
                email: walkInEmail.trim() || undefined,
                nationalId: walkInNationalId.trim() || undefined,
                occupation: walkInOccupation.trim() || undefined,
                shareCapital: Math.max(0, Number(enrollInitialShares) || 0),
                savingsBalance: 0,
                monthlyContribution: Math.max(0, Number(enrollMonthlyContrib) || 0),
                nextOfKinName: enrollKinName.trim(),
                nextOfKinPhone: enrollKinPhone.trim(),
                status: walkInStatus,
                joinedAt: nowIso,
                updatedAt: nowIso,
            };
        } else {
            const staff = unenrolledStaff.find(u => u.id === enrollUserId);
            if (!staff) {
                showBanner('error', isStandaloneSacco ? 'Select a SACCO member to enroll.' : 'Select a teacher or staff member to enroll.');
                return;
            }
            newMember = {
                id: `sacco_mem_${staff.id}`,
                institutionId: instId,
                userId: staff.id,
                memberNumber,
                name: staff.name,
                role: staff.role || 'staff',
                phoneNumber: (staff as any).phoneNumber || (staff as any).phone || '',
                email: staff.email,
                shareCapital: Math.max(0, Number(enrollInitialShares) || 0),
                savingsBalance: 0,
                monthlyContribution: Math.max(0, Number(enrollMonthlyContrib) || 0),
                nextOfKinName: enrollKinName.trim(),
                nextOfKinPhone: enrollKinPhone.trim(),
                status: 'active',
                joinedAt: nowIso,
                updatedAt: nowIso,
            };
        }

        await persistMembers([newMember, ...members], newMember);
        if (newMember.shareCapital > 0) {
            await persistTx({
                id: `sacco_tx_${Date.now()}`,
                institutionId: instId,
                memberId: newMember.id,
                memberName: newMember.name,
                memberNumber: newMember.memberNumber,
                type: 'share_capital',
                amount: newMember.shareCapital,
                mode: 'cash',
                reference: `REG-${memberNumber}`,
                notes: 'Initial SACCO Share Capital on Enrollment',
                recordedBy: currentUser?.name || 'SACCO Treasurer',
                createdAt: nowIso
            });
        }
        setIsEnrollOpen(false);
        setEnrollUserId('');
        setWalkInName('');
        setWalkInPhone('');
        setWalkInNationalId('');
        setWalkInEmail('');
        setWalkInOccupation('');
        setWalkInStatus('active');
        setEnrollKinName('');
        setEnrollKinPhone('');
        onLogAction?.(`Enrolled ${isStandaloneSacco ? 'member' : 'staff member'} ${newMember.name} (${memberNumber}) into ${saccoLabel}`);
        showBanner('success', `Enrolled ${newMember.name} (${memberNumber}) into ${saccoLabel}.`);

        if (startLoanAfter) {
            setLoanMemberId(newMember.id);
            setLoanProductId(products[0]?.id || '');
            setIsLoanModalOpen(true);
        }
    };

    const handleRecordDeposit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!depositModalMember) return;
        const amt = parseSaccoNum(depositAmount, 0);
        if (Number.isNaN(amt) || amt <= 0) {
            showBanner('error', 'Enter a valid deposit amount.');
            return;
        }
        const nowIso = new Date().toISOString();
        const updated: EduSaccoMember = {
            ...depositModalMember,
            savingsBalance: depositType === 'savings_deposit'
                ? parseSaccoNum(depositModalMember.savingsBalance) + amt
                : parseSaccoNum(depositModalMember.savingsBalance),
            shareCapital: depositType === 'share_capital'
                ? parseSaccoNum(depositModalMember.shareCapital) + amt
                : parseSaccoNum(depositModalMember.shareCapital),
            updatedAt: nowIso
        };
        await persistMembers(members.map(m => (m.id === updated.id ? updated : m)), updated);
        await persistTx({
            id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            institutionId: instId,
            memberId: updated.id,
            memberName: updated.name,
            memberNumber: updated.memberNumber,
            type: depositType,
            amount: amt,
            mode: depositMode,
            reference: depositRef.trim() || `DEP-${Date.now().toString().slice(-6)}`,
            notes: depositType === 'share_capital' ? 'Share Capital Top-Up' : 'Member Savings Deposit',
            recordedBy: currentUser?.name || 'SACCO Treasurer',
            createdAt: nowIso
        });
        if (onSendSms && updated.phoneNumber) {
            const msg = `${institution.name} ${saccoLabel}: KES ${amt.toLocaleString()} credited to your ${depositType === 'share_capital' ? 'Share Capital' : 'Savings'}. New Savings: KES ${updated.savingsBalance.toLocaleString()}.`;
            onSendSms(updated.phoneNumber, msg, smsConfig || institution.smsConfig, 1, instId).catch(() => {});
        }
        setDepositModalMember(null);
        setDepositAmount('');
        setDepositRef('');
        showBanner('success', `Recorded KES ${amt.toLocaleString()} for ${updated.name}.`);
    };

    const handleApplyLoan = async (e: React.FormEvent) => {
        e.preventDefault();
        const member = members.find(m => m.id === loanMemberId);
        const product = products.find(p => p.id === loanProductId);
        if (!member || !product) {
            showBanner('error', 'Select both a staff member and a loan product.');
            return;
        }
        const savingsLimit = member.savingsBalance * product.savingsMultiplier;
        const collateralLimit = loanCollateralType !== 'none' && loanCollateralValue > 0 ? Math.round(loanCollateralValue * 0.7) : 0;
        const maxAllowed = Math.max(savingsLimit, collateralLimit);
        if (loanPrincipal <= 0) {
            showBanner('error', 'Enter a valid loan amount.');
            return;
        }
        if (loanPrincipal > maxAllowed) {
            showBanner('error', `Requested KES ${loanPrincipal.toLocaleString()} exceeds max limit (Savings ${product.savingsMultiplier}×: KES ${savingsLimit.toLocaleString()}${collateralLimit > 0 ? `, Collateral 70% LTV: KES ${collateralLimit.toLocaleString()}` : ''}). Add collateral or increase savings.`);
            return;
        }
        const months = Math.max(1, Math.min(product.maxMonths, Math.floor(loanMonths)));
        const math = computeLoanMath(loanPrincipal, product.monthlyInterestRate, months, product.interestType, product.processingFeePercent);
        const perGuarantorShare = Math.round(loanPrincipal / Math.max(1, loanGuarantorIds.length));
        for (const gid of loanGuarantorIds) {
            const free = getGuarantorFreeSavings(gid);
            const gMem = members.find(m => m.id === gid);
            if (gMem && free < perGuarantorShare && collateralLimit < loanPrincipal) {
                showBanner('error', `Guarantor ${gMem.name} only has KES ${free.toLocaleString()} free unencumbered savings (needs KES ${perGuarantorShare.toLocaleString()}).`);
                return;
            }
        }
        const guarantors: EduSaccoGuarantor[] = loanGuarantorIds
            .map(gid => members.find(m => m.id === gid))
            .filter(Boolean)
            .map(g => ({
                memberId: g!.id,
                memberName: g!.name,
                phoneNumber: g!.phoneNumber,
                guaranteedAmount: perGuarantorShare,
                status: 'pending' as const,
                otpCode: String(Math.floor(100000 + Math.random() * 900000))
            }));

        // Notify each guarantor via SMS with their 6-digit consent OTP
        for (const g of guarantors) {
            if (g.phoneNumber && onSendSms) {
                const msg = `${institution.name} ${saccoLabel}: ${member.name} requested you to guarantee KES ${g.guaranteedAmount.toLocaleString()} for a ${product.name}. Approve in My SACCO using OTP: ${g.otpCode}.`;
                onSendSms(g.phoneNumber, msg, smsConfig || institution.smsConfig, 1, instId).catch(() => {});
            }
        }

        const newLoan: EduSaccoLoan = {
            id: `sacco_loan_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            institutionId: instId,
            memberId: member.id,
            memberName: member.name,
            memberNumber: member.memberNumber,
            productId: product.id,
            productName: product.name,
            principal: loanPrincipal,
            interestRate: product.monthlyInterestRate,
            interestType: product.interestType,
            months,
            processingFee: math.processingFee,
            totalInterest: math.totalInterest,
            totalRepayable: math.totalRepayable,
            monthlyInstallment: math.monthlyInstallment,
            amountPaid: 0,
            balanceRemaining: math.totalRepayable,
            guarantors,
            status: 'pending_approval',
            purpose: loanPurpose.trim() || product.name,
            collateralType: loanCollateralType,
            collateralDescription: loanCollateralDesc.trim() || undefined,
            collateralValue: loanCollateralType !== 'none' ? Math.max(0, Number(loanCollateralValue) || 0) : 0,
            latePenaltyRatePct: Math.max(0, Number(loanLatePenaltyPct) || 5),
            approvalHistory: [
                {
                    stage: 'Stage 1: Application Submitted',
                    action: 'submitted',
                    actor: currentUser?.name || 'Loan Officer',
                    notes: `Applied for KES ${loanPrincipal.toLocaleString()} (${months} months)`,
                    timestamp: new Date().toISOString(),
                },
            ],
            createdAt: new Date().toISOString()
        };

        await persistLoans([newLoan, ...loans], newLoan);
        setIsLoanModalOpen(false);
        setLoanPurpose('');
        setLoanGuarantorIds([]);
        showBanner('success', `Loan application of KES ${loanPrincipal.toLocaleString()} submitted for ${member.name} (Monthly: KES ${math.monthlyInstallment.toLocaleString()}).`);
    };

    const getLockedGuarantorAmount = (memberId: string): number => {
        return loans
            .filter(l => l.status === 'active' || l.status === 'pending_approval')
            .reduce((sum, l) => {
                const match = (l.guarantors || []).find(g => g.memberId === memberId && g.status !== 'declined');
                return sum + (match ? Number(match.guaranteedAmount) || 0 : 0);
            }, 0);
    };

    const handleAdvanceLoanStage = async (loan: EduSaccoLoan, decision: 'advance' | 'reject') => {
        const nowIso = new Date().toISOString();
        const actor = currentUser?.name || 'SACCO Official';
        const history = Array.isArray(loan.approvalHistory) ? [...loan.approvalHistory] : [];
        const mem = members.find(m => m.id === loan.memberId);

        if (decision === 'reject') {
            const reason = stageNotes.trim() || 'Declined during loan approval review';
            const rejected: EduSaccoLoan = {
                ...loan,
                status: 'rejected',
                rejectionReason: reason,
                approvalHistory: [
                    ...history,
                    { stage: 'Loan Rejected', action: 'rejected', actor, notes: reason, timestamp: nowIso },
                ],
            };
            await persistLoans(loans.map(l => (l.id === loan.id ? rejected : l)), rejected);
            if (mem?.phoneNumber && onSendSms) {
                onSendSms(mem.phoneNumber, `${institution.name} ${saccoLabel}: Your ${loan.productName} application for KES ${loan.principal.toLocaleString()} was not approved. Reason: ${reason}.`, smsConfig || institution.smsConfig, 1, instId).catch(() => {});
            }
            onLogAction?.(`Rejected SACCO loan for ${loan.memberName} (${reason})`);
            showBanner('error', `Loan application for ${loan.memberName} rejected.`);
            setStageModalLoan(null);
            setStageNotes('');
            return;
        }

        if (loan.status === 'pending_approval') {
            // Stage 1 -> Stage 2: Credit Committee Review
            const nextLoan: EduSaccoLoan = {
                ...loan,
                status: 'credit_committee',
                approvalHistory: [
                    ...history,
                    {
                        stage: 'Stage 1: Loan Officer Appraisal',
                        action: 'appraised',
                        actor,
                        notes: stageNotes.trim() || 'KYC, savings/collateral, and eligibility verified.',
                        timestamp: nowIso,
                    },
                ],
            };
            await persistLoans(loans.map(l => (l.id === loan.id ? nextLoan : l)), nextLoan);
            onLogAction?.(`Appraised SACCO loan for ${loan.memberName} — forwarded to Credit Committee`);
            showBanner('success', `Stage 1 complete: ${loan.memberName}'s loan forwarded to Credit Committee.`);
            setStageModalLoan(nextLoan);
            setStageNotes('');
            return;
        }

        if (loan.status === 'credit_committee') {
            // Stage 2 -> Stage 3: Approved, Pending Treasury Disbursement
            const pendingGuarantors = (loan.guarantors || []).filter(g => g.status === 'pending');
            if (pendingGuarantors.length > 0) {
                const proceed = window.confirm(
                    `${pendingGuarantors.length} guarantor(s) (${pendingGuarantors.map(g => g.memberName).join(', ')}) have not yet confirmed via OTP. Override as Credit Committee and approve anyway?`
                );
                if (!proceed) return;
            }
            const nextLoan: EduSaccoLoan = {
                ...loan,
                status: 'approved_pending_disbursement',
                approvedBy: actor,
                approvalHistory: [
                    ...history,
                    {
                        stage: 'Stage 2: Credit Committee Approval',
                        action: 'committee_approved',
                        actor,
                        notes: stageNotes.trim() || 'Approved by Credit Committee for treasury disbursement.',
                        timestamp: nowIso,
                    },
                ],
            };
            await persistLoans(loans.map(l => (l.id === loan.id ? nextLoan : l)), nextLoan);
            if (mem?.phoneNumber && onSendSms) {
                onSendSms(mem.phoneNumber, `${institution.name} ${saccoLabel}: Great news! Your ${loan.productName} of KES ${loan.principal.toLocaleString()} has been APPROVED by the Credit Committee and queued for disbursement.`, smsConfig || institution.smsConfig, 1, instId).catch(() => {});
            }
            onLogAction?.(`Credit Committee approved SACCO loan for ${loan.memberName} (KES ${loan.principal.toLocaleString()})`);
            showBanner('success', `Stage 2 complete: Loan approved & queued for Treasury Disbursement.`);
            setStageModalLoan(nextLoan);
            setStageNotes('');
            return;
        }

        // Stage 3 -> Active: Disburse Funds
        const ref = stageDisbRef.trim() || `DISB-${Date.now().toString().slice(-6)}`;
        const activeLoan: EduSaccoLoan = {
            ...loan,
            status: 'active',
            disbursementMode: stageDisbMode,
            disbursementRef: ref,
            disbursedAt: nowIso,
            approvedBy: loan.approvedBy || actor,
            approvalHistory: [
                ...history,
                {
                    stage: 'Stage 3: Treasury Disbursement',
                    action: 'disbursed',
                    actor,
                    notes: stageNotes.trim() || `Disbursed via ${stageDisbMode.toUpperCase()} (Ref: ${ref})`,
                    timestamp: nowIso,
                },
            ],
        };
        await persistLoans(loans.map(l => (l.id === loan.id ? activeLoan : l)), activeLoan);
        await persistTx({
            id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            institutionId: instId,
            memberId: loan.memberId,
            memberName: loan.memberName,
            memberNumber: loan.memberNumber,
            type: 'loan_disbursement',
            amount: loan.principal,
            mode: stageDisbMode,
            reference: ref,
            notes: `${loan.productName} Disbursed (${loan.months} months)`,
            recordedBy: actor,
            createdAt: nowIso
        });
        if (mem?.phoneNumber && onSendSms) {
            onSendSms(mem.phoneNumber, `${institution.name} ${saccoLabel}: KES ${loan.principal.toLocaleString()} has been disbursed via ${stageDisbMode.toUpperCase()} (Ref: ${ref}). Monthly installment: KES ${loan.monthlyInstallment.toLocaleString()}.`, smsConfig || institution.smsConfig, 1, instId).catch(() => {});
        }
        onLogAction?.(`Disbursed SACCO loan KES ${loan.principal.toLocaleString()} to ${loan.memberName} (${ref})`);
        showBanner('success', `Stage 3 complete: Disbursed KES ${loan.principal.toLocaleString()} to ${loan.memberName} (Ref: ${ref}).`);
        setStageModalLoan(null);
        setStageNotes('');
        setStageDisbRef('');
    };

    const handleApproveAndDisburseLoan = async (loan: EduSaccoLoan) => {
        setStageModalLoan(loan);
        setStageNotes('');
        setStageDisbMode('mpesa');
        setStageDisbRef('');
    };

    const handleRecordRepayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!repayLoan) return;
        const amt = parseSaccoNum(repayAmount, 0);
        if (Number.isNaN(amt) || amt <= 0) {
            showBanner('error', 'Enter a valid repayment amount.');
            return;
        }
        const nowIso = new Date().toISOString();
        const nextPaid = parseSaccoNum(repayLoan.amountPaid) + amt;
        const nextBal = Math.max(0, parseSaccoNum(repayLoan.totalRepayable) - nextPaid);
        const updatedLoan: EduSaccoLoan = {
            ...repayLoan,
            amountPaid: nextPaid,
            balanceRemaining: nextBal,
            status: nextBal <= 0 ? 'cleared' : 'active'
        };
        await persistLoans(loans.map(l => (l.id === updatedLoan.id ? updatedLoan : l)), updatedLoan);
        await persistTx({
            id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            institutionId: instId,
            memberId: repayLoan.memberId,
            memberName: repayLoan.memberName,
            memberNumber: repayLoan.memberNumber,
            type: 'loan_repayment',
            amount: amt,
            mode: repayMode,
            reference: repayRef.trim() || `REP-${Date.now().toString().slice(-6)}`,
            notes: `Loan Repayment (${repayLoan.productName})`,
            recordedBy: currentUser?.name || 'SACCO Treasurer',
            createdAt: nowIso
        });
        setRepayLoan(null);
        setRepayAmount('');
        setRepayRef('');
        showBanner('success', `Recorded KES ${amt.toLocaleString()} repayment for ${repayLoan.memberName}. Remaining balance: KES ${nextBal.toLocaleString()}.`);
    };

    const handlePostPayrollCheckOff = async () => {
        const activeMembers = members.filter(m => m.status === 'active');
        if (activeMembers.length === 0) {
            showBanner('error', 'No active SACCO staff members to post check-off for.');
            return;
        }
        const nowIso = new Date().toISOString();
        const nextMembers = [...members];
        const nextLoans = [...loans];
        const createdTxns: EduSaccoTransaction[] = [];

        for (let i = 0; i < nextMembers.length; i++) {
            const m = nextMembers[i];
            if (m.status !== 'active') continue;
            if (m.monthlyContribution > 0) {
                const monthlyContrib = parseSaccoNum(m.monthlyContribution);
                nextMembers[i] = { ...m, savingsBalance: parseSaccoNum(m.savingsBalance) + monthlyContrib, updatedAt: nowIso };
                await apiService.saveModuleRecord('edu_sacco_members', nextMembers[i]).catch(() => {});
                const tx: EduSaccoTransaction = {
                    id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    institutionId: instId,
                    memberId: m.id,
                    memberName: m.name,
                    memberNumber: m.memberNumber,
                    type: 'savings_deposit',
                    amount: m.monthlyContribution,
                    mode: 'payroll_checkoff',
                    reference: `CHK-${checkOffMonth}`,
                    notes: `Payroll Check-Off Savings (${checkOffMonth})`,
                    recordedBy: currentUser?.name || 'Payroll Check-Off',
                    createdAt: nowIso
                };
                createdTxns.push(tx);
                await apiService.saveModuleRecord('edu_sacco_txns', tx).catch(() => {});
            }

            // Deduct active loans
            for (let j = 0; j < nextLoans.length; j++) {
                const l = nextLoans[j];
                if (l.memberId === m.id && l.status === 'active' && l.balanceRemaining > 0) {
                    const deduction = Math.min(l.monthlyInstallment, l.balanceRemaining);
                    const nextPaid = l.amountPaid + deduction;
                    const nextBal = Math.max(0, l.totalRepayable - nextPaid);
                    nextLoans[j] = {
                        ...l,
                        amountPaid: nextPaid,
                        balanceRemaining: nextBal,
                        status: nextBal <= 0 ? 'cleared' : 'active'
                    };
                    await apiService.saveModuleRecord('edu_sacco_loans', nextLoans[j]).catch(() => {});
                    const tx: EduSaccoTransaction = {
                        id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        institutionId: instId,
                        memberId: m.id,
                        memberName: m.name,
                        memberNumber: m.memberNumber,
                        type: 'loan_repayment',
                        amount: deduction,
                        mode: 'payroll_checkoff',
                        reference: `CHK-LN-${checkOffMonth}`,
                        notes: `Payroll Loan Check-Off (${l.productName} - ${checkOffMonth})`,
                        recordedBy: currentUser?.name || 'Payroll Check-Off',
                        createdAt: nowIso
                    };
                    createdTxns.push(tx);
                    await apiService.saveModuleRecord('edu_sacco_txns', tx).catch(() => {});
                }
            }
        }

        setMembers(nextMembers);
        setLoans(nextLoans);
        const allTxns = [...createdTxns, ...transactions];
        setTransactions(allTxns);
        try {
            localStorage.setItem(`eduai_sacco_members_${instId}`, JSON.stringify(nextMembers));
            localStorage.setItem(`eduai_sacco_loans_${instId}`, JSON.stringify(nextLoans));
            localStorage.setItem(`eduai_sacco_txns_${instId}`, JSON.stringify(allTxns));
        } catch (_) {}
        showBanner('success', `Posted ${createdTxns.length} Payroll Check-Off entries for ${checkOffMonth}!`);
    };

    const handlePostDividends = async () => {
        const activeMembers = members.filter(m => m.status === 'active');
        if (activeMembers.length === 0) return;
        const nowIso = new Date().toISOString();
        let totalPosted = 0;
        const nextMembers = [...members];
        const createdTxns: EduSaccoTransaction[] = [];

        for (let i = 0; i < nextMembers.length; i++) {
            const m = nextMembers[i];
            if (m.status !== 'active') continue;
            const shareDiv = Math.round((parseSaccoNum(m.shareCapital) * dividendRatePct) / 100);
            const savingsRebate = Math.round((parseSaccoNum(m.savingsBalance) * rebateRatePct) / 100);
            const totalCredit = shareDiv + savingsRebate;
            if (totalCredit <= 0) continue;
            totalPosted += totalCredit;
            nextMembers[i] = { ...m, savingsBalance: parseSaccoNum(m.savingsBalance) + totalCredit, updatedAt: nowIso };
            await apiService.saveModuleRecord('edu_sacco_members', nextMembers[i]).catch(() => {});
            const tx: EduSaccoTransaction = {
                id: `sacco_tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                institutionId: instId,
                memberId: m.id,
                memberName: m.name,
                memberNumber: m.memberNumber,
                type: 'dividend',
                amount: totalCredit,
                mode: 'internal',
                reference: `DIV-${new Date().getFullYear()}`,
                notes: `Annual Dividend (${dividendRatePct}%) + Savings Rebate (${rebateRatePct}%)`,
                recordedBy: currentUser?.name || 'SACCO AGM',
                createdAt: nowIso
            };
            createdTxns.push(tx);
            await apiService.saveModuleRecord('edu_sacco_txns', tx).catch(() => {});
        }

        setMembers(nextMembers);
        const allTxns = [...createdTxns, ...transactions];
        setTransactions(allTxns);
        try {
            localStorage.setItem(`eduai_sacco_members_${instId}`, JSON.stringify(nextMembers));
            localStorage.setItem(`eduai_sacco_txns_${instId}`, JSON.stringify(allTxns));
        } catch (_) {}
        showBanner('success', `Posted KES ${totalPosted.toLocaleString()} in annual dividends & interest rebates across ${createdTxns.length} staff members!`);
    };

    const printMemberStatement = (member: EduSaccoMember) => {
        const win = window.open('', '_blank', 'width=900,height=700');
        if (!win) return;
        const mTxns = transactions.filter(t => t.memberId === member.id);
        const mLoans = loans.filter(l => l.memberId === member.id && l.status === 'active');
        win.document.write(`
            <html><head><title>${saccoLabel} Statement - ${member.name}</title>
            <style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}th{background:#f1f5f9}</style>
            </head><body>
            <h2>${institution.name} — ${saccoLabel} Member Statement</h2>
            <p><strong>Member:</strong> ${member.name} (${member.memberNumber}) • <strong>Role:</strong> ${member.role}</p>
            <p><strong>Share Capital:</strong> KES ${member.shareCapital.toLocaleString()} • <strong>Savings Balance:</strong> KES ${member.savingsBalance.toLocaleString()} • <strong>Active Loan Balance:</strong> KES ${mLoans.reduce((s, l) => s + l.balanceRemaining, 0).toLocaleString()}</p>
            <table><thead><tr><th>Date</th><th>Type</th><th>Mode / Ref</th><th>Notes</th><th>Amount (KES)</th></tr></thead><tbody>
            ${mTxns.map(t => `<tr><td>${new Date(t.createdAt).toLocaleString()}</td><td>${String(t.type || 'transaction').replace('_', ' ').toUpperCase()}</td><td>${String(t.mode || 'internal').toUpperCase()} / ${t.reference}</td><td>${t.notes || '-'}</td><td>KES ${parseSaccoNum(t.amount).toLocaleString()}</td></tr>`).join('')}
            </tbody></table><script>window.print();</script></body></html>
        `);
        win.document.close();
    };

    const kpis = useMemo(() => {
        const totalSavings = members.reduce((s, m) => s + (Number(m.savingsBalance) || 0), 0);
        const totalShares = members.reduce((s, m) => s + (Number(m.shareCapital) || 0), 0);
        const activeLoanBalance = loans.filter(l => l.status === 'active').reduce((s, l) => s + (Number(l.balanceRemaining) || 0), 0);
        const pendingLoansCount = loans.filter(l => l.status === 'pending_approval').length;
        return { totalSavings, totalShares, activeLoanBalance, pendingLoansCount };
    }, [members, loans]);

    const filteredMembers = useMemo(() => {
        const q = searchMember.trim().toLowerCase();
        if (!q) return members;
        return members.filter(m => `${m.name} ${m.memberNumber} ${m.role} ${m.phoneNumber}`.toLowerCase().includes(q));
    }, [members, searchMember]);

    const selectedLoanProduct = products.find(p => p.id === loanProductId) || products[0];
    const selectedLoanMember = members.find(m => m.id === loanMemberId);
    const liveLoanMath = selectedLoanProduct
        ? computeLoanMath(loanPrincipal, selectedLoanProduct.monthlyInterestRate, loanMonths, selectedLoanProduct.interestType, selectedLoanProduct.processingFeePercent)
        : null;

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-teal-950 rounded-3xl p-6 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 flex items-center gap-1.5">
                        <ShieldCheckIcon className="w-4 h-4" /> {isStandaloneSacco ? 'Financial SACCO • Member Savings & Credit Platform' : 'Teachers & Staff Only • Custodial Welfare SACCO'}
                    </span>
                    <h2 className="text-2xl font-black tracking-tight flex items-center gap-2.5 mt-1">
                        <WalletIcon className="w-7 h-7 text-teal-400" />
                        {institution.name} — {saccoLabel} Savings &amp; Loans
                    </h2>
                    <p className="text-xs text-slate-300 mt-1">
                        {isStandaloneSacco
                            ? 'Manage member share capital, regular savings deposits, guarantor-backed loans, repayments, and annual dividends.'
                            : 'Manage staff share capital, monthly payroll check-off savings, guarantor-backed loans, repayments, and annual dividends.'}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {isSuperAdmin && (
                        <button
                            type="button"
                            onClick={() => setIsAdminAssignModalOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
                            title={`Assign authorized ${saccoLabel} officials`}
                        >
                            <ShieldCheckIcon className="w-4 h-4" />
                            <span>Assign SACCO Admins ({assignedAdmins.length})</span>
                        </button>
                    )}
                    {isStandaloneSacco && (
                        <button
                            type="button"
                            onClick={() => setIsQrPosterOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
                            title="Printable Reception QR Code for Walk-In Member Registration & Loan Inquiries"
                        >
                            <span>Walk-In QR Link</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setEnrollMode(isStandaloneSacco ? 'walkin' : 'existing');
                            setEnrollUserId(unenrolledStaff[0]?.id || '');
                            setIsEnrollOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                        <PlusIcon className="w-4 h-4" /> Enroll {memberNoun}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setLoanMemberId(members[0]?.id || '');
                            setLoanProductId(products[0]?.id || '');
                            setIsLoanModalOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                        <BanknotesIcon className="w-4 h-4" /> New Loan
                    </button>
                </div>
            </div>

            {statusBanner && (
                <div className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                    statusBanner.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                }`}>
                    <CheckCircleIcon className="w-4 h-4 shrink-0" />
                    <span>{statusBanner.text}</span>
                </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <span className="text-[10px] font-black uppercase tracking-widest text-teal-600">Total Staff Savings</span>
                    <div className="text-2xl font-black text-teal-600 mt-1">KES {kpis.totalSavings.toLocaleString()}</div>
                    <span className="text-[10px] text-slate-500">{members.length} enrolled staff members</span>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Share Capital Pool</span>
                    <div className="text-2xl font-black text-indigo-600 mt-1">KES {kpis.totalShares.toLocaleString()}</div>
                    <span className="text-[10px] text-slate-500">Non-withdrawable member equity</span>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-600">Active Loan Portfolio</span>
                    <div className="text-2xl font-black text-amber-600 mt-1">KES {kpis.activeLoanBalance.toLocaleString()}</div>
                    <span className="text-[10px] text-slate-500">{loans.filter(l => l.status === 'active').length} active loan(s)</span>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <span className="text-[10px] font-black uppercase tracking-widest text-rose-600">Pending Loan Approvals</span>
                    <div className="text-2xl font-black text-rose-600 mt-1">{kpis.pendingLoansCount}</div>
                    <span className="text-[10px] text-slate-500">Awaiting committee approval</span>
                </div>
            </div>

            {/* Sub-Tabs */}
            <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                {[
                    { id: 'members', label: `Staff Members (${members.length})` },
                    { id: 'loans', label: `Loans (${loans.length})` },
                    { id: 'checkoff', label: 'Payroll Check-Off Batch' },
                    { id: 'products', label: 'Loan Products' },
                    { id: 'ledger', label: `Ledger & Dividends (${transactions.length})` }
                ].map(t => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setSubTab(t.id as any)}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer ${
                            subTab === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* TAB 1: STAFF MEMBERS */}
            {subTab === 'members' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/40">
                        <input
                            type="text"
                            value={searchMember}
                            onChange={e => setSearchMember(e.target.value)}
                            placeholder={isStandaloneSacco ? 'Search member name, member #, phone...' : 'Search teacher or staff name, member #, phone...'}
                            className="flex-1 min-w-[220px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                        />
                        <span className="text-xs font-bold text-slate-500">
                            {unenrolledStaff.length} {isStandaloneSacco ? 'members' : 'staff'} eligible to enroll
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-400 font-black uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                                    <th className="p-3.5">Member</th>
                                    <th className="p-3.5">Role</th>
                                    <th className="p-3.5">Share Capital</th>
                                    <th className="p-3.5">Savings Balance</th>
                                    <th className="p-3.5">{isStandaloneSacco ? 'Monthly Contribution' : 'Monthly Check-Off'}</th>
                                    <th className="p-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {filteredMembers.length === 0 ? (
                                    <tr><td colSpan={6} className="p-10 text-center text-slate-400">No {isStandaloneSacco ? 'SACCO members' : 'staff members'} enrolled yet. Click &ldquo;Enroll {memberNoun}&rdquo; above to begin.</td></tr>
                                ) : filteredMembers.map(m => (
                                    <tr key={m.id}>
                                        <td className="p-3.5">
                                            <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                                                <span>{m.name}</span>
                                                {m.status === 'prospect' && (
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[9px] font-black uppercase">Walk-In Prospect</span>
                                                )}
                                            </div>
                                            <div className="text-[10px] font-mono text-slate-500">
                                                {m.memberNumber} • {m.phoneNumber || 'No phone'}{m.nationalId ? ` • ID: ${m.nationalId}` : ''}
                                            </div>
                                        </td>
                                        <td className="p-3.5 uppercase text-[10px] font-bold text-slate-500">{String(m.role || 'staff').replace('_', ' ')}</td>
                                        <td className="p-3.5 font-bold text-indigo-600">KES {m.shareCapital.toLocaleString()}</td>
                                        <td className="p-3.5 font-black text-teal-600 text-sm">
                                            KES {m.savingsBalance.toLocaleString()}
                                            {getLockedGuarantorAmount(m.id) > 0 && (
                                                <span className="block text-[9px] font-bold text-amber-600">
                                                    Locked Guarantee: KES {getLockedGuarantorAmount(m.id).toLocaleString()}
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3.5 font-mono">KES {m.monthlyContribution.toLocaleString()} / mo</td>
                                        <td className="p-3.5 text-right space-x-1.5">
                                            <button
                                                type="button"
                                                onClick={() => { setDepositModalMember(m); setDepositType('savings_deposit'); setDepositAmount(''); }}
                                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] uppercase cursor-pointer"
                                            >
                                                + Deposit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => printMemberStatement(m)}
                                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 font-bold text-[10px] uppercase cursor-pointer"
                                            >
                                                Statement
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: LOANS */}
            {subTab === 'loans' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm space-y-4">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-400 font-black uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                                    <th className="p-3">Staff Member</th>
                                    <th className="p-3">Product / Tenure</th>
                                    <th className="p-3">Principal</th>
                                    <th className="p-3">Monthly Inst.</th>
                                    <th className="p-3">Balance</th>
                                    <th className="p-3">Status</th>
                                    <th className="p-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {loans.length === 0 ? (
                                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">No staff loans recorded yet.</td></tr>
                                ) : loans.map(l => (
                                    <tr key={l.id}>
                                        <td className="p-3">
                                            <div className="font-black text-slate-900 dark:text-white">{l.memberName}</div>
                                            <div className="text-[10px] text-slate-500 flex flex-wrap gap-1 mt-0.5">
                                                <span>{l.memberNumber}</span>
                                                {(l.guarantors || []).map(g => (
                                                    <span
                                                        key={g.memberId}
                                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                                            g.status === 'accepted'
                                                                ? 'bg-emerald-100 text-emerald-700'
                                                                : g.status === 'declined'
                                                                ? 'bg-rose-100 text-rose-700'
                                                                : 'bg-amber-100 text-amber-800'
                                                        }`}
                                                    >
                                                        {g.memberName}: {g.status === 'accepted' ? 'OTP ✓' : g.status === 'declined' ? 'Declined' : 'Pending OTP'}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="p-3 font-bold">{l.productName} ({l.months}m @ {l.interestRate}%/mo)</td>
                                        <td className="p-3 font-bold">KES {l.principal.toLocaleString()}</td>
                                        <td className="p-3 font-mono">KES {l.monthlyInstallment.toLocaleString()}</td>
                                        <td className="p-3 font-black text-amber-600">KES {l.balanceRemaining.toLocaleString()}</td>
                                        <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                l.status === 'active'
                                                    ? 'bg-indigo-100 text-indigo-700'
                                                    : l.status === 'cleared'
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : l.status === 'rejected'
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : l.status === 'approved_pending_disbursement'
                                                                ? 'bg-teal-100 text-teal-800'
                                                                : l.status === 'credit_committee'
                                                                    ? 'bg-violet-100 text-violet-800'
                                                                    : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {l.status === 'pending_approval'
                                                    ? 'Stage 1: Appraisal'
                                                    : l.status === 'credit_committee'
                                                        ? 'Stage 2: Committee'
                                                        : l.status === 'approved_pending_disbursement'
                                                            ? 'Stage 3: Disbursement'
                                                            : String(l.status || 'pending_approval').replace(/_/g, ' ')}
                                            </span>
                                        </td>
                                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={() => setScheduleLoan(l)}
                                                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-[10px] uppercase cursor-pointer"
                                            >
                                                Schedule
                                            </button>
                                            {(l.status === 'pending_approval' || l.status === 'credit_committee' || l.status === 'approved_pending_disbursement') && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleApproveAndDisburseLoan(l)}
                                                    className={`px-3 py-1.5 rounded-lg text-white font-black text-[10px] uppercase cursor-pointer ${
                                                        l.status === 'approved_pending_disbursement'
                                                            ? 'bg-emerald-600 hover:bg-emerald-500'
                                                            : l.status === 'credit_committee'
                                                                ? 'bg-violet-600 hover:bg-violet-500'
                                                                : 'bg-amber-600 hover:bg-amber-500'
                                                    }`}
                                                >
                                                    {l.status === 'pending_approval'
                                                        ? '1. Appraise'
                                                        : l.status === 'credit_committee'
                                                            ? '2. Committee Approve'
                                                            : '3. Disburse Funds'}
                                                </button>
                                            )}
                                            {l.status === 'active' && (
                                                <>
                                                    <button
                                                        type="button"
                                                        disabled={stkBusyId === `${l.memberId}_Loan Repayment ${l.productName}`}
                                                        onClick={() => {
                                                            const mem = members.find(m => m.id === l.memberId);
                                                            if (mem) triggerMemberMpesaStk(mem, Math.min(l.monthlyInstallment, l.balanceRemaining), `Loan Repayment ${l.productName}`);
                                                        }}
                                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] uppercase cursor-pointer"
                                                    >
                                                        {stkBusyId === `${l.memberId}_Loan Repayment ${l.productName}` ? 'Sending...' : 'M-Pesa STK'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => { setRepayLoan(l); setRepayAmount(String(Math.min(l.monthlyInstallment, l.balanceRemaining))); }}
                                                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] uppercase cursor-pointer"
                                                    >
                                                        Record Repayment
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 3: PAYROLL CHECK-OFF BATCH */}
            {subTab === 'checkoff' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                        <div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <UserGroupIcon className="w-5 h-5 text-indigo-600" />
                                Monthly Payroll Check-Off Deduction Batch
                            </h3>
                            <p className="text-xs text-slate-500">Post monthly staff savings &amp; active loan installments from payroll in a single click.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                type="month"
                                value={checkOffMonth}
                                onChange={e => setCheckOffMonth(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                            />
                            <button
                                type="button"
                                onClick={handlePostPayrollCheckOff}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase cursor-pointer"
                            >
                                Post {checkOffMonth} Check-Off
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-400 font-black uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                                    <th className="p-3">Staff Member</th>
                                    <th className="p-3">Monthly Savings</th>
                                    <th className="p-3">Active Loan Deduction</th>
                                    <th className="p-3">Total Payroll Deduction</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {members.filter(m => m.status === 'active').map(m => {
                                    const loanDed = loans
                                        .filter(l => l.memberId === m.id && l.status === 'active')
                                        .reduce((s, l) => s + Math.min(l.monthlyInstallment, l.balanceRemaining), 0);
                                    return (
                                        <tr key={m.id}>
                                            <td className="p-3 font-bold">{m.name} ({m.memberNumber})</td>
                                            <td className="p-3">KES {m.monthlyContribution.toLocaleString()}</td>
                                            <td className="p-3">KES {loanDed.toLocaleString()}</td>
                                            <td className="p-3 font-black text-indigo-600">KES {(m.monthlyContribution + loanDed).toLocaleString()}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 4: LOAN PRODUCTS */}
            {subTab === 'products' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {products.map(p => (
                        <div key={p.id} className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
                            <h4 className="font-black text-base text-slate-900 dark:text-white">{p.name}</h4>
                            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                                <div>Max Loan: <strong>{p.savingsMultiplier}× Member Savings</strong></div>
                                <div>Interest: <strong>{p.monthlyInterestRate}% / month ({p.interestType})</strong></div>
                                <div>Max Tenure: <strong>{p.maxMonths} months</strong></div>
                                <div>Processing Fee: <strong>{p.processingFeePercent}%</strong></div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* TAB 5: LEDGER & ANNUAL DIVIDENDS */}
            {subTab === 'ledger' && (
                <div className="space-y-6">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="space-y-2 flex-1">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white">Declare Annual Dividends &amp; Savings Rebates</h3>
                            <div className="grid grid-cols-2 gap-3 max-w-md">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Share Dividend (%)</label>
                                    <input type="number" step="0.5" min={0} value={dividendRatePct} onChange={e => setDividendRatePct(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-black" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Savings Rebate (%)</label>
                                    <input type="number" step="0.5" min={0} value={rebateRatePct} onChange={e => setRebateRatePct(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-black" />
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handlePostDividends}
                            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase cursor-pointer"
                        >
                            Post Annual Dividends
                        </button>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-400 font-black uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                                    <th className="p-3">Date</th>
                                    <th className="p-3">Member</th>
                                    <th className="p-3">Type</th>
                                    <th className="p-3">Mode / Ref</th>
                                    <th className="p-3">Amount</th>
                                    <th className="p-3">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                {transactions.map(t => (
                                    <tr key={t.id}>
                                        <td className="p-3 font-mono text-slate-500">{new Date(t.createdAt).toLocaleString()}</td>
                                        <td className="p-3 font-bold">{t.memberName}</td>
                                        <td className="p-3 uppercase text-[10px] font-black">{String(t.type || 'transaction').replace('_', ' ')}</td>
                                        <td className="p-3 font-mono">{String(t.mode || 'internal').toUpperCase()} • {t.reference}</td>
                                        <td className="p-3 font-black text-emerald-600">KES {t.amount.toLocaleString()}</td>
                                        <td className="p-3 text-slate-500">{t.notes || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ENROLL STAFF MODAL */}
            {isEnrollOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900 dark:text-white">{isStandaloneSacco ? 'Enroll SACCO Member' : 'Enroll Teacher / Staff in SACCO'}</h3>
                            <button type="button" onClick={() => setIsEnrollOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={(e) => handleEnrollStaff(e, false)} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
                            {isStandaloneSacco && (
                                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                    <button
                                        type="button"
                                        onClick={() => setEnrollMode('walkin')}
                                        className={`py-2 rounded-lg text-[11px] font-black uppercase transition-all cursor-pointer ${
                                            enrollMode === 'walkin' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Walk-In / New Member
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEnrollMode('existing')}
                                        className={`py-2 rounded-lg text-[11px] font-black uppercase transition-all cursor-pointer ${
                                            enrollMode === 'existing' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Link Existing User
                                    </button>
                                </div>
                            )}

                            {isStandaloneSacco && enrollMode === 'walkin' ? (
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Full Name *</label>
                                        <input required type="text" value={walkInName} onChange={e => setWalkInName(e.target.value)} placeholder="e.g. Grace Wanjiku Mwangi" className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Phone Number *</label>
                                            <input required type="tel" value={walkInPhone} onChange={e => setWalkInPhone(e.target.value)} placeholder="07XX XXX XXX" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">National ID / Passport #</label>
                                            <input type="text" value={walkInNationalId} onChange={e => setWalkInNationalId(e.target.value)} placeholder="e.g. 32456789" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Email (Optional)</label>
                                            <input type="email" value={walkInEmail} onChange={e => setWalkInEmail(e.target.value)} placeholder="member@email.com" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Occupation / Business</label>
                                            <input type="text" value={walkInOccupation} onChange={e => setWalkInOccupation(e.target.value)} placeholder="e.g. Trader, Civil Servant" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Enrollment Type</label>
                                        <select value={walkInStatus} onChange={e => setWalkInStatus(e.target.value as 'active' | 'prospect')} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                            <option value="active">Active SACCO Member</option>
                                            <option value="prospect">Walk-In Loan Prospect (Expressed Interest)</option>
                                        </select>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">{isStandaloneSacco ? 'Select Existing User *' : 'Select Teacher / Staff Member *'}</label>
                                    <select required value={enrollUserId} onChange={e => setEnrollUserId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                        <option value="">-- Choose {memberNoun} --</option>
                                        {unenrolledStaff.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                                    </select>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">{isStandaloneSacco ? 'Monthly Contribution (KES)' : 'Monthly Check-Off (KES)'}</label>
                                    <input type="number" min={0} value={enrollMonthlyContrib} onChange={e => setEnrollMonthlyContrib(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-black" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Initial Share Capital (KES)</label>
                                    <input type="number" min={0} value={enrollInitialShares} onChange={e => setEnrollInitialShares(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-black" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <input type="text" value={enrollKinName} onChange={e => setEnrollKinName(e.target.value)} placeholder="Next of Kin Name" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                                <input type="tel" value={enrollKinPhone} onChange={e => setEnrollKinPhone(e.target.value)} placeholder="Next of Kin Phone" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                            </div>
                            <div className={isStandaloneSacco ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : ''}>
                                <button type="submit" className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-xs uppercase cursor-pointer">
                                    Complete {memberNoun} Enrollment
                                </button>
                                {isStandaloneSacco && (
                                    <button
                                        type="button"
                                        onClick={(e) => handleEnrollStaff(e as any, true)}
                                        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase cursor-pointer"
                                    >
                                        Enroll &amp; Start Loan
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* DEPOSIT MODAL */}
            {depositModalMember && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white">Record {saccoLabel} Deposit</h3>
                                <p className="text-xs text-slate-500">{depositModalMember.name} ({depositModalMember.memberNumber})</p>
                            </div>
                            <button type="button" onClick={() => setDepositModalMember(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleRecordDeposit} className="p-5 space-y-4">
                            <select value={depositType} onChange={e => setDepositType(e.target.value as any)} className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                <option value="savings_deposit">Monthly Savings Deposit</option>
                                <option value="share_capital">Share Capital Contribution</option>
                            </select>
                            <input type="number" min={1} required value={depositAmount} onChange={e => setDepositAmount(e.target.value)} placeholder="Amount (KES)" className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-base font-black" />
                            <div className="grid grid-cols-2 gap-3">
                                <select value={depositMode} onChange={e => setDepositMode(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                    <option value="mpesa">M-Pesa</option>
                                    <option value="ncba">NCBA</option>
                                    <option value="bank">Bank</option>
                                    <option value="cash">Cash</option>
                                </select>
                                <input type="text" value={depositRef} onChange={e => setDepositRef(e.target.value)} placeholder="Ref #" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-mono font-bold" />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase cursor-pointer">
                                    Post Deposit
                                </button>
                                <button
                                    type="button"
                                    disabled={stkBusyId === `${depositModalMember.id}_SACCO Deposit`}
                                    onClick={() => triggerMemberMpesaStk(depositModalMember, parseSaccoNum(depositAmount, 0), 'SACCO Deposit')}
                                    className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase cursor-pointer"
                                >
                                    {stkBusyId === `${depositModalMember.id}_SACCO Deposit` ? 'Sending STK...' : 'Prompt M-Pesa STK'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* NEW LOAN APPLICATION MODAL */}
            {isLoanModalOpen && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg overflow-hidden max-h-[90vh] overflow-y-auto">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900 dark:text-white">New {saccoLabel} Loan Application</h3>
                            <button type="button" onClick={() => setIsLoanModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleApplyLoan} className="p-5 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Borrower ({memberNoun}) *</label>
                                    <select required value={loanMemberId} onChange={e => setLoanMemberId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                        <option value="">Select Member</option>
                                        {members.map(m => <option key={m.id} value={m.id}>{m.name} (Sav: KES {m.savingsBalance.toLocaleString()})</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Loan Product *</label>
                                    <select required value={loanProductId} onChange={e => setLoanProductId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                        {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.savingsMultiplier}×)</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Principal (KES) *</label>
                                    <input type="number" min={100} required value={loanPrincipal} onChange={e => setLoanPrincipal(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-black" />
                                    {selectedLoanMember && selectedLoanProduct && (
                                        <span className="text-[10px] text-indigo-600 font-bold">
                                            Max eligible: KES {Math.max(selectedLoanMember.savingsBalance * selectedLoanProduct.savingsMultiplier, loanCollateralType !== 'none' ? Math.round(loanCollateralValue * 0.7) : 0).toLocaleString()}
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Repayment Months *</label>
                                    <input type="number" min={1} max={selectedLoanProduct?.maxMonths || 24} required value={loanMonths} onChange={e => setLoanMonths(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-sm font-black" />
                                </div>
                            </div>
                            {liveLoanMath && (
                                <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-xs space-y-1">
                                    <div className="flex justify-between"><span>Total Interest</span><strong>KES {liveLoanMath.totalInterest.toLocaleString()}</strong></div>
                                    <div className="flex justify-between"><span>Total Repayable</span><strong>KES {liveLoanMath.totalRepayable.toLocaleString()}</strong></div>
                                    <div className="flex justify-between text-indigo-700 dark:text-indigo-300"><span>Monthly Installment</span><strong>KES {liveLoanMath.monthlyInstallment.toLocaleString()} / mo</strong></div>
                                </div>
                            )}
                            {/* Collateral / Security (Supports Walk-In & Large Loans at 70% LTV) */}
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                                <p className="text-[10px] font-black uppercase text-slate-500">Collateral / Security &amp; Penalty Policy</p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <select value={loanCollateralType} onChange={e => setLoanCollateralType(e.target.value as any)} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold">
                                        <option value="none">No Collateral (Savings Only)</option>
                                        <option value="logbook">Vehicle Logbook</option>
                                        <option value="title_deed">Land Title Deed</option>
                                        <option value="payslip">Employer Payslip / Check-off</option>
                                        <option value="group_guarantee">Chama / Group Guarantee</option>
                                        <option value="chattel">Business Chattels / Assets</option>
                                    </select>
                                    <input
                                        type="number"
                                        min={0}
                                        disabled={loanCollateralType === 'none'}
                                        value={loanCollateralValue || ''}
                                        onChange={e => setLoanCollateralValue(Number(e.target.value) || 0)}
                                        placeholder="Valuation (KES)"
                                        className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold disabled:opacity-50"
                                    />
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        step="0.5"
                                        value={loanLatePenaltyPct}
                                        onChange={e => setLoanLatePenaltyPct(Number(e.target.value) || 0)}
                                        placeholder="Late Penalty %"
                                        title="Late payment penalty % on overdue installment"
                                        className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                                    />
                                </div>
                                {loanCollateralType !== 'none' && (
                                    <input
                                        type="text"
                                        value={loanCollateralDesc}
                                        onChange={e => setLoanCollateralDesc(e.target.value)}
                                        placeholder="Collateral Ref / Details (e.g. Logbook KDG 412B, Title LR 209/1234)"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
                                    />
                                )}
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Select {isStandaloneSacco ? 'Member' : 'Staff'} Guarantors (Free Unencumbered Savings Checked)</label>
                                <div className="max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1">
                                    {members.filter(m => m.id !== loanMemberId).map(g => {
                                        const freeSav = getGuarantorFreeSavings(g.id);
                                        return (
                                            <label key={g.id} className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                                                <span className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={loanGuarantorIds.includes(g.id)}
                                                        onChange={e => setLoanGuarantorIds(prev => e.target.checked ? [...prev, g.id] : prev.filter(id => id !== g.id))}
                                                        className="accent-indigo-600"
                                                    />
                                                    <span>{g.name}</span>
                                                </span>
                                                <span className={`text-[10px] font-mono font-bold ${freeSav > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                                    Free: KES {freeSav.toLocaleString()}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                            <input type="text" value={loanPurpose} onChange={e => setLoanPurpose(e.target.value)} placeholder="Loan Purpose (e.g. Emergency, School Fees, Home)" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold" />
                            <button type="submit" className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase cursor-pointer">
                                Submit Loan Application
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* 3-STAGE LOAN APPROVAL WORKFLOW MODAL */}
            {stageModalLoan && (() => {
                const st = stageModalLoan.status;
                const stageIdx = st === 'pending_approval' ? 1 : st === 'credit_committee' ? 2 : st === 'approved_pending_disbursement' ? 3 : 4;
                return (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm" onClick={() => setStageModalLoan(null)}>
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                                <div>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">Loan Approval Pipeline</h3>
                                    <p className="text-xs text-slate-500">
                                        {stageModalLoan.memberName} ({stageModalLoan.memberNumber}) • {stageModalLoan.productName} • KES {stageModalLoan.principal.toLocaleString()}
                                    </p>
                                </div>
                                <button type="button" onClick={() => setStageModalLoan(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                            </div>

                            <div className="p-5 overflow-y-auto space-y-5">
                                {/* 3-Stage Stepper */}
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { num: 1, title: 'Appraisal', sub: 'Loan Officer' },
                                        { num: 2, title: 'Committee', sub: 'Credit Review' },
                                        { num: 3, title: 'Disbursement', sub: 'Treasury Payout' },
                                    ].map(step => {
                                        const done = stageIdx > step.num;
                                        const current = stageIdx === step.num;
                                        return (
                                            <div key={step.num} className={`p-3 rounded-2xl border text-center ${
                                                done ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-700' :
                                                current ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-400 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20' :
                                                'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-400'
                                            }`}>
                                                <p className="text-[10px] font-black uppercase">{done ? '✓ Done' : `Stage ${step.num}`}</p>
                                                <p className="text-xs font-black mt-0.5">{step.title}</p>
                                                <p className="text-[10px] opacity-80">{step.sub}</p>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Stage Action Inputs */}
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                                            {stageIdx === 1 ? 'Appraisal Notes (KYC, Savings / Collateral Verification)' : stageIdx === 2 ? 'Credit Committee Minute / Approval Notes' : 'Treasury Disbursement Notes'}
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={stageNotes}
                                            onChange={e => setStageNotes(e.target.value)}
                                            placeholder="Add review notes or reason if rejecting..."
                                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                                        />
                                    </div>

                                    {stageIdx === 3 && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Disbursement Channel</label>
                                                <select value={stageDisbMode} onChange={e => setStageDisbMode(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                                    <option value="mpesa">M-Pesa B2C</option>
                                                    <option value="ncba">NCBA Bank Transfer</option>
                                                    <option value="bank">Bank EFT / RTGS</option>
                                                    <option value="cash">Cash Voucher</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">Disbursement Ref #</label>
                                                <input type="text" value={stageDisbRef} onChange={e => setStageDisbRef(e.target.value)} placeholder="e.g. M-Pesa / Bank Ref" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-mono font-bold" />
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => handleAdvanceLoanStage(stageModalLoan, 'advance')}
                                            className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase cursor-pointer"
                                        >
                                            {stageIdx === 1
                                                ? 'Complete Appraisal → Credit Committee'
                                                : stageIdx === 2
                                                    ? 'Approve Loan → Queue Disbursement'
                                                    : 'Disburse Funds & Activate Loan'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleAdvanceLoanStage(stageModalLoan, 'reject')}
                                            className="py-2.5 px-4 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs font-black uppercase cursor-pointer"
                                        >
                                            Reject
                                        </button>
                                    </div>
                                </div>

                                {/* Audit Trail */}
                                {(stageModalLoan.approvalHistory || []).length > 0 && (
                                    <div className="border-t border-slate-100 dark:border-slate-700 pt-3 space-y-2">
                                        <p className="text-[10px] font-black uppercase text-slate-400">Approval Audit Trail</p>
                                        {(stageModalLoan.approvalHistory || []).map((h, i) => (
                                            <div key={i} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-black text-slate-800 dark:text-white">{h.stage}</span>
                                                    <span className="text-[10px] text-slate-400">{new Date(h.timestamp).toLocaleString('en-KE')}</span>
                                                </div>
                                                <p className="text-[11px] text-slate-500 mt-0.5">By {h.actor}{h.notes ? ` — ${h.notes}` : ''}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* LOAN AMORTIZATION SCHEDULE MODAL */}
            {scheduleLoan && (() => {
                const rows = buildSaccoAmortizationSchedule(scheduleLoan);
                const totalPenalty = rows.reduce((s, r) => s + r.latePenalty, 0);
                return (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm" onClick={() => setScheduleLoan(null)}>
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">Repayment Amortization Schedule</h3>
                                    <p className="text-xs text-slate-500">
                                        {scheduleLoan.memberName} ({scheduleLoan.memberNumber}) • {scheduleLoan.productName} • Principal: KES {scheduleLoan.principal.toLocaleString()}
                                    </p>
                                    {scheduleLoan.collateralType && scheduleLoan.collateralType !== 'none' && (
                                        <p className="text-[11px] font-bold text-indigo-600 mt-0.5">
                                            Collateral: {scheduleLoan.collateralType.replace('_', ' ').toUpperCase()} — {scheduleLoan.collateralDescription || 'Verified'} (Val: KES {(scheduleLoan.collateralValue || 0).toLocaleString()})
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const w = window.open('', '_blank', 'width=900,height=720');
                                            if (!w) return;
                                            w.document.write(`<html><head><title>Loan Schedule — ${scheduleLoan.memberName}</title><style>body{font-family:Arial,sans-serif;padding:24px;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}th{background:#1e293b;color:#fff}</style></head><body><h2>${institution.name} — Loan Repayment Schedule</h2><p><strong>Member:</strong> ${scheduleLoan.memberName} (${scheduleLoan.memberNumber}) • <strong>Product:</strong> ${scheduleLoan.productName} • <strong>Principal:</strong> KES ${scheduleLoan.principal.toLocaleString()}</p><table><thead><tr><th>#</th><th>Due Date</th><th>Principal</th><th>Interest</th><th>Installment</th><th>Late Penalty</th><th>Balance</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.installmentNo}</td><td>${new Date(r.dueDate).toLocaleDateString()}</td><td>${r.principalPart.toLocaleString()}</td><td>${r.interestPart.toLocaleString()}</td><td><strong>${r.totalDue.toLocaleString()}</strong></td><td>${r.latePenalty > 0 ? r.latePenalty.toLocaleString() : '—'}</td><td>${r.remainingBalance.toLocaleString()}</td><td>${r.status}</td></tr>`).join('')}</tbody></table><script>window.onload=function(){window.print();}</script></body></html>`);
                                            w.document.close();
                                        }}
                                        className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                                    >
                                        <PrinterIcon className="w-3.5 h-3.5" /> Print
                                    </button>
                                    <button type="button" onClick={() => setScheduleLoan(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                                </div>
                            </div>
                            <div className="p-4 overflow-y-auto space-y-3">
                                {totalPenalty > 0 && (
                                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300">
                                        Overdue Late Penalty Accrued ({scheduleLoan.latePenaltyRatePct ?? 5}%): KES {totalPenalty.toLocaleString()}
                                    </div>
                                )}
                                <table className="w-full text-xs text-left border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-900 text-[10px] uppercase text-slate-400 font-black border-b border-slate-200 dark:border-slate-700">
                                            <th className="p-2.5">#</th>
                                            <th className="p-2.5">Due Date</th>
                                            <th className="p-2.5 text-right">Principal</th>
                                            <th className="p-2.5 text-right">Interest</th>
                                            <th className="p-2.5 text-right">Total Due</th>
                                            <th className="p-2.5 text-right">Penalty</th>
                                            <th className="p-2.5 text-right">Rem. Principal</th>
                                            <th className="p-2.5">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                        {rows.map(r => (
                                            <tr key={r.installmentNo}>
                                                <td className="p-2.5 font-bold">{r.installmentNo}</td>
                                                <td className="p-2.5">{new Date(r.dueDate).toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: '2-digit' })}</td>
                                                <td className="p-2.5 text-right font-mono">{r.principalPart.toLocaleString()}</td>
                                                <td className="p-2.5 text-right font-mono">{r.interestPart.toLocaleString()}</td>
                                                <td className="p-2.5 text-right font-mono font-bold">{r.totalDue.toLocaleString()}</td>
                                                <td className="p-2.5 text-right font-mono text-rose-600">{r.latePenalty > 0 ? r.latePenalty.toLocaleString() : '—'}</td>
                                                <td className="p-2.5 text-right font-mono">{r.remainingBalance.toLocaleString()}</td>
                                                <td className="p-2.5">
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                        r.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : r.status === 'OVERDUE' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'
                                                    }`}>{r.status}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* WALK-IN RECEPTION QR CODE MODAL */}
            {isQrPosterOpen && (() => {
                const walkInUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke'}/?view=sacco-join&inst=${encodeURIComponent(instId)}&name=${encodeURIComponent(institution.name)}`;
                const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(walkInUrl)}`;
                return (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm" onClick={() => setIsQrPosterOpen(false)}>
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 text-center space-y-4" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-black text-slate-900 dark:text-white">Walk-In Member &amp; Loan Inquiry QR</h3>
                                <button type="button" onClick={() => setIsQrPosterOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                            </div>
                            <p className="text-xs text-slate-500">
                                Place this QR code at your reception desk or share on WhatsApp. Walk-in clients submit their KYC &amp; loan interest directly into your SACCO Members list as Prospects.
                            </p>
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 inline-block">
                                <img src={qrSrc} alt="Walk-in SACCO QR Code" className="w-52 h-52 mx-auto rounded-xl" />
                                <p className="text-xs font-black text-slate-900 mt-2">{institution.name}</p>
                            </div>
                            <div className="text-[11px] font-mono bg-slate-100 dark:bg-slate-900 p-2.5 rounded-xl break-all text-slate-600 dark:text-slate-300">
                                {walkInUrl}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => { navigator.clipboard?.writeText(walkInUrl); showBanner('success', 'Walk-in onboarding link copied!'); }}
                                    className="py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black uppercase cursor-pointer"
                                >
                                    Copy Link
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const w = window.open('', '_blank', 'width=640,height=780');
                                        if (!w) return;
                                        w.document.write(`<html><head><title>${institution.name} Walk-In QR Poster</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:48px}img{width:300px;height:300px;border:12px solid #f1f5f9;border-radius:24px}</style></head><body><h1 style="font-size:28px;margin-bottom:6px">${institution.name}</h1><p style="color:#475569;font-size:16px;margin-bottom:24px">Scan to Join SACCO or Apply for a Loan</p><img src="${qrSrc}" /><p style="margin-top:20px;font-size:12px;color:#64748b">${walkInUrl}</p><script>window.onload=function(){window.print();}</script></body></html>`);
                                        w.document.close();
                                    }}
                                    className="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase cursor-pointer"
                                >
                                    Print Desk Poster
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* REPAYMENT MODAL */}
            {repayLoan && (
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white">Record Loan Repayment</h3>
                                <p className="text-xs text-slate-500">{repayLoan.memberName} • Balance: KES {repayLoan.balanceRemaining.toLocaleString()}</p>
                            </div>
                            <button type="button" onClick={() => setRepayLoan(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleRecordRepayment} className="p-5 space-y-4">
                            <input type="number" step="any" min={1} max={repayLoan.balanceRemaining} required value={repayAmount} onChange={e => setRepayAmount(e.target.value)} placeholder="Repayment Amount (KES)" className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-base font-black" />
                            <div className="grid grid-cols-2 gap-3">
                                <select value={repayMode} onChange={e => setRepayMode(e.target.value as any)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                    <option value="payroll_checkoff">Payroll Check-Off</option>
                                    <option value="mpesa">M-Pesa</option>
                                    <option value="bank">Bank</option>
                                    <option value="cash">Cash</option>
                                </select>
                                <input type="text" value={repayRef} onChange={e => setRepayRef(e.target.value)} placeholder="Ref #" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-mono font-bold" />
                            </div>
                            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase cursor-pointer">
                                Confirm Repayment
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* SUPER ADMIN ONLY: ASSIGN INDEPENDENT STAFF SACCO ADMINS MODAL */}
            {isSuperAdmin && isAdminAssignModalOpen && typeof document !== 'undefined' && createPortal(
                <div
                    onClick={(e) => { if (e.target === e.currentTarget) setIsAdminAssignModalOpen(false); }}
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
                >
                    <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950 to-teal-950 text-white flex items-center justify-between">
                            <div>
                                <div className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                                    <ShieldCheckIcon className="w-4 h-4" /> Super Admin Governance Only
                                </div>
                                <h3 className="text-base font-black mt-0.5">Assign {isStandaloneSacco ? 'SACCO Officials & Admins' : 'Independent Staff SACCO Admins'}</h3>
                                <p className="text-[11px] text-slate-300 mt-0.5">
                                    {isStandaloneSacco
                                        ? 'Grant SACCO governance access to elected Chairperson, Treasurer, Secretary, or Credit Committee officials.'
                                        : 'School Admins do NOT access Staff SACCO automatically. Grant access only to elected SACCO officials below.'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAdminAssignModalOpen(false)}
                                className="p-2 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-5 flex-1">
                            {/* Currently Assigned Independent SACCO Admins */}
                            <div>
                                <h4 className="text-[11px] font-black uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-2">
                                    Authorized Independent SACCO Admins ({assignedAdmins.length})
                                </h4>
                                {assignedAdmins.length === 0 ? (
                                    <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
                                        No SACCO Admins assigned yet. Currently only Super Admin can access this school&apos;s Staff SACCO.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {assignedAdmins.map(a => (
                                            <div key={a.userId} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                                                <div>
                                                    <div className="font-black text-xs text-slate-900 dark:text-white flex items-center gap-2">
                                                        <span>{a.name}</span>
                                                        <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 text-[9px] font-black uppercase">
                                                            {a.roleTitle}
                                                        </span>
                                                    </div>
                                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                                        {a.email || a.userId} • Assigned by {a.assignedBy}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRevokeSaccoAdmin(a.userId, a.name)}
                                                    className="px-3 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-black uppercase cursor-pointer"
                                                >
                                                    Revoke
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Grant Access to Staff / Official */}
                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                        {isStandaloneSacco ? 'Grant Access to SACCO Official' : 'Grant Access to School Staff Member'}
                                    </h4>
                                    <select
                                        value={selectedAdminRoleTitle}
                                        onChange={e => setSelectedAdminRoleTitle(e.target.value as any)}
                                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                    >
                                        <option value="SACCO Chairperson">Role: SACCO Chairperson</option>
                                        <option value="SACCO Treasurer">Role: SACCO Treasurer</option>
                                        <option value="SACCO Secretary">Role: SACCO Secretary</option>
                                        <option value="SACCO Admin">Role: SACCO Admin</option>
                                    </select>
                                </div>

                                <input
                                    type="text"
                                    value={adminSearchQuery}
                                    onChange={e => setAdminSearchQuery(e.target.value)}
                                    placeholder="Search staff by name, email, or role..."
                                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-teal-500"
                                />

                                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                                    {eligibleStaffUsers
                                        .filter(u => !assignedAdmins.some(a => a.userId === u.id))
                                        .filter(u => {
                                            const q = adminSearchQuery.trim().toLowerCase();
                                            if (!q) return true;
                                            return (
                                                (u.name || '').toLowerCase().includes(q) ||
                                                (u.email || '').toLowerCase().includes(q) ||
                                                (u.role || '').toLowerCase().includes(q)
                                            );
                                        })
                                        .slice(0, 25)
                                        .map(u => (
                                            <div key={u.id} className="p-2.5 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="font-bold text-xs text-slate-900 dark:text-white truncate">{u.name}</div>
                                                    <div className="text-[10px] text-slate-500 truncate">{u.role} • {u.email}</div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleGrantSaccoAdmin(u)}
                                                    className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer"
                                                >
                                                    + Grant Access
                                                </button>
                                            </div>
                                        ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
