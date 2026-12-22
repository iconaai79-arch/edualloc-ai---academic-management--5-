import React, { useCallback, useEffect, useState } from 'react';
import { Camera, CheckCircle2, Cloud, Download, FileCode, FileImage, Heart, Lock, Phone, Send, Share2, ShieldCheck, Smartphone, Trash2, Unlock, Upload } from 'lucide-react';
import { photoVaultService, payWithMpesaStk } from '../../services/photoVaultService';
import { buildZipBlob, type ZipInputEntry } from '../../utils/clientZipBuilder';

interface Props {
    slug: string;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const fmtBytes = (bytes: number) => {
    if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
};

export const PublicVaultGalleryView: React.FC<Props> = ({ slug }) => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [requiresPin, setRequiresPin] = useState(false);
    const [pinInput, setPinInput] = useState('');
    const [folder, setFolder] = useState<any>(null);
    const [personalVault, setPersonalVault] = useState<{
        quotaGb: number;
        quotaBytes: number;
        usedBytes: number;
        fileCount: number;
        status: string;
        expiresAt: string | null;
        planName: string;
    } | null>(null);
    const [files, setFiles] = useState<any[]>([]);
    const [timelineMode, setTimelineMode] = useState(false);
    const [personalUploadStatus, setPersonalUploadStatus] = useState<string | null>(null);
    const [renewingPersonal, setRenewingPersonal] = useState(false);
    const [paymentRef, setPaymentRef] = useState('');
    const [clientPhone, setClientPhone] = useState('');
    const [unlocking, setUnlocking] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
    const [downloadingAll, setDownloadingAll] = useState<string | null>(null);
    const [showManualCode, setShowManualCode] = useState(false);
    const [submittingSelection, setSubmittingSelection] = useState(false);
    const [selectionPhone, setSelectionPhone] = useState('');
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [noteDraft, setNoteDraft] = useState('');

    // Personal Memory Vault (40 GB @ KES 150/mo) upsell state
    const [pvOpen, setPvOpen] = useState(false);
    const [pvPlan, setPvPlan] = useState<'personal_40gb' | 'starter_100gb'>('personal_40gb');
    const [pvCycle, setPvCycle] = useState<'monthly' | 'annual'>('monthly');
    const [pvPhone, setPvPhone] = useState('');
    const [pvPin, setPvPin] = useState('');
    const [pvActivating, setPvActivating] = useState(false);
    const [pvResult, setPvResult] = useState<{ personalUrl: string; quotaGb: number; copiedCount: number } | null>(null);

    const handleActivatePersonalVault = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!pvPhone.trim()) {
            setError('Enter your M-Pesa phone number to activate your Personal Memory Vault.');
            return;
        }
        const price = pvPlan === 'starter_100gb'
            ? (pvCycle === 'annual' ? 3000 : 300)
            : (pvCycle === 'annual' ? 1500 : 150);
        setPvActivating(true);
        setError(null);
        try {
            const receipt = await payWithMpesaStk({
                phoneNumber: pvPhone.trim(),
                amount: price,
                reference: pvPlan === 'starter_100gb' ? 'PV100GB' : 'PV40GB',
                description: `EduAI Personal Memory Vault (${pvPlan === 'starter_100gb' ? '100 GB' : '40 GB'} ${pvCycle})`,
                payerName: folder?.client_name || undefined,
                onStatus: setNotice,
            });
            const res = await photoVaultService.activatePersonalVault({
                clientPhone: pvPhone.trim(),
                clientName: folder?.client_name || undefined,
                accessPin: pvPin.trim() || undefined,
                billingCycle: pvCycle,
                planCode: pvPlan,
                paymentRef: receipt,
                sourceSlug: slug,
                originUrl: window.location.origin,
            });
            setPvResult({ personalUrl: res.personalUrl, quotaGb: res.quotaGb, copiedCount: res.copiedCount });
            setNotice(`Your ${res.quotaGb} GB Personal Memory Vault is active! ${res.copiedCount} photo(s) copied safely & link sent via SMS.`);
        } catch (err: any) {
            setNotice(null);
            setError(err?.message || 'Could not activate Personal Vault.');
        } finally {
            setPvActivating(false);
        }
    };

    // Personal Memory Vault: Back up photos/videos from phone with Wake-Lock, offline resume & duplicate skip
    const handlePersonalPhoneBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = '';
        if (!picked.length) return;
        let uploaded = 0;
        let skipped = 0;
        let failed = 0;
        let wakeLock: any = null;
        try {
            if (typeof navigator !== 'undefined' && (navigator as any).wakeLock?.request) {
                wakeLock = await (navigator as any).wakeLock.request('screen');
            }
        } catch (_) {}

        setError(null);
        try {
            for (let i = 0; i < picked.length; i++) {
                const file = picked[i];
                let ok = false;
                for (let attempt = 1; attempt <= 3; attempt++) {
                    if (typeof navigator !== 'undefined' && !navigator.onLine) {
                        setPersonalUploadStatus(`Offline — waiting for network (${i + 1}/${picked.length})...`);
                        await new Promise<void>(resolve => {
                            const done = () => { window.removeEventListener('online', done); clearTimeout(t); resolve(); };
                            const t = setTimeout(done, 60_000);
                            window.addEventListener('online', done);
                        });
                    }
                    setPersonalUploadStatus(`Backing up ${i + 1} of ${picked.length}: ${file.name}...`);
                    try {
                        const res = await photoVaultService.uploadPersonalVaultFile(slug, pinInput.trim(), file);
                        if (res.duplicate) {
                            skipped++;
                        } else if (res.file) {
                            setFiles(prev => [res.file, ...prev]);
                            uploaded++;
                        }
                        ok = true;
                        break;
                    } catch (err: any) {
                        if (attempt === 3) {
                            failed++;
                            setError(err?.message || `Failed to back up ${file.name}`);
                        } else {
                            await new Promise(r => setTimeout(r, attempt * 1500));
                        }
                    }
                }
                if (!ok) continue;
            }
        } finally {
            try { await wakeLock?.release?.(); } catch (_) {}
            setPersonalUploadStatus(null);
        }
        if (uploaded > 0 || skipped > 0) {
            setNotice(`Backed up ${uploaded} new photo(s)${skipped ? ` · ${skipped} duplicate(s) skipped` : ''}${failed ? ` · ${failed} failed` : ''}.`);
            await loadGallery(pinInput.trim());
        }
    };

    const handlePersonalDeleteFile = async (file: any) => {
        if (!window.confirm(`Delete "${file.file_name}" from your Personal Memory Vault?`)) return;
        try {
            await photoVaultService.deletePersonalVaultFile(slug, pinInput.trim(), file.id);
            setFiles(prev => prev.filter(f => f.id !== file.id));
            setNotice('Photo removed and cloud space freed.');
            await loadGallery(pinInput.trim());
        } catch (err: any) {
            setError(err?.message || 'Could not delete photo.');
        }
    };

    const handlePersonalRenew = async (targetPlan: 'personal_40gb' | 'starter_100gb', cycle: 'monthly' | 'annual') => {
        const price = targetPlan === 'starter_100gb' ? (cycle === 'annual' ? 3000 : 300) : (cycle === 'annual' ? 1500 : 150);
        const phone = window.prompt(
            `Pay ${fmt(price)} via M-Pesa to ${targetPlan === 'starter_100gb' ? 'upgrade to 100 GB Family Vault' : 'renew 40 GB Personal Vault'} (${cycle}):`,
            folder?.phone_number || ''
        );
        if (!phone || !phone.trim()) return;
        setRenewingPersonal(true);
        setError(null);
        try {
            const receipt = await payWithMpesaStk({
                phoneNumber: phone.trim(),
                amount: price,
                reference: targetPlan === 'starter_100gb' ? 'PV100GB' : 'PV40GB',
                description: `Personal Vault ${targetPlan === 'starter_100gb' ? '100 GB' : '40 GB'} (${cycle})`,
                onStatus: setNotice,
            });
            await photoVaultService.renewPersonalVault({
                slug,
                pin: pinInput.trim(),
                planCode: targetPlan,
                billingCycle: cycle,
                paymentRef: receipt,
            });
            setNotice(`Personal Cloud Vault renewed (${targetPlan === 'starter_100gb' ? '100 GB' : '40 GB'})!`);
            await loadGallery(pinInput.trim());
        } catch (err: any) {
            setNotice(null);
            setError(err?.message || 'Renewal failed.');
        } finally {
            setRenewingPersonal(false);
        }
    };

    const loadGallery = useCallback(async (pin = '') => {
        setLoading(true);
        setError(null);
        try {
            const data = await photoVaultService.getPublicGallery(slug, pin);
            setRequiresPin(Boolean(data.requiresPin));
            setFolder(data.folder);
            setPersonalVault(data.personalVault || null);
            setFiles(data.files || []);
        } catch (err: any) {
            setError(err?.message || 'Gallery not found or unavailable.');
        } finally {
            setLoading(false);
        }
    }, [slug]);

    useEffect(() => { loadGallery(); }, [loadGallery]);

    // Ensure client delivery gallery tab title & favicon show studio/Photo Studio branding (never Principal/School Portal)
    useEffect(() => {
        document.title = folder?.name
            ? `${folder.name} | ${folder.studio_name || 'EduAI Photo Studio'}`
            : 'Client Delivery Gallery | EduAI Photo Studio';
        const iconHref = folder?.logo_url || '/photo_studio_icon_192.png';
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(el => {
            el.setAttribute('href', iconHref);
            if (el.getAttribute('rel')?.includes('icon')) el.setAttribute('type', 'image/png');
        });
    }, [folder?.name, folder?.studio_name, folder?.logo_url]);

    const handlePinSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!pinInput.trim()) return;
        loadGallery(pinInput.trim());
    };

    const handleUnlockPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!paymentRef.trim()) return;
        setUnlocking(true);
        setError(null);
        try {
            await photoVaultService.unlockPublicGallery(slug, paymentRef.trim(), clientPhone.trim() || undefined);
            setNotice('Payment confirmed! Full-resolution downloads are now unlocked.');
            await loadGallery(pinInput.trim());
        } catch (err: any) {
            setError(err?.message || 'Could not unlock gallery.');
        } finally {
            setUnlocking(false);
        }
    };

    const handleStkUnlock = async () => {
        if (!clientPhone.trim()) {
            setError('Enter the M-Pesa phone number to receive the payment prompt.');
            return;
        }
        setUnlocking(true);
        setError(null);
        try {
            const receipt = await payWithMpesaStk({
                phoneNumber: clientPhone.trim(),
                amount: Number(folder?.unlock_fee_kes || 0),
                reference: `VLT${String(folder?.id || '').replace(/-/g, '').slice(0, 8)}`,
                description: `Gallery unlock: ${folder?.name || 'Studio delivery'}`,
                onStatus: setNotice,
            });
            await photoVaultService.unlockPublicGallery(slug, receipt, clientPhone.trim());
            setNotice('Payment confirmed! Full-resolution downloads are now unlocked.');
            await loadGallery(pinInput.trim());
        } catch (err: any) {
            setNotice(null);
            setError(err?.message || 'M-Pesa payment failed.');
        } finally {
            setUnlocking(false);
        }
    };

    const handleToggleFavorite = async (file: any) => {
        if (folder?.selection_submitted_at) {
            setError('Your final print selection has already been submitted and locked. Contact your photographer to make changes.');
            return;
        }
        const next = !file.is_client_favorite;
        setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, is_client_favorite: next } : f)));
        try {
            await photoVaultService.toggleFavorite(slug, file.id, next);
        } catch (err: any) {
            setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, is_client_favorite: !next } : f)));
            if (err?.message) setError(err.message);
        }
    };

    const handleSavePhotoNote = async (fileId: string) => {
        if (folder?.selection_submitted_at) return;
        const clean = noteDraft.trim().slice(0, 200);
        setFiles(prev => prev.map(f => (f.id === fileId ? { ...f, client_note: clean } : f)));
        setEditingNoteId(null);
        try {
            await photoVaultService.toggleFavorite(slug, fileId, undefined, clean);
        } catch (err: any) {
            if (err?.message) setError(err.message);
        }
    };

    const handleSubmitPrintSelection = async () => {
        if (submittingSelection || folder?.selection_submitted_at) return;
        const selCount = files.filter(f => f.is_client_favorite).length;
        if (selCount === 0) {
            setError('Tap the heart on at least 1 photo to select it for printing before submitting.');
            return;
        }
        const limit = Number(folder?.selection_limit || 0);
        const extraPrice = Number(folder?.extra_photo_price_kes || 0);
        const extraCount = limit > 0 ? Math.max(0, selCount - limit) : 0;
        const extraFee = Math.round(extraCount * extraPrice * 100) / 100;

        if (extraFee > 0 && !selectionPhone.trim()) {
            setError(`Enter your M-Pesa phone number to pay ${fmt(extraFee)} for the ${extraCount} extra photo(s).`);
            return;
        }
        if (extraFee === 0 && !window.confirm(`Submit your final selection of ${selCount} photo(s) to ${folder?.studio_name}? This will lock your selection for printing.`)) {
            return;
        }

        setSubmittingSelection(true);
        setError(null);
        try {
            let receipt: string | undefined;
            if (extraFee > 0) {
                receipt = await payWithMpesaStk({
                    phoneNumber: selectionPhone.trim(),
                    amount: extraFee,
                    reference: `SEL${String(folder?.id || '').replace(/-/g, '').slice(0, 8)}`,
                    description: `Extra print selection (${extraCount} photos): ${folder?.name || 'Album'}`,
                    onStatus: setNotice,
                });
            }
            const res = await photoVaultService.submitSelection(slug, receipt, selectionPhone.trim() || undefined);
            setNotice(`Final print selection (${res.selectedCount} photos) submitted! ${folder?.studio_name} has been notified.`);
            await loadGallery(pinInput.trim());
        } catch (err: any) {
            setNotice(null);
            setError(err?.message || 'Could not submit selection.');
        } finally {
            setSubmittingSelection(false);
        }
    };

    const triggerDownload = async (url: string, fileName: string) => {
        const absUrl = url.startsWith('http') ? url : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
        const isNative = typeof window !== 'undefined' && Boolean((window as any).Capacitor?.isNativePlatform?.());
        const isMobile = isNative || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

        if (isMobile) {
            try {
                const resp = await fetch(absUrl);
                if (resp.ok) {
                    const blob = await resp.blob();
                    if (typeof File !== 'undefined' && typeof (navigator as any).share === 'function') {
                        const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
                        if (!(navigator as any).canShare || (navigator as any).canShare({ files: [file] })) {
                            await (navigator as any).share({ files: [file], title: fileName });
                            return;
                        }
                    }
                    if (!isNative) {
                        const objUrl = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = objUrl;
                        a.download = fileName;
                        a.style.display = 'none';
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
                        return;
                    }
                }
            } catch (err: any) {
                if (err?.name === 'AbortError') return;
            }
            if (isNative) {
                window.open(absUrl, '_system');
                return;
            }
        }

        const a = document.createElement('a');
        a.href = absUrl;
        a.download = fileName;
        a.rel = 'noopener noreferrer';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
    };

    const handleDownloadAll = async (list: any[]) => {
        const downloadable = list.filter(f => f.download_url);
        if (!downloadable.length) return;
        const zipEntries: ZipInputEntry[] = [];
        let fetchedCount = 0;
        try {
            for (let i = 0; i < downloadable.length; i++) {
                const item = downloadable[i];
                setDownloadingAll(`Packing ${i + 1} of ${downloadable.length} into ZIP...`);
                const absUrl = item.download_url.startsWith('http')
                    ? item.download_url
                    : `${window.location.origin}${item.download_url.startsWith('/') ? '' : '/'}${item.download_url}`;
                try {
                    const resp = await fetch(absUrl);
                    if (resp.ok) {
                        const buf = await resp.arrayBuffer();
                        zipEntries.push({
                            name: item.file_name || `photo_${i + 1}.jpg`,
                            data: new Uint8Array(buf),
                        });
                        fetchedCount++;
                    }
                } catch {
                    // Skip unreachable file; fallback below if none could be fetched
                }
            }

            if (zipEntries.length > 0) {
                setDownloadingAll(`Finalizing ZIP (${fetchedCount} files)...`);
                const zipBlob = buildZipBlob(zipEntries);
                const safeFolder = String(folder?.name || 'Studio-Gallery').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48) || 'Studio-Gallery';
                const zipName = `${safeFolder}${showFavoritesOnly ? '_Favourites' : ''}.zip`;

                const isMobile = Boolean((window as any).Capacitor?.isNativePlatform?.()) || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
                if (isMobile && typeof File !== 'undefined' && typeof (navigator as any).share === 'function') {
                    try {
                        const zipFile = new File([zipBlob], zipName, { type: 'application/zip' });
                        if (!(navigator as any).canShare || (navigator as any).canShare({ files: [zipFile] })) {
                            await (navigator as any).share({ files: [zipFile], title: zipName });
                            setDownloadingAll(null);
                            return;
                        }
                    } catch (shareErr: any) {
                        if (shareErr?.name === 'AbortError') {
                            setDownloadingAll(null);
                            return;
                        }
                    }
                }

                const objUrl = URL.createObjectURL(zipBlob);
                const a = document.createElement('a');
                a.href = objUrl;
                a.download = zipName;
                a.style.display = 'none';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
                setNotice(`Downloaded ${zipName} (${fetchedCount} file${fetchedCount === 1 ? '' : 's'}).`);
                setDownloadingAll(null);
                return;
            }
        } catch {
            // Fall back to sequential download if ZIP assembly fails (e.g. CORS)
        }

        for (let i = 0; i < downloadable.length; i++) {
            setDownloadingAll(`Downloading ${i + 1} of ${downloadable.length}...`);
            await triggerDownload(downloadable[i].download_url, downloadable[i].file_name);
            await new Promise(r => setTimeout(r, 900));
        }
        setDownloadingAll(null);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 gap-3">
                <Cloud className="w-10 h-10 text-indigo-400 animate-pulse" />
                <p className="text-sm font-black uppercase tracking-widest">Opening Studio Delivery Gallery...</p>
            </div>
        );
    }

    if (error && !folder) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
                    <Lock className="w-10 h-10 text-rose-400 mx-auto" />
                    <h1 className="text-xl font-black">Gallery Unavailable</h1>
                    <p className="text-sm text-slate-400">{error}</p>
                </div>
            </div>
        );
    }

    if (requiresPin) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
                <form onSubmit={handlePinSubmit} className="max-w-sm w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-5 shadow-2xl">
                    <div className="text-center space-y-2">
                        {folder?.logo_url ? (
                            <img src={folder.logo_url} alt={folder.studio_name} className="w-16 h-16 rounded-2xl object-cover mx-auto border border-slate-700" />
                        ) : (
                            <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center mx-auto">
                                <Camera className="w-7 h-7" />
                            </div>
                        )}
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">{folder?.studio_name}</p>
                        <h1 className="text-lg font-black">{folder?.name}</h1>
                        <p className="text-xs text-slate-400">This private client gallery is PIN-protected. Enter the PIN shared by your photographer.</p>
                    </div>
                    <input
                        type="password"
                        required
                        placeholder="Enter Access PIN"
                        className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-center text-lg font-mono tracking-widest text-white focus:border-indigo-500 outline-none"
                        value={pinInput}
                        onChange={e => setPinInput(e.target.value)}
                    />
                    <button type="submit" className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest">
                        Unlock Gallery
                    </button>
                </form>
            </div>
        );
    }

    const lockedForPayment = Number(folder?.unlock_fee_kes || 0) > 0 && !folder?.is_payment_unlocked;
    const favoriteCount = files.filter(f => f.is_client_favorite).length;
    const visibleFiles = showFavoritesOnly ? files.filter(f => f.is_client_favorite) : files;

    const isInstalledApp = typeof window !== 'undefined' && (
        Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true ||
        /\bwv\b/i.test(navigator.userAgent || '') ||
        document.referrer.startsWith('android-app://')
    );

    return (
        <div
            className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16"
            style={{
                paddingBottom: isInstalledApp ? 'max(env(safe-area-inset-bottom, 0px), 48px)' : undefined,
            }}
        >
            {/* Branded Studio Header */}
            <header
                className="bg-slate-900 text-white border-b border-slate-800"
                style={{
                    paddingTop: isInstalledApp ? 'max(env(safe-area-inset-top, 0px), 28px)' : 'env(safe-area-inset-top, 0px)',
                }}
            >
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        {folder?.logo_url ? (
                            <img src={folder.logo_url} alt={folder.studio_name} className="w-14 h-14 rounded-2xl object-cover border border-slate-700" />
                        ) : (
                            <div className="w-14 h-14 rounded-2xl bg-indigo-600 flex items-center justify-center">
                                <Camera className="w-7 h-7" />
                            </div>
                        )}
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">{folder?.studio_name} · Studio Cloud Vault</p>
                            <h1 className="text-xl sm:text-2xl font-black">{folder?.name}</h1>
                            <p className="text-xs text-slate-400">
                                {folder?.client_name ? `Prepared for ${folder.client_name} · ` : ''}
                                {files.length} full-resolution file(s)
                            </p>
                        </div>
                    </div>
                    {folder?.phone_number && (
                        <a href={`tel:${folder.phone_number}`} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
                            <Phone className="w-4 h-4 text-emerald-400" /> {folder.phone_number}
                        </a>
                    )}
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
                {notice && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 shrink-0" /> {notice}
                    </div>
                )}
                {error && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                        {error}
                    </div>
                )}

                {/* Personal Memory Vault Workspace (Phone Backup + 40 GB Storage Meter + Family Share) */}
                {folder?.folder_type === 'personal_vault' && personalVault && (() => {
                    const pctUsed = personalVault.quotaBytes > 0
                        ? Math.min(100, (personalVault.usedBytes / personalVault.quotaBytes) * 100)
                        : 0;
                    return (
                        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900/60 p-5 shadow-sm space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">
                                        <Cloud className="w-3 h-3" /> {personalVault.planName} · {personalVault.status}
                                    </span>
                                    <p className="text-xs text-slate-500">
                                        <b>{fmtBytes(personalVault.usedBytes)}</b> of <b>{personalVault.quotaGb} GB</b> used ({pctUsed.toFixed(1)}%) · {personalVault.fileCount} backed-up files
                                        {personalVault.expiresAt ? ` · Renews ${new Date(personalVault.expiresAt).toLocaleDateString()}` : ''}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-sm">
                                        <Upload className="w-4 h-4" /> Back Up Photos from Phone
                                        <input type="file" multiple accept="image/*,video/*" className="hidden" onChange={handlePersonalPhoneBackup} />
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const url = window.location.href;
                                            if ((navigator as any).share) {
                                                (navigator as any).share({ title: folder.name, url }).catch(() => {});
                                            } else {
                                                navigator.clipboard?.writeText(url);
                                                setNotice('Family Vault link copied!');
                                            }
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-bold"
                                    >
                                        <Share2 className="w-4 h-4 text-indigo-600" /> Share with Family
                                    </button>
                                </div>
                            </div>

                            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all ${pctUsed >= 90 ? 'bg-rose-500' : 'bg-gradient-to-r from-indigo-500 to-emerald-500'}`}
                                    style={{ width: `${Math.max(personalVault.usedBytes > 0 ? 2 : 0, pctUsed)}%` }}
                                />
                            </div>

                            {personalUploadStatus && (
                                <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold animate-pulse">
                                    {personalUploadStatus}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                                <span className="text-slate-400">Duplicates are skipped automatically · Safe even if you lose your phone</span>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={renewingPersonal}
                                        onClick={() => handlePersonalRenew('personal_40gb', 'monthly')}
                                        className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black uppercase text-[10px] disabled:opacity-50"
                                    >
                                        Renew 40 GB · KES 150
                                    </button>
                                    {personalVault.quotaGb < 100 && (
                                        <button
                                            type="button"
                                            disabled={renewingPersonal}
                                            onClick={() => handlePersonalRenew('starter_100gb', 'monthly')}
                                            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black uppercase text-[10px] disabled:opacity-50"
                                        >
                                            Upgrade 100 GB · KES 300/mo
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* Print & Album Selection Mode Banner */}
                {folder?.selection_mode && (() => {
                    const selLimit = Number(folder.selection_limit || 0);
                    const extraPrice = Number(folder.extra_photo_price_kes || 0);
                    const extraCount = selLimit > 0 ? Math.max(0, favoriteCount - selLimit) : 0;
                    const extraFee = Math.round(extraCount * extraPrice * 100) / 100;
                    const progressPct = selLimit > 0 ? Math.min(100, Math.round((favoriteCount / selLimit) * 100)) : (favoriteCount > 0 ? 100 : 0);
                    const isSubmitted = Boolean(folder.selection_submitted_at);

                    return (
                        <div className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                            isSubmitted
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
                                : 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-900/60'
                        }`}>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                        isSubmitted ? 'bg-emerald-600 text-white' : 'bg-indigo-100 text-indigo-700'
                                    }`}>
                                        {isSubmitted ? <><CheckCircle2 className="w-3 h-3" /> Final Print Selection Submitted</> : <><Heart className="w-3 h-3" /> Print &amp; Album Selection Mode</>}
                                    </span>
                                    <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                                        {isSubmitted
                                            ? `${favoriteCount} photo${favoriteCount === 1 ? '' : 's'} sent to ${folder.studio_name} for printing`
                                            : selLimit > 0
                                                ? `Selected ${favoriteCount} of ${selLimit} included photos`
                                                : `Selected ${favoriteCount} photo${favoriteCount === 1 ? '' : 's'} for print`}
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        {isSubmitted
                                            ? `Locked on ${new Date(folder.selection_submitted_at).toLocaleString()}${folder.selection_extra_paid_kes > 0 ? ` · Extra paid: ${fmt(folder.selection_extra_paid_kes)}` : ''}`
                                            : 'Tap the heart on every photo you want printed or included in your album. You can also add print notes (e.g. "A3 Frame").'}
                                    </p>
                                </div>
                                {folder.selection_deadline && !isSubmitted && (
                                    <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-700 text-[10px] font-black uppercase">
                                        Due {new Date(folder.selection_deadline).toLocaleDateString()}
                                    </span>
                                )}
                            </div>

                            {selLimit > 0 && !isSubmitted && (
                                <div className="space-y-1">
                                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all ${extraCount > 0 ? 'bg-amber-500' : 'bg-indigo-600'}`}
                                            style={{ width: `${progressPct}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] font-bold">
                                        <span className="text-slate-500">
                                            {extraCount > 0
                                                ? `${extraCount} extra photo${extraCount === 1 ? '' : 's'} above your ${selLimit}-photo package`
                                                : `${Math.max(0, selLimit - favoriteCount)} remaining in your package`}
                                        </span>
                                        {extraPrice > 0 && <span className="text-indigo-600">Extra photo: {fmt(extraPrice)} each</span>}
                                    </div>
                                </div>
                            )}

                            {!isSubmitted && (
                                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                    {extraFee > 0 && (
                                        <input
                                            type="tel"
                                            placeholder="M-Pesa Phone (07XX XXX XXX)"
                                            value={selectionPhone}
                                            onChange={e => setSelectionPhone(e.target.value)}
                                            className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-emerald-500"
                                        />
                                    )}
                                    <button
                                        type="button"
                                        disabled={submittingSelection || favoriteCount === 0}
                                        onClick={handleSubmitPrintSelection}
                                        className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-sm disabled:opacity-50 ${
                                            extraFee > 0
                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                        }`}
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        {submittingSelection
                                            ? 'Submitting...'
                                            : extraFee > 0
                                                ? `Pay ${fmt(extraFee)} (+${extraCount} Extra) & Submit`
                                                : `Submit Final Print Selection (${favoriteCount})`}
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Payment-Gated Delivery Banner */}
                {lockedForPayment && (
                    <form onSubmit={handleUnlockPayment} className="p-6 rounded-3xl bg-gradient-to-br from-indigo-900 to-slate-900 text-white shadow-xl space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                                    <Lock className="w-3 h-3" /> Balance Settlement Required to Download
                                </span>
                                <h2 className="text-xl font-black">Unlock Full-Resolution Downloads — {fmt(folder.unlock_fee_kes)}</h2>
                                <p className="text-xs text-slate-300">
                                    Pay the studio balance of <b>{fmt(folder.unlock_fee_kes)}</b> to {folder.studio_name} via M-Pesa to unlock all {files.length} files instantly. You can still heart your favourites below while locked.
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                                placeholder="M-Pesa Phone (07XX XXX XXX)"
                                className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm placeholder:text-slate-400 outline-none focus:border-emerald-400"
                                value={clientPhone}
                                onChange={e => setClientPhone(e.target.value)}
                            />
                            <button type="button" onClick={handleStkUnlock} disabled={unlocking}
                                className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black uppercase tracking-wider disabled:opacity-50">
                                <Smartphone className="w-4 h-4" /> {unlocking ? 'Waiting for M-Pesa confirmation...' : `Pay ${fmt(folder.unlock_fee_kes)} with M-Pesa`}
                            </button>
                        </div>
                        <button type="button" onClick={() => setShowManualCode(v => !v)} className="text-[11px] text-slate-300 underline">
                            Already paid via Paybill / Till? Enter M-Pesa code instead
                        </button>
                        {showManualCode && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <input
                                    required
                                    placeholder="M-Pesa Code (e.g. SH72K9P1QX)"
                                    className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-sm font-mono uppercase placeholder:text-slate-400 outline-none focus:border-emerald-400"
                                    value={paymentRef}
                                    onChange={e => setPaymentRef(e.target.value)}
                                />
                                <button type="submit" disabled={unlocking}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                                    <Unlock className="w-4 h-4" /> Confirm Code
                                </button>
                            </div>
                        )}
                    </form>
                )}

                {/* Personal Memory Vault Upsell (40 GB @ KES 150/mo) — shown on studio client galleries once unlocked */}
                {!lockedForPayment && folder?.folder_type !== 'personal_vault' && files.length > 0 && (
                    <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-5 sm:p-6 border border-indigo-500/30 shadow-xl space-y-4">
                        {pvResult ? (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-wider">
                                    <CheckCircle2 className="w-4 h-4" /> Your {pvResult.quotaGb} GB Personal Memory Vault is Ready!
                                </div>
                                <p className="text-xs text-slate-300">
                                    All <b>{pvResult.copiedCount}</b> full-resolution file(s) have been copied safely into your personal cloud vault, and your private link was sent to your phone via SMS.
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <a
                                        href={pvResult.personalUrl}
                                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase"
                                    >
                                        <Cloud className="w-4 h-4" /> Open My Personal Vault →
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => { navigator.clipboard?.writeText(pvResult.personalUrl); setNotice('Personal Vault link copied!'); }}
                                        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                                    >
                                        Copy My Link
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-1">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                                            <Cloud className="w-3 h-3" /> Keep Your Memories Safe Forever
                                        </span>
                                        <h3 className="text-base sm:text-lg font-black">
                                            Save this entire album to your own 40 GB Personal Cloud Vault — KES 150/mo
                                        </h3>
                                        <p className="text-xs text-slate-300 max-w-2xl">
                                            Don&apos;t fill up your phone or risk losing your photos. Copy all <b>{files.length} full-resolution files</b> into your private M-Pesa cloud vault in 1 tap (zero re-uploading!).
                                        </p>
                                    </div>
                                    {!pvOpen && (
                                        <button
                                            type="button"
                                            onClick={() => setPvOpen(true)}
                                            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider shrink-0 shadow-lg"
                                        >
                                            Get 40 GB · KES 150/mo
                                        </button>
                                    )}
                                </div>

                                {pvOpen && (
                                    <form onSubmit={handleActivatePersonalVault} className="pt-3 border-t border-white/10 space-y-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button type="button" onClick={() => setPvPlan('personal_40gb')}
                                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase ${pvPlan === 'personal_40gb' ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-200'}`}>
                                                40 GB · {pvCycle === 'annual' ? 'KES 1,500/yr' : 'KES 150/mo'}
                                            </button>
                                            <button type="button" onClick={() => setPvPlan('starter_100gb')}
                                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase ${pvPlan === 'starter_100gb' ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-200'}`}>
                                                100 GB Family · {pvCycle === 'annual' ? 'KES 3,000/yr' : 'KES 300/mo'}
                                            </button>
                                            <div className="ml-auto flex items-center gap-1 bg-white/10 p-0.5 rounded-lg text-[10px] font-black uppercase">
                                                <button type="button" onClick={() => setPvCycle('monthly')} className={`px-2.5 py-1 rounded-md ${pvCycle === 'monthly' ? 'bg-white text-slate-950' : 'text-slate-300'}`}>Monthly</button>
                                                <button type="button" onClick={() => setPvCycle('annual')} className={`px-2.5 py-1 rounded-md ${pvCycle === 'annual' ? 'bg-white text-slate-950' : 'text-slate-300'}`}>Annual (2 mo free)</button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                            <input
                                                type="tel"
                                                required
                                                placeholder="Your M-Pesa Phone (07XX...)"
                                                value={pvPhone}
                                                onChange={e => setPvPhone(e.target.value)}
                                                className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
                                            />
                                            <input
                                                type="text"
                                                maxLength={8}
                                                placeholder="Optional 4-digit PIN"
                                                value={pvPin}
                                                onChange={e => setPvPin(e.target.value)}
                                                className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
                                            />
                                            <button
                                                type="submit"
                                                disabled={pvActivating}
                                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider disabled:opacity-50"
                                            >
                                                <Smartphone className="w-4 h-4" />
                                                {pvActivating
                                                    ? 'Confirming M-Pesa...'
                                                    : `Pay KES ${(pvPlan === 'starter_100gb' ? (pvCycle === 'annual' ? 3000 : 300) : (pvCycle === 'annual' ? 1500 : 150)).toLocaleString()} & Save`}
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* Proofing & Bulk Download Toolbar */}
                {files.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setShowFavoritesOnly(false)}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase ${!showFavoritesOnly ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                                All ({files.length})
                            </button>
                            <button type="button" onClick={() => setShowFavoritesOnly(true)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-black uppercase ${showFavoritesOnly ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                                <Heart className="w-3.5 h-3.5" /> Favourites ({favoriteCount})
                            </button>
                            {folder?.folder_type === 'personal_vault' && (
                                <button type="button" onClick={() => setTimelineMode(v => !v)}
                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase ${timelineMode ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}>
                                    {timelineMode ? 'Timeline ✓' : 'Timeline'}
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            {downloadingAll && <span className="text-[11px] font-bold text-indigo-600">{downloadingAll}</span>}
                            {!lockedForPayment && (
                                <button type="button" disabled={Boolean(downloadingAll)} onClick={() => handleDownloadAll(visibleFiles)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black uppercase disabled:opacity-50">
                                    <Download className="w-3.5 h-3.5" /> {downloadingAll ? 'Packing ZIP...' : `Download ${showFavoritesOnly ? 'Favourites' : 'All'} (.ZIP)`}
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* Files Grid (or Month/Year Timeline View for Personal Vault) */}
                {visibleFiles.length === 0 ? (
                    <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-400">
                        {showFavoritesOnly ? 'No favourites yet — tap the heart on any photo to shortlist it for your album.' : 'No files have been uploaded to this gallery yet.'}
                    </div>
                ) : timelineMode ? (
                    <div className="space-y-6">
                        {Object.entries(
                            visibleFiles.reduce<Record<string, any[]>>((acc, file) => {
                                const dt = new Date(file.created_at || Date.now());
                                const label = isNaN(dt.getTime())
                                    ? 'Saved Photos'
                                    : dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
                                (acc[label] = acc[label] || []).push(file);
                                return acc;
                            }, {})
                        ).map(([monthLabel, monthFiles]) => (
                            <div key={monthLabel} className="space-y-3">
                                <div className="flex items-center justify-between px-1">
                                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">{monthLabel}</h3>
                                    <span className="text-[11px] font-bold text-slate-400">{monthFiles.length} item{monthFiles.length === 1 ? '' : 's'}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                    {monthFiles.map(file => {
                                        const isImg = !file.is_raw && String(file.content_type || '').startsWith('image/');
                                        return (
                                            <div key={file.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs relative group">
                                                <div className="aspect-square bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                                                    {isImg && (file.preview_url || file.download_url) ? (
                                                        <img src={file.preview_url || file.download_url} alt={file.file_name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                                    ) : (
                                                        <FileImage className="w-8 h-8 text-slate-400" />
                                                    )}
                                                </div>
                                                <div className="p-2 flex items-center justify-between gap-1">
                                                    <span className="text-[10px] font-bold truncate text-slate-700 dark:text-slate-200">{file.file_name}</span>
                                                    {file.download_url && (
                                                        <button
                                                            type="button"
                                                            onClick={() => triggerDownload(file.download_url, file.file_name)}
                                                            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 shrink-0"
                                                            title="Download"
                                                        >
                                                            <Download className="w-3 h-3" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {visibleFiles.map(file => {
                            const isImg = !file.is_raw && String(file.content_type || '').startsWith('image/');
                            return (
                                <div key={file.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
                                    <div className="h-48 bg-slate-100 dark:bg-slate-800 flex items-center justify-center relative overflow-hidden">
                                        {isImg && (file.preview_url || file.download_url) ? (
                                            <img src={file.preview_url || file.download_url} alt={file.file_name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                                        ) : (
                                            <div className="text-center space-y-2 p-4">
                                                {file.is_raw ? (
                                                    <FileCode className="w-10 h-10 text-amber-500 mx-auto" />
                                                ) : (
                                                    <FileImage className="w-10 h-10 text-slate-400 mx-auto" />
                                                )}
                                                <p className="text-[11px] font-bold text-slate-500">
                                                    {lockedForPayment ? 'Locked until balance is settled' : file.is_raw ? 'RAW Original File' : 'Full-Res File'}
                                                </p>
                                            </div>
                                        )}
                                        {file.is_raw && (
                                            <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase">RAW</span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleToggleFavorite(file)}
                                            title={file.is_client_favorite ? 'Remove from favourites' : 'Add to favourites'}
                                            className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center shadow-md transition ${
                                                file.is_client_favorite ? 'bg-rose-600 text-white' : 'bg-white/90 text-slate-600 hover:text-rose-600'
                                            }`}
                                        >
                                            <Heart className={`w-4 h-4 ${file.is_client_favorite ? 'fill-current' : ''}`} />
                                        </button>
                                    </div>
                                    <div className="p-4 space-y-2.5">
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{file.file_name}</p>
                                                <p className="text-[10px] text-slate-400">{fmtBytes(Number(file.size_bytes || 0))}</p>
                                            </div>
                                            {file.download_url ? (
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => triggerDownload(file.download_url, file.file_name)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase"
                                                    >
                                                        <Download className="w-3.5 h-3.5" /> Download
                                                    </button>
                                                    {folder?.folder_type === 'personal_vault' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handlePersonalDeleteFile(file)}
                                                            title="Delete from Personal Vault"
                                                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-black uppercase shrink-0">
                                                    <Lock className="w-3 h-3" /> {folder?.selection_mode ? 'Proof Only' : 'Locked'}
                                                </span>
                                            )}
                                        </div>

                                        {folder?.selection_mode && file.is_client_favorite && (
                                            editingNoteId === file.id && !folder.selection_submitted_at ? (
                                                <div className="flex gap-1.5">
                                                    <input
                                                        autoFocus
                                                        placeholder="Note e.g. Make A3 Frame / Retouch"
                                                        value={noteDraft}
                                                        onChange={e => setNoteDraft(e.target.value)}
                                                        onKeyDown={e => { if (e.key === 'Enter') handleSavePhotoNote(file.id); }}
                                                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-indigo-300 text-[11px] outline-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSavePhotoNote(file.id)}
                                                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[10px] font-black uppercase"
                                                    >
                                                        Save
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={Boolean(folder.selection_submitted_at)}
                                                    onClick={() => { setEditingNoteId(file.id); setNoteDraft(file.client_note || ''); }}
                                                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-[11px] text-rose-700 dark:text-rose-300 font-semibold truncate disabled:cursor-default"
                                                >
                                                    {file.client_note ? `Note: ${file.client_note}` : '+ Add print note (e.g. A3 Frame, Retouch)'}
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
};

export default PublicVaultGalleryView;
