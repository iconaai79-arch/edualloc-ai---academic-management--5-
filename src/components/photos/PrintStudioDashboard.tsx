import React, { useCallback, useEffect, useState } from 'react';
import {
    ArrowLeft, CheckCircle2, Clock, Download, Frame, Image as ImageIcon,
    MapPin, MessageSquare, Plus, Printer, RefreshCw, Send, Settings, Trash2, Wallet, X, Zap
} from 'lucide-react';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import { apiService } from '../../services/apiService';
import { PhotoApertureLoader } from './PhotoApertureLoader';
import type {
    PhotoLabJob, PhotoLabJobStatus, PhotoPrintCategory, PhotoPrintStudio, PhotoPrintStudioRate,
    PhotoPrintStudioWithdrawal, User
} from '../../types';

interface Props {
    currentUser: User;
    onBack?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const JOB_STATUS_FLOW: Array<{ key: PhotoLabJobStatus; label: string }> = [
    { key: 'submitted', label: 'Submitted' },
    { key: 'printing', label: 'Printing' },
    { key: 'framing', label: 'Framing' },
    { key: 'ready', label: 'Ready' },
    { key: 'dispatched', label: 'Dispatched' },
    { key: 'collected', label: 'Collected' },
];

const FINISH_OPTIONS = ['glossy', 'matte', 'luster', 'framed', 'canvas'];
const CATEGORY_OPTIONS: Array<{ value: PhotoPrintCategory; label: string }> = [
    { value: 'print', label: 'Photo Print' },
    { value: 'passport', label: 'Passport Set' },
    { value: 'frame', label: 'Framed Print' },
    { value: 'mount', label: 'Wall Mount' },
    { value: 'canvas', label: 'Wall Canvas' },
    { value: 'album', label: 'Photo Book' },
];

export const PrintStudioDashboard: React.FC<Props> = ({ currentUser, onBack }) => {
    const [studio, setStudio] = useState<PhotoPrintStudio | null>(null);
    const [rates, setRates] = useState<PhotoPrintStudioRate[]>([]);
    const [jobs, setJobs] = useState<PhotoLabJob[]>([]);
    const [withdrawals, setWithdrawals] = useState<PhotoPrintStudioWithdrawal[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'jobs' | 'rates' | 'payouts' | 'profile'>('jobs');
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    // Withdrawal modal
    const [showWithdrawModal, setShowWithdrawModal] = useState(false);
    const [withdrawAmt, setWithdrawAmt] = useState('');
    const [withdrawPreview, setWithdrawPreview] = useState<{ transferFee: number; netAmount: number } | null>(null);
    const [requestingWithdraw, setRequestingWithdraw] = useState(false);

    // Registration / Profile Form
    const [studioName, setStudioName] = useState('');
    const [ownerName, setOwnerName] = useState(currentUser.name || '');
    const [phoneNumber, setPhoneNumber] = useState(currentUser.phoneNumber || '');
    const [mpesaPhoneNumber, setMpesaPhoneNumber] = useState(currentUser.phoneNumber || '');
    const [town, setTown] = useState('Nairobi');
    const [address, setAddress] = useState('');
    const [workingHours, setWorkingHours] = useState('Mon–Sat 8:00 AM – 7:00 PM');
    const [expressFee, setExpressFee] = useState(150);
    const [deliveryFee, setDeliveryFee] = useState(250);
    const [savingProfile, setSavingProfile] = useState(false);

    // Rate editor form
    const [showRateForm, setShowRateForm] = useState(false);
    const [editRateId, setEditRateId] = useState<string | null>(null);
    const [rName, setRName] = useState('');
    const [rCategory, setRCategory] = useState<PhotoPrintCategory>('print');
    const [rSize, setRSize] = useState('');
    const [rFinish, setRFinish] = useState('glossy');
    const [rPrice, setRPrice] = useState(50);
    const [rHours, setRHours] = useState(4);
    const [savingRate, setSavingRate] = useState(false);
    const [sendingSmsId, setSendingSmsId] = useState<string | null>(null);

    const flash = (type: 'ok' | 'err', text: string) => {
        setNotice({ type, text });
        window.setTimeout(() => setNotice(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const { studio: st, rates: rts } = await photoMarketplaceService.getMyPrintStudio(currentUser.id);
            setStudio(st);
            setRates(rts);
            if (st) {
                setStudioName(st.studioName);
                setOwnerName(st.ownerName || currentUser.name || '');
                setPhoneNumber(st.phoneNumber);
                setMpesaPhoneNumber(st.mpesaPhoneNumber || st.phoneNumber);
                setTown(st.town);
                setAddress(st.address || '');
                setWorkingHours(st.workingHours || 'Mon–Sat 8:00 AM – 7:00 PM');
                setExpressFee(st.expressFee);
                setDeliveryFee(st.deliveryFee);
                const [jList, wList] = await Promise.all([
                    photoMarketplaceService.listLabJobsForStudio(st.id).catch(() => []),
                    photoMarketplaceService.listPrintStudioWithdrawals(st.id).catch(() => []),
                ]);
                setJobs(jList);
                setWithdrawals(wList);
            }
        } catch (err: any) {
            flash('err', err?.message || 'Failed to load Print Studio.');
        } finally {
            setLoading(false);
        }
    }, [currentUser.id, currentUser.name]);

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

    const handleRequestWithdraw = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!studio) return;
        setRequestingWithdraw(true);
        try {
            await photoMarketplaceService.requestPrintStudioWithdrawal(studio.id, Number(withdrawAmt));
            setShowWithdrawModal(false);
            setWithdrawAmt('');
            flash('ok', 'Withdrawal request submitted! Super Admin will disburse via NCBA M-Pesa.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Withdrawal request failed.');
        } finally {
            setRequestingWithdraw(false);
        }
    };

    const handleSaveStudio = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!studioName.trim() || !phoneNumber.trim()) return;
        setSavingProfile(true);
        try {
            const { studio: saved, rates: rts } = await photoMarketplaceService.registerPrintStudio({
                userId: currentUser.id,
                studioName: studioName.trim(),
                ownerName: ownerName.trim(),
                phoneNumber: phoneNumber.trim(),
                mpesaPhoneNumber: mpesaPhoneNumber.trim() || phoneNumber.trim(),
                email: currentUser.email,
                town: town.trim() || 'Nairobi',
                address: address.trim(),
                workingHours: workingHours.trim(),
                expressFee: Number(expressFee) || 0,
                deliveryFee: Number(deliveryFee) || 0,
            });
            setStudio(saved);
            setRates(rts);
            flash('ok', studio ? 'Print Studio profile updated.' : 'Print Studio registered & standard wholesale lab rates loaded!');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Could not save Print Studio.');
        } finally {
            setSavingProfile(false);
        }
    };

    const openRateEditor = (r?: PhotoPrintStudioRate) => {
        if (r) {
            setEditRateId(r.id);
            setRName(r.name);
            setRCategory(r.category);
            setRSize(r.sizeLabel);
            setRFinish(r.finish);
            setRPrice(r.wholesalePrice);
            setRHours(r.turnaroundHours);
        } else {
            setEditRateId(null);
            setRName('');
            setRCategory('print');
            setRSize('');
            setRFinish('glossy');
            setRPrice(50);
            setRHours(4);
        }
        setShowRateForm(true);
    };

    const handleSaveRate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!studio || !rName.trim() || !rSize.trim()) return;
        setSavingRate(true);
        try {
            await photoMarketplaceService.savePrintStudioRate({
                id: editRateId || undefined,
                studioId: studio.id,
                name: rName.trim(),
                category: rCategory,
                sizeLabel: rSize.trim(),
                finish: rFinish,
                wholesalePrice: Number(rPrice) || 0,
                turnaroundHours: Number(rHours) || 24,
                isActive: true,
            });
            setShowRateForm(false);
            flash('ok', 'Wholesale lab rate saved.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save rate.');
        } finally {
            setSavingRate(false);
        }
    };

    const handleDeleteRate = async (r: PhotoPrintStudioRate) => {
        if (!studio || !window.confirm(`Delete "${r.name}" from your wholesale rate card?`)) return;
        try {
            await photoMarketplaceService.deletePrintStudioRate(r.id, studio.id);
            setRates(prev => prev.filter(x => x.id !== r.id));
            flash('ok', 'Rate removed.');
        } catch (err: any) {
            flash('err', err?.message || 'Could not delete rate.');
        }
    };

    const handleJobStatus = async (job: PhotoLabJob, nextStatus: PhotoLabJobStatus) => {
        if (!studio) return;
        try {
            await photoMarketplaceService.updateLabJobStatus(job.id, studio.id, nextStatus);
            setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: nextStatus } : j));
            flash('ok', `Job ${job.jobRef} marked as ${nextStatus.toUpperCase()}.`);
        } catch (err: any) {
            flash('err', err?.message || 'Status update failed.');
        }
    };

    const handleMarkPaid = async (job: PhotoLabJob) => {
        if (!studio || !window.confirm(`Mark job ${job.jobRef} (${fmt(job.grossAmount)}) as PAID?`)) return;
        try {
            await photoMarketplaceService.markLabJobPaid(job.id, studio.id);
            flash('ok', `Job ${job.jobRef} marked PAID.`);
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to mark paid.');
        }
    };

    const buildReadyMsg = (job: PhotoLabJob) => {
        const countSummary = job.items.map(i => `${i.quantity}x ${i.sizeLabel}`).join(', ');
        return `Hi ${job.photographerName || 'Photographer'}, your Print Lab job #${job.jobRef} (${countSummary}) is READY at ${studio?.studioName || 'Print Studio'} (${studio?.town || ''}${studio?.address ? `, ${studio.address}` : ''}). Total: ${fmt(job.grossAmount)} (${job.paymentStatus === 'paid' ? 'PAID' : 'Pay on Pickup'}).`;
    };

    const handleWhatsApp = (job: PhotoLabJob) => {
        const d = String(job.photographerPhone || '').replace(/\D/g, '');
        const p = d.startsWith('254') ? d : d.startsWith('0') ? `254${d.slice(1)}` : d;
        window.open(`https://wa.me/${p}?text=${encodeURIComponent(buildReadyMsg(job))}`, '_blank', 'noopener,noreferrer');
    };

    const handleSms = async (job: PhotoLabJob) => {
        if (!job.photographerPhone) return;
        setSendingSmsId(job.id);
        try {
            await apiService.sendSms(job.photographerPhone, buildReadyMsg(job));
            flash('ok', `Ready SMS sent to ${job.photographerPhone}.`);
        } catch (err: any) {
            flash('err', err?.message || 'SMS failed — use WhatsApp button.');
        } finally {
            setSendingSmsId(null);
        }
    };

    if (loading) {
        return <PhotoApertureLoader message="Warming Up Print Studio Lab..." subtext="Loading production queue & wholesale rates" />;
    }

    const activeJobsCount = jobs.filter(j => j.status !== 'collected').length;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
                <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        {onBack && (
                            <button onClick={onBack} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                        )}
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow">
                            <Printer className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-sm sm:text-base font-black tracking-tight">
                                {studio ? studio.studioName : 'EduAI Print Studio (Photo Lab) Portal'}
                            </h1>
                            <p className="text-[11px] text-slate-500">
                                {studio ? `${studio.town}${studio.address ? ` · ${studio.address}` : ''} · Wholesale Print & Framing Lab` : 'Receive full-resolution print & frame jobs from event photographers'}
                            </p>
                        </div>
                    </div>
                    {studio && (
                        <div className="flex items-center gap-2">
                            <button onClick={() => { setWithdrawAmt(String(Math.floor(studio.availableBalance))); setShowWithdrawModal(true); }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5">
                                <Wallet className="w-4 h-4" /> Withdraw
                            </button>
                            <button onClick={loadAll} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200" title="Refresh queue">
                                <RefreshCw className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
                {notice && (
                    <div className={`p-3.5 rounded-2xl text-xs font-bold ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                        {notice.text}
                    </div>
                )}

                {/* Onboarding form if not registered yet */}
                {!studio ? (
                    <form onSubmit={handleSaveStudio} className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-sm">
                        <div className="space-y-1">
                            <h2 className="text-xl font-black">Register Your Print Studio / Photo Lab</h2>
                            <p className="text-xs text-slate-500">
                                Connect with event photographers in your town. Receive clean, uncompressed full-resolution photos for 4×6, 5×7, A4, Passports, Frames &amp; Wall Mounts — no more blurry WhatsApp transfers.
                            </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Print Studio / Lab Name *</span>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. Eldoret Digital Photo Lab" value={studioName} onChange={e => setStudioName(e.target.value)} />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Town / City *</span>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. Nairobi, Eldoret, Nakuru" value={town} onChange={e => setTown(e.target.value)} />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Phone / WhatsApp *</span>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">M-Pesa Payout Number</span>
                                <input className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX" value={mpesaPhoneNumber} onChange={e => setMpesaPhoneNumber(e.target.value)} />
                            </label>
                            <label className="block space-y-1 sm:col-span-2">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Building / Street Address</span>
                                <input className="form-input w-full rounded-xl text-sm" placeholder="e.g. Oginga Odinga St, Ground Floor Shop 12" value={address} onChange={e => setAddress(e.target.value)} />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Express Rush Fee (KES)</span>
                                <input type="number" min={0} className="form-input w-full rounded-xl text-sm" value={expressFee} onChange={e => setExpressFee(Number(e.target.value))} />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Rider Dispatch Fee (KES)</span>
                                <input type="number" min={0} className="form-input w-full rounded-xl text-sm" value={deliveryFee} onChange={e => setDeliveryFee(Number(e.target.value))} />
                            </label>
                        </div>
                        <button type="submit" disabled={savingProfile} className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-widest shadow">
                            {savingProfile ? 'Creating Print Studio...' : 'Activate Print Studio & Load Wholesale Rates'}
                        </button>
                    </form>
                ) : (
                    <>
                        {/* KPI Row */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Active Print Jobs</p>
                                <p className="text-2xl font-black text-amber-600 mt-1">{activeJobsCount}</p>
                            </div>
                            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Jobs Received</p>
                                <p className="text-2xl font-black mt-1">{jobs.length}</p>
                            </div>
                            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Available Earnings</p>
                                <p className="text-2xl font-black text-emerald-600 mt-1">{fmt(studio.availableBalance)}</p>
                            </div>
                            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Lab Revenue</p>
                                <p className="text-2xl font-black text-indigo-600 mt-1">{fmt(studio.totalEarned)}</p>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex flex-wrap gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <button onClick={() => setTab('jobs')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 ${tab === 'jobs' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                <Printer className="w-4 h-4" /> Production Queue ({activeJobsCount})
                            </button>
                            <button onClick={() => setTab('rates')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 ${tab === 'rates' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                <Frame className="w-4 h-4" /> Wholesale Rate Card ({rates.length})
                            </button>
                            <button onClick={() => setTab('payouts')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 ${tab === 'payouts' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                <Wallet className="w-4 h-4" /> Payouts ({withdrawals.length})
                            </button>
                            <button onClick={() => setTab('profile')} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 ${tab === 'profile' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                                <Settings className="w-4 h-4" /> Studio Profile
                            </button>
                        </div>

                        {/* TAB 1: PRODUCTION QUEUE */}
                        {tab === 'jobs' && (
                            <div className="space-y-4">
                                {jobs.length === 0 ? (
                                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center space-y-2">
                                        <Printer className="w-10 h-10 text-slate-300 mx-auto" />
                                        <p className="text-sm font-black">No incoming print jobs yet</p>
                                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                                            Your Print Studio is now live! Event photographers in <b>{studio.town}</b> can select your lab from their portal to submit uncompressed print &amp; framing batches.
                                        </p>
                                    </div>
                                ) : jobs.map(job => {
                                    // Size summary grouped count
                                    const sizeCounts: Record<string, number> = {};
                                    job.items.forEach(it => {
                                        const k = `${it.sizeLabel} ${it.finish}`;
                                        sizeCounts[k] = (sizeCounts[k] || 0) + it.quantity;
                                    });
                                    return (
                                        <div key={job.id} className={`bg-white dark:bg-slate-900 rounded-3xl border p-5 space-y-4 shadow-sm ${job.urgency === 'express' && job.status !== 'collected' ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-slate-200 dark:border-slate-800'}`}>
                                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-mono text-xs font-black text-indigo-600">{job.jobRef}</span>
                                                        {job.urgency === 'express' && (
                                                            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                                                <Zap className="w-3 h-3" /> Express Rush
                                                            </span>
                                                        )}
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${job.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                                                            {job.paymentStatus === 'paid' ? `PAID (${job.paymentMethod})` : 'Pay on Pickup'}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold uppercase">
                                                            {job.fulfillmentMethod === 'delivery' ? '🚚 Rider Dispatch' : '🏪 Lab Pickup'}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm font-black mt-1">
                                                        {job.photographerName || 'Photographer'} · <span className="font-mono text-xs text-slate-500">{job.photographerPhone}</span>
                                                    </p>
                                                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                                                        {Object.entries(sizeCounts).map(([label, qty]) => (
                                                            <span key={label} className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-black">
                                                                {qty}× {label}
                                                            </span>
                                                        ))}
                                                    </div>
                                                    {job.deliveryAddress && <p className="text-[11px] text-slate-500 mt-1"><MapPin className="w-3 h-3 inline mr-1" />{job.deliveryAddress}</p>}
                                                    {job.notes && <p className="text-[11px] text-amber-700 mt-1">Note: {job.notes}</p>}
                                                </div>
                                                <div className="text-right space-y-1">
                                                    <p className="text-lg font-black text-emerald-600">{fmt(job.grossAmount)}</p>
                                                    <p className="text-[11px] text-slate-500">Lab net: <b>{fmt(job.studioEarning)}</b></p>
                                                    {job.paymentStatus !== 'paid' && (
                                                        <button onClick={() => handleMarkPaid(job)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">
                                                            Mark Cash/M-Pesa Paid
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Print Items with 1-Click Print-Ready Download */}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                {job.items.map(it => (
                                                    <div key={it.id} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                                                        {it.thumbUrl ? (
                                                            <img src={it.thumbUrl} alt={it.fileName || 'Print'} className="w-14 h-14 rounded-xl object-cover border shrink-0" />
                                                        ) : (
                                                            <div className="w-14 h-14 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                                                                <ImageIcon className="w-5 h-5 text-slate-400" />
                                                            </div>
                                                        )}
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-xs font-black truncate">{it.quantity}× {it.productName}</p>
                                                            <p className="text-[11px] text-slate-500">
                                                                <b>{it.sizeLabel}</b> · {it.finish}{it.frameColor ? ` · Frame: ${it.frameColor}` : ''} · {fmt(it.lineTotal)}
                                                            </p>
                                                            <a
                                                                href={photoMarketplaceService.getLabJobItemDownloadUrl(it.id, studio.id)}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-black text-indigo-600 hover:underline"
                                                            >
                                                                <Download className="w-3.5 h-3.5" /> Download Print-Ready Original
                                                            </a>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Status Pipeline & Alerts */}
                                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {JOB_STATUS_FLOW.map(s => {
                                                        const active = job.status === s.key;
                                                        return (
                                                            <button
                                                                key={s.key}
                                                                type="button"
                                                                onClick={() => handleJobStatus(job, s.key)}
                                                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition ${
                                                                    active ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 hover:bg-indigo-50'
                                                                }`}
                                                            >
                                                                {active && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                                                                {s.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                <div className="flex gap-2">
                                                    <button onClick={() => handleWhatsApp(job)} className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1.5">
                                                        <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                                                    </button>
                                                    <button disabled={sendingSmsId === job.id} onClick={() => handleSms(job)} className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center gap-1.5 disabled:opacity-50">
                                                        <Send className="w-3.5 h-3.5" /> {sendingSmsId === job.id ? 'Sending...' : 'SMS Ready'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* TAB 2: WHOLESALE RATE CARD */}
                        {tab === 'rates' && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <p className="text-xs text-slate-500">Photographers see these wholesale lab prices when submitting print batches to your studio.</p>
                                    <button onClick={() => openRateEditor()} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase flex items-center gap-1.5">
                                        <Plus className="w-4 h-4" /> Add Wholesale Rate
                                    </button>
                                </div>

                                {showRateForm && (
                                    <form onSubmit={handleSaveRate} className="bg-indigo-50/70 dark:bg-indigo-950/30 rounded-3xl border border-indigo-200 dark:border-indigo-900 p-5 space-y-4">
                                        <h4 className="text-sm font-black">{editRateId ? 'Edit Wholesale Rate' : 'New Wholesale Rate'}</h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Name *</span>
                                                <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. 5×7 Matte Lab Print" value={rName} onChange={e => setRName(e.target.value)} />
                                            </label>
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Size Label *</span>
                                                <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. 5×7&quot;, A4 Frame" value={rSize} onChange={e => setRSize(e.target.value)} />
                                            </label>
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Wholesale Price (KES) *</span>
                                                <input required type="number" min={0} className="form-input w-full rounded-xl text-sm" value={rPrice} onChange={e => setRPrice(Number(e.target.value))} />
                                            </label>
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Category</span>
                                                <select className="form-select w-full rounded-xl text-sm" value={rCategory} onChange={e => setRCategory(e.target.value as PhotoPrintCategory)}>
                                                    {CATEGORY_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                                </select>
                                            </label>
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Finish</span>
                                                <select className="form-select w-full rounded-xl text-sm" value={rFinish} onChange={e => setRFinish(e.target.value)}>
                                                    {FINISH_OPTIONS.map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}
                                                </select>
                                            </label>
                                            <label className="block space-y-1">
                                                <span className="text-[10px] font-black uppercase text-slate-500">Turnaround (Hours)</span>
                                                <input type="number" min={1} className="form-input w-full rounded-xl text-sm" value={rHours} onChange={e => setRHours(Number(e.target.value))} />
                                            </label>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button type="button" onClick={() => setShowRateForm(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button>
                                            <button type="submit" disabled={savingRate} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                                {savingRate ? 'Saving...' : 'Save Rate'}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {rates.map(r => (
                                        <div key={r.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                                            <div className="flex justify-between items-start gap-2">
                                                <div>
                                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-black uppercase">{r.sizeLabel} · {r.finish}</span>
                                                    <h4 className="text-sm font-black mt-1">{r.name}</h4>
                                                </div>
                                                <span className="text-base font-black text-emerald-600">{fmt(r.wholesalePrice)}</span>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> ~{r.turnaroundHours}h turnaround</span>
                                                <div className="flex items-center gap-2">
                                                    <button onClick={() => openRateEditor(r)} className="text-indigo-600 font-bold hover:underline">Edit</button>
                                                    <button onClick={() => handleDeleteRate(r)} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* TAB 3: PAYOUTS */}
                        {tab === 'payouts' && (
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-black">M-Pesa Payouts (NCBA B2C)</h3>
                                        <p className="text-xs text-slate-500">Available balance: <b className="text-emerald-600">{fmt(studio.availableBalance)}</b> · Total withdrawn: <b>{fmt(studio.totalWithdrawn || 0)}</b></p>
                                    </div>
                                    <button onClick={() => { setWithdrawAmt(String(Math.floor(studio.availableBalance))); setShowWithdrawModal(true); }}
                                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase">
                                        Request M-Pesa Withdrawal
                                    </button>
                                </div>
                                {withdrawals.length === 0 ? (
                                    <p className="text-xs text-slate-400 py-6 text-center">No withdrawal requests yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {withdrawals.map(w => (
                                            <div key={w.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                <div>
                                                    <p className="font-black">Net {fmt(w.netAmount)} <span className="text-slate-400 font-normal">(Gross {fmt(w.grossAmount)} · Fee {fmt(w.transferFee)})</span></p>
                                                    <p className="text-[11px] text-slate-500">To {w.mpesaPhoneNumber}{w.providerReference ? ` · Ref: ${w.providerReference}` : ''}</p>
                                                </div>
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                                    w.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : w.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                                                }`}>{w.status}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* TAB 4: STUDIO PROFILE */}
                        {tab === 'profile' && (
                            <form onSubmit={handleSaveStudio} className="max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                                <h3 className="text-base font-black">Print Studio Details</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Studio Name *</span>
                                        <input required className="form-input w-full rounded-xl text-sm" value={studioName} onChange={e => setStudioName(e.target.value)} />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Town / City *</span>
                                        <input required className="form-input w-full rounded-xl text-sm" value={town} onChange={e => setTown(e.target.value)} />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Phone / WhatsApp *</span>
                                        <input required className="form-input w-full rounded-xl text-sm" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Working Hours</span>
                                        <input className="form-input w-full rounded-xl text-sm" value={workingHours} onChange={e => setWorkingHours(e.target.value)} />
                                    </label>
                                    <label className="block space-y-1 sm:col-span-2">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Building / Street Address</span>
                                        <input className="form-input w-full rounded-xl text-sm" value={address} onChange={e => setAddress(e.target.value)} />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Express Rush Fee (KES)</span>
                                        <input type="number" min={0} className="form-input w-full rounded-xl text-sm" value={expressFee} onChange={e => setExpressFee(Number(e.target.value))} />
                                    </label>
                                    <label className="block space-y-1">
                                        <span className="text-[10px] font-black uppercase text-slate-500">Rider Dispatch Fee (KES)</span>
                                        <input type="number" min={0} className="form-input w-full rounded-xl text-sm" value={deliveryFee} onChange={e => setDeliveryFee(Number(e.target.value))} />
                                    </label>
                                </div>
                                <button type="submit" disabled={savingProfile} className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider">
                                    {savingProfile ? 'Saving...' : 'Save Studio Profile'}
                                </button>
                            </form>
                        )}
                    </>
                )}
            </main>

            {/* WITHDRAW MODAL */}
            {showWithdrawModal && studio && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => !requestingWithdraw && setShowWithdrawModal(false)}>
                    <form onSubmit={handleRequestWithdraw} className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Withdraw Lab Earnings to M-Pesa</h3>
                            <button type="button" onClick={() => setShowWithdrawModal(false)}><X className="w-5 h-5" /></button>
                        </div>
                        <p className="text-xs text-slate-500">Available balance: <b className="text-emerald-600">{fmt(studio.availableBalance)}</b> · Payout M-Pesa: <b>{studio.mpesaPhoneNumber || studio.phoneNumber}</b></p>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-black uppercase text-slate-500">Amount to Withdraw (KES)</span>
                            <input required type="number" min={1} max={studio.availableBalance} className="form-input w-full rounded-xl text-sm font-black"
                                value={withdrawAmt} onChange={e => setWithdrawAmt(e.target.value)} />
                        </label>
                        {withdrawPreview && (
                            <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-900 text-xs space-y-1">
                                <div className="flex justify-between"><span>NCBA Transfer Fee</span><b>{fmt(withdrawPreview.transferFee)}</b></div>
                                <div className="flex justify-between text-sm font-black border-t border-emerald-200 pt-1"><span>You Receive via M-Pesa</span><span>{fmt(withdrawPreview.netAmount)}</span></div>
                            </div>
                        )}
                        <button type="submit" disabled={requestingWithdraw || Number(withdrawAmt) <= 0}
                            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                            {requestingWithdraw ? 'Submitting...' : 'Confirm Withdrawal Request'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default PrintStudioDashboard;
