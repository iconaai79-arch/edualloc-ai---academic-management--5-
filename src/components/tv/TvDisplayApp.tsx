import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    Bus,
    Calendar,
    Camera,
    ChevronLeft,
    ChevronRight,
    Clock,
    Megaphone,
    Pause,
    Play,
    QrCode,
    RefreshCw,
    Settings,
    Tv,
    Unlink,
    UserCheck,
    Users,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react';
import {
    buildDemoTvFeed,
    buildTvPairingUrl,
    clampDwellSeconds,
    DEFAULT_TV_PLAYLIST,
    findCurrentAndNextSlots,
    generateTvPairingCode,
    getNextSlideIndex,
    resolveTvKeyAction,
    sanitizePlaylist,
    type TvDeviceConfig,
    type TvFeedPayload,
    type TvSlideId,
} from '../../utils/tvDisplayUtils';

const STORAGE_DEVICE_KEY = 'eduai_tv_device_v1';
const STORAGE_CACHE_KEY = 'eduai_tv_feed_cache_v1';
const STORAGE_PAIR_ID_KEY = 'eduai_tv_hardware_id_v1';
const PORTAL_ORIGIN = 'https://portal.eduai.co.ke';

const SLIDE_META: Record<TvSlideId, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
    overview: { label: 'Overview', icon: Tv },
    timetable: { label: 'Timetable', icon: Calendar },
    attendance: { label: 'Attendance', icon: UserCheck },
    transport: { label: 'Transport', icon: Bus },
    notices: { label: 'Notices', icon: Megaphone },
    photos: { label: 'Event Photos', icon: Camera },
};

const apiBase = () => {
    if (typeof window === 'undefined') return PORTAL_ORIGIN;
    const { protocol, hostname } = window.location;
    if (protocol === 'file:' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local')) {
        // When running inside a packaged webOS .ipk or Android TV .apk, hit production portal API
        return PORTAL_ORIGIN;
    }
    return window.location.origin;
};

interface TvDisplayAppProps {
    initialDemo?: boolean;
}

export const TvDisplayApp: React.FC<TvDisplayAppProps> = ({ initialDemo = false }) => {
    const [deviceId] = useState<string>(() => {
        try {
            const existing = localStorage.getItem(STORAGE_PAIR_ID_KEY);
            if (existing) return existing;
            const created = `tv_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
            localStorage.setItem(STORAGE_PAIR_ID_KEY, created);
            return created;
        } catch {
            return `tv_${Date.now().toString(36)}`;
        }
    });

    const [deviceConfig, setDeviceConfig] = useState<(TvDeviceConfig & { token?: string }) | null>(() => {
        try {
            const raw = localStorage.getItem(STORAGE_DEVICE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    const [demoMode, setDemoMode] = useState<boolean>(initialDemo);
    const [pairingCode, setPairingCode] = useState<string>('');
    const [pairingStatus, setPairingStatus] = useState<'loading' | 'ready' | 'offline'>('loading');

    const [feed, setFeed] = useState<TvFeedPayload | null>(() => {
        try {
            const cached = localStorage.getItem(STORAGE_CACHE_KEY);
            return cached ? JSON.parse(cached) : null;
        } catch {
            return null;
        }
    });
    const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [lastSyncError, setLastSyncError] = useState<boolean>(false);

    const [playlist, setPlaylist] = useState<TvSlideId[]>(() => sanitizePlaylist(deviceConfig?.playlist || DEFAULT_TV_PLAYLIST));
    const [dwellSeconds, setDwellSeconds] = useState<number>(() => clampDwellSeconds(deviceConfig?.dwellSeconds || 15));
    const [slideIndex, setSlideIndex] = useState<number>(0);
    const [photoIndex, setPhotoIndex] = useState<number>(0);
    const [paused, setPaused] = useState<boolean>(false);
    const [showSettings, setShowSettings] = useState<boolean>(false);
    const [progressPct, setProgressPct] = useState<number>(0);
    const [now, setNow] = useState<Date>(() => new Date());

    const activeSlide: TvSlideId = playlist[slideIndex % Math.max(1, playlist.length)] || 'overview';
    const progressRef = useRef<number>(0);

    // Keep screen awake on TVs/browsers supporting Wake Lock API
    useEffect(() => {
        let wakeLock: any = null;
        const acquire = async () => {
            try {
                if ('wakeLock' in navigator) {
                    wakeLock = await (navigator as any).wakeLock.request('screen');
                }
            } catch {
                // Ignore if unsupported or denied
            }
        };
        acquire();
        const onVis = () => {
            if (document.visibilityState === 'visible') acquire();
        };
        document.addEventListener('visibilitychange', onVis);
        return () => {
            document.removeEventListener('visibilitychange', onVis);
            wakeLock?.release?.().catch?.(() => {});
        };
    }, []);

    // Live clock every second
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);

    // Online/offline listeners
    useEffect(() => {
        const onUp = () => setIsOnline(true);
        const onDown = () => setIsOnline(false);
        window.addEventListener('online', onUp);
        window.addEventListener('offline', onDown);
        return () => {
            window.removeEventListener('online', onUp);
            window.removeEventListener('offline', onDown);
        };
    }, []);

    // Request a pairing code when unpaired
    const requestPairingCode = useCallback(async () => {
        setPairingStatus('loading');
        try {
            const res = await fetch(`${apiBase()}/api/tv-display?action=pair_request`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deviceId, deviceName: 'EduAI Smart TV' }),
            });
            if (!res.ok) throw new Error('Pairing request failed');
            const data = await res.json();
            setPairingCode(String(data.code || generateTvPairingCode()));
            setPairingStatus('ready');
        } catch {
            // Still display a local fallback code so the TV stays useful offline
            setPairingCode(prev => prev || generateTvPairingCode());
            setPairingStatus('offline');
        }
    }, [deviceId]);

    useEffect(() => {
        if (deviceConfig || demoMode) return;
        requestPairingCode();
    }, [deviceConfig, demoMode, requestPairingCode]);

    // Poll for admin pairing approval
    useEffect(() => {
        if (deviceConfig || demoMode || pairingStatus !== 'ready') return;
        const interval = setInterval(async () => {
            try {
                const res = await fetch(`${apiBase()}/api/tv-display?action=pair_status&deviceId=${encodeURIComponent(deviceId)}`);
                if (!res.ok) return;
                const data = await res.json();
                if (data.paired && data.device) {
                    const nextCfg = { ...data.device, token: data.token };
                    setDeviceConfig(nextCfg);
                    setPlaylist(sanitizePlaylist(nextCfg.playlist));
                    setDwellSeconds(clampDwellSeconds(nextCfg.dwellSeconds));
                    try { localStorage.setItem(STORAGE_DEVICE_KEY, JSON.stringify(nextCfg)); } catch {}
                }
            } catch {
                // Retry next tick
            }
        }, 4000);
        return () => clearInterval(interval);
    }, [deviceConfig, demoMode, pairingStatus, deviceId]);

    // Fetch live TV feed
    const fetchFeed = useCallback(async () => {
        if (demoMode) {
            setFeed(buildDemoTvFeed());
            setLastSyncError(false);
            return;
        }
        if (!deviceConfig) return;
        try {
            const qs = new URLSearchParams({
                action: 'feed',
                deviceId: deviceConfig.deviceId,
                ...(deviceConfig.token ? { token: deviceConfig.token } : {}),
            });
            const res = await fetch(`${apiBase()}/api/tv-display?${qs.toString()}`);
            if (res.status === 404 || res.status === 401) {
                // Device unpaired from admin portal
                setDeviceConfig(null);
                try { localStorage.removeItem(STORAGE_DEVICE_KEY); } catch {}
                return;
            }
            if (!res.ok) throw new Error('Feed fetch failed');
            const data: any = await res.json();
            setFeed(data);
            setLastSyncError(false);
            if (Array.isArray(data.playlist)) setPlaylist(sanitizePlaylist(data.playlist));
            if (data.dwellSeconds) setDwellSeconds(clampDwellSeconds(data.dwellSeconds));
            try { localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(data)); } catch {}
        } catch {
            setLastSyncError(true);
        }
    }, [demoMode, deviceConfig]);

    useEffect(() => {
        if (!deviceConfig && !demoMode) return;
        fetchFeed();
        const interval = setInterval(fetchFeed, 30000);
        return () => clearInterval(interval);
    }, [deviceConfig, demoMode, fetchFeed]);

    // Auto-rotation progress bar & slide switching
    useEffect(() => {
        if ((!deviceConfig && !demoMode) || paused || showSettings || feed?.alert) {
            return;
        }
        progressRef.current = 0;
        setProgressPct(0);
        const stepMs = 200;
        const totalMs = dwellSeconds * 1000;
        const timer = setInterval(() => {
            progressRef.current += stepMs;
            const pct = Math.min(100, (progressRef.current / totalMs) * 100);
            setProgressPct(pct);
            if (progressRef.current >= totalMs) {
                progressRef.current = 0;
                setSlideIndex(prev => getNextSlideIndex(prev, playlist.length, 1));
            }
        }, stepMs);
        return () => clearInterval(timer);
    }, [deviceConfig, demoMode, paused, showSettings, dwellSeconds, playlist.length, slideIndex, feed?.alert]);

    // Rotate photos when on Event Photos slide
    useEffect(() => {
        if (activeSlide !== 'photos' || !feed?.photos?.length || paused) return;
        const id = setInterval(() => {
            setPhotoIndex(prev => getNextSlideIndex(prev, feed.photos.length, 1));
        }, 5000);
        return () => clearInterval(id);
    }, [activeSlide, feed?.photos?.length, paused]);

    // Keyboard, Android TV D-pad, and LG webOS Magic Remote controls
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const action = resolveTvKeyAction({ key: e.key, keyCode: e.keyCode });
            if (action === 'none') return;

            if (action === 'back') {
                if (showSettings) {
                    e.preventDefault();
                    setShowSettings(false);
                }
                return;
            }
            if (action === 'menu') {
                e.preventDefault();
                setShowSettings(v => !v);
                return;
            }
            if (action === 'reload') {
                e.preventDefault();
                if (deviceConfig || demoMode) fetchFeed();
                else requestPairingCode();
                return;
            }
            if (!deviceConfig && !demoMode) return;
            if (showSettings) return;

            if (action === 'right') {
                e.preventDefault();
                setSlideIndex(prev => getNextSlideIndex(prev, playlist.length, 1));
            } else if (action === 'left') {
                e.preventDefault();
                setSlideIndex(prev => getNextSlideIndex(prev, playlist.length, -1));
            } else if (action === 'pause_toggle') {
                e.preventDefault();
                setPaused(v => !v);
            } else if (action === 'ok') {
                e.preventDefault();
                setShowSettings(true);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [deviceConfig, demoMode, showSettings, playlist.length, fetchFeed, requestPairingCode]);

    const handleDisconnect = () => {
        setDeviceConfig(null);
        setDemoMode(false);
        setShowSettings(false);
        setFeed(null);
        try {
            localStorage.removeItem(STORAGE_DEVICE_KEY);
            localStorage.removeItem(STORAGE_CACHE_KEY);
        } catch {}
    };

    const toggleSlideInPlaylist = (id: TvSlideId) => {
        setPlaylist(prev => {
            const exists = prev.includes(id);
            if (exists && prev.length === 1) return prev; // Keep at least 1 slide
            return exists ? prev.filter(s => s !== id) : [...prev, id];
        });
    };

    const slotInfo = useMemo(() => {
        const mins = now.getHours() * 60 + now.getMinutes();
        return findCurrentAndNextSlots(feed?.timetable || [], mins);
    }, [feed?.timetable, now]);

    const accent = feed?.themeColor || deviceConfig?.themeColor || '#4f46e5';
    const pairingUrl = useMemo(() => buildTvPairingUrl(PORTAL_ORIGIN, pairingCode || 'EDUAI1'), [pairingCode]);
    const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(pairingUrl)}`;

    // ── UNPAIRED / PAIRING SCREEN ──
    if (!deviceConfig && !demoMode) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-8 md:p-14 select-none overflow-hidden relative">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(79,70,229,0.25),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.18),transparent_45%)] pointer-events-none" />

                <header className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-600/90 flex items-center justify-center shadow-lg shadow-indigo-600/30">
                            <Tv className="w-8 h-8" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black tracking-tight">EduAI Smart TV</h1>
                            <p className="text-sm text-slate-400 font-semibold">Digital Signage • Live Timetable • Event Wall • Alerts</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="text-3xl font-mono font-black tabular-nums">{now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}</p>
                        <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">{now.toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                </header>

                <main className="relative grid grid-cols-1 lg:grid-cols-2 gap-12 items-center my-auto py-8 max-w-6xl mx-auto w-full">
                    <div className="space-y-6">
                        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-black uppercase tracking-widest">
                            Step 1 • Pair This Screen
                        </span>
                        <h2 className="text-4xl md:text-5xl font-black leading-tight">
                            Connect this TV to your school or organization in seconds
                        </h2>
                        <p className="text-lg text-slate-300 leading-relaxed">
                            Scan the QR code with your phone or enter this code inside your EduAI portal to start displaying live timetables, notices, transport boards, and event photos.
                        </p>

                        <div className="bg-slate-900/80 border border-slate-700 rounded-3xl p-6 inline-block">
                            <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Pairing Code</p>
                            <p className="text-5xl md:text-6xl font-mono font-black tracking-[0.25em] text-emerald-400">
                                {pairingCode || '••••••'}
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-4 pt-2">
                            <button
                                onClick={() => {
                                    setDemoMode(true);
                                    setFeed(buildDemoTvFeed());
                                }}
                                className="px-7 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 focus:ring-4 focus:ring-indigo-400 text-white font-black uppercase tracking-wider text-sm transition cursor-pointer"
                            >
                                Launch Live Demo Preview
                            </button>
                            <button
                                onClick={requestPairingCode}
                                className="px-6 py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 focus:ring-4 focus:ring-slate-400 text-slate-200 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                            >
                                <RefreshCw className="w-4 h-4" /> New Code
                            </button>
                        </div>
                        {pairingStatus === 'offline' && (
                            <p className="text-xs text-amber-400 font-semibold flex items-center gap-2">
                                <WifiOff className="w-4 h-4" /> Offline — check TV Wi-Fi or press &ldquo;Launch Live Demo Preview&rdquo;.
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col items-center">
                        <div className="bg-white p-5 rounded-3xl shadow-2xl">
                            <img src={qrSrc} alt="Scan to Pair TV" className="w-64 h-64 md:w-72 md:h-72 object-contain" />
                        </div>
                        <p className="mt-5 text-sm text-slate-400 font-semibold flex items-center gap-2">
                            <QrCode className="w-4 h-4 text-indigo-400" /> {pairingUrl}
                        </p>
                    </div>
                </main>

                <footer className="relative flex items-center justify-between text-xs text-slate-500 font-bold">
                    <span>LG webOS &amp; Android TV Compatible • Remote: Arrows / OK / Green=Pause / Red=Refresh / Blue=Menu</span>
                    <span className="inline-flex items-center gap-1.5">
                        {isOnline ? <Wifi className="w-4 h-4 text-emerald-500" /> : <WifiOff className="w-4 h-4 text-rose-500" />}
                        {isOnline ? 'Network Connected' : 'Offline Mode'}
                    </span>
                </footer>
            </div>
        );
    }

    const activeFeed = feed || buildDemoTvFeed();
    const activePhoto = activeFeed.photos.length > 0 ? activeFeed.photos[photoIndex % activeFeed.photos.length] : null;
    const SlideIcon = SLIDE_META[activeSlide].icon;

    return (
        <div className="h-screen w-screen bg-slate-950 text-white flex flex-col overflow-hidden select-none relative">
            {/* Emergency / Priority Alert Full-Screen Override */}
            {activeFeed.alert && (
                <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center text-center p-12 ${
                    activeFeed.alert.severity === 'critical'
                        ? 'bg-rose-950/98'
                        : activeFeed.alert.severity === 'warning'
                            ? 'bg-amber-950/98'
                            : 'bg-sky-950/98'
                }`}>
                    <AlertTriangle className="w-28 h-28 text-amber-400 mb-6 animate-pulse" />
                    <p className="text-sm font-black uppercase tracking-[0.35em] text-amber-300 mb-3">
                        {activeFeed.alert.severity === 'critical' ? 'URGENT BROADCAST' : 'CAMPUS NOTICE'}
                    </p>
                    <h2 className="text-5xl md:text-7xl font-black max-w-5xl leading-tight mb-6">{activeFeed.alert.title}</h2>
                    <p className="text-2xl md:text-3xl text-slate-100 max-w-4xl leading-relaxed">{activeFeed.alert.message}</p>
                    <p className="mt-10 text-sm font-mono text-slate-300">{now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
                </div>
            )}

            {/* Top Bar */}
            <header className="px-8 py-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between shrink-0" style={{ borderTop: `5px solid ${accent}` }}>
                <div className="flex items-center gap-4 min-w-0">
                    {activeFeed.logoUrl ? (
                        <img src={activeFeed.logoUrl} alt="" className="w-12 h-12 rounded-xl object-contain bg-white p-1 shrink-0" />
                    ) : (
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0" style={{ backgroundColor: accent }}>
                            {activeFeed.institutionName.slice(0, 2).toUpperCase()}
                        </div>
                    )}
                    <div className="min-w-0">
                        <h1 className="text-2xl font-black truncate">{activeFeed.institutionName}</h1>
                        <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                            <span className="inline-flex items-center gap-1.5 text-indigo-300 uppercase tracking-wider">
                                <SlideIcon className="w-3.5 h-3.5" /> {SLIDE_META[activeSlide].label}
                            </span>
                            {demoMode && <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">Demo Mode</span>}
                            {paused && <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-black uppercase">Paused</span>}
                            {(lastSyncError || !isOnline) && <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">Cached Offline</span>}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-6">
                    <div className="hidden md:flex items-center gap-2">
                        <button onClick={() => setSlideIndex(prev => getNextSlideIndex(prev, playlist.length, -1))} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 focus:ring-2 focus:ring-indigo-400 cursor-pointer" title="Previous Slide"><ChevronLeft className="w-5 h-5" /></button>
                        <button onClick={() => setPaused(v => !v)} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 focus:ring-2 focus:ring-indigo-400 cursor-pointer" title="Pause / Resume">{paused ? <Play className="w-5 h-5 text-emerald-400" /> : <Pause className="w-5 h-5" />}</button>
                        <button onClick={() => setSlideIndex(prev => getNextSlideIndex(prev, playlist.length, 1))} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 focus:ring-2 focus:ring-indigo-400 cursor-pointer" title="Next Slide"><ChevronRight className="w-5 h-5" /></button>
                        <button onClick={() => setShowSettings(true)} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 focus:ring-2 focus:ring-indigo-400 cursor-pointer" title="TV Settings"><Settings className="w-5 h-5" /></button>
                    </div>
                    <div className="text-right">
                        <p className="text-3xl font-mono font-black tabular-nums leading-none">
                            {now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="text-[11px] uppercase tracking-widest text-slate-400 font-bold mt-1">
                            {now.toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </p>
                    </div>
                </div>
            </header>

            {/* Rotation Progress Bar */}
            <div className="h-1 bg-slate-900 w-full shrink-0">
                <div className="h-full transition-all duration-200" style={{ width: `${paused ? 100 : progressPct}%`, backgroundColor: accent }} />
            </div>

            {/* Slide Body */}
            <main className="flex-1 p-8 overflow-hidden flex flex-col">
                {activeSlide === 'overview' && (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 h-full content-center max-w-7xl mx-auto w-full">
                        {[
                            { label: 'Active Learners', value: activeFeed.stats.activeStudents, icon: Users, color: 'text-indigo-400', bg: 'bg-indigo-500/15 border-indigo-500/30' },
                            { label: 'Present Today', value: activeFeed.stats.presentToday, icon: UserCheck, color: 'text-emerald-400', bg: 'bg-emerald-500/15 border-emerald-500/30' },
                            { label: 'Staff Checked In', value: activeFeed.stats.staffCheckedIn, icon: Clock, color: 'text-sky-400', bg: 'bg-sky-500/15 border-sky-500/30' },
                            { label: 'Active Bus Routes', value: activeFeed.stats.activeRoutes, icon: Bus, color: 'text-amber-400', bg: 'bg-amber-500/15 border-amber-500/30' },
                        ].map(card => {
                            const Icon = card.icon;
                            return (
                                <div key={card.label} className={`rounded-3xl p-8 border ${card.bg} flex flex-col justify-between min-h-[210px]`}>
                                    <Icon className={`w-12 h-12 ${card.color}`} />
                                    <div>
                                        <p className="text-6xl font-black tabular-nums">{card.value.toLocaleString()}</p>
                                        <p className="text-sm uppercase tracking-widest font-black text-slate-300 mt-2">{card.label}</p>
                                    </div>
                                </div>
                            );
                        })}

                        <div className="col-span-2 lg:col-span-4 mt-2 rounded-3xl bg-slate-900/80 border border-slate-800 p-7 flex items-center justify-between gap-6">
                            <div>
                                <p className="text-xs font-black uppercase tracking-widest text-indigo-400">Latest Campus Update</p>
                                <p className="text-2xl font-bold mt-2">{activeFeed.notices[0]?.title || `Welcome to ${activeFeed.institutionName}`}</p>
                                <p className="text-base text-slate-400 mt-1">{activeFeed.notices[0]?.body || 'Live digital signage powered by EduAI Automation.'}</p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-xs uppercase font-black tracking-widest text-slate-400">Next Period In</p>
                                <p className="text-4xl font-mono font-black text-emerald-400 mt-1">
                                    {slotInfo.minutesUntilNext != null ? `${slotInfo.minutesUntilNext}m` : '—'}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {activeSlide === 'timetable' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-full max-w-7xl mx-auto w-full">
                        <section className="flex flex-col min-h-0">
                            <h2 className="text-2xl font-black mb-4 flex items-center gap-3 text-emerald-400">
                                <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" /> In Progress Now
                            </h2>
                            <div className="space-y-4 overflow-hidden">
                                {(slotInfo.current.length > 0 ? slotInfo.current : activeFeed.timetable.slice(0, 3)).slice(0, 4).map(slot => (
                                    <div key={slot.id} className="rounded-3xl bg-slate-900 border border-emerald-500/30 p-6 flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-black uppercase tracking-widest text-emerald-400">{slot.className} {slot.room ? `• ${slot.room}` : ''}</p>
                                            <p className="text-3xl font-black mt-1">{slot.subject}</p>
                                            {slot.teacher && <p className="text-base text-slate-400 font-semibold mt-1">{slot.teacher}</p>}
                                        </div>
                                        <span className="font-mono text-xl font-black text-emerald-300 bg-emerald-500/15 px-4 py-2 rounded-2xl shrink-0">
                                            {slot.startTime}–{slot.endTime}
                                        </span>
                                    </div>
                                ))}
                                {activeFeed.timetable.length === 0 && <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-10 text-xl text-slate-400">No timetable entries scheduled for today.</div>}
                            </div>
                        </section>

                        <section className="flex flex-col min-h-0">
                            <h2 className="text-2xl font-black mb-4 text-indigo-300">
                                Up Next {slotInfo.minutesUntilNext != null ? `• in ${slotInfo.minutesUntilNext} min` : ''}
                            </h2>
                            <div className="space-y-4 overflow-hidden">
                                {(slotInfo.next.length > 0 ? slotInfo.next : activeFeed.timetable.slice(3, 6)).slice(0, 4).map(slot => (
                                    <div key={slot.id} className="rounded-3xl bg-slate-900 border border-slate-800 p-6 flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-xs font-black uppercase tracking-widest text-indigo-400">{slot.className} {slot.room ? `• ${slot.room}` : ''}</p>
                                            <p className="text-3xl font-black mt-1">{slot.subject}</p>
                                            {slot.teacher && <p className="text-base text-slate-400 font-semibold mt-1">{slot.teacher}</p>}
                                        </div>
                                        <span className="font-mono text-xl font-black text-slate-300 bg-slate-800 px-4 py-2 rounded-2xl shrink-0">
                                            {slot.startTime}–{slot.endTime}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>
                )}

                {activeSlide === 'attendance' && (
                    <div className="max-w-6xl mx-auto w-full flex flex-col h-full">
                        <h2 className="text-3xl font-black mb-6 flex items-center gap-3">
                            <UserCheck className="w-8 h-8 text-emerald-400" /> Live Gate &amp; Staff Check-In Feed
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {activeFeed.attendance.slice(0, 8).map(item => (
                                <div key={item.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex items-center justify-between gap-4">
                                    <div>
                                        <p className="text-2xl font-black">{item.personName}</p>
                                        <p className="text-sm text-slate-400 font-semibold mt-0.5">{item.role}</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                                            item.status === 'late' ? 'bg-amber-500/20 text-amber-300' : item.status === 'out' ? 'bg-sky-500/20 text-sky-300' : 'bg-emerald-500/20 text-emerald-300'
                                        }`}>
                                            {item.status === 'late' ? 'Late' : item.status === 'out' ? 'Signed Out' : 'Checked In'}
                                        </span>
                                        <p className="font-mono text-sm text-slate-400 mt-1">{item.timeLabel}</p>
                                    </div>
                                </div>
                            ))}
                            {activeFeed.attendance.length === 0 && (
                                <div className="md:col-span-2 rounded-3xl bg-slate-900/60 border border-slate-800 p-12 text-center text-xl text-slate-400">
                                    Waiting for today&apos;s biometric / gate check-ins...
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSlide === 'transport' && (
                    <div className="max-w-6xl mx-auto w-full flex flex-col h-full">
                        <h2 className="text-3xl font-black mb-6 flex items-center gap-3">
                            <Bus className="w-8 h-8 text-amber-400" /> Transport &amp; Bus Departure Board
                        </h2>
                        <div className="space-y-4">
                            {activeFeed.transport.slice(0, 6).map(route => (
                                <div key={route.id} className="rounded-3xl bg-slate-900 border border-slate-800 p-6 flex items-center justify-between gap-6">
                                    <div>
                                        <p className="text-3xl font-black">{route.routeName}</p>
                                        <p className="text-base text-slate-400 font-semibold mt-1">
                                            {route.vehicle ? <span className="font-mono text-indigo-300 mr-3">{route.vehicle}</span> : null}
                                            {route.note || ''}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-6 shrink-0">
                                        {route.departure && <span className="font-mono text-3xl font-black">{route.departure}</span>}
                                        <span className={`px-5 py-2 rounded-full text-sm font-black uppercase ${
                                            route.status === 'delayed'
                                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                                : route.status === 'boarding'
                                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                        }`}>
                                            {route.status.replace('_', ' ')}
                                        </span>
                                    </div>
                                </div>
                            ))}
                            {activeFeed.transport.length === 0 && (
                                <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-12 text-center text-xl text-slate-400">
                                    No transport routes configured yet.
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSlide === 'notices' && (
                    <div className="max-w-7xl mx-auto w-full flex flex-col h-full justify-center">
                        <h2 className="text-3xl font-black mb-6 flex items-center gap-3">
                            <Megaphone className="w-8 h-8 text-indigo-400" /> Notices &amp; Upcoming Events
                        </h2>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {activeFeed.notices.slice(0, 3).map(n => (
                                <article key={n.id} className="rounded-3xl bg-slate-900 border border-slate-800 p-8 flex flex-col justify-between min-h-[280px]">
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-4">
                                            <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-black uppercase">{n.category || 'Notice'}</span>
                                            <span className="text-xs font-bold text-slate-400">{n.dateLabel}</span>
                                        </div>
                                        <h3 className="text-2xl font-black leading-snug mb-3">{n.title}</h3>
                                        <p className="text-lg text-slate-300 leading-relaxed line-clamp-5">{n.body}</p>
                                    </div>
                                </article>
                            ))}
                            {activeFeed.notices.length === 0 && (
                                <div className="lg:col-span-3 rounded-3xl bg-slate-900/60 border border-slate-800 p-12 text-center text-xl text-slate-400">
                                    No active announcements posted.
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSlide === 'photos' && (
                    <div className="h-full max-w-7xl mx-auto w-full flex items-center justify-center relative rounded-3xl overflow-hidden bg-slate-900 border border-slate-800">
                        {activePhoto ? (
                            <>
                                <img src={activePhoto.url} alt={activePhoto.caption || 'Event'} className="w-full h-full object-contain bg-black" />
                                {(activePhoto.caption || activePhoto.eventName) && (
                                    <div className="absolute bottom-6 left-6 right-6 bg-slate-950/80 backdrop-blur-md rounded-2xl p-5 flex items-center justify-between">
                                        <div>
                                            {activePhoto.eventName && <p className="text-xs font-black uppercase tracking-widest text-indigo-300">{activePhoto.eventName}</p>}
                                            {activePhoto.caption && <p className="text-2xl font-bold mt-1">{activePhoto.caption}</p>}
                                        </div>
                                        {activeFeed.galleryQrUrl && <img src={activeFeed.galleryQrUrl} alt="Event QR" className="w-20 h-20 rounded-xl bg-white p-1" />}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="text-center p-12 space-y-4">
                                <Camera className="w-20 h-20 mx-auto text-indigo-400/70" />
                                <h3 className="text-3xl font-black">Event Photo Live Wall</h3>
                                <p className="text-xl text-slate-400 max-w-xl">
                                    Photos uploaded to your Event Photos Portal appear here automatically with a live Stage QR code for guests.
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </main>

            {/* Bottom Ticker */}
            <footer className="px-8 py-3 bg-slate-900 border-t border-slate-800 flex items-center gap-6 shrink-0">
                <span className="px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest text-white shrink-0" style={{ backgroundColor: accent }}>
                    LIVE
                </span>
                <div className="flex-1 overflow-hidden whitespace-nowrap text-base font-bold text-slate-200">
                    {activeFeed.tickerText || `Welcome to ${activeFeed.institutionName}`}
                </div>
                <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                    {playlist.map((id, idx) => (
                        <button
                            key={id}
                            onClick={() => setSlideIndex(idx)}
                            className={`h-2 rounded-full transition-all cursor-pointer ${idx === slideIndex % playlist.length ? 'w-7' : 'w-2 bg-slate-700'}`}
                            style={idx === slideIndex % playlist.length ? { backgroundColor: accent } : undefined}
                            title={SLIDE_META[id].label}
                        />
                    ))}
                </div>
            </footer>

            {/* Settings Drawer (Blue / Menu / OK key) */}
            {showSettings && (
                <div className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setShowSettings(false)}>
                    <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl p-8 space-y-6 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-2xl font-black">TV Display Settings</h3>
                                <p className="text-xs text-slate-400 font-semibold mt-0.5">Use D-pad / Magic Remote • Green = Pause • Red = Refresh • Blue = Menu</p>
                            </div>
                            <button onClick={() => setShowSettings(false)} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer"><X className="w-6 h-6" /></button>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-black uppercase tracking-widest text-slate-400">Active Screens</p>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {DEFAULT_TV_PLAYLIST.map(id => {
                                    const active = playlist.includes(id);
                                    const Icon = SLIDE_META[id].icon;
                                    return (
                                        <button
                                            key={id}
                                            onClick={() => toggleSlideInPlaylist(id)}
                                            className={`p-3 rounded-2xl border text-left flex items-center gap-2.5 text-sm font-bold cursor-pointer ${
                                                active ? 'bg-indigo-600/25 border-indigo-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'
                                            }`}
                                        >
                                            <Icon className="w-4 h-4" /> {SLIDE_META[id].label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-4">
                            <span className="text-sm font-bold text-slate-300">Seconds per screen</span>
                            <div className="flex items-center gap-2">
                                {[8, 15, 25, 45].map(sec => (
                                    <button
                                        key={sec}
                                        onClick={() => setDwellSeconds(sec)}
                                        className={`px-4 py-2 rounded-xl text-sm font-black cursor-pointer ${dwellSeconds === sec ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                                    >
                                        {sec}s
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                            <button onClick={handleDisconnect} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 text-sm font-bold cursor-pointer">
                                <Unlink className="w-4 h-4" /> {demoMode ? 'Exit Demo' : 'Unpair TV'}
                            </button>
                            <button onClick={() => { fetchFeed(); setShowSettings(false); }} className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black uppercase cursor-pointer">
                                <RefreshCw className="w-4 h-4" /> Sync &amp; Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
