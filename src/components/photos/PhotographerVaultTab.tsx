import React, { useCallback, useEffect, useState } from 'react';
import {
    Cloud, FolderPlus, Folder, Upload, Trash2, Copy, Check, Lock, Globe,
    Download, ArrowLeft, HardDrive, ShieldCheck, Sparkles, FileImage, FileCode, RefreshCw, Heart, Bell, MessageSquare, MessageCircle, Send, X
} from 'lucide-react';
import {
    photoVaultService,
    payWithMpesaStk,
    type PhotoVaultFile,
    type PhotoVaultFolder,
    type PhotoVaultOverview,
    type PhotoVaultPlan,
} from '../../services/photoVaultService';
import { photoSmsService, countSmsSegments } from '../../services/photoSmsService';
import type { Photographer } from '../../types';

interface Props {
    photographer: Photographer;
    onFlash: (type: 'ok' | 'err', text: string) => void;
    onWalletChanged?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const fmtBytes = (bytes: number) => {
    if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
};

export const PhotographerVaultTab: React.FC<Props> = ({ photographer, onFlash, onWalletChanged }) => {
    const [overview, setOverview] = useState<PhotoVaultOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
    const [showPlans, setShowPlans] = useState(false);
    const [subscribingId, setSubscribingId] = useState<string | null>(null);
    const [stkStatus, setStkStatus] = useState<string | null>(null);
    const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

    // Folder & files state
    const [selectedFolder, setSelectedFolder] = useState<PhotoVaultFolder | null>(null);
    const [folderFiles, setFolderFiles] = useState<PhotoVaultFile[]>([]);
    const [loadingFiles, setLoadingFiles] = useState(false);
    const [uploadStatus, setUploadStatus] = useState<string | null>(null);
    const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
    const [smsFolder, setSmsFolder] = useState<PhotoVaultFolder | null>(null);
    const [smsPhone, setSmsPhone] = useState('');
    const [smsMessage, setSmsMessage] = useState('');
    const [sendingSms, setSendingSms] = useState(false);

    const getVaultLink = (slug: string) => {
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke';
        return `${origin}/vault/${encodeURIComponent(slug)}`;
    };

    const normalizeWaPhone = (raw?: string | null) => {
        const digits = String(raw || '').replace(/\D/g, '');
        if (!digits) return '';
        if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
        if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('1'))) return `254${digits}`;
        return digits;
    };

    const buildVaultMessage = (f: PhotoVaultFolder, isReminder = false) => {
        const link = getVaultLink(f.shareSlug);
        const studio = photographer.businessName || photographer.displayName;
        const client = f.clientName || 'there';
        const pinPart = f.accessPin ? ` PIN: ${f.accessPin}.` : '';
        const unpaidFee = Number(f.unlockFeeKes || 0) > 0 && !f.isPaymentUnlocked ? Number(f.unlockFeeKes) : 0;
        const favCount = Number(f.favoriteCount || 0);

        if (isReminder) {
            if (unpaidFee > 0 && favCount > 0) {
                return `Hi ${client}, you picked ${favCount} favourite photo(s) from "${f.name}" (${studio})! Complete your balance of KES ${unpaidFee.toLocaleString()} via M-Pesa to unlock all full-resolution downloads: ${link}${pinPart}`;
            }
            if (unpaidFee > 0) {
                return `Hi ${client}, friendly reminder — your "${f.name}" gallery from ${studio} is waiting! Settle KES ${unpaidFee.toLocaleString()} via M-Pesa to unlock full-resolution downloads instantly: ${link}${pinPart}`;
            }
            if (favCount > 0 && !f.selectionSubmittedAt) {
                return `Hi ${client}, you've shortlisted ${favCount} favourite photo(s) from "${f.name}" (${studio})! Open your gallery to finish & submit your final print picks: ${link}${pinPart}`;
            }
        }
        const feePart = unpaidFee > 0 ? ` Unlock: KES ${unpaidFee.toLocaleString()}.` : '';
        return `Hi ${client}, your photos from ${studio} are ready! View/download: ${link}${pinPart}${feePart}`;
    };

    const openSmsModal = (f: PhotoVaultFolder, isReminder = false) => {
        setSmsFolder(f);
        setSmsPhone(f.clientPhone || '');
        setSmsMessage(buildVaultMessage(f, isReminder));
    };

    const openWhatsAppVault = (f: PhotoVaultFolder, isReminder = false) => {
        const waPhone = normalizeWaPhone(f.clientPhone);
        const text = encodeURIComponent(buildVaultMessage(f, isReminder));
        const url = waPhone ? `https://wa.me/${waPhone}?text=${text}` : `https://wa.me/?text=${text}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleSendVaultSms = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!smsFolder || !smsPhone.trim()) return;
        setSendingSms(true);
        try {
            const res = await photoSmsService.sendVaultLink({
                photographerId: photographer.id,
                folderId: smsFolder.id,
                recipientPhone: smsPhone.trim(),
                customMessage: smsMessage.trim() || undefined,
                originUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
            });
            onFlash('ok', `Gallery link sent via SMS (${res.creditsUsed} credit${res.creditsUsed === 1 ? '' : 's'} used, ${res.credits} left).`);
            setSmsFolder(null);
            await loadVault();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not send gallery SMS.');
        } finally {
            setSendingSms(false);
        }
    };

    // New folder modal
    const [showNewFolder, setShowNewFolder] = useState(false);
    const [newFolder, setNewFolder] = useState({
        name: '',
        clientName: '',
        clientPhone: '',
        folderType: 'client_delivery' as 'client_delivery' | 'print_selection' | 'raw_backup',
        accessPin: '',
        unlockFeeKes: '',
        isShared: true,
        selectionMode: false,
        selectionLimit: '100',
        extraPhotoPriceKes: '100',
        selectionDeadline: '',
    });
    const [creatingFolder, setCreatingFolder] = useState(false);

    const loadVault = useCallback(async () => {
        setLoading(true);
        try {
            const data = await photoVaultService.getMyVault(photographer.id);
            setOverview(data);
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to load Studio Cloud Vault.');
        } finally {
            setLoading(false);
        }
    }, [photographer.id, onFlash]);

    useEffect(() => { loadVault(); }, [loadVault]);

    const loadFiles = useCallback(async (folder: PhotoVaultFolder) => {
        setLoadingFiles(true);
        try {
            const files = await photoVaultService.listFolderFiles(folder.id, photographer.id);
            setFolderFiles(files);
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not load folder files.');
        } finally {
            setLoadingFiles(false);
        }
    }, [photographer.id, onFlash]);

    useEffect(() => {
        if (selectedFolder) loadFiles(selectedFolder);
    }, [selectedFolder, loadFiles]);

    const handleSubscribe = async (plan: PhotoVaultPlan, method: 'wallet' | 'mpesa' | 'mpesa_code') => {
        const price = billingCycle === 'annual' ? plan.annualPriceKes : plan.monthlyPriceKes;
        let paymentRef: string | undefined;

        setSubscribingId(plan.id);
        try {
            if (method === 'mpesa_code') {
                const code = window.prompt(
                    `Already paid ${fmt(price)} for ${plan.name} (${billingCycle}) via M-Pesa? Enter your M-Pesa receipt code (e.g. UCK7A1B2C3) to activate your storage immediately:`,
                    ''
                );
                if (!code || !code.trim()) return;
                paymentRef = code.trim().toUpperCase();
            } else if (method === 'mpesa') {
                const phone = window.prompt(
                    `Pay ${fmt(price)} for ${plan.name} (${billingCycle}). Enter the M-Pesa number to receive the payment prompt:`,
                    photographer.mpesaPhoneNumber || photographer.phoneNumber || ''
                );
                if (!phone || !phone.trim()) return;
                paymentRef = await payWithMpesaStk({
                    phoneNumber: phone.trim(),
                    amount: price,
                    reference: `VAULT${plan.code.replace(/[^a-z0-9]/gi, '').slice(0, 7).toUpperCase()}`,
                    description: `Cloud Vault ${plan.name} (${billingCycle})`,
                    payerName: photographer.displayName,
                    metadata: {
                        type: 'photo_vault_subscribe',
                        photographerId: photographer.id,
                        planId: plan.id,
                        billingCycle,
                    },
                    onStatus: setStkStatus,
                });
            } else {
                const ok = window.confirm(
                    `Activate ${plan.name} (${plan.quotaGb} GB, ${billingCycle}) for ${fmt(price)} from your Studio Wallet balance (${fmt(photographer.availableBalance)})?`
                );
                if (!ok) return;
            }

            await photoVaultService.subscribe({
                photographerId: photographer.id,
                planId: plan.id,
                billingCycle,
                paymentMethod: method === 'mpesa_code' ? 'mpesa' : method,
                paymentRef,
                autoRenewFromWallet: method === 'wallet',
            });
            setShowPlans(false);
            onFlash('ok', `Studio Cloud Vault (${plan.name} · ${plan.quotaGb} GB) is now active!`);
            await loadVault();
            onWalletChanged?.();
        } catch (err: any) {
            onFlash('err', err?.message || 'Subscription failed.');
        } finally {
            setSubscribingId(null);
            setStkStatus(null);
        }
    };

    const handleCreateFolder = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newFolder.name.trim()) return;
        setCreatingFolder(true);
        try {
            const selEnabled = newFolder.selectionMode || newFolder.folderType === 'print_selection';
            const created = await photoVaultService.createFolder({
                photographerId: photographer.id,
                name: newFolder.name,
                clientName: newFolder.clientName || undefined,
                clientPhone: newFolder.clientPhone || undefined,
                folderType: newFolder.folderType,
                accessPin: newFolder.accessPin || undefined,
                unlockFeeKes: newFolder.unlockFeeKes ? Number(newFolder.unlockFeeKes) : 0,
                isShared: newFolder.isShared,
                selectionMode: selEnabled,
                selectionLimit: selEnabled && newFolder.selectionLimit ? Number(newFolder.selectionLimit) : 0,
                extraPhotoPriceKes: selEnabled && newFolder.extraPhotoPriceKes ? Number(newFolder.extraPhotoPriceKes) : 0,
                selectionDeadline: selEnabled && newFolder.selectionDeadline ? newFolder.selectionDeadline : null,
            });
            setShowNewFolder(false);
            setNewFolder({
                name: '', clientName: '', clientPhone: '', folderType: 'client_delivery',
                accessPin: '', unlockFeeKes: '', isShared: true,
                selectionMode: false, selectionLimit: '100', extraPhotoPriceKes: '100', selectionDeadline: '',
            });
            onFlash('ok', `Folder "${created.name}" created in your Cloud Vault.`);
            await loadVault();
            setSelectedFolder(created);
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not create folder.');
        } finally {
            setCreatingFolder(false);
        }
    };

    const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length || !selectedFolder) return;
        let ok = 0;
        let fail = 0;
        let completed = 0;
        let nextIdx = 0;
        const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
        const concurrency = Math.min(files.length, isMobile ? 2 : 3);

        let wakeLock: any = null;
        try {
            if (typeof navigator !== 'undefined' && (navigator as any).wakeLock?.request) {
                wakeLock = await (navigator as any).wakeLock.request('screen');
            }
        } catch (_) {}

        try {
            setUploadStatus(`Fast-uploading ${files.length} file(s) (${concurrency} at a time)...`);
            const worker = async () => {
                while (true) {
                    const i = nextIdx++;
                    if (i >= files.length) break;
                    const file = files[i];
                    let uploadedFile: PhotoVaultFile | null = null;
                    let lastErr: any = null;
                    for (let attempt = 1; attempt <= 3; attempt++) {
                        if (typeof navigator !== 'undefined' && !navigator.onLine) {
                            setUploadStatus(`Offline — waiting for network (${ok}/${files.length} done)...`);
                            await new Promise<void>(resolve => {
                                const done = () => { window.removeEventListener('online', done); clearTimeout(t); resolve(); };
                                const t = setTimeout(done, 60_000);
                                window.addEventListener('online', done);
                            });
                        }
                        if (attempt > 1) {
                            setUploadStatus(`Retrying ${file.name} (attempt ${attempt}/3)...`);
                        }
                        try {
                            uploadedFile = await photoVaultService.uploadVaultFile(photographer.id, selectedFolder.id, file);
                            break;
                        } catch (err: any) {
                            lastErr = err;
                            if (attempt < 3) await new Promise(r => setTimeout(r, attempt * 1500));
                        }
                    }
                    completed++;
                    if (uploadedFile) {
                        setFolderFiles(prev => [uploadedFile!, ...prev]);
                        ok++;
                    } else {
                        fail++;
                        onFlash('err', `${file.name}: ${lastErr?.message || 'Upload failed'}`);
                    }
                    if (completed < files.length) {
                        setUploadStatus(`Uploading to Cloud Vault: ${completed}/${files.length} done (${concurrency} parallel)...`);
                    }
                }
            };
            await Promise.all(Array.from({ length: concurrency }, () => worker()));
        } finally {
            try { await wakeLock?.release?.(); } catch (_) {}
        }
        setUploadStatus(null);
        if (ok > 0) {
            onFlash(fail ? 'err' : 'ok', `Uploaded ${ok} file(s) to Cloud Vault${fail ? ` (${fail} failed)` : ''}.`);
            await loadVault();
        }
    };

    const handleDeleteFile = async (file: PhotoVaultFile) => {
        if (!window.confirm(`Permanently delete "${file.fileName}" from Cloud Vault?`)) return;
        try {
            await photoVaultService.deleteFile(file.id, photographer.id);
            setFolderFiles(prev => prev.filter(f => f.id !== file.id));
            onFlash('ok', 'File deleted and storage space freed.');
            await loadVault();
        } catch (err: any) {
            onFlash('err', err?.message || 'Delete failed.');
        }
    };

    const handleDeleteFolder = async (folder: PhotoVaultFolder) => {
        if (!window.confirm(`Delete folder "${folder.name}" and all ${folder.fileCount} file(s) inside it?`)) return;
        try {
            await photoVaultService.deleteFolder(folder.id, photographer.id);
            if (selectedFolder?.id === folder.id) setSelectedFolder(null);
            onFlash('ok', 'Folder deleted.');
            await loadVault();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not delete folder.');
        }
    };

    const handleToggleShare = async (folder: PhotoVaultFolder) => {
        try {
            const updated = await photoVaultService.updateFolder({
                folderId: folder.id,
                photographerId: photographer.id,
                isShared: !folder.isShared,
                accessPin: folder.accessPin ?? null,
            });
            setOverview(prev => prev ? {
                ...prev,
                folders: prev.folders.map(f => f.id === folder.id ? { ...f, isShared: updated.isShared } : f),
            } : prev);
            if (selectedFolder?.id === folder.id) setSelectedFolder({ ...selectedFolder, isShared: updated.isShared });
            onFlash('ok', updated.isShared ? 'Client delivery link enabled.' : 'Folder set to Private.');
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update sharing.');
        }
    };

    const copyClientLink = (slug: string) => {
        const url = getVaultLink(slug);
        navigator.clipboard.writeText(url);
        setCopiedSlug(slug);
        window.setTimeout(() => setCopiedSlug(null), 2000);
    };

    if (loading && !overview) {
        return <div className="p-10 text-center text-xs font-bold text-slate-400">Loading Studio Cloud Vault...</div>;
    }

    const sub = overview?.subscription;
    const isActive = sub && (sub.status === 'active' || sub.status === 'grace');
    const usedBytes = overview?.usedBytes || 0;
    const quotaBytes = overview?.quotaBytes || 0;
    const pct = quotaBytes > 0 ? Math.min(100, (usedBytes / quotaBytes) * 100) : 0;

    // -----------------------------------------------------------------------
    // PLAN PICKER VIEW (No active subscription OR user clicked "Upgrade Plan")
    // -----------------------------------------------------------------------
    if (!isActive || showPlans) {
        return (
            <div className="space-y-6">
                <div className="rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 text-white p-6 sm:p-8 shadow-xl space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[10px] font-black uppercase tracking-widest">
                            <Cloud className="w-3.5 h-3.5" /> Studio Cloud Vault · Permanent Storage
                        </div>
                        {isActive && (
                            <button onClick={() => setShowPlans(false)} className="text-xs font-bold text-indigo-200 hover:text-white underline">
                                Back to My Vault
                            </button>
                        )}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                        Permanent Cloud Drive &amp; Client Delivery for Your Studio
                    </h2>
                    <p className="text-sm text-slate-300 max-w-2xl">
                        Separate from your temporary Event Sales storage (which auto-deletes after the event window). Keep RAW backups, wedding albums, and PIN-protected client delivery folders safe forever — paid directly via M-Pesa or your Studio Wallet.
                    </p>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10">
                        <button
                            onClick={() => setBillingCycle('monthly')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase ${billingCycle === 'monthly' ? 'bg-white text-slate-900' : 'text-slate-200'}`}
                        >
                            Monthly
                        </button>
                        <button
                            onClick={() => setBillingCycle('annual')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase flex items-center gap-1.5 ${billingCycle === 'annual' ? 'bg-white text-slate-900' : 'text-slate-200'}`}
                        >
                            Annual <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px]">2 Mo Free</span>
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {stkStatus && (
                        <div className="col-span-full p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold animate-pulse">{stkStatus}</div>
                    )}
                    {(overview?.plans || []).map(plan => {
                        const price = billingCycle === 'annual' ? plan.annualPriceKes : plan.monthlyPriceKes;
                        const isCurrent = sub?.planId === plan.id && sub?.status === 'active';
                        return (
                            <div key={plan.id} className={`rounded-3xl p-5 bg-white dark:bg-slate-900 border flex flex-col justify-between space-y-5 ${
                                plan.isPopular ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg' : 'border-slate-200 dark:border-slate-800'
                            }`}>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-black uppercase tracking-widest text-indigo-600">{plan.name}</span>
                                        {plan.isPopular && (
                                            <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-black uppercase">Most Popular</span>
                                        )}
                                    </div>
                                    <div>
                                        <span className="text-3xl font-black text-slate-900 dark:text-white">
                                            {plan.quotaGb >= 1000 ? `${plan.quotaGb / 1000} TB` : `${plan.quotaGb} GB`}
                                        </span>
                                        <p className="text-sm font-black text-emerald-600 mt-1">
                                            {fmt(price)} <span className="text-xs font-normal text-slate-400">/ {billingCycle === 'annual' ? 'year' : 'month'}</span>
                                        </p>
                                    </div>
                                    <p className="text-xs text-slate-500 leading-relaxed">{plan.description}</p>
                                    <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <li className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Never auto-deletes while active</li>
                                        <li className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Max {plan.maxFileSizeMb} MB per file (RAW &amp; HD)</li>
                                        <li className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> 1-Click archive from expiring events</li>
                                        <li className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> PIN-protected client delivery folders</li>
                                    </ul>
                                </div>

                                <div className="space-y-2">
                                    <button
                                        disabled={subscribingId === plan.id || isCurrent}
                                        onClick={() => handleSubscribe(plan, 'wallet')}
                                        className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase tracking-wider disabled:opacity-50"
                                    >
                                        {isCurrent ? 'Current Plan' : subscribingId === plan.id ? 'Activating...' : 'Pay from Studio Wallet'}
                                    </button>
                                    {!isCurrent && (
                                        <>
                                            <button
                                                disabled={subscribingId === plan.id}
                                                onClick={() => handleSubscribe(plan, 'mpesa')}
                                                className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-black uppercase tracking-wider disabled:opacity-50"
                                            >
                                                Pay via M-Pesa (STK Push)
                                            </button>
                                            <button
                                                disabled={subscribingId === plan.id}
                                                onClick={() => handleSubscribe(plan, 'mpesa_code')}
                                                className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase tracking-wider disabled:opacity-50"
                                            >
                                                Already Paid? Enter M-Pesa Code
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    // -----------------------------------------------------------------------
    // ACTIVE VAULT WORKSPACE
    // -----------------------------------------------------------------------
    return (
        <div className="space-y-5">
            {/* Vault Quota Header */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
                            <Cloud className="w-6 h-6" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base font-black text-slate-900 dark:text-white">{sub.planName || 'Studio Cloud Vault'}</h2>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                    sub.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                                }`}>
                                    {sub.status}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">
                                {fmtBytes(usedBytes)} of {sub.quotaGb} GB used ({pct.toFixed(1)}%) · {overview?.fileCount || 0} files · Renews {new Date(sub.expiresAt).toLocaleDateString()}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setShowNewFolder(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase">
                            <FolderPlus className="w-4 h-4" /> New Folder
                        </button>
                        <button onClick={() => setShowPlans(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-black uppercase">
                            <Sparkles className="w-3.5 h-3.5" /> Upgrade Plan
                        </button>
                        <button onClick={loadVault} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                            <RefreshCw className="w-4 h-4 text-slate-500" />
                        </button>
                    </div>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full transition-all ${pct >= 90 ? 'bg-rose-600' : pct >= 75 ? 'bg-amber-500' : 'bg-indigo-600'}`} style={{ width: `${pct}%` }} />
                </div>
                {sub.status === 'grace' && (
                    <p className="text-xs font-bold text-amber-700 bg-amber-50 p-2.5 rounded-xl">
                        Your plan has expired — uploads are paused. Client links stay live until {sub.graceUntil ? new Date(sub.graceUntil).toLocaleDateString() : 'the grace period ends'}. Click Upgrade Plan to renew.
                    </p>
                )}
                {(overview?.notifications || []).length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1"><Bell className="w-3 h-3" /> Recent Vault Activity</p>
                        {overview!.notifications.slice(0, 4).map(n => (
                            <p key={n.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                                <span className="text-slate-400">{new Date(n.createdAt).toLocaleDateString()} ·</span> {n.message}
                            </p>
                        ))}
                    </div>
                )}
            </div>

            {/* New Folder Inline Modal */}
            {showNewFolder && (
                <form onSubmit={handleCreateFolder} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 space-y-4 shadow-md">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">Create Cloud Vault Folder</h3>
                        <button type="button" onClick={() => setShowNewFolder(false)} className="text-xs font-bold text-slate-400 hover:text-rose-600">Cancel</button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Folder Name *</span>
                            <input required className="form-input w-full rounded-xl mt-1 text-xs" placeholder="e.g. Jane & Mark Wedding"
                                value={newFolder.name} onChange={e => setNewFolder({ ...newFolder, name: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Client Name</span>
                            <input className="form-input w-full rounded-xl mt-1 text-xs" placeholder="Optional"
                                value={newFolder.clientName} onChange={e => setNewFolder({ ...newFolder, clientName: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Folder Purpose</span>
                            <select className="form-select w-full rounded-xl mt-1 text-xs" value={newFolder.folderType}
                                onChange={e => {
                                    const ft = e.target.value as 'client_delivery' | 'print_selection' | 'raw_backup';
                                    setNewFolder({ ...newFolder, folderType: ft, selectionMode: ft === 'print_selection' ? true : newFolder.selectionMode });
                                }}>
                                <option value="client_delivery">Client Delivery Gallery</option>
                                <option value="print_selection">Wedding / Album Print Selection</option>
                                <option value="raw_backup">Private RAW Backup</option>
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Access PIN (Optional)</span>
                            <input className="form-input w-full rounded-xl mt-1 text-xs" placeholder="e.g. 4820"
                                value={newFolder.accessPin} onChange={e => setNewFolder({ ...newFolder, accessPin: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-[10px] font-black uppercase text-slate-500">Balance Lock Fee (KES, Optional)</span>
                            <input type="number" min={0} className="form-input w-full rounded-xl mt-1 text-xs" placeholder="0 = Free download"
                                value={newFolder.unlockFeeKes} onChange={e => setNewFolder({ ...newFolder, unlockFeeKes: e.target.value })} />
                        </label>
                        {(newFolder.selectionMode || newFolder.folderType === 'print_selection') && (
                            <>
                                <label className="block">
                                    <span className="text-[10px] font-black uppercase text-indigo-600">Included Print Limit</span>
                                    <input type="number" min={0} className="form-input w-full rounded-xl mt-1 text-xs" placeholder="e.g. 100 (0 = unlimited)"
                                        value={newFolder.selectionLimit} onChange={e => setNewFolder({ ...newFolder, selectionLimit: e.target.value })} />
                                </label>
                                <label className="block">
                                    <span className="text-[10px] font-black uppercase text-emerald-600">Extra Photo Price (KES)</span>
                                    <input type="number" min={0} className="form-input w-full rounded-xl mt-1 text-xs" placeholder="e.g. 100 per extra photo"
                                        value={newFolder.extraPhotoPriceKes} onChange={e => setNewFolder({ ...newFolder, extraPhotoPriceKes: e.target.value })} />
                                </label>
                                <label className="block">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Selection Deadline (Optional)</span>
                                    <input type="date" className="form-input w-full rounded-xl mt-1 text-xs"
                                        value={newFolder.selectionDeadline} onChange={e => setNewFolder({ ...newFolder, selectionDeadline: e.target.value })} />
                                </label>
                            </>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4">
                            <label className="flex items-center gap-2 text-xs">
                                <input type="checkbox" checked={newFolder.isShared} onChange={e => setNewFolder({ ...newFolder, isShared: e.target.checked })} />
                                Enable client share link
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                <input type="checkbox" checked={newFolder.selectionMode || newFolder.folderType === 'print_selection'}
                                    onChange={e => setNewFolder({ ...newFolder, selectionMode: e.target.checked })} />
                                Enable Client Print / Album Selection
                            </label>
                        </div>
                        <button type="submit" disabled={creatingFolder}
                            className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-50">
                            {creatingFolder ? 'Creating...' : 'Create Folder'}
                        </button>
                    </div>
                </form>
            )}

            {/* Folder List OR Selected Folder File Explorer */}
            {!selectedFolder ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {!overview?.folders.length ? (
                        <div className="col-span-full p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                            <HardDrive className="w-10 h-10 text-slate-300 mx-auto" />
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Your Cloud Vault is empty</p>
                            <p className="text-xs text-slate-400">Create a folder for a client shoot, upload RAW backups, or archive an expiring event from My Events.</p>
                        </div>
                    ) : overview.folders.map(f => (
                        <div key={f.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between space-y-4">
                            <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
                                            <Folder className="w-5 h-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-black text-sm text-slate-900 dark:text-white truncate">{f.name}</h3>
                                            <p className="text-[11px] text-slate-400">
                                                {f.fileCount} file(s) · {fmtBytes(f.totalBytes)}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                                        f.selectionMode ? 'bg-rose-100 text-rose-700'
                                        : f.folderType === 'event_archive' ? 'bg-amber-100 text-amber-800'
                                        : f.folderType === 'raw_backup' ? 'bg-slate-100 text-slate-700'
                                        : 'bg-indigo-100 text-indigo-700'
                                    }`}>
                                        {f.selectionMode ? (f.selectionSubmittedAt ? 'Print Picks Ready' : 'Print Selection') : f.folderType === 'event_archive' ? 'Event Archive' : f.folderType === 'raw_backup' ? 'RAW Backup' : 'Client'}
                                    </span>
                                </div>
                                {f.clientName && <p className="text-xs text-slate-500">Client: <b>{f.clientName}</b></p>}
                                <div className="flex items-center gap-2 pt-1 text-[11px]">
                                    {f.isShared ? (
                                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold"><Globe className="w-3 h-3" /> Shared</span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 text-slate-400 font-bold"><Lock className="w-3 h-3" /> Private</span>
                                    )}
                                    {f.accessPin && <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono">PIN: {f.accessPin}</span>}
                                    {Number(f.favoriteCount || 0) > 0 && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-black">
                                            <Heart className="w-3 h-3 fill-current" /> {f.favoriteCount} picked
                                        </span>
                                    )}
                                    {Number(f.unlockFeeKes || 0) > 0 && (
                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                            f.isPaymentUnlocked ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {f.isPaymentUnlocked ? `Paid ${fmt(f.unlockFeeKes || 0)}` : `Pay-Lock: ${fmt(f.unlockFeeKes || 0)}`}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button onClick={() => setSelectedFolder(f)}
                                    className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase">
                                    Open Folder
                                </button>
                                <button onClick={() => handleToggleShare(f)} title={f.isShared ? 'Make Private' : 'Enable Client Link'}
                                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-indigo-600">
                                    {f.isShared ? <Globe className="w-4 h-4 text-emerald-600" /> : <Lock className="w-4 h-4" />}
                                </button>
                                {f.isShared && (
                                    <>
                                        <button onClick={() => openWhatsAppVault(f, (Number(f.unlockFeeKes || 0) > 0 && !f.isPaymentUnlocked) || (Number(f.favoriteCount || 0) > 0 && !f.selectionSubmittedAt))}
                                            title="1-Tap WhatsApp Delivery / Reminder"
                                            className="p-2 rounded-xl bg-green-50 text-green-700 hover:bg-green-100">
                                            <MessageCircle className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => openSmsModal(f)} title="SMS Gallery Link to Client"
                                            className="p-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
                                            <MessageSquare className="w-4 h-4" />
                                        </button>
                                        {((Number(f.unlockFeeKes || 0) > 0 && !f.isPaymentUnlocked) || (Number(f.favoriteCount || 0) > 0 && !f.selectionSubmittedAt)) && (
                                            <button onClick={() => openSmsModal(f, true)} title="Send Smart Balance / Abandoned-Proofing Reminder SMS"
                                                className="p-2 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100">
                                                <Bell className="w-4 h-4" />
                                            </button>
                                        )}
                                        <button onClick={() => copyClientLink(f.shareSlug)} title="Copy Client Gallery Link"
                                            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600">
                                            {copiedSlug === f.shareSlug ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                        </button>
                                    </>
                                )}
                                <button onClick={() => handleDeleteFolder(f)} title="Delete Folder"
                                    className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-3">
                            <button onClick={() => setSelectedFolder(null)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <div>
                                <h3 className="font-black text-base text-slate-900 dark:text-white">{selectedFolder.name}</h3>
                                <p className="text-xs text-slate-500">
                                    {folderFiles.length} file(s) · {selectedFolder.isShared ? 'Client link active' : 'Private folder'}
                                    {selectedFolder.accessPin ? ` · PIN: ${selectedFolder.accessPin}` : ''}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {folderFiles.some(f => f.isClientFavorite) && (
                                <>
                                    <button onClick={() => setShowFavoritesOnly(v => !v)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ${showFavoritesOnly ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700'}`}>
                                        <Heart className="w-4 h-4" /> Client Picks ({folderFiles.filter(f => f.isClientFavorite).length}{selectedFolder.selectionLimit ? `/${selectedFolder.selectionLimit}` : ''})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const names = folderFiles.filter(f => f.isClientFavorite).map(f => f.fileName).join(', ');
                                            navigator.clipboard?.writeText(names);
                                            onFlash('ok', `Copied ${folderFiles.filter(f => f.isClientFavorite).length} selected filename(s) for Lightroom / printing!`);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold"
                                        title="Copy comma-separated filenames to filter directly in Lightroom / Capture One"
                                    >
                                        <Copy className="w-3.5 h-3.5" /> Copy Lightroom List
                                    </button>
                                </>
                            )}
                            {selectedFolder.selectionSubmittedAt && (
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (!window.confirm('Reopen this print selection so the client can change their picks?')) return;
                                        try {
                                            const updated = await photoVaultService.reopenSelection(selectedFolder.id, photographer.id);
                                            setSelectedFolder(updated);
                                            onFlash('ok', 'Print selection reopened — client can now update their picks.');
                                            await loadVault();
                                        } catch (err: any) {
                                            onFlash('err', err?.message || 'Could not reopen selection.');
                                        }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold"
                                >
                                    Reopen Selection
                                </button>
                            )}
                            {selectedFolder.isShared && (
                                <>
                                    <button onClick={() => openWhatsAppVault(selectedFolder, (Number(selectedFolder.unlockFeeKes || 0) > 0 && !selectedFolder.isPaymentUnlocked) || (folderFiles.some(f => f.isClientFavorite) && !selectedFolder.selectionSubmittedAt))}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-green-600 text-white hover:bg-green-700 text-xs font-bold">
                                        <MessageCircle className="w-4 h-4" /> WhatsApp
                                    </button>
                                    <button onClick={() => openSmsModal(selectedFolder)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold">
                                        <MessageSquare className="w-4 h-4" /> SMS Client
                                    </button>
                                    {((Number(selectedFolder.unlockFeeKes || 0) > 0 && !selectedFolder.isPaymentUnlocked) || (folderFiles.some(f => f.isClientFavorite) && !selectedFolder.selectionSubmittedAt)) && (
                                        <button onClick={() => openSmsModal(selectedFolder, true)}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold">
                                            <Bell className="w-4 h-4" /> Remind Client
                                        </button>
                                    )}
                                    <button onClick={() => copyClientLink(selectedFolder.shareSlug)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                        {copiedSlug === selectedFolder.shareSlug ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                        Copy Client Link
                                    </button>
                                </>
                            )}
                            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase cursor-pointer">
                                <Upload className="w-4 h-4" /> Upload Photos / RAW
                                <input type="file" multiple className="hidden" onChange={handleUploadFiles} />
                            </label>
                        </div>
                    </div>

                    {uploadStatus && (
                        <div className="p-3 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold animate-pulse">
                            {uploadStatus}
                        </div>
                    )}

                    {loadingFiles ? (
                        <p className="text-center text-xs text-slate-400 py-8">Loading files...</p>
                    ) : folderFiles.length === 0 ? (
                        <div className="p-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
                            No files in this folder yet. Click <b>Upload Photos / RAW</b> to store full-resolution files here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {(showFavoritesOnly ? folderFiles.filter(f => f.isClientFavorite) : folderFiles).map(file => (
                                <div key={file.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${file.isClientFavorite ? 'border-rose-300 bg-rose-50/40 dark:bg-rose-950/20' : 'border-slate-200 dark:border-slate-800'}`}>
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                            file.isRaw ? 'bg-amber-100 text-amber-800' : 'bg-indigo-50 text-indigo-600'
                                        }`}>
                                            {file.isRaw ? <FileCode className="w-5 h-5" /> : <FileImage className="w-5 h-5" />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{file.fileName}</p>
                                            <p className="text-[10px] text-slate-400">
                                                {fmtBytes(file.sizeBytes)} {file.isRaw ? '· RAW' : ''} {file.isClientFavorite ? '· ♥ Selected for Print' : ''}
                                            </p>
                                            {file.clientNote && (
                                                <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate mt-0.5">
                                                    Note: {file.clientNote}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const a = document.createElement('a');
                                                a.href = file.downloadUrl;
                                                a.download = file.fileName;
                                                a.rel = 'noopener noreferrer';
                                                a.style.display = 'none';
                                                document.body.appendChild(a);
                                                a.click();
                                                a.remove();
                                            }}
                                            title="Download"
                                            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-indigo-600"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                        </button>
                                        <button onClick={() => handleDeleteFile(file)} title="Delete"
                                            className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* 1-Click SMS Client Gallery Link Modal */}
            {smsFolder && (() => {
                const smsSeg = countSmsSegments(smsMessage);
                return (
                    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setSmsFolder(null)}>
                        <form onSubmit={handleSendVaultSms} onClick={e => e.stopPropagation()}
                            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <MessageSquare className="w-5 h-5 text-emerald-600" />
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">SMS Gallery Link</h3>
                                </div>
                                <button type="button" onClick={() => setSmsFolder(null)}><X className="w-5 h-5 text-slate-400" /></button>
                            </div>
                            <p className="text-xs text-slate-500">
                                Folder: <b>{smsFolder.name}</b>
                            </p>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Client Phone *</span>
                                <input required placeholder="0712 345 678"
                                    className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                    value={smsPhone} onChange={e => setSmsPhone(e.target.value)} />
                            </label>
                            <label className="block">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Message</span>
                                    <span className={`text-[10px] font-bold ${smsSeg.encoding === 'UCS-2' ? 'text-amber-600' : 'text-slate-400'}`}>
                                        {smsSeg.chars} chars · {smsSeg.segments} credit{smsSeg.segments === 1 ? '' : 's'} ({smsSeg.encoding})
                                    </span>
                                </div>
                                <textarea rows={4} maxLength={900}
                                    className="form-textarea w-full rounded-xl mt-1 text-xs"
                                    value={smsMessage} onChange={e => setSmsMessage(e.target.value)} />
                            </label>
                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button type="button" onClick={() => setSmsFolder(null)}
                                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={sendingSms || !smsPhone.trim() || !smsMessage.trim()}
                                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                    <Send className="w-3.5 h-3.5" /> {sendingSms ? 'Sending...' : 'Send SMS'}
                                </button>
                            </div>
                        </form>
                    </div>
                );
            })()}
        </div>
    );
};
