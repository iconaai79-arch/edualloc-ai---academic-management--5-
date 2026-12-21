import React, { useCallback, useEffect, useState } from 'react';
import { Camera, Cloud, Download, FileCode, FileImage, Heart, Lock, Phone, ShieldCheck, Smartphone, Unlock } from 'lucide-react';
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
    const [files, setFiles] = useState<any[]>([]);
    const [paymentRef, setPaymentRef] = useState('');
    const [clientPhone, setClientPhone] = useState('');
    const [unlocking, setUnlocking] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
    const [downloadingAll, setDownloadingAll] = useState<string | null>(null);
    const [showManualCode, setShowManualCode] = useState(false);

    const loadGallery = useCallback(async (pin = '') => {
        setLoading(true);
        setError(null);
        try {
            const data = await photoVaultService.getPublicGallery(slug, pin);
            setRequiresPin(Boolean(data.requiresPin));
            setFolder(data.folder);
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
        const next = !file.is_client_favorite;
        setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, is_client_favorite: next } : f)));
        try {
            await photoVaultService.toggleFavorite(slug, file.id, next);
        } catch {
            setFiles(prev => prev.map(f => (f.id === file.id ? { ...f, is_client_favorite: !next } : f)));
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

                {/* Files Grid */}
                {visibleFiles.length === 0 ? (
                    <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-400">
                        {showFavoritesOnly ? 'No favourites yet — tap the heart on any photo to shortlist it for your album.' : 'No files have been uploaded to this gallery yet.'}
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
                                    <div className="p-4 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{file.file_name}</p>
                                            <p className="text-[10px] text-slate-400">{fmtBytes(Number(file.size_bytes || 0))}</p>
                                        </div>
                                        {file.download_url ? (
                                            <button
                                                type="button"
                                                onClick={() => triggerDownload(file.download_url, file.file_name)}
                                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase shrink-0"
                                            >
                                                <Download className="w-3.5 h-3.5" /> Download
                                            </button>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-black uppercase shrink-0">
                                                <Lock className="w-3 h-3" /> Locked
                                            </span>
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
