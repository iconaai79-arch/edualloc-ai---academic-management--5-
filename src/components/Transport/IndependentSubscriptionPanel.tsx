import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Coins,
    CreditCard,
    Crown,
    MessageCircle,
    RefreshCw,
    ShieldCheck,
    Sparkles
} from 'lucide-react';
import { PayNowModal } from '../PayNowModal';
import { apiService } from '../../services/apiService';
import type {
    IndependentOperator,
    IndependentSmsPricing,
    IndependentSubscriptionInfo
} from '../../services/independentTransportService';
import type { InvoiceItem, TransactionStatus } from '../../types';

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const getTimeLeft = (endIso: string) => {
    const diff = new Date(endIso).getTime() - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return null;
    return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
    };
};

interface Props {
    operator: IndependentOperator;
    subscriptionInfo: IndependentSubscriptionInfo | null;
    smsPricing: IndependentSmsPricing | null;
    activeStudentsCount: number;
    vehiclesCount: number;
    routesCount: number;
    currentUserName?: string;
    onReload: () => Promise<void>;
    onFlash: (type: 'ok' | 'err', text: string) => void;
    onOpenCommsHub: () => void;
}

export const IndependentSubscriptionPanel: React.FC<Props> = ({
    operator,
    subscriptionInfo,
    smsPricing,
    activeStudentsCount,
    vehiclesCount,
    routesCount,
    currentUserName,
    onReload,
    onFlash,
    onOpenCommsHub
}) => {
    const [systemSettings, setSystemSettings] = useState<any>(null);
    const [isPayModalOpen, setIsPayModalOpen] = useState(false);
    const [selectedPlanForce, setSelectedPlanForce] = useState<{ amount: number; label: string } | null>(null);
    const [historyRows, setHistoryRows] = useState<any[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [extensionReason, setExtensionReason] = useState('');
    const [submittingExtension, setSubmittingExtension] = useState(false);
    const [nowTick, setNowTick] = useState(Date.now());

    const effectiveInstId = subscriptionInfo?.institutionId || smsPricing?.institutionId || '';
    const effectiveInstCode = subscriptionInfo?.institutionCode || smsPricing?.institutionCode || operator.slug || '';
    const status = subscriptionInfo?.status || (operator.isActive ? 'active' : 'inactive');
    const targetEndDate =
        (status === 'trial' ? subscriptionInfo?.trialEndsAt : subscriptionInfo?.subscriptionEndsAt) ||
        subscriptionInfo?.subscriptionEndsAt ||
        subscriptionInfo?.trialEndsAt ||
        operator.subscriptionEndsAt ||
        null;

    // Live countdown tick
    useEffect(() => {
        if (!targetEndDate) return;
        const id = window.setInterval(() => setNowTick(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, [targetEndDate]);

    const timeLeft = useMemo(() => {
        if (!targetEndDate) return null;
        void nowTick;
        return getTimeLeft(targetEndDate);
    }, [targetEndDate, nowTick]);

    const isExpired = Boolean(
        status === 'suspended' ||
        subscriptionInfo?.isSuspendedForBilling ||
        (targetEndDate && new Date(targetEndDate).getTime() <= Date.now())
    );

    const loadPlatformMeta = useCallback(async () => {
        try {
            const { data } = await apiService.getSystemSettings();
            if (data) setSystemSettings(data);
        } catch (_) {}

        if (!effectiveInstId || effectiveInstId === 'SYSTEM' || effectiveInstId === 'GLOBAL') return;
        setLoadingHistory(true);
        try {
            const [txns, receipts] = await Promise.all([
                apiService.fetchModuleRecords<any>('mpesa_transactions', effectiveInstId).catch(() => []),
                apiService.fetchModuleRecords<any>('receipts', effectiveInstId).catch(() => []),
            ]);
            const combined = [
                ...(txns || []).map((t: any) => ({
                    id: t.id || t.transactionId,
                    kind: 'Transaction',
                    ref: t.transactionId || t.mpesaReceiptNumber || t.id,
                    date: t.timestamp || t.createdAt || t.created_at,
                    amount: Number(t.amount || 0),
                    status: t.status || 'completed',
                    description: t.description || t.metadata?.type || 'Subscription / SMS Payment',
                })),
                ...(receipts || [])
                    .filter((r: any) => /subscr|renew|sms|license|plan/i.test(String(r.paidFor || r.description || '')))
                    .map((r: any) => ({
                        id: r.id,
                        kind: 'Receipt',
                        ref: r.receiptNumber || r.id,
                        date: r.paymentDate || r.createdAt || r.created_at,
                        amount: Number(r.amountPaid || 0),
                        status: 'paid',
                        description: r.paidFor || 'Platform Payment',
                    })),
            ]
                .filter(row => row.date)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .slice(0, 20);
            setHistoryRows(combined);
        } finally {
            setLoadingHistory(false);
        }
    }, [effectiveInstId]);

    useEffect(() => {
        loadPlatformMeta();
    }, [loadPlatformMeta]);

    const monthlyPrice = subscriptionInfo?.monthlyPrice || 10000;
    const quarterlyPrice = subscriptionInfo?.quarterlyPrice || monthlyPrice * 3;
    const yearlyPrice = subscriptionInfo?.yearlyPrice || monthlyPrice * 10;
    const smsBalance = smsPricing?.smsBalance ?? operator.smsBalance ?? 0;
    const smsUnitPrice = smsPricing?.effectiveSmsUnitPrice ?? 2;

    const handleOpenPlan = (amount?: number, label?: string) => {
        if (amount && label) {
            setSelectedPlanForce({ amount, label });
        } else {
            setSelectedPlanForce(null);
        }
        setIsPayModalOpen(true);
    };

    const handlePaySubmit = async (
        paymentData: { amount: number; phoneNumber: string; payerName: string },
        items: InvoiceItem[]
    ): Promise<TransactionStatus> => {
        const res = await apiService.addTransaction({
            amount: paymentData.amount,
            phoneNumber: paymentData.phoneNumber,
            payerName: paymentData.payerName || operator.businessName,
            institutionId: effectiveInstId || 'SYSTEM',
            provider: 'mpesa',
            paymentMethod: 'stk_push',
            description: items?.[0]?.description || 'Independent Transport Subscription Renewal',
        } as any);

        if (res === 'completed') {
            onFlash('ok', 'Subscription payment confirmed! Refreshing your account status...');
            await onReload();
            await loadPlatformMeta();
        }
        return res;
    };

    const handleSubmitExtension = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!extensionReason.trim()) return;
        setSubmittingExtension(true);
        try {
            await apiService.saveModuleRecord('extension_requests', {
                id: `ext_${Date.now()}`,
                institutionId: effectiveInstId || operator.id,
                institutionName: operator.businessName,
                requestedBy: currentUserName || operator.ownerName || operator.businessName,
                reason: extensionReason.trim(),
                status: 'pending',
                createdAt: new Date().toISOString(),
            });
            setExtensionReason('');
            onFlash('ok', 'Extension request submitted to EduAI administration.');
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not submit extension request.');
        } finally {
            setSubmittingExtension(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Hero Status Banner */}
            <div
                className={`rounded-[2rem] p-6 sm:p-8 border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                    isExpired
                        ? 'bg-gradient-to-br from-rose-600 to-rose-700 text-white border-rose-500'
                        : status === 'trial'
                        ? 'bg-gradient-to-br from-sky-600 to-indigo-700 text-white border-sky-500'
                        : 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white border-indigo-500'
                }`}
            >
                <div className="space-y-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-widest">
                        {isExpired ? <AlertTriangle className="w-3.5 h-3.5" /> : <Crown className="w-3.5 h-3.5" />}
                        <span>
                            {isExpired
                                ? 'Subscription Expired / Suspended'
                                : status === 'trial'
                                ? 'Trial Period Active'
                                : 'EduAI Transport Subscription Active'}
                        </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{operator.businessName}</h2>
                    <p className="text-xs sm:text-sm text-white/85 font-medium">
                        {targetEndDate
                            ? `${isExpired ? 'Expired on' : 'Renews / expires on'} ${new Date(targetEndDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
                            : 'Active account • Choose a renewal plan below to extend your access.'}
                    </p>

                    {timeLeft && !isExpired && (
                        <div className="flex flex-wrap gap-2 pt-2">
                            {[
                                { label: 'Days', value: timeLeft.days },
                                { label: 'Hrs', value: timeLeft.hours },
                                { label: 'Min', value: timeLeft.minutes },
                                { label: 'Sec', value: timeLeft.seconds },
                            ].map(part => (
                                <div key={part.label} className="bg-white/15 backdrop-blur px-3 py-1.5 rounded-xl text-center min-w-[58px]">
                                    <div className="font-mono text-lg font-black leading-none">{String(part.value).padStart(2, '0')}</div>
                                    <div className="text-[9px] font-bold uppercase tracking-wider text-white/75 mt-0.5">{part.label}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => handleOpenPlan()}
                        className="px-6 py-3.5 rounded-2xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-black uppercase tracking-wider shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                        <CreditCard className="w-4 h-4" />
                        {isExpired ? 'Renew Now' : 'Extend / Pay Plan'}
                    </button>
                    <button
                        type="button"
                        onClick={onOpenCommsHub}
                        className="px-6 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                        <MessageCircle className="w-4 h-4" />
                        Top Up SMS ({smsBalance.toLocaleString()})
                    </button>
                </div>
            </div>

            {/* Account Summary Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Account Code</p>
                    <p className="text-base font-mono font-black text-slate-900 dark:text-white mt-1 truncate">{effectiveInstCode || '—'}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Active Students</p>
                    <p className="text-xl font-black text-indigo-600 mt-1">{activeStudentsCount}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Fleet / Routes</p>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{vehiclesCount} / {routesCount}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Coins className="w-3 h-3 text-emerald-500" /> SMS Credits
                    </p>
                    <p className="text-xl font-black text-emerald-600 mt-1">{smsBalance.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-400 font-bold">KES {smsUnitPrice}/unit</p>
                </div>
            </div>

            {/* Renewal Plans */}
            <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    Renewal Plans
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                        {
                            key: 'monthly',
                            title: 'Monthly Plan',
                            duration: '30 days access',
                            amount: monthlyPrice,
                            isCustom: Boolean(subscriptionInfo?.hasCustomMonthly),
                            highlight: false,
                        },
                        {
                            key: 'quarterly',
                            title: 'Quarterly Plan',
                            duration: '90 days access',
                            amount: quarterlyPrice,
                            isCustom: Boolean(subscriptionInfo?.hasCustomQuarterly),
                            highlight: true,
                        },
                        {
                            key: 'yearly',
                            title: 'Annual Plan',
                            duration: '365 days access',
                            amount: yearlyPrice,
                            isCustom: Boolean(subscriptionInfo?.hasCustomYearly),
                            highlight: false,
                        },
                    ].map(plan => (
                        <div
                            key={plan.key}
                            className={`bg-white dark:bg-slate-900 rounded-3xl p-6 border flex flex-col justify-between gap-5 ${
                                plan.highlight
                                    ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-md'
                                    : 'border-slate-200 dark:border-slate-800'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">{plan.title}</span>
                                    {plan.isCustom && (
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-black uppercase">Custom Rate</span>
                                    )}
                                    {!plan.isCustom && plan.highlight && (
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-black uppercase">Popular</span>
                                    )}
                                </div>
                                <p className="text-3xl font-black text-slate-900 dark:text-white">{fmt(plan.amount)}</p>
                                <p className="text-xs text-slate-500 mt-1">{plan.duration} • Full portal, billing, statements &amp; bulk SMS tools</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => handleOpenPlan(plan.amount, `${plan.title} (${plan.duration})`)}
                                className={`w-full py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                                    plan.highlight
                                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                                        : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white'
                                }`}
                            >
                                <ShieldCheck className="w-4 h-4" />
                                Pay {plan.title.split(' ')[0]}
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bottom Grid: Billing History & Extension Request */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-indigo-500" />
                            Platform Payment History
                        </h3>
                        <button
                            type="button"
                            onClick={loadPlatformMeta}
                            disabled={loadingHistory}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600"
                            title="Refresh payment history"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="px-5 py-2.5 text-[10px] font-black uppercase text-slate-400">Date</th>
                                    <th className="px-5 py-2.5 text-[10px] font-black uppercase text-slate-400">Ref</th>
                                    <th className="px-5 py-2.5 text-[10px] font-black uppercase text-slate-400">Description</th>
                                    <th className="px-5 py-2.5 text-[10px] font-black uppercase text-slate-400 text-right">Amount</th>
                                    <th className="px-5 py-2.5 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {historyRows.map(row => (
                                    <tr key={row.id}>
                                        <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                                            {new Date(row.date).toLocaleDateString('en-GB')}
                                        </td>
                                        <td className="px-5 py-3 text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">{row.ref}</td>
                                        <td className="px-5 py-3 text-xs text-slate-700 dark:text-slate-200">{row.description}</td>
                                        <td className="px-5 py-3 text-xs text-right font-black">{fmt(row.amount)}</td>
                                        <td className="px-5 py-3 text-center">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                row.status === 'completed' || row.status === 'paid'
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : row.status === 'failed'
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : 'bg-amber-50 text-amber-700'
                                            }`}>
                                                {row.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {historyRows.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-5 py-10 text-center text-xs font-bold text-slate-400">
                                            {loadingHistory ? 'Loading payment history...' : 'No platform subscription payments recorded yet.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <form onSubmit={handleSubmitExtension} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 h-fit">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        Request Grace Extension
                    </h3>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                        Need extra time to complete your renewal payment? Send a quick note to the EduAI billing team.
                    </p>
                    <textarea
                        required
                        rows={4}
                        value={extensionReason}
                        onChange={e => setExtensionReason(e.target.value)}
                        placeholder="Reason for extension request..."
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none focus:border-indigo-500"
                    />
                    <button
                        type="submit"
                        disabled={submittingExtension || !extensionReason.trim()}
                        className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-black uppercase disabled:opacity-50"
                    >
                        {submittingExtension ? 'Submitting...' : 'Submit Request'}
                    </button>
                </form>
            </div>

            {isPayModalOpen && (
                <PayNowModal
                    isOpen={isPayModalOpen}
                    onClose={() => { setIsPayModalOpen(false); setSelectedPlanForce(null); }}
                    onPay={handlePaySubmit}
                    onSuccess={async () => {
                        setIsPayModalOpen(false);
                        setSelectedPlanForce(null);
                        onFlash('ok', 'Payment received! Your subscription is updating.');
                        await onReload();
                        await loadPlatformMeta();
                    }}
                    monthlyPrice={monthlyPrice}
                    quarterlyPrice={quarterlyPrice}
                    yearlyPrice={yearlyPrice}
                    forceAmount={selectedPlanForce?.amount}
                    forcedItems={
                        selectedPlanForce
                            ? [{ description: `Independent Transport ${selectedPlanForce.label}`, quantity: 1, unitPrice: selectedPlanForce.amount, total: selectedPlanForce.amount }]
                            : undefined
                    }
                    mpesaConfig={systemSettings?.mpesaConfig || {}}
                    airtelMoneyConfig={systemSettings?.airtelMoneyConfig}
                    intasendConfig={systemSettings?.intasendConfig}
                    ncbaConfig={systemSettings?.ncbaConfig}
                    kcbConfig={systemSettings?.kcbConfig}
                    institutionId={effectiveInstId || operator.id}
                    institutionCode={effectiveInstCode}
                    institutionName={operator.businessName}
                />
            )}
        </div>
    );
};
