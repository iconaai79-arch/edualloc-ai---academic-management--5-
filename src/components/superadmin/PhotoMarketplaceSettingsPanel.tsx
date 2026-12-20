import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { photoMarketplaceService, splitSale, DEFAULT_PHOTO_SETTINGS } from '../../services/photoMarketplaceService';
import { ncbaOpenBankingService } from '../../services/ncbaOpenBankingService';
import { apiService } from '../../services/apiService';
import { PhotoVaultAdminPanel } from './PhotoVaultAdminPanel';
import { PhotoSmsAdminPanel } from './PhotoSmsAdminPanel';
import type { NcbaConfig, Photographer, PhotoMarketplaceSettings, PhotoPrintStudio, PhotoPrintStudioWithdrawal, PhotoWithdrawal } from '../../types';

interface Props {
    currentUserId?: string;
    ncbaConfig?: Partial<NcbaConfig>;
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

export const PhotoMarketplaceSettingsPanel: React.FC<Props> = ({ currentUserId, ncbaConfig, onLogAction }) => {
    const [settings, setSettings] = useState<PhotoMarketplaceSettings>({ ...DEFAULT_PHOTO_SETTINGS });
    const [photographers, setPhotographers] = useState<Photographer[]>([]);
    const [withdrawals, setWithdrawals] = useState<Array<PhotoWithdrawal & { photographerName?: string }>>([]);
    const [printStudios, setPrintStudios] = useState<PhotoPrintStudio[]>([]);
    const [studioWithdrawals, setStudioWithdrawals] = useState<PhotoPrintStudioWithdrawal[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [simAmount, setSimAmount] = useState(1000);
    const [payoutPreview, setPayoutPreview] = useState<{ transferFee: number; netAmount: number } | null>(null);
    const [storageUsage, setStorageUsage] = useState({ totalBytes: 0, photoCount: 0, expiredBytes: 0, expiredCount: 0 });
    const [cleaning, setCleaning] = useState(false);
    const [disbursingId, setDisbursingId] = useState<string | null>(null);

    const handleNcbaPayout = async (w: PhotoWithdrawal & { photographerName?: string }) => {
        if (!window.confirm(`Send ${fmt(w.netAmount)} via NCBA M-Pesa B2C to ${w.photographerName || 'Photographer'} (${w.mpesaPhoneNumber})?`)) return;
        setDisbursingId(w.id);
        try {
            const digits = String(w.mpesaPhoneNumber || '').replace(/\D/g, '');
            const mobileNumber = digits.startsWith('254') ? digits : digits.startsWith('0') ? `254${digits.slice(1)}` : `254${digits}`;
            const uniqueRef = `PHW${Date.now().toString().slice(-8)}`;
            const res = await ncbaOpenBankingService.sendB2cMpesaPayment({
                beneficiaryName: w.photographerName || 'Event Photographer',
                mobileNumber,
                amount: w.netAmount,
                debitAmount: w.netAmount,
                transactionNarration: `EduAI Photo Payout ${uniqueRef}`,
                paymentReason: 'Photographer Earnings Withdrawal',
                uniqueReferenceNumber: uniqueRef,
                reference: uniqueRef,
                currency: 'KES',
            }, ncbaConfig);
            const ncbaRef = (res as any)?.transactionId || (res as any)?.reference || (res as any)?.cbxReferenceNumber || uniqueRef;
            await photoMarketplaceService.completeWithdrawal(w.id, String(ncbaRef));
            await onLogAction?.(`Disbursed Photo Marketplace payout ${fmt(w.netAmount)} to ${w.photographerName || w.mpesaPhoneNumber} via NCBA (${ncbaRef})`);
            apiService.sendSms(
                mobileNumber,
                `Your EduAI Photo Studio withdrawal of KES ${w.netAmount.toLocaleString()} has been sent to M-Pesa (Ref: ${ncbaRef}).`
            ).catch(() => {});
            flash('ok', `Sent ${fmt(w.netAmount)} via NCBA M-Pesa (Ref: ${ncbaRef}).`);
            await load();
        } catch (err: any) {
            flash('err', `NCBA payout failed: ${err?.message || 'Check NCBA config or pay manually.'}`);
        } finally {
            setDisbursingId(null);
        }
    };

    const handleStudioNcbaPayout = async (w: PhotoPrintStudioWithdrawal) => {
        if (!window.confirm(`Send ${fmt(w.netAmount)} via NCBA M-Pesa B2C to Print Studio "${w.studioName || 'Photo Lab'}" (${w.mpesaPhoneNumber})?`)) return;
        setDisbursingId(w.id);
        try {
            const digits = String(w.mpesaPhoneNumber || '').replace(/\D/g, '');
            const mobileNumber = digits.startsWith('254') ? digits : digits.startsWith('0') ? `254${digits.slice(1)}` : `254${digits}`;
            const uniqueRef = `LAB${Date.now().toString().slice(-8)}`;
            const res = await ncbaOpenBankingService.sendB2cMpesaPayment({
                beneficiaryName: w.studioName || 'Print Studio Lab',
                mobileNumber,
                amount: w.netAmount,
                debitAmount: w.netAmount,
                transactionNarration: `EduAI Print Lab Payout ${uniqueRef}`,
                paymentReason: 'Print Studio Lab Earnings Withdrawal',
                uniqueReferenceNumber: uniqueRef,
                reference: uniqueRef,
                currency: 'KES',
            }, ncbaConfig);
            const ncbaRef = (res as any)?.transactionId || (res as any)?.reference || (res as any)?.cbxReferenceNumber || uniqueRef;
            await photoMarketplaceService.completePrintStudioWithdrawal(w.id, String(ncbaRef));
            await onLogAction?.(`Disbursed Print Studio payout ${fmt(w.netAmount)} to ${w.studioName || w.mpesaPhoneNumber} via NCBA (${ncbaRef})`);
            apiService.sendSms(
                mobileNumber,
                `Your EduAI Print Studio withdrawal of KES ${w.netAmount.toLocaleString()} has been sent to M-Pesa (Ref: ${ncbaRef}).`
            ).catch(() => {});
            flash('ok', `Sent ${fmt(w.netAmount)} to ${w.studioName || 'Print Studio'} via NCBA M-Pesa (Ref: ${ncbaRef}).`);
            await load();
        } catch (err: any) {
            flash('err', `NCBA payout failed: ${err?.message || 'Check NCBA config or mark paid manually.'}`);
        } finally {
            setDisbursingId(null);
        }
    };

    const flash = (type: 'ok' | 'err', text: string) => {
        setMessage({ type, text });
        window.setTimeout(() => setMessage(null), 5000);
    };

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [s, p, w, u, ps, sw] = await Promise.all([
                photoMarketplaceService.getSettings(),
                photoMarketplaceService.listPhotographers().catch(() => []),
                photoMarketplaceService.listPendingWithdrawals().catch(() => []),
                photoMarketplaceService.getStorageUsage().catch(() => ({ totalBytes: 0, photoCount: 0, expiredBytes: 0, expiredCount: 0 })),
                photoMarketplaceService.listAllPrintStudiosAdmin().catch(() => []),
                photoMarketplaceService.listPrintStudioWithdrawals().catch(() => []),
            ]);
            setSettings(s);
            setPhotographers(p);
            setWithdrawals(w);
            setStorageUsage(u);
            setPrintStudios(ps);
            setStudioWithdrawals(sw);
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

    const setQuotaOverride = async (p: Photographer) => {
        const raw = window.prompt(
            `Custom storage quota (GB) for ${p.displayName}. Leave empty to use auto sales-tier / default (${settings.defaultPhotographerQuotaGb ?? 3} GB).`,
            p.storageQuotaOverrideGb == null ? '' : String(p.storageQuotaOverrideGb)
        );
        if (raw === null) return;
        const gb = raw.trim() === '' ? null : Number(raw);
        if (gb !== null && (Number.isNaN(gb) || gb < 0.25 || gb > 500)) {
            flash('err', 'Enter a number between 0.25 and 500 GB, or leave blank to reset to auto.');
            return;
        }
        await act(() => photoMarketplaceService.setPhotographerQuota(p.id, gb), gb === null ? 'Photographer quota reset to auto-tier.' : `Photographer quota set to ${gb} GB.`);
    };

    if (loading) return <div className="p-12 text-center text-sm font-bold text-slate-400">Loading Photo Marketplace...</div>;

    return (
        <div className="space-y-8 animate-fade-in">
            {message && (
                <div className={`p-3 rounded-xl text-sm font-bold ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {message.text}
                </div>
            )}

            {/* Dedicated Storage Quota Monitor */}
            {(() => {
                const quotaGb = Math.max(1, Number(settings.storageQuotaGb ?? 50));
                const usedGb = storageUsage.totalBytes / (1024 * 1024 * 1024);
                const expiredMb = storageUsage.expiredBytes / (1024 * 1024);
                const pct = Math.min(100, (usedGb / quotaGb) * 100);
                const barColor = pct >= 95 ? 'bg-rose-600' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500';
                return (
                    <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-widest text-slate-900 dark:text-white">Dedicated Photo Storage Quota</h3>
                                <p className="text-xs text-slate-500">
                                    <b>{usedGb.toFixed(2)} GB</b> used of <b>{quotaGb} GB</b> ({pct.toFixed(1)}%) · {storageUsage.photoCount.toLocaleString()} HD originals stored
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={cleaning || storageUsage.expiredCount === 0}
                                onClick={async () => {
                                    if (!window.confirm(`Delete ${storageUsage.expiredCount} expired original photo file(s) (~${expiredMb.toFixed(1)} MB)? Sales records are kept.`)) return;
                                    setCleaning(true);
                                    try {
                                        const res = await photoMarketplaceService.cleanupExpiredOriginals();
                                        await onLogAction?.(`Cleaned ${res.removedCount} expired event photo originals (${(res.freedBytes / (1024 * 1024)).toFixed(1)} MB freed)`);
                                        flash('ok', `Freed ${(res.freedBytes / (1024 * 1024)).toFixed(1)} MB from ${res.removedCount} expired photo(s).`);
                                        await load();
                                    } catch (err: any) {
                                        flash('err', err?.message || 'Cleanup failed.');
                                    } finally {
                                        setCleaning(false);
                                    }
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black uppercase tracking-wider disabled:opacity-40"
                            >
                                {cleaning ? 'Cleaning...' : `Free Expired Originals (${storageUsage.expiredCount})`}
                            </button>
                        </div>
                        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${pct}%` }} />
                        </div>
                        {pct >= 80 && (
                            <p className={`text-xs font-bold ${pct >= 95 ? 'text-rose-600' : 'text-amber-700'}`}>
                                {pct >= 95
                                    ? 'Quota almost full — new photo uploads will automatically pause at 100% to protect your remaining ERP storage.'
                                    : 'Over 80% of dedicated photo quota used. Consider freeing expired originals or raising the GB cap.'}
                            </p>
                        )}
                    </section>
                );
            })()}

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
                    <Field label="Platform commission (%)" hint="Applied to soft-copy photo sales. Default 15%.">
                        <input type="number" min={0} max={100} step={0.5} className={inputCls}
                            value={settings.commissionPct} onChange={e => update('commissionPct', Number(e.target.value))} />
                    </Field>
                    <Field label="Prints & Frames commission (%)" hint="Lower fee on physical prints, passports & frames (protects lab margins). Default 5%.">
                        <input type="number" min={0} max={100} step={0.5} className={inputCls}
                            value={settings.printCommissionPct ?? 5} onChange={e => update('printCommissionPct', Number(e.target.value))} />
                    </Field>
                    <Field label="Print Studio Lab Fee (%)" hint="Platform fee on wholesale jobs sent by photographers to partner Print Studios. Default 3%.">
                        <input type="number" min={0} max={100} step={0.5} className={inputCls}
                            value={settings.labCommissionPct ?? 3} onChange={e => update('labCommissionPct', Number(e.target.value))} />
                    </Field>
                    <Field label="Booking deposit fee (%)" hint="Platform fee on service bookings/deposits (set 0% for free). Default 3%.">
                        <input type="number" min={0} max={100} step={0.5} className={inputCls}
                            value={settings.bookingCommissionPct ?? 3} onChange={e => update('bookingCommissionPct', Number(e.target.value))} />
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
                    <Field label="Dedicated storage quota (GB)" hint="Platform-wide cap. Uploads pause at cap to protect disk space.">
                        <input type="number" min={1} max={2000} className={inputCls}
                            value={settings.storageQuotaGb ?? 50} onChange={e => update('storageQuotaGb', Number(e.target.value))} />
                    </Field>
                    <Field label="Default photographer quota (GB)" hint="Standard per-photographer cap (e.g. 3 GB) before sales tiers.">
                        <input type="number" min={0.5} max={500} step={0.5} className={inputCls}
                            value={settings.defaultPhotographerQuotaGb ?? 3} onChange={e => update('defaultPhotographerQuotaGb', Number(e.target.value))} />
                    </Field>
                    <Field label="Event retention (days)" hint="Active window (e.g. 5 or 7 days) before grace period starts.">
                        <input type="number" min={1} max={730} className={inputCls}
                            value={settings.retentionDays ?? 7} onChange={e => update('retentionDays', Number(e.target.value))} />
                    </Field>
                    <Field label="Grace period before auto-delete (days)" hint="Extra days after retention before daily 02:00 UTC auto-purge.">
                        <input type="number" min={0} max={90} className={inputCls}
                            value={settings.gracePeriodDays ?? 2} onChange={e => update('gracePeriodDays', Number(e.target.value))} />
                    </Field>
                </div>

                <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={settings.requireIdVerification} onChange={e => update('requireIdVerification', e.target.checked)} />
                        Require ID verification before a photographer can withdraw
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={settings.smartHdCompression !== false} onChange={e => update('smartHdCompression', e.target.checked)} />
                        Smart HD upload compression (resize oversized camera photos to 3000px / ~1.5–2 MB to fit ~25,000+ photos in 50 GB)
                    </label>
                    <label className="flex items-center gap-2 text-sm font-medium">
                        <input type="checkbox" checked={settings.autoTierStorageEnabled !== false} onChange={e => update('autoTierStorageEnabled', e.target.checked)} />
                        Sales-tiered auto storage allocation (automatically grant more space to top sellers &amp; trim low-sales quotas after 14-day new-studio grace)
                    </label>
                </div>

                {settings.autoTierStorageEnabled !== false && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-400">
                                Dynamic Sales-Tier Storage Rules (Rolling 30-Day Paid Sales)
                            </p>
                            <span className="text-[11px] text-slate-500">
                                Total auto-delete window: <b>{(settings.retentionDays ?? 7) + (settings.gracePeriodDays ?? 2)} days</b> (paid downloads stay protected)
                            </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 p-3 space-y-2">
                                <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">Starter / Low-Sales Tier</p>
                                <Field label="30d Sales Below (KES)">
                                    <input type="number" min={0} className={inputCls}
                                        value={settings.lowSalesThresholdKes ?? 2000} onChange={e => update('lowSalesThresholdKes', Number(e.target.value))} />
                                </Field>
                                <Field label="Reduced Quota (GB)">
                                    <input type="number" min={0.25} max={50} step={0.25} className={inputCls}
                                        value={settings.lowSalesQuotaGb ?? 1.5} onChange={e => update('lowSalesQuotaGb', Number(e.target.value))} />
                                </Field>
                            </div>
                            <div className="rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/60 p-3 space-y-2">
                                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700">Pro Seller Tier</p>
                                <Field label="30d Sales ≥ (KES)">
                                    <input type="number" min={0} className={inputCls}
                                        value={settings.proSalesThresholdKes ?? 15000} onChange={e => update('proSalesThresholdKes', Number(e.target.value))} />
                                </Field>
                                <Field label="Expanded Quota (GB)">
                                    <input type="number" min={1} max={200} step={0.5} className={inputCls}
                                        value={settings.proSalesQuotaGb ?? 6} onChange={e => update('proSalesQuotaGb', Number(e.target.value))} />
                                </Field>
                            </div>
                            <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2">
                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">VIP Top Seller Tier</p>
                                <Field label="30d Sales ≥ (KES)">
                                    <input type="number" min={0} className={inputCls}
                                        value={settings.vipSalesThresholdKes ?? 50000} onChange={e => update('vipSalesThresholdKes', Number(e.target.value))} />
                                </Field>
                                <Field label="VIP Quota (GB)">
                                    <input type="number" min={1} max={500} step={0.5} className={inputCls}
                                        value={settings.vipSalesQuotaGb ?? 10} onChange={e => update('vipSalesQuotaGb', Number(e.target.value))} />
                                </Field>
                            </div>
                        </div>
                    </div>
                )}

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
                                            <button
                                                disabled={disbursingId === w.id}
                                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase disabled:opacity-50"
                                                onClick={() => handleNcbaPayout(w)}>
                                                {disbursingId === w.id ? 'Sending...' : 'Send via NCBA'}
                                            </button>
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
                                <th className="py-2">Name</th><th>Phone</th><th>ID no.</th><th>Status</th><th>Storage &amp; Tier</th><th>Earned</th><th>Available</th><th>Commission</th><th></th>
                            </tr></thead>
                            <tbody>
                                {photographers.map(p => {
                                    const usedGb = (p.usedBytes || 0) / (1024 * 1024 * 1024);
                                    const usedLabel = usedGb >= 0.1 ? `${usedGb.toFixed(2)} GB` : `${((p.usedBytes || 0) / (1024 * 1024)).toFixed(1)} MB`;
                                    const quotaGb = p.effectiveQuotaGb ?? settings.defaultPhotographerQuotaGb ?? 3;
                                    const tierLabel = p.storageTier || 'Standard';
                                    return (
                                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2 font-bold">{p.displayName}{p.businessName ? <span className="block text-[11px] font-normal text-slate-400">{p.businessName}</span> : null}</td>
                                        <td>{p.phoneNumber}</td>
                                        <td>{p.idNumber || '—'}</td>
                                        <td><span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-black uppercase">{p.verificationStatus}</span></td>
                                        <td>
                                            <div className="text-xs font-bold">{usedLabel} / {quotaGb} GB</div>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                                    tierLabel.includes('VIP') ? 'bg-emerald-100 text-emerald-700'
                                                    : tierLabel.includes('Pro') ? 'bg-indigo-100 text-indigo-700'
                                                    : tierLabel.includes('Override') ? 'bg-purple-100 text-purple-700'
                                                    : tierLabel.includes('Low') ? 'bg-amber-100 text-amber-800'
                                                    : 'bg-slate-100 text-slate-600'
                                                }`}>{tierLabel}</span>
                                                <span className="text-[10px] text-slate-400">30d: {fmt(p.sales30d || 0)}</span>
                                            </div>
                                        </td>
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
                                            <button className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase"
                                                onClick={() => setQuotaOverride(p)}>Quota</button>
                                            <button className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-black uppercase"
                                                onClick={() => setOverride(p)}>Rate</button>
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Partner Print Studios (Photo Labs) & Lab Payouts */}
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest">Pending Print Studio Payouts ({studioWithdrawals.length})</h3>
                {studioWithdrawals.length === 0 ? (
                    <p className="text-sm text-slate-400">No pending print lab withdrawals.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Print Studio</th><th>M-Pesa</th><th>Gross</th><th>Transfer Fee</th><th>Net Payout</th><th></th>
                            </tr></thead>
                            <tbody>
                                {studioWithdrawals.map(w => (
                                    <tr key={w.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2 font-bold">{w.studioName || w.studioId.slice(0, 8)}{w.studioTown ? <span className="block text-[11px] font-normal text-slate-400">{w.studioTown}</span> : null}</td>
                                        <td>{w.mpesaPhoneNumber}</td>
                                        <td>{fmt(w.grossAmount)}</td>
                                        <td>{fmt(w.transferFee)}</td>
                                        <td className="font-black text-emerald-600">{fmt(w.netAmount)}</td>
                                        <td className="text-right space-x-2 whitespace-nowrap">
                                            <button disabled={disbursingId === w.id} onClick={() => handleStudioNcbaPayout(w)}
                                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase disabled:opacity-50">
                                                {disbursingId === w.id ? 'Sending...' : 'Send via NCBA'}
                                            </button>
                                            <button onClick={() => {
                                                const ref = window.prompt('Enter NCBA / M-Pesa reference after paying out:');
                                                if (ref === null) return;
                                                act(() => photoMarketplaceService.completePrintStudioWithdrawal(w.id, ref), 'Print Studio payout marked paid.');
                                            }} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">Mark paid</button>
                                            <button onClick={() => {
                                                const reason = window.prompt('Reason for rejecting (returns amount to lab balance):');
                                                if (reason === null) return;
                                                act(() => photoMarketplaceService.rejectPrintStudioWithdrawal(w.id, reason), 'Payout rejected & balance restored.');
                                            }} className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-black uppercase">Reject</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest">Partner Print Studios / Photo Labs ({printStudios.length})</h3>
                {printStudios.length === 0 ? (
                    <p className="text-sm text-slate-400">No Print Studios have registered yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Studio</th><th>Town</th><th>Phone</th><th>Status</th><th>Earned</th><th>Available</th><th></th>
                            </tr></thead>
                            <tbody>
                                {printStudios.map(s => (
                                    <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2 font-bold">{s.studioName}{s.address ? <span className="block text-[11px] font-normal text-slate-400">{s.address}</span> : null}</td>
                                        <td>{s.town}</td>
                                        <td>{s.phoneNumber}</td>
                                        <td>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                                {s.isActive ? (s.isVerified ? 'Verified' : 'Active') : 'Paused'}
                                            </span>
                                        </td>
                                        <td>{fmt(s.totalEarned)}</td>
                                        <td>{fmt(s.availableBalance)}</td>
                                        <td className="text-right space-x-2 whitespace-nowrap">
                                            <button onClick={() => act(() => photoMarketplaceService.setPrintStudioAdminStatus(s.id, { isActive: !s.isActive }), s.isActive ? 'Print Studio paused.' : 'Print Studio activated.')}
                                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase ${s.isActive ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'}`}>
                                                {s.isActive ? 'Pause' : 'Activate'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Resellable Studio Cloud Vault Business (Separate from Temporary Event Storage) */}
            <PhotoVaultAdminPanel photographers={photographers} onFlash={flash} />

            {/* Resellable Studio Client SMS Business */}
            <PhotoSmsAdminPanel photographers={photographers} onFlash={flash} />
        </div>
    );
};

export default PhotoMarketplaceSettingsPanel;
