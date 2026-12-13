import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { photoMarketplaceService, splitSale, DEFAULT_PHOTO_SETTINGS } from '../../services/photoMarketplaceService';
import type { Photographer, PhotoMarketplaceSettings, PhotoWithdrawal } from '../../types';

interface Props {
    currentUserId?: string;
    onLogAction?: (action: string) => Promise<void> | void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
    <label className="block space-y-1">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</span>
        {children}
        {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
    </label>
);

const inputCls = 'form-input w-full rounded-xl text-sm';

export const PhotoMarketplaceSettingsPanel: React.FC<Props> = ({ currentUserId, onLogAction }) => {
    const [settings, setSettings] = useState<PhotoMarketplaceSettings>({ ...DEFAULT_PHOTO_SETTINGS });
    const [photographers, setPhotographers] = useState<Photographer[]>([]);
    const [withdrawals, setWithdrawals] = useState<Array<PhotoWithdrawal & { photographerName?: string }>>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [simAmount, setSimAmount] = useState(1000);
    const [payoutPreview, setPayoutPreview] = useState<{ transferFee: number; netAmount: number } | null>(null);

    const flash = (type: 'ok' | 'err', text: string) => {
        setMessage({ type, text });
        window.setTimeout(() => setMessage(null), 5000);
    };

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [s, p, w] = await Promise.all([
                photoMarketplaceService.getSettings(),
                photoMarketplaceService.listPhotographers().catch(() => []),
                photoMarketplaceService.listPendingWithdrawals().catch(() => []),
            ]);
            setSettings(s);
            setPhotographers(p);
            setWithdrawals(w);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const sale = useMemo(() => splitSale(simAmount, settings.commissionPct), [simAmount, settings.commissionPct]);

    useEffect(() => {
        let cancelled = false;
        photoMarketplaceService.previewWithdrawal(sale.photographerEarning)
            .then(p => { if (!cancelled) setPayoutPreview(p); })
            .catch(() => { if (!cancelled) setPayoutPreview(null); });
        return () => { cancelled = true; };
    }, [sale.photographerEarning]);

    const update = <K extends keyof PhotoMarketplaceSettings>(key: K, value: PhotoMarketplaceSettings[K]) =>
        setSettings(prev => ({ ...prev, [key]: value }));

    const save = async () => {
        setSaving(true);
        try {
            await photoMarketplaceService.saveSettings(settings, currentUserId);
            await onLogAction?.(`Updated Photo Marketplace settings (commission ${settings.commissionPct}%)`);
            flash('ok', 'Photo marketplace settings saved. New sales use the new rate; past sales keep their original rate.');
        } catch (e: any) {
            flash('err', e?.message || 'Failed to save settings.');
        } finally {
            setSaving(false);
        }
    };

    const act = async (fn: () => Promise<void>, okText: string) => {
        try {
            await fn();
            flash('ok', okText);
            await load();
        } catch (e: any) {
            flash('err', e?.message || 'Action failed.');
        }
    };

    const setOverride = async (p: Photographer) => {
        const raw = window.prompt(
            `Commission % for ${p.displayName}. Leave empty to use the platform rate (${settings.commissionPct}%).`,
            p.commissionOverridePct == null ? '' : String(p.commissionOverridePct)
        );
        if (raw === null) return;
        const value = raw.trim() === '' ? null : Number(raw);
        await act(() => photoMarketplaceService.setCommissionOverride(p.id, value), 'Commission updated.');
    };

    if (loading) return <div className="p-12 text-center text-sm font-bold text-slate-400">Loading Photo Marketplace...</div>;

    return (
        <div className="space-y-8 animate-fade-in">
            {message && (
                <div className={`p-3 rounded-xl text-sm font-bold ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {message.text}
                </div>
            )}

            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-black text-slate-900 dark:text-white">Photo Marketplace Settings</h2>
                        <p className="text-xs text-slate-500">Independent photographers sell event photos; the platform keeps a commission.</p>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-black uppercase tracking-widest">
                        <input type="checkbox" checked={settings.isEnabled} onChange={e => update('isEnabled', e.target.checked)} />
                        Marketplace enabled
                    </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <Field label="Platform commission (%)" hint="Applied to every new sale. Default 15%.">
                        <input type="number" min={0} max={100} step={0.5} className={inputCls}
                            value={settings.commissionPct} onChange={e => update('commissionPct', Number(e.target.value))} />
                    </Field>
                    <Field label="Minimum withdrawal (KES)">
                        <input type="number" min={0} className={inputCls}
                            value={settings.minWithdrawal} onChange={e => update('minWithdrawal', Number(e.target.value))} />
                    </Field>
                    <Field label="Earnings holding period (hours)" hint="Protects against refunds/fraud before cash-out.">
                        <input type="number" min={0} className={inputCls}
                            value={settings.payoutHoldHours} onChange={e => update('payoutHoldHours', Number(e.target.value))} />
                    </Field>
                    <Field label="Download link expiry (hours)">
                        <input type="number" min={1} className={inputCls}
                            value={settings.downloadExpiryHours} onChange={e => update('downloadExpiryHours', Number(e.target.value))} />
                    </Field>
                    <Field label="Max downloads per photo">
                        <input type="number" min={1} className={inputCls}
                            value={settings.maxDownloadsPerPhoto} onChange={e => update('maxDownloadsPerPhoto', Number(e.target.value))} />
                    </Field>
                    <Field label="Watermark text">
                        <input type="text" maxLength={80} className={inputCls}
                            value={settings.watermarkText} onChange={e => update('watermarkText', e.target.value)} />
                    </Field>
                </div>

                <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={settings.requireIdVerification} onChange={e => update('requireIdVerification', e.target.checked)} />
                    Require ID verification before a photographer can withdraw
                </label>

                <div className="rounded-2xl bg-indigo-50/60 dark:bg-slate-800 p-5 space-y-3">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700">Sale simulator</p>
                    <div className="flex flex-wrap items-center gap-4">
                        <input type="number" min={0} className={`${inputCls} max-w-[160px]`} value={simAmount} onChange={e => setSimAmount(Number(e.target.value))} />
                        <div className="text-sm space-y-0.5">
                            <p>Platform commission ({settings.commissionPct}%): <b>{fmt(sale.platformCommission)}</b></p>
                            <p>Photographer earning: <b>{fmt(sale.photographerEarning)}</b></p>
                            {payoutPreview && (
                                <p className="text-xs text-slate-500">
                                    Cash-out of that earning: transfer charge <b>{fmt(payoutPreview.transferFee)}</b> (shared payout tariff), they receive <b>{fmt(payoutPreview.netAmount)}</b>
                                </p>
                            )}
                        </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                        Payouts use the same tariff as <b>Teachers' withdrawals</b>. To give photographers their own tariff later, add a "Photographer Payout" rule in the fee settings.
                    </p>
                </div>

                <button type="button" onClick={save} disabled={saving}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs uppercase tracking-widest disabled:opacity-60">
                    {saving ? 'Saving...' : 'Save settings'}
                </button>
            </section>

            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest">Pending withdrawals ({withdrawals.length})</h3>
                {withdrawals.length === 0 ? (
                    <p className="text-sm text-slate-400">No withdrawals waiting.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Photographer</th><th>Requested</th><th>Gross</th><th>Transfer fee</th><th>Send to M-Pesa</th><th>Phone</th><th></th>
                            </tr></thead>
                            <tbody>
                                {withdrawals.map(w => (
                                    <tr key={w.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2 font-bold">{w.photographerName || w.photographerId.slice(0, 8)}</td>
                                        <td>{w.requestedAt ? new Date(w.requestedAt).toLocaleString() : ''}</td>
                                        <td>{fmt(w.grossAmount)}</td>
                                        <td>{fmt(w.transferFee)}</td>
                                        <td className="font-black">{fmt(w.netAmount)}</td>
                                        <td>{w.mpesaPhoneNumber}</td>
                                        <td className="text-right space-x-2 whitespace-nowrap">
                                            <button className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase"
                                                onClick={() => {
                                                    const ref = window.prompt('Enter the NCBA / M-Pesa transfer reference after paying out:');
                                                    if (ref === null) return;
                                                    act(() => photoMarketplaceService.completeWithdrawal(w.id, ref), 'Withdrawal marked as paid.');
                                                }}>Mark paid</button>
                                            <button className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-black uppercase"
                                                onClick={() => {
                                                    const reason = window.prompt('Reason for rejecting (the amount returns to their balance):');
                                                    if (reason === null) return;
                                                    act(() => photoMarketplaceService.rejectWithdrawal(w.id, reason), 'Withdrawal rejected and balance restored.');
                                                }}>Reject</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest">Photographers ({photographers.length})</h3>
                {photographers.length === 0 ? (
                    <p className="text-sm text-slate-400">No photographers have registered yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Name</th><th>Phone</th><th>ID no.</th><th>Status</th><th>Earned</th><th>Available</th><th>Commission</th><th></th>
                            </tr></thead>
                            <tbody>
                                {photographers.map(p => (
                                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2 font-bold">{p.displayName}{p.businessName ? <span className="block text-[11px] font-normal text-slate-400">{p.businessName}</span> : null}</td>
                                        <td>{p.phoneNumber}</td>
                                        <td>{p.idNumber || '—'}</td>
                                        <td><span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-black uppercase">{p.verificationStatus}</span></td>
                                        <td>{fmt(p.totalEarned)}</td>
                                        <td>{fmt(p.availableBalance)}</td>
                                        <td>{p.commissionOverridePct == null ? `${settings.commissionPct}% (default)` : `${p.commissionOverridePct}%`}</td>
                                        <td className="text-right space-x-2 whitespace-nowrap">
                                            {p.verificationStatus !== 'verified' && (
                                                <button className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase"
                                                    onClick={() => act(() => photoMarketplaceService.setVerification(p.id, 'verified'), 'Photographer verified.')}>Verify</button>
                                            )}
                                            {p.verificationStatus !== 'suspended' && (
                                                <button className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-black uppercase"
                                                    onClick={() => act(() => photoMarketplaceService.setVerification(p.id, 'suspended'), 'Photographer suspended.')}>Suspend</button>
                                            )}
                                            <button className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-black uppercase"
                                                onClick={() => setOverride(p)}>Rate</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
};

export default PhotoMarketplaceSettingsPanel;
