import React, { useCallback, useEffect, useState } from 'react';
import {
    MessageSquare, DollarSign, TrendingUp, Send, Plus, RefreshCw,
    CheckCircle2, AlertTriangle, Edit3, Users, Sparkles
} from 'lucide-react';
import {
    photoSmsService,
    type PhotoSmsAdminOverview,
    type PhotoSmsBundle,
} from '../../services/photoSmsService';
import type { Photographer } from '../../types';

interface Props {
    photographers: Photographer[];
    onFlash?: (type: 'ok' | 'err', text: string) => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const PhotoSmsAdminPanel: React.FC<Props> = ({ photographers, onFlash }) => {
    const [overview, setOverview] = useState<PhotoSmsAdminOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [editingBundle, setEditingBundle] = useState<Partial<PhotoSmsBundle> | null>(null);
    const [savingBundle, setSavingBundle] = useState(false);

    // Manual top-up
    const [topupPhotographerId, setTopupPhotographerId] = useState('');
    const [topupCredits, setTopupCredits] = useState('100');
    const [topupNote, setTopupNote] = useState('');
    const [toppingUp, setToppingUp] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await photoSmsService.getAdminOverview();
            setOverview(data);
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Failed to load Studio SMS reseller overview.');
        } finally {
            setLoading(false);
        }
    }, [onFlash]);

    useEffect(() => {
        load();
    }, [load]);

    const handleSaveBundle = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingBundle?.code || !editingBundle?.name) return;
        setSavingBundle(true);
        try {
            await photoSmsService.saveBundle({
                code: editingBundle.code,
                name: editingBundle.name,
                description: editingBundle.description || '',
                credits: Number(editingBundle.credits || 100),
                priceKes: Number(editingBundle.priceKes || 150),
                wholesaleCostPerSmsKes: Number(editingBundle.wholesaleCostPerSmsKes || 0.45),
                isPopular: Boolean(editingBundle.isPopular),
                isActive: editingBundle.isActive !== false,
                sortOrder: Number(editingBundle.sortOrder ?? 10),
            });
            onFlash?.('ok', `SMS bundle "${editingBundle.name}" saved.`);
            setEditingBundle(null);
            await load();
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Could not save SMS bundle.');
        } finally {
            setSavingBundle(false);
        }
    };

    const handleTopup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!topupPhotographerId || Number(topupCredits) <= 0) return;
        setToppingUp(true);
        try {
            const res = await photoSmsService.adminTopup(topupPhotographerId, Number(topupCredits), topupNote.trim() || undefined);
            onFlash?.('ok', `Granted ${topupCredits} SMS credits. Studio balance: ${res.credits}.`);
            setTopupNote('');
            await load();
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Top-up failed.');
        } finally {
            setToppingUp(false);
        }
    };

    const m = overview?.metrics;

    return (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                        <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-slate-900 dark:text-white">Studio Client SMS Reseller Business</h2>
                        <p className="text-xs text-slate-500">SMS credit bundle pricing, P&amp;L margins, promo broadcasts &amp; manual studio grants.</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setEditingBundle({ code: '', name: '', description: '', credits: 250, priceKes: 325, wholesaleCostPerSmsKes: 0.45, isPopular: false, isActive: true, sortOrder: 5 })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Bundle
                    </button>
                    <button type="button" onClick={load} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1"><DollarSign className="w-3.5 h-3.5 text-emerald-600" /> SMS Revenue</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{fmt(m?.totalRevenueKes ?? 0)}</p>
                    <p className="text-[11px] text-slate-500">{(m?.totalCreditsSold ?? 0).toLocaleString()} credits sold</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-indigo-600" /> Est. Gross Profit</p>
                    <p className="text-2xl font-black text-emerald-600 mt-1">{fmt(m?.estimatedGrossProfitKes ?? 0)}</p>
                    <p className="text-[11px] text-slate-500">{m?.grossMarginPct ?? 0}% margin (est. cost {fmt(m?.estimatedWholesaleCostKes ?? 0)})</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1"><Send className="w-3.5 h-3.5 text-sky-600" /> Messages Sent</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{(m?.totalMessagesSent ?? 0).toLocaleString()}</p>
                    <p className="text-[11px] text-slate-500">{(m?.totalCreditsSent ?? 0).toLocaleString()} credits consumed</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase text-slate-400">SMS Gateway</p>
                    <div className="mt-2">
                        {m?.gatewayConfigured ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-black uppercase">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black uppercase">
                                <AlertTriangle className="w-3.5 h-3.5" /> Not Configured
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Wholesale avg: KES {m?.avgWholesaleCostKes ?? 0.45}/SMS</p>
                </div>
            </div>

            {/* Bundle Editor Form */}
            {editingBundle && (
                <form onSubmit={handleSaveBundle} className="p-5 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 space-y-4">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        {editingBundle.id ? `Edit Bundle: ${editingBundle.name}` : 'Create SMS Credit Bundle'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Code *</span>
                            <input required className="form-input w-full rounded-xl mt-1 text-xs font-mono" value={editingBundle.code || ''}
                                onChange={e => setEditingBundle({ ...editingBundle, code: e.target.value })} placeholder="studio_500" />
                        </label>
                        <label className="block sm:col-span-2">
                            <span className="text-[10px] font-black uppercase text-slate-500">Bundle Name *</span>
                            <input required className="form-input w-full rounded-xl mt-1 text-xs" value={editingBundle.name || ''}
                                onChange={e => setEditingBundle({ ...editingBundle, name: e.target.value })} placeholder="Studio Pack (500 SMS)" />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Credits</span>
                            <input type="number" min={1} required className="form-input w-full rounded-xl mt-1 text-xs" value={editingBundle.credits ?? 100}
                                onChange={e => setEditingBundle({ ...editingBundle, credits: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Price (KES)</span>
                            <input type="number" min={0} required className="form-input w-full rounded-xl mt-1 text-xs" value={editingBundle.priceKes ?? 150}
                                onChange={e => setEditingBundle({ ...editingBundle, priceKes: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Wholesale/SMS</span>
                            <input type="number" step="0.01" min={0} className="form-input w-full rounded-xl mt-1 text-xs" value={editingBundle.wholesaleCostPerSmsKes ?? 0.45}
                                onChange={e => setEditingBundle({ ...editingBundle, wholesaleCostPerSmsKes: Number(e.target.value) })} />
                        </label>
                    </div>
                    <input className="form-input w-full rounded-xl text-xs" placeholder="Short description shown to photographers"
                        value={editingBundle.description || ''} onChange={e => setEditingBundle({ ...editingBundle, description: e.target.value })} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-4 text-xs font-bold">
                            <label className="flex items-center gap-1.5">
                                <input type="checkbox" checked={Boolean(editingBundle.isPopular)}
                                    onChange={e => setEditingBundle({ ...editingBundle, isPopular: e.target.checked })} /> Popular
                            </label>
                            <label className="flex items-center gap-1.5">
                                <input type="checkbox" checked={editingBundle.isActive !== false}
                                    onChange={e => setEditingBundle({ ...editingBundle, isActive: e.target.checked })} /> Active
                            </label>
                        </div>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setEditingBundle(null)} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={savingBundle} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-50">
                                {savingBundle ? 'Saving...' : 'Save Bundle'}
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* Bundles Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="text-left text-[10px] font-black uppercase text-slate-400 border-b border-slate-200 dark:border-slate-800">
                            <th className="py-2 pr-3">Bundle</th>
                            <th className="py-2 pr-3">Credits</th>
                            <th className="py-2 pr-3">Retail Price</th>
                            <th className="py-2 pr-3">Per SMS</th>
                            <th className="py-2 pr-3">Margin Est.</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 text-right">Edit</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(overview?.bundles || []).map(b => {
                            const perSms = b.credits > 0 ? b.priceKes / b.credits : 0;
                            const margin = perSms > 0 ? ((perSms - b.wholesaleCostPerSmsKes) / perSms) * 100 : 0;
                            return (
                                <tr key={b.id}>
                                    <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                                        {b.name} {b.isPopular && <span className="ml-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[9px] font-black uppercase">Popular</span>}
                                    </td>
                                    <td className="py-2.5 pr-3 font-mono">{b.credits.toLocaleString()}</td>
                                    <td className="py-2.5 pr-3 font-bold">{fmt(b.priceKes)}</td>
                                    <td className="py-2.5 pr-3">KES {perSms.toFixed(2)}</td>
                                    <td className="py-2.5 pr-3 text-emerald-600 font-bold">{margin.toFixed(0)}%</td>
                                    <td className="py-2.5 pr-3">{b.isActive ? <span className="text-emerald-600 font-bold">Active</span> : <span className="text-slate-400">Hidden</span>}</td>
                                    <td className="py-2.5 text-right">
                                        <button type="button" onClick={() => setEditingBundle(b)} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:text-indigo-600">
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Manual Studio Top-Up */}
            <form onSubmit={handleTopup} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <label className="block sm:col-span-1">
                    <span className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1"><Users className="w-3 h-3" /> Grant Credits to Studio</span>
                    <select required className="form-select w-full rounded-xl mt-1 text-xs" value={topupPhotographerId} onChange={e => setTopupPhotographerId(e.target.value)}>
                        <option value="">— Select Photographer —</option>
                        {photographers.map(p => (
                            <option key={p.id} value={p.id}>{p.businessName || p.displayName}</option>
                        ))}
                    </select>
                </label>
                <label className="block">
                    <span className="text-[10px] font-black uppercase text-slate-500">SMS Credits</span>
                    <input type="number" min={1} required className="form-input w-full rounded-xl mt-1 text-xs" value={topupCredits} onChange={e => setTopupCredits(e.target.value)} />
                </label>
                <label className="block">
                    <span className="text-[10px] font-black uppercase text-slate-500">Reason / Ref (Optional)</span>
                    <input className="form-input w-full rounded-xl mt-1 text-xs" placeholder="e.g. Promo bonus" value={topupNote} onChange={e => setTopupNote(e.target.value)} />
                </label>
                <button type="submit" disabled={toppingUp || !topupPhotographerId}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50">
                    <Sparkles className="w-3.5 h-3.5" /> {toppingUp ? 'Granting...' : 'Grant Credits'}
                </button>
            </form>

            {/* Recent Purchases & Top Balances */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <h3 className="text-xs font-black uppercase text-slate-500">Recent Credit Purchases &amp; Grants</h3>
                    {!overview?.purchases.length ? (
                        <p className="text-xs text-slate-400 py-4 text-center">No purchases yet.</p>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto text-xs">
                            {overview.purchases.map(p => (
                                <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-bold text-slate-900 dark:text-white truncate">{p.studioName}</p>
                                        <p className="text-[10px] text-slate-400">{p.bundleName} · {p.paymentMethod}</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="font-black text-emerald-600">+{p.credits.toLocaleString()} SMS</p>
                                        <p className="text-[10px] text-slate-400">{p.amountKes > 0 ? fmt(p.amountKes) : 'Grant'}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <h3 className="text-xs font-black uppercase text-slate-500">Studio SMS Balances</h3>
                    {!overview?.studios.length ? (
                        <p className="text-xs text-slate-400 py-4 text-center">No studios yet.</p>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto text-xs">
                            {overview.studios.map(s => (
                                <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-bold text-slate-900 dark:text-white truncate">{s.studioName}</p>
                                        <p className="text-[10px] text-slate-400">{s.sentCount} sent · {s.creditsSpent} used</p>
                                    </div>
                                    <span className="font-black text-indigo-600 shrink-0">{s.smsCredits.toLocaleString()} left</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};

export default PhotoSmsAdminPanel;
