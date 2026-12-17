import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Wallet, RefreshCw, Download, Printer, Search, FileText, CheckCircle2,
    AlertTriangle, ArrowUpRight, ArrowDownLeft, Building2, UserCheck, Camera,
    ShieldCheck, X, Calendar, Layers, TrendingUp, Coins, Receipt, Filter
} from 'lucide-react';
import { apiService } from '../../services/apiService';

interface TreasuryTransaction {
    id: string;
    date: string;
    reference: string;
    module: string;
    category: string;
    walletId: string;
    walletType: 'INSTITUTION' | 'TEACHER' | 'PHOTOGRAPHER' | 'PRINT_LAB' | 'SUPER_ADMIN' | 'RETAIL' | 'RESELLER';
    walletOwner: string;
    institutionId: string | null;
    institutionName: string | null;
    flow: 'CREDIT' | 'DEBIT';
    grossAmount: number;
    commissionAmount: number;
    transactionCharge: number;
    netAmount: number;
    paymentMethod: string;
    status: string;
    description: string;
}

interface ActiveWalletSummary {
    walletId: string;
    walletType: 'INSTITUTION' | 'TEACHER' | 'PHOTOGRAPHER' | 'PRINT_LAB' | 'SUPER_ADMIN';
    ownerName: string;
    ownerContact: string;
    institutionId: string | null;
    institutionName: string | null;
    currency: string;
    currentBalance: number;
    pendingBalance: number;
    totalInflows: number;
    totalCommissions: number;
    totalCharges: number;
    totalPayouts: number;
    transactionCount: number;
    lastActivity: string | null;
    isLocked: boolean;
    computedNetBalance: number;
    reconciliationDiff: number;
    isReconciled: boolean;
}

interface ModuleBreakdownRow {
    module: string;
    count: number;
    gross: number;
    commission: number;
    charges: number;
    net: number;
}

interface OverviewPayload {
    summary: {
        grossVolume: number;
        totalCommission: number;
        totalCharges: number;
        netPlatformEarnings: number;
        totalDisbursed: number;
        totalActiveWalletLiability: number;
        superAdminRevenueBalance: number;
        transactionCount: number;
        activeWalletCount: number;
        totalWalletCount: number;
        discrepancyWalletCount: number;
    };
    byModule: ModuleBreakdownRow[];
    modules: string[];
    transactions: TreasuryTransaction[];
    wallets: ActiveWalletSummary[];
}

interface StatementEntry extends TreasuryTransaction {
    debit: number;
    credit: number;
    runningBalance: number;
}

interface WalletStatementPayload {
    wallet: ActiveWalletSummary;
    period: { from: string | null; to: string | null };
    openingBalance: number;
    closingBalance: number;
    liveBalance: number;
    reconciliationDiff: number;
    totals: {
        totalCredits: number;
        totalDebits: number;
        totalCommissions: number;
        totalCharges: number;
        grossVolume: number;
        entryCount: number;
    };
    entries: StatementEntry[];
}

interface Props {
    currentUser?: { id?: string; name?: string; email?: string } | null;
}

const fmtKES = (n: number, currency = 'KES') =>
    `${currency} ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-KE', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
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

const walletTypeBadge = (type: string) => {
    switch (type) {
        case 'INSTITUTION': return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
        case 'TEACHER': return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
        case 'PHOTOGRAPHER': return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
        case 'PRINT_LAB': return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
        case 'SUPER_ADMIN': return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
        default: return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
    }
};

export const SuperAdminTreasuryPanel: React.FC<Props> = ({ currentUser }) => {
    const [subTab, setSubTab] = useState<'breakdown' | 'wallets'>('breakdown');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<OverviewPayload | null>(null);

    // Filters
    const [datePreset, setDatePreset] = useState<'all' | 'today' | '7d' | '30d' | 'month' | 'custom'>('30d');
    const [fromDate, setFromDate] = useState<string>(() => {
        const d = new Date();
        d.setDate(d.getDate() - 30);
        return d.toISOString().slice(0, 10);
    });
    const [toDate, setToDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
    const [moduleFilter, setModuleFilter] = useState<string>('ALL');
    const [walletTypeFilter, setWalletTypeFilter] = useState<string>('ALL');
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [search, setSearch] = useState<string>('');
    const [activeWalletsOnly, setActiveWalletsOnly] = useState<boolean>(true);

    // Statement modal state
    const [selectedWallet, setSelectedWallet] = useState<ActiveWalletSummary | null>(null);
    const [stmtFrom, setStmtFrom] = useState<string>('');
    const [stmtTo, setStmtTo] = useState<string>('');
    const [statement, setStatement] = useState<WalletStatementPayload | null>(null);
    const [stmtLoading, setStmtLoading] = useState(false);
    const [stmtError, setStmtError] = useState<string | null>(null);

    const callTreasuryApi = useCallback(async <T,>(params: Record<string, string>): Promise<T> => {
        const token = await apiService.getAuthToken().catch(() => null);
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const query = new URLSearchParams({
            ...params,
            ...(currentUser?.id ? { userId: String(currentUser.id) } : {}),
        }).toString();
        const resp = await fetch(`/api/superadmin-treasury?${query}`, { headers });
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(json?.error || `Treasury API failed (${resp.status})`);
        return json as T;
    }, [currentUser?.id]);

    const applyDatePreset = (preset: typeof datePreset) => {
        setDatePreset(preset);
        const now = new Date();
        const todayStr = now.toISOString().slice(0, 10);
        if (preset === 'all') {
            setFromDate('');
            setToDate('');
        } else if (preset === 'today') {
            setFromDate(todayStr);
            setToDate(todayStr);
        } else if (preset === '7d') {
            const d = new Date(now);
            d.setDate(d.getDate() - 7);
            setFromDate(d.toISOString().slice(0, 10));
            setToDate(todayStr);
        } else if (preset === '30d') {
            const d = new Date(now);
            d.setDate(d.getDate() - 30);
            setFromDate(d.toISOString().slice(0, 10));
            setToDate(todayStr);
        } else if (preset === 'month') {
            const first = new Date(now.getFullYear(), now.getMonth(), 1);
            setFromDate(first.toISOString().slice(0, 10));
            setToDate(todayStr);
        }
    };

    const loadOverview = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const params: Record<string, string> = { action: 'overview' };
            if (fromDate) params.from = fromDate;
            if (toDate) params.to = toDate;
            if (moduleFilter !== 'ALL') params.module = moduleFilter;
            if (walletTypeFilter !== 'ALL') params.walletType = walletTypeFilter;
            if (statusFilter !== 'ALL') params.status = statusFilter;
            if (search.trim()) params.search = search.trim();
            const res = await callTreasuryApi<OverviewPayload>(params);
            setData(res);
        } catch (err: any) {
            setError(err?.message || 'Failed to load treasury overview.');
        } finally {
            setLoading(false);
        }
    }, [callTreasuryApi, fromDate, toDate, moduleFilter, walletTypeFilter, statusFilter, search]);

    useEffect(() => {
        loadOverview();
    }, [loadOverview]);

    const loadWalletStatement = useCallback(async (wallet: ActiveWalletSummary, from?: string, to?: string) => {
        setSelectedWallet(wallet);
        setStmtLoading(true);
        setStmtError(null);
        try {
            const params: Record<string, string> = {
                action: 'statement',
                walletId: wallet.walletId,
                walletType: wallet.walletType,
            };
            if (from) params.from = from;
            if (to) params.to = to;
            const res = await callTreasuryApi<WalletStatementPayload>(params);
            setStatement(res);
        } catch (err: any) {
            setStmtError(err?.message || 'Failed to load wallet statement.');
        } finally {
            setStmtLoading(false);
        }
    }, [callTreasuryApi]);

    const openStatementForWallet = (wallet: ActiveWalletSummary) => {
        setStmtFrom(fromDate);
        setStmtTo(toDate);
        loadWalletStatement(wallet, fromDate, toDate);
    };

    const openStatementByRef = (walletType: string, walletId: string) => {
        const match = (data?.wallets || []).find(w => w.walletType === walletType && w.walletId === walletId);
        if (match) openStatementForWallet(match);
    };

    const filteredWallets = useMemo(() => {
        const list = data?.wallets || [];
        return list.filter(w => {
            if (walletTypeFilter !== 'ALL' && w.walletType !== walletTypeFilter) return false;
            if (activeWalletsOnly && w.currentBalance <= 0 && w.pendingBalance <= 0 && w.transactionCount === 0 && w.walletType !== 'SUPER_ADMIN') {
                return false;
            }
            if (search.trim()) {
                const q = search.trim().toLowerCase();
                const hay = `${w.ownerName} ${w.ownerContact} ${w.institutionName || ''} ${w.walletType} ${w.walletId}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [data?.wallets, walletTypeFilter, activeWalletsOnly, search]);

    const exportTransactionsCsv = () => {
        if (!data) return;
        downloadCsv(
            `eduai-treasury-breakdown-${fromDate || 'all'}-to-${toDate || 'now'}.csv`,
            ['Date', 'Reference', 'Module', 'Category', 'Wallet Type', 'Wallet Owner', 'Institution', 'Flow', 'Gross (KES)', 'Commission (KES)', 'Tx Charge (KES)', 'Net (KES)', 'Channel', 'Status', 'Description'],
            data.transactions.map(t => [
                fmtDate(t.date), t.reference, t.module, t.category, t.walletType, t.walletOwner,
                t.institutionName || '', t.flow, t.grossAmount.toFixed(2), t.commissionAmount.toFixed(2),
                t.transactionCharge.toFixed(2), t.netAmount.toFixed(2), t.paymentMethod, t.status, t.description
            ])
        );
    };

    const exportWalletsCsv = () => {
        downloadCsv(
            `eduai-active-wallets-${new Date().toISOString().slice(0, 10)}.csv`,
            ['Wallet Type', 'Owner', 'Contact', 'Institution', 'Currency', 'Available Balance', 'Pending Balance', 'Total Inflows', 'Total Commissions', 'Total Charges', 'Total Payouts', 'Tx Count', 'Reconciled', 'Variance', 'Last Activity'],
            filteredWallets.map(w => [
                w.walletType, w.ownerName, w.ownerContact, w.institutionName || '', w.currency,
                w.currentBalance.toFixed(2), w.pendingBalance.toFixed(2), w.totalInflows.toFixed(2),
                w.totalCommissions.toFixed(2), w.totalCharges.toFixed(2), w.totalPayouts.toFixed(2),
                w.transactionCount, w.isReconciled ? 'YES' : 'DISCREPANCY', w.reconciliationDiff.toFixed(2),
                fmtDate(w.lastActivity)
            ])
        );
    };

    const exportStatementCsv = () => {
        if (!statement) return;
        const safeName = statement.wallet.ownerName.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
        downloadCsv(
            `wallet-statement-${safeName}-${stmtFrom || 'all'}-to-${stmtTo || 'now'}.csv`,
            ['Date', 'Reference', 'Module', 'Description', 'Gross (KES)', 'Commission (KES)', 'Tx Charge (KES)', 'Debit (KES)', 'Credit (KES)', 'Running Balance (KES)', 'Status'],
            [
                [stmtFrom || 'Start', 'OPENING', '', 'Opening Balance Brought Forward', '', '', '', '', '', statement.openingBalance.toFixed(2), ''],
                ...statement.entries.map(e => [
                    fmtDate(e.date), e.reference, e.module, e.description,
                    e.grossAmount.toFixed(2), e.commissionAmount.toFixed(2), e.transactionCharge.toFixed(2),
                    e.debit > 0 ? e.debit.toFixed(2) : '', e.credit > 0 ? e.credit.toFixed(2) : '',
                    e.runningBalance.toFixed(2), e.status
                ]),
                [stmtTo || 'Now', 'CLOSING', '', 'Closing Statement Balance', statement.totals.grossVolume.toFixed(2), statement.totals.totalCommissions.toFixed(2), statement.totals.totalCharges.toFixed(2), statement.totals.totalDebits.toFixed(2), statement.totals.totalCredits.toFixed(2), statement.closingBalance.toFixed(2), '']
            ]
        );
    };

    const printWalletStatementPdf = () => {
        if (!statement) return;
        const w = window.open('', '_blank', 'width=1024,height=780');
        if (!w) return;
        const rowsHtml = statement.entries.map(e => `
            <tr>
                <td>${fmtDate(e.date)}</td>
                <td style="font-family:monospace;font-weight:600">${e.reference}</td>
                <td>${e.description}</td>
                <td style="text-align:right">${e.grossAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td style="text-align:right;color:#b45309">${e.commissionAmount > 0 ? e.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;color:#be123c">${e.transactionCharge > 0 ? e.transactionCharge.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;color:#dc2626">${e.debit > 0 ? e.debit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;color:#059669">${e.credit > 0 ? e.credit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                <td style="text-align:right;font-weight:700">${e.runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
        `).join('');

        w.document.write(`<!doctype html><html><head><title>Wallet Statement — ${statement.wallet.ownerName}</title>
        <style>
            body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:28px;font-size:12px}
            .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #4f46e5;padding-bottom:14px;margin-bottom:18px}
            .brand{font-size:20px;font-weight:900;color:#1e1b4b}
            .meta{font-size:11px;color:#475569;margin-top:4px}
            .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
            .card{border:1px solid #e2e8f0;border-radius:10px;padding:10px;background:#f8fafc}
            .card .lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}
            .card .val{font-size:15px;font-weight:800;margin-top:4px}
            table{width:100%;border-collapse:collapse;font-size:11px}
            th{background:#1e293b;color:#fff;text-align:left;padding:7px 8px;font-size:10px;text-transform:uppercase}
            td{border-bottom:1px solid #e2e8f0;padding:6px 8px}
            tr:nth-child(even){background:#f8fafc}
            .footer{margin-top:20px;padding-top:10px;border-top:1px solid #cbd5e1;font-size:10px;color:#64748b;display:flex;justify-content:space-between}
            @media print{body{padding:12px}}
        </style></head><body>
            <div class="header">
                <div>
                    <div class="brand">EDUAI AUTOMATION NETWORK</div>
                    <div class="meta">Official Super Admin Wallet Statement • Support: 0723 348 912 • support@eduai.co.ke</div>
                </div>
                <div style="text-align:right">
                    <div style="font-weight:800;font-size:14px">${statement.wallet.ownerName}</div>
                    <div class="meta">${statement.wallet.walletType} WALLET • ${statement.wallet.ownerContact}</div>
                    <div class="meta">Period: ${stmtFrom || 'Inception'} to ${stmtTo || 'Present'}</div>
                </div>
            </div>
            <div class="grid">
                <div class="card"><div class="lbl">Opening Balance</div><div class="val">${fmtKES(statement.openingBalance, statement.wallet.currency)}</div></div>
                <div class="card"><div class="lbl">Total Credits / Inflows</div><div class="val" style="color:#059669">${fmtKES(statement.totals.totalCredits, statement.wallet.currency)}</div></div>
                <div class="card"><div class="lbl">Commissions &amp; Tx Charges</div><div class="val" style="color:#b45309">${fmtKES(statement.totals.totalCommissions + statement.totals.totalCharges, statement.wallet.currency)}</div></div>
                <div class="card"><div class="lbl">Closing Balance</div><div class="val" style="color:#4f46e5">${fmtKES(statement.closingBalance, statement.wallet.currency)}</div></div>
            </div>
            <table>
                <thead><tr>
                    <th>Date</th><th>Ref</th><th>Description</th>
                    <th style="text-align:right">Gross</th><th style="text-align:right">Commission</th>
                    <th style="text-align:right">Tx Charge</th><th style="text-align:right">Debit</th>
                    <th style="text-align:right">Credit</th><th style="text-align:right">Balance</th>
                </tr></thead>
                <tbody>
                    <tr style="background:#eef2ff;font-weight:700">
                        <td>${stmtFrom || 'Start'}</td><td>OPENING</td><td>Opening Balance Brought Forward</td>
                        <td></td><td></td><td></td><td></td><td></td>
                        <td style="text-align:right">${statement.openingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    </tr>
                    ${rowsHtml || '<tr><td colspan="9" style="text-align:center;padding:16px;color:#64748b">No transactions in selected period.</td></tr>'}
                </tbody>
            </table>
            <div class="footer">
                <span>Generated by Super Admin (${currentUser?.name || currentUser?.email || 'System'}) on ${new Date().toLocaleString('en-KE')}</span>
                <span>Live Wallet Balance: ${fmtKES(statement.liveBalance, statement.wallet.currency)} • Variance: ${fmtKES(statement.reconciliationDiff, statement.wallet.currency)}</span>
            </div>
            <script>window.onload = function(){ window.print(); };</script>
        </body></html>`);
        w.document.close();
    };

    const printExecutiveSummaryPdf = () => {
        if (!data) return;
        const w = window.open('', '_blank', 'width=1024,height=780');
        if (!w) return;
        const modRows = data.byModule.map(m => `
            <tr>
                <td style="font-weight:700">${m.module}</td>
                <td style="text-align:right">${m.count}</td>
                <td style="text-align:right">${m.gross.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td style="text-align:right;color:#b45309;font-weight:700">${m.commission.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td style="text-align:right;color:#be123c">${m.charges.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                <td style="text-align:right;color:#059669;font-weight:700">${m.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            </tr>
        `).join('');

        w.document.write(`<!doctype html><html><head><title>EduAI Platform Treasury Breakdown</title>
        <style>
            body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:28px;font-size:12px}
            .header{border-bottom:2px solid #4f46e5;padding-bottom:12px;margin-bottom:18px;display:flex;justify-content:space-between}
            .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:20px}
            .card{border:1px solid #e2e8f0;border-radius:10px;padding:12px;background:#f8fafc}
            .lbl{font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700}
            .val{font-size:17px;font-weight:900;margin-top:4px}
            table{width:100%;border-collapse:collapse;font-size:11px;margin-top:10px}
            th{background:#1e293b;color:#fff;text-align:left;padding:8px;font-size:10px;text-transform:uppercase}
            td{border-bottom:1px solid #e2e8f0;padding:7px 8px}
        </style></head><body>
            <div class="header">
                <div><div style="font-size:20px;font-weight:900">EDUAI TREASURY &amp; COMMISSION BREAKDOWN</div><div style="color:#64748b;font-size:11px">Period: ${fromDate || 'All Time'} to ${toDate || 'Present'}</div></div>
                <div style="text-align:right;font-size:11px;color:#475569">Generated: ${new Date().toLocaleString('en-KE')}</div>
            </div>
            <div class="grid">
                <div class="card"><div class="lbl">Gross Transaction Volume</div><div class="val">${fmtKES(data.summary.grossVolume)}</div></div>
                <div class="card"><div class="lbl">Platform Commissions</div><div class="val" style="color:#b45309">${fmtKES(data.summary.totalCommission)}</div></div>
                <div class="card"><div class="lbl">Transaction &amp; Bank Charges</div><div class="val" style="color:#be123c">${fmtKES(data.summary.totalCharges)}</div></div>
                <div class="card"><div class="lbl">Net Platform Earnings</div><div class="val" style="color:#059669">${fmtKES(data.summary.netPlatformEarnings)}</div></div>
                <div class="card"><div class="lbl">Total Disbursed (Payouts)</div><div class="val">${fmtKES(data.summary.totalDisbursed)}</div></div>
                <div class="card"><div class="lbl">Active Wallet Liability (${data.summary.activeWalletCount} Wallets)</div><div class="val" style="color:#4f46e5">${fmtKES(data.summary.totalActiveWalletLiability)}</div></div>
            </div>
            <h3 style="margin:14px 0 6px;font-size:13px">Breakdown by Module</h3>
            <table>
                <thead><tr><th>Module</th><th style="text-align:right">Txns</th><th style="text-align:right">Gross (KES)</th><th style="text-align:right">Commission (KES)</th><th style="text-align:right">Charges (KES)</th><th style="text-align:right">Net (KES)</th></tr></thead>
                <tbody>${modRows || '<tr><td colspan="6" style="text-align:center;padding:12px">No settled transactions in period.</td></tr>'}</tbody>
            </table>
            <script>window.onload = function(){ window.print(); };</script>
        </body></html>`);
        w.document.close();
    };

    const s = data?.summary;

    return (
        <div className="space-y-6">
            {/* Header + Global Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/60 border border-white/10 rounded-3xl p-6">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase tracking-widest mb-2">
                        <Coins className="w-3.5 h-3.5" />
                        Super Admin Treasury Engine
                    </div>
                    <h2 className="text-2xl font-black text-white tracking-tight">
                        Transaction Breakdown &amp; Active Wallet Statements
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                        Track gross volume, platform commissions, bank/NCBA charges, and generate auditable running-balance statements for every active wallet.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={loadOverview}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 transition-colors"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                    <button
                        type="button"
                        onClick={subTab === 'breakdown' ? exportTransactionsCsv : exportWalletsCsv}
                        disabled={!data}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-colors shadow-lg shadow-emerald-600/20"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                    </button>
                    <button
                        type="button"
                        onClick={printExecutiveSummaryPdf}
                        disabled={!data}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition-colors shadow-lg shadow-indigo-600/20"
                    >
                        <Printer className="w-3.5 h-3.5" />
                        Executive PDF
                    </button>
                </div>
            </div>

            {/* Date Presets & Filter Bar */}
            <div className="bg-slate-900/50 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-white/10">
                    {([
                        ['today', 'Today'],
                        ['7d', '7D'],
                        ['30d', '30D'],
                        ['month', 'This Month'],
                        ['all', 'All Time'],
                    ] as const).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => applyDatePreset(key)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-colors ${
                                datePreset === key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 text-xs">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <input
                        type="date"
                        value={fromDate}
                        onChange={e => { setFromDate(e.target.value); setDatePreset('custom'); }}
                        className="bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                    />
                    <span className="text-slate-500">to</span>
                    <input
                        type="date"
                        value={toDate}
                        onChange={e => { setToDate(e.target.value); setDatePreset('custom'); }}
                        className="bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                    />
                </div>

                <select
                    value={walletTypeFilter}
                    onChange={e => setWalletTypeFilter(e.target.value)}
                    className="bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200"
                >
                    <option value="ALL">All Wallet Types</option>
                    <option value="INSTITUTION">Institution Wallets</option>
                    <option value="TEACHER">Teacher / Staff Wallets</option>
                    <option value="PHOTOGRAPHER">Photographer Studios</option>
                    <option value="PRINT_LAB">Print Labs</option>
                    <option value="SUPER_ADMIN">Platform Revenue Wallet</option>
                    <option value="RETAIL">Retail Commissions</option>
                    <option value="RESELLER">Reseller Payouts</option>
                </select>

                {subTab === 'breakdown' && (
                    <>
                        <select
                            value={moduleFilter}
                            onChange={e => setModuleFilter(e.target.value)}
                            className="bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200"
                        >
                            <option value="ALL">All Modules</option>
                            {(data?.modules || []).map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <select
                            value={statusFilter}
                            onChange={e => setStatusFilter(e.target.value)}
                            className="bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="PENDING">Pending</option>
                            <option value="PROCESSING">Processing</option>
                            <option value="FAILED">Failed</option>
                        </select>
                    </>
                )}

                <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search ref, M-Pesa code, owner, school..."
                        className="w-full bg-slate-950 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500"
                    />
                </div>
            </div>

            {error && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-400">
                        <span>Gross Transaction Volume</span>
                        <TrendingUp className="w-4 h-4 text-indigo-400" />
                    </div>
                    <p className="text-2xl font-black text-white mt-2">{fmtKES(s?.grossVolume || 0)}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{s?.transactionCount || 0} matching transactions in period</p>
                </div>

                <div className="bg-slate-900/60 border border-amber-500/25 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-amber-300">
                        <span>Platform Commissions Earned</span>
                        <Coins className="w-4 h-4 text-amber-400" />
                    </div>
                    <p className="text-2xl font-black text-amber-300 mt-2">{fmtKES(s?.totalCommission || 0)}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Photo marketplace, retail &amp; convenience commissions</p>
                </div>

                <div className="bg-slate-900/60 border border-rose-500/25 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-rose-300">
                        <span>Transaction &amp; Bank Charges</span>
                        <Receipt className="w-4 h-4 text-rose-400" />
                    </div>
                    <p className="text-2xl font-black text-rose-300 mt-2">{fmtKES(s?.totalCharges || 0)}</p>
                    <p className="text-[11px] text-slate-400 mt-1">NCBA transfer tariffs, withdrawal &amp; gateway charges</p>
                </div>

                <div className="bg-slate-900/60 border border-emerald-500/25 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-emerald-300">
                        <span>Net Platform Revenue</span>
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-2xl font-black text-emerald-300 mt-2">{fmtKES(s?.netPlatformEarnings || 0)}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Platform Revenue Wallet: {fmtKES(s?.superAdminRevenueBalance || 0)}</p>
                </div>

                <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-400">
                        <span>Total Disbursed (Payouts)</span>
                        <ArrowUpRight className="w-4 h-4 text-sky-400" />
                    </div>
                    <p className="text-2xl font-black text-white mt-2">{fmtKES(s?.totalDisbursed || 0)}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Completed M-Pesa / NCBA cash-outs &amp; settlements</p>
                </div>

                <div className="bg-slate-900/60 border border-indigo-500/25 rounded-2xl p-5">
                    <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-indigo-300">
                        <span>Active Wallet Liability</span>
                        <Wallet className="w-4 h-4 text-indigo-400" />
                    </div>
                    <p className="text-2xl font-black text-indigo-300 mt-2">{fmtKES(s?.totalActiveWalletLiability || 0)}</p>
                    <div className="flex items-center gap-2 mt-1 text-[11px]">
                        <span className="text-slate-400">{s?.activeWalletCount || 0} active wallets</span>
                        {(s?.discrepancyWalletCount || 0) > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                                {s?.discrepancyWalletCount} audit flag(s)
                            </span>
                        ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                                All reconciled
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Breakdown by Module Strip */}
            {(data?.byModule || []).length > 0 && (
                <div className="bg-slate-900/50 border border-white/10 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                        <Layers className="w-4 h-4 text-indigo-400" />
                        <h3 className="text-xs font-black uppercase tracking-widest text-slate-200">Commission &amp; Charges Breakdown by Module</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                                    <th className="py-2 pr-4">Module</th>
                                    <th className="py-2 px-3 text-right">Txns</th>
                                    <th className="py-2 px-3 text-right">Gross Volume</th>
                                    <th className="py-2 px-3 text-right">Commission</th>
                                    <th className="py-2 px-3 text-right">Tx Charges</th>
                                    <th className="py-2 pl-3 text-right">Net Settled</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {data!.byModule.map(m => (
                                    <tr key={m.module} className="hover:bg-white/5">
                                        <td className="py-2.5 pr-4 font-bold text-white">{m.module}</td>
                                        <td className="py-2.5 px-3 text-right text-slate-300">{m.count}</td>
                                        <td className="py-2.5 px-3 text-right font-mono text-slate-200">{fmtKES(m.gross)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-300">{fmtKES(m.commission)}</td>
                                        <td className="py-2.5 px-3 text-right font-mono text-rose-300">{fmtKES(m.charges)}</td>
                                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-emerald-300">{fmtKES(m.net)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Sub-tab Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 bg-slate-900 border border-white/10 p-1 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => setSubTab('breakdown')}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                            subTab === 'breakdown' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                        }`}
                    >
                        Transaction Breakdown ({data?.transactions.length || 0})
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('wallets')}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                            subTab === 'wallets' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
                        }`}
                    >
                        Active Wallets &amp; Statements ({filteredWallets.length})
                    </button>
                </div>

                {subTab === 'wallets' && (
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={activeWalletsOnly}
                            onChange={e => setActiveWalletsOnly(e.target.checked)}
                            className="rounded border-white/20 bg-slate-900 text-indigo-600"
                        />
                        Show Active / Non-Zero Wallets Only
                    </label>
                )}
            </div>

            {/* SUB-TAB 1: TRANSACTION BREAKDOWN LEDGER */}
            {subTab === 'breakdown' && (
                <div className="bg-slate-900/60 border border-white/10 rounded-3xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-950/70 text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-3">Ref / Code</th>
                                    <th className="py-3 px-3">Module &amp; Owner</th>
                                    <th className="py-3 px-3 text-right">Gross</th>
                                    <th className="py-3 px-3 text-right">Commission</th>
                                    <th className="py-3 px-3 text-right">Tx Charge</th>
                                    <th className="py-3 px-3 text-right">Net</th>
                                    <th className="py-3 px-3">Status</th>
                                    <th className="py-3 px-4 text-right">Statement</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {loading ? (
                                    <tr><td colSpan={9} className="py-12 text-center text-slate-400">Loading transaction breakdown...</td></tr>
                                ) : (data?.transactions || []).length === 0 ? (
                                    <tr><td colSpan={9} className="py-12 text-center text-slate-400">No transactions match the selected filters.</td></tr>
                                ) : (
                                    data!.transactions.map(t => (
                                        <tr key={t.id} className="hover:bg-white/5 transition-colors">
                                            <td className="py-3 px-4 whitespace-nowrap text-slate-300">{fmtDate(t.date)}</td>
                                            <td className="py-3 px-3 font-mono font-bold text-indigo-300 whitespace-nowrap">{t.reference}</td>
                                            <td className="py-3 px-3">
                                                <div className="flex items-center gap-1.5">
                                                    {t.flow === 'CREDIT' ? (
                                                        <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                                    ) : (
                                                        <ArrowUpRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                                                    )}
                                                    <span className="font-bold text-white">{t.walletOwner}</span>
                                                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase ${walletTypeBadge(t.walletType)}`}>
                                                        {t.module}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">{t.description}</p>
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono font-bold text-white whitespace-nowrap">{fmtKES(t.grossAmount)}</td>
                                            <td className="py-3 px-3 text-right font-mono font-bold text-amber-300 whitespace-nowrap">
                                                {t.commissionAmount > 0 ? fmtKES(t.commissionAmount) : '—'}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono text-rose-300 whitespace-nowrap">
                                                {t.transactionCharge > 0 ? fmtKES(t.transactionCharge) : '—'}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono font-bold text-emerald-300 whitespace-nowrap">{fmtKES(t.netAmount)}</td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                    ['COMPLETED', 'PAID', 'APPROVED'].includes(t.status)
                                                        ? 'bg-emerald-500/20 text-emerald-300'
                                                        : t.status === 'FAILED' || t.status === 'REJECTED'
                                                            ? 'bg-rose-500/20 text-rose-300'
                                                            : 'bg-amber-500/20 text-amber-300'
                                                }`}>
                                                    {t.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                {['INSTITUTION', 'TEACHER', 'PHOTOGRAPHER', 'PRINT_LAB', 'SUPER_ADMIN'].includes(t.walletType) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openStatementByRef(t.walletType, t.walletId)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-indigo-600 text-slate-300 hover:text-white text-[10px] font-black uppercase transition-colors"
                                                    >
                                                        <FileText className="w-3 h-3" />
                                                        Statement
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* SUB-TAB 2: ACTIVE WALLETS DIRECTORY */}
            {subTab === 'wallets' && (
                <div className="bg-slate-900/60 border border-white/10 rounded-3xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-slate-950/70 text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                                    <th className="py-3 px-4">Wallet Owner</th>
                                    <th className="py-3 px-3">Type</th>
                                    <th className="py-3 px-3 text-right">Available Balance</th>
                                    <th className="py-3 px-3 text-right">Total Inflows</th>
                                    <th className="py-3 px-3 text-right">Commissions</th>
                                    <th className="py-3 px-3 text-right">Tx Charges</th>
                                    <th className="py-3 px-3 text-right">Payouts</th>
                                    <th className="py-3 px-3">Audit</th>
                                    <th className="py-3 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {loading ? (
                                    <tr><td colSpan={9} className="py-12 text-center text-slate-400">Loading active wallets...</td></tr>
                                ) : filteredWallets.length === 0 ? (
                                    <tr><td colSpan={9} className="py-12 text-center text-slate-400">No active wallets found.</td></tr>
                                ) : (
                                    filteredWallets.map(w => (
                                        <tr key={`${w.walletType}:${w.walletId}`} className="hover:bg-white/5 transition-colors">
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-white">{w.ownerName}</p>
                                                <p className="text-[11px] text-slate-400">{w.ownerContact}{w.institutionName && w.institutionName !== w.ownerName ? ` • ${w.institutionName}` : ''}</p>
                                            </td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase ${walletTypeBadge(w.walletType)}`}>
                                                    {w.walletType.replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                                                <p className="font-black text-white">{fmtKES(w.currentBalance, w.currency)}</p>
                                                {w.pendingBalance > 0 && (
                                                    <p className="text-[10px] text-amber-300">+{fmtKES(w.pendingBalance, w.currency)} pending</p>
                                                )}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono text-emerald-300 whitespace-nowrap">{fmtKES(w.totalInflows, w.currency)}</td>
                                            <td className="py-3 px-3 text-right font-mono text-amber-300 whitespace-nowrap">{fmtKES(w.totalCommissions, w.currency)}</td>
                                            <td className="py-3 px-3 text-right font-mono text-rose-300 whitespace-nowrap">{fmtKES(w.totalCharges, w.currency)}</td>
                                            <td className="py-3 px-3 text-right font-mono text-slate-300 whitespace-nowrap">{fmtKES(w.totalPayouts, w.currency)}</td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                {w.isReconciled ? (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                                        <CheckCircle2 className="w-3.5 h-3.5" /> OK
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300" title={`Ledger diff: ${fmtKES(w.reconciliationDiff, w.currency)}`}>
                                                        <AlertTriangle className="w-3.5 h-3.5" /> Diff {fmtKES(w.reconciliationDiff, w.currency)}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => openStatementForWallet(w)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black transition-colors"
                                                >
                                                    <FileText className="w-3.5 h-3.5" />
                                                    Generate Statement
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

            {/* PER-WALLET STATEMENT MODAL */}
            {selectedWallet && (
                <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedWallet(null)}>
                    <div
                        className="bg-slate-950 border border-white/15 rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-900/70">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black uppercase ${walletTypeBadge(selectedWallet.walletType)}`}>
                                        {selectedWallet.walletType.replace('_', ' ')} WALLET STATEMENT
                                    </span>
                                    {statement && Math.abs(statement.reconciliationDiff) <= 1 ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Reconciled
                                        </span>
                                    ) : statement ? (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                                            <AlertTriangle className="w-3.5 h-3.5" /> Variance: {fmtKES(statement.reconciliationDiff)}
                                        </span>
                                    ) : null}
                                </div>
                                <h3 className="text-lg font-black text-white mt-1">{selectedWallet.ownerName}</h3>
                                <p className="text-xs text-slate-400">{selectedWallet.ownerContact}</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    type="date"
                                    value={stmtFrom}
                                    onChange={e => setStmtFrom(e.target.value)}
                                    className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                                />
                                <span className="text-slate-500 text-xs">to</span>
                                <input
                                    type="date"
                                    value={stmtTo}
                                    onChange={e => setStmtTo(e.target.value)}
                                    className="bg-slate-900 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                                />
                                <button
                                    type="button"
                                    onClick={() => loadWalletStatement(selectedWallet, stmtFrom, stmtTo)}
                                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                                >
                                    Apply
                                </button>
                                <button
                                    type="button"
                                    onClick={exportStatementCsv}
                                    disabled={!statement}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black"
                                >
                                    <Download className="w-3.5 h-3.5" /> CSV
                                </button>
                                <button
                                    type="button"
                                    onClick={printWalletStatementPdf}
                                    disabled={!statement}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black"
                                >
                                    <Printer className="w-3.5 h-3.5" /> Print / PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedWallet(null)}
                                    className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Body */}
                        <div className="p-5 overflow-y-auto space-y-4">
                            {stmtLoading ? (
                                <div className="py-16 text-center text-slate-400 text-sm">Generating running-balance wallet statement...</div>
                            ) : stmtError ? (
                                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold">{stmtError}</div>
                            ) : statement ? (
                                <>
                                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                                        <div className="p-3.5 rounded-2xl bg-slate-900 border border-white/10">
                                            <p className="text-[10px] uppercase font-black text-slate-400">Opening Balance</p>
                                            <p className="text-base font-black text-white mt-1">{fmtKES(statement.openingBalance, statement.wallet.currency)}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-500/20">
                                            <p className="text-[10px] uppercase font-black text-emerald-400">Total Credits</p>
                                            <p className="text-base font-black text-emerald-300 mt-1">{fmtKES(statement.totals.totalCredits, statement.wallet.currency)}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-slate-900 border border-rose-500/20">
                                            <p className="text-[10px] uppercase font-black text-rose-400">Total Debits</p>
                                            <p className="text-base font-black text-rose-300 mt-1">{fmtKES(statement.totals.totalDebits, statement.wallet.currency)}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-slate-900 border border-amber-500/20">
                                            <p className="text-[10px] uppercase font-black text-amber-400">Commissions + Charges</p>
                                            <p className="text-base font-black text-amber-300 mt-1">{fmtKES(statement.totals.totalCommissions + statement.totals.totalCharges, statement.wallet.currency)}</p>
                                        </div>
                                        <div className="p-3.5 rounded-2xl bg-indigo-950/60 border border-indigo-500/30">
                                            <p className="text-[10px] uppercase font-black text-indigo-300">Closing Balance</p>
                                            <p className="text-base font-black text-white mt-1">{fmtKES(statement.closingBalance, statement.wallet.currency)}</p>
                                        </div>
                                    </div>

                                    <div className="border border-white/10 rounded-2xl overflow-hidden">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-xs">
                                                <thead>
                                                    <tr className="bg-slate-900 text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                                                        <th className="py-2.5 px-3">Date</th>
                                                        <th className="py-2.5 px-3">Ref</th>
                                                        <th className="py-2.5 px-3">Description</th>
                                                        <th className="py-2.5 px-3 text-right">Gross</th>
                                                        <th className="py-2.5 px-3 text-right">Comm.</th>
                                                        <th className="py-2.5 px-3 text-right">Charge</th>
                                                        <th className="py-2.5 px-3 text-right">Debit</th>
                                                        <th className="py-2.5 px-3 text-right">Credit</th>
                                                        <th className="py-2.5 px-3 text-right">Running Bal.</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-white/5">
                                                    <tr className="bg-indigo-500/10 font-bold">
                                                        <td className="py-2.5 px-3 text-slate-300">{stmtFrom || 'Start'}</td>
                                                        <td className="py-2.5 px-3 font-mono text-indigo-300">OPENING</td>
                                                        <td className="py-2.5 px-3 text-white">Opening Balance Brought Forward</td>
                                                        <td colSpan={5} />
                                                        <td className="py-2.5 px-3 text-right font-mono text-white">{fmtKES(statement.openingBalance, statement.wallet.currency)}</td>
                                                    </tr>
                                                    {statement.entries.length === 0 ? (
                                                        <tr><td colSpan={9} className="py-10 text-center text-slate-400">No ledger entries in this date range.</td></tr>
                                                    ) : (
                                                        statement.entries.map(e => (
                                                            <tr key={e.id} className="hover:bg-white/5">
                                                                <td className="py-2.5 px-3 whitespace-nowrap text-slate-300">{fmtDate(e.date)}</td>
                                                                <td className="py-2.5 px-3 font-mono text-indigo-300 whitespace-nowrap">{e.reference}</td>
                                                                <td className="py-2.5 px-3 text-slate-200 max-w-xs truncate">{e.description}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono text-slate-300 whitespace-nowrap">{e.grossAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono text-amber-300 whitespace-nowrap">{e.commissionAmount > 0 ? e.commissionAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono text-rose-300 whitespace-nowrap">{e.transactionCharge > 0 ? e.transactionCharge.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono text-rose-400 whitespace-nowrap">{e.debit > 0 ? e.debit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono text-emerald-400 whitespace-nowrap">{e.credit > 0 ? e.credit.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '—'}</td>
                                                                <td className="py-2.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap">{e.runningBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </>
                            ) : null}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SuperAdminTreasuryPanel;
