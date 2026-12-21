import React, { useEffect, useMemo, useState } from 'react';
import {
    Camera, Cloud, Wallet, TrendingUp, ShoppingBag, MessageSquare,
    Calendar, Plus, ArrowUpRight, HardDrive, Sparkles, CheckCircle2,
    Clock, Users, BarChart3, PieChart as PieChartIcon, Layers
} from 'lucide-react';
import type { PhotoEvent, PhotoOrder, PhotoWithdrawal, Photographer } from '../../types';
import type { StaffContext, StudioStaffAssignment, StudioProductionJob, PayoutSummary } from '../../services/photoTeamService';
import { photoVaultService, type PhotoVaultOverview } from '../../services/photoVaultService';
import { photoSmsService, type PhotoSmsOverview } from '../../services/photoSmsService';

type DashboardTargetTab =
    | 'dashboard'
    | 'events'
    | 'vault'
    | 'sms'
    | 'team'
    | 'prints'
    | 'bookings'
    | 'clients'
    | 'packages'
    | 'branding'
    | 'sales'
    | 'withdrawals';

interface Props {
    photographer: Photographer;
    events: PhotoEvent[];
    orders: PhotoOrder[];
    withdrawals: PhotoWithdrawal[];
    myStorage: {
        usedBytes: number;
        activePhotos: number;
        quotaGb: number;
        quotaBytes: number;
        tier: string;
        sales30d: number;
        retentionDays: number;
        gracePeriodDays: number;
        totalDeleteDays: number;
        nextTierName: string | null;
        nextTierGb: number | null;
        nextTierSalesNeeded: number;
        isOverride: boolean;
    } | null;
    staffContext: StaffContext | null;
    myAssignments: StudioStaffAssignment[];
    myProductionJobs: StudioProductionJob[];
    myPayoutSummary: PayoutSummary;
    onNavigateTab: (tab: DashboardTargetTab) => void;
    onOpenEvent: (event: PhotoEvent) => void;
    onNewEvent: () => void;
    onOpenWithdraw: () => void;
}

const fmtKes = (n: number) =>
    `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const fmtBytes = (bytes: number) => {
    const b = Math.max(0, Number(bytes || 0));
    if (b >= 1073741824) return `${(b / 1073741824).toFixed(2)} GB`;
    if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
    if (b >= 1024) return `${(b / 1024).toFixed(0)} KB`;
    return `${b} B`;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shortDayLabel = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const PhotographerOverviewTab: React.FC<Props> = ({
    photographer,
    events,
    orders,
    withdrawals,
    myStorage,
    staffContext,
    myAssignments,
    myProductionJobs,
    myPayoutSummary,
    onNavigateTab,
    onOpenEvent,
    onNewEvent,
    onOpenWithdraw,
}) => {
    const canViewSales = staffContext ? staffContext.canViewSales : true;
    const canWithdraw = staffContext ? staffContext.canWithdraw : true;

    const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const [vault, setVault] = useState<PhotoVaultOverview | null>(null);
    const [sms, setSms] = useState<PhotoSmsOverview | null>(null);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            photoVaultService.getMyVault(photographer.id).catch(() => null),
            photoSmsService.getOverview(photographer.id).catch(() => null),
        ]).then(([v, s]) => {
            if (cancelled) return;
            if (v) setVault(v);
            if (s) setSms(s);
        });
        return () => { cancelled = true; };
    }, [photographer.id]);

    const paidOrders = useMemo(
        () => orders.filter(o => o.status === 'paid' || o.status === 'settled'),
        [orders]
    );

    // 30d vs prior 30d trend
    const periodStats = useMemo(() => {
        const now = Date.now();
        const ms30 = 30 * 86400000;
        let current30 = 0;
        let prev30 = 0;
        let photosSold30 = 0;
        for (const o of paidOrders) {
            const ts = new Date(o.createdAt || 0).getTime();
            const amt = Number(o.photographerNet || o.grossAmount || 0);
            const qty = Array.isArray((o as any).photoIds) ? (o as any).photoIds.length : Math.max(1, Number((o as any).photoCount || 1));
            if (now - ts <= ms30) {
                current30 += amt;
                photosSold30 += qty;
            } else if (now - ts <= ms30 * 2) {
                prev30 += amt;
            }
        }
        const deltaPct = prev30 > 0 ? Math.round(((current30 - prev30) / prev30) * 100) : current30 > 0 ? 100 : 0;
        return { current30, prev30, deltaPct, photosSold30 };
    }, [paidOrders]);

    // Daily trend series for area/bar chart
    const trendSeries = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const buckets: Array<{ key: string; label: string; revenue: number; orders: number; uploads: number }> = [];
        const map = new Map<string, number>();

        for (let i = rangeDays - 1; i >= 0; i--) {
            const d = new Date(today.getTime() - i * 86400000);
            const k = dayKey(d);
            map.set(k, buckets.length);
            buckets.push({ key: k, label: shortDayLabel(d), revenue: 0, orders: 0, uploads: 0 });
        }

        for (const o of paidOrders) {
            const dt = new Date(o.createdAt || 0);
            if (isNaN(dt.getTime())) continue;
            const idx = map.get(dayKey(dt));
            if (idx !== undefined) {
                buckets[idx].revenue += Number(o.photographerNet || o.grossAmount || 0);
                buckets[idx].orders += 1;
            }
        }

        for (const ev of events) {
            const dt = new Date(ev.createdAt || ev.eventDate || 0);
            if (isNaN(dt.getTime())) continue;
            const idx = map.get(dayKey(dt));
            if (idx !== undefined) {
                buckets[idx].uploads += Number(ev.photoCount || 0);
            }
        }

        return buckets;
    }, [paidOrders, events, rangeDays]);

    const maxTrendVal = useMemo(() => {
        const vals = trendSeries.map(b => (canViewSales ? b.revenue : b.uploads));
        return Math.max(1, ...vals);
    }, [trendSeries, canViewSales]);

    const totalRangeRevenue = useMemo(
        () => trendSeries.reduce((sum, b) => sum + b.revenue, 0),
        [trendSeries]
    );
    const totalRangeOrders = useMemo(
        () => trendSeries.reduce((sum, b) => sum + b.orders, 0),
        [trendSeries]
    );

    // Revenue / balance donut breakdown
    const donutSegments = useMemo(() => {
        const available = Math.max(0, Number(photographer.availableBalance || 0));
        const pending = Math.max(0, Number(photographer.pendingBalance || 0));
        const withdrawn = Math.max(0, Number(photographer.totalWithdrawn || 0));
        const raw = [
            { label: 'Available Wallet', value: available, color: '#10b981' },
            { label: 'Pending Hold (24h)', value: pending, color: '#f59e0b' },
            { label: 'Withdrawn to M-Pesa', value: withdrawn, color: '#6366f1' },
        ];
        const total = raw.reduce((s, r) => s + r.value, 0);
        return { segments: raw, total };
    }, [photographer.availableBalance, photographer.pendingBalance, photographer.totalWithdrawn]);

    // Top events horizontal bar chart
    const topEvents = useMemo(() => {
        const revByEvent = new Map<string, { revenue: number; orders: number }>();
        for (const o of paidOrders) {
            const eid = String(o.eventId || '');
            const prev = revByEvent.get(eid) || { revenue: 0, orders: 0 };
            prev.revenue += Number(o.photographerNet || o.grossAmount || 0);
            prev.orders += 1;
            revByEvent.set(eid, prev);
        }
        return [...events]
            .map(ev => {
                const stats = revByEvent.get(ev.id) || { revenue: 0, orders: 0 };
                return {
                    event: ev,
                    revenue: stats.revenue,
                    orders: stats.orders,
                    photos: Number(ev.photoCount || 0),
                };
            })
            .sort((a, b) => (canViewSales ? (b.revenue - a.revenue || b.photos - a.photos) : (b.photos - a.photos)))
            .slice(0, 5);
    }, [events, paidOrders, canViewSales]);

    const maxTopMetric = useMemo(() => {
        if (!topEvents.length) return 1;
        return Math.max(1, ...topEvents.map(t => (canViewSales && t.revenue > 0 ? t.revenue : t.photos)));
    }, [topEvents, canViewSales]);

    // Storage metrics
    const eventStoragePct = myStorage && myStorage.quotaBytes > 0
        ? Math.min(100, (myStorage.usedBytes / myStorage.quotaBytes) * 100)
        : 0;
    const vaultUsedBytes = Number(vault?.usedBytes || 0);
    const vaultQuotaBytes = Number(vault?.quotaBytes || 0);
    const vaultPct = vaultQuotaBytes > 0 ? Math.min(100, (vaultUsedBytes / vaultQuotaBytes) * 100) : 0;
    const totalPhotosHosted = useMemo(
        () => events.reduce((sum, ev) => sum + Number(ev.photoCount || 0), 0),
        [events]
    );
    const publishedCount = useMemo(
        () => events.filter(ev => ev.status === 'published').length,
        [events]
    );

    // SVG area path builder
    const chartW = 600;
    const chartH = 190;
    const padX = 12;
    const padY = 16;
    const plotW = chartW - padX * 2;
    const plotH = chartH - padY * 2;

    const chartPoints = useMemo(() => {
        const n = Math.max(1, trendSeries.length);
        return trendSeries.map((b, i) => {
            const val = canViewSales ? b.revenue : b.uploads;
            const x = n === 1 ? padX + plotW / 2 : padX + (i / (n - 1)) * plotW;
            const y = padY + plotH - (val / maxTrendVal) * plotH;
            return { x, y, val, bucket: b };
        });
    }, [trendSeries, maxTrendVal, canViewSales, plotW, plotH]);

    const linePath = useMemo(() => {
        if (!chartPoints.length) return '';
        return chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    }, [chartPoints]);

    const areaPath = useMemo(() => {
        if (!chartPoints.length) return '';
        const first = chartPoints[0];
        const last = chartPoints[chartPoints.length - 1];
        return `${linePath} L ${last.x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`;
    }, [linePath, chartPoints, plotH]);

    // Donut geometry
    const donutRadius = 52;
    const donutCirc = 2 * Math.PI * donutRadius;

    // Storage circular gauge geometry
    const gaugeR = 38;
    const gaugeCirc = 2 * Math.PI * gaugeR;
    const gaugeOffset = gaugeCirc * (1 - eventStoragePct / 100);

    const activeHover = hoveredIdx !== null ? chartPoints[hoveredIdx] : null;
    const openProdJobs = myProductionJobs.filter(j => j.stage !== 'completed').length;

    return (
        <div className="space-y-6">
            {/* Quick Actions Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-slate-900 text-white rounded-3xl p-5 shadow-lg">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-widest">
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        {staffContext && !staffContext.isOwner ? `${staffContext.roleLabel} Workspace` : 'Studio Command Overview'}
                    </div>
                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                        Welcome back, {photographer.businessName || photographer.displayName}
                    </h2>
                    <p className="text-xs text-indigo-100/90">
                        {publishedCount} live {publishedCount === 1 ? 'gallery' : 'galleries'} · {totalPhotosHosted.toLocaleString()} event photos · {vault?.fileCount || 0} Cloud Vault files
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={onNewEvent}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-black uppercase tracking-wider shadow-xs"
                    >
                        <Plus className="w-4 h-4" /> New Event
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigateTab('vault')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black uppercase tracking-wider"
                    >
                        <Cloud className="w-4 h-4" /> Cloud Vault
                    </button>
                    <button
                        type="button"
                        onClick={() => onNavigateTab('sms')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black uppercase tracking-wider"
                    >
                        <MessageSquare className="w-4 h-4" /> Studio SMS
                    </button>
                    {canWithdraw && (
                        <button
                            type="button"
                            onClick={onOpenWithdraw}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider"
                        >
                            <Wallet className="w-4 h-4" /> Withdraw
                        </button>
                    )}
                </div>
            </div>

            {/* Row 1: 4 Executive KPI Cards (2x2 compact grid on mobile, 4-across on desktop) */}
            {canViewSales ? (
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                    <button
                        type="button"
                        onClick={() => canWithdraw ? onOpenWithdraw() : onNavigateTab('sales')}
                        className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 transition shadow-xs group"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 truncate">Available Wallet</span>
                            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
                                <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </span>
                        </div>
                        <p className="text-lg sm:text-2xl font-black text-emerald-600 mt-1.5 sm:mt-2 truncate">{fmtKes(photographer.availableBalance)}</p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-1">
                            <span className="truncate">Hold: <b>{fmtKes(photographer.pendingBalance)}</b></span>
                            <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigateTab('sales')}
                        className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 transition shadow-xs group"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 truncate">30-Day Earnings</span>
                            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shrink-0">
                                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </span>
                        </div>
                        <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-1.5 sm:mt-2 truncate">{fmtKes(periodStats.current30)}</p>
                        <div className="flex items-center justify-between gap-1 mt-1">
                            <span className={`text-[10px] sm:text-[11px] font-bold truncate ${periodStats.deltaPct >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                {periodStats.deltaPct >= 0 ? '+' : ''}{periodStats.deltaPct}% vs 30d
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0 hidden sm:inline">{paidOrders.length} orders</span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigateTab('events')}
                        className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-violet-300 transition shadow-xs group"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 truncate">Event Galleries</span>
                            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 flex items-center justify-center shrink-0">
                                <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </span>
                        </div>
                        <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-1.5 sm:mt-2">{events.length}</p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-1">
                            <span className="truncate">{publishedCount} live · {totalPhotosHosted.toLocaleString()}</span>
                            <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 group-hover:text-violet-600 shrink-0" />
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigateTab('vault')}
                        className="text-left bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-slate-800 hover:border-sky-300 transition shadow-xs group"
                    >
                        <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-slate-400 truncate">Cloud Vault &amp; SMS</span>
                            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center shrink-0">
                                <Cloud className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </span>
                        </div>
                        <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-1.5 sm:mt-2 truncate">
                            {vault?.subscription ? `${vault.quotaGb} GB` : 'Inactive'}
                        </p>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 mt-1 flex items-center justify-between gap-1">
                            <span className="truncate">{fmtBytes(vaultUsedBytes)} · <b>{sms?.credits ?? 0} SMS</b></span>
                            <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 group-hover:text-sky-600 shrink-0" />
                        </p>
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Accessible Events</span>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-2">{events.length}</p>
                        <p className="text-[11px] text-slate-500 mt-1">{totalPhotosHosted.toLocaleString()} total photos</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Assigned Shoots</span>
                        <p className="text-2xl font-black text-indigo-600 mt-2">{myAssignments.length}</p>
                        <p className="text-[11px] text-slate-500 mt-1">Active job dispatches</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Production Queue</span>
                        <p className="text-2xl font-black text-amber-600 mt-2">{openProdJobs}</p>
                        <p className="text-[11px] text-slate-500 mt-1">Pending handoff jobs</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">My Paid Earnings</span>
                        <p className="text-2xl font-black text-emerald-600 mt-2">{fmtKes(myPayoutSummary.paidTotal)}</p>
                        <p className="text-[11px] text-slate-500 mt-1">Pending: {fmtKes(myPayoutSummary.pendingTotal + myPayoutSummary.approvedTotal)}</p>
                    </div>
                </div>
            )}

            {/* Row 2: Main Visual Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Area/Line Trend Chart (2 cols) */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <BarChart3 className="w-4 h-4 text-indigo-600" />
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                    {canViewSales ? 'Revenue & Sales Trend' : 'Gallery Upload Activity'}
                                </h3>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {canViewSales
                                    ? `${fmtKes(totalRangeRevenue)} earned across ${totalRangeOrders} paid ${totalRangeOrders === 1 ? 'order' : 'orders'} in the last ${rangeDays} days`
                                    : `Photos uploaded across your galleries in the last ${rangeDays} days`}
                            </p>
                        </div>
                        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                            {([7, 30, 90] as const).map(d => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => { setRangeDays(d); setHoveredIdx(null); }}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition ${
                                        rangeDays === d
                                            ? 'bg-indigo-600 text-white shadow-xs'
                                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    {d}D
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Hover readout bar */}
                    <div className="h-6 mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        {activeHover ? (
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                {activeHover.bucket.label}: {canViewSales
                                    ? `${fmtKes(activeHover.bucket.revenue)} (${activeHover.bucket.orders} orders)`
                                    : `${activeHover.bucket.uploads} photos`}
                            </span>
                        ) : (
                            <span>Hover or tap any point to inspect daily totals</span>
                        )}
                        <span className="font-mono text-[10px] text-slate-400">
                            Peak: {canViewSales ? fmtKes(maxTrendVal === 1 && totalRangeRevenue === 0 ? 0 : maxTrendVal) : `${maxTrendVal} photos`}
                        </span>
                    </div>

                    <div className="w-full overflow-hidden">
                        <svg
                            viewBox={`0 0 ${chartW} ${chartH}`}
                            className="w-full h-48 select-none"
                            onMouseLeave={() => setHoveredIdx(null)}
                        >
                            <defs>
                                <linearGradient id="studioRevGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
                                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
                                </linearGradient>
                            </defs>
                            {/* Horizontal grid lines */}
                            {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                                const y = padY + plotH * frac;
                                return (
                                    <line
                                        key={idx}
                                        x1={padX}
                                        y1={y}
                                        x2={chartW - padX}
                                        y2={y}
                                        stroke="currentColor"
                                        className="text-slate-200 dark:text-slate-800"
                                        strokeDasharray="3 4"
                                        strokeWidth="1"
                                    />
                                );
                            })}
                            {/* Area fill */}
                            {areaPath && <path d={areaPath} fill="url(#studioRevGrad)" />}
                            {/* Line */}
                            {linePath && (
                                <path
                                    d={linePath}
                                    fill="none"
                                    stroke="#4f46e5"
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            )}
                            {/* Interactive points */}
                            {chartPoints.map((pt, idx) => {
                                const isActive = hoveredIdx === idx;
                                const showDot = rangeDays <= 30 || isActive || pt.val > 0;
                                return (
                                    <g key={pt.bucket.key}>
                                        {showDot && (
                                            <circle
                                                cx={pt.x}
                                                cy={pt.y}
                                                r={isActive ? 5 : pt.val > 0 ? 3 : 2}
                                                fill={isActive ? '#4f46e5' : pt.val > 0 ? '#6366f1' : '#cbd5e1'}
                                                stroke="#ffffff"
                                                strokeWidth={isActive ? 2 : 1}
                                            />
                                        )}
                                        <rect
                                            x={pt.x - plotW / Math.max(2, chartPoints.length * 2)}
                                            y={0}
                                            width={plotW / Math.max(1, chartPoints.length)}
                                            height={chartH}
                                            fill="transparent"
                                            className="cursor-pointer"
                                            onMouseEnter={() => setHoveredIdx(idx)}
                                            onClick={() => setHoveredIdx(idx)}
                                        />
                                    </g>
                                );
                            })}
                        </svg>
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 px-2 mt-1">
                            <span>{trendSeries[0]?.label}</span>
                            <span>{trendSeries[Math.floor(trendSeries.length / 2)]?.label}</span>
                            <span>{trendSeries[trendSeries.length - 1]?.label}</span>
                        </div>
                    </div>
                </div>

                {/* Right Column: Wallet / Earnings Donut Chart (or Operations Summary for Staff) */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center gap-2 mb-3">
                        <PieChartIcon className="w-4 h-4 text-emerald-600" />
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                            {canViewSales ? 'Wallet Distribution' : 'Studio Activity Mix'}
                        </h3>
                    </div>

                    {canViewSales ? (
                        <>
                            <div className="flex items-center justify-center my-2 relative">
                                <svg viewBox="0 0 140 140" className="w-40 h-40 -rotate-90">
                                    <circle
                                        cx="70"
                                        cy="70"
                                        r={donutRadius}
                                        fill="none"
                                        stroke="currentColor"
                                        className="text-slate-100 dark:text-slate-800"
                                        strokeWidth="16"
                                    />
                                    {donutSegments.total > 0 && (() => {
                                        let acc = 0;
                                        return donutSegments.segments.map(seg => {
                                            if (seg.value <= 0) return null;
                                            const frac = seg.value / donutSegments.total;
                                            const dash = frac * donutCirc;
                                            const offset = -acc * donutCirc;
                                            acc += frac;
                                            return (
                                                <circle
                                                    key={seg.label}
                                                    cx="70"
                                                    cy="70"
                                                    r={donutRadius}
                                                    fill="none"
                                                    stroke={seg.color}
                                                    strokeWidth="16"
                                                    strokeDasharray={`${dash} ${donutCirc}`}
                                                    strokeDashoffset={offset}
                                                    strokeLinecap="butt"
                                                />
                                            );
                                        });
                                    })()}
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Lifetime</span>
                                    <span className="text-sm font-black text-slate-900 dark:text-white">
                                        {fmtKes(photographer.totalEarned || donutSegments.total)}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-2 mt-3">
                                {donutSegments.segments.map(seg => {
                                    const pct = donutSegments.total > 0 ? Math.round((seg.value / donutSegments.total) * 100) : 0;
                                    return (
                                        <div key={seg.label} className="flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                                                <span className="text-slate-600 dark:text-slate-300 truncate">{seg.label}</span>
                                            </div>
                                            <span className="font-black text-slate-900 dark:text-white shrink-0">
                                                {fmtKes(seg.value)} <span className="text-[10px] font-bold text-slate-400">({pct}%)</span>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ) : (
                        <div className="space-y-3 my-auto">
                            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 flex items-center justify-between">
                                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">Published Galleries</span>
                                <span className="text-lg font-black text-indigo-700 dark:text-indigo-300">{publishedCount}</span>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-between">
                                <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Open Production Jobs</span>
                                <span className="text-lg font-black text-amber-700 dark:text-amber-300">{openProdJobs}</span>
                            </div>
                            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-between">
                                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Cloud Vault Folders</span>
                                <span className="text-lg font-black text-emerald-700 dark:text-emerald-300">{vault?.folders?.length || 0}</span>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Row 3: Top Performing Events + Storage & Capacity Gauges */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Top Events Horizontal Bar Chart */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Layers className="w-4 h-4 text-violet-600" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                Top Performing Events
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigateTab('events')}
                            className="text-[11px] font-black uppercase text-indigo-600 hover:underline"
                        >
                            View All ({events.length})
                        </button>
                    </div>

                    {topEvents.length === 0 ? (
                        <div className="py-10 text-center space-y-3">
                            <Camera className="w-9 h-9 text-slate-300 mx-auto" />
                            <p className="text-xs text-slate-500">Create your first event gallery to track performance here.</p>
                            <button
                                type="button"
                                onClick={onNewEvent}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase"
                            >
                                <Plus className="w-3.5 h-3.5" /> Create Event
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3.5">
                            {topEvents.map(({ event, revenue, orders: ordCount, photos }) => {
                                const useRev = canViewSales && revenue > 0;
                                const metricVal = useRev ? revenue : photos;
                                const barPct = Math.max(6, Math.round((metricVal / maxTopMetric) * 100));
                                return (
                                    <button
                                        key={event.id}
                                        type="button"
                                        onClick={() => onOpenEvent(event)}
                                        className="w-full text-left group space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                            <span className="font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600">
                                                {event.title}
                                            </span>
                                            <span className="font-black text-slate-900 dark:text-white shrink-0">
                                                {useRev ? fmtKes(revenue) : `${photos} photos`}
                                            </span>
                                        </div>
                                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all ${useRev ? 'bg-gradient-to-r from-indigo-500 to-emerald-500' : 'bg-gradient-to-r from-violet-500 to-indigo-500'}`}
                                                style={{ width: `${barPct}%` }}
                                            />
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                                            <span>{photos} photos · {event.status === 'published' ? 'Live' : 'Draft'}</span>
                                            {canViewSales && <span>{ordCount} paid {ordCount === 1 ? 'order' : 'orders'}</span>}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Storage, Cloud Vault & SMS Health */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <HardDrive className="w-4 h-4 text-sky-600" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                Storage &amp; Capacity Health
                            </h3>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 text-[10px] font-black uppercase">
                            {myStorage?.tier || 'Standard'} Tier
                        </span>
                    </div>

                    {/* Event Sales Storage Ring + Details */}
                    <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                        <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                            <svg viewBox="0 0 96 96" className="w-24 h-24 -rotate-90">
                                <circle cx="48" cy="48" r={gaugeR} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="9" />
                                <circle
                                    cx="48"
                                    cy="48"
                                    r={gaugeR}
                                    fill="none"
                                    stroke={eventStoragePct >= 90 ? '#ef4444' : eventStoragePct >= 75 ? '#f59e0b' : '#4f46e5'}
                                    strokeWidth="9"
                                    strokeDasharray={gaugeCirc}
                                    strokeDashoffset={gaugeOffset}
                                    strokeLinecap="round"
                                />
                            </svg>
                            <span className="absolute text-sm font-black text-slate-900 dark:text-white">
                                {Math.round(eventStoragePct)}%
                            </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-black text-slate-900 dark:text-white">Event Sales Storage</p>
                            <p className="text-[11px] text-slate-500">
                                {fmtBytes(myStorage?.usedBytes || 0)} of {myStorage?.quotaGb || 3} GB · {myStorage?.activePhotos || 0} active photos
                            </p>
                            {myStorage?.nextTierName && myStorage.nextTierSalesNeeded > 0 ? (
                                <p className="text-[11px] font-bold text-emerald-600">
                                    Sell {fmtKes(myStorage.nextTierSalesNeeded)} more in 30d to unlock {myStorage.nextTierGb} GB ({myStorage.nextTierName})
                                </p>
                            ) : (
                                <p className="text-[11px] text-slate-400">
                                    Auto-retention: {myStorage?.retentionDays || 90}d active + {myStorage?.gracePeriodDays || 2}d grace
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Cloud Vault Progress */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                <Cloud className="w-3.5 h-3.5 text-indigo-500" />
                                {vault?.subscription ? `${vault.subscription.planName} (${vault.quotaGb} GB)` : 'Studio Cloud Vault'}
                            </span>
                            <button
                                type="button"
                                onClick={() => onNavigateTab('vault')}
                                className="text-[10px] font-black uppercase text-indigo-600 hover:underline"
                            >
                                {vault?.subscription ? 'Manage Vault' : 'Activate Plan'}
                            </button>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                                className={`h-full rounded-full ${vaultPct >= 90 ? 'bg-rose-500' : 'bg-sky-500'}`}
                                style={{ width: `${Math.max(vaultUsedBytes > 0 ? 2 : 0, vaultPct)}%` }}
                            />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>{fmtBytes(vaultUsedBytes)} used ({vaultPct.toFixed(1)}%) · {vault?.folders?.length || 0} folders</span>
                            {vault?.subscription?.expiresAt && (
                                <span>Renews {new Date(vault.subscription.expiresAt).toLocaleDateString()}</span>
                            )}
                        </div>
                    </div>

                    {/* Studio SMS Credits */}
                    <div className="flex items-center justify-between p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                        <div className="flex items-center gap-2.5">
                            <MessageSquare className="w-4 h-4 text-indigo-600" />
                            <div>
                                <p className="text-xs font-black text-slate-900 dark:text-white">
                                    {(sms?.credits ?? 0).toLocaleString()} Studio SMS Credits
                                </p>
                                <p className="text-[10px] text-slate-500">
                                    {sms?.stats?.sentThisMonth || 0} sent this month · {sms?.gatewayConfigured ? 'Gateway Ready' : 'Configure Gateway'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigateTab('sms')}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase"
                        >
                            Open SMS
                        </button>
                    </div>
                </div>
            </div>

            {/* Row 4: Recent M-Pesa Orders Feed (Owner/Manager) */}
            {canViewSales && (
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4 text-emerald-600" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                Recent Photo Orders
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigateTab('sales')}
                            className="text-[11px] font-black uppercase text-indigo-600 hover:underline"
                        >
                            All Sales ({orders.length})
                        </button>
                    </div>

                    {orders.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">
                            No gallery orders yet — publish an event gallery and share its QR code to start earning via M-Pesa.
                        </p>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {orders.slice(0, 5).map(o => (
                                <div key={o.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                    <div className="min-w-0">
                                        <p className="font-bold text-slate-900 dark:text-white truncate">
                                            {o.buyerName || o.buyerPhone || 'Gallery Buyer'}
                                        </p>
                                        <p className="text-[10px] text-slate-400 truncate">
                                            {o.mpesaReceipt || o.id.slice(0, 8)} · {new Date(o.createdAt).toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2.5 shrink-0">
                                        <span className="font-black text-emerald-600">{fmtKes(o.photographerNet || o.grossAmount)}</span>
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                            o.status === 'paid' || o.status === 'settled'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {o.status === 'paid' || o.status === 'settled' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                            {o.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PhotographerOverviewTab;
