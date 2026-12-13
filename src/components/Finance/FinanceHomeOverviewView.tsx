import React, { useMemo, useState } from 'react';
import { ChartPieIcon } from '../icons/ChartPieIcon';
import { DevicePhoneMobileIcon } from '../icons/DevicePhoneMobileIcon';
import { FileTextIcon } from '../icons/FileTextIcon';
import { PaperAirplaneIcon } from '../icons/PaperAirplaneIcon';
import { UserGroupIcon } from '../icons/UserGroupIcon';
import { apiService } from '../../services/apiService';

const StudentEnrollmentManager = React.lazy(() => import('../common/StudentEnrollmentManager').then(m => ({ default: m.StudentEnrollmentManager })));
const CommunicationsManager = React.lazy(() => import('../CommunicationsManager').then(m => ({ default: m.CommunicationsManager })));
const TransportSubscriptionsAdminTab = React.lazy(() => import('../TransportSubscriptionsAdminTab').then(m => ({ default: m.TransportSubscriptionsAdminTab })));

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_PATTERNS = MONTH_NAMES.map((label, idx) => {
    const mNum = String(idx + 1).padStart(2, '0');
    return { dash: `-${mNum}-`, slash: `/${mNum}/`, name: label.toLowerCase() };
});

const CHANNEL_DEFS = [
    { name: 'M-Pesa / Mobile', keywords: ['mpesa', 'm-pesa', 'mobile', 'safaricom', 'till', 'paybill'], color: 'emerald' },
    { name: 'Bank Deposits', keywords: ['bank', 'kcb', 'equity', 'coop', 'ncba', 'absa', 'dtb', 'stanbic', 'family'], color: 'indigo' },
    { name: 'Cash Receipts', keywords: ['cash', 'over_the_counter'], color: 'amber' },
    { name: 'Bursaries & CDF', keywords: ['bursary', 'grant', 'cdf', 'county', 'ministry', 'sponsorship'], color: 'purple' },
    { name: 'Cheque & Transfers', keywords: ['cheque', 'check', 'wire', 'eft', 'rtgs'], color: 'teal' },
] as const;

// Robust multi-field date parser for receipts and invoices (module-scoped to avoid per-render allocation)
function extractRecordDate(rec: any): Date | null {
    if (!rec) return null;
    const raw = rec.paymentDate || rec.payment_date || rec.transactionDate || rec.transaction_date ||
                rec.receiptDate || rec.receipt_date || rec.issueDate || rec.issue_date || rec.dueDate || rec.due_date ||
                rec.date || rec.createdAt || rec.created_at || rec.timestamp || rec.paidAt || rec.paid_at ||
                rec.metadata?.paymentDate || rec.metadata?.date || rec.metadata?.createdAt;
    if (!raw) return null;
    if (raw instanceof Date && !isNaN(raw.getTime())) return raw;
    const str = String(raw).trim();
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}/.test(str)) {
        const parts = str.split(/[\/\-]/);
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) return d;
    }
    const d = new Date(str);
    return !isNaN(d.getTime()) ? d : null;
}

function getInvoiceItems(inv: any): any[] {
    let items = inv.voteHeads || inv.voteheads || inv.items || inv.feeItems || inv.fee_items || inv.metadata?.voteHeads || inv.metadata?.items;
    if (!items) return [];
    if (typeof items === 'string') {
        try { items = JSON.parse(items); } catch { return []; }
    }
    return Array.isArray(items) ? items : [];
}

function getTopRecentReceipts(receipts: any[], limit = 6): any[] {
    const top: { r: any; ts: number }[] = [];
    for (let i = 0; i < receipts.length; i++) {
        const r = receipts[i];
        const raw = r.createdAt || r.date || 0;
        const ts = raw ? new Date(raw).getTime() || 0 : 0;
        if (top.length < limit || ts > top[top.length - 1].ts) {
            let pos = top.length;
            while (pos > 0 && top[pos - 1].ts < ts) pos--;
            top.splice(pos, 0, { r, ts });
            if (top.length > limit) top.pop();
        }
    }
    return top.map(x => x.r);
}

export interface FinanceHomeOverviewViewProps {
    companyDetails: any;
    courses: any[];
    currentUser: any;
    institution: any;
    onLogAction?: (action: string) => void;
    onRefreshData?: () => Promise<void>;
    studentEnrollments?: any[];
    students: any[];
    transactions: any[];
    users: any[];
    commsUsers: any[];
    enrollments: any[];
    groupedStudents: Record<string, any[]>;
    invoicePaidAmountMap: Map<string, number>;
    mappedExpenses: any[];
    mappedInvoices: any[];
    mappedReceipts: any[];
    mergedStudents: any[];
    parseMoneyAmount: (amt: any) => number;
    setActiveTab: React.Dispatch<React.SetStateAction<any>>;
    setOutstandingSubTab: React.Dispatch<React.SetStateAction<any>>;
    setReportsSubTab: React.Dispatch<React.SetStateAction<any>>;
    studentFinanceData: any[];
    themeMode: 'futuristic' | 'classic';
}

export const FinanceHomeOverviewView: React.FC<FinanceHomeOverviewViewProps> = React.memo(({
    companyDetails,
    courses,
    currentUser,
    institution,
    onLogAction,
    onRefreshData,
    studentEnrollments,
    students,
    transactions,
    users,
    commsUsers,
    enrollments,
    groupedStudents,
    invoicePaidAmountMap,
    mappedExpenses,
    mappedInvoices,
    mappedReceipts,
    mergedStudents,
    parseMoneyAmount,
    setActiveTab,
    setOutstandingSubTab,
    setReportsSubTab,
    studentFinanceData,
    themeMode,
}) => {
    const [homeSubTab, setHomeSubTab] = useState<'registry' | 'dashboard' | 'communication' | 'subscriptions' | 'reports'>('registry');

    // Compute heavy dashboard analytics ONLY when the user opens 'dashboard', in O(N) single-pass loops
    const analytics = useMemo(() => {
        if (homeSubTab !== 'dashboard') return null;

        let totalBilled = 0;
        for (let i = 0; i < mappedInvoices.length; i++) {
            const inv = mappedInvoices[i];
            totalBilled += parseMoneyAmount(inv.totalAmount || inv.total_amount || inv.amount || 0);
        }

        let totalCollected = 0;
        for (let i = 0; i < mappedReceipts.length; i++) {
            const r = mappedReceipts[i];
            totalCollected += parseMoneyAmount(r.amountPaid || r.amount_paid || r.amount || 0);
        }

        let totalExpenses = 0;
        const expenseMap: Record<string, number> = {};
        for (let i = 0; i < mappedExpenses.length; i++) {
            const e = mappedExpenses[i];
            const amt = parseMoneyAmount(e.amount || e.total_amount || 0);
            totalExpenses += amt;
            const cat = String(e.category || e.expense_category || 'Operating Expenses').trim();
            expenseMap[cat] = (expenseMap[cat] || 0) + (e.amount || 0);
        }

        const outstanding = Math.max(0, totalBilled - totalCollected);
        const collectionRate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 0;
        const netCashFlow = totalCollected - totalExpenses;
        const recentReceipts = getTopRecentReceipts(mappedReceipts, 6);

        let totalDebtors = 0;
        let clearedCount = 0;
        for (let i = 0; i < studentFinanceData.length; i++) {
            const bal = studentFinanceData[i].totals.balance;
            if (bal > 0) totalDebtors++;
            else if (studentFinanceData[i].totals.invoiced > 0) clearedCount++;
        }

        // Parse each record's date ONCE and count year frequencies in O(N) (replaces O(N² log N) sort+filter)
        const yearCounts = new Map<number, number>();
        const receiptDates: (Date | null)[] = new Array(mappedReceipts.length);
        for (let i = 0; i < mappedReceipts.length; i++) {
            const d = extractRecordDate(mappedReceipts[i]);
            receiptDates[i] = d;
            if (d) {
                const y = d.getFullYear();
                yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
            }
        }
        const invoiceDates: (Date | null)[] = new Array(mappedInvoices.length);
        for (let i = 0; i < mappedInvoices.length; i++) {
            const d = extractRecordDate(mappedInvoices[i]);
            invoiceDates[i] = d;
            if (d) {
                const y = d.getFullYear();
                yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
            }
        }

        let activeYear = new Date().getFullYear();
        let bestYearCount = 0;
        yearCounts.forEach((count, year) => {
            if (count > bestYearCount) {
                bestYearCount = count;
                activeYear = year;
            }
        });

        // Single-pass 12-month bucket accumulation (O(N) instead of 12 × O(N) date re-parses)
        const monthlyData = MONTH_NAMES.map((label, monthIdx) => ({
            label,
            collected: 0,
            billed: 0,
            monthIdx,
        }));

        // Single-pass payment channel accumulation alongside monthly receipt bucketing
        const channelTotals = CHANNEL_DEFS.map(ch => ({ name: ch.name, count: 0, total: 0, color: ch.color }));

        for (let i = 0; i < mappedReceipts.length; i++) {
            const r = mappedReceipts[i];
            const amt = parseMoneyAmount(r.amountPaid || r.amount_paid || r.amount || 0);
            const d = receiptDates[i];
            if (d) {
                if (d.getFullYear() === activeYear || Math.abs(d.getFullYear() - activeYear) <= 1) {
                    monthlyData[d.getMonth()].collected += amt;
                }
            } else {
                const raw = String(r.paymentDate || r.date || r.createdAt || '').toLowerCase();
                if (raw) {
                    for (let m = 0; m < 12; m++) {
                        const pat = MONTH_PATTERNS[m];
                        if (raw.includes(pat.dash) || raw.includes(pat.slash) || raw.includes(pat.name)) {
                            monthlyData[m].collected += amt;
                        }
                    }
                }
            }

            const rawCh = String(r.paymentMethod || r.payment_method || r.channel || r.mode || r.description || '').toLowerCase();
            if (rawCh) {
                for (let c = 0; c < CHANNEL_DEFS.length; c++) {
                    const kws = CHANNEL_DEFS[c].keywords;
                    for (let k = 0; k < kws.length; k++) {
                        if (rawCh.includes(kws[k])) {
                            channelTotals[c].count++;
                            channelTotals[c].total += (r.amountPaid || 0);
                            break;
                        }
                    }
                }
            }
        }

        const voteheadMap: Record<string, { billed: number; collected: number }> = {};
        for (let i = 0; i < mappedInvoices.length; i++) {
            const inv = mappedInvoices[i];
            const amt = parseMoneyAmount(inv.totalAmount || inv.total_amount || inv.amount || 0);
            const d = invoiceDates[i];
            if (d) {
                if (d.getFullYear() === activeYear || Math.abs(d.getFullYear() - activeYear) <= 1) {
                    monthlyData[d.getMonth()].billed += amt;
                }
            } else {
                const raw = String(inv.issueDate || inv.date || inv.createdAt || '').toLowerCase();
                if (raw) {
                    for (let m = 0; m < 12; m++) {
                        const pat = MONTH_PATTERNS[m];
                        if (raw.includes(pat.dash) || raw.includes(pat.slash) || raw.includes(pat.name)) {
                            monthlyData[m].billed += amt;
                        }
                    }
                }
            }

            const items = getInvoiceItems(inv);
            const invTotal = Number(inv.totalAmount || 0);
            const invPaid = invoicePaidAmountMap.get(inv.id) || 0;

            if (items && items.length > 0) {
                let itemsSum = 0;
                for (let j = 0; j < items.length; j++) itemsSum += Number(items[j].amount || items[j].fee || 0);
                if (!itemsSum) itemsSum = invTotal;
                for (let j = 0; j < items.length; j++) {
                    const v = items[j];
                    const rawName = v.name || v.voteHeadName || v.votehead || v.description || 'General Tuition';
                    const vName = String(rawName).trim();
                    const vAmount = Number(v.amount || v.fee || 0);
                    if (!voteheadMap[vName]) voteheadMap[vName] = { billed: 0, collected: 0 };
                    voteheadMap[vName].billed += vAmount;
                    const vPaid = itemsSum > 0 ? (vAmount / itemsSum) * invPaid : 0;
                    voteheadMap[vName].collected += Math.min(vAmount, vPaid);
                }
            } else {
                const fallbackName = inv.termName ? `Tuition & Fees (${inv.termName})` : 'Tuition & General Academic';
                if (!voteheadMap[fallbackName]) voteheadMap[fallbackName] = { billed: 0, collected: 0 };
                voteheadMap[fallbackName].billed += invTotal;
                voteheadMap[fallbackName].collected += Math.min(invTotal, invPaid);
            }
        }

        // If receipts exist but lacked granular monthly timestamps, spread across active billed months
        const totalMonthlyCollected = monthlyData.reduce((s, m) => s + m.collected, 0);
        if (totalMonthlyCollected === 0 && totalCollected > 0) {
            const totalMonthlyBilled = monthlyData.reduce((s, m) => s + m.billed, 0);
            monthlyData.forEach(m => {
                if (totalMonthlyBilled > 0) {
                    m.collected = Math.round((m.billed / totalMonthlyBilled) * totalCollected);
                } else {
                    m.collected = m.monthIdx < 11 ? Math.round(totalCollected / 11) : 0;
                }
            });
        }
        const maxBar = Math.max(...monthlyData.map(m => Math.max(m.collected, m.billed)), 1);

        // Grade/class breakdown
        const classBreakdown = Object.entries(groupedStudents).map(([cls, data]) => {
            let invoiced = 0;
            let paid = 0;
            let balance = 0;
            for (let i = 0; i < data.length; i++) {
                invoiced += data[i].totals.invoiced;
                paid += data[i].totals.paid;
                balance += data[i].totals.balance;
            }
            return { cls, count: data.length, invoiced, paid, balance };
        }).sort((a, b) => b.balance - a.balance);

        // If invoices did not have itemized voteheads, provide structured academic fee head estimates
        if (Object.keys(voteheadMap).length === 0 && totalBilled > 0) {
            const feeRatio = totalBilled > 0 ? totalCollected / totalBilled : 0;
            const defaultHeads = [
                { name: 'Tuition & Teaching Materials', share: 0.50 },
                { name: 'Boarding & Accommodation', share: 0.20 },
                { name: 'Activity & Co-Curricular', share: 0.10 },
                { name: 'School Development & Capex', share: 0.10 },
                { name: 'Examination & Assessment', share: 0.05 },
                { name: 'Medical & Contingency', share: 0.05 },
            ];
            defaultHeads.forEach(dh => {
                const b = Math.round(totalBilled * dh.share);
                voteheadMap[dh.name] = { billed: b, collected: Math.round(b * feeRatio) };
            });
        }

        const voteheadAnalysis = Object.entries(voteheadMap).map(([name, data]) => ({
            name,
            billed: data.billed,
            collected: data.collected,
            balance: Math.max(0, data.billed - data.collected),
            rate: data.billed > 0 ? (data.collected / data.billed) * 100 : 0,
        })).filter(vh => vh.billed > 0 || vh.collected > 0).sort((a, b) => b.billed - a.billed);

        const channelBreakdown = channelTotals.filter(c => c.total > 0 || c.count > 0);

        const expenseCategories = Object.entries(expenseMap).map(([category, amount]) => ({
            category,
            amount,
            pct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
        })).sort((a, b) => b.amount - a.amount);

        return {
            totalBilled,
            totalCollected,
            totalExpenses,
            outstanding,
            collectionRate,
            netCashFlow,
            recentReceipts,
            totalDebtors,
            clearedCount,
            activeYear,
            monthlyData,
            maxBar,
            classBreakdown,
            voteheadAnalysis,
            channelBreakdown,
            expenseCategories,
        };
    }, [
        homeSubTab,
        mappedInvoices,
        mappedReceipts,
        mappedExpenses,
        studentFinanceData,
        groupedStudents,
        invoicePaidAmountMap,
        parseMoneyAmount,
    ]);

    const {
        totalBilled = 0,
        totalCollected = 0,
        totalExpenses = 0,
        outstanding = 0,
        collectionRate = 0,
        netCashFlow = 0,
        recentReceipts = [],
        totalDebtors = 0,
        clearedCount = 0,
        activeYear = new Date().getFullYear(),
        monthlyData = [],
        maxBar = 1,
        classBreakdown = [],
        voteheadAnalysis = [],
        channelBreakdown = [],
        expenseCategories = [],
    } = analytics || {};

    const homeSubTabs = [
        { id: 'registry', label: 'Students Registry', icon: UserGroupIcon },
        { id: 'dashboard', label: 'Financial Analytics & Insights', icon: ChartPieIcon },
        { id: 'communication', label: 'Communication Hub', icon: PaperAirplaneIcon },
        { id: 'subscriptions', label: 'Parent Verification & Transport', icon: DevicePhoneMobileIcon },
        { id: 'reports', label: 'Financial Reports', icon: FileTextIcon },
    ] as const;

    return (
        <div className="space-y-6">
            {/* Horizontal Sub-tabs menu */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-2 flex items-center gap-1 overflow-x-auto custom-scrollbar-horizontal pb-2">
                {homeSubTabs.map(tab => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setHomeSubTab(tab.id as any)}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all duration-200 cursor-pointer ${
                                homeSubTab === tab.id
                                    ? 'bg-indigo-600 text-white shadow-md'
                                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                            {tab.id === 'registry' && (
                                <span className="ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                    {studentFinanceData.length}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* View contents based on active sub-tab */}
            {homeSubTab === 'registry' && (
                <div className="animate-in fade-in duration-300 space-y-4">
                    <div className="p-4 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-800/60 rounded-2xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className="text-xl">🎓</span>
                            <div>
                                <h4 className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-tight">Active Student Registry & Admission Profiles</h4>
                                <p className="text-[10px] text-slate-500 font-medium">Manage student records, guardian contacts, enrollments, and academic biodata.</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setHomeSubTab('dashboard')}
                            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                        >
                            ← Back to Financial Analytics
                        </button>
                    </div>
                    <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400 font-medium">Loading Student Registry...</div>}>
                        <StudentEnrollmentManager
                            context="academic"
                            currentInstitution={institution}
                            activeTab="students"
                            companyDetails={companyDetails}
                            currentUser={currentUser}
                            onLogAction={onLogAction ? async (msg) => { await onLogAction!(msg); } : undefined}
                            initialUsers={students && students.length > 0 ? students : users}
                            initialCourses={courses}
                            initialEnrollments={studentEnrollments}
                        />
                    </React.Suspense>
                </div>
            )}

            {homeSubTab === 'communication' && (
                <div className="animate-in fade-in duration-300">
                    <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400 font-medium">Loading Communications...</div>}>
                        <CommunicationsManager
                            users={commsUsers}
                            students={mergedStudents && mergedStudents.length > 0 ? mergedStudents : students}
                            studentEnrollments={studentEnrollments || enrollments}
                            departments={[]}
                            courses={courses || []}
                            institutions={[institution]}
                            onSendSms={async (recipient, message, config, units, instId) => {
                                return apiService.sendSms(
                                    Array.isArray(recipient) ? recipient.join(',') : recipient, 
                                    message, 
                                    config, 
                                    units, 
                                    instId
                                );
                            }}
                            currentUser={currentUser}
                            smsBalance={institution.smsBalance || 0}
                            currentInstitution={institution}
                            smsConfig={institution.smsConfig}
                            onRefreshData={onRefreshData}
                            companyDetails={companyDetails}
                            transactions={transactions || []}
                        />
                    </React.Suspense>
                </div>
            )}

            {homeSubTab === 'subscriptions' && institution && (
                <div className="animate-in fade-in duration-300">
                    <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-400 font-medium">Loading Parent Verification &amp; Transport Portal...</div>}>
                        <TransportSubscriptionsAdminTab
                            institution={institution}
                            routes={[]}
                            users={users}
                            currentUser={currentUser}
                            onRefreshParent={onRefreshData}
                        />
                    </React.Suspense>
                </div>
            )}

            {homeSubTab === 'reports' && (
                <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 text-center space-y-6 animate-in fade-in duration-300">
                    <h4 className="text-base font-black text-slate-800 dark:text-white uppercase tracking-tight">Financial Reports Dashboard</h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">Select a report view below to open it in the official financial statement & ledger command center.</p>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-w-4xl mx-auto pt-4">
                        {[
                            { id: 'collection', label: 'Fee Collection', icon: '📥' },
                            { id: 'outstanding', label: 'Outstanding Balances', icon: '⚠️' },
                            { id: 'ledger', label: 'Receipts Ledger', icon: '🧾' },
                            { id: 'expenses', label: 'Expense Summary', icon: '💸' },
                            { id: 'payroll_summary', label: 'Payroll Summary', icon: '👥' },
                            { id: 'annual', label: 'Annual Report', icon: '📊' },
                            { id: 'student_statement', label: 'Student Statement', icon: '🎓' },
                        ].map(item => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                    setReportsSubTab(item.id as any);
                                    setActiveTab('reports');
                                }}
                                className="flex flex-col items-center justify-center p-5 bg-slate-50 hover:bg-indigo-50 dark:bg-slate-850 dark:hover:bg-indigo-950/30 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-indigo-200 transition-all duration-200 group hover:-translate-y-0.5"
                            >
                                <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">{item.icon}</span>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-650 dark:text-slate-300 text-center">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {homeSubTab === 'dashboard' && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {/* Student Registry Quick Banner */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/50 rounded-2xl">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-sm">
                                <UserGroupIcon className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-xs font-black text-slate-800 dark:text-white">Individual Student Roster & Registry Profiles</p>
                                <p className="text-[10px] text-slate-500 font-medium">Student names and registry profiles are accessible in the dedicated student registry tab.</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setHomeSubTab('registry')}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-sm active:scale-95 whitespace-nowrap cursor-pointer flex items-center gap-1.5"
                        >
                            <span>Open Students Registry</span>
                            <span>→</span>
                        </button>
                    </div>

                    {/* Welcome Banner */}
                    <div className="relative overflow-hidden bg-gradient-to-br from-indigo-700 via-indigo-600 to-purple-600 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-indigo-500/30">
                        <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-2xl" />
                        <div className="absolute bottom-0 left-0 w-48 h-48 bg-purple-500/20 rounded-full blur-3xl" />
                        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                            <div>
                                <p className="text-indigo-200 text-[10px] font-black uppercase tracking-[0.4em] mb-2">Finance Command Centre · FY{activeYear}</p>
                                <h2 className="text-3xl font-black tracking-tight">{institution.name}</h2>
                                <p className="text-indigo-200 text-sm font-medium mt-1">Live financial intelligence & analytics — {new Date().toLocaleDateString('en-KE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <div className="text-right">
                                    <p className="text-indigo-200 text-[10px] font-black uppercase tracking-widest">Collection Realization Rate</p>
                                    <p className="text-5xl font-black">{collectionRate.toFixed(1)}<span className="text-2xl text-indigo-200">%</span></p>
                                </div>
                                <div className="w-44 bg-white/20 rounded-full h-2.5 overflow-hidden">
                                    <div className="h-2.5 rounded-full bg-emerald-400 transition-all duration-1000" style={{ width: `${Math.min(collectionRate, 100)}%` }} />
                                </div>
                                <p className="text-[10px] text-indigo-200 font-semibold">{clearedCount} cleared · {totalDebtors} with arrears</p>
                            </div>
                        </div>
                    </div>

                    {/* KPI Cards Row */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                        {[
                            { label: 'Total Invoiced / Billed', value: totalBilled, color: 'indigo', icon: '📋', sub: `${mappedInvoices.length} invoices generated` },
                            { label: 'Total Collections Received', value: totalCollected, color: 'emerald', icon: '✓', sub: `${mappedReceipts.length} receipts processed` },
                            { label: 'Total Outstanding Arrears', value: outstanding, color: 'rose', icon: '⚠️', sub: `${totalDebtors} students owe balances` },
                            { label: 'Net Operating Cash Flow', value: netCashFlow, color: netCashFlow >= 0 ? 'teal' : 'orange', icon: netCashFlow >= 0 ? '📈' : '📉', sub: `After KSh ${totalExpenses.toLocaleString()} total expenses` },
                        ].map((kpi, i) => (
                            <div key={i} className={`bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 group`}>
                                <div className="flex justify-between items-start mb-4">
                                    <span className="text-2xl">{kpi.icon}</span>
                                    <span className={`text-[9px] font-black px-2 py-1 rounded-full uppercase tracking-widest bg-${kpi.color}-50 text-${kpi.color}-600`}>{kpi.color === 'emerald' || kpi.color === 'teal' ? '▲' : '▼'}</span>
                                </div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{kpi.label}</p>
                                <p className="text-xl font-black text-slate-900 dark:text-white">KSh {kpi.value.toLocaleString()}</p>
                                <p className="text-[10px] font-medium text-slate-400 mt-2">{kpi.sub}</p>
                            </div>
                        ))}
                    </div>

                    {/* Row 1: 12-Month Revenue Velocity + Class Arrears Radar */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                        {/* Futuristic Revenue Trend Line Graph & Area Fill */}
                        <div className={`lg:col-span-3 p-8 rounded-[2.5rem] border shadow-xl relative overflow-hidden ${
                            themeMode === 'futuristic'
                            ? 'bg-slate-950/90 text-white border-emerald-500/30 shadow-emerald-500/10'
                            : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/60'
                        }`}>
                            {themeMode === 'futuristic' && (
                                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
                            )}

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 relative z-10">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                            {themeMode === 'futuristic' ? `📈 Real-Time Revenue Velocity (${activeYear})` : `${activeYear} Monthly Revenue Trend`}
                                        </h4>
                                        {themeMode === 'futuristic' && (
                                            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[9px] font-mono animate-pulse">
                                                LIVE TELEMETRY (JAN–DEC)
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">Jan–Dec Billed vs Collected Realization Analysis</p>
                                </div>
                                <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest">
                                    <span className="flex items-center gap-1.5 text-indigo-400">
                                        <span className="w-3 h-1 bg-indigo-500 rounded-full inline-block shadow-sm shadow-indigo-500/50" /> Billed
                                    </span>
                                    <span className="flex items-center gap-1.5 text-emerald-400">
                                        <span className="w-3 h-1 bg-emerald-400 rounded-full inline-block shadow-sm shadow-emerald-400/50" /> Collected
                                    </span>
                                </div>
                            </div>

                            {themeMode === 'futuristic' ? (
                                /* Modern Futuristic SVG Gradient Line Graph */
                                <div className="relative h-52 w-full pt-4">
                                    <svg className="w-full h-40 overflow-visible" viewBox="0 0 500 160" preserveAspectRatio="none">
                                        <defs>
                                            <linearGradient id="emeraldGradient" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                                                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                                            </linearGradient>
                                            <linearGradient id="indigoGradient" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                                                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                                            </linearGradient>
                                            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                                                <feGaussianBlur stdDeviation="3" result="blur" />
                                                <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                            </filter>
                                        </defs>

                                        {/* Background Grid Lines */}
                                        <line x1="0" y1="40" x2="500" y2="40" stroke="#334155" strokeDasharray="3 3" strokeOpacity="0.3" />
                                        <line x1="0" y1="80" x2="500" y2="80" stroke="#334155" strokeDasharray="3 3" strokeOpacity="0.3" />
                                        <line x1="0" y1="120" x2="500" y2="120" stroke="#334155" strokeDasharray="3 3" strokeOpacity="0.3" />

                                        {/* Billed Area Path */}
                                        {(() => {
                                            const pts = monthlyData.map((m, idx) => {
                                                const x = (idx / Math.max(1, monthlyData.length - 1)) * 500;
                                                const y = 140 - (m.billed / maxBar) * 110;
                                                return `${x},${y}`;
                                            });
                                            const linePath = `M ${pts.join(' L ')}`;
                                            const areaPath = `M 0,140 L ${pts.join(' L ')} L 500,140 Z`;
                                            return (
                                                <>
                                                    <path d={areaPath} fill="url(#indigoGradient)" />
                                                    <path d={linePath} fill="none" stroke="#6366f1" strokeWidth="3" filter="url(#glow)" />
                                                </>
                                            );
                                        })()}

                                        {/* Collected Area Path */}
                                        {(() => {
                                            const pts = monthlyData.map((m, idx) => {
                                                const x = (idx / Math.max(1, monthlyData.length - 1)) * 500;
                                                const y = 140 - (m.collected / maxBar) * 110;
                                                return { x, y, m };
                                            });
                                            const linePath = `M ${pts.map(p => `${p.x},${p.y}`).join(' L ')}`;
                                            const areaPath = `M 0,140 L ${pts.map(p => `${p.x},${p.y}`).join(' L ')} L 500,140 Z`;
                                            return (
                                                <>
                                                    <path d={areaPath} fill="url(#emeraldGradient)" />
                                                    <path d={linePath} fill="none" stroke="#34d399" strokeWidth="3.5" filter="url(#glow)" />
                                                    {pts.map((p, idx) => (
                                                        <g key={idx} className="group/node cursor-pointer">
                                                            <circle cx={p.x} cy={p.y} r="4.5" fill="#10b981" stroke="#022c22" strokeWidth="2" className="transition-transform group-hover/node:scale-150" />
                                                            {p.m.collected > 0 && (
                                                                <circle cx={p.x} cy={p.y} r="7.5" fill="none" stroke="#34d399" strokeWidth="1.5" className="animate-ping opacity-75" />
                                                            )}
                                                        </g>
                                                    ))}
                                                </>
                                            );
                                        })()}
                                    </svg>

                                    <div className="flex justify-between items-center pt-2 border-t border-slate-800 text-[9px] font-black text-slate-400 overflow-x-auto">
                                        {monthlyData.map((m, idx) => (
                                            <span key={idx} className={`transition-colors ${m.collected > 0 ? 'text-emerald-400 font-black' : 'hover:text-slate-200'}`}>
                                                {m.label}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                /* Classic Bar Chart */
                                <div className="flex items-end gap-2 h-44 overflow-x-auto pt-2">
                                    {monthlyData.map((m, i) => (
                                        <div key={i} className="flex-1 min-w-[28px] flex flex-col items-center gap-1">
                                            <div className="w-full flex items-end justify-center gap-1" style={{ height: '140px' }}>
                                                <div className="flex-1 bg-indigo-100 dark:bg-indigo-900/40 rounded-t-lg transition-all duration-700 hover:bg-indigo-200" style={{ height: `${(m.billed / maxBar) * 100}%`, minHeight: m.billed > 0 ? '4px' : '0' }} title={`Billed: KSh ${m.billed.toLocaleString()}`} />
                                                <div className="flex-1 bg-emerald-400 rounded-t-lg transition-all duration-700 hover:bg-emerald-500" style={{ height: `${(m.collected / maxBar) * 100}%`, minHeight: m.collected > 0 ? '4px' : '0' }} title={`Collected: KSh ${m.collected.toLocaleString()}`} />
                                            </div>
                                            <span className={`text-[9px] font-black ${m.collected > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>{m.label}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Top Classes by Outstanding / AI Audit Meter */}
                        <div className={`lg:col-span-2 p-8 rounded-[2.5rem] border shadow-xl relative overflow-hidden ${
                            themeMode === 'futuristic'
                            ? 'bg-slate-950/90 text-white border-rose-500/30 shadow-rose-500/10'
                            : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/60'
                        }`}>
                            <div className="flex items-center justify-between mb-1">
                                <h4 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                    {themeMode === 'futuristic' ? '⚡ Class Realization & Risk' : 'Outstanding by Class'}
                                </h4>
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-rose-500/20 text-rose-400 rounded-full">
                                    {classBreakdown.length} Classes
                                </span>
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium mb-4">Class balance ranking & collection rate</p>
                            <div className="space-y-3.5 max-h-56 overflow-y-auto pr-1">
                                {classBreakdown.length === 0 ? (
                                    <p className="text-xs text-slate-400 font-medium text-center py-6">No class data available</p>
                                ) : classBreakdown.slice(0, 6).map((c, i) => {
                                    const pct = c.invoiced > 0 ? (c.paid / c.invoiced) * 100 : 0;
                                    return (
                                        <div key={i} className="space-y-1 p-2 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800/50">
                                            <div className="flex justify-between items-center">
                                                <span className="text-[11px] font-black text-slate-700 dark:text-slate-200 truncate max-w-[120px]">{c.cls}</span>
                                                <span className="text-[10px] font-black text-rose-500 dark:text-rose-400">KSh {c.balance.toLocaleString()} owed</span>
                                            </div>
                                            <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                                                <div className={`h-1.5 rounded-full transition-all duration-700 ${
                                                    themeMode === 'futuristic'
                                                    ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 shadow-md shadow-emerald-500/50'
                                                    : 'bg-emerald-500'
                                                }`} style={{ width: `${Math.min(pct, 100)}%` }} />
                                            </div>
                                            <div className="flex justify-between text-[9px] text-slate-400 font-medium">
                                                <span>{pct.toFixed(0)}% collected</span>
                                                <span>{c.count} students</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Row 2: Votehead Distribution Analytics + Payment Channel Gateways */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Votehead Distribution Graph & Allocation */}
                        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8 space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Votehead Revenue Breakdown</h4>
                                    <p className="text-[10px] text-slate-400 font-medium">Itemized revenue realization across fee voteheads</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOutstandingSubTab('votehead_distribution');
                                        setReportsSubTab('outstanding');
                                        setActiveTab('reports');
                                    }}
                                    className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline cursor-pointer"
                                >
                                    Full Pivot Report →
                                </button>
                            </div>
                            <div className="space-y-3 pt-2 max-h-72 overflow-y-auto pr-1">
                                {voteheadAnalysis.length === 0 ? (
                                    <p className="text-xs text-slate-400 font-medium text-center py-6">No votehead data recorded yet</p>
                                ) : voteheadAnalysis.map((vh, i) => (
                                    <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800/50 space-y-1.5">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-black text-slate-800 dark:text-white">{vh.name}</span>
                                            <div className="text-right">
                                                <span className="font-black text-emerald-600">KSh {Math.round(vh.collected).toLocaleString()}</span>
                                                <span className="text-slate-400 text-[10px]"> / KSh {vh.billed.toLocaleString()}</span>
                                            </div>
                                        </div>
                                        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                            <div
                                                className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                                                style={{ width: `${Math.min(vh.rate, 100)}%` }}
                                            />
                                        </div>
                                        <div className="flex justify-between items-center text-[9px] font-bold text-slate-400">
                                            <span>Realization: {vh.rate.toFixed(1)}%</span>
                                            <span className="text-rose-500">Owed: KSh {Math.round(vh.balance).toLocaleString()}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Payment Channels & Expense Dynamics */}
                        <div className="space-y-6">
                            {/* Payment Channels & Gateways */}
                            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Payment Inflow Channels</h4>
                                    <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">{mappedReceipts.length} Total Receipts</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {channelBreakdown.map((ch, i) => (
                                        <div key={i} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800/50">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{ch.name}</p>
                                            <p className="text-base font-black text-slate-900 dark:text-white">KSh {ch.total.toLocaleString()}</p>
                                            <p className="text-[9px] font-semibold text-slate-500 mt-1">{ch.count} transactions processed</p>
                                        </div>
                                    ))}
                                    {channelBreakdown.length === 0 && (
                                        <p className="col-span-2 text-xs text-slate-400 text-center py-4">No receipts recorded yet</p>
                                    )}
                                </div>
                            </div>

                            {/* Expense Categories Breakdown */}
                            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-6 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Expense Outflows Breakdown</h4>
                                    <span className="text-[10px] font-black text-rose-600 uppercase tracking-wider">KSh {totalExpenses.toLocaleString()} Total</span>
                                </div>
                                <div className="space-y-2">
                                    {expenseCategories.slice(0, 4).map((exp, i) => (
                                        <div key={i} className="flex justify-between items-center p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-xs">
                                            <span className="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[180px]">{exp.category}</span>
                                            <span className="font-black text-rose-600">KSh {exp.amount.toLocaleString()} ({exp.pct.toFixed(0)}%)</span>
                                        </div>
                                    ))}
                                    {expenseCategories.length === 0 && (
                                        <p className="text-xs text-slate-400 text-center py-2">No expenses logged yet</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Row 3: Recent Receipts + Quick Links */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Recent Receipts Stream */}
                        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8">
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Recent Financial Inflows</h4>
                                    <p className="text-[10px] text-slate-400 font-medium">Real-time payment receipt telemetry</p>
                                </div>
                                <button onClick={() => setActiveTab('receipts')} className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline cursor-pointer">View All Receipts →</button>
                            </div>
                            <div className="space-y-3">
                                {recentReceipts.length === 0 ? (
                                    <p className="text-xs text-slate-400 font-medium text-center py-6">No receipts yet</p>
                                ) : recentReceipts.map((r: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                                                <span className="text-xs">✓</span>
                                            </div>
                                            <div>
                                                <p className="text-[11px] font-black text-slate-800 dark:text-white">{r.studentName || r.payerName || 'Payer'}</p>
                                                <p className="text-[10px] text-slate-400 font-medium">{r.receiptNumber || r.id?.slice(-8)} · {r.paymentMethod || 'Direct'}</p>
                                            </div>
                                        </div>
                                        <span className="text-sm font-black text-emerald-600">KSh {(r.amountPaid || 0).toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Quick Navigation Hub */}
                        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">Finance Quick Access</h4>
                            <div className="space-y-3">
                                {[
                                    { label: 'Students Registry', action: () => setHomeSubTab('registry'), emoji: '👥', color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300' },
                                    { label: 'Fee Balances & Defaulters', action: () => setActiveTab('balances'), emoji: '⚖️', color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' },
                                    { label: 'Receipts & Income', action: () => setActiveTab('receipts'), emoji: '🧾', color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' },
                                    { label: 'Student Invoices Ledger', action: () => setActiveTab('student_invoices'), emoji: '📋', color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300' },
                                    { label: 'Expense Governance', action: () => setActiveTab('expenses'), emoji: '💸', color: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300' },
                                    { label: 'Fiscal Reports & Ledgers', action: () => setActiveTab('reports'), emoji: '📊', color: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300' },
                                ].map((link, i) => (
                                    <button key={i} onClick={link.action} className={`w-full flex items-center gap-3 p-3 rounded-2xl ${link.color} hover:scale-[1.02] transition-all duration-200 text-left cursor-pointer`}>
                                        <span className="text-lg">{link.emoji}</span>
                                        <span className="text-[11px] font-black uppercase tracking-tight">{link.label}</span>
                                        <span className="ml-auto text-xs opacity-50">→</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Financial Health Scoreboard */}
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8">
                        <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mb-6">Financial Health & Liquidity Indicators</h4>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                            {[
                                { label: 'Collection Efficiency', value: collectionRate, suffix: '%', good: collectionRate >= 80, bar: true },
                                { label: 'Avg Inflow per Student', value: studentFinanceData.length > 0 ? Math.round(totalCollected / studentFinanceData.length) : 0, suffix: ' KSh', good: true, bar: false },
                                { label: 'Total Enrolled Learners', value: studentFinanceData.length, suffix: ' students', good: true, bar: false },
                                { label: 'Expense to Income Ratio', value: totalCollected > 0 ? Math.round((totalExpenses / totalCollected) * 100) : 0, suffix: '%', good: totalCollected > 0 && (totalExpenses / totalCollected) < 0.5, bar: true },
                            ].map((metric, i) => (
                                <div key={i} className="space-y-3">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{metric.label}</p>
                                    <p className={`text-2xl font-black ${metric.good ? 'text-emerald-600' : 'text-rose-600'}`}>{metric.value.toLocaleString()}{metric.suffix}</p>
                                    {metric.bar && (
                                        <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                                            <div className={`h-2 rounded-full transition-all duration-700 ${metric.good ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${Math.min(metric.value as number, 100)}%` }} />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
});
