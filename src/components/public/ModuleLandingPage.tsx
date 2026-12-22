import React, { useEffect, useState } from 'react';
import {
    ArrowLeft, ArrowRight, CheckCircle2, Sparkles, ShieldCheck,
    ChevronDown, CreditCard, BookOpen, Package, GraduationCap,
    Fingerprint, Bus, Check, Zap, Building2, HelpCircle, ExternalLink,
    Users, Award, Car, Stethoscope, Home, ShoppingBag, Sprout,
    Fuel, Wrench, Scale, HardHat, Truck, Compass, Globe, Megaphone, Briefcase,
    Camera, QrCode, Lock, Unlock, Download, Phone, Mail, MessageCircle, X,
    Cloud, Heart, Smartphone, Upload
} from 'lucide-react';
import {
    EDUCATION_MODULES_ORDER,
    ENTERPRISE_MODULES_ORDER,
    MODULE_LANDING_CATALOG,
    ModuleLandingData,
    ModuleSlug,
    SHOWCASE_MODULES_ORDER
} from './moduleLandingCatalog';

interface ModuleLandingPageProps {
    slug: Exclude<ModuleSlug, 'transport'>;
    onBackToShowcase: () => void;
    onSelectModule: (slug: ModuleSlug) => void;
    onLogin: () => void;
    onRegister: (moduleId: string) => void;
    onBookDemo: (moduleSlug: ModuleSlug) => void;
}

const ACCENT_MAP: Record<ModuleLandingData['accentColor'], {
    pill: string;
    btn: string;
    btnLight: string;
    border: string;
    iconBg: string;
    highlight: string;
    softBg: string;
}> = {
    indigo: {
        pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        btn: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/25',
        btnLight: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200',
        border: 'border-indigo-200',
        iconBg: 'bg-indigo-600 text-white',
        highlight: 'text-indigo-600',
        softBg: 'from-indigo-50/80 via-white to-slate-50',
    },
    emerald: {
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        btn: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/25',
        btnLight: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
        border: 'border-emerald-200',
        iconBg: 'bg-emerald-600 text-white',
        highlight: 'text-emerald-600',
        softBg: 'from-emerald-50/80 via-white to-slate-50',
    },
    amber: {
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        btn: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-500/25',
        btnLight: 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200',
        border: 'border-amber-200',
        iconBg: 'bg-amber-600 text-white',
        highlight: 'text-amber-600',
        softBg: 'from-amber-50/80 via-white to-slate-50',
    },
    violet: {
        pill: 'bg-violet-50 text-violet-700 border-violet-200',
        btn: 'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-500/25',
        btnLight: 'bg-violet-50 hover:bg-violet-100 text-violet-700 border-violet-200',
        border: 'border-violet-200',
        iconBg: 'bg-violet-600 text-white',
        highlight: 'text-violet-600',
        softBg: 'from-violet-50/80 via-white to-slate-50',
    },
    sky: {
        pill: 'bg-sky-50 text-sky-700 border-sky-200',
        btn: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-500/25',
        btnLight: 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200',
        border: 'border-sky-200',
        iconBg: 'bg-sky-600 text-white',
        highlight: 'text-sky-600',
        softBg: 'from-sky-50/80 via-white to-slate-50',
    },
    rose: {
        pill: 'bg-rose-50 text-rose-700 border-rose-200',
        btn: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-500/25',
        btnLight: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200',
        border: 'border-rose-200',
        iconBg: 'bg-rose-600 text-white',
        highlight: 'text-rose-600',
        softBg: 'from-rose-50/80 via-white to-slate-50',
    },
};

export const getModuleIcon = (slug: ModuleSlug, className = 'w-5 h-5') => {
    switch (slug) {
        case 'finance': return <CreditCard className={className} />;
        case 'library': return <BookOpen className={className} />;
        case 'inventory': return <Package className={className} />;
        case 'academics': return <GraduationCap className={className} />;
        case 'attendance': return <Fingerprint className={className} />;
        case 'transport': return <Bus className={className} />;
        case 'hr_payroll': return <Briefcase className={className} />;
        case 'parent_portal': return <Users className={className} />;
        case 'alumni': return <Award className={className} />;
        case 'ds': return <Car className={className} />;
        case 'his': return <Stethoscope className={className} />;
        case 'property': return <Home className={className} />;
        case 'retail': return <ShoppingBag className={className} />;
        case 'coop': return <Sprout className={className} />;
        case 'fuel': return <Fuel className={className} />;
        case 'autoservice': return <Wrench className={className} />;
        case 'showroom': return <Car className={className} />;
        case 'legal': return <Scale className={className} />;
        case 'civil': return <HardHat className={className} />;
        case 'logistics': return <Truck className={className} />;
        case 'tourism': return <Compass className={className} />;
        case 'community': return <Globe className={className} />;
        case 'campaign': return <Megaphone className={className} />;
        case 'event_photos': return <Camera className={className} />;
    }
};

const AnimatedModuleHeroCard: React.FC<{ slug: Exclude<ModuleSlug, 'transport'> }> = ({ slug }) => {
    const [tick, setTick] = useState(0);

    useEffect(() => {
        const timer = window.setInterval(() => setTick(t => (t + 1) % 4), 2400);
        return () => window.clearInterval(timer);
    }, []);

    if (slug === 'finance') {
        const feed = [
            { ref: 'TKT9X2M1', student: 'Brian Kiprop • Grade 7', amount: 'KES 18,500', status: 'Auto-Matched' },
            { ref: 'TLB4P8Q2', student: 'Faith Wanjiku • Form 3', amount: 'KES 24,000', status: 'Receipt Stamped' },
            { ref: 'PV-0412', student: 'AI Voucher Scan • Elimu Ltd', amount: 'KES 12,400', status: 'Draft Verified' },
            { ref: 'TMC7K1R9', student: 'Amina Hassan • Grade 5', amount: 'KES 15,200', status: 'SMS Dispatched' },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-indigo-200/80 shadow-xl shadow-indigo-950/5 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs font-black uppercase tracking-wider text-slate-900">Live M-Pesa &amp; AI Voucher Feed</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase">99.9% Auto-Match</span>
                </div>
                <div className="space-y-2.5">
                    {feed.map((item, idx) => (
                        <div
                            key={item.ref}
                            className={`p-3 rounded-2xl border transition-all duration-500 flex items-center justify-between gap-3 ${
                                tick === idx
                                    ? 'bg-indigo-50/90 border-indigo-300 scale-[1.02] shadow-sm'
                                    : 'bg-slate-50/70 border-slate-100'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-black text-slate-900 truncate">{item.student}</p>
                                <p className="text-[10px] font-mono text-slate-500">{item.ref}</p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-xs font-black text-indigo-700">{item.amount}</p>
                                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase text-emerald-700">
                                    <Check className="w-3 h-3" /> {item.status}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="pt-2 flex items-center justify-between text-[11px] font-bold text-slate-500 border-t border-slate-100">
                    <span>Official Kenyan Rubber Stamp • Ready</span>
                    <span className="text-indigo-600 font-black">CPA Trial Balance ✓</span>
                </div>
            </div>
        );
    }

    if (slug === 'library') {
        const books = [
            { isbn: '978-9966-25-104-6', title: 'KLB Mathematics Form 3', holder: 'ADM 2104 • Grace M.', action: 'Issued (14 Days)' },
            { isbn: '978-9966-49-882-1', title: 'The Samaritan (Set Book)', holder: 'ADM 1892 • Kevin O.', action: 'Returned ✓' },
            { isbn: '978-9966-31-410-9', title: 'CBC Integrated Science G7', holder: 'Grade 7 East (42 Copies)', action: 'Bulk Class Set' },
            { isbn: '978-9966-10-552-3', title: 'Kiswahili Kitukuzwe G8', holder: 'ADM 2033 • Mercy K.', action: 'SMS Reminder Sent' },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-emerald-200/80 shadow-xl shadow-emerald-950/5 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                        Barcode Circulation Desk
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase">2-Sec Scan</span>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">Active Barcode Scan</p>
                        <p className="font-mono text-sm font-black text-slate-900 mt-0.5">{books[tick].isbn}</p>
                    </div>
                    <div className="flex gap-0.5 h-8 items-end">
                        {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3].map((w, i) => (
                            <span key={i} className="bg-slate-900 h-full rounded-xs" style={{ width: `${w * 2}px` }} />
                        ))}
                    </div>
                </div>
                <div className="space-y-2">
                    {books.map((b, idx) => (
                        <div
                            key={b.isbn}
                            className={`p-3 rounded-xl border flex items-center justify-between transition-all duration-500 ${
                                tick === idx ? 'bg-white border-emerald-300 shadow-sm scale-[1.01]' : 'bg-slate-50/70 border-slate-100'
                            }`}
                        >
                            <div className="min-w-0">
                                <p className="text-xs font-black text-slate-900 truncate">{b.title}</p>
                                <p className="text-[10px] font-semibold text-slate-500">{b.holder}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase shrink-0">
                                {b.action}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (slug === 'inventory') {
        const items = [
            { name: 'Dry Maize (90kg Bags)', store: 'Kitchen Store', qty: '48 Bags', pct: 76, alert: false },
            { name: 'Photocopy Paper (A4 Reams)', store: 'Stationery', qty: '12 Reams', pct: 22, alert: true },
            { name: 'Cooking Oil (20L Jerricans)', store: 'Kitchen Store', qty: '19 Units', pct: 64, alert: false },
            { name: 'Lab Reagents Pack (KCSE)', store: 'Science Lab', qty: '6 Packs', pct: 18, alert: true },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-amber-200/80 shadow-xl shadow-amber-950/5 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900">Live School Store Bin Cards</span>
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-black uppercase">LPO #408 Approved ✓</span>
                </div>
                <div className="space-y-3">
                    {items.map((it, idx) => (
                        <div
                            key={it.name}
                            className={`p-3 rounded-2xl border transition-all duration-500 ${
                                tick === idx ? 'bg-amber-50/70 border-amber-300 shadow-sm' : 'bg-slate-50/70 border-slate-100'
                            }`}
                        >
                            <div className="flex items-center justify-between text-xs mb-1.5">
                                <span className="font-black text-slate-900">{it.name}</span>
                                <span className={`font-black text-[11px] ${it.alert ? 'text-rose-600' : 'text-emerald-700'}`}>
                                    {it.qty} {it.alert ? '• Low Stock!' : ''}
                                </span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-700 ${it.alert ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                    style={{ width: `${it.pct}%` }}
                                />
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">{it.store}</p>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (slug === 'academics') {
        const slots = [
            { day: 'MON 08:00', subject: 'Mathematics', teacher: 'Mr. Kamau • G8 East', badge: '0 Clashes' },
            { day: 'MON 08:40', subject: 'Chemistry Lab (Double)', teacher: 'Ms. Otieno • Lab 2', badge: 'Room Locked' },
            { day: 'TUE 10:20', subject: 'Integrated Science', teacher: 'Mr. Mutua • G7 West', badge: 'CBC Strand' },
            { day: 'WED 14:00', subject: 'KCSE Broadsheet & Rank', teacher: 'Mean: 9.84 (B+) • 128 Students', badge: 'PDF + SMS ✓' },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-violet-200/80 shadow-xl shadow-violet-950/5 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900">AI Timetable &amp; Broadsheet Engine</span>
                    <span className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 text-[10px] font-black uppercase">Solved in 3.8s</span>
                </div>
                <div className="space-y-2.5">
                    {slots.map((sl, idx) => (
                        <div
                            key={sl.day}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all duration-500 ${
                                tick === idx ? 'bg-violet-50 border-violet-300 shadow-sm scale-[1.01]' : 'bg-slate-50/70 border-slate-100'
                            }`}
                        >
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-wider text-violet-600">{sl.day}</p>
                                <p className="text-xs font-black text-slate-900">{sl.subject}</p>
                                <p className="text-[10px] font-semibold text-slate-500">{sl.teacher}</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-xl bg-white border border-violet-200 text-violet-700 text-[9px] font-black uppercase shrink-0">
                                {sl.badge}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (slug === 'attendance') {
        const scans = [
            { time: '07:12 AM', person: 'Daniel Mwangi • Grade 6', gate: 'Main Gate • Face ID', sms: 'Parent SMS Sent ✓' },
            { time: '07:14 AM', person: 'Tr. Susan Chebet • Staff', gate: 'Admin Block • Fingerprint', sms: 'Payroll Synced ✓' },
            { time: '07:18 AM', person: 'Esther Njoroge • Form 2', gate: 'Main Gate • Face ID', sms: 'Parent SMS Sent ✓' },
            { time: '10:05 AM', person: 'Visitor • KCB Bank Rep', gate: 'Security Kiosk • QR Pass', sms: 'Host Notified ✓' },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-sky-200/80 shadow-xl shadow-sky-950/5 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
                        Live Biometric &amp; Gate Stream
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 text-[10px] font-black uppercase">Dahua / ZKTeco Cloud</span>
                </div>
                <div className="space-y-2.5">
                    {scans.map((sc, idx) => (
                        <div
                            key={sc.person}
                            className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all duration-500 ${
                                tick === idx ? 'bg-sky-50 border-sky-300 shadow-sm scale-[1.01]' : 'bg-slate-50/70 border-slate-100'
                            }`}
                        >
                            <div>
                                <p className="text-xs font-black text-slate-900">{sc.person}</p>
                                <p className="text-[10px] font-semibold text-slate-500">{sc.time} • {sc.gate}</p>
                            </div>
                            <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase shrink-0">
                                {sc.sms}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (slug === 'event_photos') {
        const stages = [
            { id: 0, short: '1. Watermark', label: 'Auto-Watermarked Vault', badge: 'Originals Locked' },
            { id: 1, short: '2. QR & Cart', label: 'Guest QR Scan & Bundle', badge: '5 for KES 400' },
            { id: 2, short: '3. M-Pesa', label: 'M-Pesa STK Confirmed', badge: 'QKL92X8M1P' },
            { id: 3, short: '4. HD & Split', label: 'Clean HD + 85/15 Split', badge: 'NCBA Ready' },
        ];
        const unlocked = tick >= 2;
        const samplePhotos = [
            { title: 'African Wedding', album: 'Garden Ceremony', img: '/showcase/photos/african-wedding.jpg', gradient: 'from-rose-500 via-pink-500 to-amber-400', selected: true },
            { title: 'Graduation Toss', album: 'Campus Lawn', img: '/showcase/photos/african-graduation.jpg', gradient: 'from-indigo-500 via-violet-500 to-fuchsia-500', selected: true },
            { title: 'Beach Holiday', album: 'Diani Sunset', img: '/showcase/photos/african-beach-holiday.jpg', gradient: 'from-emerald-500 via-teal-500 to-sky-500', selected: tick >= 1 },
        ];
        return (
            <div className="bg-white rounded-[2rem] border border-rose-200/80 shadow-xl shadow-rose-950/10 p-6 space-y-4 overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                        {stages[tick]?.label}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black uppercase">
                        {stages[tick]?.badge}
                    </span>
                </div>

                {/* Animated 3-photo strip showing live watermark -> M-Pesa unlock transition */}
                <div className="grid grid-cols-3 gap-2.5">
                    {samplePhotos.map((ph, i) => (
                        <div
                            key={ph.title}
                            className={`relative aspect-[3/4] rounded-2xl overflow-hidden bg-gradient-to-br ${ph.gradient} transition-all duration-500 ${
                                tick === 1 && ph.selected ? 'ring-2 ring-rose-500 ring-offset-2 scale-[1.03]' : ''
                            }`}
                        >
                            <img
                                src={ph.img}
                                alt={ph.title}
                                loading="lazy"
                                className={`w-full h-full object-cover transition-all duration-700 ${
                                    unlocked ? 'scale-105 brightness-105' : 'scale-100 brightness-90'
                                }`}
                            />
                            {/* Diagonal tiled watermark that fades out smoothly once M-Pesa confirms */}
                            <div
                                className={`absolute inset-0 flex flex-col items-center justify-center gap-3 -rotate-24 pointer-events-none transition-opacity duration-700 ${
                                    unlocked ? 'opacity-0' : 'opacity-100'
                                }`}
                            >
                                <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/75 drop-shadow">EDUAI PHOTOS</span>
                                <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/75 drop-shadow">EDUAI PHOTOS</span>
                            </div>

                            {/* Lock / Unlock badge */}
                            <span
                                className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center shadow transition-all duration-500 ${
                                    unlocked ? 'bg-emerald-500 text-white scale-110' : 'bg-black/55 text-white'
                                }`}
                            >
                                {unlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            </span>

                            {/* Caption footer */}
                            <div className="absolute bottom-0 inset-x-0 p-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
                                <p className="text-[10px] font-black text-white truncate">{ph.title}</p>
                                <p className="text-[8px] font-bold text-white/80 truncate">{unlocked ? 'Clean HD Ready' : ph.album}</p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Live stage detail panel */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-50/90 via-white to-indigo-50/70 border border-rose-100 transition-all duration-500">
                    {tick === 0 && (
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <p className="text-xs font-black text-slate-900">124 Event Originals Vaulted</p>
                                <p className="text-[10px] font-semibold text-slate-500">Tiled watermark applied automatically on upload</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[9px] font-black uppercase shrink-0">Private Bucket</span>
                        </div>
                    )}
                    {tick === 1 && (
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-white border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                                    <QrCode className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-black text-slate-900">Guest Scanned QR • 5 Photos in Cart</p>
                                    <p className="text-[10px] font-semibold text-slate-500">Bundle price KES 400 (Saved KES 100)</p>
                                </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[9px] font-black uppercase shrink-0">STK Ready</span>
                        </div>
                    )}
                    {tick === 2 && (
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <p className="text-xs font-black text-emerald-700 flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4" /> M-Pesa Paid • KES 400.00
                                </p>
                                <p className="text-[10px] font-semibold text-slate-500">Ref QKL92X8M1P • Watermark removed instantly</p>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[9px] font-black uppercase shrink-0">
                                <Download className="w-3 h-3" /> HD Unlocked
                            </span>
                        </div>
                    )}
                    {tick === 3 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-black">
                                <span className="text-emerald-700">Photographer 85%: KES 340</span>
                                <span className="text-indigo-700">Platform 15%: KES 60</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 overflow-hidden flex">
                                <div className="w-[85%] bg-emerald-500 transition-all duration-700" />
                                <div className="w-[15%] bg-indigo-500 transition-all duration-700" />
                            </div>
                            <p className="text-[10px] font-semibold text-slate-500">Shared NCBA M-Pesa payout tariff previewed before cash-out</p>
                        </div>
                    )}
                </div>

                {/* Progress dots */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {stages.map((st) => (
                        <div
                            key={st.id}
                            className={`text-center py-1 rounded-lg text-[9px] font-black uppercase transition-all ${
                                tick === st.id ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-100 text-slate-500'
                            }`}
                        >
                            {st.short}
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // Dynamic animated live-pulse dashboard for all remaining modules
    const mod = MODULE_LANDING_CATALOG[slug];
    const accent = ACCENT_MAP[mod.accentColor];
    const feed = mod.heroFeed || [];
    return (
        <div className={`bg-white rounded-[2rem] border ${accent.border} shadow-xl shadow-slate-950/5 p-6 space-y-4`}>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 truncate">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                    <span className="truncate">{mod.heroFeedTitle || `${mod.shortName} • Live`}</span>
                </span>
                <span className={`px-2.5 py-1 rounded-full border text-[10px] font-black uppercase shrink-0 ${accent.pill}`}>
                    {mod.heroFeedBadge || mod.badge}
                </span>
            </div>
            <div className="space-y-2.5">
                {feed.map((ev, idx) => (
                    <div
                        key={ev.title}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all duration-500 ${
                            tick === idx
                                ? `bg-gradient-to-r ${accent.softBg} ${accent.border} shadow-sm scale-[1.02]`
                                : 'bg-slate-50/70 border-slate-100'
                        }`}
                    >
                        <div className="min-w-0">
                            <span className={`text-[9px] font-black uppercase tracking-widest ${accent.highlight}`}>
                                {ev.label}
                            </span>
                            <p className="text-xs font-black text-slate-900 truncate">{ev.title}</p>
                            <p className="text-[10px] font-semibold text-slate-500 truncate">{ev.sub}</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-[9px] font-black uppercase shrink-0 shadow-xs">
                            {ev.status}
                        </span>
                    </div>
                ))}
            </div>
            <div className="pt-2 flex items-center justify-between text-[11px] font-bold text-slate-500 border-t border-slate-100">
                <span>Cloud Synced • {mod.subdomain}</span>
                <span className={`font-black ${accent.highlight}`}>Live Ready ✓</span>
            </div>
        </div>
    );
};

export const ModuleLandingPage: React.FC<ModuleLandingPageProps> = ({
    slug,
    onBackToShowcase,
    onSelectModule,
    onLogin,
    onRegister,
    onBookDemo,
}) => {
    const data = MODULE_LANDING_CATALOG[slug];
    const theme = ACCENT_MAP[data.accentColor];
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [supportMenuOpen, setSupportMenuOpen] = useState(false);

    const SUPPORT_PHONE_DISPLAY = '0723 348 912';
    const SUPPORT_PHONE_E164 = '+254723348912';
    const SUPPORT_WA_NUMBER = '254723348912';
    const SUPPORT_EMAIL = 'support@eduai.co.ke';
    const whatsappUrl = `https://wa.me/${SUPPORT_WA_NUMBER}?text=${encodeURIComponent(
        data.demoMessage || `Hello EduAI team, I would like more information about ${data.name}.`
    )}`;

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (slug === 'event_photos') {
            document.title = 'EduAI Photo Studio — Cloud Vault, Galleries & Team OS';
            const iconUrl = '/photo_studio_icon_192.png?v=photo2';
            document.querySelectorAll('link[rel~="icon"]').forEach(el => el.parentNode?.removeChild(el));
            const fav = document.createElement('link');
            fav.rel = 'icon';
            fav.type = 'image/png';
            fav.href = iconUrl;
            document.head.appendChild(fav);
            document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(el => {
                el.setAttribute('href', iconUrl);
            });
        } else {
            document.title = `${data.shortName} — EduAI OS`;
        }
    }, [slug, data.shortName]);

    return (
        <div className="min-h-screen bg-white text-slate-900 font-sans antialiased">
            {/* Sticky Modern Top Nav */}
            <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={onBackToShowcase}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors shrink-0"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>All Modules</span>
                        </button>
                        <div className="hidden sm:flex items-center gap-2 min-w-0">
                            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                                {getModuleIcon(slug, 'w-4 h-4')}
                            </span>
                            <span className="font-black text-sm tracking-tight text-slate-900 truncate">
                                EduAI <span className={theme.highlight}>{data.shortName}</span>
                            </span>
                        </div>
                    </div>

                    {/* Quick Module Switcher (Desktop - top siblings in same category) */}
                    <nav className="hidden lg:flex items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200">
                        {(() => {
                            const pool = data.category === 'Education' ? EDUCATION_MODULES_ORDER : ENTERPRISE_MODULES_ORDER;
                            const pills = pool.slice(0, 6);
                            if (!pills.includes(slug)) pills[pills.length - 1] = slug;
                            return pills.map((mSlug) => {
                                const mod = MODULE_LANDING_CATALOG[mSlug];
                                const active = mSlug === slug;
                                return (
                                    <button
                                        key={mSlug}
                                        type="button"
                                        onClick={() => onSelectModule(mSlug)}
                                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                                            active
                                                ? 'bg-white text-slate-900 shadow-sm'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        {mod.shortName}
                                    </button>
                                );
                            });
                        })()}
                    </nav>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={onLogin}
                            className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            onClick={() => onBookDemo(slug)}
                            className={`px-4 py-2 rounded-xl text-xs font-black shadow-md transition-all ${theme.btn}`}
                        >
                            Book Demo
                        </button>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className={`relative overflow-hidden bg-gradient-to-b ${theme.softBg} border-b border-slate-100`}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6 text-left">
                        <div className="inline-flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-black uppercase tracking-wider ${theme.pill}`}>
                                <Sparkles className="w-3.5 h-3.5" />
                                {data.badge}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-slate-400">
                                {data.subdomain}
                            </span>
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-black tracking-tight text-slate-950 leading-[1.08]">
                            {data.heroHeadline}{' '}
                            <span className={theme.highlight}>{data.heroHighlight}</span>
                        </h1>

                        <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                            {data.heroDescription}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => onBookDemo(slug)}
                                className={`px-6 py-3.5 rounded-2xl text-sm font-black shadow-lg flex items-center gap-2 transition-all ${theme.btn}`}
                            >
                                <span>Book {data.shortName} Demo</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onRegister(data.registerModuleId)}
                                className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-black transition-all shadow-sm"
                            >
                                Get Started Free
                            </button>
                            {slug === 'event_photos' && (
                                <>
                                    <a
                                        href={typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/?view=photos' : '/?view=photos'}
                                        className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-black transition-all shadow-sm inline-flex items-center gap-2"
                                    >
                                        <Camera className="w-4 h-4 text-rose-400" />
                                        <span>Open Live Gallery</span>
                                    </a>
                                    <a
                                        href={typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase()) ? 'https://portal.eduai.co.ke/downloads/EduAI-Photo-Studio.apk' : '/downloads/EduAI-Photo-Studio.apk'}
                                        download="EduAI-Photo-Studio.apk"
                                        className="px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black transition-all shadow-sm inline-flex items-center gap-2"
                                    >
                                        <img src="/photo_studio_icon_192.png" alt="EduAI Photos APK" className="w-5 h-5 rounded-md" />
                                        <span>Download Android App (.APK)</span>
                                    </a>
                                </>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-bold text-slate-500">
                            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Built for Kenyan Schools</span>
                            <span className="inline-flex items-center gap-1.5"><Zap className="w-4 h-4 text-amber-500" /> Live in 24 Hours</span>
                            <span className="inline-flex items-center gap-1.5"><Building2 className="w-4 h-4 text-indigo-600" /> Works Standalone or Full Suite</span>
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <AnimatedModuleHeroCard slug={slug} />
                    </div>
                </div>
            </section>

            {/* Impact Stats Strip */}
            <section className="border-b border-slate-100 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
                    {data.stats.map((st) => (
                        <div key={st.label} className="p-5 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
                            <p className={`text-2xl sm:text-3xl font-black tracking-tight ${theme.highlight}`}>{st.value}</p>
                            <p className="text-xs font-bold text-slate-600 mt-1">{st.label}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Problem -> Solution Section */}
            <section className="py-16 sm:py-20 bg-slate-50/70 border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="max-w-2xl">
                        <span className={`inline-block px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${theme.pill}`}>
                            Why Schools Switch
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mt-3">
                            Replace Manual Paperwork with Automated Precision
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {data.painPoints.map((pp, i) => (
                            <div key={i} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-5">
                                <div>
                                    <span className="inline-block px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-700 text-[10px] font-black uppercase tracking-wider mb-2">
                                        Old Manual Way
                                    </span>
                                    <p className="text-sm font-semibold text-slate-500 leading-relaxed">{pp.problem}</p>
                                </div>
                                <div className="pt-4 border-t border-slate-100">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase tracking-wider mb-2">
                                        <CheckCircle2 className="w-3 h-3" /> With EduAI
                                    </span>
                                    <p className="text-sm font-bold text-slate-900 leading-relaxed">{pp.solution}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Core Features Grid */}
            <section className="py-16 sm:py-20 bg-white border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div className="max-w-2xl">
                            <span className={`inline-block px-3 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${theme.pill}`}>
                                Complete Capabilities
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight mt-3">
                                Everything Built Into {data.shortName}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => onBookDemo(slug)}
                            className={`px-4 py-2.5 rounded-xl border text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${theme.btnLight}`}
                        >
                            <span>See Live Walkthrough</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {data.features.map((feat) => (
                            <div
                                key={feat.title}
                                className="p-6 rounded-3xl bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-slate-300 hover:shadow-lg transition-all space-y-3"
                            >
                                <span className={`inline-block px-2.5 py-0.5 rounded-lg border text-[10px] font-black uppercase tracking-wider ${theme.pill}`}>
                                    {feat.tag}
                                </span>
                                <h3 className="text-base font-black text-slate-900">{feat.title}</h3>
                                <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Photo Studio Exclusive: Client Personal Memory Vault Portal & How Anyone Can Enroll */}
            {slug === 'event_photos' && (() => {
                const portalOrigin = typeof window !== 'undefined' && ['www.eduai.co.ke', 'eduai.co.ke', 'www.edual.co.ke', 'edual.co.ke'].includes(window.location.hostname.toLowerCase())
                    ? 'https://portal.eduai.co.ke'
                    : '';
                return (
                    <section id="client-portal" className="py-16 sm:py-20 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 text-white border-b border-slate-800">
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
                            {/* Client Portal Header */}
                            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                                <div className="max-w-2xl space-y-3">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-black uppercase tracking-widest">
                                        <Cloud className="w-3.5 h-3.5" /> Client Portal · Personal Memory Vault
                                    </span>
                                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
                                        A Google-Photos-Style Client Portal — Paid with M-Pesa
                                    </h2>
                                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                                        Give every couple, graduate, and family their own private cloud gallery and phone backup portal starting at <b className="text-emerald-300">KES 150/month for 40 GB</b> (or <b className="text-emerald-300">KES 300/month for 100 GB Family Vault</b>) — no USD card required.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <a
                                        href={`${portalOrigin}/cloud-vault#find-vault`}
                                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg"
                                    >
                                        <Cloud className="w-4 h-4" /> Open / Recover My Vault
                                    </a>
                                    <a
                                        href={`${portalOrigin}/?view=photos`}
                                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-black uppercase tracking-wider"
                                    >
                                        <Camera className="w-4 h-4 text-rose-400" /> Browse Live Galleries
                                    </a>
                                </div>
                            </div>

                            {/* Client Portal Capabilities Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {[
                                    {
                                        icon: Upload,
                                        title: '1-Tap Phone Photo & Video Backup',
                                        desc: 'Back up full-resolution phone photos and videos directly from Android or iPhone with automatic duplicate skipping and offline resume.',
                                    },
                                    {
                                        icon: Cloud,
                                        title: 'Month/Year Timeline & Multi-Albums',
                                        desc: 'Organize memories into separate albums (Wedding, Graduation, Family), filter by Photos/Videos/Favourites, and search files instantly.',
                                    },
                                    {
                                        icon: Heart,
                                        title: 'Swipe Lightbox, Video Player & Print Picks',
                                        desc: 'Tap any photo or video for full-screen swipe viewing, heart favourites for studio album printing, and download selected files as a .ZIP.',
                                    },
                                    {
                                        icon: Lock,
                                        title: 'PIN Lock & Lost-Phone Recovery',
                                        desc: 'Protect private galleries with a 4-digit PIN, rename albums anytime, and recover your entire vault on a new phone using your M-Pesa number + PIN.',
                                    },
                                    {
                                        icon: Smartphone,
                                        title: 'Zero-Upload Studio Album Copy',
                                        desc: 'Save an entire studio delivery gallery into your Personal Vault in 1 tap (zero re-uploading) — and the referring photographer earns a KES 25/mo bonus.',
                                    },
                                    {
                                        icon: CheckCircle2,
                                        title: 'M-Pesa Renew & Upgrade Anytime',
                                        desc: 'Renew 40 GB (KES 150/mo or KES 1,500/yr) or upgrade to 100 GB Family (KES 300/mo or KES 3,000/yr) via M-Pesa STK Push — even if a plan lapses, photos stay safe.',
                                    },
                                ].map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <div key={item.title} className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-2.5">
                                            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <h3 className="text-sm font-black text-white">{item.title}</h3>
                                            <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* How Anyone Can Enroll */}
                            <div className="rounded-3xl bg-white/5 border border-indigo-400/25 p-6 sm:p-8 space-y-6">
                                <div className="space-y-1.5">
                                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-black uppercase tracking-widest">
                                        How Anyone Can Enroll
                                    </span>
                                    <h3 className="text-xl sm:text-2xl font-black text-white">
                                        3 Simple Ways to Join EduAI Photo Studio &amp; Client Portal
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-300">
                                        Whether you are a client saving personal memories, a photographer launching a studio, or a crew member joining a team — enrollment takes under 2 minutes.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                                    {/* Path 1: Clients & Families */}
                                    <div className="p-5 rounded-2xl bg-slate-900/90 border border-emerald-500/30 flex flex-col justify-between gap-4">
                                        <div className="space-y-3">
                                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                                                For Clients &amp; Families
                                            </span>
                                            <h4 className="text-base font-black text-white">Personal Memory Vault (KES 150/mo)</h4>
                                            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
                                                <li>Open your photographer&apos;s delivery gallery link (or browse a live event gallery).</li>
                                                <li>Tap <b className="text-white">&quot;Get 40 GB · KES 150/mo&quot;</b> (or 100 GB Family at KES 300/mo).</li>
                                                <li>Enter your M-Pesa number + optional 4-digit PIN and confirm the STK Push.</li>
                                                <li>Your private portal link arrives instantly via SMS — pin it to your phone home screen!</li>
                                            </ol>
                                        </div>
                                        <a
                                            href={`${portalOrigin}/cloud-vault#find-vault`}
                                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider text-center"
                                        >
                                            Open / Find My Personal Vault →
                                        </a>
                                    </div>

                                    {/* Path 2: Photographers & Studios */}
                                    <div className="p-5 rounded-2xl bg-slate-900/90 border border-rose-500/30 flex flex-col justify-between gap-4">
                                        <div className="space-y-3">
                                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-black uppercase">
                                                For Photographers &amp; Studios
                                            </span>
                                            <h4 className="text-base font-black text-white">Free Studio OS Account + 10 Free SMS</h4>
                                            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
                                                <li>Click <b className="text-white">&quot;Create Studio Account&quot;</b> and enter your studio name, phone &amp; M-Pesa payout number.</li>
                                                <li>Sign in on web or install the <b className="text-white">EduAI Photo Studio Android App (.APK)</b>.</li>
                                                <li>Upload your first event gallery or activate a 100 GB–2 TB Cloud Vault (KES 300/mo).</li>
                                                <li>Share branded QR / Vault links via Studio SMS and receive instant M-Pesa payouts.</li>
                                            </ol>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onRegister(data.registerModuleId)}
                                            className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider"
                                        >
                                            Enroll Studio Free →
                                        </button>
                                    </div>

                                    {/* Path 3: Staff, Editors & Print Labs */}
                                    <div className="p-5 rounded-2xl bg-slate-900/90 border border-indigo-400/30 flex flex-col justify-between gap-4">
                                        <div className="space-y-3">
                                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 text-[10px] font-black uppercase">
                                                For Crew &amp; Partner Print Labs
                                            </span>
                                            <h4 className="text-base font-black text-white">Join a Studio Team or Print Network</h4>
                                            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside">
                                                <li><b className="text-white">Shooters, Editors &amp; Front Desk:</b> Ask your Studio Owner to add your phone under <b>Team</b> — you&apos;ll receive an SMS invite link with your role permissions.</li>
                                                <li><b className="text-white">Partner Print Labs:</b> Register a Print Studio account to receive uncompressed print batches and M-Pesa settlements directly from local photographers.</li>
                                            </ol>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onBookDemo(slug)}
                                            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black uppercase tracking-wider"
                                        >
                                            Partner / Book Onboarding →
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                );
            })()}

            {/* 4-Step Workflow */}
            <section className="py-16 sm:py-20 bg-slate-50/70 border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="text-center max-w-2xl mx-auto">
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                            How It Works in 4 Simple Steps
                        </h2>
                        <p className="text-sm text-slate-600 mt-2">
                            Designed so your school staff can start using it on day one without complex IT setup.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {data.workflowSteps.map((ws) => (
                            <div key={ws.step} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
                                <span className={`inline-flex items-center justify-center w-10 h-10 rounded-2xl text-sm font-black ${theme.iconBg}`}>
                                    {ws.step}
                                </span>
                                <h3 className="text-base font-black text-slate-900">{ws.title}</h3>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{ws.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Role Benefits */}
            <section className="py-16 sm:py-20 bg-white border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                        Built for Every Stakeholder
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {data.roleBenefits.map((rb) => (
                            <div key={rb.role} className="p-6 rounded-3xl bg-slate-50 border border-slate-200 space-y-4">
                                <h3 className="text-base font-black text-slate-900">{rb.role}</h3>
                                <ul className="space-y-2.5">
                                    {rb.points.map((pt) => (
                                        <li key={pt} className="flex items-start gap-2 text-sm text-slate-700 font-medium">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                            <span>{pt}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* FAQs */}
            {data.faqs.length > 0 && (
                <section className="py-16 bg-slate-50/70 border-b border-slate-100">
                    <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
                        <div className="flex items-center gap-2 justify-center">
                            <HelpCircle className={`w-5 h-5 ${theme.highlight}`} />
                            <h2 className="text-2xl font-black text-slate-950 tracking-tight">Frequently Asked Questions</h2>
                        </div>
                        <div className="space-y-3">
                            {data.faqs.map((f, idx) => (
                                <div key={f.q} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                                        className="w-full px-5 py-4 flex items-center justify-between text-left gap-3"
                                    >
                                        <span className="text-sm font-black text-slate-900">{f.q}</span>
                                        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                                    </button>
                                    {openFaq === idx && (
                                        <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                                            {f.a}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Explore Other EduAI Modules */}
            <section className="py-16 bg-white border-b border-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-black text-slate-950">Explore Other EduAI Modules</h2>
                        <button
                            type="button"
                            onClick={onBackToShowcase}
                            className="text-xs font-black text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                        >
                            <span>View Full Platform</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {(data.category === 'Education' ? EDUCATION_MODULES_ORDER : ENTERPRISE_MODULES_ORDER)
                            .filter(m => m !== slug)
                            .slice(0, 5)
                            .map((otherSlug) => {
                            const other = MODULE_LANDING_CATALOG[otherSlug];
                            const otherTheme = ACCENT_MAP[other.accentColor];
                            return (
                                <button
                                    key={otherSlug}
                                    type="button"
                                    onClick={() => onSelectModule(otherSlug)}
                                    className="p-4 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all text-left space-y-2 group"
                                >
                                    <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center ${otherTheme.iconBg}`}>
                                        {getModuleIcon(otherSlug, 'w-4 h-4')}
                                    </span>
                                    <p className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">{other.shortName}</p>
                                    <p className="text-[11px] text-slate-500 line-clamp-2">{other.tagline}</p>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Final CTA Banner */}
            <section className="py-16 bg-white">
                <div className="max-w-5xl mx-auto px-4 sm:px-6">
                    <div className={`rounded-[2.5rem] p-8 sm:p-12 border ${theme.border} bg-gradient-to-br ${theme.softBg} text-center space-y-5 shadow-sm`}>
                        <h2 className="text-2xl sm:text-4xl font-black text-slate-950 tracking-tight">
                            {data.category === 'Education'
                                ? `Ready to Modernize Your School’s ${data.shortName}?`
                                : slug === 'event_photos'
                                    ? 'Ready to Launch Your Event Photo Studio?'
                                    : `Ready to Modernize Your ${data.shortName}?`}
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
                            {data.category === 'Education'
                                ? 'Book a 15-minute live walkthrough tailored to your school, or create your account and start onboarding today.'
                                : 'Book a 15-minute live walkthrough tailored to your business, or create your account and start onboarding today.'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => onBookDemo(slug)}
                                className={`px-7 py-3.5 rounded-2xl text-sm font-black shadow-lg inline-flex items-center gap-2 ${theme.btn}`}
                            >
                                <span>Book Live Demo</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onRegister(data.registerModuleId)}
                                className="px-7 py-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm font-black shadow-sm"
                            >
                                {data.category === 'Education'
                                    ? 'Create School Account'
                                    : slug === 'event_photos'
                                        ? 'Create Studio Account'
                                        : 'Create Free Account'}
                            </button>
                        </div>

                        {/* Direct Support & Contact Strip */}
                        <div className="pt-4 mt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-bold text-slate-700">
                            <span className="text-slate-500 uppercase tracking-wider text-[10px] font-black">Need Help? Talk to Us:</span>
                            <a
                                href={`tel:${SUPPORT_PHONE_E164}`}
                                className="inline-flex items-center gap-1.5 hover:text-indigo-600 transition-colors"
                            >
                                <Phone className="w-3.5 h-3.5 text-indigo-600" />
                                <span>{SUPPORT_PHONE_DISPLAY}</span>
                            </a>
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-800 transition-colors"
                            >
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                                <span>WhatsApp Live Chat</span>
                            </a>
                            <a
                                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${data.shortName} Inquiry`)}`}
                                className="inline-flex items-center gap-1.5 hover:text-indigo-600 transition-colors"
                            >
                                <Mail className="w-3.5 h-3.5 text-indigo-600" />
                                <span>{SUPPORT_EMAIL}</span>
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t border-slate-200 bg-slate-50 py-8 pb-24 sm:pb-8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500 font-semibold">
                    <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
                        <span>© {new Date().getFullYear()} EduAI Automation Network • {data.shortName}</span>
                        <span className="hidden sm:inline text-slate-300">|</span>
                        <div className="flex flex-wrap items-center justify-center gap-3 text-slate-600">
                            <a href={`tel:${SUPPORT_PHONE_E164}`} className="inline-flex items-center gap-1 hover:text-slate-900">
                                <Phone className="w-3 h-3" /> {SUPPORT_PHONE_DISPLAY}
                            </a>
                            <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex items-center gap-1 hover:text-slate-900">
                                <Mail className="w-3 h-3" /> {SUPPORT_EMAIL}
                            </a>
                            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 font-bold">
                                <MessageCircle className="w-3 h-3" /> WhatsApp
                            </a>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button type="button" onClick={onBackToShowcase} className="hover:text-slate-900">Home Showcase</button>
                        <button type="button" onClick={onLogin} className="hover:text-slate-900">Portal Login</button>
                        <button type="button" onClick={() => onBookDemo(slug)} className="hover:text-slate-900">Book Demo</button>
                    </div>
                </div>
            </footer>

            {/* Floating Bottom-Right WhatsApp & Quick Support Widget */}
            <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2.5">
                {supportMenuOpen && (
                    <div className="w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl shadow-slate-900/15 overflow-hidden animate-fadeIn">
                        <div className="bg-emerald-600 text-white px-4 py-3 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-black uppercase tracking-wider">EduAI Support</p>
                                <p className="text-[11px] text-emerald-100">Typically replies in a few minutes</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSupportMenuOpen(false)}
                                className="p-1 rounded-lg hover:bg-white/15 transition-colors"
                                aria-label="Close support menu"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-3 space-y-2 text-xs">
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold transition-colors"
                            >
                                <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                    <MessageCircle className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                    <p className="font-black text-emerald-950">Chat on WhatsApp</p>
                                    <p className="text-[11px] text-emerald-700 truncate">{SUPPORT_PHONE_DISPLAY} • Instant Reply</p>
                                </div>
                            </a>
                            <a
                                href={`tel:${SUPPORT_PHONE_E164}`}
                                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold transition-colors"
                            >
                                <span className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                    <Phone className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                    <p className="font-black text-slate-900">Call Support</p>
                                    <p className="text-[11px] text-slate-500 truncate">{SUPPORT_PHONE_DISPLAY}</p>
                                </div>
                            </a>
                            <a
                                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${data.shortName} Inquiry`)}`}
                                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold transition-colors"
                            >
                                <span className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center shrink-0">
                                    <Mail className="w-4 h-4" />
                                </span>
                                <div className="min-w-0">
                                    <p className="font-black text-slate-900">Email Support</p>
                                    <p className="text-[11px] text-slate-500 truncate">{SUPPORT_EMAIL}</p>
                                </div>
                            </a>
                        </div>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => setSupportMenuOpen(v => !v)}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xl shadow-emerald-600/30 transition-all active:scale-95"
                    aria-label="Open support and WhatsApp chat"
                >
                    <MessageCircle className="w-4 h-4" />
                    <span>Need Help? Chat</span>
                </button>
            </div>
        </div>
    );
};
