import React, { useMemo, useRef, useState } from 'react';
import {
    AlertCircle,
    Bell,
    CheckCircle2,
    Download,
    FileText,
    Printer,
    Search,
    Wallet,
    X
} from 'lucide-react';
import type {
    IndependentBill,
    IndependentOperator,
    IndependentPayment,
    IndependentRoute,
    IndependentSubscription
} from '../../services/independentTransportService';
import { apiService } from '../../services/apiService';

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtCompact = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

interface StudentBalanceRow {
    sub: IndependentSubscription;
    routeName: string;
    totalBilled: number;
    totalPaid: number;
    balance: number; // positive = owing, negative = credit/advance
    invoiceCount: number;
    paymentCount: number;
    lastPaymentDate: string | null;
    status: 'owing' | 'cleared' | 'credit';
}

interface StatementEntry {
    id: string;
    dateIso: string;
    dateYmd: string;
    ref: string;
    type: 'invoice' | 'payment' | 'reversed' | 'waived';
    description: string;
    debit: number;
    credit: number;
    balance: number;
}

interface Props {
    operator: IndependentOperator;
    routes: IndependentRoute[];
    subscriptions: IndependentSubscription[];
    bills: IndependentBill[];
    payments: IndependentPayment[];
    currentUserName?: string;
    smsInstitutionId: string;
    onFlash: (type: 'ok' | 'err', text: string) => void;
}

export const IndependentBalancesPanel: React.FC<Props> = ({
    operator,
    routes,
    subscriptions,
    bills,
    payments,
    currentUserName,
    smsInstitutionId,
    onFlash
}) => {
    const [search, setSearch] = useState('');
    const [schoolFilter, setSchoolFilter] = useState('all');
    const [routeFilter, setRouteFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'owing' | 'cleared' | 'credit'>('all');
    const [sortBy, setSortBy] = useState<'balance_desc' | 'name_asc' | 'school_asc'>('balance_desc');

    // Statement modal state
    const [statementSubId, setStatementSubId] = useState<string | null>(null);
    const [stmtFromDate, setStmtFromDate] = useState('');
    const [stmtToDate, setStmtToDate] = useState('');
    const [sendingSmsId, setSendingSmsId] = useState<string | null>(null);
    const statementPrintRef = useRef<HTMLDivElement | null>(null);

    const routeNameById = useMemo(() => {
        const m = new Map<string, string>();
        routes.forEach(r => m.set(r.id, r.routeName));
        return m;
    }, [routes]);

    const balanceRows = useMemo<StudentBalanceRow[]>(() => {
        const billsBySub = new Map<string, IndependentBill[]>();
        bills.forEach(b => {
            const arr = billsBySub.get(b.subscriptionId) || [];
            arr.push(b);
            billsBySub.set(b.subscriptionId, arr);
        });

        const paymentsBySub = new Map<string, IndependentPayment[]>();
        payments.forEach(p => {
            const arr = paymentsBySub.get(p.subscriptionId) || [];
            arr.push(p);
            paymentsBySub.set(p.subscriptionId, arr);
        });

        return subscriptions.map(sub => {
            const subBills = billsBySub.get(sub.id) || [];
            const subPayments = paymentsBySub.get(sub.id) || [];

            const activeBills = subBills.filter(b => b.status !== 'waived');
            const totalBilled = round2(activeBills.reduce((s, b) => s + Number(b.amount || 0), 0));

            // Prefer posted payment ledger total; fall back to bill.amountPaid for legacy bills created before payment ledger existed
            const postedPayments = subPayments.filter(p => p.status === 'posted');
            const paymentLedgerTotal = round2(postedPayments.reduce((s, p) => s + Number(p.amount || 0), 0));
            const linkedBillIds = new Set(subPayments.filter(p => p.billId).map(p => p.billId!));
            const legacyPaidWithoutLedger = round2(
                activeBills
                    .filter(b => !linkedBillIds.has(b.id) && Number(b.amountPaid || 0) > 0)
                    .reduce((s, b) => s + Number(b.amountPaid || 0), 0)
            );
            const totalPaid = round2(paymentLedgerTotal + legacyPaidWithoutLedger);

            const balance = round2(totalBilled - totalPaid);
            const status: StudentBalanceRow['status'] = balance > 0.009 ? 'owing' : balance < -0.009 ? 'credit' : 'cleared';

            const sortedDates = postedPayments
                .map(p => p.paidAt || p.createdAt || '')
                .filter(Boolean)
                .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

            return {
                sub,
                routeName: routeNameById.get(sub.routeId) || '—',
                totalBilled,
                totalPaid,
                balance,
                invoiceCount: activeBills.length,
                paymentCount: postedPayments.length,
                lastPaymentDate: sortedDates[0] || null,
                status,
            };
        });
    }, [subscriptions, bills, payments, routeNameById]);

    const schoolOptions = useMemo(() => {
        const map = new Map<string, string>();
        balanceRows.forEach(r => {
            if (r.sub.schoolName) map.set(r.sub.schoolName.toLowerCase(), r.sub.schoolName);
        });
        return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
    }, [balanceRows]);

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        const rows = balanceRows.filter(r => {
            if (schoolFilter !== 'all' && r.sub.schoolName.toLowerCase() !== schoolFilter.toLowerCase()) return false;
            if (routeFilter !== 'all' && r.sub.routeId !== routeFilter) return false;
            if (statusFilter !== 'all' && r.status !== statusFilter) return false;
            if (q) {
                const hay = [r.sub.studentName, r.sub.schoolName, r.sub.gradeOrClass, r.sub.parentName, r.sub.parentPhone, r.routeName]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        rows.sort((a, b) => {
            if (sortBy === 'balance_desc') {
                if (b.balance !== a.balance) return b.balance - a.balance;
                return a.sub.studentName.localeCompare(b.sub.studentName);
            }
            if (sortBy === 'school_asc') {
                const sc = a.sub.schoolName.localeCompare(b.sub.schoolName);
                if (sc !== 0) return sc;
                return a.sub.studentName.localeCompare(b.sub.studentName);
            }
            return a.sub.studentName.localeCompare(b.sub.studentName);
        });
        return rows;
    }, [balanceRows, search, schoolFilter, routeFilter, statusFilter, sortBy]);

    const kpis = useMemo(() => {
        const totalBilled = round2(balanceRows.reduce((s, r) => s + r.totalBilled, 0));
        const totalPaid = round2(balanceRows.reduce((s, r) => s + r.totalPaid, 0));
        const totalArrears = round2(balanceRows.filter(r => r.balance > 0).reduce((s, r) => s + r.balance, 0));
        const totalCredits = round2(balanceRows.filter(r => r.balance < 0).reduce((s, r) => s + Math.abs(r.balance), 0));
        const owingCount = balanceRows.filter(r => r.status === 'owing').length;
        return { totalBilled, totalPaid, totalArrears, totalCredits, owingCount };
    }, [balanceRows]);

    // Build chronological statement for selected student
    const activeStatement = useMemo(() => {
        if (!statementSubId) return null;
        const row = balanceRows.find(r => r.sub.id === statementSubId);
        if (!row) return null;

        const subBills = bills.filter(b => b.subscriptionId === statementSubId);
        const subPayments = payments.filter(p => p.subscriptionId === statementSubId);
        const linkedBillIds = new Set(subPayments.filter(p => p.billId).map(p => p.billId!));

        const rawEvents: Array<Omit<StatementEntry, 'balance'>> = [];

        subBills.forEach(b => {
            const iso = b.createdAt || new Date().toISOString();
            const ymd = String(iso).slice(0, 10);
            rawEvents.push({
                id: `bill_${b.id}`,
                dateIso: iso,
                dateYmd: ymd,
                ref: b.periodLabel,
                type: b.status === 'waived' ? 'waived' : 'invoice',
                description: b.status === 'waived'
                    ? `Transport Invoice — ${b.periodLabel} (WAIVED)${b.notes ? ` • ${b.notes}` : ''}`
                    : `Transport Invoice — ${b.periodLabel}${b.notes ? ` • ${b.notes}` : ''}`,
                debit: b.status === 'waived' ? 0 : round2(Number(b.amount || 0)),
                credit: 0,
            });

            // Include legacy payment recorded before the payments ledger existed
            if (b.status !== 'waived' && !linkedBillIds.has(b.id) && Number(b.amountPaid || 0) > 0) {
                const pIso = b.paidAt || b.createdAt || new Date().toISOString();
                rawEvents.push({
                    id: `legacy_pay_${b.id}`,
                    dateIso: pIso,
                    dateYmd: String(pIso).slice(0, 10),
                    ref: b.paymentReference || b.periodLabel,
                    type: 'payment',
                    description: `Payment (${(b.paymentMethod || 'mpesa').toUpperCase()}) — ${b.periodLabel}`,
                    debit: 0,
                    credit: round2(Number(b.amountPaid || 0)),
                });
            }
        });

        subPayments.forEach(p => {
            const iso = p.paidAt || p.createdAt || new Date().toISOString();
            const ymd = String(iso).slice(0, 10);
            if (p.status === 'reversed') {
                rawEvents.push({
                    id: `pay_${p.id}`,
                    dateIso: iso,
                    dateYmd: ymd,
                    ref: p.receiptNumber,
                    type: 'reversed',
                    description: `Payment (${p.paymentMethod.toUpperCase()}${p.paymentReference ? ` • ${p.paymentReference}` : ''}) [REVERSED${p.reversalReason ? `: ${p.reversalReason}` : ''}]`,
                    debit: 0,
                    credit: 0,
                });
            } else {
                rawEvents.push({
                    id: `pay_${p.id}`,
                    dateIso: iso,
                    dateYmd: ymd,
                    ref: p.receiptNumber,
                    type: 'payment',
                    description: `Payment (${p.paymentMethod.toUpperCase()}${p.paymentReference ? ` • ${p.paymentReference}` : ''})${p.periodLabel ? ` — ${p.periodLabel}` : ' — Advance / Credit'}`,
                    debit: 0,
                    credit: round2(Number(p.amount || 0)),
                });
            }
        });

        rawEvents.sort((a, b) => {
            const diff = new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime();
            if (diff !== 0) return diff;
            // Invoices before payments on the same timestamp
            return a.type === 'invoice' ? -1 : b.type === 'invoice' ? 1 : 0;
        });

        let openingBalance = 0;
        const entries: StatementEntry[] = [];
        let running = 0;
        let periodDebit = 0;
        let periodCredit = 0;

        rawEvents.forEach(ev => {
            if (stmtFromDate && ev.dateYmd < stmtFromDate) {
                openingBalance = round2(openingBalance + ev.debit - ev.credit);
                return;
            }
            if (stmtToDate && ev.dateYmd > stmtToDate) {
                return;
            }
            if (entries.length === 0) {
                running = openingBalance;
            }
            running = round2(running + ev.debit - ev.credit);
            periodDebit = round2(periodDebit + ev.debit);
            periodCredit = round2(periodCredit + ev.credit);
            entries.push({ ...ev, balance: running });
        });

        const closingBalance = entries.length > 0 ? entries[entries.length - 1].balance : openingBalance;

        return {
            row,
            openingBalance,
            entries,
            periodDebit,
            periodCredit,
            closingBalance,
        };
    }, [statementSubId, balanceRows, bills, payments, stmtFromDate, stmtToDate]);

    const exportBalancesCsv = () => {
        const headers = ['Student Name', 'Class/Grade', 'School', 'Route', 'Parent Name', 'Parent Phone', 'Total Billed (KES)', 'Total Paid (KES)', 'Balance (KES)', 'Status'];
        const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csvRows = [
            headers.map(escape).join(','),
            ...filteredRows.map(r => [
                r.sub.studentName,
                r.sub.gradeOrClass || '',
                r.sub.schoolName,
                r.routeName,
                r.sub.parentName,
                r.sub.parentPhone,
                r.totalBilled.toFixed(2),
                r.totalPaid.toFixed(2),
                r.balance.toFixed(2),
                r.status.toUpperCase()
            ].map(escape).join(','))
        ];
        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Transport-Balances-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    };

    const printBalancesRegister = () => {
        const win = window.open('', '_blank', 'width=960,height=720');
        if (!win) {
            onFlash('err', 'Pop-up blocked. Please allow pop-ups to print the balances register.');
            return;
        }
        const safe = (v: any) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
        const rowsHtml = filteredRows.map((r, i) => `
            <tr>
                <td>${i + 1}</td>
                <td><strong>${safe(r.sub.studentName)}</strong>${r.sub.gradeOrClass ? ` <small>(${safe(r.sub.gradeOrClass)})</small>` : ''}</td>
                <td>${safe(r.sub.schoolName)}</td>
                <td>${safe(r.routeName)}</td>
                <td>${safe(r.sub.parentName)}<br/><small>${safe(r.sub.parentPhone)}</small></td>
                <td class="num">${r.totalBilled.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td class="num">${r.totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td class="num ${r.balance > 0 ? 'due' : r.balance < 0 ? 'cr' : 'ok'}">${r.balance < 0 ? `${Math.abs(r.balance).toLocaleString(undefined, { minimumFractionDigits: 2 })} Cr` : r.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
        `).join('');

        const totBilled = filteredRows.reduce((s, r) => s + r.totalBilled, 0);
        const totPaid = filteredRows.reduce((s, r) => s + r.totalPaid, 0);
        const totBal = filteredRows.reduce((s, r) => s + r.balance, 0);

        win.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Transport Balances Register</title>
        <style>
            @page { size: A4 landscape; margin: 12mm; }
            body { font-family: Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
            .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
            .hdr h1 { margin: 0; font-size: 18px; text-transform: uppercase; }
            .hdr p { margin: 2px 0; font-size: 11px; color: #475569; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; }
            .num { text-align: right; font-variant-numeric: tabular-nums; }
            .due { color: #be123c; font-weight: 700; }
            .ok { color: #047857; font-weight: 700; }
            .cr { color: #4338ca; font-weight: 700; }
            tfoot td { font-weight: 700; background: #f8fafc; }
        </style></head><body>
            <div class="hdr">
                <div>
                    <h1>${safe(operator.businessName)}</h1>
                    <p>${safe(operator.town)}${operator.county ? `, ${safe(operator.county)}` : ''} • Tel: ${safe(operator.phoneNumber)}</p>
                </div>
                <div style="text-align:right">
                    <strong style="font-size:14px;">STUDENT BALANCES REGISTER</strong>
                    <p>Printed: ${new Date().toLocaleString('en-GB')} • ${filteredRows.length} student(s)</p>
                </div>
            </div>
            <table>
                <thead><tr><th>#</th><th>Student</th><th>School</th><th>Route</th><th>Parent</th><th class="num">Billed (KES)</th><th class="num">Paid (KES)</th><th class="num">Balance (KES)</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
                <tfoot><tr><td colspan="5">TOTALS</td><td class="num">${totBilled.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td class="num">${totPaid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td class="num">${totBal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td></tr></tfoot>
            </table>
        </body></html>`);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 200);
    };

    const exportStatementCsv = () => {
        if (!activeStatement) return;
        const headers = ['Date', 'Ref / Receipt #', 'Description', 'Debit (KES)', 'Credit (KES)', 'Balance (KES)'];
        const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const lines: string[] = [headers.map(escape).join(',')];
        if (stmtFromDate) {
            lines.push(['', 'B/F', `Opening Balance before ${stmtFromDate}`, '0.00', '0.00', activeStatement.openingBalance.toFixed(2)].map(escape).join(','));
        }
        activeStatement.entries.forEach(ev => {
            lines.push([ev.dateYmd, ev.ref, ev.description, ev.debit.toFixed(2), ev.credit.toFixed(2), ev.balance.toFixed(2)].map(escape).join(','));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Statement-${activeStatement.row.sub.studentName.replace(/[^a-zA-Z0-9_-]/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    };

    const printStudentStatement = () => {
        if (!activeStatement || !statementPrintRef.current) return;
        const win = window.open('', '_blank', 'width=860,height=900');
        if (!win) {
            onFlash('err', 'Pop-up blocked. Please allow pop-ups to print or save the statement as PDF.');
            return;
        }
        const safeName = activeStatement.row.sub.studentName.replace(/[<>&"]/g, '');
        win.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>Statement - ${safeName}</title>
        <style>
            @page { size: A4 portrait; margin: 12mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.4; }
            .stmt-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1e293b; padding-bottom: 12px; margin-bottom: 14px; }
            .stmt-brand h2 { margin: 0; font-size: 18px; text-transform: uppercase; letter-spacing: 0.02em; }
            .stmt-brand p { margin: 2px 0; color: #475569; font-size: 10.5px; }
            .stmt-title { text-align: right; }
            .stmt-title h3 { margin: 0; font-size: 15px; text-transform: uppercase; color: #312e81; }
            .stmt-title p { margin: 2px 0; color: #475569; font-size: 10px; }
            .stmt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 12px; font-size: 10.5px; }
            .stmt-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
            .stmt-kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
            .stmt-kpi-lbl { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
            .stmt-kpi-val { font-size: 14px; font-weight: 800; margin-top: 2px; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
            th { background: #1e293b; color: #fff; font-size: 9.5px; text-transform: uppercase; }
            .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
            .rev { color: #94a3b8; text-decoration: line-through; }
            .due { color: #be123c; }
            .ok { color: #047857; }
            .cr { color: #4338ca; }
            .stmt-footer { margin-top: 18px; padding-top: 10px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
        </style></head><body>${statementPrintRef.current.innerHTML}</body></html>`);
        win.document.close();
        setTimeout(() => { win.focus(); win.print(); }, 200);
    };

    const sendBalanceSms = async (row: StudentBalanceRow) => {
        if (!row.sub.parentPhone) {
            onFlash('err', 'No parent phone number registered for this student.');
            return;
        }
        setSendingSmsId(row.sub.id);
        try {
            const msg = row.balance > 0
                ? `${operator.businessName}: Dear ${row.sub.parentName}, your transport fee balance for ${row.sub.studentName} (${row.sub.schoolName}) is ${fmtCompact(row.balance)}. Pay via M-Pesa to ${operator.mpesaPhoneNumber || operator.phoneNumber}. Thank you.`
                : `${operator.businessName}: Dear ${row.sub.parentName}, thank you! Transport fees for ${row.sub.studentName} are fully settled (Balance: ${fmtCompact(Math.max(0, row.balance))}).`;
            const res = await apiService.sendSms(row.sub.parentPhone, msg, undefined, 1, smsInstitutionId);
            if (res?.success) {
                onFlash('ok', `Balance SMS sent to ${row.sub.parentPhone}.`);
            } else {
                onFlash('err', res?.message || 'Failed to send balance SMS.');
            }
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to send balance SMS.');
        } finally {
            setSendingSmsId(null);
        }
    };

    return (
        <div className="space-y-5">
            {/* Summary KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Billed</p>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{fmtCompact(kpis.totalBilled)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{balanceRows.length} student account(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Collected</p>
                    <p className="text-xl font-black text-emerald-600 mt-1">{fmtCompact(kpis.totalPaid)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Includes advances &amp; settled bills</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Arrears (Owing)</p>
                    <p className="text-xl font-black text-rose-600 mt-1">{fmtCompact(kpis.totalArrears)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{kpis.owingCount} student(s) with balance</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Advance / Credits</p>
                    <p className="text-xl font-black text-indigo-600 mt-1">{fmtCompact(kpis.totalCredits)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Overpaid student accounts</p>
                </div>
            </div>

            {/* Filters & Export Toolbar */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search student, school, parent, phone..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        />
                    </div>
                    <select value={schoolFilter} onChange={e => setSchoolFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <option value="all">All Schools</option>
                        {schoolOptions.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select value={routeFilter} onChange={e => setRouteFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <option value="all">All Routes</option>
                        {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                    </select>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <option value="all">All Balances</option>
                        <option value="owing">Owing / Arrears</option>
                        <option value="cleared">Cleared (0)</option>
                        <option value="credit">Credit / Advance</option>
                    </select>
                    <select value={sortBy} onChange={e => setSortBy(e.target.value as any)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
                        <option value="balance_desc">Highest Balance</option>
                        <option value="name_asc">Name (A–Z)</option>
                        <option value="school_asc">School (A–Z)</option>
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={exportBalancesCsv}
                        disabled={filteredRows.length === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase disabled:opacity-40"
                    >
                        <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                        type="button"
                        onClick={printBalancesRegister}
                        disabled={filteredRows.length === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-[10px] font-black uppercase disabled:opacity-40"
                    >
                        <Printer className="w-3.5 h-3.5" /> Print Register
                    </button>
                </div>
            </div>

            {/* Balances Register Table */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                        <tr>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">School</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Route</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Parent</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Billed</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Paid</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Balance</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredRows.map(row => (
                            <tr key={row.sub.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">
                                    {row.sub.studentName}
                                    {row.sub.gradeOrClass && <span className="ml-1 text-[10px] font-normal text-slate-400">({row.sub.gradeOrClass})</span>}
                                    <div className="text-[10px] font-normal text-slate-400">
                                        {row.invoiceCount} inv • {row.paymentCount} pay
                                        {row.lastPaymentDate ? ` • Last: ${new Date(row.lastPaymentDate).toLocaleDateString('en-GB')}` : ''}
                                    </div>
                                </td>
                                <td className="px-5 py-3">
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">{row.sub.schoolName}</span>
                                </td>
                                <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{row.routeName}</td>
                                <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                                    {row.sub.parentName}
                                    <div className="font-mono text-[10px] text-slate-400">{row.sub.parentPhone}</div>
                                </td>
                                <td className="px-5 py-3 text-xs text-right font-bold">{fmtCompact(row.totalBilled)}</td>
                                <td className="px-5 py-3 text-xs text-right font-black text-emerald-600">{fmtCompact(row.totalPaid)}</td>
                                <td className={`px-5 py-3 text-xs text-right font-black whitespace-nowrap ${
                                    row.status === 'owing' ? 'text-rose-600' : row.status === 'credit' ? 'text-indigo-600' : 'text-emerald-600'
                                }`}>
                                    {row.status === 'credit' ? `${fmtCompact(Math.abs(row.balance))} Cr` : fmtCompact(row.balance)}
                                </td>
                                <td className="px-5 py-3 text-center">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                        row.status === 'owing'
                                            ? 'bg-rose-50 text-rose-700'
                                            : row.status === 'credit'
                                            ? 'bg-indigo-50 text-indigo-700'
                                            : 'bg-emerald-50 text-emerald-700'
                                    }`}>
                                        {row.status === 'owing' ? <AlertCircle className="w-2.5 h-2.5" /> : row.status === 'credit' ? <Wallet className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                                        {row.status}
                                    </span>
                                </td>
                                <td className="px-5 py-3 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => { setStatementSubId(row.sub.id); setStmtFromDate(''); setStmtToDate(''); }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-black uppercase"
                                        >
                                            <FileText className="w-3 h-3" /> Statement
                                        </button>
                                        {row.status === 'owing' && (
                                            <button
                                                type="button"
                                                disabled={sendingSmsId === row.sub.id}
                                                onClick={() => sendBalanceSms(row)}
                                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[9px] font-black uppercase disabled:opacity-50"
                                                title="Send SMS balance reminder"
                                            >
                                                <Bell className="w-3 h-3" /> {sendingSmsId === row.sub.id ? '...' : 'Remind'}
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {filteredRows.length === 0 && (
                            <tr>
                                <td colSpan={9} className="px-5 py-12 text-center text-xs font-bold text-slate-400">
                                    No student balance records match your filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* ── STUDENT STATEMENT MODAL ── */}
            {activeStatement && (
                <div className="fixed inset-0 z-[900] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setStatementSubId(null)}>
                    <div className="bg-slate-900 border border-slate-700 rounded-[2rem] shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
                        {/* Modal Header */}
                        <div className="p-5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-tight text-white">
                                    Student Fee Statement — {activeStatement.row.sub.studentName}
                                </h3>
                                <p className="text-[10px] font-bold text-indigo-400">
                                    {activeStatement.row.sub.schoolName} • Route: {activeStatement.row.routeName}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    type="date"
                                    value={stmtFromDate}
                                    onChange={e => setStmtFromDate(e.target.value)}
                                    title="From Date"
                                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
                                />
                                <span className="text-slate-500 text-xs font-bold">to</span>
                                <input
                                    type="date"
                                    value={stmtToDate}
                                    onChange={e => setStmtToDate(e.target.value)}
                                    title="To Date"
                                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
                                />
                                {(stmtFromDate || stmtToDate) && (
                                    <button
                                        type="button"
                                        onClick={() => { setStmtFromDate(''); setStmtToDate(''); }}
                                        className="text-[10px] font-black uppercase text-indigo-400 hover:underline px-1"
                                    >
                                        Clear
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setStatementSubId(null)}
                                    className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Printable Statement Sheet */}
                        <div className="flex-1 overflow-y-auto p-5 bg-slate-950/60">
                            <div
                                ref={statementPrintRef}
                                className="bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8 max-w-3xl mx-auto"
                            >
                                {/* Statement Header */}
                                <div className="stmt-header flex flex-wrap justify-between items-start gap-4 border-b-2 border-slate-900 pb-4 mb-4">
                                    <div className="stmt-brand">
                                        <h2 className="text-xl font-black uppercase tracking-tight text-slate-950">{operator.businessName}</h2>
                                        <p className="text-xs text-slate-600">{operator.town}{operator.county ? `, ${operator.county}` : ''}</p>
                                        <p className="text-xs text-slate-600">Tel: {operator.phoneNumber}{operator.email ? ` • ${operator.email}` : ''}</p>
                                        <p className="text-xs font-bold text-slate-700 mt-0.5">M-Pesa Pay: {operator.mpesaPhoneNumber || operator.phoneNumber}</p>
                                    </div>
                                    <div className="stmt-title text-left sm:text-right">
                                        <h3 className="text-base font-black uppercase text-indigo-900">Student Fee Statement</h3>
                                        <p className="text-[11px] text-slate-500">Generated: {new Date().toLocaleString('en-GB')}</p>
                                        <p className="text-[11px] font-bold text-slate-600">
                                            Period: {stmtFromDate || stmtToDate ? `${stmtFromDate || 'Start'} to ${stmtToDate || 'Today'}` : 'All Dates'}
                                        </p>
                                    </div>
                                </div>

                                {/* Student Details Card */}
                                <div className="stmt-grid grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4 text-xs">
                                    <div className="space-y-0.5">
                                        <p><span className="font-bold text-slate-500">Student:</span> <strong className="text-slate-950">{activeStatement.row.sub.studentName}</strong></p>
                                        <p><span className="font-bold text-slate-500">School:</span> {activeStatement.row.sub.schoolName}{activeStatement.row.sub.gradeOrClass ? ` (${activeStatement.row.sub.gradeOrClass})` : ''}</p>
                                        <p><span className="font-bold text-slate-500">Route:</span> {activeStatement.row.routeName}{activeStatement.row.sub.pickupLandmark ? ` • Pickup: ${activeStatement.row.sub.pickupLandmark}` : ''}{activeStatement.row.sub.dropoffLandmark ? ` • Drop-off: ${activeStatement.row.sub.dropoffLandmark}` : ''}</p>
                                    </div>
                                    <div className="space-y-0.5">
                                        <p><span className="font-bold text-slate-500">Parent / Guardian:</span> {activeStatement.row.sub.parentName}</p>
                                        <p><span className="font-bold text-slate-500">Phone:</span> <span className="font-mono">{activeStatement.row.sub.parentPhone}</span></p>
                                        <p><span className="font-bold text-slate-500">Billing:</span> {activeStatement.row.sub.billingCycle.toUpperCase()} • {activeStatement.row.sub.tripPreference.replace('_', ' ').toUpperCase()}</p>
                                    </div>
                                </div>

                                {/* Summary KPIs */}
                                <div className="stmt-kpis grid grid-cols-3 gap-3 mb-5">
                                    <div className="stmt-kpi border border-slate-200 rounded-xl p-3">
                                        <p className="stmt-kpi-lbl text-[9px] font-black uppercase text-slate-400">Total Billed (DR)</p>
                                        <p className="stmt-kpi-val text-sm sm:text-base font-black text-slate-900 mt-0.5">{fmt(activeStatement.periodDebit)}</p>
                                    </div>
                                    <div className="stmt-kpi border border-emerald-200 bg-emerald-50/40 rounded-xl p-3">
                                        <p className="stmt-kpi-lbl text-[9px] font-black uppercase text-emerald-700">Total Paid (CR)</p>
                                        <p className="stmt-kpi-val text-sm sm:text-base font-black text-emerald-700 mt-0.5">{fmt(activeStatement.periodCredit)}</p>
                                    </div>
                                    <div className={`stmt-kpi border rounded-xl p-3 ${
                                        activeStatement.closingBalance > 0
                                            ? 'border-rose-200 bg-rose-50/40'
                                            : activeStatement.closingBalance < 0
                                            ? 'border-indigo-200 bg-indigo-50/40'
                                            : 'border-emerald-200 bg-emerald-50/40'
                                    }`}>
                                        <p className="stmt-kpi-lbl text-[9px] font-black uppercase text-slate-500">Closing Balance</p>
                                        <p className={`stmt-kpi-val text-sm sm:text-base font-black mt-0.5 ${
                                            activeStatement.closingBalance > 0 ? 'due text-rose-700' : activeStatement.closingBalance < 0 ? 'cr text-indigo-700' : 'ok text-emerald-700'
                                        }`}>
                                            {activeStatement.closingBalance < 0
                                                ? `${fmt(Math.abs(activeStatement.closingBalance))} Cr`
                                                : fmt(activeStatement.closingBalance)}
                                        </p>
                                    </div>
                                </div>

                                {/* Ledger Table */}
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-xs">
                                        <thead>
                                            <tr className="bg-slate-900 text-white">
                                                <th className="px-3 py-2 text-left text-[10px] font-black uppercase">Date</th>
                                                <th className="px-3 py-2 text-left text-[10px] font-black uppercase">Ref / Rcpt</th>
                                                <th className="px-3 py-2 text-left text-[10px] font-black uppercase">Description</th>
                                                <th className="px-3 py-2 text-right text-[10px] font-black uppercase">Debit (DR)</th>
                                                <th className="px-3 py-2 text-right text-[10px] font-black uppercase">Credit (CR)</th>
                                                <th className="px-3 py-2 text-right text-[10px] font-black uppercase">Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {stmtFromDate && (
                                                <tr className="bg-slate-50 font-bold">
                                                    <td className="px-3 py-2 border border-slate-200">{stmtFromDate}</td>
                                                    <td className="px-3 py-2 border border-slate-200 font-mono">B/F</td>
                                                    <td className="px-3 py-2 border border-slate-200">Balance Brought Forward</td>
                                                    <td className="px-3 py-2 border border-slate-200 text-right">—</td>
                                                    <td className="px-3 py-2 border border-slate-200 text-right">—</td>
                                                    <td className="px-3 py-2 border border-slate-200 text-right font-black">
                                                        {activeStatement.openingBalance < 0
                                                            ? `${fmt(Math.abs(activeStatement.openingBalance))} Cr`
                                                            : fmt(activeStatement.openingBalance)}
                                                    </td>
                                                </tr>
                                            )}
                                            {activeStatement.entries.map(ev => (
                                                <tr key={ev.id} className={ev.type === 'reversed' || ev.type === 'waived' ? 'rev text-slate-400 line-through' : ''}>
                                                    <td className="px-3 py-2 border border-slate-200 whitespace-nowrap">{new Date(ev.dateIso).toLocaleDateString('en-GB')}</td>
                                                    <td className="px-3 py-2 border border-slate-200 font-mono text-[11px]">{ev.ref}</td>
                                                    <td className="px-3 py-2 border border-slate-200">{ev.description}</td>
                                                    <td className="px-3 py-2 border border-slate-200 num text-right whitespace-nowrap">{ev.debit > 0 ? fmt(ev.debit) : '—'}</td>
                                                    <td className="px-3 py-2 border border-slate-200 num text-right whitespace-nowrap text-emerald-700 font-semibold">{ev.credit > 0 ? fmt(ev.credit) : '—'}</td>
                                                    <td className={`px-3 py-2 border border-slate-200 num text-right whitespace-nowrap font-black ${
                                                        ev.balance > 0 ? 'due text-rose-700' : ev.balance < 0 ? 'cr text-indigo-700' : 'ok text-emerald-700'
                                                    }`}>
                                                        {ev.balance < 0 ? `${fmt(Math.abs(ev.balance))} Cr` : fmt(ev.balance)}
                                                    </td>
                                                </tr>
                                            ))}
                                            {activeStatement.entries.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="px-3 py-8 border border-slate-200 text-center text-slate-400 font-bold">
                                                        No transactions found for this student in the selected period.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="stmt-footer mt-5 pt-3 border-t border-dashed border-slate-300 flex flex-wrap justify-between gap-2 text-[10px] text-slate-500">
                                    <span>Prepared by: {currentUserName || operator.ownerName || operator.businessName}</span>
                                    <span>Official Student Transport Fee Statement • {operator.businessName}</span>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                            <button
                                type="button"
                                disabled={sendingSmsId === activeStatement.row.sub.id}
                                onClick={() => sendBalanceSms(activeStatement.row)}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase disabled:opacity-50"
                            >
                                <Bell className="w-3.5 h-3.5" />
                                {sendingSmsId === activeStatement.row.sub.id ? 'Sending...' : 'SMS Balance'}
                            </button>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={exportStatementCsv}
                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black uppercase"
                                >
                                    <Download className="w-3.5 h-3.5" /> Export CSV
                                </button>
                                <button
                                    type="button"
                                    onClick={printStudentStatement}
                                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase shadow-lg shadow-indigo-600/30"
                                >
                                    <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStatementSubId(null)}
                                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
