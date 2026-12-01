import React, { useState, useMemo } from 'react';
import type { Semester } from '../../types';
import type { ReportFinancialYearOption } from './FinancialYearReportsView';
import {
    getInvoiceItems,
    buildSemesterDateRanges,
    resolveLedgerTermIndex,
    resolveLedgerStudentOpeningBalance,
    buildCashBookEntries,
    computeCashFlowSummary,
    computeFeeRegisterRows,
    computeStudentInstallmentRows,
} from '../../utils/financeLedgerUtils.ts';

export interface ReceiptsLedgerViewProps {
    institution: any;
    semesters: Semester[] | any[];
    students: any[];
    voteHeads: any[];
    mergedStudents: any[];
    mappedInvoices: any[];
    mappedFeeStructures: any[];
    fyReceipts: any[];
    fyInvoices: any[];
    fyExpenses: any[];
    selectedReportFy: ReportFinancialYearOption | null;
    selectedReportFyId: string;
    setSelectedReportFyId: React.Dispatch<React.SetStateAction<string>>;
    availableReportFinancialYears: ReportFinancialYearOption[];
    availableBalanceYearOptions: {
        yearOptions: Array<{ openingYear: string; label: string; startDate: string; endDate: string }>;
        [key: string]: any;
    };
    currentCalendarYearStr: string;
    studentClassGroup: (s: any) => string;
    resolvedFinanceLetterheadUrl: string;
    setPdfPreviewModal: React.Dispatch<React.SetStateAction<any>>;
    exportCSV: (filename: string, headers: string[], rows: (string | number | undefined | null)[][]) => void;
    printElementViaIframe: (elementId: string) => void;
    loadLetterheadImageForPdf: (imgUrl: string) => Promise<{ dataUrl: string; width: number; height: number; format: 'PNG' | 'JPEG' } | null>;
    parseMoneyAmount: (amt: any) => number;
    getAllDistinctClasses: () => string[];
    getAllDistinctStreams: (filterClass?: string) => string[];
    getStudentAdmNumber: (s: any) => string;
    getStudentClassName: (s: any) => string;
    getStudentStream: (s: any) => string;
}

export const ReceiptsLedgerView: React.FC<ReceiptsLedgerViewProps> = ({
    institution,
    semesters,
    students,
    voteHeads,
    mergedStudents,
    mappedInvoices,
    mappedFeeStructures,
    fyReceipts,
    fyInvoices,
    fyExpenses,
    selectedReportFy,
    selectedReportFyId,
    setSelectedReportFyId,
    availableReportFinancialYears,
    availableBalanceYearOptions,
    currentCalendarYearStr,
    studentClassGroup,
    resolvedFinanceLetterheadUrl,
    setPdfPreviewModal,
    exportCSV,
    printElementViaIframe,
    loadLetterheadImageForPdf,
    parseMoneyAmount,
    getAllDistinctClasses,
    getAllDistinctStreams,
    getStudentAdmNumber,
    getStudentClassName,
    getStudentStream,
}) => {
    const [ledgerSubTab, setLedgerSubTab] = useState<'collection_summary' | 'cash_book' | 'fee_register' | 'cash_flow' | 'fee_installment'>('collection_summary');
    const [showOpPreview, setShowOpPreview] = useState(false);
    const [showInvPreview, setShowInvPreview] = useState(false);
    const [showFinPreview, setShowFinPreview] = useState(false);
    const [cbPeriod, setCbPeriod] = useState<'all' | 'this_month' | 'last_month' | 'custom'>('all');
    const [cbStartDate, setCbStartDate] = useState('');
    const [cbEndDate, setCbEndDate] = useState('');
    const [cbViewType, setCbViewType] = useState<'unified' | 'receipts' | 'payments'>('unified');
    const [cbModesDisplay, setCbModesDisplay] = useState<'columns' | 'stacked'>('columns');
    const [expandedCbDates, setExpandedCbDates] = useState<string[]>([]);
    const [feeRegClass, setFeeRegClass] = useState<string>('');
    const [feeRegStream, setFeeRegStream] = useState<string>('All');
    const [installmentClass, setInstallmentClass] = useState<string>('All');
    const [expandedInstallmentStudentIds, setExpandedInstallmentStudentIds] = useState<string[]>([]);

    // Daily Fee Collection Summary Filter & Pagination States
    const [dailyColTerm, setDailyColTerm] = useState<string>('all');
    const [dailyColPeriod, setDailyColPeriod] = useState<'all' | 'today' | 'this_week' | 'this_month' | 'last_month' | 'custom'>('all');
    const [dailyColStartDate, setDailyColStartDate] = useState('');
    const [dailyColEndDate, setDailyColEndDate] = useState('');
    const [dailyColSearch, setDailyColSearch] = useState('');
    const [dailyColCurrentPage, setDailyColCurrentPage] = useState(1);
    const [dailyColPerPage, setDailyColPerPage] = useState<number>(15);

    // Cash Book Pagination & Filter States
    const [cbCurrentPage, setCbCurrentPage] = useState(1);
    const [cbPerPage, setCbPerPage] = useState<number>(15);
    const [cbSearch, setCbSearch] = useState('');

    // Fee Register Pagination & Filter States
    const [feeRegCurrentPage, setFeeRegCurrentPage] = useState(1);
    const [feeRegPerPage, setFeeRegPerPage] = useState<number>(25);
    const [feeRegSearch, setFeeRegSearch] = useState('');

    // Fee Installment Pagination & Filter States
    const [installmentCurrentPage, setInstallmentCurrentPage] = useState(1);
    const [installmentPerPage, setInstallmentPerPage] = useState<number>(25);
    const [installmentSearch, setInstallmentSearch] = useState('');

    const semRanges = useMemo(() => buildSemesterDateRanges(semesters), [semesters]);

    const TH = (label: string) => <th className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[10px] border-b border-slate-100 dark:border-slate-800 whitespace-nowrap">{label}</th>;
    const TD = ({ children, cls = '' }: any) => <td className={`py-2.5 px-3 text-xs ${cls}`}>{children}</td>;

    const activeReportFyOption = availableReportFinancialYears.find(f => f.status === 'Active') || availableReportFinancialYears[0] || null;
    const ledgerPeriodLabel = selectedReportFy
        ? `${selectedReportFy.name} (${selectedReportFy.startDate} → ${selectedReportFy.endDate})`
        : 'All Years (Cumulative)';

    return (
        <div className="flex flex-col lg:flex-row gap-6 items-start animate-in fade-in duration-200">

            {/* ── Vertical Sidebar ── */}
            <div className="w-full lg:w-64 shrink-0 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800/80 p-4 shadow-xl space-y-1 sticky top-6">
                <div className="flex items-center justify-between px-2 pb-3 mb-1 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/50">
                        🧾 Receipts Ledger
                    </span>
                </div>
                {[
                    { id: 'collection_summary', label: 'Collection Summary', icon: '📥', desc: 'Daily fee collection log' },
                    { id: 'cash_book', label: 'Cash Book', icon: '📖', desc: 'Double-entry cash journal' },
                    { id: 'fee_register', label: 'Fee Register', icon: '📒', desc: 'All invoices by student' },
                    { id: 'cash_flow', label: 'Cash Flow', icon: '🌊', desc: 'Inflow & outflow timeline' },
                    { id: 'fee_installment', label: 'Fee Installment', icon: '💰', desc: 'Installment payment plans' },
                ].map(tab => {
                    const isActive = ledgerSubTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setLedgerSubTab(tab.id as any)}
                            className={`w-full flex items-start gap-3 px-3 py-3 rounded-2xl text-left transition-all duration-200 cursor-pointer group ${
                                isActive
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            <span className={`text-lg mt-0.5 shrink-0 ${isActive ? '' : 'grayscale group-hover:grayscale-0'} transition-all`}>{tab.icon}</span>
                            <div>
                                <p className={`text-[11px] font-black uppercase tracking-wide ${isActive ? 'text-white' : 'text-slate-700 dark:text-slate-200'}`}>{tab.label}</p>
                                <p className={`text-[9px] font-medium mt-0.5 ${isActive ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'}`}>{tab.desc}</p>
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* ── Content Panel ── */}
            <div className="flex-1 min-w-0 space-y-6">

            {/* Synced Calendar & Financial Year Filter Bar */}
            <div className="print:hidden bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        📅 Ledger Period:
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider">
                        {ledgerPeriodLabel}
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSelectedReportFyId(`cal:${currentCalendarYearStr}`)}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                            selectedReportFyId === `cal:${currentCalendarYearStr}`
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                    >
                        📅 Calendar Year {currentCalendarYearStr}
                    </button>
                    {activeReportFyOption && (
                        <button
                            type="button"
                            onClick={() => setSelectedReportFyId(activeReportFyOption.id)}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                selectedReportFyId === activeReportFyOption.id
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            🏛️ {activeReportFyOption.name}
                        </button>
                    )}
                    <select
                        value={selectedReportFyId}
                        onChange={(e) => setSelectedReportFyId(e.target.value)}
                        className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                        <optgroup label="Financial Years (Audit Period)">
                            {availableReportFinancialYears.map(fy => (
                                <option key={fy.id} value={fy.id}>
                                    {fy.name} ({fy.startDate} → {fy.endDate}){fy.status === 'Active' ? ' • Active' : ''}
                                </option>
                            ))}
                        </optgroup>
                        <optgroup label="Calendar Years">
                            {availableBalanceYearOptions.yearOptions.map(opt => (
                                <option key={`ledger-cal-${opt.openingYear}`} value={`cal:${opt.openingYear}`}>
                                    {opt.label} ({opt.startDate} → {opt.endDate})
                                </option>
                            ))}
                        </optgroup>
                        <option value="all">📅 All Years (Cumulative)</option>
                    </select>
                </div>
            </div>

            {/* 1. Collection Tab */}
            {ledgerSubTab === 'collection_summary' && (() => {
                // Discover voteheads only when Collection Summary is open
                const voteHeadSet = new Set<string>();
                mappedInvoices.forEach((inv: any) => {
                    getInvoiceItems(inv).forEach((v: any) => {
                        const name = (v.name || v.voteHeadName || v.description || '').trim();
                        if (name && name.toLowerCase() !== 'general') voteHeadSet.add(name);
                    });
                });
                mappedFeeStructures.forEach((fs: any) => {
                    getInvoiceItems(fs).forEach((v: any) => {
                        const name = (v.name || v.voteHeadName || v.description || '').trim();
                        if (name && name.toLowerCase() !== 'general') voteHeadSet.add(name);
                    });
                });
                (voteHeads || []).forEach((vh: any) => {
                    const name = (vh.name || vh.voteHeadName || '').trim();
                    if (name && name.toLowerCase() !== 'general') voteHeadSet.add(name);
                });
                const allVoteHeads: string[] = Array.from(voteHeadSet);

                // Filter receipts for Daily Collection (scoped to active Report Period)
                const filteredDailyReceipts = fyReceipts.filter((rcpt: any) => {
                    const dateStr = (rcpt.paymentDate || rcpt.createdAt || '').split('T')[0] || '';

                    if (dailyColTerm !== 'all' && dateStr) {
                        const tIdx = resolveLedgerTermIndex(dateStr, semRanges);
                        if (dailyColTerm === 'term_1' && tIdx !== 0) return false;
                        if (dailyColTerm === 'term_2' && tIdx !== 1) return false;
                        if (dailyColTerm === 'term_3' && tIdx !== 2) return false;
                    }

                    if (dateStr) {
                        const rcptDate = new Date(dateStr);
                        const now = new Date();
                        const todayStr = now.toISOString().split('T')[0];

                        if (dailyColPeriod === 'today') {
                            if (dateStr !== todayStr) return false;
                        } else if (dailyColPeriod === 'this_week') {
                            const oneWeekAgo = new Date();
                            oneWeekAgo.setDate(now.getDate() - 7);
                            if (rcptDate < oneWeekAgo) return false;
                        } else if (dailyColPeriod === 'this_month') {
                            if (rcptDate.getMonth() !== now.getMonth() || rcptDate.getFullYear() !== now.getFullYear()) return false;
                        } else if (dailyColPeriod === 'last_month') {
                            const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
                            const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
                            if (rcptDate.getMonth() !== lastMonth || rcptDate.getFullYear() !== year) return false;
                        } else if (dailyColPeriod === 'custom') {
                            if (dailyColStartDate && dateStr < dailyColStartDate) return false;
                            if (dailyColEndDate && dateStr > dailyColEndDate) return false;
                        }
                    }

                    if (dailyColSearch) {
                        const q = dailyColSearch.trim().toLowerCase();
                        const rNum = String(rcpt.receiptNumber || rcpt.id || '').toLowerCase();
                        const sName = String((rcpt as any).studentName || (rcpt as any).student_name || (rcpt as any).payerName || '').toLowerCase();
                        const method = String(rcpt.paymentMethod || rcpt.method || '').toLowerCase();
                        const paidFor = String(rcpt.paidFor || (rcpt as any).description || '').toLowerCase();
                        const matches = dateStr.includes(q) || rNum.includes(q) || sName.includes(q) || method.includes(q) || paidFor.includes(q);
                        if (!matches) return false;
                    }

                    return true;
                });

                // Pre-index students by ID and Admission Number for instant O(1) lookups
                const studentMapById = new Map<string, any>();
                const studentMapByAdm = new Map<string, any>();
                const studentList = mergedStudents.length > 0 ? mergedStudents : students;
                studentList.forEach((s: any) => {
                    if (s.id) studentMapById.set(s.id, s);
                    if ((s as any).userId) studentMapById.set((s as any).userId, s);
                    const adm = getStudentAdmNumber(s).toLowerCase().trim();
                    if (adm) {
                        studentMapByAdm.set(adm, s);
                        studentMapByAdm.set(adm.replace(/^0+/, ''), s);
                    }
                });

                // Build student invoices lookup helper
                const studentInvoicesMap = new Map<string, any[]>();
                mappedInvoices.forEach((inv: any) => {
                    const sId = inv.studentId || (inv as any).student_id || (inv as any).userId;
                    if (sId) {
                        if (!studentInvoicesMap.has(sId)) studentInvoicesMap.set(sId, []);
                        studentInvoicesMap.get(sId)!.push(inv);
                    }
                });

                const collectionsByDate: Record<string, { date: string; minRcpt: string; maxRcpt: string; voteMap: Record<string, number>; total: number; receiptCount: number }> = {};

                filteredDailyReceipts.forEach((rcpt: any) => {
                    const dateStr = (rcpt.paymentDate || rcpt.createdAt || '').split('T')[0] || '—';
                    if (!collectionsByDate[dateStr]) {
                        collectionsByDate[dateStr] = { date: dateStr, minRcpt: '', maxRcpt: '', voteMap: {}, total: 0, receiptCount: 0 };
                    }
                    const day = collectionsByDate[dateStr];
                    const rawR = rcpt.receiptNumber || rcpt.id?.slice(-8) || '';
                    const rNum = String(rawR).replace(/^(?:rec|rcpt|receipt)[-_\s:]*/i, '').trim() || rawR;

                    if (!day.minRcpt || rNum < day.minRcpt) day.minRcpt = rNum;
                    if (!day.maxRcpt || rNum > day.maxRcpt) day.maxRcpt = rNum;

                    const amt = Number(rcpt.amountPaid || (rcpt as any).amount_paid || (rcpt as any).amount || 0);
                    day.total += amt;
                    day.receiptCount += 1;

                    let allocated = false;

                    // 1. Direct Invoice Tag
                    if (rcpt.invoiceId) {
                        const inv = mappedInvoices.find((i: any) => i.id === rcpt.invoiceId);
                        if (inv) {
                            const items = getInvoiceItems(inv);
                            const totalInv = items.reduce((s, it) => s + Number(it.amount || 0), 0);
                            if (totalInv > 0) {
                                items.forEach((it: any) => {
                                    const key = (it.name || it.voteHeadName || it.description || 'General').trim();
                                    day.voteMap[key] = (day.voteMap[key] || 0) + ((Number(it.amount || 0) / totalInv) * amt);
                                });
                                allocated = true;
                            }
                        }
                    }

                    // 2. Fast O(1) Student Directory Lookup
                    if (!allocated) {
                        const sId = rcpt.studentId || (rcpt as any).student_id || (rcpt as any).userId;
                        const rAdm = String(rcpt.admissionNumber || (rcpt as any).admission_number || (rcpt as any).studentAdmissionNumber || (rcpt as any).admNo || (rcpt as any).adm_no || '').trim().toLowerCase();

                        const student = (sId ? studentMapById.get(sId) : null) || (rAdm ? (studentMapByAdm.get(rAdm) || studentMapByAdm.get(rAdm.replace(/^0+/, ''))) : null);

                        if (student) {
                            const sInvs = studentInvoicesMap.get(student.id) || [];
                            if (sInvs.length > 0) {
                                const allItems = sInvs.flatMap((inv: any) => getInvoiceItems(inv));
                                const totalInv = allItems.reduce((s, it) => s + Number(it.amount || 0), 0);
                                if (totalInv > 0) {
                                    allItems.forEach((it: any) => {
                                        const key = (it.name || it.voteHeadName || it.description || 'General').trim();
                                        day.voteMap[key] = (day.voteMap[key] || 0) + ((Number(it.amount || 0) / totalInv) * amt);
                                    });
                                    allocated = true;
                                }
                            }

                            if (!allocated) {
                                const cls = (student.className || studentClassGroup(student) || '').trim().toLowerCase();
                                const matchingFs = mappedFeeStructures.find((fs: any) => {
                                    const fsCls = (fs.gradeLevel || fs.className || fs.name || '').trim().toLowerCase();
                                    return fsCls && (fsCls === cls || cls.includes(fsCls) || fsCls.includes(cls));
                                });
                                if (matchingFs) {
                                    const fsItems = getInvoiceItems(matchingFs);
                                    const totalFs = fsItems.reduce((s, it) => s + Number(it.amount || 0), 0);
                                    if (totalFs > 0) {
                                        fsItems.forEach((it: any) => {
                                            const key = (it.name || it.voteHeadName || it.description || 'General').trim();
                                            day.voteMap[key] = (day.voteMap[key] || 0) + ((Number(it.amount || 0) / totalFs) * amt);
                                        });
                                        allocated = true;
                                    }
                                }
                            }
                        }
                    }

                    // 3. PaidFor / Description specific keyword match
                    if (!allocated) {
                        const paidFor = String(rcpt.paidFor || (rcpt as any).description || (rcpt as any).paymentFor || '').trim().toLowerCase();
                        const matchedVh = allVoteHeads.find(vh => vh.toLowerCase() !== 'general' && paidFor.includes(vh.toLowerCase()));
                        if (matchedVh) {
                            day.voteMap[matchedVh] = (day.voteMap[matchedVh] || 0) + amt;
                            allocated = true;
                        }
                    }

                    // 4. Default allocation to General
                    if (!allocated) {
                        day.voteMap['General'] = (day.voteMap['General'] || 0) + amt;
                    }
                });

                const collectionList = Object.values(collectionsByDate).sort((a, b) => b.date.localeCompare(a.date));

                const isDailyColAll = dailyColPerPage === 0;
                const totalDailyColRecords = collectionList.length;
                const totalDailyColPages = isDailyColAll ? 1 : Math.max(1, Math.ceil(totalDailyColRecords / dailyColPerPage));
                const paginatedCollectionList = isDailyColAll 
                    ? collectionList 
                    : collectionList.slice((dailyColCurrentPage - 1) * dailyColPerPage, dailyColCurrentPage * dailyColPerPage);

                const paymentMethodSummary: Record<string, number> = {};
                filteredDailyReceipts.forEach((r: any) => {
                    const method = r.paymentMethod || r.method || 'Cash';
                    paymentMethodSummary[method] = (paymentMethodSummary[method] || 0) + (r.amountPaid || 0);
                });

                const totalCollectionsSum = collectionList.reduce((s, c) => s + c.total, 0);
                const totalReceiptsSum = collectionList.reduce((s, c) => s + c.receiptCount, 0);

                return (
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-6">
                    {/* Header & Export Actions */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div>
                            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Daily Fee Collection Summary</h3>
                            <p className="text-[10px] text-slate-400 font-medium">Daily summary of collections broken down by date, voteheads, and payment channels</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                            <button
                                type="button"
                                onClick={() => {
                                    const headers = ['Date', 'Receipt Range', ...allVoteHeads, 'General', 'Total Collected'];
                                    const rows = collectionList.map(day => [
                                        day.date,
                                        day.minRcpt === day.maxRcpt ? day.minRcpt : `${day.minRcpt} - ${day.maxRcpt}`,
                                        ...allVoteHeads.map(vh => Math.round(day.voteMap[vh] || 0)),
                                        Math.round(day.voteMap['General'] || 0),
                                        day.total
                                    ]);
                                    exportCSV(`daily_fee_collection_summary_${dailyColPeriod}`, headers, rows);
                                }}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                            >
                                📥 Export CSV
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPdfPreviewModal({
                                        title: `DAILY FEE COLLECTION SUMMARY REPORT`,
                                        subtitle: `${institution.name} — Period: ${dailyColPeriod.toUpperCase()} (Total Collections: KSh ${totalCollectionsSum.toLocaleString()})`,
                                        studentName: `Daily Fee Collection Summary (${collectionList.length} Days)`,
                                        admNo: `RECEIPTS: ${totalReceiptsSum.toLocaleString()}`,
                                        className: `Term: ${dailyColTerm.toUpperCase()} • Period: ${dailyColPeriod.toUpperCase()}`,
                                        invoiced: totalCollectionsSum,
                                        paid: totalCollectionsSum,
                                        balance: 0,
                                        isCollectionSummary: true,
                                        voteHeads: allVoteHeads,
                                        totalReceiptsCount: totalReceiptsSum,
                                        activeDaysCount: collectionList.length,
                                        items: collectionList.map((day: any) => ({
                                            date: day.date,
                                            receiptRange: day.minRcpt === day.maxRcpt ? String(day.minRcpt) : `${day.minRcpt} · ${day.maxRcpt}`,
                                            voteMap: day.voteMap || {},
                                            general: Math.round(day.voteMap?.['General'] || 0),
                                            total: day.total || 0,
                                        }))
                                    } as any);
                                }}
                                className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/20 active:scale-95"
                            >
                                👥 On-Screen PDF Preview
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPdfPreviewModal({
                                        title: `DAILY FEE COLLECTION SUMMARY REPORT`,
                                        subtitle: `${institution.name} — Period: ${dailyColPeriod.toUpperCase()} (Total Collections: KSh ${totalCollectionsSum.toLocaleString()})`,
                                        studentName: `Daily Fee Collection Summary (${collectionList.length} Days)`,
                                        admNo: `RECEIPTS: ${totalReceiptsSum.toLocaleString()}`,
                                        className: `Term: ${dailyColTerm.toUpperCase()} • Period: ${dailyColPeriod.toUpperCase()}`,
                                        invoiced: totalCollectionsSum,
                                        paid: totalCollectionsSum,
                                        balance: 0,
                                        isCollectionSummary: true,
                                        voteHeads: allVoteHeads,
                                        totalReceiptsCount: totalReceiptsSum,
                                        activeDaysCount: collectionList.length,
                                        items: collectionList.map((day: any) => ({
                                            date: day.date,
                                            receiptRange: day.minRcpt === day.maxRcpt ? String(day.minRcpt) : `${day.minRcpt} · ${day.maxRcpt}`,
                                            voteMap: day.voteMap || {},
                                            general: Math.round(day.voteMap?.['General'] || 0),
                                            total: day.total || 0,
                                        }))
                                    } as any);
                                    setTimeout(() => window.print(), 350);
                                }}
                                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                            >
                                🖨️ Print Report
                            </button>
                        </div>
                    </div>

                    {/* Summary Metric Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Collected</p>
                            <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">KSh {totalCollectionsSum.toLocaleString()}</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Receipts Processed</p>
                            <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{totalReceiptsSum.toLocaleString()} receipts</p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-950 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Active Transaction Days</p>
                            <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{totalDailyColRecords} days</p>
                        </div>
                    </div>

                    {/* Filters Bar: Term, Period / Date Range, Search */}
                    <div className="print:hidden bg-slate-50 dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                            {/* Term Filter */}
                            <div className="space-y-1.5">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Academic Term</label>
                                <select
                                    value={dailyColTerm}
                                    onChange={e => {
                                        setDailyColTerm(e.target.value);
                                        setDailyColCurrentPage(1);
                                    }}
                                    className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                >
                                    <option value="all">All Terms</option>
                                    <option value="term_1">Term 1 / Semester 1</option>
                                    <option value="term_2">Term 2 / Semester 2</option>
                                    <option value="term_3">Term 3 / Semester 3</option>
                                </select>
                            </div>

                            {/* Reporting Period */}
                            <div className="space-y-1.5">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Period / Date Range</label>
                                <select
                                    value={dailyColPeriod}
                                    onChange={e => {
                                        setDailyColPeriod(e.target.value as any);
                                        setDailyColCurrentPage(1);
                                    }}
                                    className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                >
                                    <option value="all">All Time</option>
                                    <option value="today">Today</option>
                                    <option value="this_week">This Week</option>
                                    <option value="this_month">This Month</option>
                                    <option value="last_month">Last Month</option>
                                    <option value="custom">Custom Date Range</option>
                                </select>
                            </div>

                            {/* Search Filter */}
                            <div className="space-y-1.5 lg:col-span-2">
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Search Transactions</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="Search by date (YYYY-MM-DD), receipt #, student, or channel..."
                                        value={dailyColSearch}
                                        onChange={e => {
                                            setDailyColSearch(e.target.value);
                                            setDailyColCurrentPage(1);
                                        }}
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                                    />
                                    {(dailyColTerm !== 'all' || dailyColPeriod !== 'all' || dailyColSearch || dailyColStartDate || dailyColEndDate) && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDailyColTerm('all');
                                                setDailyColPeriod('all');
                                                setDailyColStartDate('');
                                                setDailyColEndDate('');
                                                setDailyColSearch('');
                                                setDailyColCurrentPage(1);
                                            }}
                                            className="px-3 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer"
                                        >
                                            Reset
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Custom Start & End Date Pickers */}
                        {dailyColPeriod === 'custom' && (
                            <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                                <div className="w-full sm:w-48 space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Start Date</label>
                                    <input
                                        type="date"
                                        value={dailyColStartDate}
                                        onChange={e => {
                                            setDailyColStartDate(e.target.value);
                                            setDailyColCurrentPage(1);
                                        }}
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div className="w-full sm:w-48 space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">End Date</label>
                                    <input
                                        type="date"
                                        value={dailyColEndDate}
                                        onChange={e => {
                                            setDailyColEndDate(e.target.value);
                                            setDailyColCurrentPage(1);
                                        }}
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Rows per page selector bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-500">
                            <p className="font-bold">
                                Showing <span className="text-slate-900 dark:text-white font-black">{totalDailyColRecords === 0 ? 0 : (isDailyColAll ? 1 : (dailyColCurrentPage - 1) * dailyColPerPage + 1)}</span> to <span className="text-slate-900 dark:text-white font-black">{isDailyColAll ? totalDailyColRecords : Math.min(dailyColCurrentPage * dailyColPerPage, totalDailyColRecords)}</span> of <span className="text-slate-900 dark:text-white font-black">{totalDailyColRecords}</span> days
                            </p>

                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Rows per page:</span>
                                {[10, 15, 25, 50, 100, 0].map(size => (
                                    <button
                                        key={size}
                                        type="button"
                                        onClick={() => {
                                            setDailyColPerPage(size);
                                            setDailyColCurrentPage(1);
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                            dailyColPerPage === size
                                                ? 'bg-indigo-600 text-white shadow-xs'
                                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                                        }`}
                                    >
                                        {size === 0 ? 'All' : size}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Daily Fee Collection Summary Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr>
                                    {TH('Date')}
                                    {TH('Receipt Range')}
                                    {allVoteHeads.map(vh => TH(vh))}
                                    {TH('General')}
                                    {TH('Total Collected')}
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedCollectionList.map((day, i) => (
                                    <tr key={i} className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                                        <TD cls="font-bold text-slate-900 dark:text-white whitespace-nowrap">{day.date}</TD>
                                        <TD cls="text-slate-500 font-bold whitespace-nowrap">
                                            {day.minRcpt === day.maxRcpt ? day.minRcpt : `${day.minRcpt} · ${day.maxRcpt}`}
                                        </TD>
                                        {allVoteHeads.map(vh => (
                                            <TD key={vh} cls="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                {day.voteMap[vh] > 0 ? `KSh ${Math.round(day.voteMap[vh]).toLocaleString()}` : '—'}
                                            </TD>
                                        ))}
                                        <TD cls="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                            {day.voteMap['General'] > 0 ? `KSh ${Math.round(day.voteMap['General']).toLocaleString()}` : '—'}
                                        </TD>
                                        <TD cls="font-black text-emerald-600 whitespace-nowrap">KSh {day.total.toLocaleString()}</TD>
                                    </tr>
                                ))}
                                {paginatedCollectionList.length === 0 && (
                                    <tr>
                                        <td colSpan={allVoteHeads.length + 4} className="py-12 text-center text-slate-400 font-bold italic">
                                            No collection records match the selected term, period, or search query.
                                        </td>
                                    </tr>
                                )}
                                {/* Column Totals Row */}
                                {collectionList.length > 0 && (
                                    <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/20 font-black">
                                        <TD cls="text-[10px] uppercase tracking-widest text-slate-900 dark:text-white">TOTALS</TD>
                                        <TD cls="text-[10px] text-slate-500">{totalReceiptsSum} receipts</TD>
                                        {allVoteHeads.map(vh => {
                                            const vhTotal = collectionList.reduce((acc, d) => acc + (d.voteMap[vh] || 0), 0);
                                            return (
                                                <TD key={vh} cls="text-slate-900 dark:text-white whitespace-nowrap">
                                                    {vhTotal > 0 ? `KSh ${Math.round(vhTotal).toLocaleString()}` : '—'}
                                                </TD>
                                            );
                                        })}
                                        <TD cls="text-slate-900 dark:text-white whitespace-nowrap">
                                            {(() => {
                                                const genTotal = collectionList.reduce((acc, d) => acc + (d.voteMap['General'] || 0), 0);
                                                return genTotal > 0 ? `KSh ${Math.round(genTotal).toLocaleString()}` : '—';
                                            })()}
                                        </TD>
                                        <TD cls="text-emerald-600 whitespace-nowrap">KSh {totalCollectionsSum.toLocaleString()}</TD>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Windowed Pagination Bar */}
                    {!isDailyColAll && totalDailyColPages > 1 && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                            <p className="text-xs text-slate-400 font-bold">
                                Page <span className="text-slate-900 dark:text-white font-black">{dailyColCurrentPage}</span> of <span className="text-slate-900 dark:text-white font-black">{totalDailyColPages}</span>
                            </p>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setDailyColCurrentPage(1)}
                                    disabled={dailyColCurrentPage === 1}
                                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                >
                                    « First
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDailyColCurrentPage(prev => Math.max(1, prev - 1))}
                                    disabled={dailyColCurrentPage === 1}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                >
                                    ‹ Prev
                                </button>

                                {Array.from({ length: totalDailyColPages }, (_, i) => i + 1)
                                    .filter(p => p === 1 || p === totalDailyColPages || Math.abs(p - dailyColCurrentPage) <= 2)
                                    .reduce<(number | string)[]>((acc, page, idx, arr) => {
                                        if (idx > 0 && (page as number) - (arr[idx - 1] as number) > 1) {
                                            acc.push('...');
                                        }
                                        acc.push(page);
                                        return acc;
                                    }, [])
                                    .map((item, idx) => (
                                        item === '...' ? (
                                            <span key={`col-ellipsis-${idx}`} className="px-2 text-xs font-black text-slate-300">...</span>
                                        ) : (
                                            <button
                                                key={item}
                                                type="button"
                                                onClick={() => setDailyColCurrentPage(item as number)}
                                                className={`w-8 h-8 rounded-xl text-xs font-black transition-all ${
                                                    dailyColCurrentPage === item
                                                        ? 'bg-indigo-600 text-white shadow-xs'
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                                }`}
                                            >
                                                {item}
                                            </button>
                                        )
                                    ))}

                                <button
                                    type="button"
                                    onClick={() => setDailyColCurrentPage(prev => Math.min(totalDailyColPages, prev + 1))}
                                    disabled={dailyColCurrentPage === totalDailyColPages}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                >
                                    Next ›
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDailyColCurrentPage(totalDailyColPages)}
                                    disabled={dailyColCurrentPage === totalDailyColPages}
                                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                >
                                    Last »
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Bottom Payment Method Summary */}
                    <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60">
                        <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider mb-4">Payment Method Aggregated Totals</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {Object.entries(paymentMethodSummary).map(([method, total]) => (
                                <div key={method} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{method}</p>
                                    <p className="text-lg font-black text-emerald-600 mt-1">KSh {total.toLocaleString()}</p>
                                </div>
                            ))}
                            {Object.keys(paymentMethodSummary).length === 0 && (
                                <p className="text-xs text-slate-400 col-span-4 text-center font-medium">No payment methods to summarize.</p>
                            )}
                        </div>
                    </div>
                </div>
            );
        })()}

            {/* 2. Cash Book */}
            {ledgerSubTab === 'cash_book' && (() => {
                // Compute Cash Book entries only when Cash Book tab is active
                const allCashEntries = buildCashBookEntries(fyReceipts, fyExpenses, parseMoneyAmount);

                // Calculate bf balance before start of period
                let bfBalance = 0;
                allCashEntries.forEach(entry => {
                    if (!entry.date) return;
                    const entryDate = new Date(entry.date);
                    const now = new Date();
                    let isPrior = false;
                    if (cbPeriod === 'this_month') {
                        const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
                        isPrior = entryDate < startOfThisMonth;
                    } else if (cbPeriod === 'last_month') {
                        const startOfLastMonth = now.getMonth() === 0 
                            ? new Date(now.getFullYear() - 1, 11, 1) 
                            : new Date(now.getFullYear(), now.getMonth() - 1, 1);
                        isPrior = entryDate < startOfLastMonth;
                    } else if (cbPeriod === 'custom') {
                        const start = cbStartDate ? new Date(cbStartDate) : null;
                        if (start) {
                            isPrior = entryDate < start;
                        }
                    }
                    if (isPrior) {
                        bfBalance += entry.debit - entry.credit;
                    }
                });

                // Filter entries within chosen period
                const filteredCashEntries = allCashEntries.filter(entry => {
                    if (!entry.date) return true;
                    const entryDate = new Date(entry.date);
                    const now = new Date();
                    if (cbPeriod === 'this_month') {
                        return entryDate.getMonth() === now.getMonth() && entryDate.getFullYear() === now.getFullYear();
                    } else if (cbPeriod === 'last_month') {
                        const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
                        const year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
                        return entryDate.getMonth() === lastMonth && entryDate.getFullYear() === year;
                    } else if (cbPeriod === 'custom') {
                        const start = cbStartDate ? new Date(cbStartDate) : null;
                        const end = cbEndDate ? new Date(cbEndDate) : null;
                        if (start && entryDate < start) return false;
                        if (end && entryDate > end) return false;
                    }
                    return true;
                });

                // Compute itemized cash book list (latest first)
                let currentItemBal = bfBalance;
                const itemizedCashBook = filteredCashEntries.map(entry => {
                    currentItemBal += entry.debit - entry.credit;
                    return {
                        date: entry.date.split('T')[0] || '—',
                        particulars: entry.particulars,
                        ref: entry.ref,
                        debit: entry.debit,
                        credit: entry.credit,
                        method: entry.method,
                        balance: currentItemBal,
                    };
                }).reverse();

                // Group daily details for the Daily Cash Book
                const dailyGroups: Record<string, { date: string; debit: number; credit: number; receiptsList: any[]; expensesList: any[] }> = {};
                filteredCashEntries.forEach(entry => {
                    const dateStr = entry.date.split('T')[0] || '—';
                    if (!dailyGroups[dateStr]) {
                        dailyGroups[dateStr] = { date: dateStr, debit: 0, credit: 0, receiptsList: [], expensesList: [] };
                    }
                    const group = dailyGroups[dateStr];
                    group.debit += entry.debit;
                    group.credit += entry.credit;
                    if (entry.debit > 0) group.receiptsList.push(entry);
                    if (entry.credit > 0) group.expensesList.push(entry);
                });

                // Calculate daily running balances
                const sortedDays = Object.values(dailyGroups).sort((a, b) => a.date.localeCompare(b.date));
                let dailyRunning = bfBalance;
                const dailyCashBook = sortedDays.map(day => {
                    const bf = dailyRunning;
                    dailyRunning += day.debit - day.credit;
                    const cf = dailyRunning;

                    // Receipt numbers min/max range (clean numbers only without "REC", e.g. 1423 - 1430)
                    const cleanRcptNum = (val: string): string => {
                        if (!val || val === '—') return '';
                        return String(val).replace(/^(?:rec|rcpt|receipt)[-_\s:]*/i, '').trim();
                    };

                    const rcptNums = day.receiptsList
                        .map(r => cleanRcptNum(r.ref || r.receiptNumber || ''))
                        .filter(Boolean);

                    const sortedRcptList = [...rcptNums].sort((a, b) => {
                        const numA = parseInt(a, 10);
                        const numB = parseInt(b, 10);
                        if (!isNaN(numA) && !isNaN(numB)) {
                            return numA - numB;
                        }
                        return a.localeCompare(b, undefined, { numeric: true });
                    });

                    const minRcpt = sortedRcptList.length > 0 ? sortedRcptList[0] : '—';
                    const maxRcpt = sortedRcptList.length > 0 ? sortedRcptList[sortedRcptList.length - 1] : '—';
                    const receiptRange = day.debit > 0 && minRcpt !== '—'
                        ? (minRcpt === maxRcpt ? minRcpt : `${minRcpt} - ${maxRcpt}`)
                        : '—';

                    // Payment methods breakdown (Standardized: Bank Transfer | M-Pesa | Cheque | Cash)
                    const methods: Record<string, number> = {
                        'Bank Transfer': 0,
                        'M-Pesa': 0,
                        'Cheque': 0,
                        'Cash': 0
                    };
                    const customMethods: Record<string, number> = {};

                    day.receiptsList.forEach(r => {
                        const raw = String(r.method || r.paymentMethod || 'Cash').trim();
                        if (/bank|transfer|deposit|eft|rtgs/i.test(raw)) {
                            methods['Bank Transfer'] += (r.debit || 0);
                        } else if (/mpesa|m-pesa|paybill|till/i.test(raw)) {
                            methods['M-Pesa'] += (r.debit || 0);
                        } else if (/cheque|chq|check/i.test(raw)) {
                            methods['Cheque'] += (r.debit || 0);
                        } else if (/cash/i.test(raw)) {
                            methods['Cash'] += (r.debit || 0);
                        } else {
                            customMethods[raw] = (customMethods[raw] || 0) + (r.debit || 0);
                        }
                    });

                    const methodsBreakdown = [
                        { method: 'Bank Transfer', amount: methods['Bank Transfer'] },
                        { method: 'M-Pesa', amount: methods['M-Pesa'] },
                        { method: 'Cheque', amount: methods['Cheque'] },
                        { method: 'Cash', amount: methods['Cash'] },
                        ...Object.entries(customMethods).map(([m, val]) => ({ method: m, amount: val }))
                    ];

                    const activeMethodsBreakdown = methodsBreakdown.filter(mb => mb.amount > 0);

                    const methodSummary = activeMethodsBreakdown
                        .map(mb => `${mb.method}: KSh ${mb.amount.toLocaleString()}`)
                        .join(' · ');

                    return {
                        ...day,
                        bf,
                        cf,
                        minRcpt,
                        maxRcpt,
                        receiptRange,
                        methods,
                        methodsBreakdown,
                        activeMethodsBreakdown,
                        methodSummary
                    };
                }).reverse();
                const searchedDailyCashBook = dailyCashBook.filter(day => {
                    if (!cbSearch.trim()) return true;
                    const q = cbSearch.toLowerCase().trim();
                    if (day.date.toLowerCase().includes(q)) return true;
                    if (day.receiptRange && day.receiptRange.toLowerCase().includes(q)) return true;
                    if (day.minRcpt.toLowerCase().includes(q) || day.maxRcpt.toLowerCase().includes(q)) return true;
                    if (day.methodSummary && day.methodSummary.toLowerCase().includes(q)) return true;
                    if (day.receiptsList.some((r: any) => (r.particulars && r.particulars.toLowerCase().includes(q)) || (r.ref && r.ref.toLowerCase().includes(q)) || (r.method && r.method.toLowerCase().includes(q)))) return true;
                    if (day.expensesList.some((e: any) => (e.particulars && e.particulars.toLowerCase().includes(q)) || (e.ref && e.ref.toLowerCase().includes(q)))) return true;
                    return false;
                });

                const activeCbList = cbViewType === 'unified'
                    ? searchedDailyCashBook
                    : cbViewType === 'receipts'
                        ? searchedDailyCashBook.filter(d => d.debit > 0)
                        : searchedDailyCashBook.filter(d => d.credit > 0);

                const isCbAll = cbPerPage === 0;
                const totalCbRecords = activeCbList.length;
                const totalCbPages = isCbAll ? 1 : Math.ceil(totalCbRecords / cbPerPage) || 1;
                const paginatedCbList = isCbAll ? activeCbList : activeCbList.slice((cbCurrentPage - 1) * cbPerPage, cbCurrentPage * cbPerPage);

                const cbTotalDebit = activeCbList.reduce((acc: number, d: any) => acc + (Number(d.debit) || 0), 0);
                const cbTotalCredit = activeCbList.reduce((acc: number, d: any) => acc + (Number(d.credit) || 0), 0);
                const cbNetBalance = cbTotalDebit - cbTotalCredit;

                return (
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Cash Book Ledger</h3>
                                <p className="text-[10px] text-slate-400 font-medium">Double entry journal grouped by day with live Balance Brought Forward (bf)</p>
                            </div>
                            
                            {/* Actions */}
                            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (cbViewType === 'unified') {
                                            const headers = cbModesDisplay === 'columns'
                                                ? ['Date', 'Balance B/F', 'Receipt Range', 'Bank Transfer', 'M-Pesa', 'Cheque', 'Cash', 'Inflow (Dr)', 'Outflow (Cr)', 'Balance C/F']
                                                : ['Date', 'Balance B/F', 'Receipt Range', 'Payment Modes', 'Inflow (Dr)', 'Outflow (Cr)', 'Balance C/F'];
                                            const rows = activeCbList.map(d => cbModesDisplay === 'columns' ? [
                                                d.date,
                                                d.bf,
                                                d.receiptRange || '—',
                                                d.methods['Bank Transfer'] || 0,
                                                d.methods['M-Pesa'] || 0,
                                                d.methods['Cheque'] || 0,
                                                d.methods['Cash'] || 0,
                                                d.debit,
                                                d.credit,
                                                d.cf
                                            ] : [
                                                d.date,
                                                d.bf,
                                                d.receiptRange || '—',
                                                d.methodSummary || '—',
                                                d.debit,
                                                d.credit,
                                                d.cf
                                            ]);
                                            exportCSV(`cash_book_unified_${cbPeriod}`, headers, rows);
                                        } else if (cbViewType === 'receipts') {
                                            const headers = cbModesDisplay === 'columns'
                                                ? ['Date', 'Balance B/F', 'Receipt Range', 'Bank Transfer', 'M-Pesa', 'Cheque', 'Cash', 'Total Inflow (Dr)', 'Balance C/F']
                                                : ['Date', 'Balance B/F', 'Receipt Range', 'Payment Modes Summary', 'Total Inflow (Dr)', 'Balance C/F'];
                                            const rows = activeCbList.map(d => cbModesDisplay === 'columns' ? [
                                                d.date,
                                                d.bf,
                                                d.receiptRange || '—',
                                                d.methods['Bank Transfer'] || 0,
                                                d.methods['M-Pesa'] || 0,
                                                d.methods['Cheque'] || 0,
                                                d.methods['Cash'] || 0,
                                                d.debit,
                                                d.cf
                                            ] : [
                                                d.date,
                                                d.bf,
                                                d.receiptRange || '—',
                                                d.methodSummary || '—',
                                                d.debit,
                                                d.cf
                                            ]);
                                            exportCSV(`cash_book_receipts_debit_${cbPeriod}`, headers, rows);
                                        } else {
                                            const headers = ['Date', 'Balance B/F', 'Expenses Count', 'Total Outflow (Cr)', 'Balance C/F'];
                                            const rows = activeCbList.map(d => [
                                                d.date,
                                                d.bf,
                                                `${d.expensesList.length} expenses`,
                                                d.credit,
                                                d.cf
                                            ]);
                                            exportCSV(`cash_book_payments_credit_${cbPeriod}`, headers, rows);
                                        }
                                    }}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    📥 Export CSV
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `CASH BOOK REPORT (${cbPeriod.toUpperCase()})`,
                                            subtitle: `${institution.name} — Total Inflow: KSh ${cbTotalDebit.toLocaleString()} | Total Outflow: KSh ${cbTotalCredit.toLocaleString()} | Net Balance: KSh ${cbNetBalance.toLocaleString()}`,
                                            studentName: `General Cash Ledger (${activeCbList.length} Entries)`,
                                            admNo: `PERIOD: ${cbPeriod.toUpperCase()}`,
                                            className: `VIEW: ${cbViewType.toUpperCase()}`,
                                            invoiced: cbTotalDebit,
                                            paid: cbTotalCredit,
                                            balance: cbNetBalance,
                                            isCashBook: true,
                                            items: activeCbList.map((d: any) => ({
                                                name: d.date,
                                                receiptRange: d.receiptRange || '—',
                                                paymentModes: d.methodSummary || '—',
                                                bankTransfer: d.methods?.['Bank Transfer'] || 0,
                                                mpesa: d.methods?.['M-Pesa'] || 0,
                                                cheque: d.methods?.['Cheque'] || 0,
                                                cash: d.methods?.['Cash'] || 0,
                                                adm: d.receiptRange || '—',
                                                cls: `B/F: KSh ${Number(d.bf || 0).toLocaleString()}`,
                                                bf: d.bf,
                                                inv: d.debit,
                                                pd: d.credit,
                                                bal: d.cf
                                            }))
                                        });
                                    }}
                                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    👁️ On-Screen PDF Preview
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `CASH BOOK REPORT (${cbPeriod.toUpperCase()})`,
                                            subtitle: `${institution.name} — Total Inflow: KSh ${cbTotalDebit.toLocaleString()} | Total Outflow: KSh ${cbTotalCredit.toLocaleString()} | Net Balance: KSh ${cbNetBalance.toLocaleString()}`,
                                            studentName: `General Cash Ledger (${activeCbList.length} Entries)`,
                                            admNo: `PERIOD: ${cbPeriod.toUpperCase()}`,
                                            className: `VIEW: ${cbViewType.toUpperCase()}`,
                                            invoiced: cbTotalDebit,
                                            paid: cbTotalCredit,
                                            balance: cbNetBalance,
                                            isCashBook: true,
                                            items: activeCbList.map((d: any) => ({
                                                name: d.date,
                                                receiptRange: d.receiptRange || '—',
                                                paymentModes: d.methodSummary || '—',
                                                bankTransfer: d.methods?.['Bank Transfer'] || 0,
                                                mpesa: d.methods?.['M-Pesa'] || 0,
                                                cheque: d.methods?.['Cheque'] || 0,
                                                cash: d.methods?.['Cash'] || 0,
                                                adm: d.receiptRange || '—',
                                                cls: `B/F: KSh ${Number(d.bf || 0).toLocaleString()}`,
                                                bf: d.bf,
                                                inv: d.debit,
                                                pd: d.credit,
                                                bal: d.cf
                                            }))
                                        });
                                        setTimeout(() => printElementViaIframe('printable-pdf-pages-container'), 250);
                                    }}
                                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    🖨️ Print Cash Book
                                </button>
                            </div>
                        </div>

                        {/* Filters block */}
                        <div className="print:hidden bg-slate-50 dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Reporting Period</label>
                                    <select value={cbPeriod} onChange={e => { setCbPeriod(e.target.value as any); setCbCurrentPage(1); }} className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                                        <option value="all">All Time</option>
                                        <option value="this_month">This Month</option>
                                        <option value="last_month">Last Month</option>
                                        <option value="custom">Custom Date Range</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Ledger View</label>
                                    <select value={cbViewType} onChange={e => { setCbViewType(e.target.value as any); setCbCurrentPage(1); }} className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                                        <option value="unified">Unified Daily Summary</option>
                                        <option value="receipts">Receipts Cash Book (Debit Journal)</option>
                                        <option value="payments">Payments Cash Book (Credit Journal)</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Payment Modes Layout</label>
                                    <select value={cbModesDisplay} onChange={e => setCbModesDisplay(e.target.value as any)} className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                                        <option value="columns">Vertical Columns (Bank | M-Pesa | Cheque | Cash)</option>
                                        <option value="stacked">Single Column (Stacked Modes)</option>
                                    </select>
                                </div>

                                {/* Search Input */}
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Search Cash Book</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Search date (YYYY-MM-DD), receipt #, particular, mode..."
                                            value={cbSearch}
                                            onChange={e => {
                                                setCbSearch(e.target.value);
                                                setCbCurrentPage(1);
                                            }}
                                            className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                                        />
                                        {(cbPeriod !== 'all' || cbSearch || cbStartDate || cbEndDate) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCbPeriod('all');
                                                    setCbStartDate('');
                                                    setCbEndDate('');
                                                    setCbSearch('');
                                                    setCbCurrentPage(1);
                                                }}
                                                className="px-3 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {cbPeriod === 'custom' && (
                                <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                                    <div className="w-full sm:w-48 space-y-1.5">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Start Date</label>
                                        <input type="date" value={cbStartDate} onChange={e => { setCbStartDate(e.target.value); setCbCurrentPage(1); }} className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white" />
                                    </div>
                                    <div className="w-full sm:w-48 space-y-1.5">
                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">End Date</label>
                                        <input type="date" value={cbEndDate} onChange={e => { setCbEndDate(e.target.value); setCbCurrentPage(1); }} className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white" />
                                    </div>
                                </div>
                            )}

                            {/* Rows per page selector bar */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-500">
                                <p className="font-bold">
                                    Showing <span className="text-slate-900 dark:text-white font-black">{totalCbRecords === 0 ? 0 : (isCbAll ? 1 : (cbCurrentPage - 1) * cbPerPage + 1)}</span> to <span className="text-slate-900 dark:text-white font-black">{isCbAll ? totalCbRecords : Math.min(cbCurrentPage * cbPerPage, totalCbRecords)}</span> of <span className="text-slate-900 dark:text-white font-black">{totalCbRecords}</span> days
                                </p>

                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Rows per page:</span>
                                    {[10, 15, 25, 50, 100, 0].map(size => (
                                        <button
                                            key={size}
                                            type="button"
                                            onClick={() => {
                                                setCbPerPage(size);
                                                setCbCurrentPage(1);
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                                cbPerPage === size
                                                    ? 'bg-indigo-600 text-white shadow-xs'
                                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            {size === 0 ? 'All' : size}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Unified view */}
                        {cbViewType === 'unified' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr>
                                            {TH('Date')}
                                            {TH('Balance B/F')}
                                            {TH('Receipts Range')}
                                            {cbModesDisplay === 'columns' ? (
                                                <>
                                                    {TH('Bank Transfer')}
                                                    {TH('M-Pesa')}
                                                    {TH('Cheque')}
                                                    {TH('Cash')}
                                                </>
                                            ) : (
                                                TH('Payment Modes')
                                            )}
                                            {TH('Inflow (Dr)')}
                                            {TH('Outflow (Cr)')}
                                            {TH('Balance C/F')}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedCbList.map((day, idx) => {
                                            const isExpanded = expandedCbDates.includes(day.date);
                                            return (
                                                <React.Fragment key={idx}>
                                                    <tr 
                                                        onClick={() => setExpandedCbDates(prev => prev.includes(day.date) ? prev.filter(d => d !== day.date) : [...prev, day.date])}
                                                        className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors"
                                                    >
                                                        <TD cls="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 whitespace-nowrap">
                                                            <span className="print:hidden text-[9px] text-slate-400">{isExpanded ? '▼' : '▶'}</span>
                                                            {day.date}
                                                        </TD>
                                                        <TD cls="text-slate-500 font-bold whitespace-nowrap">KSh {day.bf.toLocaleString()}</TD>
                                                        <TD cls="text-xs font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                                            <span className="whitespace-nowrap">{day.receiptRange || '—'}</span>
                                                        </TD>
                                                        {cbModesDisplay === 'columns' ? (
                                                            <>
                                                                <TD cls="font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                                    {day.methods?.['Bank Transfer'] > 0 ? `KSh ${day.methods['Bank Transfer'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                                                    {day.methods?.['M-Pesa'] > 0 ? `KSh ${day.methods['M-Pesa'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                                                                    {day.methods?.['Cheque'] > 0 ? `KSh ${day.methods['Cheque'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                                                    {day.methods?.['Cash'] > 0 ? `KSh ${day.methods['Cash'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                            </>
                                                        ) : (
                                                            <TD cls="text-[11px] text-slate-600 dark:text-slate-400">
                                                                {day.debit > 0 && day.activeMethodsBreakdown && day.activeMethodsBreakdown.length > 0 ? (
                                                                    <div className="flex flex-col gap-1 py-0.5">
                                                                        {day.activeMethodsBreakdown.map((mb: any, mIdx: number) => (
                                                                            <div key={mIdx} className="flex items-center gap-1.5 whitespace-nowrap">
                                                                                <span className="font-semibold text-slate-600 dark:text-slate-400">{mb.method}:</span>
                                                                                <span className="font-bold text-slate-900 dark:text-white">KSh {mb.amount.toLocaleString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : '—'}
                                                            </TD>
                                                        )}
                                                        <TD cls="font-black text-emerald-600 whitespace-nowrap">{day.debit > 0 ? `KSh ${day.debit.toLocaleString()}` : '—'}</TD>
                                                        <TD cls="font-black text-rose-600 whitespace-nowrap">{day.credit > 0 ? `KSh ${day.credit.toLocaleString()}` : '—'}</TD>
                                                        <TD cls="font-black text-slate-900 dark:text-white whitespace-nowrap">KSh {day.cf.toLocaleString()}</TD>
                                                    </tr>
                                                    {isExpanded && (
                                                        <tr className="print:hidden bg-slate-50/50 dark:bg-slate-950/20">
                                                            <td colSpan={cbModesDisplay === 'columns' ? 10 : 7} className="p-4 border-b border-slate-100 dark:border-slate-800">
                                                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-4 space-y-4 shadow-sm text-left">
                                                                    {day.debit > 0 && (
                                                                        <div>
                                                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Itemized Inflows (Receipts)</p>
                                                                            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-2">
                                                                                {day.receiptsList.map((r: any, rIdx: number) => (
                                                                                    <div key={rIdx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                                                        <span>{r.particulars} ({r.ref}) · <span className="font-bold text-slate-500">{r.method}</span></span>
                                                                                        <span className="font-bold text-emerald-600">KSh {r.debit.toLocaleString()}</span>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    {day.credit > 0 && (
                                                                        <div>
                                                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Itemized Outflows (Expenses)</p>
                                                                            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-2">
                                                                                {day.expensesList.map((e: any, eIdx: number) => (
                                                                                    <div key={eIdx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                                                        <span>{e.particulars} ({e.ref})</span>
                                                                                        <span className="font-bold text-rose-600">KSh {e.credit.toLocaleString()}</span>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                        {paginatedCbList.length === 0 && (
                                            <tr>
                                                <td colSpan={cbModesDisplay === 'columns' ? 10 : 7} className="py-8 text-center text-slate-400 font-medium">No transactions recorded for this period.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Receipts Debit Journal View */}
                        {cbViewType === 'receipts' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr>
                                            {TH('Date')}
                                            {TH('Balance B/F')}
                                            {TH('Receipts Range')}
                                            {cbModesDisplay === 'columns' ? (
                                                <>
                                                    {TH('Bank Transfer')}
                                                    {TH('M-Pesa')}
                                                    {TH('Cheque')}
                                                    {TH('Cash')}
                                                </>
                                            ) : (
                                                TH('Payment Modes')
                                            )}
                                            {TH('Total Inflow (Dr)')}
                                            {TH('Balance C/F')}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedCbList.map((day, idx) => {
                                            const isExpanded = expandedCbDates.includes(day.date);
                                            return (
                                                <React.Fragment key={idx}>
                                                    <tr 
                                                        onClick={() => setExpandedCbDates(prev => prev.includes(day.date) ? prev.filter(d => d !== day.date) : [...prev, day.date])}
                                                        className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors"
                                                    >
                                                        <TD cls="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 whitespace-nowrap">
                                                            <span className="print:hidden text-[9px] text-slate-400">{isExpanded ? '▼' : '▶'}</span>
                                                            {day.date}
                                                        </TD>
                                                        <TD cls="text-slate-500 font-bold whitespace-nowrap">KSh {day.bf.toLocaleString()}</TD>
                                                        <TD cls="text-xs font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                                            <span className="whitespace-nowrap">{day.receiptRange || '—'}</span>
                                                        </TD>
                                                        {cbModesDisplay === 'columns' ? (
                                                            <>
                                                                <TD cls="font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                                    {day.methods?.['Bank Transfer'] > 0 ? `KSh ${day.methods['Bank Transfer'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                                                    {day.methods?.['M-Pesa'] > 0 ? `KSh ${day.methods['M-Pesa'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                                                                    {day.methods?.['Cheque'] > 0 ? `KSh ${day.methods['Cheque'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                                <TD cls="font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                                                    {day.methods?.['Cash'] > 0 ? `KSh ${day.methods['Cash'].toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                                </TD>
                                                            </>
                                                        ) : (
                                                            <TD cls="text-[11px] text-slate-600 dark:text-slate-400">
                                                                {day.activeMethodsBreakdown && day.activeMethodsBreakdown.length > 0 ? (
                                                                    <div className="flex flex-col gap-1 py-0.5">
                                                                        {day.activeMethodsBreakdown.map((mb: any, mIdx: number) => (
                                                                            <div key={mIdx} className="flex items-center gap-1.5 whitespace-nowrap">
                                                                                <span className="font-semibold text-slate-600 dark:text-slate-400">{mb.method}:</span>
                                                                                <span className="font-bold text-slate-900 dark:text-white">KSh {mb.amount.toLocaleString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : '—'}
                                                            </TD>
                                                        )}
                                                        <TD cls="font-black text-emerald-600 whitespace-nowrap">KSh {day.debit.toLocaleString()}</TD>
                                                        <TD cls="font-black text-slate-900 dark:text-white whitespace-nowrap">KSh {day.cf.toLocaleString()}</TD>
                                                    </tr>
                                                    {isExpanded && (
                                                        <tr className="print:hidden bg-slate-50/50 dark:bg-slate-950/20">
                                                            <td colSpan={cbModesDisplay === 'columns' ? 9 : 6} className="p-4 border-b border-slate-100 dark:border-slate-800">
                                                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-4 space-y-4 shadow-sm text-left">
                                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Itemized Inflows (Receipts)</p>
                                                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-2">
                                                                        {day.receiptsList.map((r: any, rIdx: number) => (
                                                                            <div key={rIdx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                                                <span>{r.particulars} ({r.ref}) · <span className="font-bold text-slate-500">{r.method}</span></span>
                                                                                <span className="font-bold text-emerald-600">KSh {r.debit.toLocaleString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                        {paginatedCbList.length === 0 && (
                                            <tr>
                                                <td colSpan={cbModesDisplay === 'columns' ? 9 : 6} className="py-8 text-center text-slate-400 font-medium">No receipts recorded for this period.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Payments Credit Journal View */}
                        {cbViewType === 'payments' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr>
                                            {TH('Date')}
                                            {TH('Balance B/F')}
                                            {TH('Payments / Expense Breakdown')}
                                            {TH('Total Outflow (Cr)')}
                                            {TH('Balance C/F')}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedCbList.map((day, idx) => {
                                            const isExpanded = expandedCbDates.includes(day.date);
                                            return (
                                                <React.Fragment key={idx}>
                                                    <tr 
                                                        onClick={() => setExpandedCbDates(prev => prev.includes(day.date) ? prev.filter(d => d !== day.date) : [...prev, day.date])}
                                                        className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors"
                                                    >
                                                        <TD cls="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                                            <span className="print:hidden text-[9px] text-slate-400">{isExpanded ? '▼' : '▶'}</span>
                                                            {day.date}
                                                        </TD>
                                                        <TD cls="text-slate-500 font-bold">KSh {day.bf.toLocaleString()}</TD>
                                                        <TD cls="text-[10px] text-slate-600 dark:text-slate-400">
                                                            <span className="font-semibold text-rose-600">{day.expensesList.length} expenses recorded</span>
                                                        </TD>
                                                        <TD cls="font-black text-rose-600">KSh {day.credit.toLocaleString()}</TD>
                                                        <TD cls="font-black text-slate-900 dark:text-white">KSh {day.cf.toLocaleString()}</TD>
                                                    </tr>
                                                    {isExpanded && (
                                                        <tr className="print:hidden bg-slate-50/50 dark:bg-slate-950/20">
                                                            <td colSpan={5} className="p-4 border-b border-slate-100 dark:border-slate-800">
                                                                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-4 space-y-4 shadow-sm text-left">
                                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Itemized Outflows (Expenses)</p>
                                                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-2">
                                                                        {day.expensesList.map((e: any, eIdx: number) => (
                                                                            <div key={eIdx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                                                <span>{e.particulars} ({e.ref})</span>
                                                                                <span className="font-bold text-rose-600">KSh {e.credit.toLocaleString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                        {paginatedCbList.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">No expenses recorded for this period.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Cash Book Pagination Bar */}
                        {!isCbAll && totalCbPages > 1 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                                <p className="text-xs text-slate-400 font-bold">
                                    Page <span className="text-slate-900 dark:text-white font-black">{cbCurrentPage}</span> of <span className="text-slate-900 dark:text-white font-black">{totalCbPages}</span>
                                </p>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setCbCurrentPage(1)}
                                        disabled={cbCurrentPage === 1}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        « First
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCbCurrentPage(prev => Math.max(1, prev - 1))}
                                        disabled={cbCurrentPage === 1}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        ‹ Prev
                                    </button>

                                    {Array.from({ length: totalCbPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalCbPages || Math.abs(p - cbCurrentPage) <= 2)
                                        .reduce<(number | string)[]>((acc, page, idx, arr) => {
                                            if (idx > 0 && (page as number) - (arr[idx - 1] as number) > 1) {
                                                acc.push('...');
                                            }
                                            acc.push(page);
                                            return acc;
                                        }, [])
                                        .map((item, idx) => (
                                            item === '...' ? (
                                                <span key={`cb-ellipsis-${idx}`} className="px-2 text-xs font-black text-slate-300">...</span>
                                            ) : (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    onClick={() => setCbCurrentPage(item as number)}
                                                    className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                                        cbCurrentPage === item
                                                            ? 'bg-indigo-600 text-white shadow-xs'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {item}
                                                </button>
                                            )
                                        ))}

                                    <button
                                        type="button"
                                        onClick={() => setCbCurrentPage(prev => Math.min(totalCbPages, prev + 1))}
                                        disabled={cbCurrentPage === totalCbPages}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Next ›
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCbCurrentPage(totalCbPages)}
                                        disabled={cbCurrentPage === totalCbPages}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Last »
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* 3. Fee Register */}
            {ledgerSubTab === 'fee_register' && (() => {
                const feeRegClasses = getAllDistinctClasses();
                const feeRegStreams = getAllDistinctStreams(feeRegClass);

                // 1. Filter students by selected class and stream
                const filteredFeeRegStudents = students.filter((s: any) => {
                    if (feeRegClass && feeRegClass !== 'All') {
                        const sClass = getStudentClassName(s);
                        if (sClass.toLowerCase() !== feeRegClass.toLowerCase()) return false;
                    }
                    if (feeRegStream && feeRegStream !== 'All') {
                        const sStream = getStudentStream(s);
                        if (sStream.toLowerCase() !== feeRegStream.toLowerCase()) return false;
                    }
                    return true;
                });

                const feeRegister = computeFeeRegisterRows(filteredFeeRegStudents, fyReceipts, fyInvoices, {
                    selectedReportFy,
                    semRanges,
                    getStudentAdmNumber,
                    getStudentClassName,
                    getStudentStream,
                });

                const searchedFeeRegister = feeRegister.filter(s => {
                    if (!feeRegSearch.trim()) return true;
                    const q = feeRegSearch.toLowerCase().trim();
                    return (s.name && s.name.toLowerCase().includes(q)) || 
                           (s.admissionNumber && s.admissionNumber.toLowerCase().includes(q)) || 
                           (s.class && s.class.toLowerCase().includes(q)) ||
                           (s.stream && s.stream.toLowerCase().includes(q));
                });

                const isFeeRegAll = feeRegPerPage === 0;
                const totalFeeRegRecords = searchedFeeRegister.length;
                const totalFeeRegPages = isFeeRegAll ? 1 : Math.ceil(totalFeeRegRecords / feeRegPerPage) || 1;
                const paginatedFeeRegister = isFeeRegAll ? searchedFeeRegister : searchedFeeRegister.slice((feeRegCurrentPage - 1) * feeRegPerPage, feeRegCurrentPage * feeRegPerPage);
                
                const totalBfSum = searchedFeeRegister.reduce((s, it) => s + it.bf, 0);
                const totalT1Sum = searchedFeeRegister.reduce((s, it) => s + it.t1Amount, 0);
                const totalT2Sum = searchedFeeRegister.reduce((s, it) => s + it.t2Amount, 0);
                const totalT3Sum = searchedFeeRegister.reduce((s, it) => s + it.t3Amount, 0);
                const totalPaidSum = searchedFeeRegister.reduce((s, it) => s + it.totalPaid, 0);
                const totalPrepaidSum = searchedFeeRegister.reduce((s, it) => s + it.prepaid, 0);
                const totalArrearsSum = searchedFeeRegister.reduce((s, it) => s + it.arrears, 0);

                return (
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Fee Register Summary</h3>
                                <p className="text-[10px] text-slate-400 font-medium">Term-by-term installment details, pre-payments, and outstanding arrears</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const headers = ['Name', 'Adm.No', 'Class', 'Stream', 'Amount Bf.', 'T1 Inst Count', 'T1 Amount', 'T2 Inst Count', 'T2 Amount', 'T3 Inst Count', 'T3 Amount', 'Total Paid', 'Prepaid', 'Arrears'];
                                        const rows = searchedFeeRegister.map(s => [
                                            s.name,
                                            s.admissionNumber,
                                            s.class,
                                            s.stream,
                                            s.bf,
                                            s.t1Count,
                                            s.t1Amount,
                                            s.t2Count,
                                            s.t2Amount,
                                            s.t3Count,
                                            s.t3Amount,
                                            s.totalPaid,
                                            s.prepaid,
                                            s.arrears
                                        ]);
                                        exportCSV(`fee_register_summary_${feeRegClass || 'all'}_${feeRegStream || 'all'}`, headers, rows);
                                    }}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    📥 Export CSV
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `FEE REGISTER AUDIT REPORT`,
                                            subtitle: `${institution.name} — Class: ${feeRegClass || 'All Classes'} | Stream: ${feeRegStream || 'All Streams'} (${searchedFeeRegister.length} Students)`,
                                            studentName: `Fee Register (${searchedFeeRegister.length} Students)`,
                                            admNo: `CLASS: ${feeRegClass || 'ALL'}`,
                                            className: `Stream: ${feeRegStream || 'All Streams'}`,
                                            invoiced: totalPaidSum + totalArrearsSum,
                                            paid: totalPaidSum,
                                            balance: totalArrearsSum,
                                            isFeeRegister: true,
                                            items: searchedFeeRegister.map((s: any) => ({
                                                name: s.name,
                                                adm: s.admissionNumber,
                                                bf: s.bf || 0,
                                                t1Count: s.t1Count || 0,
                                                t1Amount: s.t1Amount || 0,
                                                t2Count: s.t2Count || 0,
                                                t2Amount: s.t2Amount || 0,
                                                t3Count: s.t3Count || 0,
                                                t3Amount: s.t3Amount || 0,
                                                totalPaid: s.totalPaid || 0,
                                                prepaid: s.prepaid || 0,
                                                arrears: s.arrears || 0,
                                            }))
                                        } as any);
                                    }}
                                    className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    👥 On-Screen PDF Preview
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `FEE REGISTER AUDIT REPORT`,
                                            subtitle: `${institution.name} — Class: ${feeRegClass || 'All Classes'} | Stream: ${feeRegStream || 'All Streams'} (${searchedFeeRegister.length} Students)`,
                                            studentName: `Fee Register (${searchedFeeRegister.length} Students)`,
                                            admNo: `CLASS: ${feeRegClass || 'ALL'}`,
                                            className: `Stream: ${feeRegStream || 'All Streams'}`,
                                            invoiced: totalPaidSum + totalArrearsSum,
                                            paid: totalPaidSum,
                                            balance: totalArrearsSum,
                                            isFeeRegister: true,
                                            items: searchedFeeRegister.map((s: any) => ({
                                                name: s.name,
                                                adm: s.admissionNumber,
                                                bf: s.bf || 0,
                                                t1Count: s.t1Count || 0,
                                                t1Amount: s.t1Amount || 0,
                                                t2Count: s.t2Count || 0,
                                                t2Amount: s.t2Amount || 0,
                                                t3Count: s.t3Count || 0,
                                                t3Amount: s.t3Amount || 0,
                                                totalPaid: s.totalPaid || 0,
                                                prepaid: s.prepaid || 0,
                                                arrears: s.arrears || 0,
                                            }))
                                        } as any);
                                        setTimeout(() => printElementViaIframe('printable-pdf-pages-container'), 300);
                                    }}
                                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    🖨️ Print Report
                                </button>
                            </div>
                        </div>

                        {/* Filters block */}
                        <div className="print:hidden bg-slate-50 dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                                {/* Form / Class Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Class / Grade</label>
                                    <select 
                                        value={feeRegClass} 
                                        onChange={e => {
                                            setFeeRegClass(e.target.value);
                                            setFeeRegStream('All');
                                            setFeeRegCurrentPage(1);
                                        }} 
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                    >
                                        <option value="All">All Classes</option>
                                        {feeRegClasses.map(cls => (
                                            <option key={cls} value={cls}>{cls}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Stream Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Stream</label>
                                    <select 
                                        value={feeRegStream} 
                                        onChange={e => {
                                            setFeeRegStream(e.target.value);
                                            setFeeRegCurrentPage(1);
                                        }} 
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                    >
                                        <option value="All">All Streams</option>
                                        {feeRegStreams.map(st => (
                                            <option key={st} value={st}>{st}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Search Filter */}
                                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Search Register</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Search by student name, admission number, class, or stream..."
                                            value={feeRegSearch}
                                            onChange={e => {
                                                setFeeRegSearch(e.target.value);
                                                setFeeRegCurrentPage(1);
                                            }}
                                            className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                                        />
                                        {((feeRegClass !== '' && feeRegClass !== 'All') || (feeRegStream !== '' && feeRegStream !== 'All') || feeRegSearch) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setFeeRegClass('All');
                                                    setFeeRegStream('All');
                                                    setFeeRegSearch('');
                                                    setFeeRegCurrentPage(1);
                                                }}
                                                className="px-3 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Rows per page selector bar */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-500">
                                <p className="font-bold">
                                    Showing <span className="text-slate-900 dark:text-white font-black">{totalFeeRegRecords === 0 ? 0 : (isFeeRegAll ? 1 : (feeRegCurrentPage - 1) * feeRegPerPage + 1)}</span> to <span className="text-slate-900 dark:text-white font-black">{isFeeRegAll ? totalFeeRegRecords : Math.min(feeRegCurrentPage * feeRegPerPage, totalFeeRegRecords)}</span> of <span className="text-slate-900 dark:text-white font-black">{totalFeeRegRecords}</span> students
                                </p>

                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Rows per page:</span>
                                    {[15, 25, 50, 100, 0].map(size => (
                                        <button
                                            key={size}
                                            type="button"
                                            onClick={() => {
                                                setFeeRegPerPage(size);
                                                setFeeRegCurrentPage(1);
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                                feeRegPerPage === size
                                                    ? 'bg-indigo-600 text-white shadow-xs'
                                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            {size === 0 ? 'All' : size}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse border border-slate-100 dark:border-slate-800/40">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-950/50">
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap">Name</th>
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap">Adm.No</th>
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap text-right">Amount Bf.</th>
                                        <th colSpan={2} className="py-2 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-center">1st TERM INSTALLMENTS</th>
                                        <th colSpan={2} className="py-2 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-center">2nd TERM INSTALLMENTS</th>
                                        <th colSpan={2} className="py-2 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-center">3rd TERM INSTALLMENTS</th>
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap text-right">TOTAL</th>
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap text-right">PREPAID</th>
                                        <th rowSpan={2} className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap text-right">ARREARS</th>
                                    </tr>
                                    <tr className="bg-slate-50 dark:bg-slate-950/50">
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-center">No. Of. Inst.</th>
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-right">Term 1 Amount</th>
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-center">No. Of. Inst.</th>
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-right">Term 2 Amount</th>
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-center">No. Of. Inst.</th>
                                        <th className="py-2 px-2 font-bold text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-right">Term 3 Amount</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedFeeRegister.map((s, i) => (
                                        <tr key={i} className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 text-[11px]">
                                            <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-white border border-slate-50 dark:border-slate-800/40 whitespace-nowrap">
                                                <div>{s.name}</div>
                                                <div className="text-[9px] font-medium text-slate-400">
                                                    {s.class}{s.stream && s.stream !== '—' ? ` • ${s.stream}` : ''}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-500 border border-slate-50 dark:border-slate-800/40">{s.admissionNumber}</td>
                                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right font-medium">
                                                {s.bf > 0 ? `KSh ${s.bf.toLocaleString()}` : '0.00'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 border border-slate-50 dark:border-slate-800/40 text-center font-bold">
                                                {s.t1Count > 0 ? s.t1Count : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right font-medium">
                                                {s.t1Amount > 0 ? `KSh ${s.t1Amount.toLocaleString()}` : '0.00'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 border border-slate-50 dark:border-slate-800/40 text-center font-bold">
                                                {s.t2Count > 0 ? s.t2Count : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right font-medium">
                                                {s.t2Amount > 0 ? `KSh ${s.t2Amount.toLocaleString()}` : '0.00'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 border border-slate-50 dark:border-slate-800/40 text-center font-bold">
                                                {s.t3Count > 0 ? s.t3Count : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right font-medium">
                                                {s.t3Amount > 0 ? `KSh ${s.t3Amount.toLocaleString()}` : '0.00'}
                                            </td>
                                            <td className="py-2.5 px-3 font-black text-slate-900 dark:text-white border border-slate-50 dark:border-slate-800/40 text-right">
                                                KSh {s.totalPaid.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-3 font-black text-emerald-600 border border-slate-50 dark:border-slate-800/40 text-right">
                                                {s.prepaid > 0 ? `KSh ${s.prepaid.toLocaleString()}` : '0.00'}
                                            </td>
                                            <td className="py-2.5 px-3 font-black text-rose-600 border border-slate-50 dark:border-slate-800/40 text-right">
                                                {s.arrears > 0 ? `KSh ${s.arrears.toLocaleString()}` : '0.00'}
                                            </td>
                                        </tr>
                                    ))}

                                    {searchedFeeRegister.length > 0 && (
                                        <tr className="bg-slate-50 dark:bg-slate-950 font-black text-[11px] text-slate-900 dark:text-white border-t-2 border-slate-200 dark:border-slate-800">
                                            <td colSpan={2} className="py-3 px-3 text-right uppercase tracking-wider">TOTAL SUMMARY:</td>
                                            <td className="py-3 px-3 text-right">KSh {totalBfSum.toLocaleString()}</td>
                                            <td colSpan={2} className="py-3 px-3 text-right">KSh {totalT1Sum.toLocaleString()}</td>
                                            <td colSpan={2} className="py-3 px-3 text-right">KSh {totalT2Sum.toLocaleString()}</td>
                                            <td colSpan={2} className="py-3 px-3 text-right">KSh {totalT3Sum.toLocaleString()}</td>
                                            <td className="py-3 px-3 text-right">KSh {totalPaidSum.toLocaleString()}</td>
                                            <td className="py-3 px-3 text-right text-emerald-600">KSh {totalPrepaidSum.toLocaleString()}</td>
                                            <td className="py-3 px-3 text-right text-rose-600">KSh {totalArrearsSum.toLocaleString()}</td>
                                        </tr>
                                    )}

                                    {searchedFeeRegister.length === 0 && (
                                        <tr>
                                            <td colSpan={12} className="py-8 text-center text-slate-400 font-medium border border-slate-50 dark:border-slate-800/40">No fee payments registered matching criteria.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Fee Register Pagination Bar */}
                        {!isFeeRegAll && totalFeeRegPages > 1 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                                <p className="text-xs text-slate-400 font-bold">
                                    Page <span className="text-slate-900 dark:text-white font-black">{feeRegCurrentPage}</span> of <span className="text-slate-900 dark:text-white font-black">{totalFeeRegPages}</span>
                                </p>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setFeeRegCurrentPage(1)}
                                        disabled={feeRegCurrentPage === 1}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        « First
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFeeRegCurrentPage(prev => Math.max(1, prev - 1))}
                                        disabled={feeRegCurrentPage === 1}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        ‹ Prev
                                    </button>

                                    {Array.from({ length: totalFeeRegPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalFeeRegPages || Math.abs(p - feeRegCurrentPage) <= 2)
                                        .reduce<(number | string)[]>((acc, page, idx, arr) => {
                                            if (idx > 0 && (page as number) - (arr[idx - 1] as number) > 1) {
                                                acc.push('...');
                                            }
                                            acc.push(page);
                                            return acc;
                                        }, [])
                                        .map((item, idx) => (
                                            item === '...' ? (
                                                <span key={`fee-reg-ellipsis-${idx}`} className="px-2 text-xs font-black text-slate-300">...</span>
                                            ) : (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    onClick={() => setFeeRegCurrentPage(item as number)}
                                                    className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                                        feeRegCurrentPage === item
                                                            ? 'bg-indigo-600 text-white shadow-xs'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {item}
                                                </button>
                                            )
                                        ))}

                                    <button
                                        type="button"
                                        onClick={() => setFeeRegCurrentPage(prev => Math.min(totalFeeRegPages, prev + 1))}
                                        disabled={feeRegCurrentPage === totalFeeRegPages}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Next ›
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFeeRegCurrentPage(totalFeeRegPages)}
                                        disabled={feeRegCurrentPage === totalFeeRegPages}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Last »
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* 4. Cash Flow Statement */}
            {ledgerSubTab === 'cash_flow' && (() => {
                const {
                    totalInflows,
                    operatingOutflow,
                    investingOutflow,
                    financingOutflow,
                    operatingDetails,
                    investingDetails,
                    financingDetails,
                    netOperating,
                    netInvesting,
                    netFinancing,
                    netCashChange,
                } = computeCashFlowSummary(fyReceipts, fyExpenses);

                const SectionTitle = ({ title }: { title: string }) => (
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 dark:border-slate-800 pb-2 mb-3">{title}</h4>
                );

                const Row = ({ label, val, isBold = false, isSubtotal = false }: { label: string; val: number; isBold?: boolean; isSubtotal?: boolean }) => (
                    <div className={`flex justify-between py-2 text-xs ${isBold ? 'font-black text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'} ${isSubtotal ? 'border-t border-slate-200 dark:border-slate-700 mt-1 pt-2' : ''}`}>
                        <span>{label}</span>
                        <span className={val < 0 ? 'text-rose-600 font-bold' : val > 0 && isSubtotal ? 'text-emerald-600 font-bold' : ''}>
                            {val < 0 ? `(KSh ${Math.abs(val).toLocaleString()})` : `KSh ${val.toLocaleString()}`}
                        </span>
                    </div>
                );

                return (
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-6">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Statement of Cash Flows</h3>
                                <p className="text-[10px] text-slate-400 font-medium">Summarized cash inflows and outflows categorized by Operating, Investing, and Financing activities</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 print:hidden">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `STATEMENT OF CASH FLOWS`,
                                            subtitle: `${institution.name} — ${ledgerPeriodLabel}`,
                                            studentName: `Statement of Cash Flows`,
                                            admNo: `RECEIPTS: ${fyReceipts.length}`,
                                            className: `Net Cash Movement: KSh ${netCashChange.toLocaleString()}`,
                                            invoiced: totalInflows,
                                            paid: operatingOutflow + investingOutflow + financingOutflow,
                                            balance: netCashChange,
                                            isCashFlow: true,
                                            cashFlowData: {
                                                totalInflows,
                                                operatingOutflow,
                                                netOperating,
                                                investingOutflow,
                                                netInvesting,
                                                financingOutflow,
                                                netFinancing,
                                                netCashChange,
                                            },
                                            items: [{ id: 'cf_1' }],
                                        } as any);
                                    }}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer"
                                >
                                    👥 PDF Preview
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `STATEMENT OF CASH FLOWS`,
                                            subtitle: `${institution.name} — ${ledgerPeriodLabel}`,
                                            studentName: `Statement of Cash Flows`,
                                            admNo: `RECEIPTS: ${fyReceipts.length}`,
                                            className: `Net Cash Movement: KSh ${netCashChange.toLocaleString()}`,
                                            invoiced: totalInflows,
                                            paid: operatingOutflow + investingOutflow + financingOutflow,
                                            balance: netCashChange,
                                            isCashFlow: true,
                                            cashFlowData: {
                                                totalInflows,
                                                operatingOutflow,
                                                netOperating,
                                                investingOutflow,
                                                netInvesting,
                                                financingOutflow,
                                                netFinancing,
                                                netCashChange,
                                            },
                                            items: [{ id: 'cf_1' }],
                                        } as any);
                                        setTimeout(() => printElementViaIframe('printable-pdf-pages-container'), 300);
                                    }}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer"
                                >
                                    🖨️ Print Statement
                                </button>
                            </div>
                        </div>

                        <div className="max-w-2xl mx-auto space-y-8 bg-slate-50/50 dark:bg-slate-950/40 p-8 rounded-[2rem] border border-slate-100/80 dark:border-slate-800/30">
                            {/* Operating Activities */}
                            <div>
                                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2 mb-3">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">1. Cash Flows from Operating Activities</h4>
                                    <button onClick={() => setShowOpPreview(!showOpPreview)} className="print:hidden text-[9px] font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-800 transition-colors">
                                        {showOpPreview ? 'Hide Details' : 'Preview Details'}
                                    </button>
                                </div>
                                <Row label="Cash Inflow: Fee Collections" val={totalInflows} />
                                <Row label="Cash Outflow: Operating Expenses" val={-operatingOutflow} />
                                <Row label="Net Cash from Operating Activities" val={netOperating} isBold isSubtotal />

                                {showOpPreview && (
                                    <div className="print:hidden mt-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4 animate-in slide-in-from-top-2 duration-200">
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-2">Collections breakdown ({fyReceipts.length} items)</p>
                                            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                                                {fyReceipts.map((r: any, idx: number) => (
                                                    <div key={idx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                        <span>{r.createdAt?.split('T')[0] || r.paymentDate?.split('T')[0] || '—'} · {r.studentName || 'Student'} ({r.receiptNumber || r.id?.slice(-8)})</span>
                                                        <span className="font-bold text-emerald-600">KSh {r.amountPaid.toLocaleString()}</span>
                                                    </div>
                                                ))}
                                                {fyReceipts.length === 0 && <p className="text-[10px] text-slate-400">No collections found.</p>}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-2">Operating Expenses breakdown ({operatingDetails.length} items)</p>
                                            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                                                {operatingDetails.map((o, idx) => (
                                                    <div key={idx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                        <span>{o.date} · {o.desc}</span>
                                                        <span className="font-bold text-rose-600">KSh {o.amount.toLocaleString()}</span>
                                                    </div>
                                                ))}
                                                {operatingDetails.length === 0 && <p className="text-[10px] text-slate-400">No operating expenses found.</p>}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Investing Activities */}
                            <div>
                                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2 mb-3">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">2. Cash Flows from Investing Activities</h4>
                                    <button onClick={() => setShowInvPreview(!showInvPreview)} className="print:hidden text-[9px] font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-800 transition-colors">
                                        {showInvPreview ? 'Hide Details' : 'Preview Details'}
                                    </button>
                                </div>
                                <Row label="Cash Outflow: Asset Purchases & Capital Capex" val={-investingOutflow} />
                                <Row label="Net Cash used in Investing Activities" val={netInvesting} isBold isSubtotal />

                                {showInvPreview && (
                                    <div className="print:hidden mt-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4 animate-in slide-in-from-top-2 duration-200">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-2">Investing Expenses breakdown ({investingDetails.length} items)</p>
                                        <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                                            {investingDetails.map((inv, idx) => (
                                                <div key={idx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                    <span>{inv.date} · {inv.desc}</span>
                                                    <span className="font-bold text-rose-600">KSh {inv.amount.toLocaleString()}</span>
                                                </div>
                                            ))}
                                            {investingDetails.length === 0 && <p className="text-[10px] text-slate-400">No investing activities found.</p>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Financing Activities */}
                            <div>
                                <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-2 mb-3">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">3. Cash Flows from Financing Activities</h4>
                                    <button onClick={() => setShowFinPreview(!showFinPreview)} className="print:hidden text-[9px] font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-800 transition-colors">
                                        {showFinPreview ? 'Hide Details' : 'Preview Details'}
                                    </button>
                                </div>
                                <Row label="Cash Outflow: Finance Costs & Loans Repaid" val={-financingOutflow} />
                                <Row label="Net Cash used in Financing Activities" val={netFinancing} isBold isSubtotal />

                                {showFinPreview && (
                                    <div className="print:hidden mt-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4 animate-in slide-in-from-top-2 duration-200">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-2">Financing Expenses breakdown ({financingDetails.length} items)</p>
                                        <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                                            {financingDetails.map((fin, idx) => (
                                                <div key={idx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                    <span>{fin.date} · {fin.desc}</span>
                                                    <span className="font-bold text-rose-600">KSh {fin.amount.toLocaleString()}</span>
                                                </div>
                                            ))}
                                            {financingDetails.length === 0 && <p className="text-[10px] text-slate-400">No financing activities found.</p>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Summary block */}
                            <div className="border-t-2 border-dashed border-slate-200 dark:border-slate-700 pt-6 space-y-2">
                                <div className="flex justify-between font-black text-sm text-slate-950 dark:text-white">
                                    <span>Net Increase / (Decrease) in Cash</span>
                                    <span className={netCashChange < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                                        {netCashChange < 0 ? `(KSh ${Math.abs(netCashChange).toLocaleString()})` : `KSh ${netCashChange.toLocaleString()}`}
                                    </span>
                                </div>
                                <Row label="Cash at Beginning of Period" val={0} />
                                <div className="flex justify-between font-black text-base text-indigo-600 border-t border-indigo-100 dark:border-indigo-900/40 pt-3 mt-3">
                                    <span>Cash at End of Period</span>
                                    <span>KSh {netCashChange.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* 5. Fees Installments */}
            {ledgerSubTab === 'fee_installment' && (() => {
                const installmentClasses = getAllDistinctClasses();

                const filteredStudents = students.filter((s: any) => {
                    if (!installmentClass || installmentClass === 'All') return true;
                    const sClass = getStudentClassName(s);
                    return sClass.toLowerCase() === installmentClass.toLowerCase();
                });

                const studentInstallments = computeStudentInstallmentRows(filteredStudents, fyReceipts, fyInvoices, {
                    selectedReportFy,
                    getStudentAdmNumber,
                });

                // Search filter
                const searchedStudentInstallments = studentInstallments.filter(s => {
                    if (!installmentSearch.trim()) return true;
                    const q = installmentSearch.toLowerCase().trim();
                    return (s.name && s.name.toLowerCase().includes(q)) || 
                           (s.admissionNumber && s.admissionNumber.toLowerCase().includes(q));
                });

                const isInstallmentAll = installmentPerPage === 0;
                const totalInstallmentRecords = searchedStudentInstallments.length;
                const totalInstallmentPages = isInstallmentAll ? 1 : Math.ceil(totalInstallmentRecords / installmentPerPage) || 1;
                const paginatedStudentInstallments = isInstallmentAll ? searchedStudentInstallments : searchedStudentInstallments.slice((installmentCurrentPage - 1) * installmentPerPage, installmentCurrentPage * installmentPerPage);

                // Aggregated sums
                const totalExpectedSum = searchedStudentInstallments.reduce((sum, item) => sum + item.expectedFees, 0);
                const totalInstSums = Array(12).fill(0);
                for (let col = 0; col < 12; col++) {
                    totalInstSums[col] = searchedStudentInstallments.reduce((sum, item) => sum + item.installments[col], 0);
                }
                const totalPaidSum = searchedStudentInstallments.reduce((sum, item) => sum + item.totals, 0);
                const totalBalSum = searchedStudentInstallments.reduce((sum, item) => sum + item.balance, 0);
                const avgPctPaid = totalExpectedSum !== 0 ? Math.round((totalPaidSum / totalExpectedSum) * 100) : 0;

                const handleDownloadPDF = async () => {
                    const { jsPDF } = await import('jspdf');
                    const autoTableModule = await import('jspdf-autotable');
                    const autoTable = (autoTableModule as any).default || autoTableModule;

                    const doc = new jsPDF({
                        orientation: 'landscape',
                        unit: 'mm',
                        format: 'a4'
                    });

                    const instPageWidth = doc.internal.pageSize.getWidth();
                    let instHeaderY = 15;
                    const instLhImg = await loadLetterheadImageForPdf(resolvedFinanceLetterheadUrl);
                    if (instLhImg) {
                        const maxW = instPageWidth - 28;
                        const maxH = 22;
                        const ratio = Math.min(maxW / instLhImg.width, maxH / instLhImg.height);
                        const drawW = instLhImg.width * ratio;
                        const drawH = instLhImg.height * ratio;
                        const drawX = (instPageWidth - drawW) / 2;
                        doc.addImage(instLhImg.dataUrl, instLhImg.format, drawX, 8, drawW, drawH);
                        instHeaderY = 8 + drawH + 5;
                    } else {
                        doc.setFontSize(13);
                        doc.setFont('helvetica', 'bold');
                        doc.setTextColor(15, 23, 42);
                        doc.text(institution.name || 'ACADEMIC INSTITUTION', 14, 13);
                        instHeaderY = 20;
                    }

                    // Title Headers
                    doc.setFontSize(13);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(37, 99, 235);
                    doc.text('Fees Installments Summary', 14, instHeaderY);

                    doc.setFontSize(9);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(100, 116, 139);
                    doc.text(`Period: ${ledgerPeriodLabel}  |  Class: ${installmentClass}  |  Class Enrollment: ${filteredStudents.length}  |  Filtered: ${totalInstallmentRecords}`, 14, instHeaderY + 6);

                    const headers = [
                        ['Adm. No', 'Names', 'Expected Fees', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Totals', 'Balance', '% Paid']
                    ];

                    const rows = searchedStudentInstallments.map(s => [
                        s.admissionNumber,
                        s.name,
                        s.expectedFees.toLocaleString(),
                        ...s.installments.map(val => val > 0 ? val.toLocaleString() : '—'),
                        s.totals.toLocaleString(),
                        s.balance.toLocaleString(),
                        `${s.pctPaid}%`
                    ]);

                    // Push bottom summary
                    rows.push([
                        'TOTALS',
                        'SUMMARY',
                        totalExpectedSum.toLocaleString(),
                        ...totalInstSums.map(val => val > 0 ? val.toLocaleString() : '0'),
                        totalPaidSum.toLocaleString(),
                        totalBalSum.toLocaleString(),
                        `${avgPctPaid}%`
                    ]);

                    autoTable(doc, {
                        head: headers,
                        body: rows,
                        startY: instHeaderY + 10,
                        theme: 'grid',
                        styles: { fontSize: 7, cellPadding: 1.2 },
                        headStyles: { fillColor: [37, 99, 235], textColor: 255, halign: 'center' },
                        columnStyles: {
                            0: { halign: 'left', fontStyle: 'bold' },
                            1: { halign: 'left', fontStyle: 'bold' },
                            2: { halign: 'right' },
                            3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' },
                            6: { halign: 'right' }, 7: { halign: 'right' }, 8: { halign: 'right' },
                            9: { halign: 'right' }, 10: { halign: 'right' }, 11: { halign: 'right' },
                            12: { halign: 'right' }, 13: { halign: 'right' }, 14: { halign: 'right' },
                            15: { halign: 'right' }, 16: { halign: 'right' }, 17: { halign: 'right' },
                            18: { halign: 'center' }
                        },
                        didParseCell: (data: any) => {
                            if (data.row.index === rows.length - 1) {
                                data.cell.styles.fontStyle = 'bold';
                                data.cell.styles.fillColor = [241, 245, 249];
                            }
                        }
                    });

                    doc.save(`Fees_Installments_${installmentClass.replace(/\s+/g, '_')}.pdf`);
                };

                return (
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Fees Installments</h3>
                                <p className="text-[10px] text-slate-400 font-medium">Detailed 12-installment payment tracking per student</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const headers = ['Adm. No', 'Names', 'Expected Fees', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Totals', 'Balance', '% Paid'];
                                        const rows = searchedStudentInstallments.map(s => [
                                            s.admissionNumber,
                                            s.name,
                                            s.expectedFees,
                                            ...s.installments,
                                            s.totals,
                                            s.balance,
                                            `${s.pctPaid}%`
                                        ]);
                                        exportCSV(`fees_installments_${installmentClass || 'all'}`, headers, rows);
                                    }}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    📥 Export CSV
                                </button>
                                <button onClick={handleDownloadPDF} className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95">📥 Download PDF</button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `FEES INSTALLMENTS SUMMARY REPORT`,
                                            subtitle: `${institution.name} — Class: ${installmentClass} (${searchedStudentInstallments.length} Students)`,
                                            studentName: `Fees Installments (${searchedStudentInstallments.length} Students)`,
                                            admNo: `CLASS: ${installmentClass}`,
                                            className: `12-Installment Breakdown`,
                                            invoiced: totalExpectedSum,
                                            paid: totalPaidSum,
                                            balance: totalBalSum,
                                            isFeeInstallment: true,
                                            items: searchedStudentInstallments.map((s: any) => ({
                                                adm: s.admissionNumber,
                                                name: s.name,
                                                expectedFees: s.expectedFees || 0,
                                                installments: Array.isArray(s.installments) ? s.installments : Array(12).fill(0),
                                                totals: s.totals || 0,
                                                balance: s.balance || 0,
                                                pctPaid: s.pctPaid || 0,
                                            }))
                                        } as any);
                                    }}
                                    className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    👥 PDF Preview
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `FEES INSTALLMENTS SUMMARY REPORT`,
                                            subtitle: `${institution.name} — Class: ${installmentClass} (${searchedStudentInstallments.length} Students)`,
                                            studentName: `Fees Installments (${searchedStudentInstallments.length} Students)`,
                                            admNo: `CLASS: ${installmentClass}`,
                                            className: `12-Installment Breakdown`,
                                            invoiced: totalExpectedSum,
                                            paid: totalPaidSum,
                                            balance: totalBalSum,
                                            isFeeInstallment: true,
                                            items: searchedStudentInstallments.map((s: any) => ({
                                                adm: s.admissionNumber,
                                                name: s.name,
                                                expectedFees: s.expectedFees || 0,
                                                installments: Array.isArray(s.installments) ? s.installments : Array(12).fill(0),
                                                totals: s.totals || 0,
                                                balance: s.balance || 0,
                                                pctPaid: s.pctPaid || 0,
                                            }))
                                        } as any);
                                        setTimeout(() => printElementViaIframe('printable-pdf-pages-container'), 300);
                                    }}
                                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                >
                                    🖨️ Print
                                </button>
                            </div>
                        </div>

                        {/* Filters block */}
                        <div className="print:hidden bg-slate-50 dark:bg-slate-950 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                                {/* Class Filter */}
                                <div className="space-y-1.5">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Class / Grade</label>
                                    <select 
                                        value={installmentClass} 
                                        onChange={e => {
                                            setInstallmentClass(e.target.value);
                                            setInstallmentCurrentPage(1);
                                        }} 
                                        className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                    >
                                        <option value="All">All Classes</option>
                                        {installmentClasses.map(cls => (
                                            <option key={cls} value={cls}>{cls}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Search Filter */}
                                <div className="space-y-1.5 lg:col-span-3">
                                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Search Students</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Search by student name or admission number..."
                                            value={installmentSearch}
                                            onChange={e => {
                                                setInstallmentSearch(e.target.value);
                                                setInstallmentCurrentPage(1);
                                            }}
                                            className="w-full py-2 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                                        />
                                        {(installmentClass !== '' && installmentClass !== 'All' || installmentSearch) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setInstallmentClass('All');
                                                    setInstallmentSearch('');
                                                    setInstallmentCurrentPage(1);
                                                }}
                                                className="px-3 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Rows per page selector bar */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-500">
                                <p className="font-bold">
                                    Showing <span className="text-slate-900 dark:text-white font-black">{totalInstallmentRecords === 0 ? 0 : (isInstallmentAll ? 1 : (installmentCurrentPage - 1) * installmentPerPage + 1)}</span> to <span className="text-slate-900 dark:text-white font-black">{isInstallmentAll ? totalInstallmentRecords : Math.min(installmentCurrentPage * installmentPerPage, totalInstallmentRecords)}</span> of <span className="text-slate-900 dark:text-white font-black">{totalInstallmentRecords}</span> students
                                </p>

                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Rows per page:</span>
                                    {[15, 25, 50, 100, 0].map(size => (
                                        <button
                                            key={size}
                                            type="button"
                                            onClick={() => {
                                                setInstallmentPerPage(size);
                                                setInstallmentCurrentPage(1);
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                                installmentPerPage === size
                                                    ? 'bg-indigo-600 text-white shadow-xs'
                                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            {size === 0 ? 'All' : size}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse border border-slate-100 dark:border-slate-800/40">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-950/50">
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap">Adm. No</th>
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 whitespace-nowrap">Names</th>
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-right whitespace-nowrap">Expected Fees</th>
                                        <th colSpan={12} className="py-1.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-center">All Installments Since the Beginning of the Year</th>
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-right whitespace-nowrap">Totals</th>
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-right whitespace-nowrap">Balance</th>
                                        <th rowSpan={2} className="py-2.5 px-3 font-black text-slate-400 uppercase tracking-widest text-[9px] border border-slate-100 dark:border-slate-800/60 text-center whitespace-nowrap">% Paid</th>
                                    </tr>
                                    <tr className="bg-slate-50 dark:bg-slate-950/50">
                                        {Array.from({ length: 12 }).map((_, colIdx) => (
                                            <th key={colIdx} className="py-1.5 px-1.5 font-black text-slate-400 text-[8px] uppercase border border-slate-100 dark:border-slate-800/60 text-center">{colIdx + 1}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedStudentInstallments.map((s, i) => {
                                        const isExpanded = expandedInstallmentStudentIds.includes(s.id);
                                        return (
                                            <React.Fragment key={i}>
                                                <tr 
                                                    onClick={() => setExpandedInstallmentStudentIds(prev => prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id])}
                                                    className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors text-[11px]"
                                                >
                                                    <td className="py-2 px-3 text-slate-500 border border-slate-50 dark:border-slate-800/40">{s.admissionNumber}</td>
                                                    <td className="py-2 px-3 font-bold text-slate-800 dark:text-white border border-slate-50 dark:border-slate-800/40 whitespace-nowrap flex items-center gap-1.5">
                                                        <span className="print:hidden text-[9px] text-slate-400">{isExpanded ? '▼' : '▶'}</span>
                                                        {s.name}
                                                    </td>
                                                    <td className="py-2 px-3 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right font-medium">
                                                        {s.expectedFees !== 0 ? `KSh ${s.expectedFees.toLocaleString()}` : '0.00'}
                                                    </td>
                                                    {s.installments.map((val, colIdx) => (
                                                        <td key={colIdx} className="py-2 px-1.5 text-slate-700 dark:text-slate-300 border border-slate-50 dark:border-slate-800/40 text-right">
                                                            {val > 0 ? `KSh ${val.toLocaleString()}` : '—'}
                                                        </td>
                                                    ))}
                                                    <td className="py-2 px-3 font-bold text-slate-900 dark:text-white border border-slate-50 dark:border-slate-800/40 text-right">
                                                        {s.totals > 0 ? `KSh ${s.totals.toLocaleString()}` : '0.00'}
                                                    </td>
                                                    <td className={`py-2 px-3 font-bold border border-slate-50 dark:border-slate-800/40 text-right ${s.balance < 0 ? 'text-emerald-600' : s.balance > 0 ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                                                        {s.balance !== 0 ? `KSh ${s.balance.toLocaleString()}` : '0.00'}
                                                    </td>
                                                    <td className="py-2 px-3 font-black border border-slate-50 dark:border-slate-800/40 text-center text-slate-700 dark:text-slate-300">
                                                        {s.pctPaid}%
                                                    </td>
                                                </tr>
                                                {isExpanded && (
                                                    <tr className="print:hidden bg-slate-50/50 dark:bg-slate-950/20">
                                                        <td colSpan={18} className="p-4 border-b border-slate-100 dark:border-slate-800">
                                                            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800/80 p-4 space-y-4 shadow-sm text-left">
                                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Itemized Payments History ({s.receipts.length} transactions)</p>
                                                                {s.receipts.length > 0 ? (
                                                                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-2">
                                                                        {s.receipts.map((r: any, rIdx: number) => (
                                                                            <div key={rIdx} className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400 border-b border-slate-50 dark:border-slate-800/40 pb-1">
                                                                                <span>Installment {rIdx + 1}: Receipt {r.receiptNumber || r.id?.slice(-8)} · Paid on {r.paymentDate?.split('T')[0] || '—'} via <span className="font-bold text-slate-500">{r.paymentMethod || 'Cash'}</span></span>
                                                                                <span className="font-bold text-emerald-600">KSh {r.amountPaid?.toLocaleString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <p className="text-xs text-slate-400 font-medium">No installment receipts recorded for this student.</p>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}

                                    {searchedStudentInstallments.length > 0 && (
                                        <tr className="bg-slate-50 dark:bg-slate-950 font-black text-[11px] text-slate-900 dark:text-white border-t-2 border-slate-200 dark:border-slate-800">
                                            <td colSpan={2} className="py-2.5 px-3 text-right uppercase tracking-wider">TOTAL SUMMARY:</td>
                                            <td className="py-2.5 px-3 text-right">KSh {totalExpectedSum.toLocaleString()}</td>
                                            {totalInstSums.map((val, colIdx) => (
                                                <td key={colIdx} className="py-2.5 px-1.5 text-right">
                                                    {val > 0 ? `KSh ${val.toLocaleString()}` : '0.00'}
                                                </td>
                                            ))}
                                            <td className="py-2.5 px-3 text-right">KSh {totalPaidSum.toLocaleString()}</td>
                                            <td className="py-2.5 px-3 text-right">KSh {totalBalSum.toLocaleString()}</td>
                                            <td className="py-2.5 px-3 text-center">{avgPctPaid}%</td>
                                        </tr>
                                    )}

                                    {searchedStudentInstallments.length === 0 && (
                                        <tr>
                                            <td colSpan={18} className="py-8 text-center text-slate-400 font-medium border border-slate-50 dark:border-slate-800/40">No records found matching criteria.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Fees Installments Pagination Bar */}
                        {!isInstallmentAll && totalInstallmentPages > 1 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                                <p className="text-xs text-slate-400 font-bold">
                                    Page <span className="text-slate-900 dark:text-white font-black">{installmentCurrentPage}</span> of <span className="text-slate-900 dark:text-white font-black">{totalInstallmentPages}</span>
                                </p>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setInstallmentCurrentPage(1)}
                                        disabled={installmentCurrentPage === 1}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        « First
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setInstallmentCurrentPage(prev => Math.max(1, prev - 1))}
                                        disabled={installmentCurrentPage === 1}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        ‹ Prev
                                    </button>

                                    {Array.from({ length: totalInstallmentPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalInstallmentPages || Math.abs(p - installmentCurrentPage) <= 2)
                                        .reduce<(number | string)[]>((acc, page, idx, arr) => {
                                            if (idx > 0 && (page as number) - (arr[idx - 1] as number) > 1) {
                                                acc.push('...');
                                            }
                                            acc.push(page);
                                            return acc;
                                        }, [])
                                        .map((item, idx) => (
                                            item === '...' ? (
                                                <span key={`inst-ellipsis-${idx}`} className="px-2 text-xs font-black text-slate-300">...</span>
                                            ) : (
                                                <button
                                                    key={item}
                                                    type="button"
                                                    onClick={() => setInstallmentCurrentPage(item as number)}
                                                    className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                                        installmentCurrentPage === item
                                                            ? 'bg-indigo-600 text-white shadow-xs'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {item}
                                                </button>
                                            )
                                        ))}

                                    <button
                                        type="button"
                                        onClick={() => setInstallmentCurrentPage(prev => Math.min(totalInstallmentPages, prev + 1))}
                                        disabled={installmentCurrentPage === totalInstallmentPages}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Next ›
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setInstallmentCurrentPage(totalInstallmentPages)}
                                        disabled={installmentCurrentPage === totalInstallmentPages}
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Last »
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}

            </div>
        </div>
    );
};
