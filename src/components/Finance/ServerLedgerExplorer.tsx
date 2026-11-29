import React, { useEffect, useMemo, useState } from 'react';
import { apiService } from '../../services/apiService';
import type { ReportFinancialYearOption } from './FinancialYearReportsView';
import { SearchIcon } from '../icons/SearchIcon';
import { ArrowPathIcon } from '../icons/ArrowPathIcon';

interface ServerLedgerExplorerProps {
    institution: any;
    selectedFy: ReportFinancialYearOption | null;
    fallbackInvoices: any[];
    fallbackReceipts: any[];
    fallbackExpenses: any[];
    fallbackPayroll: any[];
    onExportCsv: (filename: string, headers: string[], rows: any[][]) => void;
}

const parseAmt = (v: any): number => {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
};

const fmtKes = (v: number) =>
    v < 0 ? `(KSh ${Math.abs(Math.round(v)).toLocaleString()})` : `KSh ${Math.round(v).toLocaleString()}`;

export const ServerLedgerExplorer: React.FC<ServerLedgerExplorerProps> = ({
    institution,
    selectedFy,
    fallbackInvoices,
    fallbackReceipts,
    fallbackExpenses,
    fallbackPayroll,
    onExportCsv,
}) => {
    const [startDate, setStartDate] = useState<string>(selectedFy?.startDate || '');
    const [endDate, setEndDate] = useState<string>(selectedFy?.endDate || '');
    const [entity, setEntity] = useState<'receipts' | 'invoices' | 'expenses'>('receipts');
    const [methodFilter, setMethodFilter] = useState<string>('All');
    const [searchInput, setSearchInput] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(25);

    const [summaryData, setSummaryData] = useState<any>(null);
    const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
    const [ledgerData, setLedgerData] = useState<any>(null);
    const [ledgerLoading, setLedgerLoading] = useState<boolean>(false);
    const [refreshNonce, setRefreshNonce] = useState<number>(0);

    useEffect(() => {
        setStartDate(selectedFy?.startDate || '');
        setEndDate(selectedFy?.endDate || '');
        setPage(1);
    }, [selectedFy?.id, selectedFy?.startDate, selectedFy?.endDate]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    useEffect(() => {
        setMethodFilter('All');
        setPage(1);
    }, [entity]);

    // Fetch Server-Side PostgreSQL Summary
    useEffect(() => {
        let cancelled = false;
        const instId = institution?.id;
        if (!instId) return;
        setSummaryLoading(true);
        apiService
            .fetchFinanceSummary(instId, { startDate: startDate || undefined, endDate: endDate || undefined })
            .then((res) => {
                if (cancelled) return;
                if (res && res.success) {
                    setSummaryData(res);
                } else {
                    setSummaryData(null);
                }
            })
            .catch(() => {
                if (!cancelled) setSummaryData(null);
            })
            .finally(() => {
                if (!cancelled) setSummaryLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [institution?.id, startDate, endDate, refreshNonce]);

    // Fetch Server-Side Paginated Ledger Page
    useEffect(() => {
        let cancelled = false;
        const instId = institution?.id;
        if (!instId) return;
        setLedgerLoading(true);
        apiService
            .fetchFinanceLedgerPage(instId, {
                entity,
                page,
                pageSize,
                search: debouncedSearch || undefined,
                startDate: startDate || undefined,
                endDate: endDate || undefined,
                method: methodFilter !== 'All' ? methodFilter : undefined,
            })
            .then((res) => {
                if (cancelled) return;
                if (res && res.success) {
                    setLedgerData(res);
                } else {
                    setLedgerData(null);
                }
            })
            .catch(() => {
                if (!cancelled) setLedgerData(null);
            })
            .finally(() => {
                if (!cancelled) setLedgerLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [institution?.id, entity, page, pageSize, debouncedSearch, startDate, endDate, methodFilter, refreshNonce]);

    // Client fallback summary if Direct PostgreSQL SQL is unavailable locally
    const fallbackSummary = useMemo(() => {
        const inRange = (d: any) => {
            if (!startDate && !endDate) return true;
            const iso = String(d || '').trim().slice(0, 10);
            if (!iso) return false;
            if (startDate && iso < startDate) return false;
            if (endDate && iso > endDate) return false;
            return true;
        };
        const invs = (fallbackInvoices || []).filter(i => inRange(i.issueDate || i.date || i.createdAt || i.created_at));
        const rcpts = (fallbackReceipts || []).filter(r => inRange(r.paymentDate || r.date || r.createdAt || r.created_at));
        const exps = (fallbackExpenses || []).filter(e => inRange(e.date || e.expenseDate || e.createdAt || e.created_at));
        const pay = (fallbackPayroll || []).filter(p => inRange(p.paymentDate || p.date || p.createdAt || p.created_at));

        const totalInvoiced = invs.reduce((s, i) => s + parseAmt(i.totalAmount ?? i.total_amount ?? i.amount), 0);
        const totalCollected = rcpts.reduce((s, r) => s + parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount), 0);
        const totalExpenses = exps.reduce((s, e) => s + parseAmt(e.amount ?? e.total_amount), 0);
        const totalPayroll = pay.reduce((s, p) => s + parseAmt(p.grossPay ?? p.netPay ?? p.amount), 0);

        const methodMap = new Map<string, { method: string; count: number; amount: number }>();
        rcpts.forEach(r => {
            const m = String(r.paymentMethod || r.payment_method || 'Other').trim() || 'Other';
            if (!methodMap.has(m)) methodMap.set(m, { method: m, count: 0, amount: 0 });
            const e = methodMap.get(m)!;
            e.count += 1;
            e.amount += parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount);
        });

        return {
            engine: 'client_fallback',
            queryMs: 0,
            totals: {
                totalInvoiced,
                invoiceCount: invs.length,
                totalCollected,
                receiptCount: rcpts.length,
                totalExpenses,
                expenseCount: exps.length,
                totalPayroll,
                payrollCount: pay.length,
                netCashflow: totalCollected - (totalExpenses + totalPayroll),
                collectionRate: totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 1000) / 10 : 0,
            },
            byPaymentMethod: Array.from(methodMap.values()).sort((a, b) => b.amount - a.amount),
            byExpenseCategory: [],
            monthlyTrend: [],
        };
    }, [fallbackInvoices, fallbackReceipts, fallbackExpenses, fallbackPayroll, startDate, endDate]);

    const activeSummary = summaryData || fallbackSummary;
    const tot = activeSummary.totals || {};

    // Client fallback pagination when server SQL is unavailable
    const activeLedger = useMemo(() => {
        if (ledgerData) return ledgerData;
        const rawList =
            entity === 'receipts'
                ? fallbackReceipts || []
                : entity === 'invoices'
                ? fallbackInvoices || []
                : fallbackExpenses || [];
        const q = debouncedSearch.toLowerCase();
        const filtered = rawList.filter((item: any) => {
            const dt = String(
                item.paymentDate || item.payment_date || item.issueDate || item.issue_date || item.date || item.createdAt || ''
            )
                .trim()
                .slice(0, 10);
            if (startDate && (!dt || dt < startDate)) return false;
            if (endDate && (!dt || dt > endDate)) return false;
            if (methodFilter !== 'All') {
                const val = String(
                    entity === 'receipts'
                        ? item.paymentMethod || item.payment_method || ''
                        : entity === 'invoices'
                        ? item.status || ''
                        : item.category || ''
                )
                    .trim()
                    .toLowerCase();
                if (val !== methodFilter.toLowerCase()) return false;
            }
            if (q) {
                const hay = [
                    item.receiptNumber,
                    item.receipt_number,
                    item.invoiceNumber,
                    item.invoice_number,
                    item.referenceNumber,
                    item.reference_number,
                    item.relatedTransactionId,
                    item.studentName,
                    item.student_name,
                    item.admissionNumber,
                    item.admission_number,
                    item.paidFor,
                    item.paid_for,
                    item.description,
                    item.payeeName,
                    item.payee_name,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const totalAmount = filtered.reduce((s: number, it: any) => {
            const a =
                entity === 'receipts'
                    ? parseAmt(it.amountPaid ?? it.amount_paid ?? it.amount)
                    : entity === 'invoices'
                    ? parseAmt(it.totalAmount ?? it.total_amount ?? it.amount)
                    : parseAmt(it.amount ?? it.total_amount);
            return s + a;
        }, 0);

        const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
        const safePage = Math.min(page, totalPages);
        const startIdx = (safePage - 1) * pageSize;
        const rows = filtered.slice(startIdx, startIdx + pageSize).map((it: any) => ({
            ...it,
            resolved_date: String(
                it.paymentDate || it.payment_date || it.issueDate || it.issue_date || it.date || it.createdAt || ''
            ).slice(0, 10),
            resolved_amount:
                entity === 'receipts'
                    ? parseAmt(it.amountPaid ?? it.amount_paid ?? it.amount)
                    : entity === 'invoices'
                    ? parseAmt(it.totalAmount ?? it.total_amount ?? it.amount)
                    : parseAmt(it.amount ?? it.total_amount),
        }));

        return {
            engine: 'client_fallback',
            queryMs: 0,
            page: safePage,
            pageSize,
            totalCount: filtered.length,
            totalAmount,
            totalPages,
            rows,
        };
    }, [ledgerData, entity, fallbackReceipts, fallbackInvoices, fallbackExpenses, debouncedSearch, startDate, endDate, methodFilter, page, pageSize]);

    const filterOptions = useMemo(() => {
        if (entity === 'receipts') {
            const methods = (activeSummary.byPaymentMethod || []).map((m: any) => m.method).filter(Boolean);
            return ['All', ...Array.from(new Set([...methods, 'M-Pesa', 'Bank Transfer', 'Cash', 'Cheque']))];
        }
        if (entity === 'invoices') {
            return ['All', 'Paid', 'Partial', 'Unpaid'];
        }
        const cats = (activeSummary.byExpenseCategory || []).map((c: any) => c.category).filter(Boolean);
        return ['All', ...Array.from(new Set(cats))];
    }, [entity, activeSummary]);

    const handleExportCurrentPage = () => {
        const rows: any[] = activeLedger.rows || [];
        if (entity === 'receipts') {
            onExportCsv(
                `sql_receipts_page_${activeLedger.page}.csv`,
                ['Date', 'Receipt No', 'Student', 'Adm No', 'Method', 'Reference', 'Paid For', 'Amount (KSh)'],
                rows.map(r => [
                    r.resolved_date || '',
                    r.receipt_number || r.receiptNumber || '',
                    r.joined_student_name || r.student_name || r.studentName || '',
                    r.joined_adm_no || r.admission_number || r.admissionNumber || '',
                    r.payment_method || r.paymentMethod || '',
                    r.related_transaction_id || r.relatedTransactionId || '',
                    r.paid_for || r.paidFor || '',
                    r.resolved_amount || 0,
                ])
            );
        } else if (entity === 'invoices') {
            onExportCsv(
                `sql_invoices_page_${activeLedger.page}.csv`,
                ['Issue Date', 'Invoice No', 'Student', 'Adm No', 'Class', 'Status', 'Total (KSh)', 'Balance (KSh)'],
                rows.map(r => [
                    r.resolved_date || '',
                    r.invoice_number || r.invoiceNumber || '',
                    r.joined_student_name || r.student_name || r.studentName || '',
                    r.joined_adm_no || r.admission_number || r.admissionNumber || '',
                    r.class_name || r.className || '',
                    r.status || '',
                    r.resolved_amount || 0,
                    parseAmt(r.balance),
                ])
            );
        } else {
            onExportCsv(
                `sql_expenses_page_${activeLedger.page}.csv`,
                ['Date', 'Ref No', 'Category', 'Payee', 'Description', 'Method', 'Amount (KSh)'],
                rows.map(r => [
                    r.resolved_date || '',
                    r.reference_number || r.referenceNumber || '',
                    r.category || '',
                    r.payee_name || r.payeeName || '',
                    r.description || '',
                    r.payment_method || r.paymentMethod || '',
                    r.resolved_amount || 0,
                ])
            );
        }
    };

    const rows: any[] = activeLedger.rows || [];
    const totalCount = Number(activeLedger.totalCount || 0);
    const totalPages = Number(activeLedger.totalPages || 1);
    const currentPage = Number(activeLedger.page || 1);

    return (
        <div className="space-y-6 animate-in fade-in duration-300 text-left">
            {/* Top Banner & Server Engine Status */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-[2rem] p-6 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                            {activeSummary.engine === 'postgresql'
                                ? `⚡ Live PostgreSQL SQL • ${activeSummary.queryMs ?? 0}ms summary`
                                : 'Local Fallback View'}
                        </span>
                        {selectedFy && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-indigo-200">
                                {selectedFy.name}
                            </span>
                        )}
                    </div>
                    <h3 className="text-xl font-black tracking-tight mt-2">Server-Side SQL Ledger &amp; Aggregations</h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                        Direct database aggregation &amp; paginated search across Receipts, Invoices, and Expenses without loading full history into browser RAM.
                    </p>
                </div>

                {/* Date Window & Refresh */}
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white outline-none"
                        title="From Date"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                        className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white outline-none"
                        title="To Date"
                    />
                    {(startDate || endDate) && (
                        <button
                            type="button"
                            onClick={() => { setStartDate(''); setEndDate(''); setPage(1); }}
                            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                        >
                            All Time
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setRefreshNonce(n => n + 1)}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                        <ArrowPathIcon className={`w-3.5 h-3.5 ${summaryLoading || ledgerLoading ? 'animate-spin' : ''}`} />
                        Refresh SQL
                    </button>
                </div>
            </div>

            {/* 5 Server-Aggregated KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Invoiced</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{fmtKes(tot.totalInvoiced || 0)}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">{(tot.invoiceCount || 0).toLocaleString()} invoice(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Total Collected</p>
                    <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">{fmtKes(tot.totalCollected || 0)}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">{(tot.receiptCount || 0).toLocaleString()} receipt(s) • {tot.collectionRate || 0}%</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-rose-500">Operating Expenses</p>
                    <p className="text-lg font-black text-rose-600 dark:text-rose-400 mt-1">{fmtKes(tot.totalExpenses || 0)}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">{(tot.expenseCount || 0).toLocaleString()} voucher(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Payroll Gross</p>
                    <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-1">{fmtKes(tot.totalPayroll || 0)}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">{(tot.payrollCount || 0).toLocaleString()} payslip(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Net Cashflow</p>
                    <p className={`text-lg font-black mt-1 ${(tot.netCashflow || 0) >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {fmtKes(tot.netCashflow || 0)}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 mt-0.5">Collected − (Exp + Payroll)</p>
                </div>
            </div>

            {/* Compact Server Analytics Strip */}
            {(activeSummary.monthlyTrend?.length > 0 || activeSummary.byPaymentMethod?.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-3">
                            Monthly Cashflow Trend (SQL)
                        </h4>
                        <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                            {(activeSummary.monthlyTrend || []).slice(-12).reverse().map((m: any) => (
                                <div key={m.month} className="py-2 flex items-center justify-between gap-2">
                                    <span className="font-mono font-black text-slate-700 dark:text-slate-200">{m.month}</span>
                                    <div className="flex items-center gap-4 font-mono text-[11px]">
                                        <span className="text-slate-500">Inv: {fmtKes(m.invoiced)}</span>
                                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">Col: {fmtKes(m.collected)}</span>
                                        <span className="text-rose-500">Exp: {fmtKes(m.expenses)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-500 mb-3">
                            Collections by Payment Channel (SQL)
                        </h4>
                        <div className="space-y-2.5 max-h-52 overflow-y-auto">
                            {(activeSummary.byPaymentMethod || []).map((c: any) => {
                                const pct = tot.totalCollected > 0 ? Math.min(100, Math.round((c.amount / tot.totalCollected) * 100)) : 0;
                                return (
                                    <div key={c.method} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs font-bold">
                                            <span className="text-slate-800 dark:text-slate-200">{c.method} ({c.count})</span>
                                            <span className="font-mono text-indigo-600 dark:text-indigo-400">{fmtKes(c.amount)} ({pct}%)</span>
                                        </div>
                                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Paginated Server Ledger Table */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Entity Switcher */}
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl w-fit">
                        {[
                            { id: 'receipts', label: '🧾 Receipts' },
                            { id: 'invoices', label: '📄 Invoices' },
                            { id: 'expenses', label: '💸 Expenses' },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setEntity(tab.id as any)}
                                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                    entity === tab.id
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Search + Filter + Export */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder={`Search ${entity}...`}
                                className="pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 w-56"
                            />
                        </div>
                        <select
                            value={methodFilter}
                            onChange={(e) => { setMethodFilter(e.target.value); setPage(1); }}
                            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white"
                        >
                            {filterOptions.map(opt => (
                                <option key={opt} value={opt}>
                                    {opt === 'All' ? (entity === 'receipts' ? 'All Methods' : entity === 'invoices' ? 'All Statuses' : 'All Categories') : opt}
                                </option>
                            ))}
                        </select>
                        <select
                            value={pageSize}
                            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                            className="px-2.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold"
                        >
                            <option value={25}>25 / page</option>
                            <option value={50}>50 / page</option>
                            <option value={100}>100 / page</option>
                        </select>
                        <button
                            type="button"
                            onClick={handleExportCurrentPage}
                            disabled={rows.length === 0}
                            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                        >
                            📊 Export Page CSV
                        </button>
                    </div>
                </div>

                {/* Running Server Totals Strip */}
                <div className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span>
                        {ledgerLoading ? 'Querying PostgreSQL...' : `Found ${totalCount.toLocaleString()} matching ${entity} record(s)`}
                        {activeLedger.engine === 'postgresql' ? ` • ${activeLedger.queryMs ?? 0}ms` : ''}
                    </span>
                    <span className="font-mono font-black text-indigo-600 dark:text-indigo-400">
                        Filtered Total: {fmtKes(activeLedger.totalAmount || 0)}
                    </span>
                </div>

                {/* Data Table */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            {entity === 'receipts' ? (
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4">Receipt No</th>
                                    <th className="py-3 px-4">Student &amp; Adm</th>
                                    <th className="py-3 px-4">Method</th>
                                    <th className="py-3 px-4">Reference</th>
                                    <th className="py-3 px-4">Paid For</th>
                                    <th className="py-3 px-4 text-right">Amount</th>
                                </tr>
                            ) : entity === 'invoices' ? (
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4">Issue Date</th>
                                    <th className="py-3 px-4">Invoice No</th>
                                    <th className="py-3 px-4">Student &amp; Adm</th>
                                    <th className="py-3 px-4">Class</th>
                                    <th className="py-3 px-4 text-center">Status</th>
                                    <th className="py-3 px-4 text-right">Total</th>
                                    <th className="py-3 px-4 text-right">Balance</th>
                                </tr>
                            ) : (
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4">Voucher Ref</th>
                                    <th className="py-3 px-4">Category</th>
                                    <th className="py-3 px-4">Payee</th>
                                    <th className="py-3 px-4">Description</th>
                                    <th className="py-3 px-4">Method</th>
                                    <th className="py-3 px-4 text-right">Amount</th>
                                </tr>
                            )}
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-10 text-center text-slate-400 font-bold">
                                        {ledgerLoading ? 'Loading records from PostgreSQL...' : `No ${entity} records match this query.`}
                                    </td>
                                </tr>
                            ) : (
                                rows.map((r: any, idx: number) => {
                                    if (entity === 'receipts') {
                                        return (
                                            <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="py-2.5 px-4 font-mono whitespace-nowrap">{r.resolved_date || '—'}</td>
                                                <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{r.receipt_number || r.receiptNumber || '—'}</td>
                                                <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                                                    {r.joined_student_name || r.student_name || r.studentName || '—'}
                                                    {(r.joined_adm_no || r.admission_number || r.admissionNumber) && (
                                                        <span className="ml-1.5 text-[10px] font-mono text-slate-400">({r.joined_adm_no || r.admission_number || r.admissionNumber})</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-4">{r.payment_method || r.paymentMethod || '—'}</td>
                                                <td className="py-2.5 px-4 font-mono text-slate-500">{r.related_transaction_id || r.relatedTransactionId || '—'}</td>
                                                <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate">{r.paid_for || r.paidFor || '—'}</td>
                                                <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">{fmtKes(r.resolved_amount || 0)}</td>
                                            </tr>
                                        );
                                    }
                                    if (entity === 'invoices') {
                                        return (
                                            <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="py-2.5 px-4 font-mono whitespace-nowrap">{r.resolved_date || '—'}</td>
                                                <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{r.invoice_number || r.invoiceNumber || '—'}</td>
                                                <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                                                    {r.joined_student_name || r.student_name || r.studentName || '—'}
                                                    {(r.joined_adm_no || r.admission_number || r.admissionNumber) && (
                                                        <span className="ml-1.5 text-[10px] font-mono text-slate-400">({r.joined_adm_no || r.admission_number || r.admissionNumber})</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-4 text-slate-500">{r.class_name || r.className || '—'}</td>
                                                <td className="py-2.5 px-4 text-center">
                                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                                        {r.status || 'Unpaid'}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-4 text-right font-mono font-black text-indigo-600 dark:text-indigo-400">{fmtKes(r.resolved_amount || 0)}</td>
                                                <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400">{fmtKes(parseAmt(r.balance))}</td>
                                            </tr>
                                        );
                                    }
                                    return (
                                        <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="py-2.5 px-4 font-mono whitespace-nowrap">{r.resolved_date || '—'}</td>
                                            <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{r.reference_number || r.referenceNumber || '—'}</td>
                                            <td className="py-2.5 px-4 font-bold">{r.category || 'General'}</td>
                                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{r.payee_name || r.payeeName || '—'}</td>
                                            <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate">{r.description || '—'}</td>
                                            <td className="py-2.5 px-4">{r.payment_method || r.paymentMethod || '—'}</td>
                                            <td className="py-2.5 px-4 text-right font-mono font-black text-rose-600 dark:text-rose-400">{fmtKes(r.resolved_amount || 0)}</td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>
                        Showing {totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, totalCount)} of {totalCount.toLocaleString()}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={currentPage <= 1 || ledgerLoading}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                            Prev
                        </button>
                        <span className="font-mono">Page {currentPage} / {totalPages}</span>
                        <button
                            type="button"
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage >= totalPages || ledgerLoading}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
