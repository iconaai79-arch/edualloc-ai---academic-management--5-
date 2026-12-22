import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    MessageSquare, Send, RefreshCw, Smartphone, Wallet, CheckCircle2,
    AlertTriangle, History, Settings2, Sparkles, Save, RotateCcw, Users, Megaphone
} from 'lucide-react';
import {
    photoSmsService,
    countSmsSegments,
    type PhotoSmsBundle,
    type PhotoSmsOverview,
    type PhotoSmsSettings,
} from '../../services/photoSmsService';
import { payWithMpesaStk } from '../../services/photoVaultService';
import type { Photographer } from '../../types';

interface Props {
    photographer: Photographer;
    onFlash: (type: 'ok' | 'err', text: string) => void;
    onWalletChanged?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const TRIGGER_LABELS: Record<string, string> = {
    manual: 'Quick SMS',
    gallery_delivery: 'Gallery Link',
    booking_confirmed: 'Booking',
    booking_reminder: 'Reminder',
    order_receipt: 'Order Receipt',
    print_ready: 'Print Ready',
    broadcast: 'Promo Broadcast',
};

export const PhotographerSmsTab: React.FC<Props> = ({ photographer, onFlash, onWalletChanged }) => {
    const [overview, setOverview] = useState<PhotoSmsOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [section, setSection] = useState<'send' | 'broadcast' | 'bundles' | 'templates' | 'logs'>('send');

    // Bulk promo broadcast state
    const [bcAudience, setBcAudience] = useState<'all_clients' | 'selected' | 'past_buyers'>('all_clients');
    const [bcSelectedIds, setBcSelectedIds] = useState<string[]>([]);
    const [bcMessage, setBcMessage] = useState('');
    const [bcSending, setBcSending] = useState(false);
    const [bcResult, setBcResult] = useState<{ sentCount: number; failedRefundedCount: number; skippedInvalid: number; creditsUsed: number } | null>(null);

    // Buy bundle state
    const [mpesaPhone, setMpesaPhone] = useState(photographer.phoneNumber || '');
    const [buyingId, setBuyingId] = useState<string | null>(null);
    const [stkStatus, setStkStatus] = useState<string | null>(null);

    // Quick send state
    const [selectedClientId, setSelectedClientId] = useState('');
    const [recipientPhone, setRecipientPhone] = useState('');
    const [recipientName, setRecipientName] = useState('');
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [lastSendStatus, setLastSendStatus] = useState<{
        ok: boolean;
        phone: string;
        detail: string;
        gatewayRef?: string | null;
        at: string;
    } | null>(null);

    // Settings / templates state
    const [draftSettings, setDraftSettings] = useState<PhotoSmsSettings | null>(null);
    const [savingSettings, setSavingSettings] = useState(false);

    const onFlashRef = useRef(onFlash);
    onFlashRef.current = onFlash;

    const loadOverview = useCallback(async () => {
        setLoading(true);
        try {
            const data = await photoSmsService.getOverview(photographer.id);
            setOverview(data);
            setDraftSettings(data.settings);
            if (data.welcomeBonusGranted) {
                onFlashRef.current('ok', `Welcome! You received ${data.welcomeBonusAmount} free SMS credits to try Studio SMS.`);
            }
        } catch (err: any) {
            onFlashRef.current('err', err?.message || 'Could not load Studio SMS.');
        } finally {
            setLoading(false);
        }
    }, [photographer.id]);

    useEffect(() => {
        loadOverview();
    }, [loadOverview]);

    const handleSelectClient = (clientId: string) => {
        setSelectedClientId(clientId);
        const found = overview?.clients.find(c => c.id === clientId);
        if (found) {
            setRecipientPhone(found.phoneNumber);
            setRecipientName(found.name);
        }
    };

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!recipientPhone.trim() || !message.trim()) return;
        const targetPhone = recipientPhone.trim();
        setSending(true);
        setLastSendStatus(null);
        try {
            const res = await photoSmsService.sendSms({
                photographerId: photographer.id,
                recipientPhone: targetPhone,
                recipientName: recipientName.trim() || undefined,
                message: message.trim(),
                triggerKind: 'manual',
            });
            const detail = `Delivered to ${targetPhone} (${res.creditsUsed} credit${res.creditsUsed === 1 ? '' : 's'} used · ${res.credits} left).`;
            setLastSendStatus({
                ok: true,
                phone: targetPhone,
                detail,
                gatewayRef: res.log?.gatewayRef || null,
                at: new Date().toLocaleTimeString(),
            });
            onFlash('ok', detail);
            setMessage('');
            setSelectedClientId('');
            await loadOverview();
        } catch (err: any) {
            const errMsg = err?.message || 'Failed to send SMS.';
            setLastSendStatus({
                ok: false,
                phone: targetPhone,
                detail: errMsg,
                at: new Date().toLocaleTimeString(),
            });
            onFlash('err', errMsg);
            await loadOverview();
        } finally {
            setSending(false);
        }
    };

    const handleBuyBundle = async (bundle: PhotoSmsBundle, method: 'wallet' | 'mpesa') => {
        if (method === 'mpesa' && !mpesaPhone.trim()) {
            onFlash('err', 'Enter your M-Pesa phone number first.');
            return;
        }
        setBuyingId(`${bundle.id}:${method}`);
        setStkStatus(null);
        try {
            let paymentRef: string | undefined;
            if (method === 'mpesa') {
                paymentRef = await payWithMpesaStk({
                    phoneNumber: mpesaPhone.trim(),
                    amount: bundle.priceKes,
                    reference: `SMS${bundle.credits}`,
                    description: `${bundle.name} - EduAI Studio SMS`,
                    payerName: photographer.businessName || photographer.displayName,
                    onStatus: setStkStatus,
                });
            }
            const res = await photoSmsService.buyBundle({
                photographerId: photographer.id,
                bundleId: bundle.id,
                paymentMethod: method,
                paymentRef,
            });
            onFlash('ok', `${res.creditsAdded.toLocaleString()} SMS credits added! New balance: ${res.credits.toLocaleString()} SMS.`);
            setStkStatus(null);
            await loadOverview();
            onWalletChanged?.();
        } catch (err: any) {
            setStkStatus(null);
            onFlash('err', err?.message || 'Purchase failed.');
        } finally {
            setBuyingId(null);
        }
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!draftSettings) return;
        setSavingSettings(true);
        try {
            await photoSmsService.saveSettings(photographer.id, draftSettings);
            onFlash('ok', 'SMS templates & preferences saved.');
            await loadOverview();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save SMS settings.');
        } finally {
            setSavingSettings(false);
        }
    };

    const handleSendBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!bcMessage.trim()) return;
        const estCount = bcAudience === 'selected'
            ? bcSelectedIds.length
            : bcAudience === 'past_buyers'
                ? (overview?.pastBuyerCount ?? 0)
                : (overview?.clients.length ?? 0);
        if (estCount === 0) {
            onFlash('err', 'No recipients in the selected audience.');
            return;
        }
        const sampleRendered = bcMessage
            .split('{client}').join('Grace')
            .split('{studio}').join(photographer.businessName || photographer.displayName)
            .split('{phone}').join(photographer.phoneNumber || '');
        const estSeg = Math.max(1, countSmsSegments(sampleRendered).segments);
        const estCredits = estCount * estSeg;
        if (!window.confirm(`Send promo SMS to up to ${estCount} recipient(s) (~${estCredits} credits)? Failed deliveries are auto-refunded.`)) {
            return;
        }
        setBcSending(true);
        setBcResult(null);
        try {
            const res = await photoSmsService.sendBroadcast({
                photographerId: photographer.id,
                audience: bcAudience,
                clientIds: bcAudience === 'selected' ? bcSelectedIds : undefined,
                message: bcMessage.trim(),
            });
            setBcResult(res);
            onFlash('ok', `Broadcast done: ${res.sentCount} sent, ${res.failedRefundedCount} failed/refunded (${res.creditsUsed} credits used).`);
            await loadOverview();
        } catch (err: any) {
            onFlash('err', err?.message || 'Broadcast failed.');
            await loadOverview();
        } finally {
            setBcSending(false);
        }
    };

    const seg = countSmsSegments(message);

    if (loading && !overview) {
        return (
            <div className="p-10 text-center text-xs font-bold text-slate-400">
                Loading Studio SMS...
            </div>
        );
    }

    const credits = overview?.credits ?? 0;
    const isLow = credits < 20;

    return (
        <div className="space-y-5">
            {/* Hero Credit Balance Card */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-black uppercase tracking-wider">
                                <MessageSquare className="w-3.5 h-3.5" /> Studio Client SMS
                            </span>
                            {overview?.gatewayConfigured ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                                    <CheckCircle2 className="w-3 h-3" /> Gateway Ready
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                                    <AlertTriangle className="w-3 h-3" /> Gateway Setup Pending
                                </span>
                            )}
                            {isLow && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/25 text-rose-200 text-[10px] font-black uppercase">
                                    Low Balance
                                </span>
                            )}
                        </div>
                        <div className="flex items-baseline gap-2.5 pt-1">
                            <span className="text-4xl font-black tracking-tight">{credits.toLocaleString()}</span>
                            <span className="text-sm font-bold text-indigo-200 uppercase">SMS Credits</span>
                        </div>
                        <p className="text-xs text-slate-300">
                            Send gallery links, PINs, booking confirmations & print alerts straight to clients' phones.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSection('bundles')}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black uppercase tracking-wider"
                        >
                            <Sparkles className="w-4 h-4" /> Buy Credits
                        </button>
                        <button
                            type="button"
                            onClick={loadOverview}
                            title="Refresh"
                            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
                    <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Sent This Month</p>
                        <p className="text-lg font-black">{overview?.stats.sentThisMonth ?? 0}</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Total Delivered</p>
                        <p className="text-lg font-black">{overview?.stats.totalSent ?? 0}</p>
                    </div>
                    <div>
                        <p className="text-[10px] font-bold uppercase text-slate-400">Studio Wallet</p>
                        <p className="text-lg font-black text-emerald-300">{fmt(overview?.availableBalance ?? 0)}</p>
                    </div>
                </div>
            </div>

            {stkStatus && (
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-2">
                    <Smartphone className="w-4 h-4 shrink-0 animate-pulse" /> {stkStatus}
                </div>
            )}

            {/* Sub-navigation */}
            <div className="flex flex-wrap gap-2">
                {([
                    { id: 'send', label: 'Quick Send', icon: Send },
                    { id: 'broadcast', label: 'Broadcast', icon: Megaphone },
                    { id: 'bundles', label: 'Buy SMS Packs', icon: Sparkles },
                    { id: 'templates', label: 'Templates & Auto', icon: Settings2 },
                    { id: 'logs', label: `Delivery Log (${overview?.logs.length ?? 0})`, icon: History },
                ] as const).map(item => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setSection(item.id)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                                section === item.id
                                    ? 'bg-indigo-600 text-white shadow'
                                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" /> {item.label}
                        </button>
                    );
                })}
            </div>

            {/* QUICK SEND */}
            {section === 'send' && (
                <form onSubmit={handleSend} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="font-black text-base text-slate-900 dark:text-white">Send Client SMS</h3>
                            <p className="text-xs text-slate-500">Failed messages are automatically refunded to your credit balance.</p>
                        </div>
                        <span className="text-[11px] font-bold text-slate-500">
                            Tip: Send gallery links directly from <b>Cloud Vault</b> with 1 click.
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                                <Users className="w-3 h-3" /> Pick Saved Client
                            </span>
                            <select
                                className="form-select w-full rounded-xl mt-1 text-xs"
                                value={selectedClientId}
                                onChange={e => handleSelectClient(e.target.value)}
                            >
                                <option value="">— Select or type below —</option>
                                {overview?.clients.map(c => (
                                    <option key={c.id} value={c.id}>{c.name} ({c.phoneNumber})</option>
                                ))}
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Client Phone *</span>
                            <input
                                required
                                placeholder="0712 345 678"
                                className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                value={recipientPhone}
                                onChange={e => setRecipientPhone(e.target.value)}
                            />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Client Name (Optional)</span>
                            <input
                                placeholder="e.g. Grace Wanjiku"
                                className="form-input w-full rounded-xl mt-1 text-xs"
                                value={recipientName}
                                onChange={e => setRecipientName(e.target.value)}
                            />
                        </label>
                    </div>

                    <label className="block">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase text-slate-500">Message *</span>
                            <span className={`text-[11px] font-bold ${seg.encoding === 'UCS-2' ? 'text-amber-600' : 'text-slate-500'}`}>
                                {seg.chars} chars · {seg.encoding} · <b>{seg.segments || 0} SMS credit{seg.segments === 1 ? '' : 's'}</b>
                            </span>
                        </div>
                        <textarea
                            required
                            rows={4}
                            maxLength={900}
                            placeholder={`Hi! Your photos from ${photographer.businessName || photographer.displayName} are ready.`}
                            className="form-textarea w-full rounded-2xl mt-1 text-sm"
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                        />
                        {seg.encoding === 'UCS-2' && (
                            <p className="text-[11px] text-amber-600 font-semibold mt-1">
                                Heads-up: special characters or emojis switch SMS to Unicode (70 chars per credit instead of 160).
                            </p>
                        )}
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-xs text-slate-500">
                            Will deduct <b>{Math.max(1, seg.segments)} credit(s)</b> from your {credits} available.
                        </p>
                        <button
                            type="submit"
                            disabled={sending || !recipientPhone.trim() || !message.trim() || credits < Math.max(1, seg.segments)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send SMS'}
                        </button>
                    </div>

                    {lastSendStatus && (
                        <div className={`p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                            lastSendStatus.ok
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                        }`}>
                            <div className="flex items-start gap-2 min-w-0">
                                {lastSendStatus.ok
                                    ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    : <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
                                <div className="min-w-0">
                                    <p className="font-black">
                                        {lastSendStatus.ok ? 'SMS Sent Successfully' : 'SMS Delivery Failed'} · {lastSendStatus.at}
                                    </p>
                                    <p className="font-semibold break-words">{lastSendStatus.detail}</p>
                                    {lastSendStatus.gatewayRef && (
                                        <p className="text-[10px] opacity-75 font-mono mt-0.5">Ref: {lastSendStatus.gatewayRef}</p>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSection('logs')}
                                className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900 text-[10px] font-black uppercase shrink-0"
                            >
                                View Delivery Log →
                            </button>
                        </div>
                    )}
                </form>
            )}

            {/* BULK PROMO BROADCAST */}
            {section === 'broadcast' && (() => {
                const studioName = photographer.businessName || photographer.displayName;
                const sampleMsg = bcMessage
                    .split('{client}').join('Grace')
                    .split('{studio}').join(studioName)
                    .split('{phone}').join(photographer.phoneNumber || '');
                const bcSeg = countSmsSegments(sampleMsg);
                const audienceCount = bcAudience === 'selected'
                    ? bcSelectedIds.length
                    : bcAudience === 'past_buyers'
                        ? (overview?.pastBuyerCount ?? 0)
                        : (overview?.clients.length ?? 0);
                const estTotalCredits = audienceCount * Math.max(1, bcSeg.segments);

                return (
                    <form onSubmit={handleSendBroadcast} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
                        <div>
                            <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                                <Megaphone className="w-5 h-5 text-indigo-600" /> Bulk Client Promo Broadcast
                            </h3>
                            <p className="text-xs text-slate-500">
                                Reach saved clients or past event buyers with seasonal offers. Duplicate numbers are automatically skipped (max 250 per batch).
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {([
                                { id: 'all_clients' as const, label: 'All Saved Clients', count: overview?.clients.length ?? 0 },
                                { id: 'past_buyers' as const, label: 'Past Event Buyers', count: overview?.pastBuyerCount ?? 0 },
                                { id: 'selected' as const, label: 'Pick Specific Clients', count: bcSelectedIds.length },
                            ]).map(opt => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setBcAudience(opt.id)}
                                    className={`p-3.5 rounded-2xl border text-left transition ${
                                        bcAudience === opt.id
                                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40'
                                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                                    }`}
                                >
                                    <p className="text-xs font-black text-slate-900 dark:text-white">{opt.label}</p>
                                    <p className="text-[11px] font-bold text-indigo-600 mt-0.5">{opt.count} recipient{opt.count === 1 ? '' : 's'}</p>
                                </button>
                            ))}
                        </div>

                        {bcAudience === 'selected' && (
                            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                                <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-black uppercase text-slate-500">Select Clients ({bcSelectedIds.length})</span>
                                    <div className="flex gap-3">
                                        <button type="button" className="font-bold text-indigo-600" onClick={() => setBcSelectedIds((overview?.clients || []).map(c => c.id))}>Select All</button>
                                        <button type="button" className="font-bold text-slate-400" onClick={() => setBcSelectedIds([])}>Clear</button>
                                    </div>
                                </div>
                                <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {(overview?.clients || []).map(c => {
                                        const checked = bcSelectedIds.includes(c.id);
                                        return (
                                            <label key={c.id} className="flex items-center gap-2 text-xs p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={e => setBcSelectedIds(prev => e.target.checked ? [...prev, c.id] : prev.filter(id => id !== c.id))}
                                                />
                                                <span className="truncate font-semibold">{c.name}</span>
                                                <span className="text-[10px] font-mono text-slate-400 ml-auto">{c.phoneNumber}</span>
                                            </label>
                                        );
                                    })}
                                    {!overview?.clients.length && <p className="text-xs text-slate-400 col-span-full py-2">No saved clients yet.</p>}
                                </div>
                            </div>
                        )}

                        <label className="block">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] font-black uppercase text-slate-500">Promo Message *</span>
                                <span className={`text-[11px] font-bold ${bcSeg.encoding === 'UCS-2' ? 'text-amber-600' : 'text-slate-500'}`}>
                                    ~{bcSeg.chars} chars · {bcSeg.segments || 0} seg/SMS ({bcSeg.encoding})
                                </span>
                            </div>
                            <textarea
                                required
                                rows={3}
                                maxLength={500}
                                placeholder={`Hi {client}! Book a festive studio mini-session with {studio} & save 20%. Call {phone}.`}
                                className="form-textarea w-full rounded-2xl mt-1 text-sm"
                                value={bcMessage}
                                onChange={e => setBcMessage(e.target.value)}
                            />
                            <p className="text-[10px] text-slate-400 mt-1">
                                Personalization tags: <code className="text-indigo-600">{'{client}'}</code> <code className="text-indigo-600">{'{studio}'}</code> <code className="text-indigo-600">{'{phone}'}</code>
                            </p>
                        </label>

                        {bcMessage.trim() && (
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                                <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Preview (example client)</span>
                                <p className="text-slate-700 dark:text-slate-200">{sampleMsg}</p>
                            </div>
                        )}

                        {bcResult && (
                            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                                Broadcast complete: {bcResult.sentCount} sent · {bcResult.failedRefundedCount} failed &amp; refunded · {bcResult.skippedInvalid} invalid skipped · {bcResult.creditsUsed} credits used.
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <p className="text-xs text-slate-500">
                                Estimated cost: <b>~{estTotalCredits} credit{estTotalCredits === 1 ? '' : 's'}</b> ({audienceCount} × {Math.max(1, bcSeg.segments)} seg) · Available: <b>{credits}</b>
                            </p>
                            <button
                                type="submit"
                                disabled={bcSending || !bcMessage.trim() || audienceCount === 0 || audienceCount > 250 || credits < estTotalCredits}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                            >
                                <Megaphone className="w-4 h-4" /> {bcSending ? 'Sending Broadcast...' : 'Send Broadcast'}
                            </button>
                        </div>
                    </form>
                );
            })()}

            {/* BUY BUNDLES */}
            {section === 'bundles' && (
                <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="text-xs font-black text-slate-900 dark:text-white">M-Pesa STK Phone Number</p>
                            <p className="text-[11px] text-slate-500">Used when buying a pack with M-Pesa (or pay instantly from your Studio Wallet).</p>
                        </div>
                        <input
                            placeholder="07XX XXX XXX"
                            className="form-input rounded-xl text-xs font-mono w-48"
                            value={mpesaPhone}
                            onChange={e => setMpesaPhone(e.target.value)}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {overview?.bundles.map(b => {
                            const perSms = b.credits > 0 ? b.priceKes / b.credits : 0;
                            const canWallet = (overview.availableBalance || 0) >= b.priceKes;
                            const busyMpesa = buyingId === `${b.id}:mpesa`;
                            const busyWallet = buyingId === `${b.id}:wallet`;
                            return (
                                <div key={b.id} className={`p-5 rounded-3xl border flex flex-col justify-between space-y-4 bg-white dark:bg-slate-900 ${
                                    b.isPopular ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg' : 'border-slate-200 dark:border-slate-800'
                                }`}>
                                    <div className="space-y-2">
                                        {b.isPopular && (
                                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black uppercase">Most Popular</span>
                                        )}
                                        <h4 className="font-black text-base text-slate-900 dark:text-white">{b.name}</h4>
                                        <p className="text-3xl font-black text-indigo-600">{fmt(b.priceKes)}</p>
                                        <p className="text-[11px] font-bold text-emerald-600">KES {perSms.toFixed(2)} per SMS</p>
                                        <p className="text-xs text-slate-500">{b.description}</p>
                                    </div>
                                    <div className="space-y-2 pt-2">
                                        <button
                                            type="button"
                                            disabled={Boolean(buyingId)}
                                            onClick={() => handleBuyBundle(b, 'mpesa')}
                                            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase disabled:opacity-50"
                                        >
                                            <Smartphone className="w-3.5 h-3.5" /> {busyMpesa ? 'Waiting...' : 'Pay with M-Pesa'}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={Boolean(buyingId) || !canWallet}
                                            onClick={() => handleBuyBundle(b, 'wallet')}
                                            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[11px] font-black uppercase disabled:opacity-40"
                                        >
                                            <Wallet className="w-3.5 h-3.5" /> {busyWallet ? 'Processing...' : canWallet ? 'Use Studio Wallet' : 'Wallet Too Low'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* TEMPLATES & AUTOMATION */}
            {section === 'templates' && draftSettings && overview && (
                <form onSubmit={handleSaveSettings} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="font-black text-base text-slate-900 dark:text-white">SMS Templates & Auto-Triggers</h3>
                            <p className="text-xs text-slate-500">Keep templates under 160 characters so each delivery uses only 1 SMS credit.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setDraftSettings({
                                ...draftSettings,
                                tplGalleryDelivery: overview.defaultTemplates.gallery_delivery,
                                tplBookingConfirmed: overview.defaultTemplates.booking_confirmed,
                                tplOrderReceipt: overview.defaultTemplates.order_receipt,
                                tplPrintReady: overview.defaultTemplates.print_ready,
                            })}
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-indigo-600"
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
                        </button>
                    </div>

                    {([
                        {
                            key: 'tplGalleryDelivery' as const,
                            toggleKey: 'autoGalleryDelivery' as const,
                            label: 'Cloud Vault Gallery Link (Auto on Unlock)',
                            tags: '{client} {studio} {link} {pin_part} {fee_part}',
                            hint: 'Used by 1-click "SMS Client" in Cloud Vault and auto-sent after gallery unlock payment.',
                        },
                        {
                            key: 'tplBookingConfirmed' as const,
                            toggleKey: 'autoBookingConfirmed' as const,
                            label: 'Booking Confirmed (Auto)',
                            tags: '{client} {studio} {date} {ref} {paid} {balance}',
                            hint: 'Automatically sent when a booking deposit or payment is confirmed.',
                        },
                        {
                            key: 'tplOrderReceipt' as const,
                            toggleKey: 'autoOrderReceipt' as const,
                            label: 'Event Photo Receipt (Auto)',
                            tags: '{studio} {amount} {event} {link}',
                            hint: 'Automatically sent to event buyers right after M-Pesa payment.',
                        },
                        {
                            key: 'tplPrintReady' as const,
                            toggleKey: 'autoPrintReady' as const,
                            label: 'Print Ready / Dispatched (Auto)',
                            tags: '{client} {studio} {ref} {phone}',
                            hint: 'Automatically sent when a print order is marked Ready or Dispatched.',
                        },
                    ]).map(item => {
                        const s = countSmsSegments(draftSettings[item.key]);
                        return (
                            <div key={item.key} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                                        <input
                                            type="checkbox"
                                            checked={Boolean(draftSettings[item.toggleKey])}
                                            onChange={e => setDraftSettings({ ...draftSettings, [item.toggleKey]: e.target.checked })}
                                        />
                                        {item.label}
                                    </label>
                                    <span className="text-[11px] font-bold text-slate-400">
                                        ~{s.chars} chars · {s.segments} seg ({s.encoding})
                                    </span>
                                </div>
                                <textarea
                                    rows={2}
                                    className="form-textarea w-full rounded-xl text-xs font-mono"
                                    value={draftSettings[item.key]}
                                    onChange={e => setDraftSettings({ ...draftSettings, [item.key]: e.target.value })}
                                />
                                <p className="text-[10px] text-slate-400">
                                    {item.hint} Tags: <code className="text-indigo-600">{item.tags}</code>
                                </p>
                            </div>
                        );
                    })}

                    <label className="flex items-start gap-2.5 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={Boolean(draftSettings.autoBookingReminder)}
                            onChange={e => setDraftSettings({ ...draftSettings, autoBookingReminder: e.target.checked })}
                        />
                        <span>
                            <span className="block text-sm font-black text-slate-900 dark:text-white">24-Hour Shoot Day Reminder (Auto Daily)</span>
                            <span className="block text-xs text-slate-500">Automatically reminds confirmed booking clients 1 day before their shoot date (sent once per booking).</span>
                        </span>
                    </label>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={savingSettings}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50"
                        >
                            <Save className="w-4 h-4" /> {savingSettings ? 'Saving...' : 'Save Templates'}
                        </button>
                    </div>
                </form>
            )}

            {/* DELIVERY LOG */}
            {section === 'logs' && (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {!overview?.logs.length ? (
                        <div className="p-10 text-center text-xs text-slate-400">
                            No SMS sent yet. Send a test message from Quick Send or Cloud Vault!
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {overview.logs.map(log => (
                                <div key={log.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-black text-slate-900 dark:text-white">
                                                {log.recipientName || log.recipientPhone}
                                            </span>
                                            <span className="text-[10px] font-mono text-slate-400">{log.recipientPhone}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[9px] font-black uppercase text-slate-600 dark:text-slate-300">
                                                {TRIGGER_LABELS[log.triggerKind] || log.triggerKind}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                log.status === 'sent' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {log.status === 'sent' ? 'Sent' : 'Refunded'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 break-words">{log.message}</p>
                                        {log.errorMessage && (
                                            <p className="text-[10px] text-rose-600 font-semibold">{log.errorMessage}</p>
                                        )}
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                                            {log.creditsUsed > 0 ? `-${log.creditsUsed} credit${log.creditsUsed === 1 ? '' : 's'}` : '0 credits'}
                                        </p>
                                        <p className="text-[10px] text-slate-400">
                                            {new Date(log.createdAt).toLocaleString()}
                                        </p>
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

export default PhotographerSmsTab;
