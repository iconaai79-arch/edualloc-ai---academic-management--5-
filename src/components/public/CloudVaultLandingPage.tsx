import React, { useEffect, useState } from 'react';
import {
    Cloud, ShieldCheck, Smartphone, Heart, Lock, Archive, Zap, Check, ArrowRight, Camera, HardDrive, Wallet, Search,
} from 'lucide-react';
import { photoVaultService } from '../../services/photoVaultService';

interface PlanRow {
    id: string;
    code: string;
    name: string;
    description: string;
    quota_gb: number | string;
    monthly_price_kes: number | string;
    annual_price_kes: number | string;
    max_file_size_mb: number | string;
    is_popular: boolean;
}

const FALLBACK_PLANS: PlanRow[] = [
    { id: 'starter', code: 'starter_100gb', name: 'Starter Vault (100 GB)', description: 'Google One pricing, paid with M-Pesa. Perfect for portrait & event photographers.', quota_gb: 100, monthly_price_kes: 300, annual_price_kes: 3000, max_file_size_mb: 200, is_popular: false },
    { id: 'pro', code: 'pro_250gb', name: 'Studio Pro (250 GB)', description: 'Branded client galleries, PIN lock, RAW backup & payment-locked delivery.', quota_gb: 250, monthly_price_kes: 750, annual_price_kes: 7500, max_file_size_mb: 350, is_popular: true },
    { id: 'agency', code: 'agency_1tb', name: 'Agency / Wedding Pro (1 TB)', description: 'For wedding studios delivering full-resolution albums every weekend.', quota_gb: 1000, monthly_price_kes: 2200, annual_price_kes: 22000, max_file_size_mb: 500, is_popular: false },
    { id: 'archive', code: 'archive_2tb', name: 'RAW Archive Vault (2 TB)', description: 'Long-term cold archive for RAW (CR2/NEF/ARW) & 4K video backups.', quota_gb: 2000, monthly_price_kes: 3500, annual_price_kes: 35000, max_file_size_mb: 1024, is_popular: false },
];

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString()}`;

interface Props {
    onRegister?: () => void;
    onLogin?: () => void;
}

export const CloudVaultLandingPage: React.FC<Props> = ({ onRegister, onLogin }) => {
    const [plans, setPlans] = useState<PlanRow[]>(FALLBACK_PLANS);
    const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
    const [lookupPhone, setLookupPhone] = useState('');
    const [lookupPin, setLookupPin] = useState('');
    const [lookupNeedsPin, setLookupNeedsPin] = useState(false);
    const [lookupLoading, setLookupLoading] = useState(false);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [lookupAlbums, setLookupAlbums] = useState<Array<{ id: string; name: string; share_slug: string; file_count: number; created_at: string }>>([]);
    const [lookupOwner, setLookupOwner] = useState<string | null>(null);

    const handleFindPersonalVault = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!lookupPhone.trim()) return;
        setLookupLoading(true);
        setLookupError(null);
        try {
            const res = await photoVaultService.lookupPersonalVault(lookupPhone.trim(), lookupPin.trim());
            if (res.requiresPin) {
                setLookupNeedsPin(true);
                setLookupOwner(res.ownerName || null);
                setLookupAlbums([]);
                return;
            }
            setLookupNeedsPin(false);
            setLookupOwner(res.ownerName || null);
            setLookupAlbums(res.albums || []);
            if (res.albums?.length === 1) {
                window.location.href = `${window.location.origin}/vault/${encodeURIComponent(res.albums[0].share_slug)}`;
            }
        } catch (err: any) {
            setLookupError(err?.message || 'Could not find a Personal Memory Vault for that phone number.');
        } finally {
            setLookupLoading(false);
        }
    };

    useEffect(() => {
        document.title = 'Studio Cloud Vault — 100 GB for KES 300/mo | EduAI Photos';
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(el => {
            el.setAttribute('href', '/photo_studio_icon_192.png');
            if (el.getAttribute('rel')?.includes('icon')) el.setAttribute('type', 'image/png');
        });
        fetch('/api/photo-vault?action=plans')
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (d?.plans?.length) setPlans(d.plans); })
            .catch(() => {});
    }, []);

    const register = () => {
        if (onRegister) onRegister();
        else window.location.href = `${window.location.origin}/?view=register&module=event_photos`;
    };
    const login = () => {
        if (onLogin) onLogin();
        else window.location.href = `${window.location.origin}/?view=photo-login`;
    };

    const features = [
        { icon: Smartphone, title: 'Pay with M-Pesa', text: 'No USD card needed. 1-tap STK Push or auto-renew from your Photo Studio wallet earnings.' },
        { icon: Lock, title: 'Payment-Locked Delivery', text: 'Clients preview the gallery but can only download after paying your balance via M-Pesa.' },
        { icon: Heart, title: 'Client Proofing', text: 'Clients heart their favourite shots so you know exactly what to print and put in the album.' },
        { icon: Archive, title: '1-Click Event Archive', text: 'Event galleries auto-delete after the sales window — save them forever to your Vault in one tap.' },
        { icon: ShieldCheck, title: 'PIN-Protected Galleries', text: 'Branded delivery pages with your logo, phone number and an optional access PIN.' },
        { icon: Zap, title: 'RAW + HD Storage', text: 'Store CR2, NEF, ARW, DNG originals next to the JPEGs you deliver. Fast downloads across Kenya.' },
    ];

    return (
        <div className="min-h-screen bg-slate-950 text-white">
            {/* Nav */}
            <nav className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center"><Cloud className="w-5 h-5" /></div>
                    <span className="font-black tracking-tight">Studio Cloud Vault</span>
                </div>
                <div className="flex items-center gap-2">
                    <a href="#find-vault" className="hidden sm:inline-block px-3 py-2 rounded-xl text-xs font-black uppercase text-emerald-300 hover:text-emerald-200">My Personal Vault</a>
                    <button onClick={login} className="px-4 py-2 rounded-xl text-xs font-black uppercase text-slate-300 hover:text-white">Login</button>
                    <button onClick={register} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-black uppercase">Get Started</button>
                </div>
            </nav>

            {/* Hero */}
            <header className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 grid lg:grid-cols-2 gap-10 items-center">
                <div className="space-y-6">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-black uppercase tracking-widest">
                        <Camera className="w-3.5 h-3.5" /> Built for Kenyan Photographers
                    </span>
                    <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-tight">
                        100 GB cloud storage for <span className="text-emerald-400">KES 300/month</span> — paid with M-Pesa.
                    </h1>
                    <p className="text-slate-300 text-base max-w-xl">
                        Same price as Google One, but made for studios: deliver branded client galleries, lock downloads until the balance is paid, and back up your RAW files forever.
                    </p>
                    <div className="flex flex-wrap gap-3">
                        <button onClick={register} className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black uppercase tracking-wider shadow-lg shadow-emerald-500/20">
                            Start Your Vault <ArrowRight className="w-4 h-4" />
                        </button>
                        {!(typeof window !== 'undefined' && (
                            Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
                            window.matchMedia?.('(display-mode: standalone)')?.matches ||
                            (window.navigator as any)?.standalone === true ||
                            /\bwv\b/i.test(navigator.userAgent || '') ||
                            document.referrer.startsWith('android-app://')
                        )) && (
                            <a
                                href="/downloads/EduAI-Photo-Studio.apk"
                                download="EduAI-Photo-Studio.apk"
                                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-black uppercase tracking-wider"
                            >
                                <img src="/photo_studio_icon_192.png" alt="EduAI Photos" className="w-5 h-5 rounded-md" />
                                Download Android App (.APK)
                            </a>
                        )}
                        <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-sm font-black uppercase tracking-wider">
                            See Pricing
                        </a>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5 text-emerald-400" /> No credit card</span>
                        <span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5 text-emerald-400" /> Cancel anytime</span>
                        <span className="inline-flex items-center gap-1"><Check className="w-3.5 h-3.5 text-emerald-400" /> 14-day grace if you miss a payment</span>
                    </div>
                </div>
                <div className="rounded-3xl bg-gradient-to-br from-indigo-600/30 to-slate-900 border border-white/10 p-6 space-y-4 shadow-2xl">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-widest text-indigo-200">Jane &amp; Mark Wedding</span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">Balance Lock · KES 15,000</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="aspect-square rounded-xl bg-white/10 relative flex items-center justify-center">
                                <Camera className="w-6 h-6 text-white/30" />
                                {i % 3 === 0 && <Heart className="w-4 h-4 text-rose-400 fill-current absolute top-2 right-2" />}
                            </div>
                        ))}
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30">
                        <span className="text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5"><Smartphone className="w-4 h-4" /> Client pays via M-Pesa STK</span>
                        <span className="text-xs font-black text-emerald-300">Downloads unlock instantly</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <HardDrive className="w-3.5 h-3.5" /> 42.6 GB of 100 GB used · 3,812 files
                    </div>
                </div>
            </header>

            {/* Features */}
            <section className="bg-slate-900/60 border-y border-white/5">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-10">
                    <div className="text-center space-y-2">
                        <h2 className="text-3xl font-black">Why studios choose Cloud Vault over Google Drive</h2>
                        <p className="text-slate-400 text-sm">Everything you need to store, deliver and get paid — in one place.</p>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {features.map(f => {
                            const Icon = f.icon;
                            return (
                                <div key={f.title} className="p-5 rounded-3xl bg-slate-950 border border-white/10 space-y-2">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-300 flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                                    <h3 className="font-black">{f.title}</h3>
                                    <p className="text-sm text-slate-400">{f.text}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Pricing */}
            <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-8">
                <div className="text-center space-y-3">
                    <h2 className="text-3xl font-black">Simple pricing in Kenya Shillings</h2>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/10">
                        <button onClick={() => setCycle('monthly')} className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase ${cycle === 'monthly' ? 'bg-white text-slate-900' : 'text-slate-200'}`}>Monthly</button>
                        <button onClick={() => setCycle('annual')} className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase flex items-center gap-1.5 ${cycle === 'annual' ? 'bg-white text-slate-900' : 'text-slate-200'}`}>
                            Annual <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px]">2 Mo Free</span>
                        </button>
                    </div>
                </div>
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {plans.map(p => {
                        const gb = Number(p.quota_gb);
                        const price = Number(cycle === 'annual' ? p.annual_price_kes : p.monthly_price_kes);
                        return (
                            <div key={p.id} className={`rounded-3xl p-6 flex flex-col justify-between gap-5 border ${p.is_popular ? 'bg-indigo-600/15 border-indigo-400 ring-2 ring-indigo-500/30' : 'bg-slate-900 border-white/10'}`}>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-black uppercase tracking-widest text-indigo-300">{p.name}</span>
                                        {p.is_popular && <span className="px-2 py-0.5 rounded-full bg-indigo-500 text-[9px] font-black uppercase">Popular</span>}
                                    </div>
                                    <p className="text-4xl font-black">{gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`}</p>
                                    <p className="text-[11px] font-bold text-indigo-300">
                                        ~{Math.round(gb * 30).toLocaleString()} RAWs or ~{Math.round(gb * 250).toLocaleString()} HD JPEGs
                                    </p>
                                    <p className="text-lg font-black text-emerald-400">{fmt(price)} <span className="text-xs font-normal text-slate-400">/ {cycle === 'annual' ? 'year' : 'month'}</span></p>
                                    <p className="text-sm text-slate-400">{p.description}</p>
                                    <ul className="text-xs text-slate-300 space-y-1.5 pt-3 border-t border-white/10">
                                        <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Up to {Number(p.max_file_size_mb)} MB per file</li>
                                        <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Client galleries &amp; proofing</li>
                                        <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> Payment-locked delivery</li>
                                        <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-400" /> M-Pesa or wallet auto-renew</li>
                                    </ul>
                                </div>
                                <button onClick={register} className={`w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider ${p.is_popular ? 'bg-indigo-500 hover:bg-indigo-400' : 'bg-white/10 hover:bg-white/20'}`}>
                                    Choose {gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Find / Recover Personal Memory Vault (for clients who lost their phone or SMS link) */}
            <section id="find-vault" className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
                <div className="rounded-3xl bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/30 p-6 sm:p-8 space-y-5">
                    <div className="space-y-1.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-widest">
                            <Cloud className="w-3 h-3" /> Personal Memory Vault · KES 150/mo
                        </span>
                        <h2 className="text-xl sm:text-2xl font-black">Lost your link or switched phones? Open your Personal Vault</h2>
                        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                            Enter the M-Pesa phone number you used to activate your 40 GB or 100 GB Personal Memory Vault to access all your backed-up photos and albums.
                        </p>
                    </div>
                    <form onSubmit={handleFindPersonalVault} className="flex flex-wrap items-center gap-2.5">
                        <input
                            type="tel"
                            required
                            placeholder="M-Pesa Phone (e.g. 0712 345 678)"
                            value={lookupPhone}
                            onChange={e => { setLookupPhone(e.target.value); setLookupNeedsPin(false); setLookupError(null); }}
                            className="flex-1 min-w-[220px] px-4 py-3 rounded-xl bg-slate-950 border border-white/15 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
                        />
                        {lookupNeedsPin && (
                            <input
                                type="password"
                                required
                                autoFocus
                                placeholder="Enter Vault PIN"
                                value={lookupPin}
                                onChange={e => setLookupPin(e.target.value)}
                                className="w-44 px-4 py-3 rounded-xl bg-slate-950 border border-emerald-400/60 text-sm font-mono tracking-widest text-white placeholder:text-slate-500 outline-none"
                            />
                        )}
                        <button
                            type="submit"
                            disabled={lookupLoading}
                            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            <Search className="w-4 h-4" />
                            {lookupLoading ? 'Searching...' : lookupNeedsPin ? 'Unlock My Vault' : 'Find My Vault'}
                        </button>
                    </form>
                    {lookupError && (
                        <p className="text-xs font-bold text-rose-400">{lookupError}</p>
                    )}
                    {lookupNeedsPin && !lookupError && (
                        <p className="text-xs font-bold text-emerald-300">
                            Vault found{lookupOwner ? ` for ${lookupOwner}` : ''}! Enter your PIN above to open it.
                        </p>
                    )}
                    {lookupAlbums.length > 1 && (
                        <div className="pt-2 space-y-2">
                            <p className="text-xs font-bold text-emerald-300">Found {lookupAlbums.length} albums{lookupOwner ? ` for ${lookupOwner}` : ''}:</p>
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {lookupAlbums.map(alb => (
                                    <a
                                        key={alb.id}
                                        href={`/vault/${encodeURIComponent(alb.share_slug)}`}
                                        className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/10 hover:border-emerald-400/50 flex items-center justify-between gap-2 transition"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs font-black text-white truncate">{alb.name}</p>
                                            <p className="text-[11px] text-slate-400">{alb.file_count} file{alb.file_count === 1 ? '' : 's'}</p>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </section>

            {/* Included Studio OS Tools Strip */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
                <div className="rounded-3xl bg-gradient-to-br from-indigo-950/80 to-slate-900 border border-indigo-500/20 p-6 sm:p-8 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Included with Every Vault</span>
                            <h2 className="text-xl sm:text-2xl font-black mt-1">Part of the Complete EduAI Photo Studio OS</h2>
                        </div>
                        <button onClick={register} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black uppercase tracking-wider">
                            Open Studio Free
                        </button>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {[
                            { t: '1-Click SMS Gallery Links', d: 'Text your client their Vault link, PIN & unlock fee directly from your Studio SMS wallet.' },
                            { t: 'Team & Role Permissions', d: 'Let editors download RAWs and shooters upload without sharing your owner password.' },
                            { t: 'Production Queue & Payroll', d: 'Track Shooting → Editing → Print handoffs and auto-accrue crew gig pay.' },
                            { t: 'Branded Domain Downloads', d: 'Clients download full-resolution files cleanly from branded links with zero compression.' },
                        ].map(item => (
                            <div key={item.t} className="p-4 rounded-2xl bg-slate-950/60 border border-white/10 space-y-1">
                                <p className="text-xs font-black text-white">{item.t}</p>
                                <p className="text-[11px] text-slate-400">{item.d}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section className="bg-slate-900/60 border-t border-white/5">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid md:grid-cols-3 gap-6">
                    {[
                        { n: '1', icon: Camera, t: 'Create your studio', d: 'Register free as a photographer on EduAI Photos in under 2 minutes.' },
                        { n: '2', icon: Wallet, t: 'Pick a plan', d: 'Pay KES 300 via M-Pesa STK or straight from your photo-sales wallet.' },
                        { n: '3', icon: Cloud, t: 'Upload & deliver', d: 'Upload shoots, share a branded link, and get paid before clients download.' },
                    ].map(s => {
                        const Icon = s.icon;
                        return (
                            <div key={s.n} className="flex gap-4">
                                <div className="w-10 h-10 rounded-full bg-emerald-500 text-slate-950 font-black flex items-center justify-center shrink-0">{s.n}</div>
                                <div className="space-y-1">
                                    <h3 className="font-black flex items-center gap-2"><Icon className="w-4 h-4 text-indigo-300" /> {s.t}</h3>
                                    <p className="text-sm text-slate-400">{s.d}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-16 text-center">
                    <button onClick={register} className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black uppercase tracking-wider">
                        Get 100 GB for KES 300 <ArrowRight className="w-4 h-4" />
                    </button>
                </div>
            </section>

            <footer className="text-center text-[11px] text-slate-500 py-6">
                © {new Date().getFullYear()} EduAI Automation Network · Studio Cloud Vault
            </footer>
        </div>
    );
};

export default CloudVaultLandingPage;
