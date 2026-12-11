import React, { useState } from 'react';
import {
    Flag, ShieldCheck, Users, BarChart3, MessageSquare, Wallet, Sparkles,
    CheckCircle2, ArrowRight, Lock, MapPin, Smartphone, FileCheck2, Megaphone, Radio
} from 'lucide-react';
import { LocationTownHallWall } from './LocationTownHallWall';
import { FeaturedAspirantsSlider } from './FeaturedAspirantsSlider';

interface CampaignLandingPageProps {
    onCandidateLogin: () => void;
    onLaunchRegister: () => void;
    onSupporterLogin: () => void;
    onBookDemo?: () => void;
}

const SEAT_PREVIEWS = {
    mca: {
        label: 'MCA / Ward',
        scope: 'Kapsoya Ward • Eldoret',
        supporters: '68.4%',
        supportersBar: '68%',
        agents: '24 / 24',
        agentsBar: '100%',
        topArea: 'Kapsoya Centre (94% Contacted)',
        tallyLead: '61.2% Ward Lead',
        smsReach: '4,280 Voters',
    },
    mp: {
        label: 'MP / Constituency',
        scope: 'Ainabkoi Constituency • 3 Wards',
        supporters: '64.8%',
        supportersBar: '65%',
        agents: '142 / 148',
        agentsBar: '96%',
        topArea: 'Kaptagat Ward (91% Contacted)',
        tallyLead: '58.4% Parallel Lead',
        smsReach: '28,400 Voters',
    },
    governor: {
        label: 'Senator / Governor',
        scope: 'Uasin Gishu County • 6 Constituencies',
        supporters: '61.9%',
        supportersBar: '62%',
        agents: '894 / 912',
        agentsBar: '98%',
        topArea: 'Turbo Sub-County (88% Contacted)',
        tallyLead: '55.7% County PVT',
        smsReach: '164,000 Voters',
    },
} as const;

export const CampaignLandingPage: React.FC<CampaignLandingPageProps> = ({
    onCandidateLogin,
    onLaunchRegister,
    onSupporterLogin,
    onBookDemo,
}) => {
    const [previewSeat, setPreviewSeat] = useState<'mca' | 'mp' | 'governor'>('mp');
    const [demoSenderId, setDemoSenderId] = useState<string>('HON_KIPROP');
    const activePreview = SEAT_PREVIEWS[previewSeat];

    const features = [
        {
            icon: Users,
            color: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
            title: 'Voter Intelligence & Ward CRM',
            desc: 'Bulk-import voter registers, map supporters vs. undecided voters by ward and village, and track household outreach in real time.',
        },
        {
            icon: FileCheck2,
            color: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
            title: 'Polling Station Agents & 34A Tally',
            desc: 'Deploy agents to every polling station, track live check-ins, capture Form 34A/34B serials, and compute parallel vote share & turnout.',
        },
        {
            icon: Sparkles,
            color: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
            title: 'AI Manifesto & Live Strategic Pulse',
            desc: 'Generate seat-specific manifestos in seconds and monitor live ward penetration, contact rates, and mobilization velocity.',
        },
        {
            icon: Smartphone,
            color: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
            title: 'Targeted Bulk SMS & Grassroots Groups',
            desc: 'Organize youth, women, and community caucuses and dispatch instant SMS broadcasts filtered by ward or voting center.',
        },
        {
            icon: Wallet,
            color: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
            title: 'Campaign War Chest & Facilitation',
            desc: 'Track M-Pesa/donor contributions alongside field agent facilitation payouts and rally expenses with full accountability.',
        },
        {
            icon: Megaphone,
            color: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
            title: 'Supporter Funnel & Promise Tracker',
            desc: 'Share public join links to recruit volunteers and publish a live accountability scorecard for campaign pledges.',
        },
    ];

    const packages = [
        {
            name: 'MCA / Ward Command',
            price: 'KES 25,000',
            period: 'per campaign season',
            highlight: false,
            items: [
                'Full Ward Voter Intelligence CRM',
                'Polling Station Tally & Agent Check-In',
                'AI Manifesto & Strategic Pulse',
                'Up to 25 Field Agent Accounts',
                'War Chest Contribution & Payout Ledger',
            ],
        },
        {
            name: 'MP / Women Rep',
            price: 'KES 65,000',
            period: 'per campaign season',
            highlight: true,
            items: [
                'Multi-Ward Constituency Command Center',
                'Unlimited Polling Stations & Form 34A Tally',
                'Ward & Voting Center Bulk SMS Targeting',
                'Up to 200 Field Agents & Coordinators',
                'Public Supporter Portal & Promise Tracker',
            ],
        },
        {
            name: 'Senator / Governor',
            price: 'KES 150,000',
            period: 'per campaign season',
            highlight: false,
            items: [
                'County-Wide Multi-Constituency War Room',
                'Real-Time Parallel Vote Tabulation (PVT)',
                'Unlimited Agents, Sub-Teams & Villages',
                'Dedicated Priority Onboarding & Support',
                'Isolated Encrypted Campaign Workspace',
            ],
        },
    ];

    return (
        <div className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500 selection:text-white overflow-x-hidden">
            {/* Subtle Kenyan-Inspired Top Hairline */}
            <div className="h-1 w-full bg-gradient-to-r from-slate-950 via-rose-600 via-50% to-emerald-500" />

            {/* Top Navigation */}
            <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-600/30 ring-1 ring-white/20">
                            <Flag className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <span className="font-black text-base tracking-tight uppercase block leading-none">
                                Campaign <span className="text-emerald-400">AI</span>
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                Political Intelligence OS
                            </span>
                        </div>
                    </div>

                    <nav className="hidden md:flex items-center gap-6 text-xs font-bold uppercase tracking-wider text-slate-300">
                        <a href="#capabilities" className="hover:text-white transition-colors">Capabilities</a>
                        <a href="#messaging" className="hover:text-white transition-colors text-emerald-300">SMS &amp; Sender ID</a>
                        <a href="#townhall" className="hover:text-white transition-colors">Events &amp; Wall</a>
                        <a href="#packages" className="hover:text-white transition-colors">Packages</a>
                    </nav>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={onSupporterLogin}
                            className="hidden sm:inline-flex min-h-[40px] items-center px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 transition-all"
                        >
                            Supporter Portal
                        </button>
                        <button
                            type="button"
                            onClick={onCandidateLogin}
                            className="min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] sm:text-xs font-black uppercase tracking-wider text-white transition-all"
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            onClick={onLaunchRegister}
                            className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 text-slate-950 text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
                        >
                            Launch
                        </button>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
                <div
                    className="absolute inset-0 pointer-events-none opacity-25"
                    style={{
                        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(148,163,184,0.22) 1px, transparent 0)',
                        backgroundSize: '28px 28px',
                    }}
                />
                <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute -top-32 left-1/4 w-[28rem] h-[28rem] bg-indigo-600/25 rounded-full blur-3xl" />
                    <div className="absolute bottom-0 right-1/5 w-[26rem] h-[26rem] bg-emerald-500/20 rounded-full blur-3xl" />
                </div>

                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-black uppercase tracking-widest shadow-sm">
                            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                            Kenyan Election Command • https://campaign.eduai.co.ke
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05]">
                            Win Every Ward.{' '}
                            <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                                Command Every Polling Station.
                            </span>
                        </h1>

                        <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                            The executive Political Command Center for <strong className="text-white">MCA, MP, Women Rep, Senator, and Governor</strong> campaigns—combining Voter CRM, Parallel Tallying (Form 34A/34B), AI Manifesto &amp; Pulse, Targeted Bulk SMS, and War Chest Finance.
                        </p>

                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onLaunchRegister}
                                className="w-full sm:w-auto min-h-[48px] justify-center px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-500 hover:brightness-110 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-indigo-600/30 active:scale-95 transition-all"
                            >
                                <span>Create Campaign War Room</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={onCandidateLogin}
                                className="w-full sm:w-auto min-h-[48px] justify-center px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs uppercase tracking-widest flex items-center transition-all"
                            >
                                Candidate / Manager Login
                            </button>
                            {onBookDemo && (
                                <button
                                    type="button"
                                    onClick={onBookDemo}
                                    className="w-full sm:w-auto min-h-[44px] justify-center px-5 py-3 rounded-2xl text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider underline underline-offset-4 flex items-center"
                                >
                                    Book Strategy Demo
                                </button>
                            )}
                        </div>

                        {/* Electoral Scope Strip */}
                        <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-white/10">
                            {[
                                { val: '47', label: 'Counties Mapped' },
                                { val: '290', label: 'Constituencies' },
                                { val: '1,450', label: 'Electoral Wards' },
                                { val: '34A / 34B', label: 'Parallel Tally' },
                            ].map(item => (
                                <div key={item.label} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                                    <p className="text-xl font-black text-white">{item.val}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">{item.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Interactive Seat War-Room Preview Card */}
                    <div className="lg:col-span-5">
                        <div className="relative rounded-[2.25rem] p-[1px] bg-gradient-to-br from-indigo-500/50 via-white/15 to-emerald-500/50 shadow-2xl shadow-indigo-950/60">
                            <div className="bg-slate-900/95 backdrop-blur-xl rounded-[2.2rem] p-6 space-y-5">
                                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Live War Room Preview</p>
                                        <h3 className="text-base font-black text-white mt-0.5">{activePreview.scope}</h3>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-black uppercase">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                        Live
                                    </span>
                                </div>

                                {/* Seat Switcher Pills */}
                                <div className="grid grid-cols-3 gap-1.5 bg-slate-950/80 p-1.5 rounded-xl border border-white/10">
                                    {(['mca', 'mp', 'governor'] as const).map(key => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setPreviewSeat(key)}
                                            className={`py-2 px-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                                previewSeat === key
                                                    ? 'bg-indigo-600 text-white shadow-sm'
                                                    : 'text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {SEAT_PREVIEWS[key].label}
                                        </button>
                                    ))}
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-4 rounded-2xl bg-slate-800/80 border border-white/5">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Supporter Share</p>
                                        <p className="text-2xl font-black text-indigo-400 mt-1">{activePreview.supporters}</p>
                                        <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                                            <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: activePreview.supportersBar }} />
                                        </div>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-800/80 border border-white/5">
                                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Agents Checked In</p>
                                        <p className="text-2xl font-black text-emerald-400 mt-1">{activePreview.agents}</p>
                                        <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                                            <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: activePreview.agentsBar }} />
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/90 to-slate-800/80 border border-indigo-500/25 space-y-2.5">
                                    <div className="flex items-center justify-between text-xs gap-2">
                                        <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> Strongest Zone
                                        </span>
                                        <span className="font-black text-emerald-400 text-right">{activePreview.topArea}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs gap-2">
                                        <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                            <BarChart3 className="w-3.5 h-3.5 text-indigo-400 shrink-0" /> Parallel Tally
                                        </span>
                                        <span className="font-black text-white text-right">{activePreview.tallyLead}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs gap-2">
                                        <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                            <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0" /> SMS Reach
                                        </span>
                                        <span className="font-black text-amber-300 text-right">{activePreview.smsReach}</span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={onSupporterLogin}
                                    className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-black uppercase tracking-wider text-slate-200 transition-all"
                                >
                                    Supporter / Volunteer Sign In →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Featured Aspirants & Manifestos Graphical Slides */}
            <FeaturedAspirantsSlider onLaunchRegister={onLaunchRegister} />

            {/* 6 Core Capabilities */}
            <section id="capabilities" className="py-16 sm:py-24 border-t border-white/10 bg-slate-900/40">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                    <div className="text-center max-w-2xl mx-auto space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-400">Full-Cycle Election Tech</p>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight">Everything Your Campaign Team Needs</h2>
                        <p className="text-sm text-slate-400">
                            From grassroots door-to-door mobilization to election-night Form 34A verification—built in one unified command center.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {features.map(f => {
                            const Icon = f.icon;
                            return (
                                <div key={f.title} className="group p-6 rounded-3xl bg-slate-900/90 border border-white/10 hover:border-indigo-400/50 hover:-translate-y-1 transition-all duration-300 space-y-3 shadow-lg">
                                    <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${f.color} group-hover:scale-105 transition-transform`}>
                                        <Icon className="w-5 h-5" />
                                    </div>
                                    <h3 className="text-base font-black text-white">{f.title}</h3>
                                    <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* 3-Step Execution Workflow */}
            <section id="workflow" className="py-16 border-t border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    <div className="text-center max-w-xl mx-auto space-y-2">
                        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-sky-400">Campaign Playbook</p>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">From Launch to Victory in 3 Steps</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {[
                            { step: '01', title: 'Setup Seat & Import Voters', desc: 'Pick your County, Constituency, or Ward, generate your AI manifesto, and import voter lists.' },
                            { step: '02', title: 'Mobilize Wards & Groups', desc: 'Organize grassroots groups, schedule town halls, track War Chest funds, and send targeted Bulk SMS.' },
                            { step: '03', title: 'Command Election Day Tally', desc: 'Check in every polling station agent, verify Form 34A serials, and monitor live parallel vote share.' },
                        ].map(item => (
                            <div key={item.step} className="p-6 rounded-3xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/10 space-y-3">
                                <span className="inline-flex px-3 py-1 rounded-full bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 font-mono text-xs font-black">
                                    STEP {item.step}
                                </span>
                                <h3 className="text-lg font-black text-white">{item.title}</h3>
                                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Political Messaging & Sender ID Branding Showcase */}
            <section id="messaging" className="py-16 sm:py-24 border-t border-white/10 bg-gradient-to-b from-slate-950 via-indigo-950/30 to-slate-950">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                    <div className="lg:col-span-6 space-y-6">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                            <Smartphone className="w-3.5 h-3.5" />
                            Political Bulk SMS &amp; Branded Sender ID
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                            Speak Directly to Voters Under{' '}
                            <span className="text-emerald-400">Your Own Name</span>
                        </h2>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                            Replace anonymous numbers with an official <strong>11-character Alphanumeric Sender ID</strong> (like <span className="font-mono text-emerald-300">{demoSenderId || 'HON_KIPROP'}</span>) registered across Safaricom &amp; Airtel—so every voter recognizes your campaign the instant their phone lights up.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {[
                                { title: 'Safaricom & Airtel Approved', desc: 'Official campaign Sender ID registration & fast-track compliance.' },
                                { title: 'Ward & Center Targeting', desc: 'Send rallies, manifestos & GOTV reminders only to your target wards.' },
                                { title: 'High-Speed Dispatch', desc: 'Deliver thousands of rally invites & agent alerts in minutes.' },
                                { title: 'M-Pesa Unit Top-Ups', desc: 'Instant Pay-As-You-Go SMS balance with real-time delivery reports.' },
                            ].map(item => (
                                <div key={item.title} className="p-4 rounded-2xl bg-slate-900/90 border border-white/10 space-y-1">
                                    <p className="text-xs font-black text-white flex items-center gap-1.5">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                        {item.title}
                                    </p>
                                    <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-1">
                            <button
                                type="button"
                                onClick={onLaunchRegister}
                                className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                            >
                                <span>Register Your Sender ID</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            {onBookDemo && (
                                <button
                                    type="button"
                                    onClick={onBookDemo}
                                    className="w-full sm:w-auto min-h-[46px] px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center"
                                >
                                    Request Bulk SMS Quote
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Interactive Phone Sender ID Preview */}
                    <div className="lg:col-span-6 flex flex-col items-center">
                        <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-[2rem] p-5 sm:p-6 shadow-2xl space-y-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                                    Try Your Campaign Sender ID (Max 11 Chars)
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        maxLength={11}
                                        value={demoSenderId}
                                        onChange={e => setDemoSenderId(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                                        placeholder="HON_KIPROP"
                                        className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-950 border border-indigo-500/40 font-mono text-xs font-black text-emerald-300 tracking-wider"
                                    />
                                    <div className="flex gap-1">
                                        {['HON_KIPROP', 'TEAM_NJERI'].map(preset => (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => setDemoSenderId(preset)}
                                                className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-mono font-bold text-slate-300"
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Phone SMS Mockup */}
                            <div className="rounded-3xl bg-slate-950 border-4 border-slate-800 p-4 space-y-3">
                                <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold border-b border-white/5 pb-2">
                                    <span>9:41 AM</span>
                                    <span className="font-mono text-emerald-400">5G • Safaricom</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center font-black text-xs text-white shrink-0">
                                        {(demoSenderId || 'C')[0]}
                                    </div>
                                    <div>
                                        <p className="text-xs font-black font-mono text-white tracking-wider">
                                            {demoSenderId || 'CAMPAIGN_ID'}
                                        </p>
                                        <p className="text-[10px] text-emerald-400 font-bold">Verified Sender ID</p>
                                    </div>
                                </div>
                                <div className="p-3.5 rounded-2xl rounded-tl-sm bg-slate-800/90 border border-white/10 text-xs text-slate-200 leading-relaxed">
                                    Habari Voter! Join <strong className="text-white">{demoSenderId || 'OUR TEAM'}</strong> this Saturday 10:00 AM at Central Grounds for our Ward Development Town Hall. Together we build a better tomorrow!
                                </div>
                                <p className="text-[10px] text-slate-500 text-right font-mono">Delivered • 1 SMS Unit</p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Location-Mapped Events & Citizen Issue Wall */}
            <section id="townhall" className="py-16 sm:py-20 border-t border-white/10 bg-slate-950">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                    <div className="text-center max-w-2xl mx-auto space-y-2">
                        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-400">Live Public Town Hall</p>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Find Events &amp; Discuss Issues in Your Area</h2>
                        <p className="text-xs sm:text-sm text-slate-400">
                            Select your County, Constituency, or Ward to discover upcoming rallies and join local priority discussions.
                        </p>
                    </div>
                    <LocationTownHallWall
                        institutionId="global_campaign_hub"
                        allowGuestPost={true}
                        darkTheme={true}
                        onRequireSignIn={onSupporterLogin}
                    />
                </div>
            </section>

            {/* Seat-Based Packages */}
            <section id="packages" className="py-16 sm:py-24 border-t border-white/10 bg-slate-900/30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                    <div className="text-center max-w-2xl mx-auto space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-indigo-400">Transparent Pricing</p>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight">Choose Your Seat Command Package</h2>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {packages.map(pkg => (
                            <div
                                key={pkg.name}
                                className={`p-7 rounded-3xl border flex flex-col justify-between space-y-6 transition-all hover:-translate-y-1 ${
                                    pkg.highlight
                                        ? 'bg-gradient-to-b from-indigo-950/90 to-slate-900 border-indigo-500 shadow-2xl shadow-indigo-600/25'
                                        : 'bg-slate-900 border-white/10'
                                }`}
                            >
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-lg font-black uppercase tracking-tight">{pkg.name}</h3>
                                        {pkg.highlight && (
                                            <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                                                Popular
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-3xl font-black text-white">{pkg.price}</p>
                                        <p className="text-xs text-slate-400">{pkg.period}</p>
                                    </div>
                                    <ul className="space-y-2.5 pt-2 border-t border-white/10">
                                        {pkg.items.map(item => (
                                            <li key={item} className="flex items-start gap-2 text-xs text-slate-300">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <button
                                    type="button"
                                    onClick={onLaunchRegister}
                                    className={`w-full py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 ${
                                        pkg.highlight
                                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                            : 'bg-white/10 hover:bg-white/20 text-white'
                                    }`}
                                >
                                    Get Started
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Security & Footer */}
            <section id="security" className="py-12 border-t border-white/10 bg-slate-900/60">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                            <Lock className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                Isolated &amp; Encrypted Campaign Workspaces
                            </h4>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Your voter lists, agent contacts, and Form 34A parallel tallies remain strictly private to your campaign team.
                            </p>
                        </div>
                    </div>
                    <p className="text-xs text-slate-500 font-semibold">
                        © {new Date().getFullYear()} Campaign AI • Powered by EduAI OS
                    </p>
                </div>
            </section>
        </div>
    );
};
