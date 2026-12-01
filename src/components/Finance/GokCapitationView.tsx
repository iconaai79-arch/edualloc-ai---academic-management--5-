import React from 'react';
import { ArrowPathIcon } from '../icons/ArrowPathIcon';
import { BuildingLibraryIcon } from '../icons/BuildingLibraryIcon';

export interface GokCapitationViewProps {
    bankAccounts: any[];
    fetchGokCapLogs: () => Promise<void>;
    gokBankAccountId: string;
    setGokBankAccountId: React.Dispatch<React.SetStateAction<string>>;
    gokCapLogs: any[];
    gokCustomAmount: string;
    gokCustomPct: string;
    gokDisbursementRate: string;
    setGokDisbursementRate: React.Dispatch<React.SetStateAction<string>>;
    gokEnrolment: string;
    setGokEnrolment: React.Dispatch<React.SetStateAction<string>>;
    gokGpaAmount: number;
    gokInstallmentLabel: string;
    setGokInstallmentLabel: React.Dispatch<React.SetStateAction<string>>;
    gokNotes: string;
    setGokNotes: React.Dispatch<React.SetStateAction<string>>;
    gokPaymentMode: 'full' | 'installment';
    setGokPaymentMode: React.Dispatch<React.SetStateAction<'full' | 'installment'>>;
    gokReference: string;
    setGokReference: React.Dispatch<React.SetStateAction<string>>;
    gokSimbaAmount: number;
    gokSneCount: string;
    setGokSneCount: React.Dispatch<React.SetStateAction<string>>;
    gokSneRate: string;
    setGokSneRate: React.Dispatch<React.SetStateAction<string>>;
    gokTotalFull: number;
    gokTotalReceived: number;
    gokTranche: 'term_1' | 'term_2' | 'term_3';
    setGokTranche: React.Dispatch<React.SetStateAction<'term_1' | 'term_2' | 'term_3'>>;
    gokTranchePct: number;
    handleCustomAmountChange: (amountStr: string) => void;
    handleCustomPctChange: (pctStr: string) => void;
    handlePostGokCapitation: () => Promise<void>;
    isLoadingGokLogs: boolean;
    isSavingGokCap: boolean;
}

export const GokCapitationView: React.FC<GokCapitationViewProps> = ({
    bankAccounts,
    fetchGokCapLogs,
    gokBankAccountId,
    setGokBankAccountId,
    gokCapLogs,
    gokCustomAmount,
    gokCustomPct,
    gokDisbursementRate,
    setGokDisbursementRate,
    gokEnrolment,
    setGokEnrolment,
    gokGpaAmount,
    gokInstallmentLabel,
    setGokInstallmentLabel,
    gokNotes,
    setGokNotes,
    gokPaymentMode,
    setGokPaymentMode,
    gokReference,
    setGokReference,
    gokSimbaAmount,
    gokSneCount,
    setGokSneCount,
    gokSneRate,
    setGokSneRate,
    gokTotalFull,
    gokTotalReceived,
    gokTranche,
    setGokTranche,
    gokTranchePct,
    handleCustomAmountChange,
    handleCustomPctChange,
    handlePostGokCapitation,
    isLoadingGokLogs,
    isSavingGokCap,
}) => {
    const trancheLabels: Record<string, string> = { term_1: 'Term 1 (50%)', term_2: 'Term 2 (30%)', term_3: 'Term 3 (20%)' };
    const trancheColors: Record<string, string> = { term_1: 'from-emerald-500 to-teal-600', term_2: 'from-blue-500 to-indigo-600', term_3: 'from-violet-500 to-purple-600' };
    return (
        <div className="space-y-6 animate-in fade-in duration-300">
            {/* Header Banner */}
            <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-emerald-500/30">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(255,255,255,0.12),_transparent_60%)]" />
                <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/5 blur-xl" />
                <div className="relative flex items-start justify-between gap-6">
                    <div>
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center">
                                <BuildingLibraryIcon className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200">Government of Kenya</span>
                        </div>
                        <h2 className="text-2xl font-black tracking-tight mb-1">Free Primary Education</h2>
                        <p className="text-sm text-emerald-100">Capitation Grant Disbursement & Allocation Tracker</p>
                        <p className="text-[10px] text-emerald-200/70 mt-2 uppercase tracking-wider">Per MoE FPE Operational Manual — June 2020</p>
                    </div>
                    <div className="text-right shrink-0">
                        <p className="text-[10px] font-black text-emerald-200 uppercase tracking-widest">Full Year Capitation</p>
                        <p className="text-3xl font-black tabular-nums">KES {gokTotalFull.toLocaleString()}</p>
                        <p className="text-[10px] text-emerald-200 mt-1">{trancheLabels[gokTranche]} → <span className="text-white font-black">KES {gokTotalReceived.toLocaleString()}</span></p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                {/* Left: Input Form */}
                <div className="xl:col-span-3 space-y-5">
                    {/* Enrolment & Rates */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6">
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-5">Enrolment & Rate Configuration</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Learner Enrolment</label>
                                <input
                                    type="number" min="0"
                                    value={gokEnrolment}
                                    onChange={e => setGokEnrolment(e.target.value)}
                                    placeholder="e.g. 450"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Rate / Learner (KES)</label>
                                <input
                                    type="number" min="0"
                                    value={gokDisbursementRate}
                                    onChange={e => setGokDisbursementRate(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                />
                                <p className="text-[9px] text-slate-400 mt-1">Primary: 1,420 | JSS: 15,000 | SNE: 6,720</p>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">SNE Learners (Optional)</label>
                                <input
                                    type="number" min="0"
                                    value={gokSneCount}
                                    onChange={e => setGokSneCount(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">SNE Rate / Learner (KES)</label>
                                <input
                                    type="number" min="0"
                                    value={gokSneRate}
                                    onChange={e => setGokSneRate(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tranche & Receipt Details */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6">
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-5">Disbursement Tranche</h3>
                        <div className="flex gap-3 mb-5">
                            {(['term_1', 'term_2', 'term_3'] as const).map(t => (
                                <button
                                    key={t}
                                    onClick={() => setGokTranche(t)}
                                    className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-200 ${
                                        gokTranche === t
                                        ? `bg-gradient-to-br ${trancheColors[t]} text-white shadow-lg scale-105`
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                                    }`}
                                >
                                    {trancheLabels[t]}
                                </button>
                            ))}
                        </div>

                        {/* Payment Mode Selector */}
                        <div className="mb-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/50">
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Payment Mode</label>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setGokPaymentMode('full')}
                                    className={`flex-1 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                                        gokPaymentMode === 'full'
                                        ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-sm'
                                        : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                                    }`}
                                >
                                    Full Tranche
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setGokPaymentMode('installment')}
                                    className={`flex-1 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${
                                        gokPaymentMode === 'installment'
                                        ? 'bg-emerald-600 text-white shadow-sm'
                                        : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                                    }`}
                                >
                                    Installment / Partial
                                </button>
                            </div>

                            {gokPaymentMode === 'installment' && (
                                <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-200">
                                    <div>
                                        <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Installment Label</label>
                                        <input
                                            type="text"
                                            value={gokInstallmentLabel}
                                            onChange={e => setGokInstallmentLabel(e.target.value)}
                                            placeholder="e.g. Installment 1"
                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Amount (KES)</label>
                                        <input
                                            type="number" min="0"
                                            value={gokCustomAmount}
                                            onChange={e => handleCustomAmountChange(e.target.value)}
                                            placeholder="Amount received"
                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Tranche % (of Annual)</label>
                                        <input
                                            type="number" min="0" max="100" step="0.01"
                                            value={gokCustomPct}
                                            onChange={e => handleCustomPctChange(e.target.value)}
                                            placeholder="e.g. 25"
                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">MoE Reference / Ref No.</label>
                                <input
                                    type="text"
                                    value={gokReference}
                                    onChange={e => setGokReference(e.target.value)}
                                    placeholder="e.g. MOE/FPE/2024/T1/..."
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Receiving Bank Account</label>
                                <select
                                    value={gokBankAccountId}
                                    onChange={e => setGokBankAccountId(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                                >
                                    <option value="">-- Select Account --</option>
                                    {bankAccounts.map((acc: any) => (
                                        <option key={acc.id} value={acc.id}>
                                            {acc.bankName} — {acc.accountName} ({acc.accountNumber})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="mt-4">
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Notes</label>
                            <textarea
                                value={gokNotes}
                                onChange={e => setGokNotes(e.target.value)}
                                rows={2}
                                placeholder="Optional remarks..."
                                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                            />
                        </div>
                        <button
                            onClick={handlePostGokCapitation}
                            disabled={isSavingGokCap}
                            className="mt-5 w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl shadow-lg shadow-emerald-500/30 transition-all active:scale-95 disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            {isSavingGokCap ? (
                                <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Processing"¦</>
                            ) : (
                                <><BuildingLibraryIcon className="w-4 h-4" />Post Capitation Disbursement</>
                            )}
                        </button>
                    </div>
                </div>

                {/* Right: Distribution Preview */}
                <div className="xl:col-span-2 space-y-5">
                    {/* Tranche Calculator */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6">
                        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-5">Live Disbursement Calculator</h3>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center py-3 border-b border-slate-100 dark:border-slate-800">
                                <span className="text-xs text-slate-500 font-semibold">Annual Entitlement</span>
                                <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">KES {gokTotalFull.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center py-3 border-b border-slate-100 dark:border-slate-800">
                                <span className="text-xs text-slate-500 font-semibold">Tranche ({gokTranchePct}%)</span>
                                <span className={`text-sm font-black tabular-nums bg-gradient-to-r ${trancheColors[gokTranche]} bg-clip-text text-transparent`}>KES {gokTotalReceived.toLocaleString()}</span>
                            </div>
                            <div className="mt-4 p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-emerald-50 dark:from-slate-800 dark:to-emerald-950/30 border border-emerald-100 dark:border-emerald-900/30">
                                <p className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-3">MoE Budget Allocation</p>
                                <div className="space-y-2.5">
                                    {[
                                        { label: 'SIMBA (Instructional Materials)', pct: 50, amount: gokSimbaAmount, color: 'bg-emerald-500' },
                                        { label: 'GPA (General Purpose)', pct: 50, amount: gokGpaAmount, color: 'bg-teal-500' },
                                    ].map(item => (
                                        <div key={item.label}>
                                            <div className="flex justify-between text-[10px] mb-1">
                                                <span className="text-slate-600 dark:text-slate-400 font-semibold">{item.label}</span>
                                                <span className="font-black text-slate-800 dark:text-slate-200">KES {item.amount.toLocaleString()}</span>
                                            </div>
                                            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                                            </div>
                                            <p className="text-[9px] text-slate-400 mt-0.5">{item.pct}% of tranche</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* MoE Regulation Card */}
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-[2rem] p-6 text-white shadow-xl">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4">MoE FPE Manual — June 2020</p>
                        <div className="space-y-3 text-[11px]">
                            <div className="flex gap-3 items-start">
                                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-[9px] font-black shrink-0 mt-0.5">T1</div>
                                <span className="text-slate-300">Term 1 — <strong className="text-white">50%</strong> of annual allocation</span>
                            </div>
                            <div className="flex gap-3 items-start">
                                <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-[9px] font-black shrink-0 mt-0.5">T2</div>
                                <span className="text-slate-300">Term 2 — <strong className="text-white">30%</strong> of annual allocation</span>
                            </div>
                            <div className="flex gap-3 items-start">
                                <div className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-[9px] font-black shrink-0 mt-0.5">T3</div>
                                <span className="text-slate-300">Term 3 — <strong className="text-white">20%</strong> of annual allocation</span>
                            </div>
                            <div className="border-t border-slate-700 pt-3 mt-3">
                                <p className="text-slate-400 text-[10px]">Funds must be utilised within the financial year and are subject to audit by KNEC & MoE inspectors.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Capitation History */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Capitation Ledger</h3>
                        <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{gokCapLogs.length} disbursement(s) recorded</p>
                    </div>
                    <button onClick={fetchGokCapLogs} className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors">
                        <ArrowPathIcon className="w-4 h-4 text-slate-400" />
                    </button>
                </div>
                {isLoadingGokLogs ? (
                    <div className="flex items-center justify-center py-12">
                        <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : gokCapLogs.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                        <BuildingLibraryIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p className="text-sm font-semibold">No capitation records yet.</p>
                        <p className="text-xs mt-1">Post your first disbursement using the form above.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/50">
                                    {['Date', 'Tranche', 'Enrolment', 'Rate', 'Total Received', 'SIMBA', 'GPA', 'Reference', 'Notes / Remarks'].map(h => (
                                        <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {gokCapLogs.sort((a, b) => new Date(b.createdAt || b.created_at || 0).getTime() - new Date(a.createdAt || a.created_at || 0).getTime()).map((log: any) => (
                                    <tr key={log.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{new Date(log.createdAt || log.created_at).toLocaleDateString('en-KE')}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase ${
                                                log.trancheName === 'term_1' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                                                log.trancheName === 'term_2' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                                                'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400'
                                            }`}>
                                                {log.trancheName?.replace('_', ' ')} ({log.tranchePercentage}%)
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-slate-900 dark:text-white font-semibold">{Number(log.enrolmentCount).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">KES {Number(log.disbursementRate).toLocaleString()}</td>
                                        <td className="px-4 py-3 font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">KES {Number(log.totalReceived).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">KES {Number(log.simbaAmount).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">KES {Number(log.gpaAmount).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{log.referenceNumber || '—'}</td>
                                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate" title={log.notes}>{log.notes || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
