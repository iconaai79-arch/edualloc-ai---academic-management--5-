import React, { useEffect, useMemo, useState } from 'react';
import type { Institution, User } from '../../types';
import { apiService } from '../../services/apiService';
import type {
    EduSaccoMember,
    EduSaccoLoanProduct,
    EduSaccoLoan,
    EduSaccoTransaction,
} from './EduStaffSaccoManager';
import {
    normalizeSaccoMember,
    normalizeSaccoProduct,
    normalizeSaccoLoan,
    normalizeSaccoTransaction,
} from '../../utils/eduSaccoUtils';
import {
    AlertTriangle, CheckCircle2, Download, Printer, Plus, Pencil, Trash2,
    FileText, TrendingUp, Users, Wallet, ShieldAlert, Search, RefreshCw, X, Percent
} from 'lucide-react';

interface SaccoAnalyticsAndProductsPanelProps {
    mode: 'analytics' | 'loan_products';
    institution: Institution;
    currentUser?: User | null;
    onSendSms?: (phone: string, message: string) => Promise<any>;
    onLogAction?: (action: string) => Promise<void>;
}

const DEFAULT_PRODUCTS = (instId: string): EduSaccoLoanProduct[] => [
    {
        id: 'prod_development',
        institutionId: instId,
        name: 'Development Loan',
        savingsMultiplier: 3,
        monthlyInterestRate: 1.0,
        interestType: 'reducing',
        maxMonths: 36,
        processingFeePercent: 1,
        isActive: true,
    },
    {
        id: 'prod_emergency',
        institutionId: instId,
        name: 'Emergency Loan',
        savingsMultiplier: 2,
        monthlyInterestRate: 1.5,
        interestType: 'reducing',
        maxMonths: 12,
        processingFeePercent: 1,
        isActive: true,
    },
    {
        id: 'prod_school_fees',
        institutionId: instId,
        name: 'School Fees / Quick Advance',
        savingsMultiplier: 1.5,
        monthlyInterestRate: 1.25,
        interestType: 'flat',
        maxMonths: 12,
        processingFeePercent: 1,
        isActive: true,
    },
];

const fmtKES = (n: number) =>
    `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: '2-digit' });
};

const csvEscape = (v: any) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const downloadCsv = (filename: string, headers: string[], rows: any[][]) => {
    const lines = [headers.map(csvEscape).join(','), ...rows.map(r => r.map(csvEscape).join(','))];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

export const SaccoAnalyticsAndProductsPanel: React.FC<SaccoAnalyticsAndProductsPanelProps> = ({
    mode,
    institution,
    currentUser,
    onSendSms,
    onLogAction,
}) => {
    const instId = institution?.id || 'default_inst';

    const [loading, setLoading] = useState(true);
    const [members, setMembers] = useState<EduSaccoMember[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_members_${instId}`);
            return raw ? JSON.parse(raw) : [];
        } catch { return []; }
    });
    const [products, setProducts] = useState<EduSaccoLoanProduct[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_products_${instId}`);
            const parsed = raw ? JSON.parse(raw) : [];
            return parsed.length > 0 ? parsed : DEFAULT_PRODUCTS(instId);
        } catch { return DEFAULT_PRODUCTS(instId); }
    });
    const [loans, setLoans] = useState<EduSaccoLoan[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_loans_${instId}`);
            return raw ? JSON.parse(raw) : [];
        } catch { return []; }
    });
    const [transactions, setTransactions] = useState<EduSaccoTransaction[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_sacco_txns_${instId}`);
            return raw ? JSON.parse(raw) : [];
        } catch { return []; }
    });

    // Analytics sub-tabs & filters
    const [reportTab, setReportTab] = useState<'defaulters' | 'statements' | 'portfolio' | 'savings' | 'board_pack'>('defaulters');
    const [search, setSearch] = useState('');
    const [loanStatusFilter, setLoanStatusFilter] = useState<'ALL' | 'active' | 'pending_approval' | 'cleared' | 'rejected'>('ALL');
    const [selectedMemberId, setSelectedMemberId] = useState<string>('');
    const [stmtFrom, setStmtFrom] = useState<string>('');
    const [stmtTo, setStmtTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
    const [stmtMemberSearch, setStmtMemberSearch] = useState<string>('');
    const [stmtTxSearch, setStmtTxSearch] = useState<string>('');
    const [dividendRatePct, setDividendRatePct] = useState<number>(10);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

    // Loan product form state
    const [editingProductId, setEditingProductId] = useState<string | null>(null);
    const [prodFormOpen, setProdFormOpen] = useState(false);
    const [prodName, setProdName] = useState('');
    const [prodMultiplier, setProdMultiplier] = useState('3');
    const [prodRate, setProdRate] = useState('1.0');
    const [prodInterestType, setProdInterestType] = useState<'reducing' | 'flat'>('reducing');
    const [prodMaxMonths, setProdMaxMonths] = useState('24');
    const [prodFeePct, setProdFeePct] = useState('1');
    const [prodActive, setProdActive] = useState(true);
    const [savingProd, setSavingProd] = useState(false);

    const notify = (type: 'success' | 'error', msg: string) => {
        setToast({ type, msg });
        setTimeout(() => setToast(null), 4000);
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const [mRes, pRes, lRes, tRes] = await Promise.all([
                apiService.fetchModuleRecords<EduSaccoMember>('edu_sacco_members', instId).catch(() => []),
                apiService.fetchModuleRecords<EduSaccoLoanProduct>('edu_sacco_loan_products', instId).catch(() => []),
                apiService.fetchModuleRecords<EduSaccoLoan>('edu_sacco_loans', instId).catch(() => []),
                apiService.fetchModuleRecords<EduSaccoTransaction>('edu_sacco_txns', instId).catch(() => []),
            ]);
            if (Array.isArray(mRes) && mRes.length > 0) {
                const norm = mRes.map(r => normalizeSaccoMember(r, instId));
                setMembers(norm);
                try { localStorage.setItem(`eduai_sacco_members_${instId}`, JSON.stringify(norm)); } catch {}
            }
            if (Array.isArray(pRes) && pRes.length > 0) {
                const norm = pRes.map(r => normalizeSaccoProduct(r, instId));
                setProducts(norm);
                try { localStorage.setItem(`eduai_sacco_products_${instId}`, JSON.stringify(norm)); } catch {}
            }
            if (Array.isArray(lRes)) {
                const norm = lRes.map(r => normalizeSaccoLoan(r, instId));
                setLoans(norm);
                try { localStorage.setItem(`eduai_sacco_loans_${instId}`, JSON.stringify(norm)); } catch {}
            }
            if (Array.isArray(tRes)) {
                const norm = tRes
                    .map(r => normalizeSaccoTransaction(r, instId))
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                setTransactions(norm);
                try { localStorage.setItem(`eduai_sacco_txns_${instId}`, JSON.stringify(norm)); } catch {}
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [instId]);

    useEffect(() => {
        if (!selectedMemberId && members.length > 0) {
            setSelectedMemberId(members[0].id);
        }
    }, [members, selectedMemberId]);

    // ── LOAN PRODUCT CRUD ──
    const openCreateProduct = () => {
        setEditingProductId(null);
        setProdName('');
        setProdMultiplier('3');
        setProdRate('1.0');
        setProdInterestType('reducing');
        setProdMaxMonths('24');
        setProdFeePct('1');
        setProdActive(true);
        setProdFormOpen(true);
    };

    const openEditProduct = (p: EduSaccoLoanProduct) => {
        setEditingProductId(p.id);
        setProdName(p.name);
        setProdMultiplier(String(p.savingsMultiplier));
        setProdRate(String(p.monthlyInterestRate));
        setProdInterestType(p.interestType);
        setProdMaxMonths(String(p.maxMonths));
        setProdFeePct(String(p.processingFeePercent));
        setProdActive(p.isActive);
        setProdFormOpen(true);
    };

    const handleSaveProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!prodName.trim()) {
            notify('error', 'Enter a loan product name.');
            return;
        }
        setSavingProd(true);
        try {
            const record: EduSaccoLoanProduct = {
                id: editingProductId || `prod_${Date.now()}`,
                institutionId: instId,
                name: prodName.trim(),
                savingsMultiplier: Math.max(0.5, Number(prodMultiplier) || 1),
                monthlyInterestRate: Math.max(0, Number(prodRate) || 0),
                interestType: prodInterestType,
                maxMonths: Math.max(1, Math.round(Number(prodMaxMonths) || 12)),
                processingFeePercent: Math.max(0, Number(prodFeePct) || 0),
                isActive: prodActive,
            };
            const next = editingProductId
                ? products.map(p => (p.id === editingProductId ? record : p))
                : [record, ...products];
            setProducts(next);
            try { localStorage.setItem(`eduai_sacco_products_${instId}`, JSON.stringify(next)); } catch {}
            await apiService.saveModuleRecord('edu_sacco_loan_products', record).catch(() => {});
            await onLogAction?.(`${editingProductId ? 'Updated' : 'Created'} SACCO loan product: ${record.name}`);
            notify('success', `Loan product "${record.name}" saved.`);
            setProdFormOpen(false);
        } finally {
            setSavingProd(false);
        }
    };

    const handleToggleProduct = async (p: EduSaccoLoanProduct) => {
        const updated = { ...p, isActive: !p.isActive };
        const next = products.map(x => (x.id === p.id ? updated : x));
        setProducts(next);
        try { localStorage.setItem(`eduai_sacco_products_${instId}`, JSON.stringify(next)); } catch {}
        await apiService.saveModuleRecord('edu_sacco_loan_products', updated).catch(() => {});
        notify('success', `"${p.name}" ${updated.isActive ? 'activated' : 'paused'}.`);
    };

    const handleDeleteProduct = async (p: EduSaccoLoanProduct) => {
        if (!window.confirm(`Delete loan product "${p.name}"? Existing loans using it will remain intact.`)) return;
        const next = products.filter(x => x.id !== p.id);
        setProducts(next);
        try { localStorage.setItem(`eduai_sacco_products_${instId}`, JSON.stringify(next)); } catch {}
        if ((apiService as any).deleteModuleRecord) {
            await (apiService as any).deleteModuleRecord('edu_sacco_loan_products', p.id).catch(() => {});
        }
        notify('success', `Deleted "${p.name}".`);
    };

    // ── ANALYTICS COMPUTATIONS ──
    const memberById = useMemo(() => {
        const m = new Map<string, EduSaccoMember>();
        members.forEach(x => m.set(x.id, x));
        return m;
    }, [members]);

    const defaultersList = useMemo(() => {
        const now = Date.now();
        return loans
            .filter(l => l.status === 'active' && l.balanceRemaining > 0)
            .map(l => {
                const startDate = new Date(l.disbursedAt || l.createdAt || now);
                const startMs = startDate.getTime();
                const monthsElapsed = Math.max(0, Math.floor((now - startMs) / (30 * 24 * 60 * 60 * 1000)));
                const expectedInstallments = Math.min(l.months, monthsElapsed);
                const expectedPaid = Math.min(l.totalRepayable, expectedInstallments * l.monthlyInstallment);
                const arrearsAmount = Math.max(0, Math.round((expectedPaid - l.amountPaid) * 100) / 100);
                const paidInstallments = l.monthlyInstallment > 0 ? Math.floor(l.amountPaid / l.monthlyInstallment) : 0;
                const nextInstallmentNo = Math.min(l.months, paidInstallments + 1);
                const dueDateObj = new Date(startDate);
                dueDateObj.setMonth(dueDateObj.getMonth() + nextInstallmentNo);
                const dueDateIso = dueDateObj.toISOString();
                const maturityDateObj = new Date(startDate);
                maturityDateObj.setMonth(maturityDateObj.getMonth() + Math.max(1, l.months));
                const daysOverdue = Math.max(0, Math.floor((now - dueDateObj.getTime()) / (24 * 60 * 60 * 1000)));
                const monthsBehind = l.monthlyInstallment > 0 ? Math.floor(arrearsAmount / l.monthlyInstallment) : 0;
                const riskTier: 'Watch (1-30d)' | 'Substandard (31-60d)' | 'Doubtful (61-90d)' | 'Loss (90+d)' | 'Current' =
                    arrearsAmount <= 0 && daysOverdue <= 0
                        ? 'Current'
                        : daysOverdue >= 90
                            ? 'Loss (90+d)'
                            : daysOverdue >= 60
                                ? 'Doubtful (61-90d)'
                                : daysOverdue >= 30
                                    ? 'Substandard (31-60d)'
                                    : 'Watch (1-30d)';
                const member = memberById.get(l.memberId);
                return {
                    loan: l,
                    member,
                    phone: member?.phoneNumber || '—',
                    dueDate: dueDateIso,
                    maturityDate: maturityDateObj.toISOString(),
                    monthsElapsed,
                    expectedPaid,
                    arrearsAmount,
                    monthsBehind,
                    daysOverdue,
                    riskTier,
                };
            })
            .filter(item => item.arrearsAmount > 0 || item.monthsElapsed >= 1)
            .sort((a, b) => b.arrearsAmount - a.arrearsAmount);
    }, [loans, memberById]);

    const actualDefaulters = useMemo(() => defaultersList.filter(d => d.arrearsAmount > 0), [defaultersList]);

    const kpis = useMemo(() => {
        const totalSavings = members.reduce((s, m) => s + Number(m.savingsBalance || 0), 0);
        const totalShares = members.reduce((s, m) => s + Number(m.shareCapital || 0), 0);
        const activeLoans = loans.filter(l => l.status === 'active');
        const outstandingPortfolio = activeLoans.reduce((s, l) => s + Number(l.balanceRemaining || 0), 0);
        const totalDisbursed = loans
            .filter(l => l.status === 'active' || l.status === 'cleared')
            .reduce((s, l) => s + Number(l.principal || 0), 0);
        const totalInterestAndFees = loans
            .filter(l => l.status === 'active' || l.status === 'cleared')
            .reduce((s, l) => s + Number(l.totalInterest || 0) + Number(l.processingFee || 0), 0);
        const totalArrears = actualDefaulters.reduce((s, d) => s + d.arrearsAmount, 0);
        const parPercent = outstandingPortfolio > 0 ? (actualDefaulters.reduce((s, d) => s + d.loan.balanceRemaining, 0) / outstandingPortfolio) * 100 : 0;
        return {
            totalSavings,
            totalShares,
            totalDeposits: totalSavings + totalShares,
            activeLoansCount: activeLoans.length,
            outstandingPortfolio,
            totalDisbursed,
            totalInterestAndFees,
            defaultersCount: actualDefaulters.length,
            totalArrears,
            parPercent,
        };
    }, [members, loans, actualDefaulters]);

    // Member statement builder
    const selectedMember = useMemo(() => memberById.get(selectedMemberId) || null, [memberById, selectedMemberId]);
    const memberStatement = useMemo(() => {
        if (!selectedMember) return null;
        const fromMs = stmtFrom ? new Date(`${stmtFrom}T00:00:00Z`).getTime() : null;
        const toMs = stmtTo ? new Date(`${stmtTo}T23:59:59Z`).getTime() : null;
        const memberTx = transactions
            .filter(t => t.memberId === selectedMember.id)
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

        let opening = 0;
        const rows: Array<EduSaccoTransaction & { credit: number; debit: number; runningBalance: number }> = [];
        let totalCredits = 0;
        let totalDebits = 0;

        for (const t of memberTx) {
            const ms = new Date(t.createdAt).getTime();
            const isCredit = ['savings_deposit', 'share_capital', 'dividend_credit'].includes(t.type);
            const isDebit = ['savings_withdrawal', 'loan_disbursement'].includes(t.type);
            const credit = isCredit ? Number(t.amount || 0) : 0;
            const debit = isDebit ? Number(t.amount || 0) : 0;
            const delta = credit - (t.type === 'savings_withdrawal' ? debit : 0);

            if (fromMs && ms < fromMs) {
                opening += delta;
                continue;
            }
            if (toMs && ms > toMs) continue;

            const prevBal = rows.length > 0 ? rows[rows.length - 1].runningBalance : opening;
            const runningBalance = prevBal + delta;
            totalCredits += credit;
            totalDebits += debit;
            rows.push({ ...t, credit, debit, runningBalance });
        }

        const memberLoans = loans.filter(l => l.memberId === selectedMember.id);
        return {
            opening,
            closing: rows.length > 0 ? rows[rows.length - 1].runningBalance : opening,
            totalCredits,
            totalDebits,
            rows,
            memberLoans,
        };
    }, [selectedMember, transactions, loans, stmtFrom, stmtTo]);

    const printMemberStatementPdf = () => {
        if (!selectedMember || !memberStatement) return;
        const w = window.open('', '_blank', 'width=980,height=760');
        if (!w) return;
        const txRows = memberStatement.rows.map(r => `
            <tr>
                <td>${fmtDate(r.createdAt)}</td>
                <td style="font-family:monospace">${r.reference || r.id.slice(0, 10)}</td>
                <td>${r.type.replace(/_/g, ' ').toUpperCase()}</td>
                <td>${r.notes || '—'}</td>
                <td style="text-align:right;color:#dc2626">${r.debit > 0 ? r.debit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;color:#059669">${r.credit > 0 ? r.credit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;font-weight:700">${r.runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
        `).join('');

        w.document.write(`<!doctype html><html><head><title>SACCO Member Statement — ${selectedMember.name}</title>
        <style>
            body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:28px;font-size:12px}
            .hdr{display:flex;justify-content:space-between;border-bottom:2px solid #4f46e5;padding-bottom:12px;margin-bottom:18px}
            .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
            .card{border:1px solid #e2e8f0;border-radius:10px;padding:10px;background:#f8fafc}
            .lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}
            .val{font-size:15px;font-weight:800;margin-top:4px}
            table{width:100%;border-collapse:collapse;font-size:11px}
            th{background:#1e293b;color:#fff;text-align:left;padding:7px 8px;font-size:10px;text-transform:uppercase}
            td{border-bottom:1px solid #e2e8f0;padding:6px 8px}
        </style></head><body>
            <div class="hdr">
                <div>
                    <div style="font-size:18px;font-weight:900">${institution.name} — SACCO STATEMENT</div>
                    <div style="color:#64748b;font-size:11px">Period: ${stmtFrom || 'Inception'} to ${stmtTo || 'Present'}</div>
                </div>
                <div style="text-align:right">
                    <div style="font-weight:800;font-size:14px">${selectedMember.name} (${selectedMember.memberNumber})</div>
                    <div style="color:#64748b;font-size:11px">${selectedMember.phoneNumber || ''} • ${selectedMember.email || ''}</div>
                </div>
            </div>
            <div class="grid">
                <div class="card"><div class="lbl">Share Capital</div><div class="val">${fmtKES(selectedMember.shareCapital)}</div></div>
                <div class="card"><div class="lbl">Savings Balance</div><div class="val" style="color:#059669">${fmtKES(selectedMember.savingsBalance)}</div></div>
                <div class="card"><div class="lbl">Active Loan Balance</div><div class="val" style="color:#dc2626">${fmtKES(memberStatement.memberLoans.filter(l => l.status === 'active').reduce((s, l) => s + l.balanceRemaining, 0))}</div></div>
                <div class="card"><div class="lbl">Period Closing Savings</div><div class="val" style="color:#4f46e5">${fmtKES(memberStatement.closing)}</div></div>
            </div>
            <table>
                <thead><tr><th>Date</th><th>Ref</th><th>Type</th><th>Notes</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th><th style="text-align:right">Balance</th></tr></thead>
                <tbody>${txRows || '<tr><td colspan="7" style="text-align:center;padding:16px">No transactions in period.</td></tr>'}</tbody>
            </table>
            <script>window.onload = function(){ window.print(); };</script>
        </body></html>`);
        w.document.close();
    };

    // ── MODE 1: LOAN PRODUCTS SETTINGS PANEL ──
    if (mode === 'loan_products') {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm space-y-5 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider">
                            <Percent className="w-3 h-3" /> SACCO Loan Policy &amp; Products
                        </span>
                        <h3 className="text-lg font-black text-slate-900 dark:text-white mt-1">
                            Configure SACCO Loan Products
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Define savings multipliers (e.g. 3× savings), monthly interest rates, reducing vs. flat calculation, max tenure, and processing fees. Changes sync immediately to SACCO Operations.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreateProduct}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm transition-colors"
                    >
                        <Plus className="w-4 h-4" /> Add Loan Product
                    </button>
                </div>

                {toast && (
                    <div className={`p-3 rounded-xl text-xs font-bold ${toast.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                        {toast.msg}
                    </div>
                )}

                {prodFormOpen && (
                    <form onSubmit={handleSaveProduct} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-indigo-200 dark:border-indigo-800 space-y-4">
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white">
                                {editingProductId ? 'Edit Loan Product' : 'New SACCO Loan Product'}
                            </h4>
                            <button type="button" onClick={() => setProdFormOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Product Name *</label>
                                <input required value={prodName} onChange={e => setProdName(e.target.value)} placeholder="e.g. Development Loan" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Savings Multiplier (×)</label>
                                <input type="number" step="0.5" min="0.5" value={prodMultiplier} onChange={e => setProdMultiplier(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Monthly Interest Rate (%)</label>
                                <input type="number" step="0.05" min="0" value={prodRate} onChange={e => setProdRate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Interest Method</label>
                                <select value={prodInterestType} onChange={e => setProdInterestType(e.target.value as 'reducing' | 'flat')} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
                                    <option value="reducing">Reducing Balance</option>
                                    <option value="flat">Flat Rate</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Max Tenure (Months)</label>
                                <input type="number" min="1" max="120" value={prodMaxMonths} onChange={e => setProdMaxMonths(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Processing Fee (%)</label>
                                <input type="number" step="0.1" min="0" value={prodFeePct} onChange={e => setProdFeePct(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold" />
                            </div>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                                <input type="checkbox" checked={prodActive} onChange={e => setProdActive(e.target.checked)} className="rounded" />
                                Active (available for new loan applications)
                            </label>
                            <div className="flex items-center gap-2">
                                <button type="button" onClick={() => setProdFormOpen(false)} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={savingProd} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black">
                                    {savingProd ? 'Saving...' : 'Save Loan Product'}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {products.map(p => (
                        <div key={p.id} className={`p-4 rounded-2xl border transition-all ${p.isActive ? 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700' : 'bg-slate-100/50 dark:bg-slate-900/20 border-dashed border-slate-300 opacity-70'}`}>
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{p.name}</h4>
                                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                                        {p.isActive ? 'Active' : 'Paused'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button type="button" onClick={() => openEditProduct(p)} className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600" title="Edit product">
                                        <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button type="button" onClick={() => handleDeleteProduct(p)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600" title="Delete product">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                                <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Multiplier</p>
                                    <p className="font-black text-slate-900 dark:text-white">{p.savingsMultiplier}× Savings</p>
                                </div>
                                <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Interest</p>
                                    <p className="font-black text-indigo-600">{p.monthlyInterestRate}% / mo ({p.interestType})</p>
                                </div>
                                <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Max Tenure</p>
                                    <p className="font-black text-slate-900 dark:text-white">{p.maxMonths} Months</p>
                                </div>
                                <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                                    <p className="text-[10px] text-slate-400 font-bold uppercase">Processing Fee</p>
                                    <p className="font-black text-slate-900 dark:text-white">{p.processingFeePercent}%</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleToggleProduct(p)}
                                className="w-full mt-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                            >
                                {p.isActive ? 'Pause Product' : 'Activate Product'}
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // ── MODE 2: SACCO FINANCIAL ANALYTICS & REPORTS ──
    const filteredPortfolio = loans.filter(l => {
        if (loanStatusFilter !== 'ALL' && l.status !== loanStatusFilter) return false;
        if (search.trim()) {
            const q = search.trim().toLowerCase();
            if (!`${l.memberName} ${l.memberNumber} ${l.productName} ${l.disbursementRef || ''}`.toLowerCase().includes(q)) return false;
        }
        return true;
    });

    return (
        <div className="space-y-6 animate-fade-in-up">
            {/* Header */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                        <TrendingUp className="w-3 h-3" /> SACCO Financial Intelligence
                    </span>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {institution.name} — SACCO Financial Analytics
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Loan defaulters &amp; PAR aging, member savings/loan statements, portfolio register, and dividend projections.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadData}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-xs font-black text-slate-700 dark:text-slate-200"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Refresh Data
                </button>
            </div>

            {toast && (
                <div className={`p-3 rounded-xl text-xs font-bold ${toast.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                    {toast.msg}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-500">
                        <span>Total Deposits &amp; Shares</span>
                        <Wallet className="w-4 h-4 text-emerald-600" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{fmtKES(kpis.totalDeposits)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Savings: {fmtKES(kpis.totalSavings)} • Shares: {fmtKES(kpis.totalShares)}</p>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-500">
                        <span>Outstanding Loan Book</span>
                        <TrendingUp className="w-4 h-4 text-indigo-600" />
                    </div>
                    <p className="text-2xl font-black text-indigo-600 mt-2">{fmtKES(kpis.outstandingPortfolio)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{kpis.activeLoansCount} active loans • Disbursed: {fmtKES(kpis.totalDisbursed)}</p>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase text-slate-500">
                        <span>Interest &amp; Fee Revenue</span>
                        <Users className="w-4 h-4 text-amber-600" />
                    </div>
                    <p className="text-2xl font-black text-amber-600 mt-2">{fmtKES(kpis.totalInterestAndFees)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{members.length} registered SACCO members</p>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase text-rose-600">
                        <span>Loan Defaulters / PAR</span>
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                    </div>
                    <p className="text-2xl font-black text-rose-600 mt-2">{fmtKES(kpis.totalArrears)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{kpis.defaultersCount} overdue loan(s) • PAR: {kpis.parPercent.toFixed(1)}%</p>
                </div>
            </div>

            {/* Report Sub-tabs */}
            <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 w-fit">
                {([
                    ['defaulters', `Loan Defaulters (${actualDefaulters.length})`],
                    ['statements', 'Member Statements'],
                    ['portfolio', `Loan Portfolio (${loans.length})`],
                    ['savings', `Savings & Dividends (${members.length})`],
                    ['board_pack', 'Board & AGM Pack (SASRA)'],
                ] as const).map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setReportTab(key)}
                        className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                            reportTab === key ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* REPORT 1: LOAN DEFAULTERS & ARREARS */}
            {reportTab === 'defaulters' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-white">Loan Defaulters &amp; Arrears Aging Report</h3>
                            <p className="text-[11px] text-slate-500">Compares expected monthly installments since disbursement against actual repayments.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => downloadCsv(
                                `sacco-defaulters-${new Date().toISOString().slice(0, 10)}.csv`,
                                ['Member No', 'Member Name', 'Phone', 'Loan Product', 'Disbursed Date', 'Due Date', 'Days Overdue', 'Expected Paid', 'Actual Paid', 'Arrears', 'Balance Remaining', 'Risk Tier', 'Guarantors'],
                                defaultersList.map(d => [
                                    d.loan.memberNumber, d.loan.memberName, d.phone, d.loan.productName,
                                    fmtDate(d.loan.disbursedAt || d.loan.createdAt), fmtDate(d.dueDate), d.daysOverdue,
                                    d.expectedPaid.toFixed(2),
                                    d.loan.amountPaid.toFixed(2), d.arrearsAmount.toFixed(2),
                                    d.loan.balanceRemaining.toFixed(2), d.riskTier,
                                    (d.loan.guarantors || []).map(g => g.memberName).join('; ')
                                ])
                            )}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                        >
                            <Download className="w-3.5 h-3.5" /> Export Defaulters CSV
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/50 text-left text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                                    <th className="py-3 px-4">Member</th>
                                    <th className="py-3 px-3">Loan Product</th>
                                    <th className="py-3 px-3">Due Date</th>
                                    <th className="py-3 px-3 text-center">Days Overdue</th>
                                    <th className="py-3 px-3 text-right">Expected Paid</th>
                                    <th className="py-3 px-3 text-right">Actual Paid</th>
                                    <th className="py-3 px-3 text-right">Arrears</th>
                                    <th className="py-3 px-3 text-right">Balance</th>
                                    <th className="py-3 px-3">Risk Tier</th>
                                    <th className="py-3 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                {defaultersList.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} className="py-12 text-center text-slate-500">
                                            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                                            No overdue loans or defaulters found.
                                        </td>
                                    </tr>
                                ) : (
                                    defaultersList.map(d => (
                                        <tr key={d.loan.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-slate-900 dark:text-white">{d.loan.memberName}</p>
                                                <p className="text-[11px] text-slate-500">{d.loan.memberNumber} • {d.phone}</p>
                                            </td>
                                            <td className="py-3 px-3">
                                                <p className="font-semibold text-slate-800 dark:text-slate-200">{d.loan.productName}</p>
                                                <p className="text-[10px] text-slate-400">Disbursed {fmtDate(d.loan.disbursedAt || d.loan.createdAt)}</p>
                                            </td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <p className="font-bold text-slate-800 dark:text-slate-200">{fmtDate(d.dueDate)}</p>
                                                <p className="text-[10px] text-slate-400">Matures {fmtDate(d.maturityDate)}</p>
                                            </td>
                                            <td className="py-3 px-3 text-center whitespace-nowrap">
                                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                                                    d.daysOverdue <= 0
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : d.daysOverdue >= 90
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : d.daysOverdue >= 30
                                                                ? 'bg-amber-100 text-amber-800'
                                                                : 'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                    {d.daysOverdue > 0 ? `${d.daysOverdue}d` : 'On Time'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono">{fmtKES(d.expectedPaid)}</td>
                                            <td className="py-3 px-3 text-right font-mono text-emerald-600">{fmtKES(d.loan.amountPaid)}</td>
                                            <td className="py-3 px-3 text-right font-mono font-black text-rose-600">{fmtKES(d.arrearsAmount)}</td>
                                            <td className="py-3 px-3 text-right font-mono font-bold">{fmtKES(d.loan.balanceRemaining)}</td>
                                            <td className="py-3 px-3">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                    d.arrearsAmount <= 0 ? 'bg-emerald-100 text-emerald-700' :
                                                    d.daysOverdue >= 90 ? 'bg-rose-100 text-rose-700' :
                                                    d.daysOverdue >= 30 ? 'bg-amber-100 text-amber-700' :
                                                    'bg-yellow-100 text-yellow-700'
                                                }`}>
                                                    {d.riskTier}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                                {onSendSms && d.phone && d.phone !== '—' && d.arrearsAmount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            await onSendSms(d.phone, `Dear ${d.loan.memberName}, your ${institution.name} ${d.loan.productName} has arrears of ${fmtKES(d.arrearsAmount)}. Please remit payment to avoid penalties.`);
                                                            notify('success', `Reminder SMS sent to ${d.loan.memberName}.`);
                                                        }}
                                                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-black"
                                                    >
                                                        Send SMS
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => { setSelectedMemberId(d.loan.memberId); setReportTab('statements'); }}
                                                    className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black"
                                                >
                                                    Statement
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* REPORT 2: MEMBER STATEMENTS */}
            {reportTab === 'statements' && (() => {
                const memberQuery = stmtMemberSearch.trim().toLowerCase();
                const filteredStatementMembers = memberQuery
                    ? members.filter(m =>
                        `${m.name} ${m.memberNumber} ${m.phoneNumber || ''} ${m.nationalId || ''} ${m.email || ''}`
                            .toLowerCase()
                            .includes(memberQuery)
                    )
                    : members;
                const txQuery = stmtTxSearch.trim().toLowerCase();
                const visibleStmtRows = memberStatement
                    ? (txQuery
                        ? memberStatement.rows.filter(r =>
                            `${r.reference || ''} ${r.type} ${r.notes || ''}`.toLowerCase().includes(txQuery)
                        )
                        : memberStatement.rows)
                    : [];

                return (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={stmtMemberSearch}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setStmtMemberSearch(val);
                                        const q = val.trim().toLowerCase();
                                        if (q) {
                                            const firstMatch = members.find(m =>
                                                `${m.name} ${m.memberNumber} ${m.phoneNumber || ''} ${m.nationalId || ''} ${m.email || ''}`
                                                    .toLowerCase()
                                                    .includes(q)
                                            );
                                            if (firstMatch) setSelectedMemberId(firstMatch.id);
                                        }
                                    }}
                                    placeholder="Search member name, #, phone, ID..."
                                    className="pl-8 pr-7 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold w-56 sm:w-64"
                                />
                                {stmtMemberSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setStmtMemberSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        aria-label="Clear member search"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                            <select
                                value={selectedMemberId}
                                onChange={e => setSelectedMemberId(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold min-w-[220px]"
                            >
                                {filteredStatementMembers.length === 0 && <option value="">No matching SACCO members</option>}
                                {filteredStatementMembers.map(m => (
                                    <option key={m.id} value={m.id}>{m.memberNumber} — {m.name}{m.phoneNumber ? ` (${m.phoneNumber})` : ''}</option>
                                ))}
                            </select>
                            <input type="date" value={stmtFrom} onChange={e => setStmtFrom(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                            <span className="text-xs text-slate-400">to</span>
                            <input type="date" value={stmtTo} onChange={e => setStmtTo(e.target.value)} className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={!selectedMember || !memberStatement}
                                onClick={() => {
                                    if (!selectedMember || !memberStatement) return;
                                    downloadCsv(
                                        `sacco-statement-${selectedMember.memberNumber}.csv`,
                                        ['Date', 'Ref', 'Type', 'Notes', 'Debit', 'Credit', 'Running Balance'],
                                        memberStatement.rows.map(r => [fmtDate(r.createdAt), r.reference || r.id, r.type, r.notes || '', r.debit.toFixed(2), r.credit.toFixed(2), r.runningBalance.toFixed(2)])
                                    );
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                            >
                                <Download className="w-3.5 h-3.5" /> CSV
                            </button>
                            <button
                                type="button"
                                disabled={!selectedMember || !memberStatement}
                                onClick={printMemberStatementPdf}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                            >
                                <Printer className="w-3.5 h-3.5" /> Print / PDF Statement
                            </button>
                        </div>
                    </div>

                    {selectedMember && memberStatement ? (
                        <>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Share Capital</p>
                                    <p className="text-base font-black text-slate-900 dark:text-white mt-1">{fmtKES(selectedMember.shareCapital)}</p>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Current Savings</p>
                                    <p className="text-base font-black text-emerald-600 mt-1">{fmtKES(selectedMember.savingsBalance)}</p>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Active Loan Balance</p>
                                    <p className="text-base font-black text-rose-600 mt-1">{fmtKES(memberStatement.memberLoans.filter(l => l.status === 'active').reduce((s, l) => s + l.balanceRemaining, 0))}</p>
                                </div>
                                <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800">
                                    <p className="text-[10px] font-black uppercase text-indigo-600">Closing Statement Bal.</p>
                                    <p className="text-base font-black text-indigo-700 dark:text-indigo-300 mt-1">{fmtKES(memberStatement.closing)}</p>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <div className="relative flex-1 max-w-xs">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={stmtTxSearch}
                                        onChange={e => setStmtTxSearch(e.target.value)}
                                        placeholder="Filter statement by ref, type, notes..."
                                        className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                                    />
                                </div>
                                <span className="text-[11px] font-bold text-slate-400">
                                    {visibleStmtRows.length} transaction{visibleStmtRows.length === 1 ? '' : 's'}
                                </span>
                            </div>
                            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-900 text-left text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                                            <th className="py-2.5 px-3">Date</th>
                                            <th className="py-2.5 px-3">Ref</th>
                                            <th className="py-2.5 px-3">Type</th>
                                            <th className="py-2.5 px-3">Notes</th>
                                            <th className="py-2.5 px-3 text-right">Debit</th>
                                            <th className="py-2.5 px-3 text-right">Credit</th>
                                            <th className="py-2.5 px-3 text-right">Running Bal.</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                        {visibleStmtRows.length === 0 ? (
                                            <tr><td colSpan={7} className="py-8 text-center text-slate-500">No transactions match the selected filters.</td></tr>
                                        ) : (
                                            visibleStmtRows.map(r => (
                                                <tr key={r.id}>
                                                    <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                                                    <td className="py-2.5 px-3 font-mono text-indigo-600">{r.reference || r.id.slice(0, 10)}</td>
                                                    <td className="py-2.5 px-3 font-bold uppercase text-[10px]">{r.type.replace(/_/g, ' ')}</td>
                                                    <td className="py-2.5 px-3 text-slate-500">{r.notes || '—'}</td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-rose-600">{r.debit > 0 ? fmtKES(r.debit) : '—'}</td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-emerald-600">{r.credit > 0 ? fmtKES(r.credit) : '—'}</td>
                                                    <td className="py-2.5 px-3 text-right font-mono font-bold">{fmtKES(r.runningBalance)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    ) : (
                        <div className="py-12 text-center text-slate-500 text-xs">Select a SACCO member above to view and export their statement.</div>
                    )}
                </div>
                );
            })()}

            {/* REPORT 3: LOAN PORTFOLIO */}
            {reportTab === 'portfolio' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search member or product..." className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
                            </div>
                            <select value={loanStatusFilter} onChange={e => setLoanStatusFilter(e.target.value as any)} className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold">
                                <option value="ALL">All Statuses</option>
                                <option value="active">Active</option>
                                <option value="pending_approval">Pending Approval</option>
                                <option value="cleared">Cleared</option>
                                <option value="rejected">Rejected</option>
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={() => downloadCsv(
                                `sacco-loan-portfolio-${new Date().toISOString().slice(0, 10)}.csv`,
                                ['Member No', 'Member', 'Product', 'Principal', 'Rate %', 'Tenure (Mo)', 'Total Repayable', 'Paid', 'Balance', 'Status'],
                                filteredPortfolio.map(l => [l.memberNumber, l.memberName, l.productName, l.principal.toFixed(2), l.interestRate, l.months, l.totalRepayable.toFixed(2), l.amountPaid.toFixed(2), l.balanceRemaining.toFixed(2), l.status])
                            )}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                        >
                            <Download className="w-3.5 h-3.5" /> Export Loan Book CSV
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/50 text-left text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                                    <th className="py-3 px-4">Member</th>
                                    <th className="py-3 px-3">Product</th>
                                    <th className="py-3 px-3 text-right">Principal</th>
                                    <th className="py-3 px-3 text-right">Repayable</th>
                                    <th className="py-3 px-3 text-right">Paid</th>
                                    <th className="py-3 px-3 text-right">Balance</th>
                                    <th className="py-3 px-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                {filteredPortfolio.length === 0 ? (
                                    <tr><td colSpan={7} className="py-10 text-center text-slate-500">No loans match the selected filters.</td></tr>
                                ) : (
                                    filteredPortfolio.map(l => (
                                        <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                            <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{l.memberName} <span className="text-[11px] font-normal text-slate-400">({l.memberNumber})</span></td>
                                            <td className="py-3 px-3">{l.productName} <span className="text-[10px] text-slate-400">({l.interestRate}% • {l.months}m)</span></td>
                                            <td className="py-3 px-3 text-right font-mono">{fmtKES(l.principal)}</td>
                                            <td className="py-3 px-3 text-right font-mono">{fmtKES(l.totalRepayable)}</td>
                                            <td className="py-3 px-3 text-right font-mono text-emerald-600">{fmtKES(l.amountPaid)}</td>
                                            <td className="py-3 px-3 text-right font-mono font-bold text-rose-600">{fmtKES(l.balanceRemaining)}</td>
                                            <td className="py-3 px-3">
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">{l.status.replace('_', ' ')}</span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* REPORT 4: SAVINGS, SHARES & DIVIDEND PROJECTION */}
            {reportTab === 'savings' && (
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-slate-700 dark:text-slate-200">Projected Dividend Rate (%):</span>
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="100"
                                value={dividendRatePct}
                                onChange={e => setDividendRatePct(Number(e.target.value) || 0)}
                                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-black text-center"
                            />
                            <span className="text-xs font-bold text-emerald-600">
                                Total Payout: {fmtKES((kpis.totalDeposits * dividendRatePct) / 100)}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => downloadCsv(
                                `sacco-savings-dividends-${new Date().toISOString().slice(0, 10)}.csv`,
                                ['Member No', 'Name', 'Phone', 'Share Capital', 'Savings Balance', 'Total Deposits', `Projected Dividend (${dividendRatePct}%)`],
                                members.map(m => {
                                    const tot = Number(m.shareCapital || 0) + Number(m.savingsBalance || 0);
                                    return [m.memberNumber, m.name, m.phoneNumber, m.shareCapital.toFixed(2), m.savingsBalance.toFixed(2), tot.toFixed(2), ((tot * dividendRatePct) / 100).toFixed(2)];
                                })
                            )}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black"
                        >
                            <Download className="w-3.5 h-3.5" /> Export Register CSV
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/50 text-left text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
                                    <th className="py-3 px-4">Member</th>
                                    <th className="py-3 px-3 text-right">Share Capital</th>
                                    <th className="py-3 px-3 text-right">Savings Balance</th>
                                    <th className="py-3 px-3 text-right">Total Equity</th>
                                    <th className="py-3 px-3 text-right">Projected Dividend ({dividendRatePct}%)</th>
                                    <th className="py-3 px-4 text-right">Statement</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                {members.length === 0 ? (
                                    <tr><td colSpan={6} className="py-10 text-center text-slate-500">No SACCO members enrolled yet.</td></tr>
                                ) : (
                                    members.map(m => {
                                        const tot = Number(m.shareCapital || 0) + Number(m.savingsBalance || 0);
                                        return (
                                            <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{m.name} <span className="text-[11px] font-normal text-slate-400">({m.memberNumber})</span></td>
                                                <td className="py-3 px-3 text-right font-mono">{fmtKES(m.shareCapital)}</td>
                                                <td className="py-3 px-3 text-right font-mono text-emerald-600">{fmtKES(m.savingsBalance)}</td>
                                                <td className="py-3 px-3 text-right font-mono font-bold">{fmtKES(tot)}</td>
                                                <td className="py-3 px-3 text-right font-mono font-black text-indigo-600">{fmtKES((tot * dividendRatePct) / 100)}</td>
                                                <td className="py-3 px-4 text-right">
                                                    <button type="button" onClick={() => { setSelectedMemberId(m.id); setReportTab('statements'); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black">
                                                        <FileText className="w-3 h-3" /> Statement
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* REPORT 5: BOARD & AGM FINANCIAL PACK (SASRA RATIOS & TOP 10) */}
            {reportTab === 'board_pack' && (() => {
                const ldrPct = kpis.totalDeposits > 0 ? (kpis.outstandingPortfolio / kpis.totalDeposits) * 100 : 0;
                const liquidityCushion = kpis.totalDeposits - kpis.outstandingPortfolio;
                const coreCapitalRatio = kpis.totalDeposits > 0 ? (kpis.totalShares / kpis.totalDeposits) * 100 : 0;
                const topSavers = [...members].sort((a, b) => (b.savingsBalance + b.shareCapital) - (a.savingsBalance + a.shareCapital)).slice(0, 10);
                const topBorrowers = [...loans].filter(l => l.status === 'active').sort((a, b) => b.balanceRemaining - a.balanceRemaining).slice(0, 10);

                const printBoardPack = () => {
                    const w = window.open('', '_blank', 'width=1024,height=780');
                    if (!w) return;
                    w.document.write(`<!doctype html><html><head><title>${institution.name} — Board & AGM Financial Pack</title>
                    <style>
                        body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:28px;font-size:12px}
                        .hdr{border-bottom:2px solid #4f46e5;padding-bottom:12px;margin-bottom:18px;display:flex;justify-content:space-between}
                        .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}
                        .card{border:1px solid #e2e8f0;border-radius:10px;padding:12px;background:#f8fafc}
                        .lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}
                        .val{font-size:16px;font-weight:900;margin-top:4px}
                        table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px;margin-bottom:18px}
                        th{background:#1e293b;color:#fff;text-align:left;padding:7px 8px;font-size:10px;text-transform:uppercase}
                        td{border-bottom:1px solid #e2e8f0;padding:6px 8px}
                    </style></head><body>
                        <div class="hdr">
                            <div><div style="font-size:20px;font-weight:900">${institution.name} — BOARD &amp; AGM FINANCIAL PACK</div><div style="color:#64748b;font-size:11px">SASRA Prudential Ratios &amp; Portfolio Summary</div></div>
                            <div style="text-align:right;font-size:11px;color:#475569">As of: ${new Date().toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: '2-digit' })}</div>
                        </div>
                        <div class="grid">
                            <div class="card"><div class="lbl">Core Capital (Share Capital)</div><div class="val">${fmtKES(kpis.totalShares)}</div><div style="font-size:10px;color:#64748b">${coreCapitalRatio.toFixed(1)}% of Deposits</div></div>
                            <div class="card"><div class="lbl">Loan-to-Deposit Ratio (LDR)</div><div class="val" style="color:${ldrPct <= 80 ? '#059669' : '#dc2626'}">${ldrPct.toFixed(1)}%</div><div style="font-size:10px;color:#64748b">SASRA Healthy: ≤ 80%</div></div>
                            <div class="card"><div class="lbl">Liquidity Cushion</div><div class="val" style="color:${liquidityCushion >= 0 ? '#059669' : '#dc2626'}">${fmtKES(liquidityCushion)}</div><div style="font-size:10px;color:#64748b">Deposits − Active Loans</div></div>
                            <div class="card"><div class="lbl">Portfolio at Risk (PAR)</div><div class="val" style="color:${kpis.parPercent <= 5 ? '#059669' : '#dc2626'}">${kpis.parPercent.toFixed(1)}%</div><div style="font-size:10px;color:#64748b">SASRA Target: ≤ 5%</div></div>
                        </div>
                        <h3>Top 10 Savers</h3>
                        <table><thead><tr><th>Member</th><th>Member #</th><th style="text-align:right">Share Capital</th><th style="text-align:right">Savings</th><th style="text-align:right">Total Equity</th></tr></thead>
                        <tbody>${topSavers.map(m => `<tr><td>${m.name}</td><td>${m.memberNumber}</td><td style="text-align:right">${fmtKES(m.shareCapital)}</td><td style="text-align:right">${fmtKES(m.savingsBalance)}</td><td style="text-align:right;font-weight:700">${fmtKES(m.shareCapital + m.savingsBalance)}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center">No members yet.</td></tr>'}</tbody></table>
                        <h3>Top 10 Active Borrowers</h3>
                        <table><thead><tr><th>Member</th><th>Product</th><th style="text-align:right">Principal</th><th style="text-align:right">Paid</th><th style="text-align:right">Balance</th></tr></thead>
                        <tbody>${topBorrowers.map(l => `<tr><td>${l.memberName} (${l.memberNumber})</td><td>${l.productName}</td><td style="text-align:right">${fmtKES(l.principal)}</td><td style="text-align:right">${fmtKES(l.amountPaid)}</td><td style="text-align:right;font-weight:700;color:#dc2626">${fmtKES(l.balanceRemaining)}</td></tr>`).join('') || '<tr><td colspan="5" style="text-align:center">No active loans.</td></tr>'}</tbody></table>
                        <script>window.onload=function(){window.print();}</script>
                    </body></html>`);
                    w.document.close();
                };

                return (
                    <div className="space-y-5">
                        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white">SASRA Prudential Ratios &amp; Board Executive Pack</h3>
                                <p className="text-[11px] text-slate-500">Ready-to-print board &amp; AGM financial health indicators.</p>
                            </div>
                            <button
                                type="button"
                                onClick={printBoardPack}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                            >
                                <Printer className="w-3.5 h-3.5" /> Print Board / AGM PDF Pack
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-[10px] font-black uppercase text-slate-400">Core Capital (Shares)</p>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{fmtKES(kpis.totalShares)}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{coreCapitalRatio.toFixed(1)}% of Total Deposits</p>
                            </div>
                            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-[10px] font-black uppercase text-slate-400">Loan-to-Deposit Ratio</p>
                                <p className={`text-xl font-black mt-1 ${ldrPct <= 80 ? 'text-emerald-600' : 'text-rose-600'}`}>{ldrPct.toFixed(1)}%</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">Benchmark: ≤ 80% healthy</p>
                            </div>
                            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-[10px] font-black uppercase text-slate-400">Net Liquidity Cushion</p>
                                <p className={`text-xl font-black mt-1 ${liquidityCushion >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{fmtKES(liquidityCushion)}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">Deposits − Active Loan Book</p>
                            </div>
                            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
                                <p className="text-[10px] font-black uppercase text-slate-400">Portfolio at Risk (PAR)</p>
                                <p className={`text-xl font-black mt-1 ${kpis.parPercent <= 5 ? 'text-emerald-600' : 'text-rose-600'}`}>{kpis.parPercent.toFixed(1)}%</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">SASRA Target: ≤ 5%</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
                                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">Top 10 Savers</h4>
                                <div className="space-y-2 text-xs">
                                    {topSavers.length === 0 ? <p className="text-slate-400 text-center py-6">No members yet.</p> : topSavers.map((m, idx) => (
                                        <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                                            <div>
                                                <span className="font-black text-indigo-600 mr-2">#{idx + 1}</span>
                                                <span className="font-bold text-slate-900 dark:text-white">{m.name}</span>
                                                <span className="text-[10px] text-slate-400 ml-1.5">({m.memberNumber})</span>
                                            </div>
                                            <span className="font-mono font-black text-emerald-600">{fmtKES(m.savingsBalance + m.shareCapital)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">
                                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">Top 10 Active Borrowers</h4>
                                <div className="space-y-2 text-xs">
                                    {topBorrowers.length === 0 ? <p className="text-slate-400 text-center py-6">No active loans.</p> : topBorrowers.map((l, idx) => (
                                        <div key={l.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                                            <div>
                                                <span className="font-black text-rose-600 mr-2">#{idx + 1}</span>
                                                <span className="font-bold text-slate-900 dark:text-white">{l.memberName}</span>
                                                <span className="text-[10px] text-slate-400 ml-1.5">({l.productName})</span>
                                            </div>
                                            <span className="font-mono font-black text-rose-600">{fmtKES(l.balanceRemaining)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default SaccoAnalyticsAndProductsPanel;
