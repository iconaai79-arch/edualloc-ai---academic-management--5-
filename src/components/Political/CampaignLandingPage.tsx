import React from 'react';
import {
    Flag, ShieldCheck, Users, BarChart3, MessageSquare, Wallet, Sparkles,
    CheckCircle2, ArrowRight, Lock, MapPin, Smartphone, FileCheck2, Megaphone
} from 'lucide-react';

interface CampaignLandingPageProps {
    onCandidateLogin: () => void;
    onLaunchRegister: () => void;
    onSupporterLogin: () => void;
    onBookDemo?: () => void;
}

export const CampaignLandingPage: React.FC<CampaignLandingPageProps> = ({
    onCandidateLogin,
    onLaunchRegister,
    onSupporterLogin,
    onBookDemo,
}) => {
    const features = [
        {
            icon: Users,
            color: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
            title: 'Voter Intelligence & Ward CRM',
            desc: 'Bulk-import voter registers, map supporters vs. undecided voters by ward and village, and track household outreach in real time.',
        },
        {
            icon: FileCheck2,
            color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
            title: 'Polling Station Agents & 34A Tally',
            desc: 'Deploy agents to every polling station, track live check-ins, capture Form 34A/34B serials, and compute parallel vote share & turnout.',
        },
        {
            icon: Sparkles,
            color: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
            title: 'AI Manifesto & Live Strategic Pulse',
            desc: 'Generate seat-specific manifestos in seconds and monitor live ward penetration, contact rates, and mobilization velocity.',
        },
        {
            icon: Smartphone,
            color: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
            title: 'Targeted Bulk SMS & Grassroots Groups',
            desc: 'Organize youth, women, and community caucuses and dispatch instant SMS broadcasts filtered by ward or voting center.',
        },
        {
            icon: Wallet,
            color: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
            title: 'Campaign War Chest & Facilitation',
            desc: 'Track M-Pesa/donor contributions alongside field agent facilitation payouts and rally expenses with full accountability.',
        },
        {
            icon: Megaphone,
            color: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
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
        <div className="min-h-screen bg-slate-950 text-white selection:bg-indigo-500 selection:text-white">
            {/* Top Navigation */}
            <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/85 backdrop-blur-xl">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-600/30">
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
                        <a href="#packages" className="hover:text-white transition-colors">Packages</a>
                        <a href="#security" className="hover:text-white transition-colors">Security</a>
                    </nav>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onSupporterLogin}
                            className="hidden sm:inline-flex px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 transition-all"
                        >
                            Supporter Portal
                        </button>
                        <button
                            type="button"
                            onClick={onCandidateLogin}
                            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black uppercase tracking-wider text-white transition-all"
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            onClick={onLaunchRegister}
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
                        >
                            Launch War Room
                        </button>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative overflow-hidden pt-14 pb-20 sm:pt-20 sm:pb-28">
                <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute -top-32 left-1/4 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl" />
                    <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
                </div>

                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-7 space-y-6">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-black uppercase tracking-widest">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            Built for Kenyan Elections • campaign.eduai.co.ke
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05]">
                            Win Every Ward.{' '}
                            <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
                                Command Every Polling Station.
                            </span>
                        </h1>

                        <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                            The all-in-one Political Command Center for <strong>MCA, MP, Women Rep, Senator, and Governor</strong> campaigns—combining Voter CRM, Parallel Tallying (Form 34A/34B), AI Manifesto &amp; Pulse, Targeted Bulk SMS, and War Chest Finance.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onLaunchRegister}
                                className="px-6 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-indigo-600/25 active:scale-95 transition-all"
                            >
                                <span>Create Campaign War Room</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={onCandidateLogin}
                                className="px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs uppercase tracking-widest transition-all"
                            >
                                Candidate / Manager Login
                            </button>
                            {onBookDemo && (
                                <button
                                    type="button"
                                    onClick={onBookDemo}
                                    className="px-5 py-4 rounded-2xl text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider underline underline-offset-4"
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
                                { val: '34A / 34B', label: 'Live Parallel Tally' },
                            ].map(item => (
                                <div key={item.label} className="p-3 rounded-2xl bg-white/5 border border-white/10">
                                    <p className="text-xl font-black text-white">{item.val}</p>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">{item.label}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Live War-Room Preview Card */}
                    <div className="lg:col-span-5">
                        <div className="bg-slate-900/90 border border-white/15 rounded-[2rem] p-6 shadow-2xl space-y-5">
                            <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Live War Room Snapshot</p>
                                    <h3 className="text-lg font-black text-white mt-0.5">Command Intelligence</h3>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-black uppercase">
                                    Active Sync
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-4 rounded-2xl bg-slate-800/80 border border-white/5">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Supporter Share</p>
                                    <p className="text-2xl font-black text-indigo-400 mt-1">64.8%</p>
                                    <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                                        <div className="h-full bg-indigo-500 rounded-full w-[65%]" />
                                    </div>
                                </div>
                                <div className="p-4 rounded-2xl bg-slate-800/80 border border-white/5">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Agents Checked In</p>
                                    <p className="text-2xl font-black text-emerald-400 mt-1">142 / 148</p>
                                    <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2 overflow-hidden">
                                        <div className="h-full bg-emerald-500 rounded-full w-[96%]" />
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/80 to-slate-800/80 border border-indigo-500/20 space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-emerald-400" /> Top Mobilizing Ward
                                    </span>
                                    <span className="font-black text-emerald-400">91% Contacted</span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                        <BarChart3 className="w-3.5 h-3.5 text-indigo-400" /> Parallel Vote Tally
                                    </span>
                                    <span className="font-black text-white">58.4% Lead</span>
                                </div>
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                        <MessageSquare className="w-3.5 h-3.5 text-amber-400" /> Grassroots SMS Reach
                                    </span>
                                    <span className="font-black text-amber-300">Instant Ward Dispatch</span>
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
            </section>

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
                                <div key={f.title} className="p-6 rounded-3xl bg-slate-900 border border-white/10 hover:border-indigo-500/40 transition-all space-y-3">
                                    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${f.color}`}>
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

            {/* Seat-Based Packages */}
            <section id="packages" className="py-16 sm:py-24 border-t border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                    <div className="text-center max-w-2xl mx-auto space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-indigo-400">Transparent Pricing</p>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight">Choose Your Seat Command Package</h2>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {packages.map(pkg => (
                            <div
                                key={pkg.name}
                                className={`p-7 rounded-3xl border flex flex-col justify-between space-y-6 ${
                                    pkg.highlight
                                        ? 'bg-gradient-to-b from-indigo-950/90 to-slate-900 border-indigo-500 shadow-2xl shadow-indigo-600/20'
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
