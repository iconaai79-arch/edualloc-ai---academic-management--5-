import React, { useCallback, useEffect, useState } from 'react';
import { Cloud, DollarSign, HardDrive, Plus, RefreshCw, Server, TrendingUp, Users, CheckCircle2, AlertTriangle, Edit3 } from 'lucide-react';
import {
    photoVaultService,
    type PhotoVaultAdminOverview,
    type PhotoVaultPlan,
} from '../../services/photoVaultService';
import type { Photographer } from '../../types';

interface Props {
    photographers: Photographer[];
    onFlash?: (type: 'ok' | 'err', text: string) => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const PhotoVaultAdminPanel: React.FC<Props> = ({ photographers, onFlash }) => {
    const [overview, setOverview] = useState<PhotoVaultAdminOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [editingPlan, setEditingPlan] = useState<Partial<PhotoVaultPlan> | null>(null);
    const [savingPlan, setSavingPlan] = useState(false);
    const [grantingFor, setGrantingFor] = useState<string>('');
    const [grantPlanId, setGrantPlanId] = useState<string>('');
    const [grantCycle, setGrantCycle] = useState<'monthly' | 'annual'>('monthly');
    const [granting, setGranting] = useState(false);
    const [testingStorage, setTestingStorage] = useState(false);
    const [storageTestResult, setStorageTestResult] = useState<Awaited<ReturnType<typeof photoVaultService.testStorage>> | null>(null);

    const handleTestStorage = async () => {
        setTestingStorage(true);
        setStorageTestResult(null);
        try {
            const res = await photoVaultService.testStorage();
            setStorageTestResult(res);
            onFlash?.(res.ok ? 'ok' : 'err', res.ok ? 'R2 / S3 storage connection passed all checks!' : (res.results?.[0]?.errorCode ? `Storage test failed: ${res.results[0].errorCode}` : 'Storage connection test failed.'));
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Could not run storage test.');
        } finally {
            setTestingStorage(false);
        }
    };

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await photoVaultService.getAdminOverview();
            setOverview(data);
            if (!grantPlanId && data.plans.length > 0) {
                setGrantPlanId(data.plans[0].id);
            }
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Failed to load Cloud Vault reseller overview.');
        } finally {
            setLoading(false);
        }
    }, [grantPlanId, onFlash]);

    useEffect(() => { load(); }, [load]);

    const handleSavePlan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingPlan?.code || !editingPlan?.name) return;
        setSavingPlan(true);
        try {
            await photoVaultService.savePlan(editingPlan as any);
            setEditingPlan(null);
            onFlash?.('ok', `Cloud Vault plan "${editingPlan.name}" saved.`);
            await load();
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Could not save Vault plan.');
        } finally {
            setSavingPlan(false);
        }
    };

    const handleGrantPlan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!grantingFor || !grantPlanId) return;
        setGranting(true);
        try {
            await photoVaultService.subscribe({
                photographerId: grantingFor,
                planId: grantPlanId,
                billingCycle: grantCycle,
                paymentMethod: 'admin_grant',
                paymentRef: `ADMIN-GRANT-${Date.now()}`,
            });
            setGrantingFor('');
            onFlash?.('ok', 'Cloud Vault plan granted to photographer.');
            await load();
        } catch (err: any) {
            onFlash?.('err', err?.message || 'Failed to grant Vault plan.');
        } finally {
            setGranting(false);
        }
    };

    if (loading && !overview) {
        return <div className="p-6 text-center text-xs font-bold text-slate-400">Loading Studio Cloud Vault Reseller Engine...</div>;
    }

    const m = overview?.metrics;

    return (
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-indigo-200 dark:border-indigo-900/60 p-6 space-y-6 shadow-sm">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow">
                        <Cloud className="w-6 h-6" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">
                            Studio Cloud Vault — Storage Reseller Business
                        </h3>
                        <p className="text-xs text-slate-500">
                            Standalone paid cloud storage &amp; client delivery plans (completely separate from temporary Event Sales Storage).
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setEditingPlan({
                            code: '',
                            name: '',
                            description: '',
                            quotaGb: 100,
                            monthlyPriceKes: 550,
                            annualPriceKes: 5500,
                            storageClass: 'r2_standard',
                            wholesaleCostPerGbKes: 1.95,
                            maxFileSizeMb: 250,
                            allowRawFiles: true,
                            allowClientGalleries: true,
                            isPopular: false,
                            isActive: true,
                            sortOrder: (overview?.plans.length || 0) + 1,
                        })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase tracking-wider"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Storage Plan
                    </button>
                    <button
                        type="button"
                        onClick={load}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                        title="Refresh Reseller Metrics"
                    >
                        <RefreshCw className="w-4 h-4 text-slate-500" />
                    </button>
                </div>
            </div>

            {/* Storage Backend Provider Status Banner */}
            {m && (
                <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    m.providerConfigured
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                }`}>
                    <div className="flex items-start gap-3">
                        {m.providerConfigured ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <div className="text-xs space-y-0.5">
                            <p className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <Server className="w-3.5 h-3.5" />
                                Wholesale Backend: {m.providerName}
                            </p>
                            {!m.providerConfigured ? (
                                <p className="text-slate-600 dark:text-slate-300">
                                    Running in <b>Local Fallback</b> mode (works immediately for testing). For 80%+ reseller margins &amp; multi-GB direct uploads, add Cloudflare R2 env vars:
                                    <code className="ml-1 px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-[10px]">
                                        R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_VAULT_BUCKET
                                    </code>
                                    (or Backblaze B2 via <code className="px-1 py-0.5 rounded bg-white/80 dark:bg-slate-900 text-[10px]">VAULT_S3_ENDPOINT</code>).
                                </p>
                            ) : (
                                <p className="text-emerald-800 dark:text-emerald-300">
                                    Direct browser-to-cloud presigned uploads active — zero egress fees &amp; zero Node server bandwidth bottleneck.
                                </p>
                            )}
                        </div>
                    </div>
                    {m.providerConfigured && (
                        <button
                            type="button"
                            disabled={testingStorage}
                            onClick={handleTestStorage}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-50 shrink-0"
                        >
                            <Server className="w-3.5 h-3.5" />
                            {testingStorage ? 'Testing R2...' : 'Test R2 Connection'}
                        </button>
                    )}
                </div>
            )}

            {/* Live R2 / S3 Diagnostic Output */}
            {storageTestResult && (
                <div className="space-y-2">
                    {storageTestResult.results.map((r, idx) => (
                        <div key={idx} className={`p-4 rounded-2xl border text-xs space-y-2 ${
                            r.ok
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                                : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                        }`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-black text-slate-900 dark:text-white">
                                    {r.ok ? 'PASS' : 'FAIL'} — {r.provider} ({r.bucket})
                                </p>
                                <button type="button" onClick={() => setStorageTestResult(null)} className="text-[10px] font-bold text-slate-500 hover:text-slate-900">Dismiss</button>
                            </div>
                            <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                                <span>PUT: <b>{r.putStatus ?? '—'}</b></span>
                                <span>GET: <b>{r.getStatus ?? '—'}</b></span>
                                <span>DELETE: <b>{r.deleteStatus ?? '—'}</b></span>
                                <span>CORS: <b>{r.corsOriginHeader || 'missing'}</b></span>
                                <span>KeyLen: <b>{r.accessKeyLength}</b></span>
                                <span>SecretLen: <b>{r.secretKeyLength}</b></span>
                            </div>
                            {(r.errorCode || r.errorMessage) && (
                                <p className="text-[11px] font-mono text-rose-700 dark:text-rose-300">
                                    {r.errorCode ? `${r.errorCode}: ` : ''}{r.errorMessage}
                                </p>
                            )}
                            {r.hint && (
                                <p className={`text-[11px] font-bold ${r.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-800 dark:text-rose-200'}`}>
                                    {r.hint}
                                </p>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Reseller P&L KPI Cards */}
            {m && (
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1">
                            <Users className="w-3 h-3" /> Active Subscribers
                        </p>
                        <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{m.activeSubscribers}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 flex items-center gap-1">
                            <DollarSign className="w-3 h-3" /> Monthly Recurring (MRR)
                        </p>
                        <p className="text-xl font-black text-indigo-700 dark:text-indigo-300 mt-1">{fmt(m.mrrKes)}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1">
                            <HardDrive className="w-3 h-3" /> Used vs Sold GB
                        </p>
                        <p className="text-base font-black text-slate-900 dark:text-white mt-1">
                            {m.totalUsedGb.toFixed(2)} / {m.totalQuotaSoldGb} GB
                        </p>
                        <p className="text-[10px] text-slate-500">{m.utilizationPct}% utilized · {m.totalFiles.toLocaleString()} files</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">Est. Wholesale Cost</p>
                        <p className="text-xl font-black text-amber-800 dark:text-amber-300 mt-1">{fmt(m.estimatedWholesaleCostKes)}</p>
                        <p className="text-[10px] text-amber-700/80">Based on actual GB stored</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" /> Est. Gross Profit
                        </p>
                        <p className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">{fmt(m.estimatedGrossProfitKes)}</p>
                        <p className="text-[10px] text-emerald-700/80">Margin: <b>{m.grossMarginPct}%</b></p>
                    </div>
                </div>
            )}

            {/* Plans Table */}
            <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">
                    Resellable Storage Plans ({overview?.plans.length || 0})
                </h4>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Plan</th>
                                <th>Quota</th>
                                <th>Monthly</th>
                                <th>Annual</th>
                                <th>Wholesale / GB</th>
                                <th>Max Margin (100% Full)</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {(overview?.plans || []).map(p => {
                                const fullCost = p.quotaGb * p.wholesaleCostPerGbKes;
                                const fullMargin = p.monthlyPriceKes > 0 ? Math.round(((p.monthlyPriceKes - fullCost) / p.monthlyPriceKes) * 100) : 0;
                                return (
                                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2.5">
                                            <div className="font-bold flex items-center gap-1.5">
                                                {p.name}
                                                {p.isPopular && <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[9px] font-black uppercase">Popular</span>}
                                            </div>
                                            <span className="text-[11px] text-slate-400">{p.storageClass === 'b2_archive' ? 'Backblaze B2 Cold Archive' : 'Cloudflare R2 Zero-Egress'}</span>
                                        </td>
                                        <td className="font-bold">{p.quotaGb >= 1000 ? `${(p.quotaGb / 1000).toFixed(1)} TB` : `${p.quotaGb} GB`}</td>
                                        <td className="font-black text-indigo-600">{fmt(p.monthlyPriceKes)}</td>
                                        <td>{fmt(p.annualPriceKes)}</td>
                                        <td className="text-xs text-slate-500">KES {p.wholesaleCostPerGbKes.toFixed(2)}/GB</td>
                                        <td className="text-xs">
                                            <span className={`font-bold ${fullMargin >= 40 ? 'text-emerald-600' : 'text-amber-600'}`}>{fullMargin}%</span>
                                            <span className="block text-[10px] text-slate-400">Cost @ 100%: {fmt(fullCost)}</span>
                                        </td>
                                        <td>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                                {p.isActive ? 'Active' : 'Hidden'}
                                            </span>
                                        </td>
                                        <td className="text-right">
                                            <button
                                                type="button"
                                                onClick={() => setEditingPlan({ ...p })}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black uppercase"
                                            >
                                                <Edit3 className="w-3 h-3" /> Edit
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Plan Editor Inline Form */}
            {editingPlan && (
                <form onSubmit={handleSavePlan} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 space-y-4">
                    <div className="flex items-center justify-between">
                        <h5 className="text-xs font-black uppercase tracking-widest text-indigo-700">
                            {editingPlan.id ? `Edit Plan: ${editingPlan.name}` : 'Create New Cloud Vault Plan'}
                        </h5>
                        <button type="button" onClick={() => setEditingPlan(null)} className="text-xs text-slate-500 hover:text-rose-600 font-bold">Cancel</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Code *</span>
                            <input required disabled={Boolean(editingPlan.id)} className="form-input w-full rounded-xl mt-1 text-xs"
                                placeholder="e.g. studio_500gb" value={editingPlan.code || ''}
                                onChange={e => setEditingPlan({ ...editingPlan, code: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Plan Name *</span>
                            <input required className="form-input w-full rounded-xl mt-1 text-xs"
                                placeholder="e.g. Studio 500GB" value={editingPlan.name || ''}
                                onChange={e => setEditingPlan({ ...editingPlan, name: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Storage Quota (GB) *</span>
                            <input type="number" min={1} required className="form-input w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.quotaGb ?? 50}
                                onChange={e => setEditingPlan({ ...editingPlan, quotaGb: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Storage Backend Tier</span>
                            <select className="form-select w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.storageClass || 'r2_standard'}
                                onChange={e => setEditingPlan({
                                    ...editingPlan,
                                    storageClass: e.target.value,
                                    wholesaleCostPerGbKes: e.target.value === 'b2_archive' ? 0.78 : 1.95,
                                })}>
                                <option value="r2_standard">Cloudflare R2 Standard (~KES 1.95/GB)</option>
                                <option value="b2_archive">Backblaze B2 Cold Archive (~KES 0.78/GB)</option>
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Monthly Price (KES) *</span>
                            <input type="number" min={0} required className="form-input w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.monthlyPriceKes ?? 350}
                                onChange={e => setEditingPlan({ ...editingPlan, monthlyPriceKes: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Annual Price (KES) *</span>
                            <input type="number" min={0} required className="form-input w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.annualPriceKes ?? 3500}
                                onChange={e => setEditingPlan({ ...editingPlan, annualPriceKes: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Wholesale Cost / GB (KES)</span>
                            <input type="number" step="0.01" min={0} className="form-input w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.wholesaleCostPerGbKes ?? 1.95}
                                onChange={e => setEditingPlan({ ...editingPlan, wholesaleCostPerGbKes: Number(e.target.value) })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Max Single File (MB)</span>
                            <input type="number" min={5} className="form-input w-full rounded-xl mt-1 text-xs"
                                value={editingPlan.maxFileSizeMb ?? 250}
                                onChange={e => setEditingPlan({ ...editingPlan, maxFileSizeMb: Number(e.target.value) })} />
                        </label>
                    </div>
                    <label className="block text-xs">
                        <span className="text-[10px] font-black uppercase text-slate-500">Description</span>
                        <input className="form-input w-full rounded-xl mt-1 text-xs"
                            value={editingPlan.description || ''}
                            onChange={e => setEditingPlan({ ...editingPlan, description: e.target.value })} />
                    </label>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                        <label className="flex items-center gap-1.5">
                            <input type="checkbox" checked={Boolean(editingPlan.isPopular)} onChange={e => setEditingPlan({ ...editingPlan, isPopular: e.target.checked })} />
                            Mark as Popular
                        </label>
                        <label className="flex items-center gap-1.5">
                            <input type="checkbox" checked={editingPlan.isActive !== false} onChange={e => setEditingPlan({ ...editingPlan, isActive: e.target.checked })} />
                            Visible to Photographers
                        </label>
                    </div>
                    <button type="submit" disabled={savingPlan}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                        {savingPlan ? 'Saving...' : 'Save Plan'}
                    </button>
                </form>
            )}

            {/* Admin Quick-Grant + Active Subscribers */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">
                        Active Cloud Vault Subscribers ({overview?.subscriptions.length || 0})
                    </h4>
                    <form onSubmit={handleGrantPlan} className="flex flex-wrap items-center gap-2 text-xs">
                        <select className="form-select rounded-xl text-xs py-1.5" value={grantingFor} onChange={e => setGrantingFor(e.target.value)}>
                            <option value="">Select photographer to grant...</option>
                            {photographers.map(p => (
                                <option key={p.id} value={p.id}>{p.displayName} ({p.phoneNumber})</option>
                            ))}
                        </select>
                        <select className="form-select rounded-xl text-xs py-1.5" value={grantPlanId} onChange={e => setGrantPlanId(e.target.value)}>
                            {(overview?.plans || []).map(pl => (
                                <option key={pl.id} value={pl.id}>{pl.name} ({pl.quotaGb} GB)</option>
                            ))}
                        </select>
                        <select className="form-select rounded-xl text-xs py-1.5" value={grantCycle} onChange={e => setGrantCycle(e.target.value as any)}>
                            <option value="monthly">30 Days</option>
                            <option value="annual">1 Year</option>
                        </select>
                        <button type="submit" disabled={!grantingFor || !grantPlanId || granting}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase disabled:opacity-50">
                            {granting ? 'Granting...' : 'Grant Plan'}
                        </button>
                    </form>
                </div>

                {!overview?.subscriptions.length ? (
                    <p className="text-xs text-slate-400">No photographers have subscribed to Cloud Vault yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                    <th className="py-2">Photographer</th>
                                    <th>Plan</th>
                                    <th>Usage</th>
                                    <th>Billing</th>
                                    <th>Payment</th>
                                    <th>Expires</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {overview.subscriptions.map(s => {
                                    const usedGb = (s.usedBytes || 0) / 1073741824;
                                    return (
                                        <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                                            <td className="py-2 font-bold">
                                                {s.photographerName || s.photographerId.slice(0, 8)}
                                                {s.phoneNumber ? <span className="block text-[10px] font-normal text-slate-400">{s.phoneNumber}</span> : null}
                                            </td>
                                            <td className="font-bold">{s.planName}</td>
                                            <td>{usedGb.toFixed(2)} / {s.quotaGb} GB <span className="text-slate-400">({s.fileCount || 0} files)</span></td>
                                            <td>{fmt(s.amountKes)} / {s.billingCycle}</td>
                                            <td className="uppercase text-[10px] font-bold text-slate-500">{s.paymentMethod}</td>
                                            <td>{new Date(s.expiresAt).toLocaleDateString()}</td>
                                            <td>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                                    s.status === 'active' ? 'bg-emerald-100 text-emerald-700'
                                                    : s.status === 'grace' ? 'bg-amber-100 text-amber-800'
                                                    : 'bg-slate-100 text-slate-500'
                                                }`}>{s.status}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </section>
    );
};
