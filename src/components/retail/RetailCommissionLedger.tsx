import React, { useState, useEffect, useMemo } from 'react';
import { apiService } from '../../services/apiService';
import { RetailCommissionLedger as CommissionType, User, RetailInventoryItem, Institution } from '../../types';
import {
    buildStaffReferralUrl,
    buildWhatsAppShareUrl,
    generateStaffReferralCode,
    normalizeReferralConfig,
    type ReferralCommissionMode,
    type ReferralProgramConfig
} from '../../utils/staffReferralUtils';
import { CurrencyIcon as HandCoins } from '../icons/CurrencyIcon';
import { BanknotesIcon as Banknote } from '../icons/BanknotesIcon';
import { CalendarDaysIcon as Calendar } from '../icons/CalendarDaysIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { ClockIcon as Clock } from '../icons/ClockIcon';
import { Copy, Check, Share2, Link2, Settings2, ShoppingBag, Sparkles, MessageCircle } from 'lucide-react';

interface RetailCommissionLedgerProps {
    institutionId: string;
    currentUser: User;
    currentInstitution?: Institution | null;
    canManageCommissions?: boolean;
}

export function RetailCommissionLedger({
    institutionId,
    currentUser,
    currentInstitution,
    canManageCommissions
}: RetailCommissionLedgerProps) {
    const [commissions, setCommissions] = useState<CommissionType[]>([]);
    const [inventory, setInventory] = useState<RetailInventoryItem[]>([]);
    const [staffUsers, setStaffUsers] = useState<User[]>([]);
    const [institution, setInstitution] = useState<Institution | null>(currentInstitution || null);
    const [isLoading, setIsLoading] = useState(true);
    const [filterAgent, setFilterAgent] = useState('all');
    const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'unpaid'>('all');

    // Share & Earn state
    const [selectedProductId, setSelectedProductId] = useState('');
    const [shortUrl, setShortUrl] = useState('');
    const [shortening, setShortening] = useState(false);
    const [copied, setCopied] = useState(false);

    // Admin commission rule config state
    const [showSettings, setShowSettings] = useState(false);
    const [configDraft, setConfigDraft] = useState<ReferralProgramConfig>(() =>
        normalizeReferralConfig((currentInstitution as any)?.metadata?.referralConfig)
    );
    const [savingConfig, setSavingConfig] = useState(false);

    const isManager = useMemo(() => {
        if (typeof canManageCommissions === 'boolean') return canManageCommissions;
        const r = String(currentUser?.role || '').toLowerCase();
        return ['admin', 'super_admin', 'director', 'managing_director', 'owner', 'manager', 'retail_admin', 'accountant', 'bursar'].includes(r);
    }, [canManageCommissions, currentUser?.role]);

    useEffect(() => {
        fetchData();
    }, [institutionId]);

    useEffect(() => {
        if (currentInstitution) {
            setInstitution(currentInstitution);
            setConfigDraft(normalizeReferralConfig((currentInstitution as any)?.metadata?.referralConfig));
        }
    }, [currentInstitution]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const [commData, invData, usersData, instData] = await Promise.all([
                apiService.fetchModuleRecords<CommissionType>('retail_commission_ledger', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId).catch(() => []),
                apiService.fetchModuleRecords<User>('users', institutionId).catch(() => []),
                currentInstitution ? Promise.resolve([currentInstitution]) : apiService.fetchInstitutions(institutionId).catch(() => [])
            ]);

            if (Array.isArray(commData)) setCommissions(commData);
            if (Array.isArray(invData)) setInventory(invData);
            if (Array.isArray(usersData)) setStaffUsers(usersData);
            const loadedInst = currentInstitution || (Array.isArray(instData) ? instData[0] : null);
            if (loadedInst) {
                setInstitution(loadedInst);
                setConfigDraft(normalizeReferralConfig((loadedInst as any)?.metadata?.referralConfig));
            }
        } catch (err) {
            console.error('Fetch commissions error:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const myReferralCode = useMemo(() => generateStaffReferralCode(currentUser || {}), [currentUser]);

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://eduai.co.ke';
    const storeSlug = (institution as any)?.slug || undefined;
    const shareUrl = useMemo(() => {
        return buildStaffReferralUrl(origin, myReferralCode, {
            storeSlug,
            productId: selectedProductId || undefined
        });
    }, [origin, myReferralCode, storeSlug, selectedProductId]);

    useEffect(() => {
        setShortUrl('');
    }, [shareUrl]);

    const selectedProduct = useMemo(
        () => inventory.find(i => i.id === selectedProductId) || null,
        [inventory, selectedProductId]
    );

    const activeShareUrl = shortUrl || shareUrl;

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(activeShareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt('Copy your referral link:', activeShareUrl);
        }
    };

    const handleShortenLink = async () => {
        setShortening(true);
        try {
            const res = await fetch('/api/integrations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'shortenUrl', url: shareUrl })
            });
            const data = await res.json().catch(() => null);
            const shortened = data?.shortUrl || data?.short_url || data?.url;
            if (shortened && typeof shortened === 'string' && shortened.startsWith('http')) {
                setShortUrl(shortened);
            } else {
                alert('Could not shorten URL right now. You can share the full link directly.');
            }
        } catch {
            alert('Could not shorten URL right now. You can share the full link directly.');
        } finally {
            setShortening(false);
        }
    };

    const handleShareWhatsApp = () => {
        const shopName = institution?.name || 'our marketplace store';
        const message = selectedProduct
            ? `Check out ${selectedProduct.name} at ${shopName} for KES ${Number(selectedProduct.srpPrice || selectedProduct.basePrice || 0).toLocaleString()}! Order directly here: ${activeShareUrl}`
            : `Shop genuine products from ${shopName} with fast delivery & M-Pesa checkout! Browse here: ${activeShareUrl}`;
        window.open(buildWhatsAppShareUrl(message), '_blank', 'noopener,noreferrer');
    };

    const handleSaveConfig = async () => {
        if (!institution) return;
        setSavingConfig(true);
        try {
            const updated: Institution = {
                ...institution,
                metadata: {
                    ...((institution as any).metadata || {}),
                    referralConfig: configDraft
                }
            } as any;
            await apiService.saveInstitution(updated, { strict: true });
            setInstitution(updated);
            setShowSettings(false);
            alert('Marketplace referral commission rules saved!');
        } catch (err: any) {
            alert(`Failed to save commission rules: ${err?.message || 'Database error'}`);
        } finally {
            setSavingConfig(false);
        }
    };

    const handlePayCommission = async (id: string) => {
        try {
            const comm = commissions.find(c => c.id === id);
            if (!comm) return;
            await apiService.saveModuleRecord('retail_commission_ledger', { ...comm, isPaid: true });
            fetchData();
        } catch (err) {
            console.error('Pay commission error:', err);
        }
    };

    const getItemName = (id: string) => inventory.find(i => i.id === id)?.name || 'Marketplace Item';
    const getAgentName = (id: string) => {
        if (id === currentUser?.id) return currentUser.name || 'You';
        const found = staffUsers.find(u => u.id === id);
        return found?.name || found?.email || `Agent ${String(id || '').slice(0, 8)}`;
    };

    // Staff without management privileges only see their own earnings
    const scopedCommissions = useMemo(() => {
        return isManager ? commissions : commissions.filter(c => c.agentId === currentUser?.id);
    }, [commissions, isManager, currentUser?.id]);

    const agentFilterOptions = useMemo(() => {
        const map = new Map<string, string>();
        scopedCommissions.forEach(c => {
            if (c.agentId && !map.has(c.agentId)) map.set(c.agentId, getAgentName(c.agentId));
        });
        return Array.from(map.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
    }, [scopedCommissions, staffUsers]);

    const filteredCommissions = scopedCommissions.filter(c => {
        const matchesStatus = filterStatus === 'all' || (filterStatus === 'paid' ? c.isPaid : !c.isPaid);
        const matchesAgent = filterAgent === 'all' || c.agentId === filterAgent;
        return matchesStatus && matchesAgent;
    });

    const totalEarned = scopedCommissions.reduce((sum, c) => sum + Number(c.commissionAmount || 0), 0);
    const totalPaid = scopedCommissions.filter(c => c.isPaid).reduce((sum, c) => sum + Number(c.commissionAmount || 0), 0);
    const totalPending = totalEarned - totalPaid;

    const myStats = useMemo(() => {
        const mine = commissions.filter(c => c.agentId === currentUser?.id);
        const earned = mine.reduce((sum, c) => sum + Number(c.commissionAmount || 0), 0);
        const paid = mine.filter(c => c.isPaid).reduce((sum, c) => sum + Number(c.commissionAmount || 0), 0);
        return { orders: mine.length, earned, paid, pending: earned - paid };
    }, [commissions, currentUser?.id]);

    const topAgent = useMemo(() => {
        const totals = new Map<string, number>();
        scopedCommissions.forEach(c => {
            totals.set(c.agentId, (totals.get(c.agentId) || 0) + Number(c.commissionAmount || 0));
        });
        const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
        return sorted[0] ? { name: getAgentName(sorted[0][0]), amount: sorted[0][1] } : null;
    }, [scopedCommissions, staffUsers]);

    const activeRuleSummary = useMemo(() => {
        if (!configDraft.enabled) return 'Referral program paused';
        if (configDraft.mode === 'percent_sale') return `${configDraft.ratePercent}% of every paid order`;
        if (configDraft.mode === 'percent_margin') return `${configDraft.ratePercent}% of profit margin (Sold − Base)`;
        return `KES ${configDraft.flatAmount.toLocaleString()} flat per unit sold`;
    }, [configDraft]);

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                        {isManager ? 'Share & Earn • Commission Ledger' : 'Share & Earn'}
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">
                        Share your personal marketplace link on WhatsApp, Instagram, TikTok, or your profile to earn commission on paid orders.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {isManager && (
                        <button
                            type="button"
                            onClick={() => setShowSettings(v => !v)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wider hover:border-indigo-500 transition-colors"
                        >
                            <Settings2 className="w-4 h-4 text-indigo-600" />
                            Commission Rules
                        </button>
                    )}
                    <div className="bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 flex gap-1 shadow-sm">
                        <button
                            onClick={() => setFilterStatus('all')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${filterStatus === 'all' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                            All
                        </button>
                        <button
                            onClick={() => setFilterStatus('unpaid')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${filterStatus === 'unpaid' ? 'bg-amber-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                            Pending
                        </button>
                        <button
                            onClick={() => setFilterStatus('paid')}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${filterStatus === 'paid' ? 'bg-emerald-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                            Paid
                        </button>
                    </div>
                </div>
            </div>

            {/* Admin Commission Rules Panel */}
            {isManager && showSettings && (
                <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-indigo-200 dark:border-indigo-800/60 p-6 shadow-md space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">Marketplace Referral Commission Rules</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Applies automatically when a referred customer completes M-Pesa payment (self-referrals blocked).</p>
                        </div>
                        <label className="inline-flex items-center gap-2 text-xs font-black uppercase text-slate-700 dark:text-slate-200 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={configDraft.enabled}
                                onChange={e => setConfigDraft(prev => ({ ...prev, enabled: e.target.checked }))}
                                className="rounded text-emerald-600 focus:ring-emerald-500"
                            />
                            Enabled
                        </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Calculation Mode</label>
                            <select
                                value={configDraft.mode}
                                onChange={e => setConfigDraft(prev => ({ ...prev, mode: e.target.value as ReferralCommissionMode }))}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                            >
                                <option value="percent_sale">% of Net Sale Price</option>
                                <option value="percent_margin">% of Profit Margin (Sold − Base)</option>
                                <option value="flat_per_unit">Flat KES per Unit Sold</option>
                            </select>
                        </div>

                        {configDraft.mode === 'flat_per_unit' ? (
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Flat Amount per Unit (KES)</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={configDraft.flatAmount}
                                    onChange={e => setConfigDraft(prev => ({ ...prev, flatAmount: Math.max(0, Number(e.target.value) || 0) }))}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                                />
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Commission Rate (%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.5"
                                    value={configDraft.ratePercent}
                                    onChange={e => setConfigDraft(prev => ({ ...prev, ratePercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }))}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                                />
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Attribution Window (Days)</label>
                            <input
                                type="number"
                                min="1"
                                max="180"
                                value={configDraft.attributionDays}
                                onChange={e => setConfigDraft(prev => ({ ...prev, attributionDays: Math.max(1, Math.min(180, Number(e.target.value) || 30)) }))}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setShowSettings(false)}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={savingConfig}
                            onClick={handleSaveConfig}
                            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            {savingConfig ? 'Saving...' : 'Save Rules'}
                        </button>
                    </div>
                </div>
            )}

            {/* Personal Staff "Share & Earn" Card */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-[2.25rem] p-6 sm:p-7 shadow-xl space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-black uppercase tracking-widest">
                            <Sparkles className="w-3 h-3" /> Your Personal Marketplace Link
                        </span>
                        <h3 className="text-xl font-black tracking-tight">
                            Code: <span className="font-mono text-amber-300">{myReferralCode}</span>
                        </h3>
                        <p className="text-xs text-slate-300">
                            Rule: <strong className="text-white">{activeRuleSummary}</strong> • {configDraft.attributionDays}-day last-click tracking
                        </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 shrink-0">
                        <div className="bg-white/10 border border-white/10 rounded-2xl px-3.5 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase tracking-wider text-slate-300">My Sales</p>
                            <p className="text-lg font-black">{myStats.orders}</p>
                        </div>
                        <div className="bg-amber-500/15 border border-amber-400/20 rounded-2xl px-3.5 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase tracking-wider text-amber-200">Pending</p>
                            <p className="text-sm sm:text-base font-black text-amber-300">KES {myStats.pending.toLocaleString()}</p>
                        </div>
                        <div className="bg-emerald-500/15 border border-emerald-400/20 rounded-2xl px-3.5 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase tracking-wider text-emerald-200">Paid</p>
                            <p className="text-sm sm:text-base font-black text-emerald-300">KES {myStats.paid.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                {/* Optional single-product share picker */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    <div className="lg:col-span-1 space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-1">
                            <ShoppingBag className="w-3 h-3 text-amber-300" /> Share Store or Specific Product
                        </label>
                        <select
                            value={selectedProductId}
                            onChange={e => setSelectedProductId(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-xs font-bold text-white outline-none focus:border-emerald-400"
                        >
                            <option value="">Entire Storefront / Marketplace</option>
                            {inventory.slice(0, 100).map(item => (
                                <option key={item.id} value={item.id}>
                                    {item.name} (KES {Number(item.srpPrice || item.basePrice || 0).toLocaleString()})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="lg:col-span-2 space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-1">
                            <Link2 className="w-3 h-3 text-indigo-300" /> Your Shareable Link
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                readOnly
                                value={activeShareUrl}
                                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 font-mono text-[11px] text-emerald-300 outline-none"
                            />
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-[10px] font-black uppercase tracking-wider shrink-0"
                            >
                                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                {copied ? 'Copied!' : 'Copy'}
                            </button>
                            <button
                                type="button"
                                onClick={handleShareWhatsApp}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shrink-0"
                            >
                                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                            </button>
                            <button
                                type="button"
                                disabled={shortening}
                                onClick={handleShortenLink}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[10px] font-black uppercase tracking-wider shrink-0 disabled:opacity-50"
                                title="Create short link for bios"
                            >
                                <Share2 className="w-3.5 h-3.5" /> {shortening ? '...' : 'Shorten'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Total Earned (Gross)</p>
                    <div className="flex justify-between items-end">
                        <h3 className="text-3xl font-black text-slate-900 dark:text-white">KES {totalEarned.toLocaleString()}</h3>
                        <div className="w-10 h-10 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                            <HandCoins className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Pending Payouts</p>
                    <div className="flex justify-between items-end">
                        <h3 className="text-3xl font-black text-amber-600">KES {totalPending.toLocaleString()}</h3>
                        <div className="w-10 h-10 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600">
                            <Clock className="w-5 h-5" />
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700 border-l-4 border-l-emerald-500">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Total Settled</p>
                    <div className="flex justify-between items-end">
                        <h3 className="text-3xl font-black text-emerald-600">KES {totalPaid.toLocaleString()}</h3>
                        <div className="w-10 h-10 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                            <CheckCircleIcon className="w-5 h-5" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Ledger Table */}
            <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                {isManager && agentFilterOptions.length > 0 && (
                    <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                            Showing {filteredCommissions.length} commission record(s)
                        </span>
                        <select
                            value={filterAgent}
                            onChange={e => setFilterAgent(e.target.value)}
                            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Staff / Agents ({agentFilterOptions.length})</option>
                            {agentFilterOptions.map(a => (
                                <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                        </select>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                            <tr>
                                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Staff / Agent &amp; Date</th>
                                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500">Item Details</th>
                                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Pricing (Base / Sold)</th>
                                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Commission</th>
                                <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-slate-500 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {filteredCommissions.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-8 py-16 text-center text-slate-400">
                                        <div className="bg-slate-50 dark:bg-slate-900 w-16 h-16 rounded-[2rem] flex items-center justify-center mx-auto mb-4">
                                            <HandCoins className="w-8 h-8 opacity-30" />
                                        </div>
                                        <p className="font-bold text-slate-400 text-sm">No commission records yet</p>
                                        <p className="text-xs text-slate-400 mt-1">Share your referral link above to start earning from marketplace orders.</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredCommissions.map((comm) => {
                                    const agentName = getAgentName(comm.agentId);
                                    return (
                                        <tr key={comm.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors group">
                                            <td className="px-8 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-2xl flex items-center justify-center text-slate-600 dark:text-slate-200 font-black group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                                                        {agentName.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-black text-slate-800 dark:text-white">{agentName}</p>
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1 mt-0.5">
                                                            <Calendar className="w-3 h-3" /> {new Date(comm.createdAt).toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5">
                                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{getItemName(comm.itemId)}</p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[10px] font-black text-indigo-500 bg-indigo-50 dark:bg-indigo-900/40 px-2 py-0.5 rounded uppercase tracking-widest">
                                                        Sale #{String(comm.saleId || '').substring(0, 8)}
                                                    </span>
                                                    {comm.serialNumber && (
                                                        <span className="text-[9px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded uppercase tracking-tighter">SN: {comm.serialNumber}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right font-mono text-xs">
                                                <div className="flex flex-col items-end">
                                                    <span className="text-slate-400">KES {Number(comm.basePrice || 0).toFixed(2)}</span>
                                                    <span className="text-slate-900 dark:text-white font-black tracking-tight">KES {Number(comm.soldPrice || 0).toFixed(2)}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-5 text-right">
                                                <span className="text-lg font-black text-slate-900 dark:text-white">KES {Number(comm.commissionAmount || 0).toFixed(2)}</span>
                                            </td>
                                            <td className="px-8 py-5">
                                                <div className="flex flex-col items-center gap-2">
                                                    {comm.isPaid ? (
                                                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-100">
                                                            Settled
                                                        </span>
                                                    ) : (
                                                        <>
                                                            <span className="px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-[9px] font-black uppercase tracking-widest border border-amber-100">
                                                                Awaiting
                                                            </span>
                                                            {isManager && (
                                                                <button
                                                                    onClick={() => handlePayCommission(comm.id)}
                                                                    className="text-[9px] font-black text-indigo-600 hover:underline uppercase tracking-widest"
                                                                >
                                                                    Mark as Paid
                                                                </button>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Live Performance Insight */}
            {topAgent && (
                <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 rounded-[2.5rem] p-7 text-white shadow-xl shadow-indigo-200/40">
                    <div className="flex justify-between items-center">
                        <div className="max-w-lg">
                            <h3 className="text-lg font-black uppercase tracking-tight">Top Referrer Performance</h3>
                            <p className="text-indigo-100 text-sm font-medium mt-2 leading-relaxed">
                                {isManager ? (
                                    <>Top performing staff member is <span className="text-white font-black">{topAgent.name}</span> with <span className="text-amber-300 font-black">KES {topAgent.amount.toLocaleString()}</span> in earned commissions across {scopedCommissions.length} recorded sale(s).</>
                                ) : (
                                    <>You have earned <span className="text-amber-300 font-black">KES {myStats.earned.toLocaleString()}</span> from {myStats.orders} referred sale(s). Keep sharing your link on WhatsApp and socials to grow your payouts!</>
                                )}
                            </p>
                        </div>
                        <div className="hidden lg:block">
                            <Banknote className="w-24 h-24 text-white/15 -mr-4" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
