import React, { useState, useEffect, useMemo } from 'react';
import {
    Megaphone, CheckCircle2, PauseCircle, PlayCircle, XCircle, Trash2,
    Save, RefreshCw, Loader2, Clock, ShieldCheck, CalendarPlus, DollarSign
} from 'lucide-react';
import {
    DEFAULT_SPONSORSHIP_CONFIG,
    fetchSponsoredPosters,
    fetchSponsorshipConfig,
    isPlacementActive,
    saveSponsoredPosters,
    saveSponsorshipConfig,
    type CampaignSponsorshipConfig,
    type SponsoredPosterPlacement,
    type SponsorshipStatus,
} from '../../utils/campaignSponsorship';

export const CampaignSponsorshipManager: React.FC = () => {
    const [config, setConfig] = useState<CampaignSponsorshipConfig>(DEFAULT_SPONSORSHIP_CONFIG);
    const [posters, setPosters] = useState<SponsoredPosterPlacement[]>([]);
    const [loading, setLoading] = useState(true);
    const [savingConfig, setSavingConfig] = useState(false);
    const [configSavedMsg, setConfigSavedMsg] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | SponsorshipStatus>('all');

    const loadAll = async () => {
        setLoading(true);
        const [cfg, list] = await Promise.all([fetchSponsorshipConfig(), fetchSponsoredPosters()]);
        setConfig(cfg);
        setPosters(list);
        setLoading(false);
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleSaveConfig = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingConfig(true);
        setConfigSavedMsg('');
        try {
            await saveSponsorshipConfig(config);
            setConfigSavedMsg('Sponsorship pricing and controls saved.');
        } finally {
            setSavingConfig(false);
        }
    };

    const updatePlacement = async (id: string, updater: (p: SponsoredPosterPlacement) => SponsoredPosterPlacement) => {
        const next = posters.map(p => (p.id === id ? updater(p) : p));
        setPosters(next);
        await saveSponsoredPosters(next).catch(() => {});
    };

    const handleApprove = (p: SponsoredPosterPlacement) => {
        const now = new Date();
        const expires = new Date(now.getTime() + (p.durationDays || 7) * 86400000);
        updatePlacement(p.id, item => ({
            ...item,
            status: 'approved',
            startsAt: item.startsAt || now.toISOString(),
            expiresAt: item.expiresAt && Date.parse(item.expiresAt) > now.getTime() ? item.expiresAt : expires.toISOString(),
        }));
    };

    const handleExtend7Days = (p: SponsoredPosterPlacement) => {
        const baseMs = p.expiresAt && Date.parse(p.expiresAt) > Date.now() ? Date.parse(p.expiresAt) : Date.now();
        updatePlacement(p.id, item => ({
            ...item,
            status: 'approved',
            expiresAt: new Date(baseMs + 7 * 86400000).toISOString(),
        }));
    };

    const handleDelete = async (id: string) => {
        const next = posters.filter(p => p.id !== id);
        setPosters(next);
        await saveSponsoredPosters(next).catch(() => {});
    };

    const stats = useMemo(() => {
        const approvedRevenue = posters
            .filter(p => p.status === 'approved' || p.status === 'paused')
            .reduce((sum, p) => sum + (Number(p.amountKes) || 0), 0);
        const activeCount = posters.filter(p => isPlacementActive(p)).length;
        const pendingCount = posters.filter(p => p.status === 'pending').length;
        const totalClicks = posters.reduce((sum, p) => sum + (Number(p.clicks) || 0), 0);
        return { approvedRevenue, activeCount, pendingCount, totalClicks };
    }, [posters]);

    const filteredPosters = useMemo(
        () => (statusFilter === 'all' ? posters : posters.filter(p => p.status === statusFilter)),
        [posters, statusFilter]
    );

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-black uppercase tracking-tighter flex items-center gap-2 text-white">
                        <Megaphone className="w-5 h-5 text-amber-400" />
                        Campaign Sponsored Posters &amp; Pricing
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                        Set weekly poster sponsorship rates, control hero carousel visibility, and approve M-Pesa paid placements.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadAll}
                    className="self-start px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-bold text-white flex items-center gap-2"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                </button>
            </div>

            {/* KPI Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Approved Revenue', val: `KES ${stats.approvedRevenue.toLocaleString()}`, color: 'text-emerald-400' },
                    { label: 'Live Sponsored Posters', val: String(stats.activeCount), color: 'text-amber-300' },
                    { label: 'Pending Approval', val: String(stats.pendingCount), color: 'text-rose-400' },
                    { label: 'Total Voter Clicks', val: String(stats.totalClicks), color: 'text-indigo-400' },
                ].map(kpi => (
                    <div key={kpi.label} className="p-4 rounded-2xl bg-slate-900/70 border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{kpi.label}</p>
                        <p className={`text-2xl font-black mt-1 ${kpi.color}`}>{kpi.val}</p>
                    </div>
                ))}
            </div>

            {/* Pricing & Display Controls */}
            <form onSubmit={handleSaveConfig} className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 space-y-5">
                <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-emerald-400" />
                        Pricing Tiers &amp; Carousel Controls
                    </h4>
                    {configSavedMsg && (
                        <span className="text-xs font-bold text-emerald-400">{configSavedMsg}</span>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { key: 'wardWeeklyKes', label: 'Ward Spotlight (KES / Wk)' },
                        { key: 'constituencyWeeklyKes', label: 'Constituency (KES / Wk)' },
                        { key: 'countyWeeklyKes', label: 'County Spotlight (KES / Wk)' },
                        { key: 'nationalWeeklyKes', label: 'National Hero (KES / Wk)' },
                    ].map(item => (
                        <div key={item.key} className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">{item.label}</label>
                            <input
                                type="number"
                                min={0}
                                value={(config as any)[item.key]}
                                onChange={e => setConfig(prev => ({ ...prev, [item.key]: Number(e.target.value) || 0 }))}
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-black text-white"
                            />
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">14-Day Discount (%)</label>
                        <input
                            type="number"
                            min={0}
                            max={80}
                            value={config.twoWeekDiscountPct}
                            onChange={e => setConfig(prev => ({ ...prev, twoWeekDiscountPct: Number(e.target.value) || 0 }))}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-bold text-white"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">30-Day Discount (%)</label>
                        <input
                            type="number"
                            min={0}
                            max={80}
                            value={config.monthlyDiscountPct}
                            onChange={e => setConfig(prev => ({ ...prev, monthlyDiscountPct: Number(e.target.value) || 0 }))}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-bold text-white"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">M-Pesa Paybill / Till</label>
                        <input
                            type="text"
                            value={config.mpesaPaybill}
                            onChange={e => setConfig(prev => ({ ...prev, mpesaPaybill: e.target.value }))}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-bold text-white"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Account Prefix</label>
                        <input
                            type="text"
                            value={config.mpesaAccountPrefix}
                            onChange={e => setConfig(prev => ({ ...prev, mpesaAccountPrefix: e.target.value }))}
                            className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-bold text-white"
                        />
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-white/10">
                    <div className="flex flex-wrap gap-5">
                        <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-200">
                            <input
                                type="checkbox"
                                checked={config.requireApproval}
                                onChange={e => setConfig(prev => ({ ...prev, requireApproval: e.target.checked }))}
                                className="w-4 h-4 accent-emerald-500"
                            />
                            Require SuperAdmin Approval Before Going Live
                        </label>
                        <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-200">
                            <input
                                type="checkbox"
                                checked={config.sponsoredOnlyInHero}
                                onChange={e => setConfig(prev => ({ ...prev, sponsoredOnlyInHero: e.target.checked }))}
                                className="w-4 h-4 accent-amber-400"
                            />
                            Sponsored-Only Hero Carousel (hide unpaid slides when paid posters are active)
                        </label>
                    </div>

                    <button
                        type="submit"
                        disabled={savingConfig}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 shrink-0"
                    >
                        {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save Pricing &amp; Controls
                    </button>
                </div>
            </form>

            {/* Sponsored Placements Queue */}
            <div className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-indigo-400" />
                        Sponsored Poster Placements ({filteredPosters.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                        {(['all', 'pending', 'approved', 'paused', 'rejected'] as const).map(st => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider ${
                                    statusFilter === st
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-slate-800 text-slate-400 hover:text-white'
                                }`}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                </div>

                {loading ? (
                    <div className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto" />
                    </div>
                ) : filteredPosters.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                        No sponsored poster requests in this filter yet.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredPosters.map(p => {
                            const live = isPlacementActive(p);
                            return (
                                <div
                                    key={p.id}
                                    className="p-4 rounded-2xl bg-slate-950/80 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                >
                                    <div className="flex items-start gap-3.5">
                                        {p.posterImage ? (
                                            <img
                                                src={p.posterImage}
                                                alt={p.candidateName}
                                                className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
                                            />
                                        ) : (
                                            <div className="w-16 h-16 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center font-black text-lg shrink-0">
                                                {p.position}
                                            </div>
                                        )}
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-black text-sm text-white">{p.candidateName}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-black uppercase">
                                                    {p.tier} • {p.durationDays}d
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                        live
                                                            ? 'bg-emerald-500/20 text-emerald-300'
                                                            : p.status === 'pending'
                                                            ? 'bg-amber-500/20 text-amber-300'
                                                            : p.status === 'paused'
                                                            ? 'bg-slate-600/30 text-slate-300'
                                                            : 'bg-rose-500/20 text-rose-300'
                                                    }`}
                                                >
                                                    {live ? 'LIVE' : p.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-300">
                                                {[p.ward, p.constituency, p.county].filter(Boolean).join(' • ')} — “{p.tagline}”
                                            </p>
                                            <p className="text-[11px] text-slate-400 flex flex-wrap gap-3">
                                                <span>M-Pesa: <strong className="text-amber-300 font-mono">{p.mpesaCode}</strong></span>
                                                <span>Amount: <strong className="text-emerald-300">KES {p.amountKes.toLocaleString()}</strong></span>
                                                <span>Phone: {p.contactPhone}</span>
                                                <span>Clicks: {p.clicks || 0}</span>
                                                {p.expiresAt && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Clock className="w-3 h-3" />
                                                        Exp: {new Date(p.expiresAt).toLocaleDateString('en-KE')}
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        {p.status !== 'approved' && (
                                            <button
                                                type="button"
                                                onClick={() => handleApprove(p)}
                                                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black uppercase flex items-center gap-1"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Approve
                                            </button>
                                        )}
                                        {p.status === 'approved' && (
                                            <button
                                                type="button"
                                                onClick={() => updatePlacement(p.id, item => ({ ...item, status: 'paused' }))}
                                                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-black uppercase flex items-center gap-1"
                                            >
                                                <PauseCircle className="w-3.5 h-3.5" />
                                                Pause
                                            </button>
                                        )}
                                        {p.status === 'paused' && (
                                            <button
                                                type="button"
                                                onClick={() => updatePlacement(p.id, item => ({ ...item, status: 'approved' }))}
                                                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black uppercase flex items-center gap-1"
                                            >
                                                <PlayCircle className="w-3.5 h-3.5" />
                                                Resume
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleExtend7Days(p)}
                                            className="px-3 py-1.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-400/30 text-indigo-300 text-[11px] font-black uppercase flex items-center gap-1"
                                        >
                                            <CalendarPlus className="w-3.5 h-3.5" />
                                            +7d
                                        </button>
                                        {p.status === 'pending' && (
                                            <button
                                                type="button"
                                                onClick={() => updatePlacement(p.id, item => ({ ...item, status: 'rejected' }))}
                                                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-black uppercase flex items-center gap-1"
                                            >
                                                <XCircle className="w-3.5 h-3.5" />
                                                Reject
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(p.id)}
                                            className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                                            title="Delete placement"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
