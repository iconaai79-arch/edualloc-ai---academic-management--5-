import React, { useEffect, useState } from 'react';
import {
    Camera, MapPin, Phone, ShieldCheck, Calendar, ArrowLeft, X,
    CheckCircle2, AlertCircle, Loader2, ExternalLink
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import { PhotoApertureLoader } from '../photos/PhotoApertureLoader';
import type { CompanyDetails, Photographer, PhotoServicePackage } from '../../types';
import { DEMO_PACKAGES, DEMO_PHOTO_EVENTS, DEMO_STUDIO, DEMO_STUDIO_SLUG } from './demoPhotoGalleries';

interface Props {
    studioSlug: string;
    companyDetails?: CompanyDetails;
    onBackToMarketplace: () => void;
    onOpenEvent: (eventSlug: string) => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const PublicPhotographerStudioView: React.FC<Props> = ({
    studioSlug,
    companyDetails,
    onBackToMarketplace,
    onOpenEvent,
}) => {
    const [studio, setStudio] = useState<Photographer | null>(null);
    const [packages, setPackages] = useState<PhotoServicePackage[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    // Booking modal
    const [bookingPkg, setBookingPkg] = useState<PhotoServicePackage | null | 'custom'>(null);
    const [form, setForm] = useState({ clientName: '', clientPhone: '', eventTitle: '', eventDate: '', venue: '', notes: '', payDepositNow: true });
    const [bookState, setBookState] = useState<'idle' | 'submitting' | 'polling' | 'done' | 'error'>('idle');
    const [bookMsg, setBookMsg] = useState('');

    useEffect(() => {
        if (studioSlug === DEMO_STUDIO_SLUG || studioSlug === DEMO_STUDIO.id) {
            setStudio(DEMO_STUDIO);
            setPackages(DEMO_PACKAGES);
            setEvents(DEMO_PHOTO_EVENTS);
            setLoading(false);
            setError(null);
            return;
        }
        setLoading(true);
        setError(null);
        photoMarketplaceService.getPublicStudio(studioSlug)
            .then(data => {
                setStudio(data.studio);
                setPackages(data.packages);
                setEvents(data.events);
            })
            .catch((e: any) => setError(e?.message || 'Studio page not found.'))
            .finally(() => setLoading(false));
    }, [studioSlug]);

    const openBooking = (pkg: PhotoServicePackage | 'custom') => {
        setBookingPkg(pkg);
        setBookState('idle');
        setBookMsg('');
    };

    const handleBook = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!studio) return;
        setBookState('submitting');
        setBookMsg('Creating your booking...');
        if (studio.id === DEMO_STUDIO.id) {
            setTimeout(() => {
                setBookState('done');
                setBookMsg(`Demo Booking Confirmed! In live mode, ${studio.businessName} receives your booking, locks ${form.eventDate || 'your date'} via M-Pesa deposit, and sends a branded letterhead receipt.`);
            }, 900);
            return;
        }
        try {
            const pkg = bookingPkg && bookingPkg !== 'custom' ? bookingPkg : null;
            const created = await photoMarketplaceService.createBooking({
                photographerId: studio.id,
                packageId: pkg?.id || null,
                clientName: form.clientName,
                clientPhone: form.clientPhone,
                eventTitle: form.eventTitle,
                eventType: pkg?.category || 'wedding',
                eventDate: form.eventDate || undefined,
                venue: form.venue || undefined,
                totalAmount: pkg?.price || 0,
                depositRequired: pkg ? Math.round(pkg.price * (pkg.depositPct / 100)) : 0,
                status: 'inquiry',
                notes: form.notes || undefined,
            });

            if (form.payDepositNow && created.depositRequired > 0) {
                setBookMsg(`Sending M-Pesa prompt for ${fmt(created.depositRequired)} deposit...`);
                const init = await photoMarketplaceService.recordBookingPayment({
                    bookingId: created.id,
                    amount: created.depositRequired,
                    paymentType: 'deposit',
                    paymentMethod: 'mpesa',
                    manual: false,
                });
                const stk = await apiService.initiateMpesaStkPush({
                    phoneNumber: form.clientPhone,
                    amount: created.depositRequired,
                    accountReference: created.bookingRef,
                    transactionDesc: `Studio Booking Deposit ${created.bookingRef}`,
                    payerName: form.clientName,
                    config: companyDetails?.mpesaConfig,
                    metadata: { type: 'photo_booking_deposit', bookingId: created.id, paymentId: init.payment.id },
                });
                const reqId = stk?.CheckoutRequestID || stk?.checkoutRequestId || stk?.requestId || stk?.MerchantRequestID;
                if (!reqId) {
                    setBookState('done');
                    setBookMsg(`Booking ${created.bookingRef} saved! The studio will contact you to finalize your deposit.`);
                    return;
                }
                setBookState('polling');
                setBookMsg('Enter your M-Pesa PIN on your phone to confirm your booking...');
                const provider: 'kcb' | 'mpesa' = stk?.provider === 'mpesa' ? 'mpesa' : 'kcb';
                const started = Date.now();
                const timer = window.setInterval(async () => {
                    if (Date.now() - started > 90_000) {
                        window.clearInterval(timer);
                        setBookState('done');
                        setBookMsg(`Booking ${created.bookingRef} saved! If you completed M-Pesa, your date will lock shortly.`);
                        return;
                    }
                    try {
                        const st = await apiService.checkMpesaStkStatus(reqId, companyDetails?.mpesaConfig, undefined, provider);
                        const code = st?.ResultCode ?? st?.resultCode;
                        const s = String(st?.status || '').toLowerCase();
                        if (code === 0 || code === '0' || s === 'completed' || s === 'paid' || s === 'success') {
                            window.clearInterval(timer);
                            await photoMarketplaceService.confirmBookingPayment(init.payment.id, reqId, st?.mpesaReceiptNumber || st?.MpesaReceiptNumber || undefined);
                            setBookState('done');
                            setBookMsg(`Deposit confirmed! Booking ${created.bookingRef} is LOCKED for ${form.eventDate || 'your event'}.`);
                            const studioLabel = studio.businessName || studio.displayName;
                            apiService.sendSms(
                                form.clientPhone,
                                `Booking ${created.bookingRef} CONFIRMED! Deposit of KES ${created.depositRequired.toLocaleString()} received by ${studioLabel} for ${created.eventTitle} (${form.eventDate || 'TBD'}).`
                            ).catch(() => {});
                            if (studio.phoneNumber) {
                                apiService.sendSms(
                                    studio.phoneNumber,
                                    `New Confirmed Booking ${created.bookingRef}! ${form.clientName} (${form.clientPhone}) paid KES ${created.depositRequired.toLocaleString()} deposit for ${created.eventTitle} on ${form.eventDate || 'TBD'}.`
                                ).catch(() => {});
                            }
                        } else if (code != null && String(code) !== '' && String(code) !== '0' && s !== 'pending') {
                            window.clearInterval(timer);
                            setBookState('done');
                            setBookMsg(`Booking inquiry ${created.bookingRef} saved (deposit cancelled).`);
                        }
                    } catch { /* keep polling */ }
                }, 3500);
            } else {
                setBookState('done');
                setBookMsg(`Booking inquiry ${created.bookingRef} sent! ${studio.businessName || studio.displayName} will contact you shortly.`);
            }
        } catch (err: any) {
            setBookState('error');
            setBookMsg(err?.message || 'Booking failed.');
        }
    };

    if (loading) return <PhotoApertureLoader message="Opening Photographer Studio..." subtext="Loading portfolio, packages & event galleries" />;
    if (error || !studio) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
                <p className="text-sm font-bold text-rose-600">{error || 'Studio not found.'}</p>
                <button onClick={onBackToMarketplace} className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Back to Event Photos</button>
            </div>
        );
    }

    const brandName = studio.businessName || studio.displayName;
    const accent = studio.accentColor || '#4f46e5';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20">
            {/* Hero Cover */}
            <div className="relative h-64 sm:h-80 w-full overflow-hidden" style={{ background: `linear-gradient(135deg, ${accent}, #0f172a)` }}>
                {studio.coverUrl && <img src={studio.coverUrl} alt={brandName} className="w-full h-full object-cover opacity-70" />}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                <div className="absolute top-4 left-4">
                    <button onClick={onBackToMarketplace}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/40 backdrop-blur text-white text-xs font-bold hover:bg-black/60">
                        <ArrowLeft className="w-4 h-4" /> All Events
                    </button>
                </div>
            </div>

            {/* Studio Identity Card */}
            <div className="max-w-6xl mx-auto px-4 -mt-20 relative z-10 space-y-10">
                <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-lg shrink-0 flex items-center justify-center text-white"
                            style={{ backgroundColor: accent }}>
                            {studio.logoUrl ? (
                                <img src={studio.logoUrl} alt={brandName} className="w-full h-full object-cover" />
                            ) : (
                                <Camera className="w-10 h-10" />
                            )}
                        </div>
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{brandName}</h1>
                                {studio.verificationStatus === 'verified' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">
                                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Studio
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                {studio.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {studio.location}</span>}
                                <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {studio.phoneNumber}</span>
                                {studio.instagramUrl && (
                                    <a href={studio.instagramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo-600 font-bold">
                                        <ExternalLink className="w-3.5 h-3.5" /> Portfolio Link
                                    </a>
                                )}
                            </div>
                            {studio.bio && <p className="text-sm text-slate-600 dark:text-slate-300 pt-1 max-w-2xl">{studio.bio}</p>}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <a href={`https://wa.me/${studio.phoneNumber.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
                            className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase">
                            WhatsApp
                        </a>
                        <button onClick={() => openBooking(packages[0] || 'custom')}
                            style={{ backgroundColor: accent }}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white text-xs font-black uppercase shadow-lg">
                            <Calendar className="w-4 h-4" /> Book Now
                        </button>
                    </div>
                </div>

                {/* Portfolio Showcase */}
                {(studio.portfolioPhotos || []).length > 0 && (
                    <section className="space-y-4">
                        <h2 className="text-xl font-black">Featured Work</h2>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {(studio.portfolioPhotos || []).map((p, idx) => (
                                <button key={`${p.url}-${idx}`} onClick={() => setLightboxUrl(p.url)}
                                    className="aspect-[4/5] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 group relative">
                                    <img src={p.url} alt={p.caption || brandName} loading="lazy"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* Service Packages */}
                {packages.length > 0 && (
                    <section className="space-y-4">
                        <div>
                            <h2 className="text-xl font-black">Photography Packages &amp; Booking</h2>
                            <p className="text-xs text-slate-500">Pick a package and pay a deposit via M-Pesa to lock your event date.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {packages.map(pkg => {
                                const dep = Math.round(pkg.price * (pkg.depositPct / 100));
                                return (
                                    <div key={pkg.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between space-y-4 shadow-sm">
                                        <div className="space-y-2">
                                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase"
                                                style={{ backgroundColor: `${accent}18`, color: accent }}>
                                                {pkg.category}
                                            </span>
                                            <h3 className="text-lg font-black">{pkg.title}</h3>
                                            <p className="text-2xl font-black" style={{ color: accent }}>{fmt(pkg.price)}</p>
                                            <p className="text-xs text-slate-500">
                                                {pkg.depositPct}% deposit ({fmt(dep)}){pkg.durationHours ? ` · ${pkg.durationHours} hours` : ''}
                                            </p>
                                            {pkg.deliverables && <p className="text-xs text-slate-600 dark:text-slate-300 pt-2">{pkg.deliverables}</p>}
                                        </div>
                                        <button onClick={() => openBooking(pkg)}
                                            style={{ backgroundColor: accent }}
                                            className="w-full py-3 rounded-xl text-white text-xs font-black uppercase tracking-wider">
                                            Book &amp; Lock Date
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Live Event Galleries */}
                {events.length > 0 && (
                    <section className="space-y-4">
                        <div>
                            <h2 className="text-xl font-black">Live Event Galleries</h2>
                            <p className="text-xs text-slate-500">Attended one of these events? Open the gallery to download your clean HD photos.</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {events.map(ev => (
                                <button key={ev.id} onClick={() => onOpenEvent(ev.slug)}
                                    className="text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-lg transition-all">
                                    <div className="h-44 bg-slate-100 dark:bg-slate-800 relative">
                                        {ev.cover_photo_url ? (
                                            <img src={ev.cover_photo_url} alt={ev.title} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-slate-300"><Camera className="w-10 h-10" /></div>
                                        )}
                                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-black uppercase">{ev.event_type}</span>
                                    </div>
                                    <div className="p-4">
                                        <h3 className="font-black">{ev.title}</h3>
                                        <p className="text-xs text-slate-500">{ev.event_date || ''} {ev.venue ? `· ${ev.venue}` : ''}</p>
                                        <p className="text-xs font-black mt-1" style={{ color: accent }}>From {fmt(ev.price_per_photo)} / photo</p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* Lightbox */}
            {lightboxUrl && (
                <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4" onClick={() => setLightboxUrl(null)}>
                    <button onClick={() => setLightboxUrl(null)} className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"><X className="w-6 h-6" /></button>
                    <img src={lightboxUrl} alt="Portfolio" className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl" />
                </div>
            )}

            {/* Booking Modal */}
            {bookingPkg && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => bookState !== 'polling' && setBookingPkg(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black">Book {brandName}</h3>
                                <p className="text-xs text-slate-500">{bookingPkg !== 'custom' ? `${bookingPkg.title} (${fmt(bookingPkg.price)})` : 'Custom Event Quote'}</p>
                            </div>
                            {bookState !== 'polling' && <button onClick={() => setBookingPkg(null)}><X className="w-5 h-5" /></button>}
                        </div>
                        {bookState === 'done' ? (
                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-2">
                                    <CheckCircle2 className="w-5 h-5 shrink-0" /><span>{bookMsg}</span>
                                </div>
                                <button onClick={() => setBookingPkg(null)} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Done</button>
                            </div>
                        ) : (
                            <form onSubmit={handleBook} className="space-y-3">
                                <input required placeholder="Your Full Name *" className="form-input w-full rounded-xl text-sm" value={form.clientName}
                                    onChange={e => setForm({ ...form, clientName: e.target.value })} />
                                <input required placeholder="M-Pesa Phone Number (07XX...) *" className="form-input w-full rounded-xl text-sm" value={form.clientPhone}
                                    onChange={e => setForm({ ...form, clientPhone: e.target.value })} />
                                <input required placeholder="Event Title (e.g. Wedding / Graduation) *" className="form-input w-full rounded-xl text-sm" value={form.eventTitle}
                                    onChange={e => setForm({ ...form, eventTitle: e.target.value })} />
                                <div className="grid grid-cols-2 gap-3">
                                    <input type="date" className="form-input w-full rounded-xl text-sm" value={form.eventDate}
                                        onChange={e => setForm({ ...form, eventDate: e.target.value })} />
                                    <input placeholder="Venue" className="form-input w-full rounded-xl text-sm" value={form.venue}
                                        onChange={e => setForm({ ...form, venue: e.target.value })} />
                                </div>
                                {bookingPkg !== 'custom' && Math.round(bookingPkg.price * bookingPkg.depositPct / 100) > 0 && (
                                    <label className="flex items-center gap-2 text-xs font-bold p-3 rounded-xl bg-emerald-50 text-emerald-800">
                                        <input type="checkbox" checked={form.payDepositNow} onChange={e => setForm({ ...form, payDepositNow: e.target.checked })} />
                                        Pay {fmt(Math.round(bookingPkg.price * bookingPkg.depositPct / 100))} deposit now via M-Pesa to lock date
                                    </label>
                                )}
                                {bookMsg && (
                                    <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${bookState === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>
                                        {bookState === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                                        <span>{bookMsg}</span>
                                    </div>
                                )}
                                <button type="submit" disabled={bookState === 'submitting' || bookState === 'polling'}
                                    style={{ backgroundColor: accent }}
                                    className="w-full py-3 rounded-xl text-white text-xs font-black uppercase disabled:opacity-60">
                                    {bookState === 'polling' ? 'Waiting for M-Pesa PIN...' : 'Confirm Booking'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
