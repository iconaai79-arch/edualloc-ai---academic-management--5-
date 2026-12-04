import React, { useEffect, useMemo, useState } from 'react';
import {
    buildInvoiceItemsFromPreset,
    buildSchoolFinanceDemoBundle,
    buildStudentDemoStatement,
    DEMO_SEMESTERS,
    type DemoFeePreset,
    type DemoFinanceExpense,
    type DemoFinanceInvoice,
    type DemoFinanceReceipt,
    type DemoFinanceStudent,
} from '../../utils/schoolFinanceDemoGenerator';
import {
    computeFeeBuilderTermTotal,
    computeFeeBuilderYearlyTotal,
    parseFeeBuilderAmount,
} from '../../utils/feeStructureBuilderUtils';
import { computeVoteHeadSplit } from '../../utils/voteheadAllocationUtils';
import { buildCashBookEntries, computeCashFlowSummary } from '../../utils/financeLedgerUtils';
import { findClosedFyForDate, isAuthorizedFyOverrideUser } from '../../utils/financialYearLock';
import { KenyanOfficialStamp } from '../common/KenyanOfficialStamp';
import { EduAiAvatar } from '../common/EduAiAvatar';
import {
    CheckCircle2,
    Lock,
    Printer,
    ShieldAlert,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Unlock,
} from 'lucide-react';

interface PublicSchoolFinanceSimulatorProps {
    onRegister?: (modId: string) => void;
    onBookDemo?: () => void;
}

const FINANCE_SIM_STEPS = [
    {
        id: 'structure',
        phase: 'Step 1 of 7 • Setup',
        icon: '📋',
        label: 'Fee Structure',
        title: 'Configure Term 1–3 Votehead Fee Schedules',
        insight:
            'Edit Tuition, Boarding, Transport, Meals, Exams, or Activity fees by term. EduAI prevents string-concatenation rounding errors and rolls out yearly totals cleanly.',
    },
    {
        id: 'invoicing',
        phase: 'Step 2 of 7 • Billing',
        icon: '🧾',
        label: 'Bulk Invoicing',
        title: 'Generate Cohort Invoices, B/F Arrears & CDF Bursaries',
        insight:
            'Bill an entire class cohort in one click, carry forward closing balances from 2025, and credit Constituency Bursaries or GOK Capitation automatically.',
    },
    {
        id: 'mpesa',
        phase: 'Step 3 of 7 • Collections',
        icon: '💳',
        label: 'M-Pesa & Split',
        title: 'Simulate M-Pesa STK / Bank Pay & Priority Votehead Split',
        insight:
            'Try partial, exact, or overpaid amounts! EduAI apportions every shilling across unpaid voteheads in priority order and credits any excess to Prepaid Fees.',
    },
    {
        id: 'receipt',
        phase: 'Step 4 of 7 • Documents',
        icon: '⭕',
        label: 'Stamped Receipt',
        title: 'Instant Official Digital Stamp & Parent SMS Confirmation',
        insight:
            'Every cleared payment generates a printable Kenyan digital-stamped official receipt and dispatches an instant SMS balance update to the parent.',
    },
    {
        id: 'statements',
        phase: 'Step 5 of 7 • Ledgers',
        icon: '📊',
        label: 'Fee Statements',
        title: 'Live Running Student Statements & Arrears Filter',
        insight:
            'Inspect any student’s chronological Debit/Credit ledger with running balance, % Paid tracker, and Cleared vs Arrears vs Prepaid filters.',
    },
    {
        id: 'cashbook',
        phase: 'Step 6 of 7 • Treasury',
        icon: '📒',
        label: 'Cash Book & Flow',
        title: 'Unified Cash Book, Expense Vouchers & IPSAS Cash Flow',
        insight:
            'Record operating or capital expenses and watch receipts vs outflows update Operating, Investing, Financing, and Net Cash position instantaneously.',
    },
    {
        id: 'governance',
        phase: 'Step 7 of 7 • Audit',
        icon: '🔒',
        label: 'FY Lock & Audit',
        title: 'Closed Financial Year Guard & Bursar Governance',
        insight:
            'Protect audited periods like FY 2025 from accidental backdated edits while allowing Principal/Super-Admin audited overrides with full trail logging.',
    },
] as const;

type FinanceSimTabId = typeof FINANCE_SIM_STEPS[number]['id'];

const formatKes = (amount: number): string =>
    `KES ${Math.round(amount).toLocaleString('en-KE')}`;

export const PublicSchoolFinanceSimulator: React.FC<PublicSchoolFinanceSimulatorProps> = ({
    onRegister,
    onBookDemo,
}) => {
    const initialBundle = useMemo(
        () => buildSchoolFinanceDemoBundle("ST. MARY'S MODEL ACADEMY"),
        []
    );

    const [activeTab, setActiveTab] = useState<FinanceSimTabId>(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const fsim = params.get('fsim') as FinanceSimTabId | null;
            if (fsim && FINANCE_SIM_STEPS.some(s => s.id === fsim)) return fsim;
        } catch (_) {}
        return 'mpesa';
    });

    const [tourRunning, setTourRunning] = useState<boolean>(false);
    const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
    const [shareCopied, setShareCopied] = useState<boolean>(false);

    // Interactive Sandbox State
    const [selectedPresetId, setSelectedPresetId] = useState<DemoFeePreset['id']>('boarder');
    const [presetAmountsById, setPresetAmountsById] = useState<
        Record<DemoFeePreset['id'], Record<string, Record<string, number>>>
    >(() => ({
        boarder: JSON.parse(JSON.stringify(initialBundle.presets[0].amounts)),
        day: JSON.parse(JSON.stringify(initialBundle.presets[1].amounts)),
        day_transport: JSON.parse(JSON.stringify(initialBundle.presets[2].amounts)),
    }));

    const [students, setStudents] = useState<DemoFinanceStudent[]>(initialBundle.students);
    const [invoices, setInvoices] = useState<DemoFinanceInvoice[]>(initialBundle.invoices);
    const [receipts, setReceipts] = useState<DemoFinanceReceipt[]>(initialBundle.receipts);
    const [expenses, setExpenses] = useState<DemoFinanceExpense[]>(initialBundle.expenses);
    const [invoicingNotice, setInvoicingNotice] = useState<string | null>(null);

    // Step 3: M-Pesa & Auto-Split state
    const [payStudentId, setPayStudentId] = useState<string>(initialBundle.students[0].id);
    const [payAmountInput, setPayAmountInput] = useState<string>('12000');
    const [payMethod, setPayMethod] = useState<'M-Pesa' | 'KCB Bank' | 'Co-op Bank'>('M-Pesa');
    const [enableVoteheadSplit, setEnableVoteheadSplit] = useState<boolean>(true);
    const [lastReceiptId, setLastReceiptId] = useState<string>(initialBundle.receipts[0].id);
    const [paymentBanner, setPaymentBanner] = useState<string | null>(null);

    // Step 5: Statements filter state
    const [statementFilter, setStatementFilter] = useState<'all' | 'arrears' | 'cleared' | 'prepaid'>('all');
    const [statementStudentId, setStatementStudentId] = useState<string>(initialBundle.students[0].id);

    // Step 7: Financial Year Lock state
    const [testTxDate, setTestTxDate] = useState<string>('2025-11-18');
    const [testRole, setTestRole] = useState<'accountant' | 'principal'>('accountant');
    const [fy2025Locked, setFy2025Locked] = useState<boolean>(true);
    const [overrideApproved, setOverrideApproved] = useState<boolean>(false);

    const activeStepIdx = FINANCE_SIM_STEPS.findIndex(s => s.id === activeTab);
    const activeStep = FINANCE_SIM_STEPS[activeStepIdx >= 0 ? activeStepIdx : 2];

    const buildShareUrl = (stepId?: FinanceSimTabId) => {
        try {
            const url = new URL(window.location.href);
            url.searchParams.set('fsim', stepId || activeTab);
            url.hash = 'playground';
            return url.toString();
        } catch {
            return `${window.location.origin}/?fsim=${stepId || activeTab}#playground`;
        }
    };

    const handleCopyShareLink = async (stepId?: FinanceSimTabId) => {
        const link = buildShareUrl(stepId);
        try {
            if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(link);
            } else {
                const ta = document.createElement('textarea');
                ta.value = link;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            setShareCopied(true);
            window.setTimeout(() => setShareCopied(false), 2600);
        } catch (_) {}
    };

    useEffect(() => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        if (!voiceEnabled) return;
        try {
            const utter = new SpeechSynthesisUtterance(`${activeStep.title}. ${activeStep.insight}`);
            utter.rate = 1.03;
            utter.pitch = 1.05;
            window.speechSynthesis.speak(utter);
        } catch (_) {}
        return () => {
            try {
                window.speechSynthesis.cancel();
            } catch (_) {}
        };
    }, [voiceEnabled, activeStep.id]);

    useEffect(() => {
        if (!tourRunning) return;
        if (activeStepIdx >= FINANCE_SIM_STEPS.length - 1) {
            setTourRunning(false);
            return;
        }
        const timer = window.setTimeout(() => {
            setActiveTab(FINANCE_SIM_STEPS[activeStepIdx + 1].id);
        }, 4200);
        return () => window.clearTimeout(timer);
    }, [tourRunning, activeStepIdx]);

    const startGuidedSimulation = () => {
        setActiveTab('structure');
        setTourRunning(true);
    };

    const avatarMood = voiceEnabled
        ? 'speaking'
        : tourRunning
        ? 'thinking'
        : activeTab === 'receipt' || activeTab === 'cashbook'
        ? 'celebrating'
        : activeTab === 'structure'
        ? 'waving'
        : 'idle';

    // Derived student statements across entire cohort
    const cohortLedgers = useMemo(() => {
        return students.map(st => {
            const stmt = buildStudentDemoStatement(st, invoices, receipts);
            const termInvoice = invoices.find(inv => inv.studentId === st.id);
            return {
                student: st,
                termInvoiceTotal: termInvoice?.totalAmount || 0,
                ...stmt,
            };
        });
    }, [students, invoices, receipts]);

    const currentPayLedger = useMemo(
        () => cohortLedgers.find(c => c.student.id === payStudentId) || cohortLedgers[0],
        [cohortLedgers, payStudentId]
    );

    const parsedPayAmount = useMemo(() => {
        const val = parseFloat(payAmountInput);
        return Number.isFinite(val) && val > 0 ? Math.round(val) : 0;
    }, [payAmountInput]);

    const liveVoteheadSplit = useMemo(() => {
        const stInvs = invoices.filter(inv => inv.studentId === payStudentId);
        return computeVoteHeadSplit(
            stInvs,
            parsedPayAmount,
            initialBundle.voteheadPriorities,
            enableVoteheadSplit
        );
    }, [invoices, payStudentId, parsedPayAmount, initialBundle.voteheadPriorities, enableVoteheadSplit]);

    const activeReceipt = useMemo(
        () => receipts.find(r => r.id === lastReceiptId) || receipts[receipts.length - 1] || receipts[0],
        [receipts, lastReceiptId]
    );

    const activeReceiptLedger = useMemo(
        () => cohortLedgers.find(c => c.student.id === activeReceipt?.studentId) || cohortLedgers[0],
        [cohortLedgers, activeReceipt]
    );

    const filteredStatementLedgers = useMemo(() => {
        if (statementFilter === 'all') return cohortLedgers;
        if (statementFilter === 'arrears') return cohortLedgers.filter(l => l.balance > 0);
        if (statementFilter === 'cleared') return cohortLedgers.filter(l => l.balance === 0);
        return cohortLedgers.filter(l => l.balance < 0);
    }, [cohortLedgers, statementFilter]);

    const activeStatementLedger = useMemo(
        () => cohortLedgers.find(c => c.student.id === statementStudentId) || cohortLedgers[0],
        [cohortLedgers, statementStudentId]
    );

    const cashBookEntries = useMemo(
        () => buildCashBookEntries(receipts, expenses),
        [receipts, expenses]
    );

    const cashFlowSummary = useMemo(
        () => computeCashFlowSummary(receipts, expenses),
        [receipts, expenses]
    );

    // Step 1 Handlers
    const currentPresetGrid = presetAmountsById[selectedPresetId];
    const updateFeeCell = (vhId: string, semId: 't1' | 't2' | 't3', raw: string) => {
        const cleanVal = parseFeeBuilderAmount(raw);
        setPresetAmountsById(prev => ({
            ...prev,
            [selectedPresetId]: {
                ...prev[selectedPresetId],
                [vhId]: {
                    ...prev[selectedPresetId][vhId],
                    [semId]: cleanVal,
                },
            },
        }));
    };

    const applyFeeStructureToCohort = () => {
        setInvoices(prev =>
            prev.map(inv => {
                const st = students.find(s => s.id === inv.studentId);
                if (!st) return inv;
                const grid = presetAmountsById[st.presetId];
                const items = buildInvoiceItemsFromPreset(grid, 't1');
                const totalAmount = items.reduce((s, i) => s + i.amount, 0);
                return { ...inv, items, totalAmount };
            })
        );
        setInvoicingNotice('Term 1 Fee Structure re-billed across all matching students.');
        setActiveTab('invoicing');
    };

    const awardDemoBursary = (studentId: string, addAmount: number = 5000) => {
        setStudents(prev =>
            prev.map(st =>
                st.id === studentId
                    ? {
                          ...st,
                          bursaryCredit: st.bursaryCredit + addAmount,
                          bursaryLabel: st.bursaryLabel || 'County CDF / Bursary Credit',
                      }
                    : st
            )
        );
        setInvoicingNotice(`Credited KES ${addAmount.toLocaleString()} bursary allocation.`);
    };

    const handlePostSimulatedPayment = () => {
        if (!currentPayLedger || parsedPayAmount <= 0) return;
        const st = currentPayLedger.student;
        const randomCode = `${payMethod === 'M-Pesa' ? 'UCD' : payMethod === 'KCB Bank' ? 'KCB-' : 'COOP-'}${Math.floor(
            100000 + Math.random() * 899999
        )}`;
        const receiptNo = `RCP-2026-${String(850 + receipts.length).padStart(4, '0')}`;
        const newBalance = Math.max(0, currentPayLedger.balance - parsedPayAmount);
        const newReceipt: DemoFinanceReceipt = {
            id: `rc_sim_${Date.now()}`,
            receiptNumber: receiptNo,
            studentId: st.id,
            studentName: st.name,
            admissionNumber: st.admissionNumber,
            className: st.className,
            amountPaid: parsedPayAmount,
            date: new Date().toISOString().slice(0, 10),
            paymentMethod: payMethod,
            reference: randomCode,
            allocations: liveVoteheadSplit.allocations,
            smsPreview: `Confirmed. ${formatKes(parsedPayAmount)} received for ${st.name} (Adm ${st.admissionNumber}, ${st.className}) via ${payMethod} Ref ${randomCode}. Receipt ${receiptNo}. Balance: ${formatKes(newBalance)}. - ${initialBundle.institutionName}`,
        };

        setReceipts(prev => [...prev, newReceipt]);
        setInvoices(prev =>
            prev.map(inv => {
                if (inv.studentId !== st.id) return inv;
                return {
                    ...inv,
                    status: currentPayLedger.balance - parsedPayAmount <= 0 ? 'paid' : 'partial',
                };
            })
        );
        setLastReceiptId(newReceipt.id);
        setStatementStudentId(st.id);
        setPaymentBanner(
            `Posted ${formatKes(parsedPayAmount)} for ${st.name} (${receiptNo}) across ${liveVoteheadSplit.allocations.length} votehead line(s).`
        );
    };

    const handleQuickExpense = (description: string, category: string, amount: number, method: string) => {
        const nextExp: DemoFinanceExpense = {
            id: `exp_sim_${Date.now()}`,
            date: '2026-02-18',
            description,
            category,
            amount,
            referenceNumber: `PV-2026-0${30 + expenses.length}`,
            paymentMethod: method,
        };
        setExpenses(prev => [...prev, nextExp]);
    };

    const effectiveFyPeriods = useMemo(
        () =>
            initialBundle.financialYears.map(fy =>
                fy.id === 'fy_2025' ? { ...fy, status: fy2025Locked ? ('Closed' as const) : ('Active' as const) } : fy
            ),
        [initialBundle.financialYears, fy2025Locked]
    );

    const closedFyHit = useMemo(
        () => findClosedFyForDate(testTxDate, effectiveFyPeriods),
        [testTxDate, effectiveFyPeriods]
    );

    const canOverrideLock = useMemo(
        () => isAuthorizedFyOverrideUser({ role: testRole }),
        [testRole]
    );

    return (
        <div className="rounded-[2rem] bg-slate-900/90 border border-emerald-500/30 shadow-2xl overflow-hidden text-left">
            {/* Top Simulator Header & Conversion Bar */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase tracking-widest">
                            Interactive Bursar Sandbox • Live Finance Engine
                        </span>
                        <span className="text-[11px] font-bold text-slate-400">
                            6 Voteheads • 6 Students • M-Pesa Auto-Split • Digital Stamping
                        </span>
                    </div>
                    <h3 className="text-lg sm:text-2xl font-black text-white tracking-tight">
                        School Finance &amp; Bursar OS Simulator (7-Step End-to-End Flow)
                    </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => handleCopyShareLink()}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-black uppercase tracking-wider shadow cursor-pointer flex items-center gap-1.5"
                    >
                        <span>{shareCopied ? '✅ Link Copied!' : '🔗 Share Link'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={tourRunning ? () => setTourRunning(false) : startGuidedSimulation}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg cursor-pointer flex items-center gap-1.5"
                    >
                        <span>{tourRunning ? '⏸ Pause Walkthrough' : '▶ Run 7-Step Guided Simulation'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => onRegister?.('finance')}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg cursor-pointer"
                    >
                        🚀 Register Your School Free →
                    </button>
                </div>
            </div>

            {/* Step Tabs Bar */}
            <div className="px-4 py-3 bg-slate-950/70 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {FINANCE_SIM_STEPS.map((step, idx) => {
                    const isActive = activeTab === step.id;
                    return (
                        <button
                            key={step.id}
                            type="button"
                            onClick={() => {
                                setTourRunning(false);
                                setActiveTab(step.id);
                            }}
                            className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all cursor-pointer ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-md'
                                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                            }`}
                        >
                            <span>{step.icon}</span>
                            <span>
                                {idx + 1}. {step.label}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Guided Insight Narrator Strip */}
            <div className="px-5 py-3 bg-emerald-950/50 border-b border-emerald-800/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <EduAiAvatar size={52} mood={avatarMood} showOrbit={false} showStatusDot />
                    <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-emerald-300 flex items-center gap-1.5">
                            <span>{activeStep.icon}</span>
                            <span>
                                {activeStep.phase} — {activeStep.title}
                            </span>
                        </div>
                        <p className="text-xs text-slate-200 mt-0.5 max-w-2xl">{activeStep.insight}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setVoiceEnabled(v => !v)}
                        className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase cursor-pointer transition-colors ${
                            voiceEnabled
                                ? 'bg-emerald-400 text-slate-950 shadow'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                    >
                        {voiceEnabled ? '🔊 Voice On' : '🔇 Voice Guide'}
                    </button>
                    <button
                        type="button"
                        disabled={activeStepIdx <= 0}
                        onClick={() => {
                            setTourRunning(false);
                            setActiveTab(FINANCE_SIM_STEPS[activeStepIdx - 1].id);
                        }}
                        className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase disabled:opacity-35 cursor-pointer"
                    >
                        ◀ Prev
                    </button>
                    <button
                        type="button"
                        disabled={activeStepIdx >= FINANCE_SIM_STEPS.length - 1}
                        onClick={() => {
                            setTourRunning(false);
                            setActiveTab(FINANCE_SIM_STEPS[activeStepIdx + 1].id);
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black uppercase disabled:opacity-35 cursor-pointer"
                    >
                        Next Step →
                    </button>
                </div>
            </div>

            {/* Interactive Live Preview Workspace */}
            <div className="p-4 sm:p-6 bg-slate-100 text-slate-900 min-h-[430px]">
                {/* ── STEP 1: FEE STRUCTURE & VOTEHEADS ── */}
                {activeTab === 'structure' && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <div className="flex flex-wrap items-center gap-2">
                                {initialBundle.presets.map(preset => (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() => setSelectedPresetId(preset.id)}
                                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                            selectedPresetId === preset.id
                                                ? 'bg-indigo-600 text-white shadow'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={applyFeeStructureToCohort}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow cursor-pointer flex items-center gap-1.5"
                            >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Apply Term 1 Fees to Cohort →</span>
                            </button>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider">
                                    <tr>
                                        <th className="p-3">Priority Votehead</th>
                                        {DEMO_SEMESTERS.map(sem => (
                                            <th key={sem.id} className="p-3 text-right">
                                                {sem.name} (KES)
                                            </th>
                                        ))}
                                        <th className="p-3 text-right">Annual Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {initialBundle.voteheads.map((vh, idx) => {
                                        const row = currentPresetGrid[vh.id] || { t1: 0, t2: 0, t3: 0 };
                                        const rowAnnual =
                                            parseFeeBuilderAmount(row.t1) +
                                            parseFeeBuilderAmount(row.t2) +
                                            parseFeeBuilderAmount(row.t3);
                                        return (
                                            <tr key={vh.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                                                <td className="p-3 font-bold text-slate-900">
                                                    <span className="inline-block w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black text-center leading-5 mr-2">
                                                        {idx + 1}
                                                    </span>
                                                    {vh.label}
                                                </td>
                                                {DEMO_SEMESTERS.map(sem => (
                                                    <td key={sem.id} className="p-2 text-right">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            step={100}
                                                            value={row[sem.id] ?? 0}
                                                            onChange={e => updateFeeCell(vh.id, sem.id, e.target.value)}
                                                            className="w-28 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:border-indigo-500 focus:bg-white outline-none"
                                                        />
                                                    </td>
                                                ))}
                                                <td className="p-3 text-right font-mono font-black text-indigo-700">
                                                    {formatKes(rowAnnual)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot className="bg-emerald-50 border-t-2 border-emerald-200 font-black">
                                    <tr>
                                        <td className="p-3 uppercase text-emerald-900">Total Scheduled Fee</td>
                                        {DEMO_SEMESTERS.map(sem => (
                                            <td key={sem.id} className="p-3 text-right font-mono text-emerald-900">
                                                {formatKes(computeFeeBuilderTermTotal(currentPresetGrid, sem.id))}
                                            </td>
                                        ))}
                                        <td className="p-3 text-right font-mono text-base text-emerald-700">
                                            {formatKes(computeFeeBuilderYearlyTotal(currentPresetGrid, DEMO_SEMESTERS))}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── STEP 2: BULK INVOICING & BURSARIES ── */}
                {activeTab === 'invoicing' && (
                    <div className="space-y-4">
                        {invoicingNotice && (
                            <div className="px-4 py-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between">
                                <span className="flex items-center gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                    {invoicingNotice}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setInvoicingNotice(null)}
                                    className="text-emerald-700 font-black cursor-pointer"
                                >
                                    ✕
                                </button>
                            </div>
                        )}

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider">
                                    <tr>
                                        <th className="p-3">Adm No</th>
                                        <th className="p-3">Student &amp; Class</th>
                                        <th className="p-3">Program</th>
                                        <th className="p-3 text-right">B/F 2025</th>
                                        <th className="p-3 text-right">T1 Invoice</th>
                                        <th className="p-3 text-right">Bursary / GOK</th>
                                        <th className="p-3 text-right">Paid</th>
                                        <th className="p-3 text-right">Net Balance</th>
                                        <th className="p-3 text-center">Quick Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {cohortLedgers.map((row, idx) => (
                                        <tr key={row.student.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                                            <td className="p-3 font-mono font-bold text-slate-800">{row.student.admissionNumber}</td>
                                            <td className="p-3">
                                                <div className="font-black text-slate-900">{row.student.name}</div>
                                                <div className="text-[10px] text-slate-500 font-semibold">{row.student.className}</div>
                                            </td>
                                            <td className="p-3">
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                                    {row.student.boardingType}
                                                </span>
                                            </td>
                                            <td className="p-3 text-right font-mono">
                                                {row.student.openingBalance === 0
                                                    ? '—'
                                                    : row.student.openingBalance > 0
                                                    ? formatKes(row.student.openingBalance)
                                                    : `(${formatKes(Math.abs(row.student.openingBalance))})`}
                                            </td>
                                            <td className="p-3 text-right font-mono font-bold">
                                                {formatKes(row.termInvoiceTotal)}
                                            </td>
                                            <td className="p-3 text-right font-mono text-emerald-700 font-bold">
                                                {row.student.bursaryCredit > 0 ? `-${formatKes(row.student.bursaryCredit)}` : '—'}
                                            </td>
                                            <td className="p-3 text-right font-mono text-slate-700">
                                                {formatKes(row.totalPaid - row.student.bursaryCredit - (row.student.openingBalance < 0 ? Math.abs(row.student.openingBalance) : 0))}
                                            </td>
                                            <td
                                                className={`p-3 text-right font-mono font-black ${
                                                    row.balance > 0 ? 'text-rose-700' : 'text-emerald-700'
                                                }`}
                                            >
                                                {row.balance < 0 ? `Prepaid ${formatKes(Math.abs(row.balance))}` : formatKes(row.balance)}
                                            </td>
                                            <td className="p-3 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => awardDemoBursary(row.student.id, 5000)}
                                                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase cursor-pointer"
                                                    >
                                                        +5k CDF
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setPayStudentId(row.student.id);
                                                            setPayAmountInput(String(Math.max(5000, row.balance)));
                                                            setActiveTab('mpesa');
                                                        }}
                                                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase cursor-pointer"
                                                    >
                                                        Collect →
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── STEP 3: M-PESA STK & AUTO VOTEHEAD SPLIT ── */}
                {activeTab === 'mpesa' && currentPayLedger && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                <div>
                                    <h4 className="text-sm font-black uppercase text-slate-900">
                                        💳 Receive Fee Payment
                                    </h4>
                                    <p className="text-[11px] text-slate-500">
                                        Current Outstanding Balance:{' '}
                                        <strong className="text-rose-700">{formatKes(Math.max(0, currentPayLedger.balance))}</strong>
                                    </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                                    Daraja 2.0 Ready
                                </span>
                            </div>

                            {paymentBanner && (
                                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
                                    <span>✅ {paymentBanner}</span>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('receipt')}
                                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shrink-0 cursor-pointer"
                                    >
                                        View Stamped Receipt →
                                    </button>
                                </div>
                            )}

                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                                        Select Student Account
                                    </label>
                                    <select
                                        value={payStudentId}
                                        onChange={e => setPayStudentId(e.target.value)}
                                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none"
                                    >
                                        {cohortLedgers.map(c => (
                                            <option key={c.student.id} value={c.student.id}>
                                                {c.student.name} (Adm {c.student.admissionNumber} • {c.student.className}) — Bal{' '}
                                                {formatKes(c.balance)}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                                            Amount Paid (KES)
                                        </label>
                                        <input
                                            type="number"
                                            min={100}
                                            step={500}
                                            value={payAmountInput}
                                            onChange={e => setPayAmountInput(e.target.value)}
                                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-black text-slate-900 outline-none focus:border-emerald-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                                            Collection Rail
                                        </label>
                                        <select
                                            value={payMethod}
                                            onChange={e => setPayMethod(e.target.value as any)}
                                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none"
                                        >
                                            <option value="M-Pesa">M-Pesa STK Push / Paybill</option>
                                            <option value="KCB Bank">KCB Host-to-Host</option>
                                            <option value="Co-op Bank">Co-op Direct Connect</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayAmountInput('12000')}
                                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Partial (KES 12,000)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPayAmountInput(String(Math.max(1000, currentPayLedger.termInvoiceTotal)))}
                                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Full T1 Invoice ({formatKes(currentPayLedger.termInvoiceTotal)})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPayAmountInput(String(currentPayLedger.termInvoiceTotal + 5000))}
                                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Overpay +5k Credit
                                    </button>
                                </div>

                                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-1">
                                    <input
                                        type="checkbox"
                                        checked={enableVoteheadSplit}
                                        onChange={e => setEnableVoteheadSplit(e.target.checked)}
                                        className="w-4 h-4 accent-emerald-600"
                                    />
                                    <span>Auto-Apportion by Priority Votehead Order (Tuition → Boarding → Transport...)</span>
                                </label>

                                <button
                                    type="button"
                                    onClick={handlePostSimulatedPayment}
                                    disabled={parsedPayAmount <= 0}
                                    className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest shadow-lg cursor-pointer disabled:opacity-40"
                                >
                                    ⚡ Simulate Payment &amp; Post Receipt ({formatKes(parsedPayAmount)})
                                </button>
                            </div>
                        </div>

                        {/* Live ComputeVoteHeadSplit Engine Output */}
                        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                <h4 className="text-sm font-black uppercase text-slate-900">
                                    ⚙️ Live Votehead Apportionment Engine
                                </h4>
                                <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                                    computeVoteHeadSplit()
                                </span>
                            </div>

                            <div className="space-y-2.5">
                                {liveVoteheadSplit.allocations.map((alloc, idx) => {
                                    const pct = parsedPayAmount > 0 ? Math.round((alloc.amount / parsedPayAmount) * 100) : 0;
                                    const isPrepaid =
                                        alloc.voteHead.toLowerCase().includes('prepaid') ||
                                        String(alloc.description || '').toLowerCase().includes('prepaid');
                                    return (
                                        <div
                                            key={`${alloc.voteHead}-${idx}`}
                                            className={`p-3 rounded-xl border ${
                                                isPrepaid
                                                    ? 'bg-amber-50 border-amber-200'
                                                    : 'bg-slate-50 border-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                                <span className={isPrepaid ? 'text-amber-900' : 'text-slate-800'}>
                                                    {idx + 1}. {alloc.voteHead}
                                                </span>
                                                <span className="font-mono font-black text-slate-900">
                                                    {formatKes(alloc.amount)} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        isPrepaid ? 'bg-amber-500' : 'bg-emerald-600'
                                                    }`}
                                                    style={{ width: `${Math.min(100, pct)}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono">
                                Ledger Summary: {liveVoteheadSplit.summary}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── STEP 4: OFFICIAL STAMPED RECEIPT & PARENT SMS ── */}
                {activeTab === 'receipt' && activeReceipt && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Printable Official Receipt */}
                        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-300 p-6 shadow-md space-y-4">
                            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                                <div>
                                    <h4 className="text-lg font-black uppercase text-slate-900">
                                        {initialBundle.institutionName}
                                    </h4>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                                        Official Fee Payment Receipt &bull; Bursar&apos;s Office
                                    </p>
                                </div>
                                <div className="text-right">
                                    <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                                        VERIFIED &amp; PAID
                                    </span>
                                    <p className="text-xs font-mono font-black text-slate-900 mt-1">
                                        {activeReceipt.receiptNumber}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                                <div>
                                    <div className="text-[9px] font-black uppercase text-slate-400">Student</div>
                                    <div className="font-black text-slate-900">{activeReceipt.studentName}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] font-black uppercase text-slate-400">Adm No</div>
                                    <div className="font-mono font-bold text-slate-900">{activeReceipt.admissionNumber}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] font-black uppercase text-slate-400">Payment Rail</div>
                                    <div className="font-bold text-slate-800">{activeReceipt.paymentMethod}</div>
                                </div>
                                <div>
                                    <div className="text-[9px] font-black uppercase text-slate-400">Ref Code</div>
                                    <div className="font-mono font-bold text-indigo-700">{activeReceipt.reference}</div>
                                </div>
                            </div>

                            <table className="w-full text-left border-collapse text-xs border border-slate-200">
                                <thead className="bg-slate-100 text-[10px] font-black uppercase text-slate-600">
                                    <tr>
                                        <th className="p-2.5 border-b border-slate-200">Votehead Allocation</th>
                                        <th className="p-2.5 border-b border-slate-200 text-right">Amount (KES)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {(activeReceipt.allocations && activeReceipt.allocations.length > 0
                                        ? activeReceipt.allocations
                                        : [{ voteHead: 'School Fees Collection', amount: activeReceipt.amountPaid }]
                                    ).map((item, idx) => (
                                        <tr key={idx}>
                                            <td className="p-2.5 font-semibold text-slate-800">{item.voteHead}</td>
                                            <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                                                {formatKes(item.amount)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-emerald-50 font-black">
                                    <tr>
                                        <td className="p-2.5 uppercase text-emerald-900">Total Receipted</td>
                                        <td className="p-2.5 text-right font-mono text-sm text-emerald-700">
                                            {formatKes(activeReceipt.amountPaid)}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>

                            <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-200">
                                <div className="space-y-1 text-xs">
                                    <div className="text-slate-500 font-semibold">
                                        Closing Account Balance:{' '}
                                        <strong className="text-slate-900 font-mono">
                                            {activeReceiptLedger ? formatKes(activeReceiptLedger.balance) : 'KES 0'}
                                        </strong>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>Print Official Receipt</span>
                                    </button>
                                </div>

                                <KenyanOfficialStamp
                                    config={{
                                        mode: 'system_generated',
                                        shape: 'circle',
                                        institutionName: initialBundle.institutionName,
                                        addressLine: 'P.O. BOX 40100, KISUMU',
                                        department: 'FINANCE & BURSAR',
                                        inkColor: '#0047AB',
                                        daterColor: '#DC2626',
                                        dateFormat: 'DD MMM YYYY',
                                        showSignatureLine: true,
                                        signatureLabel: 'Bursar Sign: ...........',
                                        showDate: true,
                                    }}
                                    date={activeReceipt.date}
                                    size={120}
                                />
                            </div>
                        </div>

                        {/* Parent SMS Preview & Receipt Switcher */}
                        <div className="lg:col-span-5 space-y-4">
                            <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 space-y-3 shadow-md">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                                        <Smartphone className="w-3.5 h-3.5" /> Automated Parent SMS Dispatch
                                    </span>
                                    <span className="text-[10px] font-mono text-emerald-300">Delivered • 1.2s</span>
                                </div>
                                <div className="p-3.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-100 leading-relaxed font-mono">
                                    {activeReceipt.smsPreview ||
                                        `Confirmed. ${formatKes(activeReceipt.amountPaid)} received for ${activeReceipt.studentName} (Adm ${activeReceipt.admissionNumber}, ${activeReceipt.className}) via ${activeReceipt.paymentMethod} Ref ${activeReceipt.reference}. Receipt ${activeReceipt.receiptNumber}. - ${initialBundle.institutionName}`}
                                </div>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-sm">
                                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    Recent Stamped Receipts ({receipts.length})
                                </div>
                                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                                    {[...receipts].reverse().map(r => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            onClick={() => setLastReceiptId(r.id)}
                                            className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                                r.id === activeReceipt.id ? 'bg-emerald-50 font-black text-emerald-900' : 'hover:bg-slate-50'
                                            }`}
                                        >
                                            <span>
                                                {r.receiptNumber} &bull; {r.studentName}
                                            </span>
                                            <span className="font-mono font-bold text-emerald-700">{formatKes(r.amountPaid)}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── STEP 5: STUDENT STATEMENTS & ARREARS REGISTER ── */}
                {activeTab === 'statements' && activeStatementLedger && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <div className="flex flex-wrap items-center gap-2">
                                {(
                                    [
                                        { id: 'all', label: `All (${cohortLedgers.length})` },
                                        { id: 'arrears', label: `Arrears (${cohortLedgers.filter(l => l.balance > 0).length})` },
                                        { id: 'cleared', label: `Cleared (${cohortLedgers.filter(l => l.balance === 0).length})` },
                                        { id: 'prepaid', label: `Prepaid (${cohortLedgers.filter(l => l.balance < 0).length})` },
                                    ] as const
                                ).map(f => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => {
                                            setStatementFilter(f.id);
                                            const firstMatch =
                                                f.id === 'all'
                                                    ? cohortLedgers[0]
                                                    : f.id === 'arrears'
                                                    ? cohortLedgers.find(l => l.balance > 0)
                                                    : f.id === 'cleared'
                                                    ? cohortLedgers.find(l => l.balance === 0)
                                                    : cohortLedgers.find(l => l.balance < 0);
                                            if (firstMatch) setStatementStudentId(firstMatch.student.id);
                                        }}
                                        className={`px-3.5 py-1.5 rounded-xl text-[11px] font-black uppercase cursor-pointer ${
                                            statementFilter === f.id
                                                ? 'bg-indigo-600 text-white shadow'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>

                            <select
                                value={activeStatementLedger.student.id}
                                onChange={e => setStatementStudentId(e.target.value)}
                                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none"
                            >
                                {(filteredStatementLedgers.length > 0 ? filteredStatementLedgers : cohortLedgers).map(c => (
                                    <option key={c.student.id} value={c.student.id}>
                                        {c.student.name} ({c.student.admissionNumber}) — Bal {formatKes(c.balance)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
                                <div>
                                    <h4 className="text-sm font-black uppercase text-slate-900">
                                        {activeStatementLedger.student.name} &bull; Adm {activeStatementLedger.student.admissionNumber}
                                    </h4>
                                    <p className="text-xs text-slate-500 font-semibold">
                                        {activeStatementLedger.student.className} &bull; {activeStatementLedger.student.boardingType} &bull;{' '}
                                        {activeStatementLedger.pctPaid}% Settled
                                    </p>
                                </div>
                                <div className="flex items-center gap-5 text-xs">
                                    <div>
                                        <span className="text-[10px] font-black uppercase text-slate-400 block">Total Billed</span>
                                        <span className="font-mono font-bold text-slate-900">{formatKes(activeStatementLedger.totalBilled)}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-black uppercase text-slate-400 block">Total Credited</span>
                                        <span className="font-mono font-bold text-emerald-700">{formatKes(activeStatementLedger.totalPaid)}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-black uppercase text-slate-400 block">Closing Balance</span>
                                        <span
                                            className={`font-mono font-black ${
                                                activeStatementLedger.balance > 0 ? 'text-rose-700' : 'text-emerald-700'
                                            }`}
                                        >
                                            {activeStatementLedger.balance < 0
                                                ? `Prepaid ${formatKes(Math.abs(activeStatementLedger.balance))}`
                                                : formatKes(activeStatementLedger.balance)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead className="bg-slate-100 text-[10px] font-black uppercase text-slate-600">
                                        <tr>
                                            <th className="p-2.5">Date</th>
                                            <th className="p-2.5">Ref</th>
                                            <th className="p-2.5">Particulars</th>
                                            <th className="p-2.5 text-right">Debit (Billed)</th>
                                            <th className="p-2.5 text-right">Credit (Paid)</th>
                                            <th className="p-2.5 text-right">Running Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {activeStatementLedger.rows.map((r, i) => (
                                            <tr key={`${r.ref}-${i}`}>
                                                <td className="p-2.5 font-mono text-slate-600">{r.date}</td>
                                                <td className="p-2.5 font-mono font-bold text-slate-800">{r.ref}</td>
                                                <td className="p-2.5 font-semibold text-slate-800">{r.particulars}</td>
                                                <td className="p-2.5 text-right font-mono text-rose-700">
                                                    {r.debit > 0 ? formatKes(r.debit) : '—'}
                                                </td>
                                                <td className="p-2.5 text-right font-mono text-emerald-700">
                                                    {r.credit > 0 ? formatKes(r.credit) : '—'}
                                                </td>
                                                <td className="p-2.5 text-right font-mono font-black text-slate-900">
                                                    {r.balance < 0 ? `CR ${formatKes(Math.abs(r.balance))}` : formatKes(r.balance)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── STEP 6: CASH BOOK, EXPENSES & CASH FLOW ── */}
                {activeTab === 'cashbook' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                                <span className="text-[10px] font-black uppercase text-slate-400">Fee Inflows (Receipts)</span>
                                <div className="text-xl font-black font-mono text-emerald-700 mt-1">
                                    {formatKes(cashFlowSummary.totalInflows)}
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                                <span className="text-[10px] font-black uppercase text-slate-400">Operating Outflow</span>
                                <div className="text-xl font-black font-mono text-rose-700 mt-1">
                                    {formatKes(cashFlowSummary.operatingOutflow)}
                                </div>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                                <span className="text-[10px] font-black uppercase text-slate-400">Investing + Financing</span>
                                <div className="text-xl font-black font-mono text-amber-700 mt-1">
                                    {formatKes(cashFlowSummary.investingOutflow + cashFlowSummary.financingOutflow)}
                                </div>
                            </div>
                            <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm">
                                <span className="text-[10px] font-black uppercase text-emerald-300">Net Cash Position</span>
                                <div className="text-xl font-black font-mono text-white mt-1">
                                    {formatKes(cashFlowSummary.netCashChange)}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                            <span className="text-xs font-black uppercase text-slate-700">
                                Quick Expense Voucher Simulator:
                            </span>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleQuickExpense('School Bus Diesel & Maintenance', 'Transport Operations', 14500, 'M-Pesa Paybill')}
                                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-black uppercase cursor-pointer"
                                >
                                    + Record Bus Fuel (KES 14,500)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleQuickExpense('Science Lab Apparatus Equipment', 'Academic Equipment', 8200, 'KCB Bank')}
                                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-black uppercase cursor-pointer"
                                >
                                    + Lab Equipment (KES 8,200)
                                </button>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto max-h-72 overflow-y-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-slate-900 text-white text-[10px] font-black uppercase sticky top-0">
                                    <tr>
                                        <th className="p-3">Date</th>
                                        <th className="p-3">Ref</th>
                                        <th className="p-3">Particulars</th>
                                        <th className="p-3">Method</th>
                                        <th className="p-3 text-right">Debit (Inflow)</th>
                                        <th className="p-3 text-right">Credit (Outflow)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {cashBookEntries.map((entry, idx) => (
                                        <tr key={`${entry.ref}-${idx}`}>
                                            <td className="p-2.5 font-mono text-slate-600">{entry.date}</td>
                                            <td className="p-2.5 font-mono font-bold text-slate-800">{entry.ref}</td>
                                            <td className="p-2.5 font-semibold text-slate-800">{entry.particulars}</td>
                                            <td className="p-2.5 text-slate-600">{entry.method}</td>
                                            <td className="p-2.5 text-right font-mono font-bold text-emerald-700">
                                                {entry.debit > 0 ? formatKes(entry.debit) : '—'}
                                            </td>
                                            <td className="p-2.5 text-right font-mono font-bold text-rose-700">
                                                {entry.credit > 0 ? formatKes(entry.credit) : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ── STEP 7: FINANCIAL YEAR LOCK & AUDIT GOVERNANCE ── */}
                {activeTab === 'governance' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                            <h4 className="text-sm font-black uppercase text-slate-900">
                                🔒 Test Closed Financial Year Guard
                            </h4>

                            <div className="space-y-3">
                                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                    <div>
                                        <div className="font-black text-slate-900">FY 2025 Status (Jan–Dec 2025)</div>
                                        <div className="text-[11px] text-slate-500">
                                            {fy2025Locked ? 'Audited & Closed — backdated postings guarded' : 'Temporarily Re-opened'}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFy2025Locked(v => !v);
                                            setOverrideApproved(false);
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase cursor-pointer inline-flex items-center gap-1 ${
                                            fy2025Locked ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                                        }`}
                                    >
                                        {fy2025Locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                        <span>{fy2025Locked ? 'Closed (Lock ON)' : 'Active (Unlocked)'}</span>
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                                            Transaction Posting Date
                                        </label>
                                        <input
                                            type="date"
                                            value={testTxDate}
                                            onChange={e => {
                                                setTestTxDate(e.target.value);
                                                setOverrideApproved(false);
                                            }}
                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                                            Acting Staff Role
                                        </label>
                                        <select
                                            value={testRole}
                                            onChange={e => {
                                                setTestRole(e.target.value as any);
                                                setOverrideApproved(false);
                                            }}
                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                                        >
                                            <option value="accountant">Accounts Clerk (Non-Override)</option>
                                            <option value="principal">Principal / Super Admin (Override)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTestTxDate('2025-11-18');
                                            setOverrideApproved(false);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Test 2025 Backdated Receipt
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTestTxDate('2026-03-15');
                                            setOverrideApproved(false);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Test 2026 Open Date
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between shadow-sm">
                            <div className="space-y-3">
                                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                    Live Engine Verdict (`findClosedFyForDate` + `isAuthorizedFyOverrideUser`)
                                </div>

                                {!closedFyHit ? (
                                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 space-y-1">
                                        <div className="font-black text-sm flex items-center gap-2">
                                            <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                            <span>ALLOWED — Open Active Financial Year</span>
                                        </div>
                                        <p className="text-xs">
                                            Posting date <strong>{testTxDate}</strong> falls outside all closed/archived periods. Transaction commits normally.
                                        </p>
                                    </div>
                                ) : canOverrideLock ? (
                                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-3">
                                        <div className="font-black text-sm flex items-center gap-2">
                                            <ShieldAlert className="w-5 h-5 text-amber-600" />
                                            <span>LOCKED ({closedFyHit.name}) — Senior Override Available</span>
                                        </div>
                                        <p className="text-xs">
                                            Role <strong>{testRole}</strong> is authorized to post an audited adjustment to{' '}
                                            <strong>{testTxDate}</strong> after explicit confirmation.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setOverrideApproved(true)}
                                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black uppercase cursor-pointer"
                                        >
                                            {overrideApproved
                                                ? '✓ Audited Override Logged for FY 2025'
                                                : 'Authorize Audited Override'}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 space-y-1">
                                        <div className="font-black text-sm flex items-center gap-2">
                                            <Lock className="w-5 h-5 text-rose-600" />
                                            <span>BLOCKED — Closed Financial Year ({closedFyHit.name})</span>
                                        </div>
                                        <p className="text-xs">
                                            Role <strong>Accounts Clerk</strong> cannot modify closed period{' '}
                                            <strong>{closedFyHit.startDate} → {closedFyHit.endDate}</strong>. Ask the Principal or Super Admin for an audited override.
                                        </p>
                                    </div>
                                )}
                            </div>

                            <p className="text-[11px] text-slate-500 pt-3 border-t border-slate-200 mt-4">
                                Every Financial Year lock check, override, receipt stamp, and votehead split is unit-tested in EduAI&apos;s continuous finance verification suite.
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Conversion Banner */}
            <div className="p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="text-sm font-black uppercase tracking-wide">
                        Ready to automate M-Pesa fee reconciliation, stamped receipts &amp; IPSAS books?
                    </div>
                    <p className="text-xs text-emerald-50 mt-0.5">
                        Launch EduAI School Finance in your institution today — connect Paybill/Till, import students, and eliminate manual cashbooks.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => onRegister?.('finance')}
                        className="px-6 py-3 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-black uppercase tracking-wider shadow-xl cursor-pointer"
                    >
                        Register Your School Free →
                    </button>
                    {onBookDemo && (
                        <button
                            type="button"
                            onClick={onBookDemo}
                            className="px-5 py-3 rounded-xl bg-slate-950/40 hover:bg-slate-950/60 border border-white/30 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                        >
                            Book Live Demo
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
