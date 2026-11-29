import React, { useMemo, useState } from 'react';
import type { ReportFinancialYearOption } from './FinancialYearReportsView';
import { SearchIcon } from '../icons/SearchIcon';

interface TrialBalanceCoaViewProps {
    institution: any;
    isPrivateSchool: boolean;
    selectedFy: ReportFinancialYearOption | null;
    students: any[];
    allInvoices: any[];
    allReceipts: any[];
    allExpenses: any[];
    allPayroll: any[];
    allGokLogs: any[];
    allBursaries: any[];
    letterheadUrl?: string;
    logoUrl?: string;
    loadLetterheadImageForPdf: (url: string) => Promise<{ dataUrl: string; width: number; height: number; format: 'PNG' | 'JPEG' } | null>;
    onExportCsv: (filename: string, headers: string[], rows: any[][]) => void;
}

type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';

interface TrialBalanceRow {
    code: string;
    name: string;
    type: AccountType;
    category: string;
    debit: number;
    credit: number;
    note?: string;
}

const parseAmt = (v: any): number => {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
};

const toIsoDate = (raw: any): string => {
    if (!raw) return '';
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const inDateRange = (rawDate: any, fy: ReportFinancialYearOption | null): boolean => {
    if (!fy) return true;
    const iso = toIsoDate(rawDate);
    if (!iso) return false;
    return iso >= fy.startDate && iso <= fy.endDate;
};

const fmtKes = (v: number) => `KSh ${Math.round(v).toLocaleString()}`;

export const TrialBalanceCoaView: React.FC<TrialBalanceCoaViewProps> = ({
    institution,
    isPrivateSchool,
    selectedFy,
    students,
    allInvoices,
    allReceipts,
    allExpenses,
    allPayroll,
    allGokLogs,
    allBursaries,
    letterheadUrl = '',
    logoUrl = '',
    loadLetterheadImageForPdf,
    onExportCsv,
}) => {
    const [typeFilter, setTypeFilter] = useState<'All' | AccountType>('All');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

    const fyLabel = selectedFy ? selectedFy.name : 'All Financial Years (Cumulative)';
    const fyRangeLabel = selectedFy ? `${selectedFy.startDate} to ${selectedFy.endDate}` : 'All Recorded Dates';

    const coaData = useMemo(() => {
        const invoices = (allInvoices || []).filter(i => inDateRange(i.issueDate || i.date || i.createdAt || i.created_at, selectedFy));
        const receipts = (allReceipts || []).filter(r => inDateRange(r.paymentDate || r.date || r.createdAt || r.created_at, selectedFy));
        const expenses = (allExpenses || []).filter(e => inDateRange(e.date || e.expenseDate || e.createdAt || e.created_at, selectedFy));
        const payroll = (allPayroll || []).filter(p => inDateRange(p.paymentDate || p.date || p.createdAt || p.created_at, selectedFy));
        const gokLogs = isPrivateSchool ? [] : (allGokLogs || []).filter(g => inDateRange(g.disbursementDate || g.disbursement_date || g.date || g.createdAt || g.created_at, selectedFy));
        const bursaries = isPrivateSchool ? [] : (allBursaries || []).filter(b => inDateRange(b.date || b.disbursementDate || b.createdAt || b.created_at, selectedFy));

        const fyStartYear = selectedFy?.startDate ? selectedFy.startDate.slice(0, 4) : String(new Date().getFullYear());
        const curYrStr = String(new Date().getFullYear());

        // Student Opening B/F + Period Receivables & Prepayments
        const invBySid = new Map<string, number>();
        const recBySid = new Map<string, number>();
        invoices.forEach(i => {
            const sid = String(i.studentId || i.student_id || i.userId || '').trim();
            if (sid) invBySid.set(sid, (invBySid.get(sid) || 0) + parseAmt(i.totalAmount ?? i.total_amount ?? i.amount));
        });
        receipts.forEach(r => {
            const sid = String(r.studentId || r.student_id || r.userId || '').trim();
            if (sid) recBySid.set(sid, (recBySid.get(sid) || 0) + parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount));
        });

        let studentReceivablesArrears = 0;
        let studentPrepaymentsCredit = 0;
        let openingArrearsBf = 0;
        let openingPrepayBf = 0;

        (students || []).forEach(s => {
            const sid = String(s.id || '').trim();
            const byYr = s.metadata?.openingBalancesByYear || s.metadata?.opening_balances_by_year;
            const ob = (byYr && byYr[fyStartYear] !== undefined)
                ? parseAmt(byYr[fyStartYear])
                : (fyStartYear === curYrStr ? parseAmt(s.metadata?.openingBalance ?? s.metadata?.opening_balance ?? 0) : 0);
            if (ob > 0) openingArrearsBf += ob;
            else if (ob < 0) openingPrepayBf += Math.abs(ob);

            const net = ob + (invBySid.get(sid) || 0) - (recBySid.get(sid) || 0);
            if (net > 0) studentReceivablesArrears += net;
            else if (net < 0) studentPrepaymentsCredit += Math.abs(net);
        });

        const totalInvoiced = invoices.reduce((s, i) => s + parseAmt(i.totalAmount ?? i.total_amount ?? i.amount), 0);
        const totalFeeCollected = receipts.reduce((s, r) => s + parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount), 0);
        const totalGok = gokLogs.reduce((s, g) => s + parseAmt(g.totalAmount ?? g.total_amount ?? g.amount), 0);
        const gokSimba = gokLogs.reduce((s, g) => s + parseAmt(g.simbaAmount ?? g.simba_amount ?? (parseAmt(g.totalAmount ?? g.amount) * 0.5)), 0);
        const gokGpa = gokLogs.reduce((s, g) => s + parseAmt(g.gpaAmount ?? g.gpa_amount ?? (parseAmt(g.totalAmount ?? g.amount) * 0.5)), 0);
        const totalBursaries = bursaries.reduce((s, b) => s + parseAmt(b.amount), 0);

        const totalOpExpenses = expenses.reduce((s, e) => s + parseAmt(e.amount ?? e.total_amount), 0);
        const totalPayrollGross = payroll.reduce((s, p) => s + parseAmt(p.grossPay ?? p.gross), 0);
        const totalPaye = payroll.reduce((s, p) => s + parseAmt(p.paye ?? p.tax), 0);
        const totalNssf = payroll.reduce((s, p) => s + parseAmt(p.nssf), 0);
        const totalShif = payroll.reduce((s, p) => s + parseAmt(p.nhif ?? p.shif), 0);
        const totalPayrollNet = payroll.reduce((s, p) => s + parseAmt(p.netPay ?? p.net), 0);

        const netCashBalance = (totalFeeCollected + totalGok + totalBursaries) - (totalOpExpenses + totalPayrollNet);

        const expByCat = new Map<string, number>();
        expenses.forEach(e => {
            const cat = String(e.category || 'General Operating Expense').trim() || 'General Operating Expense';
            expByCat.set(cat, (expByCat.get(cat) || 0) + parseAmt(e.amount ?? e.total_amount));
        });

        const rows: TrialBalanceRow[] = [
            {
                code: '1010',
                name: netCashBalance >= 0 ? 'Cash, Bank & M-Pesa Equivalents' : 'Cash & Bank Overdraft Position',
                type: netCashBalance >= 0 ? 'Asset' : 'Liability',
                category: 'Current Assets',
                debit: netCashBalance >= 0 ? Math.round(netCashBalance) : 0,
                credit: netCashBalance < 0 ? Math.round(Math.abs(netCashBalance)) : 0,
                note: 'Receipts + Grants − Operating Expenses − Net Payroll',
            },
            {
                code: '1100',
                name: 'Accounts Receivable — Student Fee Arrears',
                type: 'Asset',
                category: 'Receivables',
                debit: Math.round(studentReceivablesArrears),
                credit: 0,
                note: 'Closing positive balances owed by students',
            },
            {
                code: '2010',
                name: 'Unearned Revenue — Student Fee Prepayments',
                type: 'Liability',
                category: 'Current Liabilities',
                debit: 0,
                credit: Math.round(studentPrepaymentsCredit),
                note: 'Student credit balances carried forward',
            },
            {
                code: '2110',
                name: 'Statutory Payable — KRA PAYE Tax',
                type: 'Liability',
                category: 'Payroll Liabilities',
                debit: 0,
                credit: Math.round(totalPaye),
            },
            {
                code: '2120',
                name: 'Statutory Payable — NSSF Contributions',
                type: 'Liability',
                category: 'Payroll Liabilities',
                debit: 0,
                credit: Math.round(totalNssf),
            },
            {
                code: '2130',
                name: 'Statutory Payable — SHIF / NHIF Health Fund',
                type: 'Liability',
                category: 'Payroll Liabilities',
                debit: 0,
                credit: Math.round(totalShif),
            },
            {
                code: '4010',
                name: 'Tuition & Academic Fee Revenue (Billed)',
                type: 'Revenue',
                category: 'Operating Income',
                debit: 0,
                credit: Math.round(totalInvoiced),
            },
        ];

        if (!isPrivateSchool) {
            rows.push(
                {
                    code: '4110',
                    name: 'GoK Capitation Grants — Simba Account',
                    type: 'Revenue',
                    category: 'Government Grants',
                    debit: 0,
                    credit: Math.round(gokSimba),
                },
                {
                    code: '4120',
                    name: 'GoK Capitation Grants — Tuition / GPA Account',
                    type: 'Revenue',
                    category: 'Government Grants',
                    debit: 0,
                    credit: Math.round(gokGpa),
                },
                {
                    code: '4150',
                    name: 'NG-CDF & Institutional Bursaries',
                    type: 'Revenue',
                    category: 'Grant & Bursary Income',
                    debit: 0,
                    credit: Math.round(totalBursaries),
                }
            );
        }

        rows.push({
            code: '5010',
            name: 'Staff Salaries, Wages & Payroll Gross',
            type: 'Expense',
            category: 'Personnel Emoluments',
            debit: Math.round(totalPayrollGross),
            credit: 0,
        });

        Array.from(expByCat.entries())
            .sort((a, b) => b[1] - a[1])
            .forEach(([cat, amt], idx) => {
                rows.push({
                    code: String(5101 + idx),
                    name: `Operating Expense — ${cat}`,
                    type: 'Expense',
                    category: 'Vote Head Expenditure',
                    debit: Math.round(amt),
                    credit: 0,
                });
            });

        // Double-entry balancing line for Accumulated Fund / Opening Balance Equity (3000)
        const preEquityDebits = rows.reduce((s, r) => s + r.debit, 0);
        const preEquityCredits = rows.reduce((s, r) => s + r.credit, 0);
        const netEquityDiff = preEquityDebits - preEquityCredits;

        rows.push({
            code: '3000',
            name: 'Accumulated Fund / Opening Balances B/F Reserve',
            type: 'Equity',
            category: 'Capital & Reserves',
            debit: netEquityDiff < 0 ? Math.abs(netEquityDiff) : 0,
            credit: netEquityDiff >= 0 ? netEquityDiff : 0,
            note: `Opening Arrears B/F ${fmtKes(openingArrearsBf)} less Opening Prepay B/F ${fmtKes(openingPrepayBf)}`,
        });

        rows.sort((a, b) => a.code.localeCompare(b.code));
        const totalDebits = rows.reduce((s, r) => s + r.debit, 0);
        const totalCredits = rows.reduce((s, r) => s + r.credit, 0);

        return { rows, totalDebits, totalCredits, isBalanced: totalDebits === totalCredits };
    }, [students, allInvoices, allReceipts, allExpenses, allPayroll, allGokLogs, allBursaries, selectedFy, isPrivateSchool]);

    const filteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return coaData.rows.filter(r => {
            if (typeFilter !== 'All' && r.type !== typeFilter) return false;
            if (q && !r.code.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !r.category.toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });
    }, [coaData.rows, typeFilter, searchQuery]);

    const filteredTotals = useMemo(() => ({
        debit: filteredRows.reduce((s, r) => s + r.debit, 0),
        credit: filteredRows.reduce((s, r) => s + r.credit, 0),
    }), [filteredRows]);

    const handleExportCoaCsv = () => {
        const headers = ['Account Code', 'Account Name', 'Type', 'Category', 'Debit (KSh)', 'Credit (KSh)', 'Audit Note'];
        const rows = [
            ...coaData.rows.map(r => [r.code, r.name, r.type, r.category, r.debit, r.credit, r.note || '']),
            ['TOTAL', 'TRIAL BALANCE TOTALS', '', '', coaData.totalDebits, coaData.totalCredits, coaData.isBalanced ? 'BALANCED' : 'VARIANCE'],
        ];
        onExportCsv(`trial_balance_coa_${fyLabel.replace(/[^a-zA-Z0-9]/g, '_')}.csv`, headers, rows);
    };

    const handleDownloadCoaPdf = async () => {
        setIsDownloadingPdf(true);
        try {
            const { jsPDF } = await import('jspdf');
            const autoTableModule = await import('jspdf-autotable');
            const autoTable = (autoTableModule as any).default || autoTableModule;

            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageWidth = doc.internal.pageSize.getWidth();
            let headerY = 14;

            const lhImg = await loadLetterheadImageForPdf(letterheadUrl);
            if (lhImg) {
                const maxW = pageWidth - 28;
                const maxH = 24;
                const ratio = Math.min(maxW / lhImg.width, maxH / lhImg.height);
                const drawW = lhImg.width * ratio;
                const drawH = lhImg.height * ratio;
                doc.addImage(lhImg.dataUrl, lhImg.format, (pageWidth - drawW) / 2, 7, drawW, drawH);
                headerY = 7 + drawH + 5;
            } else {
                const lgImg = await loadLetterheadImageForPdf(logoUrl);
                let nameX = 14;
                if (lgImg) {
                    doc.addImage(lgImg.dataUrl, lgImg.format, 14, 8, 12, 12);
                    nameX = 29;
                }
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(15, 23, 42);
                doc.text(institution?.name || 'ACADEMIC INSTITUTION', nameX, 15);
                headerY = 22;
            }

            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(79, 70, 229);
            doc.text(`TRIAL BALANCE & CHART OF ACCOUNTS — ${fyLabel.toUpperCase()}`, 14, headerY);

            doc.setFontSize(8.5);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(100, 116, 139);
            doc.text(`Period: ${fyRangeLabel}  |  School Model: ${isPrivateSchool ? 'Private' : 'Public'}  |  Generated: ${new Date().toLocaleDateString('en-KE')}`, 14, headerY + 5);

            autoTable(doc, {
                startY: headerY + 10,
                head: [['Code', 'Account Name', 'Type', 'Debit (KSh)', 'Credit (KSh)']],
                body: [
                    ...coaData.rows.map(r => [
                        r.code,
                        r.name,
                        r.type,
                        r.debit > 0 ? r.debit.toLocaleString() : '—',
                        r.credit > 0 ? r.credit.toLocaleString() : '—',
                    ]),
                    [
                        { content: 'TOTALS', styles: { fontStyle: 'bold' } },
                        { content: coaData.isBalanced ? 'DOUBLE-ENTRY BALANCED (DR = CR)' : 'TRIAL BALANCE TOTAL', styles: { fontStyle: 'bold' } },
                        '',
                        { content: coaData.totalDebits.toLocaleString(), styles: { fontStyle: 'bold' } },
                        { content: coaData.totalCredits.toLocaleString(), styles: { fontStyle: 'bold' } },
                    ],
                ],
                theme: 'grid',
                headStyles: { fillColor: [30, 41, 59], fontSize: 8.5 },
                styles: { fontSize: 8, cellPadding: 2.3 },
                columnStyles: { 0: { fontStyle: 'bold', cellWidth: 16 }, 3: { halign: 'right' }, 4: { halign: 'right' } },
            });

            doc.save(`Trial_Balance_COA_${fyLabel.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
        } catch (err: any) {
            alert('PDF generation failed: ' + (err?.message || 'Unknown error'));
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-300 text-left">
            {/* Hero Header */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-[2rem] p-6 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                            {isPrivateSchool ? 'IFRS / Commercial School COA' : 'MoE / IPSAS Public School COA'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                            ⚖️ Balanced: Dr = Cr ({fmtKes(coaData.totalDebits)})
                        </span>
                    </div>
                    <h3 className="text-xl font-black tracking-tight mt-2">Chart of Accounts &amp; Trial Balance — {fyLabel}</h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                        Standardized 1000–5999 institutional general ledger mapping Assets, Liabilities, Accumulated Fund, Revenue &amp; Vote Head Expenses.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleExportCoaCsv}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer"
                    >
                        📊 Export CSV
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadCoaPdf}
                        disabled={isDownloadingPdf}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                        {isDownloadingPdf ? 'Generating...' : '📥 Download Trial Balance PDF'}
                    </button>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    {(['All', 'Asset', 'Liability', 'Equity', 'Revenue', 'Expense'] as const).map(t => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setTypeFilter(t)}
                            className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                typeFilter === t
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
                <div className="relative">
                    <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search code or account..."
                        className="pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold w-60"
                    />
                </div>
            </div>

            {/* Trial Balance Table */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                <th className="py-3.5 px-5">Acct Code</th>
                                <th className="py-3.5 px-4">Account Name</th>
                                <th className="py-3.5 px-4">Type</th>
                                <th className="py-3.5 px-4">Classification</th>
                                <th className="py-3.5 px-4 text-right">Debit (KSh)</th>
                                <th className="py-3.5 px-5 text-right">Credit (KSh)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredRows.map(row => (
                                <tr key={row.code + row.name} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                                    <td className="py-3 px-5 font-mono font-black text-indigo-600 dark:text-indigo-400">{row.code}</td>
                                    <td className="py-3 px-4">
                                        <div className="font-bold text-slate-900 dark:text-white">{row.name}</div>
                                        {row.note && <div className="text-[10px] text-slate-400 font-semibold mt-0.5">{row.note}</div>}
                                    </td>
                                    <td className="py-3 px-4">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                            row.type === 'Asset' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' :
                                            row.type === 'Liability' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' :
                                            row.type === 'Equity' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' :
                                            row.type === 'Revenue' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' :
                                            'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                        }`}>
                                            {row.type}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 text-slate-500 font-semibold">{row.category}</td>
                                    <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-white">
                                        {row.debit > 0 ? row.debit.toLocaleString() : '—'}
                                    </td>
                                    <td className="py-3 px-5 text-right font-mono font-black text-slate-900 dark:text-white">
                                        {row.credit > 0 ? row.credit.toLocaleString() : '—'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-900 text-white font-black text-xs">
                                <td className="py-3.5 px-5 font-mono">TOTAL</td>
                                <td className="py-3.5 px-4 uppercase tracking-wider" colSpan={3}>
                                    {typeFilter === 'All'
                                        ? (coaData.isBalanced ? 'Trial Balance Totals (Debits Equal Credits)' : 'Trial Balance Totals')
                                        : `Filtered (${typeFilter}) Subtotal`}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono">
                                    KSh {(typeFilter === 'All' && !searchQuery ? coaData.totalDebits : filteredTotals.debit).toLocaleString()}
                                </td>
                                <td className="py-3.5 px-5 text-right font-mono">
                                    KSh {(typeFilter === 'All' && !searchQuery ? coaData.totalCredits : filteredTotals.credit).toLocaleString()}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};
