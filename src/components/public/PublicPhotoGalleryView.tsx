import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Camera, Check, Download, Flag, Lock, LogIn, Phone, Search, ShoppingBag,
    Sparkles, X, ArrowLeft, Loader2, CheckCircle2, AlertCircle, Calendar, ScanFace, Printer, Plus, Minus, Truck, Mail, MessageCircle
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { photoMarketplaceService, priceCart } from '../../services/photoMarketplaceService';
import { faceSearchService } from '../../services/faceSearchService';
import type { CompanyDetails, PhotoServicePackage, User } from '../../types';
import { PhotographerDashboard } from '../photos/PhotographerDashboard';
import { PhotoApertureLoader } from '../photos/PhotoApertureLoader';
import { PublicPhotographerStudioView } from './PublicPhotographerStudioView';
import { DEMO_PACKAGES, DEMO_PHOTO_EVENTS, findDemoEventBySlug } from './demoPhotoGalleries';

interface Props {
    initialSlug?: string | null;
    currentUser?: User | null;
    companyDetails?: CompanyDetails;
    onOpenLogin?: () => void;
    onOpenRegister?: () => void;
}

interface PublicEvent {
    id: string;
    photographer_id?: string;
    title: string;
    event_type: string;
    description?: string | null;
    event_date?: string | null;
    venue?: string | null;
    slug: string;
    visibility: 'public' | 'code' | 'private';
    price_per_photo: number;
    bundle_size?: number | null;
    bundle_price?: number | null;
    full_album_price?: number | null;
    cover_photo_url?: string | null;
    photo_photographers?: {
        display_name?: string;
        business_name?: string;
        location?: string;
        phone_number?: string;
        print_delivery_fee?: number;
        include_free_soft_copy_with_print?: boolean;
    } | Array<{
        display_name?: string;
        business_name?: string;
        location?: string;
        phone_number?: string;
        print_delivery_fee?: number;
        include_free_soft_copy_with_print?: boolean;
    }>;
}

interface PublicPrintProduct {
    id: string;
    name: string;
    category: string;
    size_label: string;
    price: number;
    description?: string | null;
}

const DEMO_PRINT_PRODUCTS: PublicPrintProduct[] = [
    { id: 'demo-4x6', name: '4×6" Glossy Print', category: 'print', size_label: '4×6"', price: 100, description: 'Classic glossy postcard lab print' },
    { id: 'demo-5x7', name: '5×7" Standard Event Print', category: 'print', size_label: '5×7"', price: 200, description: 'Most popular wedding & graduation portrait print' },
    { id: 'demo-passport', name: 'Passport Photos (Set of 4)', category: 'passport', size_label: '4 Passports', price: 200, description: 'Official cut set of 4 passport photos' },
    { id: 'demo-a4-frame', name: 'A4 Wooden/Glass Framed Print', category: 'frame', size_label: 'A4 Frame', price: 1200, description: 'Printed & mounted in ready-to-hang glass frame' },
    { id: 'demo-a3-mount', name: 'A3 Wall Mount Board', category: 'mount', size_label: 'A3 Mount', price: 2200, description: 'Laminated frameless wooden wall mount' },
];

interface PublicPhoto {
    id: string;
    event_id: string;
    album?: string | null;
    caption?: string | null;
    preview_url: string;
    thumb_url?: string | null;
    face_descriptors?: number[][] | null;
}

interface DownloadItem {
    photoId: string;
    token: string;
    url: string;
    expiresAt?: string | null;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const photographerLabel = (ev: PublicEvent) => {
    const p = Array.isArray(ev.photo_photographers) ? ev.photo_photographers[0] : ev.photo_photographers;
    return p?.business_name || p?.display_name || 'Event Photographer';
};

export const PublicPhotoGalleryView: React.FC<Props> = ({
    initialSlug,
    currentUser,
    companyDetails,
    onOpenLogin,
    onOpenRegister,
}) => {
    const [mode, setMode] = useState<'gallery' | 'studio'>(() => {
        const params = new URLSearchParams(window.location.search);
        return (params.get('studio') === '1' || params.get('lab') === '1' || Boolean(params.get('staff_invite'))) && currentUser ? 'studio' : 'gallery';
    });
    const [publicStudioSlug, setPublicStudioSlug] = useState<string | null>(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('slug')) return null;
        const s = params.get('studio');
        return s && s !== '1' ? s : null;
    });
    const [slug, setSlug] = useState<string | null>(initialSlug || null);
    const [directory, setDirectory] = useState<PublicEvent[]>([]);
    const [dirSearch, setDirSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Active event state
    const [event, setEvent] = useState<PublicEvent | null>(null);
    const [photos, setPhotos] = useState<PublicPhoto[]>([]);
    const [requiresCode, setRequiresCode] = useState(false);
    const [accessCode, setAccessCode] = useState('');
    const [invalidCode, setInvalidCode] = useState(false);
    const [selectedAlbum, setSelectedAlbum] = useState<string>('ALL');
    const [cartIds, setCartIds] = useState<string[]>([]);
    const [printProducts, setPrintProducts] = useState<PublicPrintProduct[]>([]);
    const [printCart, setPrintCart] = useState<Array<{ photoId: string; productId: string; quantity: number }>>([]);
    const [printPickerPhoto, setPrintPickerPhoto] = useState<PublicPhoto | null>(null);
    const [fulfillmentMethod, setFulfillmentMethod] = useState<'pickup' | 'delivery'>('pickup');
    const [deliveryAddress, setDeliveryAddress] = useState('');
    const [lightbox, setLightbox] = useState<PublicPhoto | null>(null);

    // Selfie Face Search state (100% local on user's device; selfie never leaves phone)
    const [showSelfieModal, setShowSelfieModal] = useState(false);

    // Ensure browser tab favicon & title always use the Photo Studio icon on any event photo URL
    useEffect(() => {
        document.title = event?.title ? `${event.title} | EduAI Photo Studio` : 'EduAI Event Photos | Photo Studio';
        const iconHref = '/photo_studio_icon_192.png';
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(el => {
            el.setAttribute('href', iconHref);
            if (el.getAttribute('rel')?.includes('icon')) el.setAttribute('type', 'image/png');
        });
    }, [event?.title]);

    // Capture ?ref=MC_CODE from Stage QR or MC share link (30-day last-click attribution)
    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const ref = String(new URLSearchParams(window.location.search).get('ref') || '').trim().toUpperCase();
            if (ref && /^[A-Z0-9_-]{3,32}$/.test(ref)) {
                localStorage.setItem('eduai_photo_ref', JSON.stringify({ code: ref, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }));
            }
        } catch {}
    }, []);
    const [selfieStatus, setSelfieStatus] = useState<string | null>(null);
    const [selfieError, setSelfieError] = useState<string | null>(null);
    const [selfieMatches, setSelfieMatches] = useState<Record<string, number> | null>(null);

    const handleSelfieFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setSelfieError(null);
        setSelfieStatus('Loading face recognition (runs privately on your device)...');
        try {
            const selfieDesc = await faceSearchService.extractSelfieDescriptor(file);
            // If photos haven't been pre-indexed yet, scan visible previews on the fly
            const enriched: PublicPhoto[] = [];
            for (let i = 0; i < photos.length; i++) {
                const ph = photos[i];
                if (Array.isArray(ph.face_descriptors) && ph.face_descriptors.length > 0) {
                    enriched.push(ph);
                } else {
                    setSelfieStatus(`Scanning event photos ${i + 1} of ${photos.length}...`);
                    const descs = await faceSearchService.extractFaceDescriptors(ph.preview_url).catch(() => []);
                    enriched.push({ ...ph, face_descriptors: descs });
                }
            }
            const found = faceSearchService.matchPhotos(selfieDesc, enriched);
            const map: Record<string, number> = {};
            found.forEach(m => { map[m.photo.id] = m.confidencePct; });
            setSelfieMatches(map);
            setShowSelfieModal(false);
            if (found.length === 0) {
                setSelfieError('No matching photos found in this gallery. Try a clearer front-facing selfie.');
                setSelfieMatches(null);
            }
        } catch (err: any) {
            setSelfieError(err?.message || 'Could not scan selfie.');
        } finally {
            setSelfieStatus(null);
        }
    };

    // Checkout state
    const [showCheckout, setShowCheckout] = useState(false);
    const [buyerPhone, setBuyerPhone] = useState('');
    const [buyerName, setBuyerName] = useState('');
    const [payState, setPayState] = useState<'idle' | 'creating' | 'stk_sent' | 'polling' | 'paid' | 'failed'>('idle');
    const [payMessage, setPayMessage] = useState('');
    const [orderId, setOrderId] = useState<string | null>(null);
    const [orderRef, setOrderRef] = useState<string | null>(null);
    const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
    const [activePayProvider, setActivePayProvider] = useState<'mpesa' | 'ncba'>('mpesa');
    const [activePayConfig, setActivePayConfig] = useState<any>(undefined);
    const [downloads, setDownloads] = useState<DownloadItem[]>([]);

    // Recover downloads modal
    const [showRecover, setShowRecover] = useState(false);
    const [recoverPhone, setRecoverPhone] = useState('');
    const [recovering, setRecovering] = useState(false);
    const [recoveredOrders, setRecoveredOrders] = useState<any[] | null>(null);
    const [downloadingToken, setDownloadingToken] = useState<string | null>(null);
    const [downloadProgress, setDownloadProgress] = useState<number>(0);
    const [downloadedTokens, setDownloadedTokens] = useState<Record<string, boolean>>({});
    const [downloadToast, setDownloadToast] = useState<string | null>(null);
    const [pvBusy, setPvBusy] = useState(false);
    const [pvSavedUrl, setPvSavedUrl] = useState<string | null>(null);
    const [pvError, setPvError] = useState<string | null>(null);

    const handleQuickPersonalVault = async () => {
        const phone = buyerPhone.trim() || window.prompt('Enter your M-Pesa phone number to activate your 40 GB Personal Memory Vault (KES 150/mo):', '') || '';
        if (!phone.trim()) return;
        setPvBusy(true);
        setPvError(null);
        try {
            const { payWithMpesaStk, photoVaultService } = await import('../../services/photoVaultService');
            const receipt = await payWithMpesaStk({
                phoneNumber: phone.trim(),
                amount: 150,
                reference: 'PV40GB',
                description: 'EduAI 40 GB Personal Memory Vault (Monthly)',
                payerName: buyerName.trim() || undefined,
            });
            const res = await photoVaultService.activatePersonalVault({
                clientPhone: phone.trim(),
                clientName: buyerName.trim() || undefined,
                billingCycle: 'monthly',
                planCode: 'personal_40gb',
                paymentRef: receipt,
                orderRef: orderRef || undefined,
                originUrl: window.location.origin,
            });
            setPvSavedUrl(res.personalUrl);
        } catch (err: any) {
            setPvError(err?.message || 'Could not activate Personal Vault.');
        } finally {
            setPvBusy(false);
        }
    };

    const handleDownloadPaidPhoto = async (url: string, fallbackName: string, tokenKey: string) => {
        if (!url || downloadingToken) return;
        setDownloadingToken(tokenKey);
        setDownloadProgress(15);
        setDownloadToast(null);

        const markSavedAndMaybeClose = () => {
            setDownloadProgress(100);
            const nextSaved = { ...downloadedTokens, [tokenKey]: true };
            setDownloadedTokens(nextSaved);
            const allCheckoutSaved = showCheckout && downloads.length > 0 && downloads.every(d => nextSaved[d.token]);
            setDownloadToast(allCheckoutSaved ? 'Saved to Downloads ✓ Closing...' : 'Saved to Downloads ✓');
            if (allCheckoutSaved) {
                setTimeout(() => {
                    setShowCheckout(false);
                    setDownloadToast(null);
                    setDownloadedTokens({});
                }, 1200);
            } else {
                setTimeout(() => setDownloadToast(null), 3500);
            }
        };

        try {
            let resolvedUrl = url;
            const demoMatch = String(url).match(/\/showcase\/photos\/([^/?#]+)$/i);
            if (demoMatch?.[1]) {
                resolvedUrl = `/api/photo-marketplace?action=demo_download&file=${encodeURIComponent(decodeURIComponent(demoMatch[1]))}`;
            }
            const absUrl = resolvedUrl.startsWith('http')
                ? resolvedUrl
                : `${window.location.origin}${resolvedUrl.startsWith('/') ? '' : '/'}${resolvedUrl}`;
            const isNative = Boolean((window as any).Capacitor?.isNativePlatform?.()) || /\bwv\b/i.test(navigator.userAgent || '');
            const isMobile = isNative || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

            // On Capacitor Android WebView: use a hidden iframe so DownloadListener triggers DownloadManager
            // without ever navigating the main WebView to an enlarged image, and show real visual progress
            if (isNative) {
                const iframe = document.createElement('iframe');
                iframe.style.display = 'none';
                iframe.src = absUrl;
                document.body.appendChild(iframe);
                setTimeout(() => { try { iframe.remove(); } catch (_) {} }, 15_000);

                await new Promise(r => setTimeout(r, 350));
                setDownloadProgress(55);
                await new Promise(r => setTimeout(r, 450));
                setDownloadProgress(90);
                await new Promise(r => setTimeout(r, 400));
                markSavedAndMaybeClose();
                return;
            }

            setDownloadProgress(35);
            const resp = await fetch(absUrl, { credentials: 'include' });
            if (!resp.ok) {
                window.open(absUrl, '_blank', 'noopener,noreferrer');
                return;
            }
            setDownloadProgress(70);
            const blob = await resp.blob();
            setDownloadProgress(90);
            const disp = resp.headers.get('content-disposition') || '';
            const matchName = disp.match(/filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i)?.[1];
            const cleanName = decodeURIComponent(matchName || fallbackName || 'eduai-photo.jpg').replace(/[\\/]/g, '_');

            // On mobile browsers (Chrome/Safari), try native Share / Save to Photos sheet first
            if (isMobile && typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function') {
                try {
                    const file = new File([blob], cleanName, { type: 'image/jpeg' });
                    if (!(navigator as any).canShare || (navigator as any).canShare({ files: [file] })) {
                        await (navigator as any).share({ files: [file], title: cleanName });
                        markSavedAndMaybeClose();
                        return;
                    }
                } catch (shareErr: any) {
                    if (shareErr?.name === 'AbortError') return;
                }
            }

            // Desktop & standard mobile browsers: force file download via Blob URL
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objUrl;
            a.download = cleanName;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
            markSavedAndMaybeClose();
        } catch {
            const absUrl = url.startsWith('http') ? url : `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
            window.open(absUrl, '_system');
        } finally {
            setDownloadingToken(null);
            setDownloadProgress(0);
        }
    };

    // Book This Photographer modal
    const [showBookModal, setShowBookModal] = useState(false);
    const [studioPackages, setStudioPackages] = useState<PhotoServicePackage[]>([]);
    const [bookForm, setBookForm] = useState({
        packageId: '', clientName: '', clientPhone: '', eventTitle: '', eventType: 'wedding', eventDate: '', venue: '', notes: '', payDepositNow: true
    });
    const [bookState, setBookState] = useState<'idle' | 'submitting' | 'polling' | 'done' | 'error'>('idle');
    const [bookMsg, setBookMsg] = useState('');

    const openBookModal = async () => {
        if (!event?.photographer_id) return;
        setBookState('idle');
        setBookMsg('');
        setShowBookModal(true);
        if ((event as any).isDemo) {
            setStudioPackages(DEMO_PACKAGES);
            setBookForm(f => ({ ...f, packageId: DEMO_PACKAGES[0].id, eventType: DEMO_PACKAGES[0].category }));
            return;
        }
        const pkgs = await photoMarketplaceService.listPackages(event.photographer_id, true).catch(() => []);
        setStudioPackages(pkgs);
        if (pkgs.length > 0) {
            setBookForm(f => ({ ...f, packageId: pkgs[0].id, eventType: pkgs[0].category || 'wedding' }));
        }
    };

    const handleBookSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!event?.photographer_id) return;
        setBookState('submitting');
        setBookMsg('Creating your booking...');
        if ((event as any).isDemo) {
            setTimeout(() => {
                setBookState('done');
                setBookMsg(`Demo Booking Confirmed! In live mode, an M-Pesa deposit prompt locks ${bookForm.eventDate || 'your date'} and issues a branded letterhead receipt.`);
            }, 900);
            return;
        }
        try {
            const pkg = studioPackages.find(p => p.id === bookForm.packageId);
            const created = await photoMarketplaceService.createBooking({
                photographerId: event.photographer_id,
                packageId: pkg?.id || null,
                clientName: bookForm.clientName,
                clientPhone: bookForm.clientPhone,
                eventTitle: bookForm.eventTitle || `${bookForm.clientName} ${bookForm.eventType}`,
                eventType: pkg?.category || bookForm.eventType,
                eventDate: bookForm.eventDate || undefined,
                venue: bookForm.venue || undefined,
                totalAmount: pkg?.price || 0,
                depositRequired: pkg ? Math.round(pkg.price * (pkg.depositPct / 100)) : 0,
                status: 'inquiry',
                notes: bookForm.notes || undefined,
            });

            if (bookForm.payDepositNow && created.depositRequired > 0) {
                setBookMsg(`Sending M-Pesa deposit prompt (${fmt(created.depositRequired)}) to ${bookForm.clientPhone}...`);
                const init = await photoMarketplaceService.recordBookingPayment({
                    bookingId: created.id,
                    amount: created.depositRequired,
                    paymentType: 'deposit',
                    paymentMethod: 'mpesa',
                    manual: false,
                });
                const stk = await apiService.initiateMpesaStkPush({
                    phoneNumber: bookForm.clientPhone,
                    amount: created.depositRequired,
                    accountReference: created.bookingRef,
                    transactionDesc: `Photo Booking Deposit ${created.bookingRef}`,
                    payerName: bookForm.clientName,
                    config: companyDetails?.mpesaConfig,
                    metadata: { type: 'photo_booking_deposit', bookingId: created.id, paymentId: init.payment.id },
                });
                const reqId = stk?.CheckoutRequestID || stk?.checkoutRequestId || stk?.requestId || stk?.MerchantRequestID;
                if (!reqId) {
                    setBookState('done');
                    setBookMsg(`Booking ${created.bookingRef} saved! M-Pesa prompt could not be triggered right now — the photographer will follow up with you.`);
                    return;
                }
                setBookState('polling');
                setBookMsg('Enter your M-Pesa PIN on your phone to confirm your booking deposit...');
                const rawProvider = String(stk?.provider || 'mpesa').toLowerCase();
                const provider: 'kcb' | 'mpesa' | 'ncba' =
                    rawProvider === 'ncba' ? 'ncba' : rawProvider === 'kcb' ? 'kcb' : 'mpesa';
                const started = Date.now();
                const timer = window.setInterval(async () => {
                    if (Date.now() - started > 90_000) {
                        window.clearInterval(timer);
                        setBookState('done');
                        setBookMsg(`Booking ${created.bookingRef} saved! If you completed M-Pesa, your date will be confirmed shortly.`);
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
                            setBookMsg(`Deposit confirmed! Booking ${created.bookingRef} is now LOCKED for ${bookForm.eventDate || 'your event'}.`);
                            apiService.sendSms(
                                bookForm.clientPhone,
                                `Booking ${created.bookingRef} CONFIRMED! Deposit of KES ${created.depositRequired.toLocaleString()} received by ${photographerLabel(event)} for ${created.eventTitle} (${bookForm.eventDate || 'TBD'}).`
                            ).catch(() => {});
                        } else if (code != null && String(code) !== '' && String(code) !== '0' && s !== 'pending') {
                            window.clearInterval(timer);
                            setBookState('done');
                            setBookMsg(`Booking inquiry ${created.bookingRef} saved (deposit cancelled). The photographer can follow up with you.`);
                        }
                    } catch { /* keep polling */ }
                }, 3500);
            } else {
                setBookState('done');
                setBookMsg(`Booking request ${created.bookingRef} sent to ${photographerLabel(event)}! They will contact you shortly.`);
            }
        } catch (err: any) {
            setBookState('error');
            setBookMsg(err?.message || 'Could not submit booking.');
        }
    };

    const loadDirectory = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const resp = await fetch('/api/photo-marketplace?action=events');
            const data = await resp.json().catch(() => ({}));
            const liveEvents: PublicEvent[] = resp.ok ? (data.events || []) : [];
            setDirectory([...liveEvents, ...(DEMO_PHOTO_EVENTS as any[])]);
        } catch {
            setDirectory(DEMO_PHOTO_EVENTS as any[]);
        } finally {
            setLoading(false);
        }
    }, []);

    const loadEvent = useCallback(async (targetSlug: string, code?: string) => {
        const demoEv = findDemoEventBySlug(targetSlug);
        if (demoEv) {
            setEvent(demoEv as any);
            setRequiresCode(false);
            setInvalidCode(false);
            setPhotos(demoEv.photos);
            setPrintProducts(DEMO_PRINT_PRODUCTS);
            setPrintCart([]);
            setSelectedAlbum('ALL');
            setLoading(false);
            setError(null);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const url = `/api/photo-marketplace?action=event&slug=${encodeURIComponent(targetSlug)}${code ? `&code=${encodeURIComponent(code)}` : ''}`;
            const resp = await fetch(url);
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Event not found.');
            setEvent(data.event);
            setRequiresCode(Boolean(data.requiresCode));
            setInvalidCode(Boolean(data.invalidCode));
            setPhotos(data.photos || []);
            setPrintProducts(data.printProducts || []);
            setPrintCart([]);
        } catch (e: any) {
            setError(e?.message || 'Could not load event.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (mode === 'studio') return;
        if (slug) {
            loadEvent(slug);
        } else {
            setEvent(null);
            setPhotos([]);
            setCartIds([]);
            setPrintCart([]);
            setPrintProducts([]);
            loadDirectory();
        }
    }, [slug, mode, loadDirectory, loadEvent]);

    const openEvent = (targetSlug: string) => {
        setPublicStudioSlug(null);
        setSlug(targetSlug);
        const url = new URL(window.location.href);
        url.searchParams.set('view', 'photos');
        url.searchParams.set('slug', targetSlug);
        url.searchParams.delete('studio');
        window.history.replaceState({}, '', url.toString());
    };

    const backToDirectory = () => {
        setSlug(null);
        const url = new URL(window.location.href);
        url.searchParams.set('view', 'photos');
        url.searchParams.delete('slug');
        window.history.replaceState({}, '', url.toString());
    };

    const albums = useMemo(() => {
        const set = new Set<string>();
        photos.forEach(p => { if (p.album) set.add(p.album); });
        return Array.from(set);
    }, [photos]);

    const visiblePhotos = useMemo(() => {
        let list = selectedAlbum === 'ALL' ? photos : photos.filter(p => p.album === selectedAlbum);
        if (selfieMatches) {
            list = list
                .filter(p => selfieMatches[p.id] != null)
                .sort((a, b) => (selfieMatches[b.id] || 0) - (selfieMatches[a.id] || 0));
        }
        return list;
    }, [photos, selectedAlbum, selfieMatches]);

    const studioMeta = useMemo(() => {
        if (!event) return { location: '', deliveryFee: 250, includeFreeSoftCopy: true };
        const p = Array.isArray(event.photo_photographers) ? event.photo_photographers[0] : event.photo_photographers;
        return {
            location: p?.location || '',
            deliveryFee: Number(p?.print_delivery_fee ?? 250),
            includeFreeSoftCopy: p?.include_free_soft_copy_with_print !== false,
        };
    }, [event]);

    const printQtyForPhoto = (photoId: string) =>
        printCart.filter(i => i.photoId === photoId).reduce((s, i) => s + i.quantity, 0);

    const getPrintItemQty = (photoId: string, productId: string) =>
        printCart.find(i => i.photoId === photoId && i.productId === productId)?.quantity || 0;

    const adjustPrintItem = (photoId: string, productId: string, delta: number) => {
        setPrintCart(prev => {
            const existing = prev.find(i => i.photoId === photoId && i.productId === productId);
            if (!existing) {
                if (delta <= 0) return prev;
                return [...prev, { photoId, productId, quantity: delta }];
            }
            const nextQty = existing.quantity + delta;
            if (nextQty <= 0) return prev.filter(i => !(i.photoId === photoId && i.productId === productId));
            return prev.map(i => (i.photoId === photoId && i.productId === productId) ? { ...i, quantity: nextQty } : i);
        });
    };

    const cartPricing = useMemo(() => {
        if (!event) return { amount: 0, softAmount: 0, printAmount: 0, deliveryFee: 0, printCount: 0, mode: 'per_photo' as const };
        const printedPhotoIds = new Set(printCart.map(i => i.photoId));
        const chargeableSoftIds = studioMeta.includeFreeSoftCopy
            ? cartIds.filter(id => !printedPhotoIds.has(id))
            : cartIds;
        const softRes = chargeableSoftIds.length > 0
            ? priceCart(
                {
                    pricePerPhoto: Number(event.price_per_photo || 0),
                    bundleSize: event.bundle_size,
                    bundlePrice: event.bundle_price,
                    fullAlbumPrice: event.full_album_price,
                },
                chargeableSoftIds.length,
                photos.length
            )
            : { amount: 0, mode: 'per_photo' as const };

        const prodMap = new Map(printProducts.map(p => [p.id, p]));
        let printAmount = 0;
        let printCount = 0;
        for (const item of printCart) {
            const prod = prodMap.get(item.productId);
            if (prod) {
                printAmount += Number(prod.price || 0) * item.quantity;
                printCount += item.quantity;
            }
        }
        const deliveryFee = printCount > 0 && fulfillmentMethod === 'delivery' ? studioMeta.deliveryFee : 0;
        return {
            amount: Math.round((softRes.amount + printAmount + deliveryFee) * 100) / 100,
            softAmount: softRes.amount,
            printAmount,
            deliveryFee,
            printCount,
            mode: softRes.mode,
        };
    }, [event, cartIds, printCart, printProducts, photos.length, fulfillmentMethod, studioMeta]);

    const toggleCart = (photoId: string) => {
        setCartIds(prev => (prev.includes(photoId) ? prev.filter(id => id !== photoId) : [...prev, photoId]));
    };

    const confirmPaidOrder = useCallback(async (ordId: string, reqId?: string | null, receipt?: string | null) => {
        const resp = await fetch('/api/photo-marketplace?action=confirm_payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: ordId, checkoutRequestId: reqId, mpesaReceipt: receipt }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Could not unlock downloads.');
        setDownloads(data.downloads || []);
        setPayState('paid');
        setPayMessage(printCart.length > 0
            ? 'Payment confirmed! Your print order has been sent to the studio & any clean digital downloads are ready below.'
            : 'Payment confirmed! Your clean, unwatermarked photos are ready below (also sent by SMS).');
        setCartIds([]);
        setPrintCart([]);
        if (buyerPhone) {
            const dlLink = `${window.location.origin}/?view=photos`;
            const smsMsg = `Thank you! Your Event Photos order ${data.orderRef || orderRef || ''} is confirmed. Download your clean HD photos anytime under "My Downloads" at ${dlLink}`;
            apiService.sendSms(buyerPhone, smsMsg).catch(() => {});
        }
    }, [buyerPhone, orderRef]);

    // Poll payment status using the exact same checkPaymentStatus engine as BuySMSModal (supports M-Pesa Daraja & NCBA)
    useEffect(() => {
        if (payState !== 'polling' || !checkoutRequestId || !orderId) return;
        let stopped = false;
        const startedAt = Date.now();
        const interval = window.setInterval(async () => {
            if (stopped) return;
            if (Date.now() - startedAt > 120_000) {
                window.clearInterval(interval);
                setPayState('failed');
                setPayMessage('Payment confirmation timed out. If you completed M-Pesa, use "My Downloads" with your phone number.');
                return;
            }
            try {
                const statusRes: any = await apiService.checkPaymentStatus(activePayProvider, checkoutRequestId, activePayConfig);
                const status = String(statusRes?.status || '').toLowerCase();
                const code = statusRes?.ResultCode ?? statusRes?.resultCode;
                if (code === 0 || code === '0' || status === 'completed' || status === 'paid' || status === 'success' || status === 'successful') {
                    window.clearInterval(interval);
                    await confirmPaidOrder(orderId, checkoutRequestId, statusRes?.mpesaReceiptNumber || statusRes?.MpesaReceiptNumber || statusRes?.transactionId || null);
                } else if (status === 'failed' || status === 'error' || status === 'rejected' || (code != null && String(code) !== '' && String(code) !== '0' && status !== 'pending')) {
                    window.clearInterval(interval);
                    setPayState('failed');
                    setPayMessage(statusRes?.ResultDesc || statusRes?.message || 'Payment was cancelled or failed.');
                }
            } catch {
                // keep polling until timeout
            }
        }, 3000);
        return () => { stopped = true; window.clearInterval(interval); };
    }, [payState, checkoutRequestId, orderId, activePayProvider, activePayConfig, confirmPaidOrder]);

    const resolvePlatformPayGateway = async (): Promise<{ provider: 'ncba'; config: any }> => {
        const { data: sData } = await apiService.getSystemSettings().catch(() => ({ data: null as any }));
        let cachedCfg: any = null;
        try {
            const raw = localStorage.getItem('eduai_ncba_config_cache');
            if (raw) cachedCfg = JSON.parse(raw);
        } catch { /* ignore */ }
        const sysNcba = companyDetails?.ncbaConfig || sData?.ncbaConfig || (sData as any)?.ncba_config || {};
        const merged = { ...(cachedCfg || {}), ...(sysNcba || {}) };
        return {
            provider: 'ncba',
            config: {
                ...merged,
                paybill: merged.paybill || merged.paybillNumber || '880100',
                accountNumber: merged.accountNumber || merged.account_number || '272487',
            },
        };
    };

    const normalizeKenyanPhone = (raw: string): string => {
        const d = String(raw || '').replace(/\D/g, '');
        if (d.startsWith('254') && d.length === 12) return d;
        if (d.startsWith('0') && d.length === 10) return `254${d.slice(1)}`;
        if ((d.startsWith('7') || d.startsWith('1')) && d.length === 9) return `254${d}`;
        return d;
    };

    const handleStartCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!event || (cartIds.length === 0 && printCart.length === 0)) return;
        if (printCart.length > 0 && fulfillmentMethod === 'delivery' && !deliveryAddress.trim()) {
            setPayState('failed');
            setPayMessage('Please enter your delivery town / estate / landmark for print delivery.');
            return;
        }
        if ((event as any).isDemo) {
            setPayState('stk_sent');
            setPayMessage('Demo Mode: Simulating M-Pesa STK confirmation (no real charge)...');
            setTimeout(() => {
                const allIds = Array.from(new Set([...cartIds, ...printCart.map(i => i.photoId)]));
                const picked = photos.filter(p => allIds.includes(p.id));
                setOrderRef(printCart.length > 0 ? 'PRT-DEMO92' : 'DEMO-QKL92X');
                setDownloads(picked.map(p => ({ photoId: p.id, token: p.id, url: p.preview_url })));
                setPayState('paid');
                setPayMessage(printCart.length > 0
                    ? 'Demo M-Pesa confirmed! Your print/frame order is queued at the studio and your clean HD bonus downloads are unlocked below.'
                    : 'Demo M-Pesa confirmed! Watermark removed — download your clean sample photos below.');
                setCartIds([]);
                setPrintCart([]);
            }, 1200);
            return;
        }
        setPayState('creating');
        setPayMessage('Creating your photo order...');
        try {
            const formattedPhone = normalizeKenyanPhone(buyerPhone);
            let storedRefCode: string | undefined;
            try {
                const rawRef = localStorage.getItem('eduai_photo_ref');
                if (rawRef) {
                    const parsed = JSON.parse(rawRef);
                    if (parsed?.code && parsed?.expiresAt > Date.now()) storedRefCode = String(parsed.code);
                }
            } catch {}
            const resp = await fetch('/api/photo-marketplace?action=checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    eventId: event.id,
                    photoIds: cartIds,
                    printItems: printCart,
                    fulfillmentMethod: printCart.length > 0 ? fulfillmentMethod : 'digital',
                    deliveryAddress: printCart.length > 0 && fulfillmentMethod === 'delivery' ? deliveryAddress.trim() : undefined,
                    buyerPhone: formattedPhone,
                    buyerName,
                    accessCode: accessCode || undefined,
                    referralCode: storedRefCode,
                }),
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Checkout failed.');

            setOrderId(data.orderId);
            setOrderRef(data.orderRef);

            if (data.status === 'paid' || Number(data.grossAmount) === 0) {
                setDownloads(data.downloads || []);
                setPayState('paid');
                setPayMessage('Your photos are ready to download.');
                setCartIds([]);
                return;
            }

            setPayState('stk_sent');
            setPayMessage(`Sending M-Pesa prompt for ${fmt(data.grossAmount)} to ${buyerPhone}...`);

            // Use the exact same platform gateway resolution & initiatePayment flow as BuySMSModal
            const { provider, config } = await resolvePlatformPayGateway();
            setActivePayProvider(provider);
            setActivePayConfig(config);

            const metadata = {
                type: 'photo_marketplace',
                orderId: data.orderId,
                orderRef: data.orderRef,
                accountReference: data.orderRef,
                accountNumber: data.orderRef,
                description: `Event Photos ${data.orderRef}`,
                payerName: buyerName || 'Photo Buyer',
                payerPhoneNumber: formattedPhone,
                institutionId: 'SYSTEM',
                institution_id: 'SYSTEM',
                provider,
            };

            const stk: any = await apiService.initiatePayment(provider, Number(data.grossAmount), formattedPhone, metadata, config);
            const reqId = stk?.data?.CheckoutRequestID || stk?.CheckoutRequestID || stk?.checkoutRequestId || stk?.transactionId || stk?.requestId || stk?.MerchantRequestID;
            if (!stk?.success && !reqId) throw new Error(stk?.message || stk?.errorMessage || 'Could not send M-Pesa STK prompt.');
            if (!reqId) throw new Error(stk?.message || 'Payment prompt did not return a request ID.');
            setCheckoutRequestId(reqId);
            setPayState('polling');
            setPayMessage('Enter your M-Pesa PIN on your phone. Waiting for confirmation...');
        } catch (err: any) {
            setPayState('failed');
            setPayMessage(err?.message || 'Payment could not be started.');
        }
    };

    const handleRecover = async (e: React.FormEvent) => {
        e.preventDefault();
        setRecovering(true);
        try {
            const resp = await fetch('/api/photo-marketplace?action=recover_links', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ buyerPhone: recoverPhone }),
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || 'Lookup failed.');
            setRecoveredOrders(data.orders || []);
        } catch (err: any) {
            alert(err?.message || 'Lookup failed.');
        } finally {
            setRecovering(false);
        }
    };

    const handleReportPhoto = async (photo: PublicPhoto) => {
        const reason = window.prompt('Why are you reporting this photo? (e.g. privacy / minor / wrong person)');
        if (!reason) return;
        await fetch('/api/photo-marketplace?action=report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventId: photo.event_id, photoId: photo.id, reason: 'privacy', details: reason }),
        });
        alert('Thank you. Your takedown request has been sent to our team.');
    };

    if (mode === 'studio' && currentUser) {
        return <PhotographerDashboard currentUser={currentUser} onBack={() => setMode('gallery')} />;
    }

    if (publicStudioSlug) {
        return (
            <PublicPhotographerStudioView
                studioSlug={publicStudioSlug}
                companyDetails={companyDetails}
                onBackToMarketplace={() => {
                    setPublicStudioSlug(null);
                    const url = new URL(window.location.href);
                    url.searchParams.delete('studio');
                    window.history.replaceState({}, '', url.toString());
                }}
                onOpenEvent={(evSlug) => {
                    setPublicStudioSlug(null);
                    openEvent(evSlug);
                }}
            />
        );
    }

    const isInstalledMobileApp = typeof window !== 'undefined' && (
        Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true ||
        /\bwv\b/i.test(navigator.userAgent || '') ||
        document.referrer.startsWith('android-app://')
    );

    const fmtEventDate = (raw?: string | null) => {
        if (!raw) return '';
        const d = new Date(raw);
        if (isNaN(d.getTime())) return String(raw).slice(0, 10);
        return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    };

    return (
        <div
            className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            style={{
                paddingBottom: isInstalledMobileApp ? 'max(env(safe-area-inset-bottom, 0px), 32px)' : 'env(safe-area-inset-bottom, 0px)',
            }}
        >
            {/* Top Bar */}
            <header
                className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800"
                style={{
                    paddingTop: isInstalledMobileApp ? 'max(env(safe-area-inset-top, 0px), 28px)' : 'env(safe-area-inset-top, 0px)',
                }}
            >
                <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <img
                            src="/photo_studio_icon_192.png"
                            alt="EduAI Photo Studio"
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl shadow object-cover shrink-0"
                        />
                        <div className="min-w-0">
                            <h1 className="text-sm sm:text-base font-black tracking-tight truncate">EduAI Event Photos</h1>
                            <p className="text-[11px] text-slate-500 hidden sm:block">Find &amp; download your clean event photos via M-Pesa</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {!isInstalledMobileApp && (
                            <a
                                href="/downloads/EduAI-Photo-Studio.apk"
                                download="EduAI-Photo-Studio.apk"
                                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-sm"
                                title="Download EduAI Photo Studio Android App (.APK)"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Android App</span>
                                <span className="sm:hidden">APK</span>
                            </a>
                        )}
                        <button onClick={() => setShowRecover(true)}
                            className="px-2.5 sm:px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] sm:text-xs font-bold hover:bg-slate-200 whitespace-nowrap">
                            <span className="hidden sm:inline">My Downloads</span>
                            <span className="sm:hidden">Downloads</span>
                        </button>
                        {currentUser ? (
                            <button onClick={() => setMode('studio')}
                                className="px-3 sm:px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider whitespace-nowrap">
                                <span className="hidden sm:inline">Photographer Studio</span>
                                <span className="sm:hidden">My Studio</span>
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={() => onOpenLogin ? onOpenLogin() : (window.location.href = `${window.location.origin}/?view=photo-login`)}
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider"
                                >
                                    <LogIn className="w-3.5 h-3.5" />
                                    Login
                                </button>
                                <button
                                    onClick={() => onOpenRegister ? onOpenRegister() : (window.location.href = `${window.location.origin}/?view=photo-login&mode=register`)}
                                    className="hidden sm:inline-flex px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider"
                                >
                                    Register Studio
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="max-w-6xl mx-auto px-4 py-6 pb-28">
                {loading && (
                    <div className="rounded-3xl overflow-hidden shadow-lg">
                        <PhotoApertureLoader fullScreen={false} message="Focusing Event Gallery..." subtext="Loading crisp previews & print options" />
                    </div>
                )}

                {!loading && error && (
                    <div className="p-6 rounded-2xl bg-rose-50 text-rose-700 text-sm font-bold text-center">{error}</div>
                )}

                {/* PUBLIC EVENT DIRECTORY */}
                {!loading && !error && !slug && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-black">Live Event Galleries</h2>
                                <p className="text-xs text-slate-500">Select an event to preview watermarked photos and buy clean copies.</p>
                            </div>
                            <div className="relative w-full sm:w-72">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input className="form-input w-full pl-9 rounded-xl text-sm" placeholder="Search events or venue..."
                                    value={dirSearch} onChange={e => setDirSearch(e.target.value)} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {directory
                                .filter(e => !dirSearch.trim() || `${e.title} ${e.venue || ''} ${e.event_type}`.toLowerCase().includes(dirSearch.toLowerCase()))
                                .map(ev => (
                                    <button key={ev.id} onClick={() => openEvent(ev.slug)}
                                        className="text-left bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-lg transition-all group">
                                        <div className="h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                                            {ev.cover_photo_url ? (
                                                <img src={ev.cover_photo_url} alt={ev.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-300"><Camera className="w-10 h-10" /></div>
                                            )}
                                            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-black uppercase">{ev.event_type}</span>
                                            {(ev as any).isDemo && (
                                                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase shadow">Sample Gallery</span>
                                            )}
                                        </div>
                                        <div className="p-4 space-y-1">
                                            <h3 className="font-black text-slate-900 dark:text-white">{ev.title}</h3>
                                            <p className="text-xs text-slate-500">{photographerLabel(ev)}{ev.event_date ? ` · ${fmtEventDate(ev.event_date)}` : ''}</p>
                                            <p className="text-xs font-black text-indigo-600 pt-1">
                                                From {fmt(ev.price_per_photo)} / photo
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            {directory.length === 0 && (
                                <div className="col-span-full p-14 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                                    <Camera className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                                    <p className="text-sm font-bold text-slate-500">No public event galleries yet.</p>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ACCESS CODE GATE */}
                {!loading && !error && event && requiresCode && (
                    <div className="max-w-md mx-auto mt-10 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4 shadow-lg">
                        <Lock className="w-10 h-10 text-indigo-600 mx-auto" />
                        <h2 className="text-xl font-black">{event.title}</h2>
                        <p className="text-xs text-slate-500">This event gallery is protected. Enter the event code shared by the organizer.</p>
                        {invalidCode && <p className="text-xs font-bold text-rose-600">That code did not match. Please check and try again.</p>}
                        <form onSubmit={e => { e.preventDefault(); loadEvent(event.slug, accessCode); }} className="space-y-3">
                            <input required className="form-input w-full rounded-xl text-center font-mono text-base tracking-widest uppercase"
                                placeholder="ENTER CODE" value={accessCode} onChange={e => setAccessCode(e.target.value.toUpperCase())} />
                            <button type="submit" className="w-full py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-widest">
                                Unlock Gallery
                            </button>
                        </form>
                    </div>
                )}

                {/* EVENT GALLERY */}
                {!loading && !error && event && !requiresCode && (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <button onClick={backToDirectory} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <ArrowLeft className="w-4 h-4" />
                                </button>
                                <div>
                                    <h2 className="text-xl font-black">{event.title}</h2>
                                    <p className="text-xs text-slate-500">
                                        By{' '}
                                        {event.photographer_id ? (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const p = Array.isArray(event.photo_photographers) ? event.photo_photographers[0] : event.photo_photographers;
                                                    const target = (p as any)?.studio_slug || event.photographer_id!;
                                                    setPublicStudioSlug(target);
                                                    const url = new URL(window.location.href);
                                                    url.searchParams.set('view', 'photos');
                                                    url.searchParams.set('studio', target);
                                                    url.searchParams.delete('slug');
                                                    window.history.replaceState({}, '', url.toString());
                                                }}
                                                className="font-bold text-indigo-600 hover:underline"
                                            >
                                                {photographerLabel(event)}
                                            </button>
                                        ) : photographerLabel(event)}{' '}
                                        {event.venue ? `· ${event.venue}` : ''} · {fmt(event.price_per_photo)} / photo
                                        {event.bundle_size && event.bundle_price != null ? ` · ${event.bundle_size} for ${fmt(event.bundle_price)}` : ''}
                                        {event.full_album_price != null ? ` · Full album ${fmt(event.full_album_price)}` : ''}
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {photos.length > 0 && (
                                    <button
                                        onClick={() => { setSelfieError(null); setShowSelfieModal(true); }}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-black uppercase shadow-sm">
                                        <ScanFace className="w-4 h-4" /> Find My Photos (Selfie)
                                    </button>
                                )}
                                {event.photographer_id && (
                                    <button
                                        onClick={openBookModal}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase shadow-sm">
                                        <Calendar className="w-3.5 h-3.5" /> Book Photographer
                                    </button>
                                )}
                                {photos.length > 0 && (
                                    <button
                                        onClick={() => setCartIds(cartIds.length === photos.length ? [] : photos.map(p => p.id))}
                                        className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-black uppercase">
                                        {cartIds.length === photos.length ? 'Clear Selection' : `Select All (${photos.length})`}
                                    </button>
                                )}
                            </div>
                        </div>

                        {selfieMatches && (
                            <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 text-violet-900 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                                <span className="inline-flex items-center gap-2">
                                    <ScanFace className="w-4 h-4 text-violet-600" />
                                    Found {Object.keys(selfieMatches).length} photo{Object.keys(selfieMatches).length === 1 ? '' : 's'} matching your selfie!
                                </span>
                                <button onClick={() => setSelfieMatches(null)} className="px-3 py-1 rounded-lg bg-white border border-violet-200 text-violet-700 text-[11px] font-black uppercase">
                                    Show All Photos
                                </button>
                            </div>
                        )}
                        {selfieError && !showSelfieModal && (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center justify-between">
                                <span>{selfieError}</span>
                                <button onClick={() => setSelfieError(null)}><X className="w-4 h-4" /></button>
                            </div>
                        )}

                        {albums.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                <button onClick={() => setSelectedAlbum('ALL')}
                                    className={`px-3 py-1.5 rounded-full text-xs font-bold ${selectedAlbum === 'ALL' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>
                                    All ({photos.length})
                                </button>
                                {albums.map(alb => (
                                    <button key={alb} onClick={() => setSelectedAlbum(alb)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold ${selectedAlbum === alb ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>
                                        {alb}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 select-none" onContextMenu={e => e.preventDefault()}>
                            {visiblePhotos.map(ph => {
                                const selected = cartIds.includes(ph.id);
                                return (
                                    <div key={ph.id}
                                        className={`rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border-2 transition-all ${
                                            selected ? 'border-indigo-600 shadow-lg shadow-indigo-500/20' : 'border-transparent shadow-sm'
                                        }`}>
                                        <div className="aspect-square bg-slate-100 relative cursor-pointer overflow-hidden" onClick={() => setLightbox(ph)}>
                                            <img src={ph.preview_url} alt={ph.caption || 'Event photo'} draggable={false}
                                                className="w-full h-full object-cover" />
                                            {(event as any).isDemo && (
                                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 -rotate-24 pointer-events-none select-none">
                                                    <span className="text-xs font-black tracking-[0.22em] uppercase text-white/65 drop-shadow">EDUAI PHOTOS</span>
                                                    <span className="text-xs font-black tracking-[0.22em] uppercase text-white/65 drop-shadow">EDUAI PHOTOS</span>
                                                </div>
                                            )}
                                            {ph.album && (
                                                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-bold">{ph.album}</span>
                                            )}
                                            {selfieMatches && selfieMatches[ph.id] != null && (
                                                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-black shadow">
                                                    {selfieMatches[ph.id]}% Match
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={e => { e.stopPropagation(); toggleCart(ph.id); }}
                                                className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow ${
                                                    selected ? 'bg-indigo-600 text-white' : 'bg-white/90 text-slate-700'
                                                }`}>
                                                {selected ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        <div className="p-2.5 space-y-1.5">
                                            <div className="flex items-center justify-between gap-1.5">
                                                <button onClick={() => toggleCart(ph.id)}
                                                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-black uppercase ${
                                                        selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                                    }`}>
                                                    {selected ? 'Soft Copy ✓' : `Soft · ${fmt(event.price_per_photo)}`}
                                                </button>
                                                <button onClick={() => handleReportPhoto(ph)} title="Report / request takedown"
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600">
                                                    <Flag className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            {printProducts.length > 0 && (() => {
                                                const pQty = printQtyForPhoto(ph.id);
                                                return (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPrintPickerPhoto(ph)}
                                                        className={`w-full py-1.5 rounded-lg text-[11px] font-black uppercase flex items-center justify-center gap-1.5 transition ${
                                                            pQty > 0
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                                        }`}
                                                    >
                                                        <Printer className="w-3.5 h-3.5" />
                                                        {pQty > 0 ? `${pQty} Print${pQty > 1 ? 's' : ''} / Frame ✓` : 'Order Print / Frame'}
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </main>

            {/* STICKY CART BAR */}
            {event && (cartIds.length > 0 || printCart.length > 0) && (
                <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-xl bg-slate-900 text-white rounded-2xl px-5 py-3.5 shadow-2xl flex items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-black">
                            {[
                                cartIds.length > 0 ? `${cartIds.length} soft cop${cartIds.length > 1 ? 'ies' : 'y'}` : '',
                                cartPricing.printCount > 0 ? `${cartPricing.printCount} print${cartPricing.printCount > 1 ? 's' : ''}/frame` : '',
                            ].filter(Boolean).join(' + ')}
                        </p>
                        <p className="text-sm font-black text-emerald-400">
                            {fmt(cartPricing.amount)}
                            {cartPricing.mode !== 'per_photo' && <span className="ml-2 text-[10px] uppercase bg-emerald-500/20 px-2 py-0.5 rounded-full">{cartPricing.mode.replace('_', ' ')} discount</span>}
                        </p>
                    </div>
                    <button onClick={() => { setPayState('idle'); setPayMessage(''); setDownloads([]); setShowCheckout(true); }}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black uppercase tracking-wider">
                        Checkout · M-Pesa
                    </button>
                </div>
            )}

            {/* PRINT / PASSPORT / FRAME PICKER MODAL */}
            {printPickerPhoto && event && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setPrintPickerPhoto(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Printer className="w-5 h-5 text-indigo-600" />
                                <h3 className="text-base font-black">Order Prints, Passports &amp; Frames</h3>
                            </div>
                            <button onClick={() => setPrintPickerPhoto(null)}><X className="w-5 h-5" /></button>
                        </div>
                        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800">
                            <img src={printPickerPhoto.preview_url} alt="Selected" className="w-16 h-16 rounded-xl object-cover shrink-0" />
                            <div className="text-xs">
                                <p className="font-black text-slate-900 dark:text-white">{event.title}</p>
                                <p className="text-slate-500">Pick one or more print sizes or frames for this photo.</p>
                                {studioMeta.includeFreeSoftCopy && (
                                    <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                        ✨ Includes FREE Clean HD Soft Copy!
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            {printProducts.map(prod => {
                                const qty = getPrintItemQty(printPickerPhoto.id, prod.id);
                                return (
                                    <div key={prod.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${qty > 0 ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-800'}`}>
                                        <div className="min-w-0">
                                            <p className="text-xs font-black text-slate-900 dark:text-white">{prod.name}</p>
                                            <p className="text-[11px] text-slate-500">{prod.size_label}{prod.description ? ` · ${prod.description}` : ''}</p>
                                            <p className="text-xs font-black text-indigo-600 mt-0.5">{fmt(prod.price)}</p>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => adjustPrintItem(printPickerPhoto.id, prod.id, -1)}
                                                disabled={qty === 0}
                                                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center disabled:opacity-30"
                                            >
                                                <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <span className="w-6 text-center text-xs font-black">{qty}</span>
                                            <button
                                                type="button"
                                                onClick={() => adjustPrintItem(printPickerPhoto.id, prod.id, 1)}
                                                className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            onClick={() => setPrintPickerPhoto(null)}
                            className="w-full py-3 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider"
                        >
                            Done ({printQtyForPhoto(printPickerPhoto.id)} selected for this photo)
                        </button>
                    </div>
                </div>
            )}

            {/* LIGHTBOX */}
            {lightbox && (
                <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
                    <div className="max-w-3xl w-full space-y-3" onClick={e => e.stopPropagation()} onContextMenu={e => e.preventDefault()}>
                        <div className="flex justify-end">
                            <button onClick={() => setLightbox(null)} className="p-2 rounded-full bg-white/10 text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <img src={lightbox.preview_url} alt="Preview" draggable={false} className="max-h-[75vh] mx-auto rounded-2xl shadow-2xl" />
                        <div className="flex justify-center">
                            <button onClick={() => toggleCart(lightbox.id)}
                                className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                {cartIds.includes(lightbox.id) ? 'Remove from Cart' : 'Select for Download'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* CHECKOUT MODAL */}
            {showCheckout && event && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => payState !== 'polling' && setShowCheckout(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-black">M-Pesa Checkout</h3>
                            {payState !== 'polling' && <button onClick={() => setShowCheckout(false)}><X className="w-5 h-5" /></button>}
                        </div>

                        {payState === 'paid' ? (
                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-2">
                                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                                    <span>{payMessage} {orderRef ? `(${orderRef})` : ''}</span>
                                </div>
                                <div className="space-y-2">
                                    {downloads.map((d, idx) => {
                                        const isSaving = downloadingToken === d.token;
                                        const isSaved = Boolean(downloadedTokens[d.token]);
                                        return (
                                            <div key={d.token} className="space-y-1">
                                                <button
                                                    type="button"
                                                    disabled={Boolean(downloadingToken)}
                                                    onClick={() => handleDownloadPaidPhoto(d.url, `event-photo-${idx + 1}.jpg`, d.token)}
                                                    className={`w-full flex items-center justify-between p-3 rounded-xl text-xs font-black disabled:opacity-60 transition ${
                                                        isSaved
                                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800'
                                                    }`}
                                                >
                                                    <span>Clean Original Photo #{idx + 1}</span>
                                                    <span className="inline-flex items-center gap-1">
                                                        {isSaved ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Download className="w-4 h-4" />}
                                                        {isSaving ? `Saving... ${downloadProgress}%` : isSaved ? 'Saved ✓' : 'Save / Download'}
                                                    </span>
                                                </button>
                                                {isSaving && (
                                                    <div className="w-full h-1.5 rounded-full bg-indigo-100 overflow-hidden">
                                                        <div
                                                            className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                                                            style={{ width: `${downloadProgress}%` }}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                                {downloadToast && (
                                    <div className="p-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black text-center flex items-center justify-center gap-1.5">
                                        <CheckCircle2 className="w-4 h-4" /> {downloadToast}
                                    </div>
                                )}
                                <p className="text-[11px] text-slate-500">Lost your links later? Tap "My Downloads" and enter your M-Pesa phone number.</p>

                                {/* 40 GB Personal Memory Vault Upsell (KES 150/mo) */}
                                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2.5 border border-indigo-500/30">
                                    {pvSavedUrl ? (
                                        <div className="space-y-2">
                                            <p className="text-xs font-black text-emerald-400">Your 40 GB Personal Memory Vault is Active!</p>
                                            <a
                                                href={pvSavedUrl}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-[11px] font-black uppercase"
                                            >
                                                Open My 40 GB Vault →
                                            </a>
                                        </div>
                                    ) : (
                                        <>
                                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Keep Your Photos Safe Forever</p>
                                            <p className="text-xs font-bold">Need cloud space for your event &amp; family photos? Get a <b>40 GB Personal Cloud Vault</b> for just <b>KES 150/mo</b> via M-Pesa.</p>
                                            {pvError && <p className="text-[11px] text-rose-300 font-bold">{pvError}</p>}
                                            <button
                                                type="button"
                                                disabled={pvBusy}
                                                onClick={handleQuickPersonalVault}
                                                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black uppercase tracking-wider disabled:opacity-50"
                                            >
                                                {pvBusy ? 'Confirming M-Pesa...' : 'Activate 40 GB Personal Vault · KES 150/mo'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleStartCheckout} className="space-y-4">
                                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-xs font-black">
                                                {[
                                                    cartIds.length > 0 ? `${cartIds.length} Soft Cop${cartIds.length > 1 ? 'ies' : 'y'}` : '',
                                                    cartPricing.printCount > 0 ? `${cartPricing.printCount} Print${cartPricing.printCount > 1 ? 's' : ''}/Frame` : '',
                                                ].filter(Boolean).join(' + ')}
                                            </p>
                                            <p className="text-[11px] text-slate-500">{event.title}</p>
                                        </div>
                                        <p className="text-lg font-black text-indigo-600">{fmt(cartPricing.amount)}</p>
                                    </div>
                                    {cartPricing.printCount > 0 && (
                                        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                                            {cartPricing.softAmount > 0 && <div className="flex justify-between"><span>Soft Copies</span><b>{fmt(cartPricing.softAmount)}</b></div>}
                                            <div className="flex justify-between"><span>Prints &amp; Frames</span><b>{fmt(cartPricing.printAmount)}</b></div>
                                            {cartPricing.deliveryFee > 0 && <div className="flex justify-between"><span>Delivery Fee</span><b>{fmt(cartPricing.deliveryFee)}</b></div>}
                                        </div>
                                    )}
                                </div>

                                {cartPricing.printCount > 0 && (
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500">How should we deliver your prints?</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setFulfillmentMethod('pickup')}
                                                className={`p-2.5 rounded-xl border text-left text-xs font-bold transition ${
                                                    fulfillmentMethod === 'pickup' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700' : 'border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                <span className="block font-black">🏪 Studio Pickup</span>
                                                <span className="text-[10px] text-slate-500">KES 0 {studioMeta.location ? `· ${studioMeta.location}` : ''}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setFulfillmentMethod('delivery')}
                                                className={`p-2.5 rounded-xl border text-left text-xs font-bold transition ${
                                                    fulfillmentMethod === 'delivery' ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700' : 'border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                <span className="block font-black flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> Delivery</span>
                                                <span className="text-[10px] text-slate-500">+ {fmt(studioMeta.deliveryFee)}</span>
                                            </button>
                                        </div>
                                        {fulfillmentMethod === 'delivery' && (
                                            <input
                                                required
                                                className="form-input w-full rounded-xl text-sm"
                                                placeholder="Enter Town, Estate & Building/Landmark *"
                                                value={deliveryAddress}
                                                onChange={e => setDeliveryAddress(e.target.value)}
                                                disabled={payState === 'creating' || payState === 'stk_sent' || payState === 'polling'}
                                            />
                                        )}
                                    </div>
                                )}
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">M-Pesa Phone Number *</label>
                                    <input required className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX"
                                        value={buyerPhone} onChange={e => setBuyerPhone(e.target.value)}
                                        disabled={payState === 'creating' || payState === 'stk_sent' || payState === 'polling'} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Your Name (optional)</label>
                                    <input className="form-input w-full rounded-xl text-sm" placeholder="e.g. Jane Wanjiku"
                                        value={buyerName} onChange={e => setBuyerName(e.target.value)}
                                        disabled={payState === 'creating' || payState === 'stk_sent' || payState === 'polling'} />
                                </div>

                                {payMessage && (
                                    <div className={`p-3 rounded-xl text-xs font-bold flex items-start gap-2 break-all overflow-hidden ${
                                        payState === 'failed' ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'
                                    }`}>
                                        {payState === 'failed' ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />}
                                        <span className="min-w-0 break-words">{payMessage}</span>
                                    </div>
                                )}

                                <button type="submit" disabled={payState === 'creating' || payState === 'stk_sent' || payState === 'polling'}
                                    className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-widest disabled:opacity-60">
                                    {payState === 'polling' ? 'Waiting for M-Pesa PIN...' : `Pay ${fmt(cartPricing.amount)} via M-Pesa`}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* SELFIE FACE SEARCH MODAL */}
            {showSelfieModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => !selfieStatus && setShowSelfieModal(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 text-center" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ScanFace className="w-5 h-5 text-violet-600" />
                                <h3 className="text-lg font-black">Find My Photos by Selfie</h3>
                            </div>
                            {!selfieStatus && <button onClick={() => setShowSelfieModal(false)}><X className="w-5 h-5" /></button>}
                        </div>
                        <p className="text-xs text-slate-500">
                            Take a quick selfie or pick a photo of yourself. Face matching runs <b>100% privately on your device</b> — your selfie is never uploaded or saved.
                        </p>
                        {selfieStatus ? (
                            <div className="p-4 rounded-2xl bg-violet-50 text-violet-800 text-xs font-bold flex items-center justify-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{selfieStatus}</span>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <label className="py-3.5 px-4 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg flex items-center justify-center gap-2">
                                    <Camera className="w-4 h-4" /> Take Selfie
                                    <input type="file" accept="image/*" capture="user" className="hidden" onChange={handleSelfieFile} />
                                </label>
                                <label className="py-3.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-white text-xs font-black uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2">
                                    <Search className="w-4 h-4" /> Upload Photo
                                    <input type="file" accept="image/*" className="hidden" onChange={handleSelfieFile} />
                                </label>
                            </div>
                        )}
                        {selfieError && (
                            <p className="text-xs font-bold text-rose-600 bg-rose-50 p-3 rounded-xl">{selfieError}</p>
                        )}
                    </div>
                </div>
            )}

            {/* BOOK THIS PHOTOGRAPHER MODAL */}
            {showBookModal && event && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => bookState !== 'polling' && setShowBookModal(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black">Book {photographerLabel(event)}</h3>
                                <p className="text-xs text-slate-500">Reserve your event date &amp; pay deposit via M-Pesa.</p>
                            </div>
                            {bookState !== 'polling' && <button onClick={() => setShowBookModal(false)}><X className="w-5 h-5" /></button>}
                        </div>

                        {bookState === 'done' ? (
                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-2">
                                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                                    <span>{bookMsg}</span>
                                </div>
                                <button onClick={() => setShowBookModal(false)} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Done</button>
                            </div>
                        ) : (
                            <form onSubmit={handleBookSubmit} className="space-y-3">
                                {studioPackages.length > 0 && (
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Select Package</label>
                                        <select className="form-select w-full rounded-xl text-sm" value={bookForm.packageId}
                                            onChange={e => setBookForm({ ...bookForm, packageId: e.target.value })}>
                                            {studioPackages.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.title} — {fmt(p.price)} (Dep {p.depositPct}%: {fmt(Math.round(p.price * p.depositPct / 100))})
                                                </option>
                                            ))}
                                            <option value="">Custom Quote / Inquiry Only</option>
                                        </select>
                                    </div>
                                )}
                                <input required placeholder="Your Full Name *" className="form-input w-full rounded-xl text-sm" value={bookForm.clientName}
                                    onChange={e => setBookForm({ ...bookForm, clientName: e.target.value })} />
                                <input required placeholder="M-Pesa Phone Number (07XX...) *" className="form-input w-full rounded-xl text-sm" value={bookForm.clientPhone}
                                    onChange={e => setBookForm({ ...bookForm, clientPhone: e.target.value })} />
                                <input required placeholder="Event Title (e.g. Sarah's Graduation / Wedding) *" className="form-input w-full rounded-xl text-sm" value={bookForm.eventTitle}
                                    onChange={e => setBookForm({ ...bookForm, eventTitle: e.target.value })} />
                                <div className="grid grid-cols-2 gap-3">
                                    <input type="date" className="form-input w-full rounded-xl text-sm" value={bookForm.eventDate}
                                        onChange={e => setBookForm({ ...bookForm, eventDate: e.target.value })} />
                                    <input placeholder="Venue / Location" className="form-input w-full rounded-xl text-sm" value={bookForm.venue}
                                        onChange={e => setBookForm({ ...bookForm, venue: e.target.value })} />
                                </div>
                                {(() => {
                                    const selPkg = studioPackages.find(p => p.id === bookForm.packageId);
                                    const dep = selPkg ? Math.round(selPkg.price * (selPkg.depositPct / 100)) : 0;
                                    return dep > 0 ? (
                                        <label className="flex items-center gap-2 text-xs font-bold p-3 rounded-xl bg-emerald-50 text-emerald-800">
                                            <input type="checkbox" checked={bookForm.payDepositNow} onChange={e => setBookForm({ ...bookForm, payDepositNow: e.target.checked })} />
                                            Lock my date now by paying {fmt(dep)} deposit via M-Pesa
                                        </label>
                                    ) : null;
                                })()}
                                {bookMsg && (
                                    <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${bookState === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>
                                        {bookState === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                                        <span>{bookMsg}</span>
                                    </div>
                                )}
                                <button type="submit" disabled={bookState === 'submitting' || bookState === 'polling'}
                                    className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60">
                                    {bookState === 'polling' ? 'Waiting for M-Pesa PIN...' : 'Confirm Booking'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}

            {/* RECOVER DOWNLOADS MODAL */}
            {showRecover && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowRecover(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-black">My Paid Downloads</h3>
                            <button onClick={() => setShowRecover(false)}><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleRecover} className="flex gap-2">
                            <input required className="form-input flex-1 rounded-xl text-sm" placeholder="M-Pesa phone (07XX...)"
                                value={recoverPhone} onChange={e => setRecoverPhone(e.target.value)} />
                            <button type="submit" disabled={recovering} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                {recovering ? '...' : 'Find'}
                            </button>
                        </form>
                        {recoveredOrders && (
                            recoveredOrders.length === 0 ? (
                                <p className="text-xs text-slate-400">No paid photo orders found for that phone number.</p>
                            ) : (
                                <div className="space-y-3">
                                    {recoveredOrders.map((o: any) => (
                                        <div key={o.orderRef} className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                                            <p className="text-xs font-black">{o.eventTitle} <span className="font-mono text-slate-400">({o.orderRef})</span></p>
                                            {(o.downloads || []).map((d: any, idx: number) => {
                                                const isSaving = downloadingToken === d.token;
                                                const isSaved = Boolean(downloadedTokens[d.token]);
                                                return (
                                                    <div key={d.token} className="space-y-1">
                                                        <button
                                                            type="button"
                                                            disabled={Boolean(downloadingToken)}
                                                            onClick={() => handleDownloadPaidPhoto(d.url, `${(o.eventTitle || 'event').replace(/[^a-z0-9_-]+/gi, '_')}_${idx + 1}.jpg`, d.token)}
                                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold disabled:opacity-60 ${
                                                                isSaved
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-slate-50 dark:bg-slate-800 text-indigo-600'
                                                            }`}
                                                        >
                                                            <span>{isSaving ? `Saving Photo #${idx + 1}... ${downloadProgress}%` : isSaved ? `Photo #${idx + 1} Saved ✓` : `Photo #${idx + 1}`}</span>
                                                            {isSaved ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Download className="w-3.5 h-3.5" />}
                                                        </button>
                                                        {isSaving && (
                                                            <div className="w-full h-1.5 rounded-full bg-indigo-100 overflow-hidden">
                                                                <div className="h-full bg-indigo-600 rounded-full transition-all duration-300" style={{ width: `${downloadProgress}%` }} />
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            )
                        )}
                    </div>
                </div>
            )}

            {/* Support Contact Footer Strip */}
            <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 py-5 px-4 mt-8">
                <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold">Need help with photo downloads, M-Pesa, or Studio registration?</span>
                    <div className="flex flex-wrap items-center justify-center gap-4 font-bold">
                        <a href="tel:+254723348912" className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-indigo-600">
                            <Phone className="w-3.5 h-3.5 text-indigo-600" />
                            <span>0723 348 912</span>
                        </a>
                        <a
                            href="https://wa.me/254723348912?text=Hello%20EduAI%20Support%2C%20I%20need%20help%20with%20Event%20Photo%20Marketplace."
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800"
                        >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp Support</span>
                        </a>
                        <a href={`mailto:${companyDetails?.email || 'support@eduai.co.ke'}`} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:text-indigo-600">
                            <Mail className="w-3.5 h-3.5 text-indigo-600" />
                            <span>{companyDetails?.email || 'support@eduai.co.ke'}</span>
                        </a>
                    </div>
                </div>
            </footer>

            {/* Floating WhatsApp Help Button (positioned above mobile/cart bar) */}
            <a
                href="https://wa.me/254723348912?text=Hello%20EduAI%20Support%2C%20I%20need%20help%20with%20Event%20Photo%20Marketplace."
                target="_blank"
                rel="noreferrer"
                className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-lg shadow-emerald-600/30 transition-all active:scale-95"
                aria-label="WhatsApp Support"
            >
                <MessageCircle className="w-4 h-4" />
                <span className="hidden sm:inline">WhatsApp Support</span>
            </a>
        </div>
    );
};

export default PublicPhotoGalleryView;
