import React, { useCallback, useEffect, useState } from 'react';
import {
    Camera, Copy, Check, Plus, Upload, Wallet, QrCode, Eye, EyeOff,
    Trash2, ExternalLink, ArrowLeft, ShieldCheck, Clock, RefreshCw,
    Calendar, Users, Palette, Download, LogOut, Smartphone, X, ScanFace,
    HardDrive, TrendingUp, Cloud, MessageSquare, MessageCircle, Printer, Package, Receipt,
    Menu, Building2, Image as ImageIcon, LayoutDashboard, Bell, BellRing, Mic
} from 'lucide-react';
import { faceSearchService } from '../../services/faceSearchService';
import { photoVaultService } from '../../services/photoVaultService';
import {
    photoMarketplaceService,
    DEFAULT_PHOTO_SETTINGS,
    resolveCommissionPct,
} from '../../services/photoMarketplaceService';
import type {
    Photographer,
    PhotoEvent,
    PhotoItem,
    PhotoMarketplaceSettings,
    PhotoOrder,
    PhotoWithdrawal,
    User,
} from '../../types';
import { PhotographerBusinessTabs } from './PhotographerBusinessTabs';
import { PhotographerBrandingTab } from './PhotographerBrandingTab';
import { PhotographerPrintsTab } from './PhotographerPrintsTab';
import { PhotographerVaultTab } from './PhotographerVaultTab';
import { PhotographerSmsTab } from './PhotographerSmsTab';
import { PhotographerTeamTab } from './PhotographerTeamTab';
import { PhotographerOverviewTab } from './PhotographerOverviewTab';
import { photoTeamService, type AssignmentStatus, type PayoutSummary, type ProductionStage, type StaffContext, type StudioProductionJob, type StudioStaffAssignment, type StudioStaffPayout, type StudioTabKey } from '../../services/photoTeamService';
import { PrintStudioDashboard } from './PrintStudioDashboard';
import { McStudioDashboard } from './McStudioDashboard';
import { PhotoApertureLoader } from './PhotoApertureLoader';

interface Props {
    currentUser: User;
    onBack?: () => void;
    onLogout?: () => void;
    onReturnToSuperAdmin?: () => void;
    returnLabel?: string;
}

const EVENT_TYPES = [
    { value: 'graduation', label: 'Graduation' },
    { value: 'wedding', label: 'Wedding' },
    { value: 'sports', label: 'Sports Day' },
    { value: 'corporate', label: 'Corporate / Conference' },
    { value: 'church', label: 'Church / Fellowship' },
    { value: 'concert', label: 'Concert / Festival' },
    { value: 'party', label: 'Birthday / Party' },
    { value: 'other', label: 'Other Event' },
];

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const PhotographerDashboard: React.FC<Props> = ({ currentUser, onBack, onLogout, onReturnToSuperAdmin, returnLabel }) => {
    const [settings, setSettings] = useState<PhotoMarketplaceSettings>(DEFAULT_PHOTO_SETTINGS);
    const [photographer, setPhotographer] = useState<Photographer | null>(null);
    const [events, setEvents] = useState<PhotoEvent[]>([]);
    const [orders, setOrders] = useState<PhotoOrder[]>([]);
    const [withdrawals, setWithdrawals] = useState<PhotoWithdrawal[]>([]);
    const [myStorage, setMyStorage] = useState<{
        usedBytes: number;
        activePhotos: number;
        quotaGb: number;
        quotaBytes: number;
        tier: string;
        sales30d: number;
        retentionDays: number;
        gracePeriodDays: number;
        totalDeleteDays: number;
        nextTierName: string | null;
        nextTierGb: number | null;
        nextTierSalesNeeded: number;
        isOverride: boolean;
    } | null>(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<StudioTabKey | 'dashboard'>('dashboard');
    const [staffContext, setStaffContext] = useState<StaffContext | null>(null);
    const [myAssignments, setMyAssignments] = useState<StudioStaffAssignment[]>([]);
    const [myProductionJobs, setMyProductionJobs] = useState<StudioProductionJob[]>([]);
    const [myPayouts, setMyPayouts] = useState<StudioStaffPayout[]>([]);
    const [myPayoutSummary, setMyPayoutSummary] = useState<PayoutSummary>({ pendingTotal: 0, approvedTotal: 0, paidTotal: 0 });
    const [showMyEarningsList, setShowMyEarningsList] = useState(false);
    const [archivingEventId, setArchivingEventId] = useState<string | null>(null);
    const [showPrintStudioPortal, setShowPrintStudioPortal] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const p = new URLSearchParams(window.location.search);
        if (p.get('lab') === '1' || p.get('view') === 'print_studio') return true;
        const rawCat = String((currentUser as any)?.category || (currentUser as any)?.businessSubType || (currentUser as any)?.metadata?.category || '').toLowerCase();
        return rawCat.includes('print studio') || rawCat.includes('photo lab');
    });
    const [showMcStudioPortal, setShowMcStudioPortal] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const p = new URLSearchParams(window.location.search);
        if (p.get('mc') === '1' || p.get('view') === 'mc_studio') return true;
        const rawCat = String((currentUser as any)?.category || (currentUser as any)?.businessSubType || (currentUser as any)?.metadata?.category || '').toLowerCase();
        return rawCat.includes('mc / host') || rawCat.includes('master of ceremonies');
    });
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [failedUploadFiles, setFailedUploadFiles] = useState<File[]>([]);
    const [incomingSharedFiles, setIncomingSharedFiles] = useState<File[]>([]);
    const [sharedTargetEventId, setSharedTargetEventId] = useState<string>('');
    const [alertsEnabled, setAlertsEnabled] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        try {
            if (localStorage.getItem('eduai_photo_alerts_enabled') === '1') return true;
        } catch (_) {}
        return typeof Notification !== 'undefined' && Notification.permission === 'granted';
    });
    const lastKnownOrderCountRef = React.useRef<number | null>(null);
    const lastKnownJobCountRef = React.useRef<number | null>(null);

    const playAlertChime = () => {
        try {
            const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.setValueAtTime(1174.66, now + 0.11);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.36);
        } catch (_) {}
    };

    const handleEnableAlerts = async () => {
        if (alertsEnabled) {
            setAlertsEnabled(false);
            try { localStorage.setItem('eduai_photo_alerts_enabled', '0'); } catch (_) {}
            flash('ok', 'Live studio alerts paused. Tap the bell anytime to re-enable.');
            return;
        }
        // Android WebView / iOS without desktop Notification API: enable live in-app chime + vibration + banner alerts
        if (typeof Notification === 'undefined') {
            setAlertsEnabled(true);
            try { localStorage.setItem('eduai_photo_alerts_enabled', '1'); } catch (_) {}
            playAlertChime();
            if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([80, 40, 80]);
            flash('ok', 'Live M-Pesa sale & job alerts enabled (sound + vibration).');
            return;
        }
        try {
            const perm = await Notification.requestPermission();
            if (perm === 'granted') {
                setAlertsEnabled(true);
                try { localStorage.setItem('eduai_photo_alerts_enabled', '1'); } catch (_) {}
                playAlertChime();
                flash('ok', 'Live M-Pesa sale & job alerts enabled!');
                try {
                    new Notification('EduAI Photo Studio Alerts Active', {
                        body: 'You will be notified immediately when clients pay via M-Pesa or when new jobs arrive.',
                        icon: '/photo_studio_icon_192.png',
                    });
                } catch (_) {}
            } else {
                // Fall back gracefully to in-app live alerts even if browser notifications are denied
                setAlertsEnabled(true);
                try { localStorage.setItem('eduai_photo_alerts_enabled', '1'); } catch (_) {}
                playAlertChime();
                flash('ok', 'In-app M-Pesa sale & job alerts enabled (sound + banner).');
            }
        } catch {
            setAlertsEnabled(true);
            try { localStorage.setItem('eduai_photo_alerts_enabled', '1'); } catch (_) {}
            flash('ok', 'In-app M-Pesa sale & job alerts enabled.');
        }
    };

    // Real-time studio sale & job alert polling (every 45s while studio is open)
    useEffect(() => {
        if (!photographer) return;
        lastKnownOrderCountRef.current = orders.filter(o => o.status === 'paid' || o.status === 'settled').length;
        lastKnownJobCountRef.current = myAssignments.length + myProductionJobs.length;
    }, [photographer?.id]);

    useEffect(() => {
        if (!photographer) return;
        const timer = setInterval(async () => {
            if (typeof document !== 'undefined' && document.hidden) return;
            try {
                if (!staffContext || staffContext.canViewSales) {
                    const latestOrders = await photoMarketplaceService.listMyOrders(photographer.id).catch(() => null);
                    if (latestOrders) {
                        const paidNow = latestOrders.filter(o => o.status === 'paid' || o.status === 'settled');
                        const prevCount = lastKnownOrderCountRef.current;
                        if (prevCount !== null && paidNow.length > prevCount) {
                            const newest = paidNow[0];
                            const msg = `New M-Pesa sale: KES ${Number(newest?.photographerNet || newest?.grossAmount || 0).toLocaleString()} received!`;
                            flash('ok', msg);
                            if (alertsEnabled) playAlertChime();
                            if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([120, 60, 120]);
                            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                                try {
                                    new Notification('New M-Pesa Photo Sale!', { body: msg, icon: '/photo_studio_icon_192.png' });
                                } catch (_) {}
                            }
                            setOrders(latestOrders);
                        }
                        lastKnownOrderCountRef.current = paidNow.length;
                    }
                }
                if (staffContext && !staffContext.isOwner) {
                    const [asgn, jobs] = await Promise.all([
                        photoTeamService.listMyAssignments(currentUser.id).catch(() => myAssignments),
                        photoTeamService.listMyProductionJobs(currentUser.id).catch(() => myProductionJobs),
                    ]);
                    const totalNow = asgn.length + jobs.length;
                    if (lastKnownJobCountRef.current !== null && totalNow > lastKnownJobCountRef.current) {
                        const msg = 'You have a new studio shoot assignment or production handoff!';
                        flash('ok', msg);
                        if (alertsEnabled) playAlertChime();
                        if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([120, 60, 120]);
                        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                            try {
                                new Notification('New Studio Job Dispatch', { body: msg, icon: '/photo_studio_icon_192.png' });
                            } catch (_) {}
                        }
                        setMyAssignments(asgn);
                        setMyProductionJobs(jobs);
                    }
                    lastKnownJobCountRef.current = totalNow;
                }
            } catch (_) {}
        }, 45_000);
        return () => clearInterval(timer);
    }, [photographer?.id, staffContext, currentUser.id]);

    // Android / PWA Install Prompt state
    const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
    const [isStandaloneApp, setIsStandaloneApp] = useState<boolean>(() =>
        typeof window !== 'undefined' && (
            Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
            window.matchMedia?.('(display-mode: standalone)').matches ||
            (window.navigator as any)?.standalone === true ||
            /\bwv\b/i.test(navigator.userAgent || '') ||
            document.referrer.startsWith('android-app://')
        )
    );
    const [showInstallHelp, setShowInstallHelp] = useState(false);

    useEffect(() => {
        const onBeforeInstall = (e: Event) => {
            e.preventDefault();
            setDeferredInstallPrompt(e);
        };
        const onAppInstalled = () => {
            setDeferredInstallPrompt(null);
            setIsStandaloneApp(true);
        };
        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onAppInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onAppInstalled);
        };
    }, []);

    const handleInstallApp = async () => {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice.catch(() => null);
            if (choice?.outcome === 'accepted') setDeferredInstallPrompt(null);
        } else {
            setShowInstallHelp(true);
        }
    };

    // Registration form
    const [regForm, setRegForm] = useState({
        displayName: currentUser?.name || '',
        businessName: '',
        phoneNumber: currentUser?.phoneNumber || '',
        mpesaPhoneNumber: currentUser?.phoneNumber || '',
        idNumber: '',
    });
    const [registering, setRegistering] = useState(false);

    // New event form
    const [showCreateEvent, setShowCreateEvent] = useState(false);
    const [evForm, setEvForm] = useState({
        title: '',
        eventType: 'graduation',
        eventDate: new Date().toISOString().split('T')[0],
        venue: '',
        description: '',
        visibility: 'public' as PhotoEvent['visibility'],
        pricePerPhoto: 100,
        bundleSize: 5,
        bundlePrice: 400,
        useBundle: true,
        fullAlbumPrice: '',
    });
    const [creatingEvent, setCreatingEvent] = useState(false);

    // Selected event + photos
    const [selectedEvent, setSelectedEvent] = useState<PhotoEvent | null>(null);
    const [eventPhotos, setEventPhotos] = useState<PhotoItem[]>([]);
    const [albumInput, setAlbumInput] = useState('');
    const [uploadProgress, setUploadProgress] = useState<string | null>(null);
    const [indexingProgress, setIndexingProgress] = useState<string | null>(null);
    const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
    const [qrEvent, setQrEvent] = useState<PhotoEvent | null>(null);

    // Withdrawal modal
    const [showWithdraw, setShowWithdraw] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState(500);
    const [withdrawPreview, setWithdrawPreview] = useState<{ grossAmount: number; transferFee: number; netAmount: number } | null>(null);
    const [requestingWithdraw, setRequestingWithdraw] = useState(false);

    const flash = (type: 'ok' | 'err', text: string) => {
        setNotice({ type, text });
        window.setTimeout(() => setNotice(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            // Auto-accept ?staff_invite=... token when signed in
            if (typeof window !== 'undefined') {
                const params = new URLSearchParams(window.location.search);
                const inviteTok = params.get('staff_invite');
                if (inviteTok && currentUser?.id) {
                    try {
                        await photoTeamService.acceptInvite(inviteTok, currentUser.id);
                        params.delete('staff_invite');
                        const nextQs = params.toString();
                        window.history.replaceState({}, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}`);
                        flash('ok', 'Welcome to the studio team! Your staff access is now active.');
                    } catch (invErr: any) {
                        flash('err', invErr?.message || 'Could not accept staff invite.');
                    }
                }
            }

            const [s, ph, sc] = await Promise.all([
                photoMarketplaceService.getSettings(),
                photoMarketplaceService.getMyPhotographer(currentUser.id),
                photoTeamService.getMyAccess(currentUser.id).catch(() => null),
            ]);
            setSettings(s);
            setPhotographer(ph);
            setStaffContext(sc);
            if (sc && !sc.isOwner && sc.allowedTabs.length > 0) {
                setTab(prev => (prev === 'dashboard' || sc.allowedTabs.includes(prev as StudioTabKey) ? prev : 'dashboard'));
            }
            if (ph) {
                const [evs, ords, wds, stor, myAsgn, myProd, myPay] = await Promise.all([
                    photoMarketplaceService.listMyEvents(ph.id),
                    sc && !sc.canViewSales ? Promise.resolve([]) : photoMarketplaceService.listMyOrders(ph.id),
                    sc && !sc.canWithdraw ? Promise.resolve([]) : photoMarketplaceService.listMyWithdrawals(ph.id),
                    photoMarketplaceService.getMyStorage(ph.id).catch(() => null),
                    sc && !sc.isOwner ? photoTeamService.listMyAssignments(currentUser.id).catch(() => []) : Promise.resolve([]),
                    sc && !sc.isOwner ? photoTeamService.listMyProductionJobs(currentUser.id).catch(() => []) : Promise.resolve([]),
                    sc && !sc.isOwner
                        ? photoTeamService.listMyPayouts(currentUser.id).catch(() => ({
                            payouts: [],
                            summary: { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 },
                        }))
                        : Promise.resolve({ payouts: [], summary: { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 } }),
                ]);
                setEvents(evs);
                setOrders(ords);
                setWithdrawals(wds);
                setMyStorage(stor);
                setMyAssignments(myAsgn);
                setMyProductionJobs(myProd);
                setMyPayouts(myPay.payouts);
                setMyPayoutSummary(myPay.summary);
            }
        } catch (e: any) {
            flash('err', e?.message || 'Failed to load photographer portal.');
        } finally {
            setLoading(false);
        }
    }, [currentUser.id]);

    useEffect(() => { loadAll(); }, [loadAll]);

    // Keep browser tab title & favicon branded for EduAI Photo Studio
    useEffect(() => {
        const studioLabel = photographer?.businessName || photographer?.displayName || 'Photo Studio';
        document.title = `${studioLabel} | EduAI Photo Studio`;
        const iconHref = photographer?.logoUrl || '/photo_studio_icon_192.png';
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(el => {
            el.setAttribute('href', iconHref);
            if (el.getAttribute('rel')?.includes('icon')) el.setAttribute('type', 'image/png');
        });
    }, [photographer?.businessName, photographer?.displayName, photographer?.logoUrl]);

    // Pick up photos shared from Android Gallery / Lightroom Mobile via Web Share Target
    useEffect(() => {
        if (typeof window === 'undefined' || !('caches' in window)) return;
        const params = new URLSearchParams(window.location.search);
        if (params.get('shared_photos') !== '1') return;
        let cancelled = false;
        (async () => {
            try {
                const cache = await caches.open('eduai-shared-photos-v1');
                const idxRes = await cache.match('/__shared_photo__/index.json');
                if (!idxRes) return;
                const list: Array<{ key: string; name: string; type: string }> = await idxRes.json();
                const loaded: File[] = [];
                for (const item of list) {
                    const fRes = await cache.match(item.key);
                    if (!fRes) continue;
                    const blob = await fRes.blob();
                    loaded.push(new File([blob], item.name || 'shared.jpg', { type: item.type || blob.type || 'image/jpeg' }));
                }
                await caches.delete('eduai-shared-photos-v1').catch(() => {});
                params.delete('shared_photos');
                const nextQs = params.toString();
                window.history.replaceState({}, '', `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}`);
                if (!cancelled && loaded.length > 0) {
                    setIncomingSharedFiles(loaded);
                    flash('ok', `Received ${loaded.length} photo(s) from your phone! Choose an event below to upload.`);
                }
            } catch (err) {
                console.warn('[PhotoStudio] Failed reading shared photos:', err);
            }
        })();
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        if (!selectedEvent) return;
        photoMarketplaceService.listEventPhotos(selectedEvent.id, { includeHidden: true })
            .then(setEventPhotos)
            .catch(() => setEventPhotos([]));
    }, [selectedEvent]);

    useEffect(() => {
        if (!showWithdraw) return;
        let cancelled = false;
        photoMarketplaceService.previewWithdrawal(withdrawAmount)
            .then(p => { if (!cancelled) setWithdrawPreview(p); })
            .catch(() => { if (!cancelled) setWithdrawPreview(null); });
        return () => { cancelled = true; };
    }, [showWithdraw, withdrawAmount]);

    const getShareUrl = (slug: string) => `${window.location.origin}/?view=photos&slug=${encodeURIComponent(slug)}`;

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setRegistering(true);
        try {
            const ph = await photoMarketplaceService.registerPhotographer({
                userId: currentUser.id,
                displayName: regForm.displayName,
                businessName: regForm.businessName,
                phoneNumber: regForm.phoneNumber,
                email: currentUser.email,
                mpesaPhoneNumber: regForm.mpesaPhoneNumber || regForm.phoneNumber,
                idNumber: regForm.idNumber,
            });
            setPhotographer(ph);
            flash('ok', 'Photographer profile created! You can now create events and upload photos.');
        } catch (err: any) {
            flash('err', err?.message || 'Registration failed.');
        } finally {
            setRegistering(false);
        }
    };

    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!photographer) return;
        setCreatingEvent(true);
        try {
            const created = await photoMarketplaceService.createEvent(photographer.id, {
                title: evForm.title,
                eventType: evForm.eventType,
                eventDate: evForm.eventDate || undefined,
                venue: evForm.venue || undefined,
                description: evForm.description || undefined,
                visibility: evForm.visibility,
                pricePerPhoto: Number(evForm.pricePerPhoto) || 0,
                bundleSize: evForm.useBundle ? Number(evForm.bundleSize) || null : null,
                bundlePrice: evForm.useBundle ? Number(evForm.bundlePrice) || null : null,
                fullAlbumPrice: evForm.fullAlbumPrice.trim() ? Number(evForm.fullAlbumPrice) : null,
            });
            setEvents(prev => [created, ...prev]);
            setShowCreateEvent(false);
            setSelectedEvent(created);
            setEvForm(f => ({ ...f, title: '', venue: '', description: '' }));
            flash('ok', 'Event created! Upload photos and publish when ready.');
        } catch (err: any) {
            flash('err', err?.message || 'Could not create event.');
        } finally {
            setCreatingEvent(false);
        }
    };

    const waitForOnline = () =>
        new Promise<void>((resolve) => {
            if (typeof navigator === 'undefined' || navigator.onLine) return resolve();
            const done = () => {
                window.removeEventListener('online', done);
                clearTimeout(timeoutId);
                resolve();
            };
            const timeoutId = setTimeout(done, 60_000);
            window.addEventListener('online', done);
        });

    const uploadBatchWithRetry = async (files: File[], targetEvent: PhotoEvent) => {
        if (!files.length || !photographer) return;
        const watermark = settings.watermarkText || DEFAULT_PHOTO_SETTINGS.watermarkText;
        const smartHd = settings.smartHdCompression !== false;
        let uploaded = 0;
        let completed = 0;
        const stillFailed: File[] = [];

        // Concurrent worker pool: 3 parallel on desktop, 2 on mobile/WebView for smooth CPU/memory
        const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
        const concurrency = Math.min(files.length, isMobile ? 2 : 3);
        let nextIdx = 0;

        const updateBanner = (extra?: string) => {
            setUploadProgress(
                extra || `Fast-uploading ${Math.min(completed + 1, files.length)}–${Math.min(completed + concurrency, files.length)} of ${files.length} (${uploaded} done)...`
            );
        };

        // Acquire screen wake-lock on mobile phones so the screen does not sleep mid-upload
        let wakeLock: any = null;
        try {
            if (typeof navigator !== 'undefined' && (navigator as any).wakeLock?.request) {
                wakeLock = await (navigator as any).wakeLock.request('screen');
            }
        } catch (_) {}

        try {
            updateBanner();
            const worker = async () => {
                while (true) {
                    const i = nextIdx++;
                    if (i >= files.length) break;
                    const file = files[i];
                    let ok = false;
                    for (let attempt = 1; attempt <= 3; attempt++) {
                        if (typeof navigator !== 'undefined' && !navigator.onLine) {
                            updateBanner(`Offline — waiting for network to auto-resume (${uploaded}/${files.length} done)...`);
                            await waitForOnline();
                        }
                        if (attempt > 1) {
                            updateBanner(`Retrying photo ${i + 1} of ${files.length} (attempt ${attempt}/3)...`);
                        }
                        try {
                            const item = await photoMarketplaceService.uploadEventPhoto(
                                targetEvent,
                                photographer.id,
                                file,
                                watermark,
                                { album: albumInput, smartHdCompression: smartHd }
                            );
                            if (selectedEvent?.id === targetEvent.id) {
                                setEventPhotos(prev => [...prev, item]);
                            }
                            uploaded++;
                            ok = true;
                            break;
                        } catch (err) {
                            console.warn(`Upload attempt ${attempt} failed for ${file.name}:`, err);
                            if (attempt < 3) {
                                await new Promise(r => setTimeout(r, attempt * 1500));
                            }
                        }
                    }
                    completed++;
                    if (!ok) stillFailed.push(file);
                    if (completed < files.length) updateBanner();
                }
            };
            await Promise.all(Array.from({ length: concurrency }, () => worker()));
        } finally {
            try { await wakeLock?.release?.(); } catch (_) {}
        }

        setUploadProgress(null);
        setFailedUploadFiles(stillFailed);
        photoMarketplaceService.getMyStorage(photographer.id).then(setMyStorage).catch(() => {});
        flash(
            stillFailed.length ? 'err' : 'ok',
            `Uploaded ${uploaded} photo(s)${stillFailed.length ? `, ${stillFailed.length} failed (tap Retry Failed to resume)` : ''}. Face search indexing runs silently in the background.`
        );
    };

    const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length || !selectedEvent || !photographer) return;
        await uploadBatchWithRetry(files, selectedEvent);
    };

    const handleTogglePublish = async (ev: PhotoEvent) => {
        const nextStatus: PhotoEvent['status'] = ev.status === 'published' ? 'closed' : 'published';
        try {
            await photoMarketplaceService.setEventStatus(ev.id, nextStatus);
            setEvents(prev => prev.map(x => (x.id === ev.id ? { ...x, status: nextStatus } : x)));
            if (selectedEvent?.id === ev.id) setSelectedEvent({ ...ev, status: nextStatus });
            flash('ok', nextStatus === 'published' ? 'Event is now live for guests!' : 'Event gallery closed.');
        } catch (err: any) {
            flash('err', err?.message || 'Could not update event status.');
        }
    };

    const handleRequestWithdrawal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!photographer) return;
        setRequestingWithdraw(true);
        try {
            await photoMarketplaceService.requestWithdrawal(photographer.id, Number(withdrawAmount));
            setShowWithdraw(false);
            flash('ok', 'Withdrawal requested! Funds will be sent to your M-Pesa once approved.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Withdrawal request failed.');
        } finally {
            setRequestingWithdraw(false);
        }
    };

    const copyLink = (slug: string) => {
        navigator.clipboard.writeText(getShareUrl(slug));
        setCopiedSlug(slug);
        window.setTimeout(() => setCopiedSlug(null), 2000);
    };

    const handleArchiveEventToVault = async (ev: PhotoEvent) => {
        if (!photographer) return;
        setArchivingEventId(ev.id);
        try {
            const res = await photoVaultService.archiveEventToVault(photographer.id, ev.id);
            flash('ok', `Archived ${res.archivedCount} photo(s) from "${ev.title}" permanently to your Studio Cloud Vault!`);
        } catch (err: any) {
            const msg = err?.message || 'Could not archive event to Cloud Vault.';
            flash('err', msg);
            if (msg.toLowerCase().includes('activate a studio cloud vault') || msg.toLowerCase().includes('upgrade')) {
                setTab('vault');
                setSelectedEvent(null);
            }
        } finally {
            setArchivingEventId(null);
        }
    };

    if (showPrintStudioPortal) {
        return <PrintStudioDashboard currentUser={currentUser} onBack={() => setShowPrintStudioPortal(false)} />;
    }

    if (showMcStudioPortal) {
        return <McStudioDashboard currentUser={currentUser} onBack={() => setShowMcStudioPortal(false)} />;
    }

    if (loading) {
        return <PhotoApertureLoader message="Opening Photographer Studio..." subtext="Syncing events, prints & wallet balance" />;
    }

    if (!photographer) {
        return (
            <div className="max-w-xl mx-auto p-6 space-y-6">
                <div className="flex items-center justify-between gap-3">
                    {onBack ? (
                        <button onClick={onBack} className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600">
                            <ArrowLeft className="w-4 h-4" /> Back
                        </button>
                    ) : <span />}
                    {onReturnToSuperAdmin && (
                        <button
                            type="button"
                            onClick={onReturnToSuperAdmin}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black uppercase tracking-wider"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> {returnLabel || 'Return to Super Admin'}
                        </button>
                    )}
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/30">
                            <Camera className="w-7 h-7" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-900 dark:text-white">Become an Event Photographer</h1>
                            <p className="text-xs text-slate-500">Upload watermarked event photos, share a QR code, and get paid via M-Pesa.</p>
                        </div>
                    </div>

                    {notice && (
                        <div className={`p-3 rounded-xl text-xs font-bold ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            {notice.text}
                        </div>
                    )}

                    <form onSubmit={handleRegister} className="space-y-4">
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Full Name / Photographer Name *</label>
                            <input required className="form-input w-full rounded-xl text-sm" value={regForm.displayName}
                                onChange={e => setRegForm({ ...regForm, displayName: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Studio / Business Name (optional)</label>
                            <input className="form-input w-full rounded-xl text-sm" placeholder="e.g. Rift Valley Lens Studio" value={regForm.businessName}
                                onChange={e => setRegForm({ ...regForm, businessName: e.target.value })} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Phone Number *</label>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX" value={regForm.phoneNumber}
                                    onChange={e => setRegForm({ ...regForm, phoneNumber: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">M-Pesa Payout Number *</label>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX" value={regForm.mpesaPhoneNumber}
                                    onChange={e => setRegForm({ ...regForm, mpesaPhoneNumber: e.target.value })} />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">National ID / Passport Number</label>
                            <input className="form-input w-full rounded-xl text-sm" placeholder="Used for payout verification" value={regForm.idNumber}
                                onChange={e => setRegForm({ ...regForm, idNumber: e.target.value })} />
                        </div>
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                            Platform commission is <b>{settings.commissionPct}%</b> per sale. Withdrawals use the standard NCBA M-Pesa payout tariff (minimum {fmt(settings.minWithdrawal)}).
                        </div>
                        <button type="submit" disabled={registering}
                            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg disabled:opacity-60">
                            {registering ? 'Creating Profile...' : 'Create Photographer Profile'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    const effectiveCommission = resolveCommissionPct(settings, photographer, selectedEvent);

    const SECTION_META: Record<StudioTabKey | 'dashboard', { title: string; subtitle: string }> = {
        dashboard: { title: 'Studio Dashboard', subtitle: 'Live revenue analytics, top galleries, storage capacity & studio activity' },
        events: { title: 'My Events', subtitle: 'Upload watermarked galleries, share QR codes & sell HD soft copies' },
        vault: { title: 'Cloud Vault', subtitle: 'Private RAW & HD backups with payment-locked client delivery' },
        prints: { title: 'Prints & Frames', subtitle: 'Physical print catalog, framing orders & pickup dispatch' },
        bookings: { title: 'Bookings & Invoices', subtitle: 'Client shoot bookings, M-Pesa deposits & letterhead invoices' },
        clients: { title: 'Clients CRM', subtitle: 'Studio client directory, shoot history & contact records' },
        packages: { title: 'Service Packages', subtitle: 'Wedding, graduation & portrait packages with deposit rules' },
        sms: { title: 'Studio SMS', subtitle: 'SMS credit wallet, automated client reminders & promo broadcasts' },
        branding: { title: 'Branding & Portfolio', subtitle: 'Public studio microsite, logo, letterheads & portfolio grid' },
        team: { title: 'Team, Dispatch & Payroll', subtitle: 'Staff roles, SMS job dispatch, production queue, payroll & audit' },
        sales: { title: 'Photo Sales', subtitle: 'Live M-Pesa gallery orders, commissions & settlement status' },
        withdrawals: { title: 'Withdrawals', subtitle: 'Owner-only M-Pesa / NCBA cash-outs & payout history' },
    };

    const sidebarGroups: Array<{
        heading: string;
        items: Array<{ key: StudioTabKey | 'dashboard' | 'print_lab'; label: string; icon: any; badge?: number; show: boolean }>;
    }> = [
        {
            heading: 'Overview',
            items: [
                { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
            ],
        },
        {
            heading: 'Galleries & Storage',
            items: [
                { key: 'events', label: 'My Events', icon: Camera, badge: events.length, show: !staffContext || staffContext.allowedTabs.includes('events') },
                { key: 'vault', label: 'Cloud Vault', icon: Cloud, show: !staffContext || staffContext.allowedTabs.includes('vault') },
                { key: 'prints', label: 'Prints & Frames', icon: ImageIcon, show: !staffContext || staffContext.allowedTabs.includes('prints') },
            ],
        },
        {
            heading: 'Clients & Studio',
            items: [
                { key: 'bookings', label: 'Bookings & Invoices', icon: Calendar, show: !staffContext || staffContext.allowedTabs.includes('bookings') },
                { key: 'clients', label: 'Clients CRM', icon: Users, show: !staffContext || staffContext.allowedTabs.includes('clients') },
                { key: 'packages', label: 'Service Packages', icon: Package, show: !staffContext || staffContext.allowedTabs.includes('packages') },
                { key: 'sms', label: 'Studio SMS', icon: MessageSquare, show: !staffContext || staffContext.allowedTabs.includes('sms') },
                { key: 'branding', label: 'Branding & Portfolio', icon: Palette, show: !staffContext || staffContext.allowedTabs.includes('branding') },
            ],
        },
        {
            heading: 'Team & Partners',
            items: [
                { key: 'team', label: 'Team & Roles', icon: ShieldCheck, show: staffContext?.canManageTeam ?? true },
                { key: 'print_lab', label: 'Print Lab Portal', icon: Printer, show: !staffContext || staffContext.allowedTabs.includes('prints') },
                { key: 'mc_portal', label: 'MC / Host Portal', icon: Mic, show: true },
            ],
        },
        {
            heading: 'Finance',
            items: [
                { key: 'sales', label: 'Photo Sales', icon: Receipt, badge: orders.length, show: staffContext?.canViewSales ?? true },
                { key: 'withdrawals', label: 'Withdrawals', icon: Wallet, badge: withdrawals.length, show: staffContext?.canWithdraw ?? true },
            ],
        },
    ];

    const showContextualKpis = tab === 'events' || tab === 'sales' || tab === 'withdrawals';
    const activeMeta = SECTION_META[tab] || SECTION_META.events;

    const renderSidebarInner = () => {
        const usedPct = myStorage && myStorage.quotaBytes > 0 ? Math.min(100, (myStorage.usedBytes / myStorage.quotaBytes) * 100) : 0;
        const usedGb = myStorage ? myStorage.usedBytes / (1024 * 1024 * 1024) : 0;
        const usedStr = myStorage
            ? (usedGb >= 0.1 ? `${usedGb.toFixed(2)} GB` : `${(myStorage.usedBytes / (1024 * 1024)).toFixed(1)} MB`)
            : '0.0 MB';

        return (
            <div className="flex flex-col h-full">
                {/* Brand Header */}
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white overflow-hidden flex items-center justify-center shrink-0 shadow">
                        <img
                            src={photographer.logoUrl || '/photo_studio_icon_192.png'}
                            alt="Studio Logo"
                            className="w-full h-full object-cover"
                        />
                    </div>
                    <div className="min-w-0 flex-1">
                        {onReturnToSuperAdmin && (
                        <button
                            type="button"
                            onClick={onReturnToSuperAdmin}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black uppercase tracking-wider"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> {returnLabel || 'Return to Super Admin'}
                        </button>
                    )}

                    <div className="flex items-center gap-1.5">
                            <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                {photographer.businessName || photographer.displayName}
                            </p>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                                photographer.verificationStatus === 'verified' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                            }`}>
                                {photographer.verificationStatus === 'verified' ? 'Verified' : photographer.verificationStatus}
                            </span>
                            <span className="text-[10px] text-slate-500 truncate">
                                {staffContext && !staffContext.isOwner ? staffContext.roleLabel : `Comm. ${effectiveCommission}%`}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setMobileSidebarOpen(false)}
                        className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Grouped Navigation */}
                <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                    {sidebarGroups.map(group => {
                        const visibleItems = group.items.filter(i => i.show);
                        if (!visibleItems.length) return null;
                        return (
                            <div key={group.heading} className="space-y-1">
                                <p className="px-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    {group.heading}
                                </p>
                                {visibleItems.map(item => {
                                    const Icon = item.icon;
                                    const isActive = item.key !== 'print_lab' && item.key !== 'mc_portal' && tab === item.key;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            onClick={() => {
                                                if (item.key === 'print_lab') {
                                                    setShowPrintStudioPortal(true);
                                                } else if (item.key === 'mc_portal') {
                                                    setShowMcStudioPortal(true);
                                                } else {
                                                    setTab(item.key);
                                                    if (item.key !== 'events') setSelectedEvent(null);
                                                }
                                                setMobileSidebarOpen(false);
                                            }}
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                                                isActive
                                                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 font-black'
                                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5 min-w-0">
                                                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                                                <span className="truncate">{item.label}</span>
                                            </span>
                                            {typeof item.badge === 'number' && item.badge > 0 && (
                                                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                                                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                                }`}>
                                                    {item.badge}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </nav>

                {/* Sidebar Footer: Storage Meter + Mobile App + Sign Out */}
                <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    {myStorage && (
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] font-bold">
                                <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1">
                                    <HardDrive className="w-3 h-3 text-indigo-500" /> Event Space
                                </span>
                                <span className="font-mono text-slate-500">{usedStr} / {myStorage.quotaGb} GB</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${usedPct}%` }} />
                            </div>
                        </div>
                    )}

                    {!isStandaloneApp && (
                        <div className="grid grid-cols-2 gap-1.5">
                            <a
                                href="/downloads/EduAI-Photo-Studio.apk"
                                download="EduAI-Photo-Studio.apk"
                                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-[10px] font-black uppercase"
                            >
                                <Download className="w-3 h-3 text-emerald-400" /> APK
                            </a>
                            <button
                                type="button"
                                onClick={handleInstallApp}
                                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase"
                            >
                                <Smartphone className="w-3 h-3 text-indigo-500" /> Install
                            </button>
                        </div>
                    )}

                    {onReturnToSuperAdmin && (
                        <button
                            type="button"
                            onClick={onReturnToSuperAdmin}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black uppercase tracking-wider"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> {returnLabel || 'Return to Super Admin'}
                        </button>
                    )}

                    <div className="flex items-center gap-1.5">
                        {onBack && (
                            <button
                                type="button"
                                onClick={onBack}
                                className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" /> Galleries
                            </button>
                        )}
                        {onLogout && (
                            <button
                                type="button"
                                onClick={onLogout}
                                className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 text-[11px] font-bold"
                            >
                                <LogOut className="w-3.5 h-3.5" /> Sign Out
                            </button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-28 sm:pb-0 lg:flex">
            {/* Desktop Fixed Vertical Sidebar */}
            <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
                {renderSidebarInner()}
            </aside>

            {/* Mobile / Tablet Slide-Over Drawer */}
            {mobileSidebarOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setMobileSidebarOpen(false)} />
                    <aside
                        className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-2xl z-10"
                        style={{
                            paddingTop: isStandaloneApp ? 'max(env(safe-area-inset-top, 0px), 28px)' : 'env(safe-area-inset-top, 0px)',
                            paddingBottom: isStandaloneApp ? 'max(env(safe-area-inset-bottom, 0px), 20px)' : 'env(safe-area-inset-bottom, 0px)',
                        }}
                    >
                        {renderSidebarInner()}
                    </aside>
                </div>
            )}

            {/* Main Workspace Column */}
            <div className="flex-1 min-w-0 flex flex-col">
                {/* Minimal Clean Top Action Bar */}
                <header
                    className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800"
                    style={{
                        paddingTop: isStandaloneApp ? 'max(env(safe-area-inset-top, 0px), 28px)' : 'env(safe-area-inset-top, 0px)',
                    }}
                >
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <button
                                type="button"
                                onClick={() => setMobileSidebarOpen(true)}
                                className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
                                title="Open Studio Menu"
                            >
                                <Menu className="w-5 h-5" />
                            </button>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                                    {selectedEvent ? selectedEvent.title : activeMeta.title}
                                </h1>
                                <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                                    {selectedEvent ? 'Event gallery photos, QR code & publishing' : activeMeta.subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {onReturnToSuperAdmin && (
                                <button
                                    type="button"
                                    onClick={onReturnToSuperAdmin}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black uppercase tracking-wider shadow-xs"
                                    title={returnLabel || 'Return to Super Admin'}
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span className="hidden md:inline">{returnLabel || 'Return to Super Admin'}</span>
                                    <span className="md:hidden">Super Admin</span>
                                </button>
                            )}
                            {(staffContext?.canWithdraw ?? true) && (
                                <button
                                    type="button"
                                    onClick={() => setShowWithdraw(true)}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-xs"
                                >
                                    <Wallet className="w-4 h-4" /> Withdraw
                                </button>
                            )}
                            {(staffContext ? staffContext.allowedTabs.includes('events') : true) && (
                                <button
                                    type="button"
                                    onClick={() => setShowCreateEvent(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-xs"
                                >
                                    <Plus className="w-4 h-4" /> <span className="hidden sm:inline">New Event</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleEnableAlerts}
                                title={alertsEnabled ? 'Live Sale & Job Alerts Active' : 'Enable Live M-Pesa Sale & Job Alerts'}
                                className={`p-2 rounded-xl border transition ${
                                    alertsEnabled
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950/40'
                                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500'
                                }`}
                            >
                                {alertsEnabled ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                            </button>
                            <button
                                type="button"
                                onClick={() => loadAll()}
                                title="Refresh Studio Data"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                                <RefreshCw className="w-4 h-4 text-slate-500" />
                            </button>
                        </div>
                    </div>
                </header>

                <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5">

            {notice && (
                <div className={`p-3 rounded-xl text-xs font-bold ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {notice.text}
                </div>
            )}

            {/* Android Share-to-Upload Quick Bar */}
            {incomingSharedFiles.length > 0 && (
                <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-black text-indigo-900 dark:text-indigo-200 uppercase">
                            {incomingSharedFiles.length} Photo(s) Shared from Phone
                        </p>
                        <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
                            Pick an event gallery to upload directly with auto-watermark &amp; retry.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            className="form-select rounded-xl text-xs"
                            value={sharedTargetEventId || selectedEvent?.id || events[0]?.id || ''}
                            onChange={e => setSharedTargetEventId(e.target.value)}
                        >
                            {events.map(ev => (
                                <option key={ev.id} value={ev.id}>{ev.title}</option>
                            ))}
                        </select>
                        <button
                            type="button"
                            disabled={!events.length || Boolean(uploadProgress)}
                            onClick={async () => {
                                const targetId = sharedTargetEventId || selectedEvent?.id || events[0]?.id;
                                const targetEv = events.find(e => e.id === targetId);
                                if (!targetEv) return;
                                const batch = [...incomingSharedFiles];
                                setIncomingSharedFiles([]);
                                setSelectedEvent(targetEv);
                                await uploadBatchWithRetry(batch, targetEv);
                            }}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50"
                        >
                            Upload All
                        </button>
                        <button
                            type="button"
                            onClick={() => setIncomingSharedFiles([])}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-500 text-xs font-bold"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* Resumable Retry Failed Uploads Bar */}
            {failedUploadFiles.length > 0 && selectedEvent && !uploadProgress && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-amber-900 dark:text-amber-200">
                        {failedUploadFiles.length} photo(s) failed due to network drop. Tap to resume without re-selecting.
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => uploadBatchWithRetry([...failedUploadFiles], selectedEvent)}
                            className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black uppercase"
                        >
                            Retry Failed ({failedUploadFiles.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setFailedUploadFiles([])}
                            className="px-2.5 py-1.5 rounded-lg text-amber-700 text-[10px] font-bold"
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}

            {/* Staff Member's Own Assigned Jobs */}
            {staffContext && !staffContext.isOwner && myAssignments.filter(a => a.status !== 'completed' && a.status !== 'cancelled').length > 0 && (
                <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                            My Assigned Jobs ({myAssignments.filter(a => a.status !== 'completed' && a.status !== 'cancelled').length})
                        </p>
                        {staffContext.restrictToAssignedEvents && (
                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                                Scoped to assigned events
                            </span>
                        )}
                    </div>
                    <div className="space-y-2">
                        {myAssignments
                            .filter(a => a.status !== 'completed' && a.status !== 'cancelled')
                            .map(a => {
                                const nextAction: { label: string; status: AssignmentStatus } | null =
                                    a.status === 'assigned'
                                        ? { label: 'Accept Job', status: 'accepted' }
                                        : a.status === 'accepted'
                                            ? { label: 'Check In', status: 'checked_in' }
                                            : a.status === 'checked_in'
                                                ? { label: 'Mark Done', status: 'completed' }
                                                : null;
                                return (
                                    <div key={a.id} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/50 flex flex-wrap items-center justify-between gap-2">
                                        <div className="min-w-0 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-xs font-black text-slate-900 dark:text-white">{a.title}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-black uppercase">{a.jobRole}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black uppercase">{a.status.replace('_', ' ')}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-500">
                                                {a.shootDate ? new Date(a.shootDate).toLocaleString() : 'Flexible schedule'}
                                                {a.venue ? ` · ${a.venue}` : ''}
                                                {a.notes ? ` · ${a.notes}` : ''}
                                            </p>
                                        </div>
                                        {nextAction && (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    try {
                                                        await photoTeamService.updateAssignmentStatus({
                                                            assignmentId: a.id,
                                                            photographerId: photographer.id,
                                                            userId: currentUser.id,
                                                            status: nextAction.status,
                                                        });
                                                        flash('ok', `"${a.title}" updated to ${nextAction.status.replace('_', ' ')}.`);
                                                        await loadAll();
                                                    } catch (err: any) {
                                                        flash('err', err?.message || 'Could not update job status.');
                                                    }
                                                }}
                                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase shrink-0"
                                            >
                                                {nextAction.label}
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                    </div>
                </div>
            )}

            {/* Staff Member's Production Handoff Tasks */}
            {staffContext && !staffContext.isOwner && myProductionJobs.length > 0 && (
                <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200 dark:border-purple-800 space-y-2.5">
                    <p className="text-xs font-black uppercase tracking-wider text-purple-900 dark:text-purple-200">
                        My Production Queue ({myProductionJobs.length})
                    </p>
                    <div className="space-y-2">
                        {myProductionJobs.map(job => {
                            const nextMap: Record<ProductionStage, { label: string; next: ProductionStage } | null> = {
                                shooting: { label: 'Mark RAWs Uploaded', next: 'raws_uploaded' },
                                raws_uploaded: { label: 'Start Editing', next: 'editing' },
                                editing: { label: 'Mark Edits Ready', next: 'edits_ready' },
                                edits_ready: { label: 'Start Printing', next: 'printing' },
                                printing: { label: 'Mark Delivered', next: 'delivered' },
                                delivered: null,
                            };
                            const action = nextMap[job.stage];
                            return (
                                <div key={job.id} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-purple-100 dark:border-purple-900/50 flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-xs font-black text-slate-900 dark:text-white">{job.title}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[9px] font-black uppercase">
                                                {job.stage.replace('_', ' ')}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-500">
                                            {job.dueDate ? `Due ${new Date(job.dueDate).toLocaleDateString()}` : 'No deadline'}
                                            {job.vaultFolderHint ? ` · Vault: ${job.vaultFolderHint}` : ''}
                                            {job.notes ? ` · ${job.notes}` : ''}
                                        </p>
                                    </div>
                                    {action && (
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                try {
                                                    const res = await photoTeamService.advanceProductionStage({
                                                        jobId: job.id,
                                                        photographerId: photographer.id,
                                                        userId: currentUser.id,
                                                        stage: action.next,
                                                        sendHandoffSms: true,
                                                    });
                                                    flash('ok', `"${job.title}" updated${res.handoffSmsSent ? ' & next staff notified via SMS!' : '.'}`);
                                                    await loadAll();
                                                } catch (err: any) {
                                                    flash('err', err?.message || 'Could not advance stage.');
                                                }
                                            }}
                                            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-black uppercase shrink-0"
                                        >
                                            {action.label}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Staff Member's Private Earnings Summary (never exposes studio revenue) */}
            {staffContext && !staffContext.isOwner && (myPayouts.length > 0 || myPayoutSummary.pendingTotal > 0 || myPayoutSummary.approvedTotal > 0 || myPayoutSummary.paidTotal > 0) && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-xs font-black uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                                My Earnings ({staffContext.fullName})
                            </p>
                            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                                <span className="font-bold text-amber-700">Pending: KES {myPayoutSummary.pendingTotal.toLocaleString()}</span>
                                <span className="font-bold text-sky-700">Approved: KES {myPayoutSummary.approvedTotal.toLocaleString()}</span>
                                <span className="font-black text-emerald-700">Paid: KES {myPayoutSummary.paidTotal.toLocaleString()}</span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowMyEarningsList(prev => !prev)}
                            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black uppercase text-emerald-700"
                        >
                            {showMyEarningsList ? 'Hide History' : `History (${myPayouts.length})`}
                        </button>
                    </div>
                    {showMyEarningsList && myPayouts.length > 0 && (
                        <div className="divide-y divide-emerald-100 dark:divide-emerald-900/50 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/50 overflow-hidden">
                            {myPayouts.slice(0, 15).map(p => (
                                <div key={p.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="min-w-0">
                                        <p className="font-bold text-slate-800 dark:text-slate-100 truncate">{p.description}</p>
                                        <p className="text-[10px] font-mono text-slate-400">
                                            {p.entryType.replace('_', ' ')}
                                            {p.mpesaReference ? ` · Ref: ${p.mpesaReference}` : ''}
                                            {p.paidAt ? ` · Paid ${new Date(p.paidAt).toLocaleDateString()}` : ` · ${new Date(p.createdAt).toLocaleDateString()}`}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className="font-black font-mono text-emerald-700">KES {p.amountKes.toLocaleString()}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                            p.status === 'paid' ? 'bg-emerald-100 text-emerald-700'
                                            : p.status === 'approved' ? 'bg-sky-100 text-sky-800'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {p.status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Wallet Summary Cards (Owner & Manager only, contextual to Events / Sales / Withdrawals) */}
            {showContextualKpis && (staffContext?.canViewSales ?? true) && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Available</p>
                        <p className="text-base sm:text-xl font-black text-emerald-600 mt-1">{fmt(photographer.availableBalance)}</p>
                        {(staffContext?.canWithdraw ?? true) && (
                            <button onClick={() => setShowWithdraw(true)} className="sm:hidden mt-2 w-full py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">
                                Withdraw M-Pesa
                            </button>
                        )}
                    </div>
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Pending Hold ({settings.payoutHoldHours}h)</p>
                        <p className="text-base sm:text-xl font-black text-amber-600 mt-1">{fmt(photographer.pendingBalance)}</p>
                    </div>
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Earned</p>
                        <p className="text-base sm:text-xl font-black text-slate-900 dark:text-white mt-1">{fmt(photographer.totalEarned)}</p>
                    </div>
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Withdrawn</p>
                        <p className="text-base sm:text-xl font-black text-indigo-600 mt-1">{fmt(photographer.totalWithdrawn)}</p>
                    </div>
                </div>
            )}

            {/* Smart Storage & Sales-Tier Quota Bar (contextual to Events / Sales / Withdrawals) */}
            {showContextualKpis && myStorage && (() => {
                const usedGb = myStorage.usedBytes / (1024 * 1024 * 1024);
                const pct = myStorage.quotaBytes > 0 ? Math.min(100, (myStorage.usedBytes / myStorage.quotaBytes) * 100) : 0;
                const usedLabel = usedGb >= 0.1 ? `${usedGb.toFixed(2)} GB` : `${(myStorage.usedBytes / (1024 * 1024)).toFixed(1)} MB`;
                const barColor = pct >= 95 ? 'bg-rose-600' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-600';
                return (
                    <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
                                <span className="text-xs font-black text-slate-900 dark:text-white">
                                    Studio Storage: {usedLabel} / {myStorage.quotaGb} GB ({pct.toFixed(0)}%)
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                    myStorage.tier.includes('VIP') ? 'bg-emerald-100 text-emerald-700'
                                    : myStorage.tier.includes('Pro') ? 'bg-indigo-100 text-indigo-700'
                                    : myStorage.tier.includes('Override') ? 'bg-purple-100 text-purple-700'
                                    : myStorage.tier.includes('Low') ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}>
                                    {myStorage.tier}
                                </span>
                            </div>
                            <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                Auto-delete: <b>{myStorage.retentionDays}d</b> active + <b>{myStorage.gracePeriodDays}d</b> grace ({myStorage.totalDeleteDays}d total)
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500">
                                {myStorage.activePhotos.toLocaleString()} active photo(s) · Rolling 30-day sales: <b>{fmt(myStorage.sales30d)}</b>
                            </span>
                            {myStorage.nextTierName && myStorage.nextTierGb && myStorage.nextTierSalesNeeded > 0 ? (
                                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                                    <TrendingUp className="w-3.5 h-3.5" />
                                    Sell {fmt(myStorage.nextTierSalesNeeded)} more in 30d to auto-unlock {myStorage.nextTierGb} GB ({myStorage.nextTierName})
                                </span>
                            ) : (
                                <span className="text-emerald-600 font-bold">Top storage tier active</span>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Mobile Studio sub-nav (horizontal pills only on small screens; desktop uses left vertical sidebar) */}
            <div className="hidden">
                {(['events', 'vault', 'sms', 'team', 'prints', 'bookings', 'clients', 'packages', 'branding', 'sales', 'withdrawals'] as const)
                    .filter(k => !staffContext || staffContext.allowedTabs.includes(k))
                    .map(k => (
                    <button key={k} onClick={() => { setTab(k); if (k !== 'events') setSelectedEvent(null); }}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider ${
                            tab === k ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}>
                        {k === 'events' ? `My Events (${events.length})`
                            : k === 'vault' ? 'Cloud Vault'
                            : k === 'sms' ? 'Studio SMS'
                            : k === 'team' ? 'Team & Roles'
                            : k === 'prints' ? 'Prints & Frames'
                            : k === 'bookings' ? 'Bookings & Invoices'
                            : k === 'clients' ? 'Clients CRM'
                            : k === 'packages' ? 'Service Packages'
                            : k === 'branding' ? 'Branding & Portfolio'
                            : k === 'sales' ? `Photo Sales (${orders.length})`
                            : `Withdrawals (${withdrawals.length})`}
                    </button>
                ))}
            </div>

            {/* Mobile sub-tab switcher for Studio (Vault / SMS / Team / Branding / Prints / Packages) */}
            {(tab === 'branding' || tab === 'packages' || tab === 'prints' || tab === 'vault' || tab === 'sms' || tab === 'team') && (
                <div className="sm:hidden flex flex-wrap gap-1.5">
                    {(!staffContext || staffContext.allowedTabs.includes('vault')) && (
                        <button onClick={() => setTab('vault')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'vault' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Vault</button>
                    )}
                    {(!staffContext || staffContext.allowedTabs.includes('sms')) && (
                        <button onClick={() => setTab('sms')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'sms' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>SMS</button>
                    )}
                    {(!staffContext || staffContext.allowedTabs.includes('team')) && (
                        <button onClick={() => setTab('team')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'team' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Team</button>
                    )}
                    {(!staffContext || staffContext.allowedTabs.includes('branding')) && (
                        <button onClick={() => setTab('branding')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'branding' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Brand</button>
                    )}
                    {(!staffContext || staffContext.allowedTabs.includes('prints')) && (
                        <button onClick={() => setTab('prints')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'prints' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Prints</button>
                    )}
                    {(!staffContext || staffContext.allowedTabs.includes('packages')) && (
                        <button onClick={() => setTab('packages')} className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase ${tab === 'packages' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Packs</button>
                    )}
                </div>
            )}
            {(tab === 'sales' || tab === 'withdrawals') && (
                <div className="sm:hidden flex gap-2">
                    <button onClick={() => setTab('sales')} className={`flex-1 py-2 rounded-xl text-xs font-black uppercase ${tab === 'sales' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Photo Sales ({orders.length})</button>
                    <button onClick={() => setTab('withdrawals')} className={`flex-1 py-2 rounded-xl text-xs font-black uppercase ${tab === 'withdrawals' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border'}`}>Withdrawals ({withdrawals.length})</button>
                </div>
            )}

            {tab === 'dashboard' && (
                <PhotographerOverviewTab
                    photographer={photographer}
                    events={events}
                    orders={orders}
                    withdrawals={withdrawals}
                    myStorage={myStorage}
                    staffContext={staffContext}
                    myAssignments={myAssignments}
                    myProductionJobs={myProductionJobs}
                    myPayoutSummary={myPayoutSummary}
                    onNavigateTab={(t) => {
                        setTab(t);
                        if (t !== 'events') setSelectedEvent(null);
                    }}
                    onOpenEvent={(ev) => {
                        setTab('events');
                        openEvent(ev);
                    }}
                    onNewEvent={() => setShowCreateEvent(true)}
                    onOpenWithdraw={() => setShowWithdraw(true)}
                />
            )}

            {tab === 'vault' && (
                <PhotographerVaultTab
                    photographer={photographer}
                    onFlash={flash}
                    onWalletChanged={() => loadAll()}
                />
            )}

            {tab === 'sms' && (
                <PhotographerSmsTab
                    photographer={photographer}
                    onFlash={flash}
                    onWalletChanged={() => loadAll()}
                />
            )}

            {tab === 'team' && (staffContext?.canManageTeam ?? true) && (
                <PhotographerTeamTab
                    photographer={photographer}
                    currentUserId={currentUser.id}
                    staffContext={staffContext}
                    events={events}
                    onFlash={flash}
                />
            )}

            {tab === 'prints' && (
                <PhotographerPrintsTab
                    photographer={photographer}
                    onPhotographerUpdated={setPhotographer}
                    onOpenPrintStudioPortal={() => setShowPrintStudioPortal(true)}
                    onFlash={flash}
                />
            )}

            {tab === 'branding' && (
                <PhotographerBrandingTab
                    photographer={photographer}
                    onUpdated={setPhotographer}
                    onFlash={flash}
                />
            )}

            {(tab === 'bookings' || tab === 'clients' || tab === 'packages') && (
                <PhotographerBusinessTabs
                    photographer={photographer}
                    activeSection={tab}
                    onFlash={flash}
                    onWalletChanged={() => loadAll()}
                />
            )}

            {/* EVENTS TAB */}
            {tab === 'events' && !selectedEvent && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {events.length === 0 ? (
                        <div className="col-span-full p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                            <Camera className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No events yet</p>
                            <p className="text-xs text-slate-400 mt-1">Create your first event to start uploading watermarked photos.</p>
                            <button onClick={() => setShowCreateEvent(true)}
                                className="mt-4 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-wider">
                                Create Event
                            </button>
                        </div>
                    ) : events.map(ev => (
                        <div key={ev.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col">
                            <div className="h-40 bg-slate-100 dark:bg-slate-800 relative">
                                {ev.coverPhotoUrl ? (
                                    <img src={ev.coverPhotoUrl} alt={ev.title} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300"><Camera className="w-10 h-10" /></div>
                                )}
                                <span className={`absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                    ev.status === 'published' ? 'bg-emerald-600 text-white' : 'bg-slate-800/80 text-white'
                                }`}>{ev.status}</span>
                                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-white/90 text-slate-800">
                                    {ev.visibility === 'code' ? `Code: ${ev.accessCode}` : ev.visibility}
                                </span>
                            </div>
                            <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                                <div>
                                    <h3 className="font-black text-slate-900 dark:text-white">{ev.title}</h3>
                                    <p className="text-xs text-slate-500">{ev.eventDate || 'No date'} {ev.venue ? `· ${ev.venue}` : ''}</p>
                                    <p className="text-xs font-bold text-indigo-600 mt-1">
                                        {fmt(ev.pricePerPhoto)} / photo
                                        {ev.bundleSize && ev.bundlePrice != null ? ` · ${ev.bundleSize} for ${fmt(ev.bundlePrice)}` : ''}
                                    </p>
                                    {ev.originalsDeleteAfter && (() => {
                                        const daysLeft = Math.ceil((new Date(ev.originalsDeleteAfter).getTime() - Date.now()) / 86400000);
                                        const graceDays = settings.gracePeriodDays ?? 2;
                                        if (daysLeft <= 0) {
                                            return (
                                                <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                                                    <Clock className="w-3 h-3" /> Expired · pending auto-cleanup
                                                </span>
                                            );
                                        }
                                        if (daysLeft <= graceDays) {
                                            return (
                                                <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold">
                                                    <Clock className="w-3 h-3" /> Grace period · auto-deletes in {daysLeft}d
                                                </span>
                                            );
                                        }
                                        return (
                                            <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                                                <Clock className="w-3 h-3" /> Auto-deletes in {daysLeft}d
                                            </span>
                                        );
                                    })()}
                                </div>
                                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <button onClick={() => setSelectedEvent(ev)}
                                        className="flex-1 py-2 rounded-xl bg-indigo-600 text-white text-[11px] font-black uppercase">
                                        Manage Photos
                                    </button>
                                    <button onClick={() => {
                                        const studio = photographer.businessName || photographer.displayName;
                                        const codePart = ev.visibility === 'code' && ev.accessCode ? ` Access Code: ${ev.accessCode}.` : '';
                                        const text = encodeURIComponent(`Your photos from "${ev.title}" by ${studio} are live! Snap a private selfie to find your shots & download clean HD copies via M-Pesa: ${getShareUrl(ev.slug)}${codePart}`);
                                        window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
                                    }} title="Share Event Gallery on WhatsApp"
                                        className="p-2 rounded-xl bg-green-50 hover:bg-green-100 text-green-700">
                                        <MessageCircle className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => copyLink(ev.slug)} title="Copy gallery link"
                                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                        {copiedSlug === ev.slug ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                    </button>
                                    <button onClick={() => setQrEvent(ev)} title="Show QR Code"
                                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                        <QrCode className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => photoMarketplaceService.printEventQrPoster(ev, photographer)} title="Print / Download A4 Event QR Poster"
                                        className="px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                                        Poster
                                    </button>
                                    <button
                                        disabled={archivingEventId === ev.id}
                                        onClick={() => handleArchiveEventToVault(ev)}
                                        title="Permanently copy this event's photos to your Studio Cloud Vault before auto-delete"
                                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase disabled:opacity-50"
                                    >
                                        <Cloud className="w-3.5 h-3.5" />
                                        {archivingEventId === ev.id ? 'Saving...' : 'Vault'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* SELECTED EVENT MANAGER */}
            {tab === 'events' && selectedEvent && (
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-3">
                            <button onClick={() => setSelectedEvent(null)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <div>
                                <h2 className="text-lg font-black text-slate-900 dark:text-white">{selectedEvent.title}</h2>
                                <p className="text-xs text-slate-500">
                                    {fmt(selectedEvent.pricePerPhoto)} / photo
                                    {selectedEvent.visibility === 'code' && selectedEvent.accessCode ? ` · Event Code: ${selectedEvent.accessCode}` : ''}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button onClick={() => {
                                const studio = photographer.businessName || photographer.displayName;
                                const codePart = selectedEvent.visibility === 'code' && selectedEvent.accessCode ? ` Access Code: ${selectedEvent.accessCode}.` : '';
                                const text = encodeURIComponent(`Your photos from "${selectedEvent.title}" by ${studio} are live! Snap a private selfie to find your shots & download clean HD copies via M-Pesa: ${getShareUrl(selectedEvent.slug)}${codePart}`);
                                window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
                            }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold">
                                <MessageCircle className="w-4 h-4" /> WhatsApp
                            </button>
                            <button onClick={() => copyLink(selectedEvent.slug)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                {copiedSlug === selectedEvent.slug ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                {copiedSlug === selectedEvent.slug ? 'Copied' : 'Copy Link'}
                            </button>
                            <button onClick={() => setQrEvent(selectedEvent)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                <QrCode className="w-4 h-4" /> QR Code
                            </button>
                            <button onClick={() => photoMarketplaceService.printEventQrPoster(selectedEvent, photographer)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black">
                                <Download className="w-4 h-4" /> QR Poster (PDF)
                            </button>
                            <a href={getShareUrl(selectedEvent.slug)} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                <ExternalLink className="w-4 h-4" /> Preview
                            </a>
                            <button
                                disabled={Boolean(indexingProgress) || eventPhotos.length === 0}
                                onClick={async () => {
                                    setIndexingProgress('Loading face AI...');
                                    let indexed = 0;
                                    try {
                                        await faceSearchService.warmup();
                                        for (let i = 0; i < eventPhotos.length; i++) {
                                            setIndexingProgress(`Indexing faces ${i + 1}/${eventPhotos.length}...`);
                                            const descs = await faceSearchService.extractFaceDescriptors(eventPhotos[i].previewUrl).catch(() => []);
                                            await photoMarketplaceService.savePhotoFaceDescriptors(eventPhotos[i].id, descs);
                                            if (descs.length > 0) indexed++;
                                        }
                                        flash('ok', `Face indexing complete! Detected faces in ${indexed} of ${eventPhotos.length} photos for Selfie Search.`);
                                    } catch (err: any) {
                                        flash('err', err?.message || 'Face indexing failed.');
                                    } finally {
                                        setIndexingProgress(null);
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-black disabled:opacity-50"
                            >
                                <ScanFace className="w-4 h-4" /> {indexingProgress || 'Index Faces'}
                            </button>
                            <button onClick={() => handleTogglePublish(selectedEvent)}
                                className={`px-4 py-2 rounded-xl text-xs font-black uppercase text-white ${
                                    selectedEvent.status === 'published' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                                }`}>
                                {selectedEvent.status === 'published' ? 'Close Gallery' : 'Publish Gallery'}
                            </button>
                        </div>
                    </div>

                    {/* Upload Bar */}
                    <div className="p-5 rounded-3xl bg-indigo-50/70 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 flex flex-wrap items-center gap-4">
                        <div className="flex-1 min-w-[200px]">
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Album / Group Label (optional)</label>
                            <input className="form-input w-full rounded-xl text-sm" placeholder="e.g. Grade 8, Cake Cutting, VIP Table"
                                value={albumInput} onChange={e => setAlbumInput(e.target.value)} />
                        </div>
                        <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg">
                            <Upload className="w-4 h-4" />
                            {uploadProgress || 'Upload Photos'}
                            <input type="file" multiple accept="image/*" className="hidden" disabled={Boolean(uploadProgress)} onChange={handlePhotoFiles} />
                        </label>
                    </div>

                    {/* Photos Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {eventPhotos.map(ph => (
                            <div key={ph.id} className={`rounded-2xl overflow-hidden border bg-white dark:bg-slate-900 ${ph.isHidden ? 'opacity-50 border-rose-300' : 'border-slate-200 dark:border-slate-800'}`}>
                                <div className="aspect-square bg-slate-100 relative">
                                    <img src={ph.previewUrl} alt={ph.caption || 'Event photo'} className="w-full h-full object-cover" />
                                    {ph.album && (
                                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold">{ph.album}</span>
                                    )}
                                </div>
                                <div className="p-2 flex items-center justify-between">
                                    <button onClick={async () => {
                                        await photoMarketplaceService.setPhotoHidden(ph.id, !ph.isHidden);
                                        setEventPhotos(prev => prev.map(x => (x.id === ph.id ? { ...x, isHidden: !ph.isHidden } : x)));
                                    }} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600" title={ph.isHidden ? 'Show photo' : 'Hide photo'}>
                                        {ph.isHidden ? <EyeOff className="w-4 h-4 text-rose-500" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                    <button onClick={async () => {
                                        if (!window.confirm('Delete this photo permanently?')) return;
                                        await photoMarketplaceService.deletePhoto(ph);
                                        setEventPhotos(prev => prev.filter(x => x.id !== ph.id));
                                    }} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600" title="Delete photo">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* SALES TAB */}
            {tab === 'sales' && (
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
                    {orders.length === 0 ? (
                        <p className="text-sm text-slate-400">No photo sales yet.</p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Order Ref</th><th>Buyer</th><th>Photos</th><th>Gross</th><th>Commission</th><th>Your Earning</th><th>Status</th><th>Date</th>
                            </tr></thead>
                            <tbody>
                                {orders.map(o => (
                                    <tr key={o.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2.5 font-mono text-xs font-bold">{o.orderRef}</td>
                                        <td>{o.buyerPhone}</td>
                                        <td>{o.photoCount} ({o.pricingMode})</td>
                                        <td>{fmt(o.grossAmount)}</td>
                                        <td className="text-slate-500">{fmt(o.platformCommission)} ({o.commissionPctApplied}%)</td>
                                        <td className="font-black text-emerald-600">{fmt(o.photographerEarning)}</td>
                                        <td><span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-black uppercase">{o.status}</span></td>
                                        <td className="text-xs text-slate-400">{o.createdAt ? new Date(o.createdAt).toLocaleString() : ''}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* WITHDRAWALS TAB */}
            {tab === 'withdrawals' && (
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 overflow-x-auto">
                    {withdrawals.length === 0 ? (
                        <p className="text-sm text-slate-400">No withdrawals requested yet.</p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400">
                                <th className="py-2">Date</th><th>Gross</th><th>Transfer Charge</th><th>Net to M-Pesa</th><th>Phone</th><th>Status</th><th>Ref</th>
                            </tr></thead>
                            <tbody>
                                {withdrawals.map(w => (
                                    <tr key={w.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="py-2.5 text-xs">{w.requestedAt ? new Date(w.requestedAt).toLocaleString() : ''}</td>
                                        <td>{fmt(w.grossAmount)}</td>
                                        <td className="text-slate-500">{fmt(w.transferFee)}</td>
                                        <td className="font-black text-emerald-600">{fmt(w.netAmount)}</td>
                                        <td>{w.mpesaPhoneNumber}</td>
                                        <td><span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-black uppercase">{w.status}</span></td>
                                        <td className="text-xs font-mono text-slate-400">{w.providerReference || w.failureReason || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* CREATE EVENT MODAL */}
            {showCreateEvent && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowCreateEvent(false)}>
                    <form onSubmit={handleCreateEvent} onClick={e => e.stopPropagation()}
                        className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                        <h2 className="text-lg font-black">Create Photo Event</h2>
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Event Title *</label>
                            <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. St. Mary's Graduation 2026"
                                value={evForm.title} onChange={e => setEvForm({ ...evForm, title: e.target.value })} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Event Type</label>
                                <select className="form-select w-full rounded-xl text-sm" value={evForm.eventType}
                                    onChange={e => setEvForm({ ...evForm, eventType: e.target.value })}>
                                    {EVENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Event Date</label>
                                <input type="date" className="form-input w-full rounded-xl text-sm" value={evForm.eventDate}
                                    onChange={e => setEvForm({ ...evForm, eventDate: e.target.value })} />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Venue</label>
                                <input className="form-input w-full rounded-xl text-sm" placeholder="Nairobi / Nakuru"
                                    value={evForm.venue} onChange={e => setEvForm({ ...evForm, venue: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Privacy Mode</label>
                                <select className="form-select w-full rounded-xl text-sm" value={evForm.visibility}
                                    onChange={e => setEvForm({ ...evForm, visibility: e.target.value as PhotoEvent['visibility'] })}>
                                    <option value="public">Public (anyone with link)</option>
                                    <option value="code">Event Code (guests enter code)</option>
                                    <option value="private">Private (hidden)</option>
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Price per Photo (KES) *</label>
                                <input type="number" min={0} required className="form-input w-full rounded-xl text-sm"
                                    value={evForm.pricePerPhoto} onChange={e => setEvForm({ ...evForm, pricePerPhoto: Number(e.target.value) })} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Full Album Price (optional)</label>
                                <input type="number" min={0} className="form-input w-full rounded-xl text-sm" placeholder="e.g. 2000"
                                    value={evForm.fullAlbumPrice} onChange={e => setEvForm({ ...evForm, fullAlbumPrice: e.target.value })} />
                            </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs font-bold">
                            <input type="checkbox" checked={evForm.useBundle} onChange={e => setEvForm({ ...evForm, useBundle: e.target.checked })} />
                            Offer a bundle discount
                        </label>
                        {evForm.useBundle && (
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Bundle Size (photos)</label>
                                    <input type="number" min={2} className="form-input w-full rounded-xl text-sm"
                                        value={evForm.bundleSize} onChange={e => setEvForm({ ...evForm, bundleSize: Number(e.target.value) })} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Bundle Price (KES)</label>
                                    <input type="number" min={0} className="form-input w-full rounded-xl text-sm"
                                        value={evForm.bundlePrice} onChange={e => setEvForm({ ...evForm, bundlePrice: Number(e.target.value) })} />
                                </div>
                            </div>
                        )}
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setShowCreateEvent(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={creatingEvent} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                {creatingEvent ? 'Creating...' : 'Create Event'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* QR CODE MODAL */}
            {qrEvent && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setQrEvent(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 text-center space-y-4" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-black">{qrEvent.title}</h3>
                        <p className="text-xs text-slate-500">Guests scan this QR code to browse and buy their photos.</p>
                        <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(getShareUrl(qrEvent.slug))}`}
                            alt="Event QR Code"
                            className="mx-auto rounded-2xl border p-2 bg-white"
                        />
                        {qrEvent.visibility === 'code' && qrEvent.accessCode && (
                            <div className="p-3 rounded-xl bg-amber-50 text-amber-900 text-xs font-black">
                                Event Code: <span className="text-base tracking-widest ml-1">{qrEvent.accessCode}</span>
                            </div>
                        )}
                        <p className="text-[11px] font-mono break-all text-slate-500">{getShareUrl(qrEvent.slug)}</p>
                        <button onClick={() => setQrEvent(null)} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Done</button>
                    </div>
                </div>
            )}

            {/* WITHDRAWAL MODAL */}
            {showWithdraw && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowWithdraw(false)}>
                    <form onSubmit={handleRequestWithdrawal} onClick={e => e.stopPropagation()}
                        className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4">
                        <h3 className="text-lg font-black">Withdraw to M-Pesa</h3>
                        <p className="text-xs text-slate-500">
                            Available: <b>{fmt(photographer.availableBalance)}</b> · Destination: <b>{photographer.mpesaPhoneNumber || photographer.phoneNumber}</b>
                        </p>
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Amount (KES)</label>
                            <input type="number" min={settings.minWithdrawal} max={photographer.availableBalance || undefined}
                                className="form-input w-full rounded-xl text-sm" value={withdrawAmount}
                                onChange={e => setWithdrawAmount(Number(e.target.value))} />
                        </div>
                        {withdrawPreview && (
                            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1 text-xs">
                                <div className="flex justify-between"><span>Withdrawal amount</span><b>{fmt(withdrawPreview.grossAmount)}</b></div>
                                <div className="flex justify-between text-rose-600"><span>NCBA transfer charge</span><b>-{fmt(withdrawPreview.transferFee)}</b></div>
                                <div className="flex justify-between text-sm font-black pt-1 border-t border-slate-200 dark:border-slate-700">
                                    <span>You receive on M-Pesa</span><span className="text-emerald-600">{fmt(withdrawPreview.netAmount)}</span>
                                </div>
                            </div>
                        )}
                        {photographer.verificationStatus !== 'verified' && settings.requireIdVerification && (
                            <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl flex items-center gap-2">
                                <Clock className="w-4 h-4 shrink-0" /> Your profile is awaiting Super Admin verification before withdrawals are enabled.
                            </p>
                        )}
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setShowWithdraw(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={requestingWithdraw} className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase disabled:opacity-60">
                                {requestingWithdraw ? 'Requesting...' : 'Confirm Withdrawal'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* INSTALL APP GUIDE MODAL (fallback when browser doesn't fire beforeinstallprompt) */}
            {showInstallHelp && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowInstallHelp(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Smartphone className="w-5 h-5 text-indigo-600" />
                                <h3 className="text-base font-black">Install Photo Studio App</h3>
                            </div>
                            <button onClick={() => setShowInstallHelp(false)}><X className="w-5 h-5" /></button>
                        </div>
                        <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal pl-4">
                            <li><b>Android (Chrome):</b> Tap the <b>⋮</b> menu at the top-right and select <b>Install app</b> or <b>Add to Home screen</b>.</li>
                            <li><b>iPhone (Safari):</b> Tap the <b>Share</b> button at the bottom, then choose <b>Add to Home Screen</b>.</li>
                        </ol>
                        <button onClick={() => setShowInstallHelp(false)} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Got It</button>
                    </div>
                </div>
            )}

            </div>
            </div>

            {/* Android-Style Fixed Bottom Navigation Bar (Mobile, role-gated) */}
            {(() => {
                const studioSubTabs: StudioTabKey[] = ['vault', 'sms', 'team', 'branding', 'prints', 'packages'];
                const firstStudioTab = studioSubTabs.find(t => !staffContext || staffContext.allowedTabs.includes(t));
                const navItems = ([
                    { key: 'dashboard' as StudioTabKey | 'dashboard', target: 'dashboard' as StudioTabKey | 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
                    { key: 'events' as StudioTabKey | 'dashboard', target: 'events' as StudioTabKey | 'dashboard', label: 'Events', icon: Camera, show: !staffContext || staffContext.allowedTabs.includes('events') },
                    { key: 'vault' as StudioTabKey | 'dashboard', target: (firstStudioTab || 'vault') as StudioTabKey | 'dashboard', label: 'Vault', icon: Cloud, show: Boolean(firstStudioTab) },
                    { key: 'bookings' as StudioTabKey | 'dashboard', target: 'bookings' as StudioTabKey | 'dashboard', label: 'Bookings', icon: Calendar, show: !staffContext || staffContext.allowedTabs.includes('bookings') },
                    { key: 'sales' as StudioTabKey | 'dashboard', target: 'sales' as StudioTabKey | 'dashboard', label: 'Wallet', icon: Wallet, show: staffContext?.canViewSales ?? true },
                ]).filter(i => i.show);
                return (
                    <nav
                        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-2 pt-1.5 flex gap-1 shadow-2xl"
                        style={{
                            paddingBottom: isStandaloneApp ? 'max(env(safe-area-inset-bottom, 0px), 24px)' : 'max(env(safe-area-inset-bottom, 0px), 8px)',
                        }}
                    >
                        {navItems.map(item => {
                            const Icon = item.icon;
                            const active = tab === item.key || (item.key === 'vault' && studioSubTabs.includes(tab as StudioTabKey)) || (item.key === 'sales' && tab === 'withdrawals');
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => { setTab(item.target); if (item.target !== 'events') setSelectedEvent(null); }}
                                    className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl transition-all ${
                                        active ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 font-black' : 'text-slate-500 font-semibold'
                                    }`}
                                >
                                    <Icon className="w-5 h-5" />
                                    <span className="text-[10px] mt-0.5">{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                );
            })()}
        </div>
    );
};

export default PhotographerDashboard;
