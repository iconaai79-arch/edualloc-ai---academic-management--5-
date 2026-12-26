import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft, Check, CheckCircle2, Copy, ExternalLink, Maximize2, MessageCircle,
    Mic, Plus, QrCode, RefreshCw, Settings, Sparkles, Trash2, Wallet, X, Package
} from 'lucide-react';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import { PhotoApertureLoader } from './PhotoApertureLoader';
import type {
    PhotoMcEarningRow, PhotoMcPackage, PhotoMcProfile, PhotoMcWithdrawal, User
} from '../../types';

interface Props {
    currentUser: User;
    onBack?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const EVENT_TYPE_OPTIONS = [
    { value: 'wedding', label: 'Wedding' },
    { value: 'party', label: 'Ruracio / Party' },
    { value: 'corporate', label: 'Corporate / Gala' },
    { value: 'graduation', label: 'Graduation' },
    { value: 'church', label: 'Church / Fellowship' },
    { value: 'concert', label: 'Concert / Festival' },
];

const LANGUAGE_PRESETS = ['English', 'Swahili', 'Kikuyu', 'Luo', 'Kamba', 'Kalenjin', 'Luhya', 'Kisii', 'Maa', 'French'];

export const McStudioDashboard: React.FC<Props> = ({ currentUser, onBack }) => {
    const [mc, setMc] = useState<PhotoMcProfile | null>(null);
    const [packages, setPackages] = useState<PhotoMcPackage[]>([]);
    const [earnings, setEarnings] = useState<PhotoMcEarningRow[]>([]);
    const [withdrawals, setWithdrawals] = useState<PhotoMcWithdrawal[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'stage' | 'packages' | 'earnings' | 'payouts' | 'profile'>('stage');
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    // Stage QR Slide & scripts
    const [eventSlugInput, setEventSlugInput] = useState('');
    const [showStageQrModal, setShowStageQrModal] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    // Profile form
    const [stageName, setStageName] = useState('');
    const [fullName, setFullName] = useState(currentUser.name || '');
    const [phoneNumber, setPhoneNumber] = useState(currentUser.phoneNumber || '');
    const [mpesaPhoneNumber, setMpesaPhoneNumber] = useState(currentUser.phoneNumber || '');
    const [email, setEmail] = useState(currentUser.email || '');
    const [town, setTown] = useState('Nairobi');
    const [county, setCounty] = useState('Nairobi');
    const [languages, setLanguages] = useState<string[]>(['English', 'Swahili']);
    const [categories, setCategories] = useState<string[]>(['wedding', 'corporate']);
    const [bio, setBio] = useState('');
    const [reelUrl, setReelUrl] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);

    // Package form
    const [showPkgForm, setShowPkgForm] = useState(false);
    const [editPkgId, setEditPkgId] = useState<string | null>(null);
    const [pTitle, setPTitle] = useState('');
    const [pType, setPType] = useState('wedding');
    const [pHours, setPHours] = useState('6');
    const [pPrice, setPPrice] = useState('25000');
    const [pDeposit, setPDeposit] = useState('30');
    const [pDeliverables, setPDeliverables] = useState('');
    const [savingPkg, setSavingPkg] = useState(false);

    // Withdrawal modal
    const [showWithdrawModal, setShowWithdrawModal] = useState(false);
    const [withdrawAmt, setWithdrawAmt] = useState('');
    const [withdrawPreview, setWithdrawPreview] = useState<{ transferFee: number; netAmount: number } | null>(null);
    const [requestingWithdraw, setRequestingWithdraw] = useState(false);

    const flash = (type: 'ok' | 'err', text: string) => {
        setNotice({ type, text });
        window.setTimeout(() => setNotice(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const { mc: profile, packages: pkgs } = await photoMarketplaceService.getMyMcProfile(currentUser.id);
            setMc(profile);
            setPackages(pkgs);
            if (profile) {
                setStageName(profile.stageName);
                setFullName(profile.fullName || currentUser.name || '');
                setPhoneNumber(profile.phoneNumber);
                setMpesaPhoneNumber(profile.mpesaPhoneNumber || profile.phoneNumber);
                setEmail(profile.email || currentUser.email || '');
                setTown(profile.town || 'Nairobi');
                setCounty(profile.county || '');
                setLanguages(profile.languages?.length ? profile.languages : ['English', 'Swahili']);
                setCategories(profile.categories?.length ? profile.categories : ['wedding', 'corporate']);
                setBio(profile.bio || '');
                setReelUrl(profile.reelUrl || '');
                const [earnList, wList] = await Promise.all([
                    photoMarketplaceService.getMcEarnings(profile.id).catch(() => []),
                    photoMarketplaceService.listMcWithdrawals(profile.id).catch(() => []),
                ]);
                setEarnings(earnList);
                setWithdrawals(wList);
            }
        } catch (err: any) {
            flash('err', err?.message || 'Failed to load MC Portal.');
        } finally {
            setLoading(false);
        }
    }, [currentUser.id, currentUser.name, currentUser.email]);

    useEffect(() => { loadAll(); }, [loadAll]);

    useEffect(() => {
        const amt = Number(withdrawAmt);
        if (!amt || amt <= 0) { setWithdrawPreview(null); return; }
        let cancelled = false;
        photoMarketplaceService.previewWithdrawal(amt)
            .then(p => { if (!cancelled) setWithdrawPreview(p); })
            .catch(() => { if (!cancelled) setWithdrawPreview(null); });
        return () => { cancelled = true; };
    }, [withdrawAmt]);

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke';
    const stageGalleryUrl = useMemo(() => {
        const ref = mc?.referralCode || '';
        const slug = eventSlugInput.trim().replace(/^\/+|\/+$/g, '');
        if (slug) return `${origin}/?view=photos&slug=${encodeURIComponent(slug)}&ref=${encodeURIComponent(ref)}`;
        return `${origin}/?view=photos&ref=${encodeURIComponent(ref)}`;
    }, [origin, mc?.referralCode, eventSlugInput]);

    const qrImageUrl = useMemo(
        () => `https://api.qrserver.com/v1/create-qr-code/?size=420x420&data=${encodeURIComponent(stageGalleryUrl)}`,
        [stageGalleryUrl]
    );

    const announcementScripts = useMemo(() => {
        const name = mc?.stageName || 'Your MC';
        return [
            {
                key: 'opening',
                title: 'Opening Welcome Promo',
                body: `Good evening everyone! I'm ${name}, your MC tonight. Our official photographer is capturing every moment live! Scan the QR code on screen or visit ${stageGalleryUrl} — tap "Find My Photos" with a quick selfie and download your HD pictures straight to your phone via M-Pesa!`
            },
            {
                key: 'cake',
                title: 'Before Cake Cutting / VIP Photos',
                body: `Quick reminder before we call the family up! Don't miss your portrait — scan the Event Gallery QR right after the photo session so you get the clean, unwatermarked HD shot instantly. No app needed!`
            },
            {
                key: 'closing',
                title: 'Closing Thank You',
                body: `Thank you for celebrating with us! Tonight's full gallery stays live online. Scan the code one last time or open ${stageGalleryUrl} to grab your favorite memories or order framed prints delivered right to you.`
            }
        ];
    }, [mc?.stageName, stageGalleryUrl]);

    const copyText = async (key: string, text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        } catch {
            window.prompt('Copy text:', text);
        }
    };

    const toggleListItem = (list: string[], value: string, setter: (next: string[]) => void) => {
        if (list.includes(value)) setter(list.filter(x => x !== value));
        else setter([...list, value]);
    };

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!stageName.trim() || !phoneNumber.trim()) {
            flash('err', 'Stage name and phone number are required.');
            return;
        }
        setSavingProfile(true);
        try {
            const res = await photoMarketplaceService.registerMcProfile({
                userId: currentUser.id,
                stageName: stageName.trim(),
                fullName: fullName.trim() || undefined,
                phoneNumber: phoneNumber.trim(),
                mpesaPhoneNumber: mpesaPhoneNumber.trim() || phoneNumber.trim(),
                email: email.trim() || undefined,
                town: town.trim() || 'Nairobi',
                county: county.trim() || undefined,
                languages,
                categories,
                bio: bio.trim() || undefined,
                reelUrl: reelUrl.trim() || undefined,
            });
            setMc(res.mc);
            setPackages(res.packages);
            flash('ok', mc ? 'MC profile updated!' : 'Welcome aboard! Your MC profile & referral code are live.');
            if (!mc) setTab('stage');
        } catch (err: any) {
            flash('err', err?.message || 'Could not save MC profile.');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleSavePackage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!mc || !pTitle.trim()) return;
        setSavingPkg(true);
        try {
            await photoMarketplaceService.saveMcPackage({
                id: editPkgId || undefined,
                mcId: mc.id,
                title: pTitle.trim(),
                eventType: pType,
                durationHours: pHours ? Number(pHours) : null,
                price: Number(pPrice) || 0,
                depositPct: Number(pDeposit) || 30,
                deliverables: pDeliverables.trim() || undefined,
                isActive: true,
            });
            setShowPkgForm(false);
            setEditPkgId(null);
            setPTitle(''); setPType('wedding'); setPHours('6'); setPPrice('25000'); setPDeposit('30'); setPDeliverables('');
            flash('ok', 'MC package saved!');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Could not save package.');
        } finally {
            setSavingPkg(false);
        }
    };

    const handleDeletePackage = async (pkgId: string) => {
        if (!mc || !window.confirm('Delete this MC package?')) return;
        try {
            await photoMarketplaceService.deleteMcPackage(pkgId, mc.id);
            setPackages(prev => prev.filter(p => p.id !== pkgId));
            flash('ok', 'Package removed.');
        } catch (err: any) {
            flash('err', err?.message || 'Could not delete package.');
        }
    };

    const handleRequestWithdrawal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!mc) return;
        const amt = Number(withdrawAmt);
        if (!amt || amt <= 0) {
            flash('err', 'Enter a valid amount.');
            return;
        }
        setRequestingWithdraw(true);
        try {
            await photoMarketplaceService.requestMcWithdrawal(mc.id, amt);
            setShowWithdrawModal(false);
            setWithdrawAmt('');
            flash('ok', 'Withdrawal request submitted for M-Pesa payout.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Could not submit withdrawal.');
        } finally {
            setRequestingWithdraw(false);
        }
    };

    if (loading) {
        return <PhotoApertureLoader message="Opening MC / Host Portal..." subtext="Loading stage QR, packages & earnings" />;
    }

    if (!mc) {
        return (
            <div className="max-w-2xl mx-auto p-6 space-y-6">
                {onBack && (
                    <button onClick={onBack} className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600">
                        <ArrowLeft className="w-4 h-4" /> Back
                    </button>
                )}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-lg">
                            <Mic className="w-7 h-7" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-900 dark:text-white">Register as an Event MC / Host</h1>
                            <p className="text-xs text-slate-500">Get your Stage QR, earn commission on gallery photo sales, and showcase your MC rate card.</p>
                        </div>
                    </div>

                    {notice && (
                        <div className={`p-3 rounded-xl text-xs font-bold ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {notice.text}
                        </div>
                    )}

                    <form onSubmit={handleSaveProfile} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">MC Stage Name *</label>
                                <input required value={stageName} onChange={e => setStageName(e.target.value)} placeholder="e.g. MC Jay Kenya" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Full Legal Name</label>
                                <input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Phone Number *</label>
                                <input required value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="07XX XXX XXX" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">M-Pesa Payout Phone</label>
                                <input value={mpesaPhoneNumber} onChange={e => setMpesaPhoneNumber(e.target.value)} placeholder="07XX XXX XXX" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Town / City</label>
                                <input value={town} onChange={e => setTown(e.target.value)} placeholder="Nairobi" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">County</label>
                                <input value={county} onChange={e => setCounty(e.target.value)} placeholder="Nairobi" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-amber-500" />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Showreel Link (YouTube / TikTok / Instagram)</label>
                            <input value={reelUrl} onChange={e => setReelUrl(e.target.value)} placeholder="https://..." className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-amber-500" />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Short Bio / Hosting Style</label>
                            <textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="Energetic bilingual wedding & corporate host with 6+ years experience..." className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-amber-500" />
                        </div>

                        <button
                            type="submit"
                            disabled={savingProfile}
                            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60"
                        >
                            {savingProfile ? 'Creating MC Portal...' : 'Activate MC Profile & Get Referral Code'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 text-white rounded-3xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        {onBack && (
                            <button onClick={onBack} className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                        )}
                        <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                            <Mic className="w-6 h-6" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl font-black tracking-tight">{mc.stageName}</h1>
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${mc.isVerified ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'}`}>
                                    {mc.isVerified ? '✓ Verified MC' : 'Pending Verification'}
                                </span>
                            </div>
                            <p className="text-xs text-slate-300 mt-0.5">
                                {mc.town}{mc.county ? `, ${mc.county}` : ''} • Referral Code: <span className="font-mono font-black text-amber-300">{mc.referralCode}</span>
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 shrink-0">
                        <div className="bg-white/10 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase text-slate-300">Available</p>
                            <p className="text-sm sm:text-base font-black text-emerald-300">{fmt(mc.availableBalance)}</p>
                        </div>
                        <div className="bg-white/10 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase text-slate-300">Total Earned</p>
                            <p className="text-sm sm:text-base font-black">{fmt(mc.totalEarned)}</p>
                        </div>
                        <div className="bg-white/10 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[9px] font-black uppercase text-slate-300">Orders</p>
                            <p className="text-sm sm:text-base font-black text-amber-300">{earnings.length}</p>
                        </div>
                    </div>
                </div>

                {notice && (
                    <div className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {notice.text}
                    </div>
                )}

                {/* Navigation */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                        {([
                            { id: 'stage', label: 'Stage QR & Scripts', icon: QrCode },
                            { id: 'packages', label: 'Rate Card', icon: Package },
                            { id: 'earnings', label: 'Gallery Earnings', icon: Sparkles },
                            { id: 'payouts', label: 'Wallet & Payouts', icon: Wallet },
                            { id: 'profile', label: 'Profile & Reel', icon: Settings },
                        ] as const).map(t => {
                            const Icon = t.icon;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setTab(t.id)}
                                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${tab === t.id ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                >
                                    <Icon className="w-3.5 h-3.5" /> {t.label}
                                </button>
                            );
                        })}
                    </div>
                    <button onClick={loadAll} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                </div>

                {/* STAGE QR & SCRIPTS TAB */}
                {tab === 'stage' && (
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                            <div className="space-y-1">
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">Live Event Stage QR</h3>
                                <p className="text-xs text-slate-500">Every guest who scans &amp; buys photos credits your MC wallet automatically (self-referrals blocked).</p>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Optional Event Slug (specific gallery)</label>
                                <input
                                    value={eventSlugInput}
                                    onChange={e => setEventSlugInput(e.target.value)}
                                    placeholder="e.g. wanjiku-john-wedding-ab12"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none focus:border-amber-500"
                                />
                            </div>
                            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border-2 border-dashed border-amber-400 flex flex-col items-center gap-3">
                                <img src={qrImageUrl} alt="MC Stage QR Code" className="w-48 h-48 rounded-xl bg-white p-2 shadow" />
                                <p className="text-[10px] font-mono text-slate-500 break-all text-center">{stageGalleryUrl}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => copyText('qr_url', stageGalleryUrl)}
                                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider"
                                >
                                    {copiedKey === 'qr_url' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copiedKey === 'qr_url' ? 'Copied!' : 'Copy Link'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowStageQrModal(true)}
                                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider"
                                >
                                    <Maximize2 className="w-3.5 h-3.5" /> Full-Screen Slide
                                </button>
                            </div>
                            <a
                                href={`https://wa.me/?text=${encodeURIComponent(`Find your event photos instantly with Selfie Search! Open ${stageGalleryUrl}`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider"
                            >
                                <MessageCircle className="w-4 h-4" /> Share to Event WhatsApp Group
                            </a>
                        </div>

                        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">Ready-Made Stage Announcement Scripts</h3>
                                <p className="text-xs text-slate-500 mt-0.5">Read straight from your phone on stage to boost gallery scans &amp; photo commissions.</p>
                            </div>
                            <div className="space-y-3">
                                {announcementScripts.map(sc => (
                                    <div key={sc.key} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">{sc.title}</span>
                                            <button
                                                type="button"
                                                onClick={() => copyText(sc.key, sc.body)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase"
                                            >
                                                {copiedKey === sc.key ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                                {copiedKey === sc.key ? 'Copied' : 'Copy'}
                                            </button>
                                        </div>
                                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{sc.body}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* PACKAGES / RATE CARD TAB */}
                {tab === 'packages' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white">MC Rate Card &amp; Packages</h3>
                                <p className="text-xs text-slate-500">Shown to event clients and partner photographers booking you.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setEditPkgId(null); setPTitle(''); setPType('wedding'); setPHours('6'); setPPrice('25000'); setPDeposit('30'); setPDeliverables(''); setShowPkgForm(true); }}
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider"
                            >
                                <Plus className="w-4 h-4" /> Add Package
                            </button>
                        </div>

                        {showPkgForm && (
                            <form onSubmit={handleSavePackage} className="bg-white dark:bg-slate-900 rounded-3xl border border-amber-300 dark:border-amber-700 p-6 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    <input required value={pTitle} onChange={e => setPTitle(e.target.value)} placeholder="Package title (e.g. Wedding Gold MC)" className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none" />
                                    <select value={pType} onChange={e => setPType(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none">
                                        {EVENT_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </select>
                                    <input type="number" min="1" step="0.5" value={pHours} onChange={e => setPHours(e.target.value)} placeholder="Hours" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none" />
                                    <input type="number" min="0" value={pPrice} onChange={e => setPPrice(e.target.value)} placeholder="Price (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none" />
                                    <input type="number" min="0" max="100" value={pDeposit} onChange={e => setPDeposit(e.target.value)} placeholder="Deposit %" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none" />
                                    <input value={pDeliverables} onChange={e => setPDeliverables(e.target.value)} placeholder="What's included..." className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none" />
                                </div>
                                <div className="flex justify-end gap-2">
                                    <button type="button" onClick={() => setShowPkgForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                    <button type="submit" disabled={savingPkg} className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60">
                                        {savingPkg ? 'Saving...' : 'Save Package'}
                                    </button>
                                </div>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {packages.map(pkg => (
                                <div key={pkg.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                                    <div className="space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[9px] font-black uppercase tracking-wider">{pkg.eventType}</span>
                                                <h4 className="text-base font-black text-slate-900 dark:text-white mt-1.5">{pkg.title}</h4>
                                            </div>
                                            <p className="text-lg font-black text-emerald-600 shrink-0">{fmt(pkg.price)}</p>
                                        </div>
                                        <p className="text-xs text-slate-500">{pkg.durationHours ? `${pkg.durationHours} hrs • ` : ''}{pkg.depositPct}% deposit required</p>
                                        {pkg.deliverables && <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{pkg.deliverables}</p>}
                                    </div>
                                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditPkgId(pkg.id); setPTitle(pkg.title); setPType(pkg.eventType);
                                                setPHours(String(pkg.durationHours || '')); setPPrice(String(pkg.price));
                                                setPDeposit(String(pkg.depositPct)); setPDeliverables(pkg.deliverables || '');
                                                setShowPkgForm(true);
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePackage(pkg.id)}
                                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* GALLERY EARNINGS TAB */}
                {tab === 'earnings' && (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">Paid Gallery Referral Commissions</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Automatic commissions earned when guests paid via M-Pesa using your Stage QR / code.</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800">
                                    <tr>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Date</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Order Ref</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Event</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-right">Order Total</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-right">MC Commission</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {earnings.length === 0 ? (
                                        <tr><td colSpan={5} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No paid referral sales yet. Put your Stage QR on screen at your next event!</td></tr>
                                    ) : earnings.map(row => (
                                        <tr key={row.id}>
                                            <td className="px-5 py-3 text-xs text-slate-500">{row.paidAt || row.createdAt ? new Date(row.paidAt || row.createdAt || '').toLocaleDateString() : '—'}</td>
                                            <td className="px-5 py-3 text-xs font-mono font-bold text-slate-700 dark:text-slate-200">{row.orderRef}</td>
                                            <td className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-white">{row.eventTitle || 'Event Gallery'}</td>
                                            <td className="px-5 py-3 text-xs text-right text-slate-500">{fmt(row.grossAmount)}</td>
                                            <td className="px-5 py-3 text-sm text-right font-black text-emerald-600">{fmt(row.mcCommissionAmount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* WALLET & PAYOUTS TAB */}
                {tab === 'payouts' && (
                    <div className="space-y-4">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Available for M-Pesa Withdrawal</p>
                                <p className="text-3xl font-black text-emerald-600 mt-1">{fmt(mc.availableBalance)}</p>
                                <p className="text-xs text-slate-500 mt-1">Payout phone: <strong>{mc.mpesaPhoneNumber || mc.phoneNumber}</strong></p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowWithdrawModal(true)}
                                disabled={mc.availableBalance <= 0}
                                className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest shadow-lg"
                            >
                                Withdraw to M-Pesa
                            </button>
                        </div>

                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800">
                                        <tr>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Date</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400">Phone</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-right">Gross</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-right">Fee</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-right">Net</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {withdrawals.length === 0 ? (
                                            <tr><td colSpan={6} className="px-5 py-10 text-center text-xs font-bold text-slate-400">No withdrawal requests yet.</td></tr>
                                        ) : withdrawals.map(w => (
                                            <tr key={w.id}>
                                                <td className="px-5 py-3 text-xs text-slate-500">{w.requestedAt ? new Date(w.requestedAt).toLocaleDateString() : '—'}</td>
                                                <td className="px-5 py-3 text-xs font-mono">{w.mpesaPhoneNumber}</td>
                                                <td className="px-5 py-3 text-xs text-right font-bold">{fmt(w.grossAmount)}</td>
                                                <td className="px-5 py-3 text-xs text-right text-slate-500">{fmt(w.transferFee)}</td>
                                                <td className="px-5 py-3 text-xs text-right font-black text-emerald-600">{fmt(w.netAmount)}</td>
                                                <td className="px-5 py-3 text-center"><span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[9px] font-black uppercase">{w.status}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* PROFILE & REEL TAB */}
                {tab === 'profile' && (
                    <form onSubmit={handleSaveProfile} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Stage Name *</label>
                                <input required value={stageName} onChange={e => setStageName(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">M-Pesa Payout Phone *</label>
                                <input required value={mpesaPhoneNumber} onChange={e => setMpesaPhoneNumber(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Town / City</label>
                                <input value={town} onChange={e => setTown(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">County</label>
                                <input value={county} onChange={e => setCounty(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Showreel Link</label>
                            <div className="flex gap-2">
                                <input value={reelUrl} onChange={e => setReelUrl(e.target.value)} placeholder="https://..." className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm" />
                                {reelUrl && (
                                    <a href={reelUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 inline-flex items-center">
                                        <ExternalLink className="w-4 h-4" />
                                    </a>
                                )}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Languages</label>
                            <div className="flex flex-wrap gap-1.5">
                                {LANGUAGE_PRESETS.map(lang => (
                                    <button
                                        key={lang}
                                        type="button"
                                        onClick={() => toggleListItem(languages, lang, setLanguages)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold border ${languages.includes(lang) ? 'bg-amber-500 text-slate-950 border-amber-500' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        {lang}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Event Categories</label>
                            <div className="flex flex-wrap gap-1.5">
                                {EVENT_TYPE_OPTIONS.map(cat => (
                                    <button
                                        key={cat.value}
                                        type="button"
                                        onClick={() => toggleListItem(categories, cat.value, setCategories)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold border ${categories.includes(cat.value) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        {cat.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Bio</label>
                            <textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm" />
                        </div>
                        <button type="submit" disabled={savingProfile} className="px-6 py-3 rounded-xl bg-slate-900 dark:bg-amber-500 dark:text-slate-950 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60">
                            {savingProfile ? 'Saving...' : 'Save MC Profile'}
                        </button>
                    </form>
                )}
            </div>

            {/* FULL-SCREEN STAGE QR SLIDE (For Projectors / LED Screens) */}
            {showStageQrModal && (
                <div className="fixed inset-0 z-[900] bg-slate-950 text-white flex flex-col items-center justify-center p-8 text-center">
                    <button onClick={() => setShowStageQrModal(false)} className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20">
                        <X className="w-6 h-6" />
                    </button>
                    <span className="px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black uppercase tracking-widest mb-4">
                        🎤 Hosted by {mc.stageName}
                    </span>
                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-3">Scan to Find Your Photos!</h2>
                    <p className="text-sm sm:text-lg text-slate-300 max-w-xl mb-8">
                        Point your phone camera at the QR code • Snap a selfie • Unlock instant HD downloads via M-Pesa
                    </p>
                    <div className="p-5 rounded-3xl bg-white shadow-2xl mb-6">
                        <img src={qrImageUrl} alt="Stage QR" className="w-64 h-64 sm:w-80 sm:h-80" />
                    </div>
                    <p className="text-xs font-mono text-amber-300 break-all max-w-lg">{stageGalleryUrl}</p>
                </div>
            )}

            {/* WITHDRAW MODAL */}
            {showWithdrawModal && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowWithdrawModal(false)}>
                    <form onSubmit={handleRequestWithdrawal} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Withdraw MC Earnings</h3>
                            <button type="button" onClick={() => setShowWithdrawModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
                        </div>
                        <p className="text-xs text-slate-500">Available: <strong>{fmt(mc.availableBalance)}</strong> • Sending to <strong>{mc.mpesaPhoneNumber || mc.phoneNumber}</strong></p>
                        <input
                            type="number"
                            min="1"
                            max={mc.availableBalance}
                            required
                            value={withdrawAmt}
                            onChange={e => setWithdrawAmt(e.target.value)}
                            placeholder="Amount (KES)"
                            className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none"
                        />
                        {withdrawPreview && (
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                                <div className="flex justify-between"><span>Transfer Fee</span><span>{fmt(withdrawPreview.transferFee)}</span></div>
                                <div className="flex justify-between font-black text-emerald-600"><span>Net You Receive</span><span>{fmt(withdrawPreview.netAmount)}</span></div>
                            </div>
                        )}
                        <button type="submit" disabled={requestingWithdraw} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60">
                            {requestingWithdraw ? 'Submitting...' : 'Request M-Pesa Payout'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default McStudioDashboard;
