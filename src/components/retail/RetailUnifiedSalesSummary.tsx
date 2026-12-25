import React, { useMemo, useState } from 'react';
import type { Institution, RetailSale, RetailStore, User } from '../../types';
import {
    buildUnifiedSalesSummary,
    normalizeRetailSalesForSummary,
    type SaleModeBreakdown,
    type NormalizedSummarySale
} from '../../utils/retailSalesSummaryUtils';
import {
    ChevronDown, ChevronRight, Download, Printer, Search, Store, Users, CreditCard, Receipt, Calendar
} from 'lucide-react';

interface RetailUnifiedSalesSummaryProps {
    sales: RetailSale[];
    stores: RetailStore[];
    users: User[];
    institution?: Institution | null;
    isEducation?: boolean;
}

type GroupView = 'store' | 'agent' | 'mode';
type DatePreset = 'today' | '7d' | '30d' | 'month' | 'all';

const fmtMoney = (n: number) =>
    `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtShortMoney = (n: number) =>
    `KES ${Math.round(Number(n || 0)).toLocaleString()}`;

const modeBadgeStyle = (modeKey: string) => {
    switch (modeKey) {
        case 'mpesa': return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
        case 'cash': return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
        case 'card': return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60';
        case 'bank': return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60';
        case 'credit': return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
        case 'split': return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60';
        default: return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
};

const modeBarColor = (modeKey: string) => {
    switch (modeKey) {
        case 'mpesa': return 'bg-emerald-500';
        case 'cash': return 'bg-amber-500';
        case 'card': return 'bg-indigo-500';
        case 'bank': return 'bg-sky-500';
        case 'credit': return 'bg-rose-500';
        case 'split': return 'bg-violet-500';
        default: return 'bg-slate-500';
    }
};

const getPresetDates = (preset: DatePreset): { start: string; end: string } => {
    const today = new Date();
    const end = today.toISOString().slice(0, 10);
    if (preset === 'all') return { start: '', end: '' };
    if (preset === 'today') return { start: end, end };
    if (preset === 'month') {
        const start = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
        return { start, end };
    }
    const days = preset === '7d' ? 6 : 29;
    const d = new Date(today);
    d.setDate(d.getDate() - days);
    return { start: d.toISOString().slice(0, 10), end };
};

export const RetailUnifiedSalesSummary: React.FC<RetailUnifiedSalesSummaryProps> = ({
    sales,
    stores,
    users,
    institution,
    isEducation
}) => {
    const initialDates = getPresetDates('month');
    const [groupBy, setGroupBy] = useState<GroupView>('store');
    const [datePreset, setDatePreset] = useState<DatePreset>('month');
    const [startDate, setStartDate] = useState(initialDates.start);
    const [endDate, setEndDate] = useState(initialDates.end);
    const [storeFilter, setStoreFilter] = useState('all');
    const [agentFilter, setAgentFilter] = useState('all');
    const [modeFilter, setModeFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
    const [showReceiptsMap, setShowReceiptsMap] = useState<Record<string, boolean>>({});

    // Populate filter dropdowns from ALL sales (unfiltered by dropdowns) so users can always switch freely
    const allNormalized = useMemo(() => normalizeRetailSalesForSummary(sales, stores, users), [sales, stores, users]);

    const storeOptions = useMemo(() => {
        const map = new Map<string, string>();
        (stores || []).forEach(st => { if (st?.id) map.set(st.id, st.name || 'Store'); });
        allNormalized.forEach(s => { if (!map.has(s.storeId)) map.set(s.storeId, s.storeName); });
        return Array.from(map.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
    }, [stores, allNormalized]);

    const agentOptions = useMemo(() => {
        const map = new Map<string, string>();
        allNormalized.forEach(s => { if (!map.has(s.agentId)) map.set(s.agentId, s.agentName); });
        return Array.from(map.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
    }, [allNormalized]);

    const modeOptions = useMemo(() => {
        const map = new Map<string, string>();
        allNormalized.forEach(s => { if (!map.has(s.modeKey)) map.set(s.modeKey, s.modeLabel); });
        return Array.from(map.entries()).map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
    }, [allNormalized]);

    const summary = useMemo(() => {
        return buildUnifiedSalesSummary(sales, stores, users, {
            startDate,
            endDate,
            storeId: storeFilter,
            agentId: agentFilter,
            modeKey: modeFilter,
            search
        });
    }, [sales, stores, users, startDate, endDate, storeFilter, agentFilter, modeFilter, search]);

    const applyPreset = (preset: DatePreset) => {
        setDatePreset(preset);
        const { start, end } = getPresetDates(preset);
        setStartDate(start);
        setEndDate(end);
    };

    const toggleExpand = (id: string) => {
        setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const currentGroupKeys = useMemo(() => {
        if (groupBy === 'store') return summary.stores.map(s => `store:${s.storeId}`);
        if (groupBy === 'agent') return summary.agents.map(a => `agent:${a.agentId}`);
        return summary.modes.map(m => `mode:${m.modeKey}`);
    }, [groupBy, summary]);

    const allExpanded = currentGroupKeys.length > 0 && currentGroupKeys.every(k => expandedIds[k]);

    const handleToggleExpandAll = () => {
        if (allExpanded) {
            setExpandedIds({});
        } else {
            const next: Record<string, boolean> = {};
            currentGroupKeys.forEach(k => { next[k] = true; });
            setExpandedIds(next);
        }
    };

    const handleExportCsv = () => {
        const rows: string[][] = [
            ['Store', 'Sales Agent', 'Payment Mode', 'Orders', 'Units', 'Revenue (KES)']
        ];
        summary.stores.forEach(st => {
            st.agents.forEach(ag => {
                ag.modes.forEach(md => {
                    rows.push([
                        st.storeName,
                        ag.agentName,
                        md.modeLabel,
                        String(md.orders),
                        String(md.units),
                        md.revenue.toFixed(2)
                    ]);
                });
            });
        });
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Retail_Sales_Summary_${startDate || 'all'}_to_${endDate || 'all'}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handlePrint = () => {
        const win = window.open('', '_blank', 'width=960,height=800');
        if (!win) {
            alert('Please allow popups to print the sales summary.');
            return;
        }
        const period = startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Today'}` : 'All Time';
        const storeBlocks = summary.stores.map(st => `
            <div class="store-block">
                <div class="store-hdr">
                    <div>
                        <h3>${st.storeName}</h3>
                        <p class="sub">${st.orders} order(s) • ${st.units} unit(s) • ${st.agents.length} agent(s)</p>
                    </div>
                    <div class="right">
                        <div class="big">${fmtMoney(st.revenue)}</div>
                        <div class="modes">${st.modes.map(m => `<span>${m.modeLabel}: <strong>${fmtShortMoney(m.revenue)}</strong></span>`).join(' • ')}</div>
                    </div>
                </div>
                <table>
                    <thead><tr><th>Sales Agent</th><th>Payment Modes</th><th class="r">Orders</th><th class="r">Units</th><th class="r">Revenue</th><th class="r">Share</th></tr></thead>
                    <tbody>
                        ${st.agents.map(ag => `<tr>
                            <td><strong>${ag.agentName}</strong></td>
                            <td>${ag.modes.map(m => `${m.modeLabel}: ${fmtShortMoney(m.revenue)}`).join(' | ')}</td>
                            <td class="r">${ag.orders}</td>
                            <td class="r">${ag.units}</td>
                            <td class="r"><strong>${fmtMoney(ag.revenue)}</strong></td>
                            <td class="r">${st.revenue > 0 ? ((ag.revenue / st.revenue) * 100).toFixed(1) : '0.0'}%</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        `).join('');

        win.document.write(`<!doctype html><html><head><title>Retail Sales Summary</title><style>
            body{font-family:system-ui,-apple-system,sans-serif;padding:28px;color:#0f172a;max-width:960px;margin:0 auto;}
            .hdr{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:18px;}
            h1{margin:0;font-size:20px;text-transform:uppercase;} h3{margin:0;font-size:14px;text-transform:uppercase;}
            .sub{margin:3px 0 0;color:#64748b;font-size:11px;} .right{text-align:right;}
            .big{font-size:16px;font-weight:900;color:#059669;} .modes{font-size:10px;color:#475569;margin-top:2px;}
            .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px;}
            .kpi{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:#f8fafc;}
            .kpi .lbl{font-size:9px;font-weight:800;text-transform:uppercase;color:#64748b;}
            .kpi .val{font-size:14px;font-weight:900;margin-top:2px;}
            .store-block{border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;margin-bottom:14px;break-inside:avoid;}
            .store-hdr{display:flex;justify-content:space-between;align-items:center;background:#f1f5f9;padding:12px 14px;border-bottom:1px solid #cbd5e1;}
            table{width:100%;border-collapse:collapse;} th,td{padding:8px 12px;border-bottom:1px solid #f1f5f9;font-size:11px;text-align:left;}
            th{font-size:9px;text-transform:uppercase;color:#64748b;background:#fff;} .r{text-align:right;}
            .mode-strip{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px;}
            .pill{padding:5px 10px;border-radius:999px;border:1px solid #e2e8f0;background:#fff;font-size:10px;font-weight:700;}
            @media print{body{padding:10px;}}
        </style></head><body>
            <div class="hdr">
                <div>
                    <h1>${institution?.name || 'Retail'} — Unified Sales Summary</h1>
                    <p class="sub">Period: ${period} • Generated ${new Date().toLocaleString()}</p>
                </div>
                <div class="right"><div class="big">${fmtMoney(summary.totalRevenue)}</div><div class="sub">${summary.totalOrders} orders • ${summary.totalUnits} units</div></div>
            </div>
            <div class="kpis">
                <div class="kpi"><div class="lbl">Total Revenue</div><div class="val">${fmtShortMoney(summary.totalRevenue)}</div></div>
                <div class="kpi"><div class="lbl">Total Orders</div><div class="val">${summary.totalOrders}</div></div>
                <div class="kpi"><div class="lbl">Stores Active</div><div class="val">${summary.stores.length}</div></div>
                <div class="kpi"><div class="lbl">Sales Agents</div><div class="val">${summary.agents.length}</div></div>
            </div>
            <div class="mode-strip">${summary.modes.map(m => `<span class="pill">${m.modeLabel}: ${fmtMoney(m.revenue)} (${m.orders})</span>`).join('')}</div>
            ${storeBlocks || '<p>No sales found for the selected filters.</p>'}
            <script>window.onload=function(){window.print();}</script>
        </body></html>`);
        win.document.close();
    };

    const renderModePills = (modes: SaleModeBreakdown[], compact = false) => (
        <div className="flex flex-wrap gap-1.5">
            {modes.map(m => (
                <span
                    key={m.modeKey}
                    className={`inline-flex items-center gap-1 rounded-lg border font-black uppercase tracking-wider ${compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-0.5 text-[9px]'} ${modeBadgeStyle(m.modeKey)}`}
                >
                    <span>{m.modeLabel}:</span>
                    <span>{fmtShortMoney(m.revenue)}</span>
                    <span className="opacity-70">({m.orders})</span>
                </span>
            ))}
        </div>
    );

    const renderReceiptsPanel = (key: string, saleList: NormalizedSummarySale[]) => {
        const isOpen = Boolean(showReceiptsMap[key]);
        return (
            <div className="border-t border-slate-200/70 dark:border-slate-700/70 pt-3">
                <button
                    type="button"
                    onClick={() => setShowReceiptsMap(prev => ({ ...prev, [key]: !prev[key] }))}
                    className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                    <Receipt className="w-3.5 h-3.5" />
                    {isOpen ? 'Hide' : 'Show'} Individual Transactions ({saleList.length})
                </button>
                {isOpen && (
                    <div className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 max-h-72 overflow-y-auto">
                        <table className="w-full text-left">
                            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Date</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Ref</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Customer</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Store</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Agent</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Mode</th>
                                    <th className="px-3 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {saleList.slice(0, 100).map(s => (
                                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-3 py-2 text-[10px] font-bold text-slate-500 whitespace-nowrap">
                                            {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '—'}
                                        </td>
                                        <td className="px-3 py-2 text-[10px] font-mono text-slate-600 dark:text-slate-300">{s.reference || '—'}</td>
                                        <td className="px-3 py-2 text-[10px] font-bold text-slate-800 dark:text-slate-100 truncate max-w-[160px]">{s.customerName}</td>
                                        <td className="px-3 py-2 text-[10px] font-semibold text-slate-500 truncate max-w-[130px]">{s.storeName}</td>
                                        <td className="px-3 py-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[130px]">{s.agentName}</td>
                                        <td className="px-3 py-2">
                                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase border ${modeBadgeStyle(s.modeKey)}`}>
                                                {s.modeLabel}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-right text-[11px] font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                            {fmtMoney(s.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {saleList.length > 100 && (
                            <p className="px-3 py-2 text-[10px] font-bold text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                                Showing first 100 of {saleList.length} transactions. Narrow filters or export CSV for all rows.
                            </p>
                        )}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-300">
            {/* Filters & Controls */}
            <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-100 dark:border-slate-700 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl w-fit">
                        {([
                            { id: 'today', label: 'Today' },
                            { id: '7d', label: '7 Days' },
                            { id: '30d', label: '30 Days' },
                            { id: 'month', label: 'This Month' },
                            { id: 'all', label: 'All Time' }
                        ] as { id: DatePreset; label: string }[]).map(p => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => applyPreset(p.id)}
                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                    datePreset === p.id
                                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={handleToggleExpandAll}
                            disabled={currentGroupKeys.length === 0}
                            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            {allExpanded ? 'Collapse All' : 'Expand All'}
                        </button>
                        <button
                            type="button"
                            onClick={handleExportCsv}
                            disabled={summary.totalOrders === 0}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            <Download className="w-3.5 h-3.5" /> Export CSV
                        </button>
                        <button
                            type="button"
                            onClick={handlePrint}
                            disabled={summary.totalOrders === 0}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-[10px] font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            <Printer className="w-3.5 h-3.5" /> Print Summary
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Calendar className="w-3 h-3" /> Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => { setStartDate(e.target.value); setDatePreset('all'); }}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Calendar className="w-3 h-3" /> End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={e => { setEndDate(e.target.value); setDatePreset('all'); }}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">{isEducation ? 'Store / Dept' : 'Store'}</label>
                        <select
                            value={storeFilter}
                            onChange={e => setStoreFilter(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Stores ({storeOptions.length})</option>
                            {storeOptions.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Sales Agent</label>
                        <select
                            value={agentFilter}
                            onChange={e => setAgentFilter(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Agents ({agentOptions.length})</option>
                            {agentOptions.map(ag => <option key={ag.id} value={ag.id}>{ag.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Payment Mode</label>
                        <select
                            value={modeFilter}
                            onChange={e => setModeFilter(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Modes ({modeOptions.length})</option>
                            {modeOptions.map(md => <option key={md.key} value={md.key}>{md.label}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Search</label>
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Store, agent, mode..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* KPI Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-5 shadow-lg">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Total Revenue</p>
                    <p className="text-2xl font-black mt-1 tracking-tight">{fmtMoney(summary.totalRevenue)}</p>
                    <p className="text-[10px] font-semibold text-slate-300 mt-1">
                        Avg order: {summary.totalOrders > 0 ? fmtShortMoney(summary.totalRevenue / summary.totalOrders) : 'KES 0'}
                    </p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Orders &amp; Units</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{summary.totalOrders.toLocaleString()}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">{summary.totalUnits.toLocaleString()} total unit(s) sold</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Coverage</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {summary.stores.length} <span className="text-sm font-bold text-slate-400">store{summary.stores.length === 1 ? '' : 's'}</span>
                    </p>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">{summary.agents.length} active sales agent(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Sales by Payment Mode</p>
                    {summary.modes.length > 0 ? (
                        <div className="space-y-1.5">
                            {summary.modes.slice(0, 4).map(m => {
                                const pct = summary.totalRevenue > 0 ? (m.revenue / summary.totalRevenue) * 100 : 0;
                                return (
                                    <div key={m.modeKey} className="space-y-0.5">
                                        <div className="flex items-center justify-between text-[10px] font-black">
                                            <span className="text-slate-700 dark:text-slate-200 uppercase">{m.modeLabel}</span>
                                            <span className="text-slate-900 dark:text-white">{fmtShortMoney(m.revenue)} <span className="text-slate-400 font-bold">({pct.toFixed(0)}%)</span></span>
                                        </div>
                                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                            <div className={`h-full rounded-full ${modeBarColor(m.modeKey)}`} style={{ width: `${Math.min(100, pct)}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-xs text-slate-400 font-bold">No mode data</p>
                    )}
                </div>
            </div>

            {/* Single Unified Expandable Summary List */}
            <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">
                            Unified Sales Summary List
                        </h3>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
                            Click any row to expand full breakdown (stores, sales agents, payment modes &amp; receipts)
                        </p>
                    </div>
                    <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl w-fit">
                        <button
                            type="button"
                            onClick={() => setGroupBy('store')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                groupBy === 'store' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                            }`}
                        >
                            <Store className="w-3.5 h-3.5" /> Per Store
                        </button>
                        <button
                            type="button"
                            onClick={() => setGroupBy('agent')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                groupBy === 'agent' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                            }`}
                        >
                            <Users className="w-3.5 h-3.5" /> Per Agent
                        </button>
                        <button
                            type="button"
                            onClick={() => setGroupBy('mode')}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                groupBy === 'mode' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                            }`}
                        >
                            <CreditCard className="w-3.5 h-3.5" /> Per Mode
                        </button>
                    </div>
                </div>

                {summary.totalOrders === 0 ? (
                    <div className="p-16 text-center space-y-2">
                        <p className="text-sm font-black uppercase tracking-widest text-slate-400">No sales found</p>
                        <p className="text-xs text-slate-400">Try expanding the date range or clearing filters.</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                        {/* GROUPED BY STORE (Primary unified view with inline Agent + Mode + Expandable Store Details) */}
                        {groupBy === 'store' && summary.stores.map(st => {
                            const key = `store:${st.storeId}`;
                            const isOpen = Boolean(expandedIds[key]);
                            const sharePct = summary.totalRevenue > 0 ? (st.revenue / summary.totalRevenue) * 100 : 0;

                            return (
                                <div key={key} className="transition-colors">
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(key)}
                                        className={`w-full text-left px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors ${isOpen ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
                                    >
                                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                            <div className={`p-1.5 rounded-lg mt-0.5 sm:mt-0 shrink-0 ${isOpen ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                                                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                            </div>
                                            <div className="min-w-0 space-y-1.5 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white truncate">{st.storeName}</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[9px] font-black uppercase">
                                                        {st.orders} order{st.orders === 1 ? '' : 's'}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[9px] font-black uppercase">
                                                        {st.agents.length} agent{st.agents.length === 1 ? '' : 's'}
                                                    </span>
                                                    <span className="text-[9px] font-bold text-slate-400 uppercase">{st.units} units</span>
                                                </div>
                                                {renderModePills(st.modes, true)}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 shrink-0 pl-9 lg:pl-0">
                                            <div className="hidden sm:block w-28">
                                                <div className="flex justify-between text-[9px] font-black text-slate-400 mb-0.5">
                                                    <span>Share</span>
                                                    <span>{sharePct.toFixed(1)}%</span>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, sharePct)}%` }} />
                                                </div>
                                            </div>
                                            <div className="text-right min-w-[130px]">
                                                <p className="text-base font-black text-emerald-600 dark:text-emerald-400">{fmtMoney(st.revenue)}</p>
                                                <p className="text-[9px] font-black uppercase tracking-wider text-indigo-500">
                                                    {isOpen ? 'Click to collapse' : 'Expand details'}
                                                </p>
                                            </div>
                                        </div>
                                    </button>

                                    {isOpen && (
                                        <div className="px-5 sm:px-8 pb-6 pt-3 bg-slate-50/70 dark:bg-slate-900/40 border-t border-indigo-100 dark:border-indigo-900/40 space-y-5">
                                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                                {/* Per Agent breakdown inside this store */}
                                                <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                                                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                            <Users className="w-3.5 h-3.5 text-indigo-500" /> Sales per Agent — {st.storeName}
                                                        </span>
                                                        <span className="text-[9px] font-bold text-slate-400 uppercase">{st.agents.length} agent(s)</span>
                                                    </div>
                                                    <div className="overflow-x-auto">
                                                        <table className="w-full text-left">
                                                            <thead>
                                                                <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/30">
                                                                    <th className="px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Agent</th>
                                                                    <th className="px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400">Payment Mode Split</th>
                                                                    <th className="px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400 text-right">Orders</th>
                                                                    <th className="px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400 text-right">Revenue</th>
                                                                    <th className="px-4 py-2 text-[9px] font-black uppercase tracking-wider text-slate-400 text-right">%</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                                                {st.agents.map(ag => {
                                                                    const agPct = st.revenue > 0 ? (ag.revenue / st.revenue) * 100 : 0;
                                                                    return (
                                                                        <tr key={ag.agentId} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                                                                            <td className="px-4 py-2.5 text-xs font-black text-slate-900 dark:text-white whitespace-nowrap">{ag.agentName}</td>
                                                                            <td className="px-4 py-2.5">{renderModePills(ag.modes, true)}</td>
                                                                            <td className="px-4 py-2.5 text-right text-xs font-bold text-slate-600 dark:text-slate-300">{ag.orders}</td>
                                                                            <td className="px-4 py-2.5 text-right text-xs font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{fmtMoney(ag.revenue)}</td>
                                                                            <td className="px-4 py-2.5 text-right text-[10px] font-bold text-slate-400">{agPct.toFixed(1)}%</td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>

                                                {/* Per Payment Mode breakdown inside this store */}
                                                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <CreditCard className="w-3.5 h-3.5 text-emerald-500" /> By Payment Mode
                                                    </span>
                                                    <div className="space-y-2.5">
                                                        {st.modes.map(m => {
                                                            const mPct = st.revenue > 0 ? (m.revenue / st.revenue) * 100 : 0;
                                                            return (
                                                                <div key={m.modeKey} className="space-y-1">
                                                                    <div className="flex items-center justify-between text-[11px] font-bold">
                                                                        <span className="font-black uppercase text-slate-700 dark:text-slate-200">{m.modeLabel} <span className="text-slate-400 font-semibold">({m.orders})</span></span>
                                                                        <span className="font-black text-slate-900 dark:text-white">{fmtMoney(m.revenue)}</span>
                                                                    </div>
                                                                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                                                        <div className={`h-full rounded-full ${modeBarColor(m.modeKey)}`} style={{ width: `${Math.min(100, mPct)}%` }} />
                                                                    </div>
                                                                    <p className="text-[9px] font-bold text-slate-400 text-right">{mPct.toFixed(1)}% of store sales • {m.units} units</p>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>

                                            {renderReceiptsPanel(key, st.sales)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* GROUPED BY SALES AGENT */}
                        {groupBy === 'agent' && summary.agents.map(ag => {
                            const key = `agent:${ag.agentId}`;
                            const isOpen = Boolean(expandedIds[key]);
                            const sharePct = summary.totalRevenue > 0 ? (ag.revenue / summary.totalRevenue) * 100 : 0;

                            return (
                                <div key={key}>
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(key)}
                                        className={`w-full text-left px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors ${isOpen ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
                                    >
                                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                            <div className={`p-1.5 rounded-lg mt-0.5 sm:mt-0 shrink-0 ${isOpen ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                                                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                            </div>
                                            <div className="min-w-0 space-y-1.5 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white truncate">{ag.agentName}</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[9px] font-black uppercase">{ag.orders} orders</span>
                                                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[9px] font-black uppercase">{ag.stores.length} store{ag.stores.length === 1 ? '' : 's'}</span>
                                                </div>
                                                {renderModePills(ag.modes, true)}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0 pl-9 lg:pl-0">
                                            <p className="text-base font-black text-emerald-600 dark:text-emerald-400">{fmtMoney(ag.revenue)}</p>
                                            <p className="text-[9px] font-bold text-slate-400">{sharePct.toFixed(1)}% of total</p>
                                        </div>
                                    </button>
                                    {isOpen && (
                                        <div className="px-5 sm:px-8 pb-6 pt-3 bg-slate-50/70 dark:bg-slate-900/40 border-t border-indigo-100 dark:border-indigo-900/40 space-y-4">
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <Store className="w-3.5 h-3.5 text-indigo-500" /> Stores Sold From
                                                    </span>
                                                    {ag.stores.map(st => (
                                                        <div key={st.storeId} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-700/60 last:border-0">
                                                            <span className="font-bold text-slate-800 dark:text-slate-100">{st.storeName} <span className="text-[10px] text-slate-400">({st.orders} orders)</span></span>
                                                            <span className="font-black text-emerald-600 dark:text-emerald-400">{fmtMoney(st.revenue)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <CreditCard className="w-3.5 h-3.5 text-emerald-500" /> Payment Modes
                                                    </span>
                                                    {ag.modes.map(m => {
                                                        const pct = ag.revenue > 0 ? (m.revenue / ag.revenue) * 100 : 0;
                                                        return (
                                                            <div key={m.modeKey} className="space-y-1">
                                                                <div className="flex justify-between text-xs font-bold">
                                                                    <span className="uppercase text-slate-700 dark:text-slate-200">{m.modeLabel} ({m.orders})</span>
                                                                    <span className="font-black text-slate-900 dark:text-white">{fmtMoney(m.revenue)}</span>
                                                                </div>
                                                                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                                                    <div className={`h-full rounded-full ${modeBarColor(m.modeKey)}`} style={{ width: `${Math.min(100, pct)}%` }} />
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                            {renderReceiptsPanel(key, ag.sales)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* GROUPED BY PAYMENT MODE */}
                        {groupBy === 'mode' && summary.modes.map(md => {
                            const key = `mode:${md.modeKey}`;
                            const isOpen = Boolean(expandedIds[key]);
                            const sharePct = summary.totalRevenue > 0 ? (md.revenue / summary.totalRevenue) * 100 : 0;

                            return (
                                <div key={key}>
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(key)}
                                        className={`w-full text-left px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors ${isOpen ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <div className={`p-1.5 rounded-lg shrink-0 ${isOpen ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500'}`}>
                                                {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                            </div>
                                            <span className={`px-3 py-1 rounded-xl border text-xs font-black uppercase tracking-wider ${modeBadgeStyle(md.modeKey)}`}>
                                                {md.modeLabel}
                                            </span>
                                            <span className="text-[10px] font-black uppercase text-slate-500">{md.orders} orders • {md.stores.length} store(s) • {md.agents.length} agent(s)</span>
                                        </div>
                                        <div className="flex items-center gap-4 shrink-0 pl-9 sm:pl-0">
                                            <div className="hidden sm:block w-28">
                                                <div className="flex justify-between text-[9px] font-black text-slate-400 mb-0.5">
                                                    <span>Share</span>
                                                    <span>{sharePct.toFixed(1)}%</span>
                                                </div>
                                                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                    <div className={`h-full rounded-full ${modeBarColor(md.modeKey)}`} style={{ width: `${Math.min(100, sharePct)}%` }} />
                                                </div>
                                            </div>
                                            <p className="text-base font-black text-emerald-600 dark:text-emerald-400 min-w-[130px] text-right">{fmtMoney(md.revenue)}</p>
                                        </div>
                                    </button>
                                    {isOpen && (
                                        <div className="px-5 sm:px-8 pb-6 pt-3 bg-slate-50/70 dark:bg-slate-900/40 border-t border-indigo-100 dark:border-indigo-900/40 space-y-4">
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <Store className="w-3.5 h-3.5 text-indigo-500" /> Stores ({md.modeLabel})
                                                    </span>
                                                    {md.stores.map(st => (
                                                        <div key={st.storeId} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-700/60 last:border-0">
                                                            <span className="font-bold text-slate-800 dark:text-slate-100">{st.storeName} <span className="text-[10px] text-slate-400">({st.orders})</span></span>
                                                            <span className="font-black text-emerald-600 dark:text-emerald-400">{fmtMoney(st.revenue)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <Users className="w-3.5 h-3.5 text-emerald-500" /> Sales Agents ({md.modeLabel})
                                                    </span>
                                                    {md.agents.map(ag => (
                                                        <div key={ag.agentId} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-700/60 last:border-0">
                                                            <span className="font-bold text-slate-800 dark:text-slate-100">{ag.agentName} <span className="text-[10px] text-slate-400">({ag.orders})</span></span>
                                                            <span className="font-black text-emerald-600 dark:text-emerald-400">{fmtMoney(ag.revenue)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            {renderReceiptsPanel(key, md.sales)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
