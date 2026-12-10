import React, { useState, useEffect } from 'react';
import {
    Bus, MapPin, ShieldCheck, Smartphone, CreditCard, FileText,
    Wrench, CheckCircle2, ArrowRight, Bell, Users, Clock,
    Sparkles, Play, ChevronRight, PhoneCall, BarChart3, Lock
} from 'lucide-react';

interface TransportLandingPageProps {
    onLogin: () => void;
    onRegister: () => void;
    onBookDemo: () => void;
}

const LIVE_STAGES = [
    {
        id: 'stage1',
        name: 'Stage 1 · Sunrise Estate',
        time: '06:35 AM',
        boarded: '12 / 34',
        busLeftPct: 14,
        toastTitle: 'Student Boarded Safely',
        toastDesc: 'SMS sent to Mary Wanjiku: "Brian boarded Bus KDM 412B at 06:35 AM."',
        badge: 'Morning Pickup',
    },
    {
        id: 'stage2',
        name: 'Stage 2 · Junction Mall',
        time: '06:52 AM',
        boarded: '24 / 34',
        busLeftPct: 44,
        toastTitle: 'M-Pesa STK Confirmed',
        toastDesc: 'KSh 14,500 Term 2 Round-Trip settled • Receipt #TR-2048 issued.',
        badge: 'Instant Billing',
    },
    {
        id: 'stage3',
        name: 'Stage 3 · Hillcrest Rd',
        time: '07:08 AM',
        boarded: '34 / 34',
        busLeftPct: 72,
        toastTitle: 'All Students Onboard',
        toastDesc: '34/34 manifest verified • ETA to School Gate: 6 mins.',
        badge: 'Live Manifest',
    },
    {
        id: 'school',
        name: 'School Main Gate',
        time: '07:15 AM',
        boarded: '34 / 34 Arrived',
        busLeftPct: 92,
        toastTitle: 'Arrived at School Gate',
        toastDesc: 'Gate check-in complete • Attendance synced to Admin Portal.',
        badge: 'Safe Arrival',
    },
];

const FEATURES = [
    {
        icon: Smartphone,
        color: 'sky',
        title: 'Branded Parent Self-Service Portal',
        desc: 'Give every school a short link (/t/your-school). Parents verify via SMS OTP auto-fill, choose Round Trip or One-Way routes for each child, and confirm details in under 60 seconds.',
        tags: ['WebOTP Auto-Fill', 'Multi-Child', 'Mobile PWA'],
    },
    {
        icon: CreditCard,
        color: 'emerald',
        title: 'Automated Route Tariffs & M-Pesa STK',
        desc: 'Configure per-route termly or monthly fees, one-way percentages, and accept full or partial payments instantly via KCB / M-Pesa STK Push with zero manual receipting.',
        tags: ['KCB / M-Pesa STK', 'Partial Pay', 'Auto-Receipt'],
    },
    {
        icon: Bell,
        color: 'amber',
        title: 'Digital Boarding & Parent Safety Alerts',
        desc: 'Bus assistants check students in and out on mobile. Parents receive instant pickup and drop-off confirmations, eliminating morning phone calls to the school office.',
        tags: ['Live Manifest', 'SMS Alerts', 'Pickup Verification'],
    },
    {
        icon: FileText,
        color: 'indigo',
        title: 'Official Stamped PDF Statements',
        desc: 'Parents download official transport & fee statements directly from the portal — complete with your school letterhead, running balance, and Kenyan official rubber stamp.',
        tags: ['Auto PDF', 'Official Stamp', 'Zero Queues'],
    },
    {
        icon: Wrench,
        color: 'rose',
        title: 'Fleet Maintenance, Fuel & NTSA Logs',
        desc: 'Track every bus service schedule, tire/spare replacement, daily fuel consumption, insurance expiry, and NTSA inspection dates from one fleet dashboard.',
        tags: ['Fuel Logs', 'NTSA Alerts', 'Service History'],
    },
    {
        icon: BarChart3,
        color: 'violet',
        title: 'Route Profitability & Bursar Sync',
        desc: 'Every transport invoice, payment, and arrears balance reconciles automatically with Finance — showing revenue vs. fuel & maintenance cost per bus route.',
        tags: ['Arrears Tracking', 'Route P&L', 'Finance Sync'],
    },
];

const WORKFLOW_STEPS = [
    {
        step: '01',
        title: 'Configure Routes & Tariffs',
        desc: 'Add your school buses, pickup stages, and termly/monthly round-trip or one-way rates in minutes.',
    },
    {
        step: '02',
        title: 'Share Your Branded Link',
        desc: 'Send your school’s short link (/t/school-code) via parent WhatsApp groups or bulk SMS.',
    },
    {
        step: '03',
        title: 'Parents Enroll & Pay via M-Pesa',
        desc: 'Parents verify their phone, pick routes for their children, and pay via instant STK Push or Pay Later.',
    },
    {
        step: '04',
        title: 'Track Boarding & Reconcile',
        desc: 'Monitor daily student manifests, print official statements, and track fleet costs in real time.',
    },
];

export const TransportLandingPage: React.FC<TransportLandingPageProps> = ({
    onLogin,
    onRegister,
    onBookDemo,
}) => {
    const [activeStageIdx, setActiveStageIdx] = useState(0);
    const [isPaused, setIsPaused] = useState(false);

    useEffect(() => {
        document.title = 'EduAI School Transport | Smart Bus Tracking, Route Billing & Parent Portal';
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) {
            metaDesc.setAttribute(
                'content',
                'Standalone school transport management platform: parent self-service route enrollment, M-Pesa STK Push billing, live boarding manifests, stamped statements, and fleet maintenance.'
            );
        }
    }, []);

    useEffect(() => {
        if (isPaused) return;
        const timer = setInterval(() => {
            setActiveStageIdx(prev => (prev + 1) % LIVE_STAGES.length);
        }, 3200);
        return () => clearInterval(timer);
    }, [isPaused]);

    const currentStage = LIVE_STAGES[activeStageIdx];

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-amber-200 selection:text-slate-950 overflow-x-hidden">
            <style>{`
                @keyframes roadDash {
                    from { stroke-dashoffset: 48; }
                    to { stroke-dashoffset: 0; }
                }
                @keyframes busBob {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-3px); }
                }
                @keyframes pulseRing {
                    0% { transform: scale(0.9); opacity: 0.75; }
                    70% { transform: scale(1.7); opacity: 0; }
                    100% { transform: scale(1.7); opacity: 0; }
                }
                @keyframes floatSlow {
                    0%, 100% { transform: translateY(0px); }
                    50% { transform: translateY(-6px); }
                }
                .animate-road-dash { animation: roadDash 1.4s linear infinite; }
                .animate-bus-bob { animation: busBob 1.6s ease-in-out infinite; }
                .animate-pulse-ring { animation: pulseRing 2.2s cubic-bezier(0.24, 0, 0.38, 1) infinite; }
                .animate-float-slow { animation: floatSlow 3.5s ease-in-out infinite; }
            `}</style>

            {/* ── Top Navigation Bar ── */}
            <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/20">
                            <Bus className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-lg font-black tracking-tight text-slate-900">
                                    EduAI <span className="text-sky-600">Transport</span>
                                </span>
                                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-widest">
                                    Schools Edition
                                </span>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                                Smart Fleet, Route Billing &amp; Parent Safety
                            </p>
                        </div>
                    </div>

                    <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600">
                        <a href="#features" className="hover:text-sky-600 transition-colors">Features</a>
                        <a href="#how-it-works" className="hover:text-sky-600 transition-colors">How It Works</a>
                        <a href="#why-schools" className="hover:text-sky-600 transition-colors">Why Schools Choose Us</a>
                    </nav>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <button
                            type="button"
                            onClick={onLogin}
                            className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                            School Login
                        </button>
                        <button
                            type="button"
                            onClick={onBookDemo}
                            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-sky-600 text-white text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95"
                        >
                            Book Demo
                        </button>
                    </div>
                </div>
            </header>

            {/* ── Hero Section with Interactive Animated Bus Route Simulation ── */}
            <section className="relative pt-12 pb-20 lg:pt-20 lg:pb-28 bg-gradient-to-b from-white via-sky-50/40 to-slate-50 overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                        {/* Left Copy */}
                        <div className="lg:col-span-6 space-y-6">
                            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-100/80 border border-sky-200 text-sky-800 text-[11px] font-black uppercase tracking-wider">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                                Standalone Education Transport Platform
                            </div>

                            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.08]">
                                Run Safer School Buses &amp;{' '}
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-indigo-600">
                                    Automate Transport Billing
                                </span>{' '}
                                in One Place.
                            </h1>

                            <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-medium">
                                Give parents a 60-second self-service route enrollment link with instant M-Pesa STK Push, stamped PDF statements, live boarding manifests, and complete fleet maintenance tracking — no full ERP required.
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={onRegister}
                                    className="px-7 py-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-black text-xs uppercase tracking-widest shadow-xl shadow-amber-500/25 flex items-center gap-2 transition-all hover:-translate-y-0.5 active:scale-95"
                                >
                                    <Sparkles className="w-4 h-4" />
                                    Register Your School
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={onBookDemo}
                                    className="px-6 py-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-black text-xs uppercase tracking-widest shadow-sm flex items-center gap-2 transition-all"
                                >
                                    <Play className="w-4 h-4 text-sky-600" />
                                    Book Live Demo
                                </button>
                            </div>

                            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/80">
                                <div>
                                    <p className="text-2xl font-black text-slate-900">60 sec</p>
                                    <p className="text-[11px] font-bold text-slate-500">Parent Self-Enrollment</p>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-emerald-600">100%</p>
                                    <p className="text-[11px] font-bold text-slate-500">M-Pesa Auto-Reconciled</p>
                                </div>
                                <div>
                                    <p className="text-2xl font-black text-sky-600">Real-Time</p>
                                    <p className="text-[11px] font-bold text-slate-500">Boarding &amp; SMS Alerts</p>
                                </div>
                            </div>
                        </div>

                        {/* Right: Interactive Animated School Bus Route Simulation */}
                        <div className="lg:col-span-6">
                            <div
                                className="bg-white rounded-[2rem] border border-slate-200/90 shadow-2xl shadow-sky-900/10 p-5 sm:p-6 space-y-5 relative"
                                onMouseEnter={() => setIsPaused(true)}
                                onMouseLeave={() => setIsPaused(false)}
                            >
                                {/* Live Telemetry Header */}
                                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center animate-bus-bob">
                                            <Bus className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-black text-slate-900 uppercase tracking-wide">
                                                Route A · Bus KDM 412B
                                            </p>
                                            <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1.5">
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                                Live Simulation · {currentStage.badge}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-wider">
                                        {currentStage.time}
                                    </span>
                                </div>

                                {/* Animated SVG Road & Moving School Bus */}
                                <div className="relative bg-gradient-to-br from-sky-50 via-white to-amber-50/40 rounded-2xl border border-slate-200/70 p-4 pt-6 pb-8 overflow-hidden">
                                    {/* Animated Road SVG */}
                                    <svg viewBox="0 0 600 130" className="w-full h-28 overflow-visible" aria-hidden="true">
                                        {/* Outer road */}
                                        <path
                                            d="M 35 88 C 150 28, 250 118, 360 64 C 450 22, 515 78, 565 66"
                                            fill="none"
                                            stroke="#CBD5E1"
                                            strokeWidth="16"
                                            strokeLinecap="round"
                                        />
                                        {/* Active progress road */}
                                        <path
                                            d="M 35 88 C 150 28, 250 118, 360 64 C 450 22, 515 78, 565 66"
                                            fill="none"
                                            stroke="#0284C7"
                                            strokeWidth="12"
                                            strokeLinecap="round"
                                            strokeOpacity="0.18"
                                        />
                                        {/* Animated dashed center line */}
                                        <path
                                            d="M 35 88 C 150 28, 250 118, 360 64 C 450 22, 515 78, 565 66"
                                            fill="none"
                                            stroke="#F59E0B"
                                            strokeWidth="3"
                                            strokeDasharray="12 12"
                                            className="animate-road-dash"
                                        />

                                        {/* Stage Pins */}
                                        {[
                                            { x: 65, y: 74, idx: 0, label: 'S1' },
                                            { x: 245, y: 84, idx: 1, label: 'S2' },
                                            { x: 420, y: 49, idx: 2, label: 'S3' },
                                            { x: 552, y: 66, idx: 3, label: 'Gate' },
                                        ].map(pin => {
                                            const isCurrent = activeStageIdx === pin.idx;
                                            const isDone = activeStageIdx > pin.idx;
                                            return (
                                                <g key={pin.label} onClick={() => setActiveStageIdx(pin.idx)} className="cursor-pointer">
                                                    {isCurrent && (
                                                        <circle
                                                            cx={pin.x}
                                                            cy={pin.y}
                                                            r="16"
                                                            fill="#0284C7"
                                                            opacity="0.22"
                                                            className="animate-pulse-ring"
                                                            style={{ transformOrigin: `${pin.x}px ${pin.y}px` }}
                                                        />
                                                    )}
                                                    <circle
                                                        cx={pin.x}
                                                        cy={pin.y}
                                                        r="11"
                                                        fill={isCurrent ? '#0284C7' : isDone ? '#10B981' : '#FFFFFF'}
                                                        stroke={isCurrent ? '#0369A1' : isDone ? '#059669' : '#94A3B8'}
                                                        strokeWidth="3"
                                                    />
                                                    <text
                                                        x={pin.x}
                                                        y={pin.y + 3.5}
                                                        textAnchor="middle"
                                                        fontSize="8.5"
                                                        fontWeight="800"
                                                        fill={isCurrent || isDone ? '#FFFFFF' : '#475569'}
                                                    >
                                                        {pin.label}
                                                    </text>
                                                </g>
                                            );
                                        })}
                                    </svg>

                                    {/* Gliding Animated Bus Pill along track */}
                                    <div
                                        className="absolute bottom-2.5 transition-all duration-700 ease-out -translate-x-1/2"
                                        style={{ left: `${currentStage.busLeftPct}%` }}
                                    >
                                        <div className="px-3 py-1.5 rounded-full bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/30 border-2 border-white flex items-center gap-1.5 animate-bus-bob">
                                            <Bus className="w-3.5 h-3.5" />
                                            <span className="text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                                                {currentStage.boarded}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Stage Selector Pills */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {LIVE_STAGES.map((st, idx) => (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => setActiveStageIdx(idx)}
                                            className={`p-2 rounded-xl text-left border transition-all ${
                                                activeStageIdx === idx
                                                    ? 'bg-sky-600 border-sky-600 text-white shadow-md'
                                                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                            }`}
                                        >
                                            <p className={`text-[9px] font-black uppercase tracking-wider ${activeStageIdx === idx ? 'text-sky-100' : 'text-slate-400'}`}>
                                                {st.time}
                                            </p>
                                            <p className="text-[10px] font-black truncate mt-0.5">{st.name.split('·')[1]?.trim() || st.name}</p>
                                        </button>
                                    ))}
                                </div>

                                {/* Live Parent Notification Toast Preview */}
                                <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-start gap-3 animate-float-slow">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-black text-emerald-400 uppercase tracking-wider">
                                            {currentStage.toastTitle}
                                        </p>
                                        <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                                            {currentStage.toastDesc}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Core Features Grid ── */}
            <section id="features" className="py-20 bg-white border-y border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
                        <span className="px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-black uppercase tracking-widest">
                            Complete Transport Suite
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                            Everything a School Needs to Run Modern Transport
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 font-medium">
                            Purpose-built for Kenyan &amp; regional schools — from parent route signup to M-Pesa reconciliation and fleet maintenance.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {FEATURES.map(feat => {
                            const Icon = feat.icon;
                            const badgeColors: Record<string, string> = {
                                sky: 'bg-sky-50 text-sky-600 border-sky-200',
                                emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
                                amber: 'bg-amber-50 text-amber-600 border-amber-200',
                                indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200',
                                rose: 'bg-rose-50 text-rose-600 border-rose-200',
                                violet: 'bg-violet-50 text-violet-600 border-violet-200',
                            };
                            return (
                                <div
                                    key={feat.title}
                                    className="p-6 rounded-3xl bg-slate-50/70 hover:bg-white border border-slate-200/80 hover:border-sky-300 hover:shadow-xl hover:shadow-sky-900/5 transition-all duration-300 flex flex-col justify-between gap-5"
                                >
                                    <div className="space-y-3">
                                        <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${badgeColors[feat.color]}`}>
                                            <Icon className="w-6 h-6" />
                                        </div>
                                        <h3 className="text-lg font-black text-slate-900 tracking-tight">{feat.title}</h3>
                                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">{feat.desc}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 pt-2">
                                        {feat.tags.map(tag => (
                                            <span key={tag} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ── How It Works (4-Step Transport Journey) ── */}
            <section id="how-it-works" className="py-20 bg-slate-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
                        <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase tracking-widest">
                            Launch In One Afternoon
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                            From Spreadsheet Chaos to Automated School Transport
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {WORKFLOW_STEPS.map(item => (
                            <div key={item.step} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3 relative">
                                <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-slate-900 text-amber-400 font-black text-sm">
                                    {item.step}
                                </span>
                                <h3 className="text-base font-black text-slate-900">{item.title}</h3>
                                <p className="text-xs text-slate-600 leading-relaxed font-medium">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Why Schools Choose Us + Final CTA ── */}
            <section id="why-schools" className="py-20 bg-white border-t border-slate-200/80">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-indigo-950 rounded-[2.5rem] p-8 sm:p-12 text-white shadow-2xl relative overflow-hidden">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
                            <div className="lg:col-span-7 space-y-4">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Works Standalone or Connected to EduAI ERP
                                </div>
                                <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                                    Ready to Digitize Your School Transport This Term?
                                </h2>
                                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                                    Start with Transport today — onboard your routes, share your school’s branded parent portal link, and collect transport fees cleanly via M-Pesa.
                                </p>
                                <div className="flex flex-wrap gap-4 pt-2 text-xs font-bold text-slate-200">
                                    <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Free Route Setup Support</span>
                                    <span className="flex items-center gap-1.5"><Lock className="w-4 h-4 text-emerald-400" /> Bank-Grade M-Pesa Reconciliation</span>
                                    <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-400" /> Unlimited Parents &amp; Routes</span>
                                </div>
                            </div>

                            <div className="lg:col-span-5 flex flex-col gap-3">
                                <button
                                    type="button"
                                    onClick={onRegister}
                                    className="w-full py-4 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-widest shadow-xl flex items-center justify-center gap-2 transition-all active:scale-95"
                                >
                                    Get Started Now <ChevronRight className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={onBookDemo}
                                    className="w-full py-4 px-6 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
                                >
                                    <PhoneCall className="w-4 h-4" /> Schedule a 15-Min Live Demo
                                </button>
                                <button
                                    type="button"
                                    onClick={onLogin}
                                    className="w-full py-3 px-6 rounded-2xl text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider transition-colors"
                                >
                                    Already registered? Sign in to Transport Portal →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ── Footer ── */}
            <footer className="py-8 bg-slate-50 border-t border-slate-200 text-center text-xs text-slate-500 font-medium">
                <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2 font-black text-slate-700">
                        <Bus className="w-4 h-4 text-amber-500" />
                        EduAI School Transport
                    </div>
                    <p>© {new Date().getFullYear()} EduAI Technologies. Official Portal: <a href="https://transport.eduai.co.ke" className="font-mono text-sky-600 hover:underline">https://transport.eduai.co.ke</a></p>
                </div>
            </footer>
        </div>
    );
};
