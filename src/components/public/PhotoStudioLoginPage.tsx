import React, { useEffect, useState } from 'react';
import {
    Camera, Cloud, Eye, EyeOff, Lock, Mail, ArrowRight, ShieldCheck, Users, Smartphone, Download
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import type { User } from '../../types';

interface Props {
    onLoginSuccess?: (user: User) => void;
    onOpenRegister?: () => void;
    onBackToGalleries?: () => void;
}

export const PhotoStudioLoginPage: React.FC<Props> = ({
    onLoginSuccess,
    onOpenRegister,
    onBackToGalleries,
}) => {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const staffInvite = urlParams?.get('staff_invite') || '';

    useEffect(() => {
        document.title = 'Sign In | EduAI Photo Studio';
        document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach(el => {
            el.setAttribute('href', '/photo_studio_icon_192.png');
            if (el.getAttribute('rel')?.includes('icon')) el.setAttribute('type', 'image/png');
        });
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanId = identifier.trim();
        if (!cleanId || !password) {
            setError('Enter your email or phone number and password.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const res = await apiService.login(cleanId, password);
            if (!res?.success || !res.user) {
                setError(res?.message || 'Invalid studio email/phone or password. Please try again.');
                return;
            }
            apiService.setSession(res.user);
            if (onLoginSuccess) {
                onLoginSuccess(res.user);
            }
            const nextUrl = staffInvite
                ? `${window.location.origin}/?view=photos&staff_invite=${encodeURIComponent(staffInvite)}`
                : `${window.location.origin}/?view=photos&studio=1`;
            window.location.href = nextUrl;
        } catch (err: any) {
            setError(err?.message || 'Could not sign in right now. Check your connection and try again.');
        } finally {
            setLoading(false);
        }
    };

    const goRegister = () => {
        if (onOpenRegister) onOpenRegister();
        else window.location.href = `${window.location.origin}/?view=register&module=event_photos`;
    };

    const goGalleries = () => {
        if (onBackToGalleries) onBackToGalleries();
        else window.location.href = `${window.location.origin}/?view=photos`;
    };

    return (
        <div className="min-h-screen bg-slate-950 text-white relative overflow-hidden flex flex-col">
            {/* Subtle studio lighting accents */}
            <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-rose-600/15 blur-3xl pointer-events-none" />

            {/* Top bar */}
            <header className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
                <button type="button" onClick={goGalleries} className="flex items-center gap-3 text-left">
                    <img
                        src="/photo_studio_icon_192.png"
                        alt="EduAI Photo Studio"
                        className="w-10 h-10 rounded-xl shadow-lg object-cover"
                    />
                    <div>
                        <p className="text-sm font-black tracking-tight text-white">EduAI Photo Studio</p>
                        <p className="text-[11px] text-slate-400">Cloud Vault · Event Galleries · Team OS</p>
                    </div>
                </button>
                <div className="flex items-center gap-2">
                    <a
                        href="/downloads/EduAI-Photo-Studio.apk"
                        download="EduAI-Photo-Studio.apk"
                        className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black uppercase tracking-wider text-slate-100"
                    >
                        <Download className="w-3.5 h-3.5 text-emerald-400" /> Android App
                    </a>
                    <button
                        type="button"
                        onClick={goGalleries}
                        className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300"
                    >
                        Live Galleries
                    </button>
                </div>
            </header>

            {/* Main content */}
            <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12 grid lg:grid-cols-12 gap-10 items-center">
                {/* Left Brand Pitch */}
                <div className="lg:col-span-6 space-y-6 hidden lg:block">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-[11px] font-black uppercase tracking-widest">
                        <Camera className="w-3.5 h-3.5" /> Photographer &amp; Studio Crew Portal
                    </span>
                    <h1 className="text-4xl font-black tracking-tight leading-tight">
                        Shoot, store in <span className="text-emerald-400">Cloud Vault</span>, deliver &amp; get paid via M-Pesa.
                    </h1>
                    <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
                        Sign in to manage your event galleries, client bookings, Cloud Vault RAW storage, Studio SMS alerts, production queue, and team payroll.
                    </p>
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        {[
                            { icon: Cloud, title: 'M-Pesa Cloud Vault', desc: '100 GB from KES 300/mo with payment-locked delivery' },
                            { icon: Users, title: 'Team & Production Queue', desc: 'Shooters, editors & print desk with role-based access' },
                            { icon: Smartphone, title: 'Instant M-Pesa & NCBA', desc: 'Sell soft copies, prints & frames with owner-only cashout' },
                            { icon: ShieldCheck, title: 'Watermarked Previews', desc: 'Clean HD originals stay locked until payment clears' },
                        ].map(item => {
                            const Icon = item.icon;
                            return (
                                <div key={item.title} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
                                    <Icon className="w-4 h-4 text-indigo-400" />
                                    <p className="text-xs font-black text-white">{item.title}</p>
                                    <p className="text-[11px] text-slate-400 leading-snug">{item.desc}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Right Login Card */}
                <div className="lg:col-span-6 w-full max-w-md mx-auto">
                    <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
                        <div className="space-y-1.5 text-center sm:text-left">
                            <div className="flex items-center justify-center sm:justify-start gap-2.5 lg:hidden mb-3">
                                <img src="/photo_studio_icon_192.png" alt="EduAI Photos" className="w-11 h-11 rounded-2xl shadow" />
                            </div>
                            <h2 className="text-2xl font-black tracking-tight text-white">Studio Sign In</h2>
                            <p className="text-xs text-slate-400">
                                For Studio Owners, Second Shooters, Editors, Print Desk &amp; Front Desk staff.
                            </p>
                        </div>

                        {staffInvite && (
                            <div className="p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/30 text-xs text-indigo-200 font-semibold">
                                You have a pending studio team invite. Sign in with your account to activate your staff access automatically.
                            </div>
                        )}

                        {error && (
                            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 font-bold">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <label className="block space-y-1.5">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Email or Phone Number
                                </span>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        required
                                        autoComplete="username"
                                        placeholder="e.g. studio@email.com or 0712 345 678"
                                        value={identifier}
                                        onChange={e => setIdentifier(e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                                    />
                                </div>
                            </label>

                            <label className="block space-y-1.5">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Password
                                </span>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        placeholder="Enter your studio password"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(v => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                        title={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </label>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-600/30 inline-flex items-center justify-center gap-2 disabled:opacity-50 transition"
                            >
                                {loading ? 'Signing In...' : 'Sign In to Photo Studio'}
                                {!loading && <ArrowRight className="w-4 h-4" />}
                            </button>
                        </form>

                        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                            <span className="text-slate-400">New photographer or studio?</span>
                            <button
                                type="button"
                                onClick={goRegister}
                                className="font-black text-emerald-400 hover:text-emerald-300 uppercase tracking-wider text-[11px]"
                            >
                                Create Free Studio Account →
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            <footer className="relative z-10 text-center text-[11px] text-slate-500 py-5">
                © {new Date().getFullYear()} EduAI Photo Studio · Cloud Vault &amp; Event Galleries
            </footer>
        </div>
    );
};

export default PhotoStudioLoginPage;
