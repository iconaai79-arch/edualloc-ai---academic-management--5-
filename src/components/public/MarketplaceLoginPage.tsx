import React, { useEffect, useState } from 'react';
import {
    ArrowLeft, ArrowRight, Building2, Car, Download, Eye, EyeOff, Lock, Mail,
    ShieldCheck, ShoppingBag, Smartphone, Sparkles, Store,
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { ListfyLogo } from '../common/ListfyLogo';
import type { User } from '../../types';

interface Props {
    onLoginSuccess?: (user: User) => void;
    onBackToMarketplace?: () => void;
}

export const MarketplaceLoginPage: React.FC<Props> = ({
    onLoginSuccess,
    onBackToMarketplace,
}) => {
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isNativeApp = typeof window !== 'undefined' && (
        Boolean((window as any).Capacitor?.isNativePlatform?.()) ||
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true ||
        /\bwv\b/i.test(navigator.userAgent || '') ||
        document.referrer.startsWith('android-app://')
    );

    useEffect(() => {
        document.title = 'Sign In | Listfy Marketplace';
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
                setError(res?.message || 'Invalid email/phone or password. Please try again.');
                return;
            }
            apiService.storeSession(res.user);
            if (onLoginSuccess) {
                onLoginSuccess(res.user);
            }
            window.location.href = `${window.location.origin}/`;
        } catch (err: any) {
            setError(err?.message || 'Could not sign in right now. Check your connection and try again.');
        } finally {
            setLoading(false);
        }
    };

    const goBackToMarketplace = () => {
        if (onBackToMarketplace) onBackToMarketplace();
        else window.location.href = `${window.location.origin}/?view=marketplace`;
    };

    return (
        <div
            className="min-h-screen bg-slate-950 text-white flex flex-col justify-between"
            style={{
                paddingTop: isNativeApp ? 'max(env(safe-area-inset-top, 0px), 24px)' : undefined,
                paddingBottom: isNativeApp ? 'max(env(safe-area-inset-bottom, 0px), 24px)' : undefined,
            }}
        >
            {/* Top Bar */}
            <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
                <button
                    type="button"
                    onClick={goBackToMarketplace}
                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-300 hover:text-white"
                >
                    <ArrowLeft className="w-4 h-4" /> Browse Marketplace
                </button>
                {!isNativeApp && (
                    <a
                        href="/downloads/EduAI-Marketplace.apk"
                        download="EduAI-Marketplace.apk"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/30 text-orange-300 text-[11px] font-black uppercase tracking-wider"
                    >
                        <Download className="w-3.5 h-3.5" /> Get Android App (.APK)
                    </a>
                )}
            </header>

            {/* Main Card */}
            <main className="flex-1 flex items-center justify-center px-4 py-6">
                <div className="max-w-5xl w-full grid lg:grid-cols-2 gap-8 items-center">
                    {/* Left Branding Column */}
                    <div className="space-y-6 hidden lg:block">
                        <div className="inline-flex items-center gap-3">
                            <ListfyLogo size={52} className="rounded-2xl shadow-lg" />
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-3xl font-black tracking-tight">
                                        List<span className="text-orange-400">fy</span>
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-orange-500 text-slate-950 text-[10px] font-black uppercase">
                                        Marketplace
                                    </span>
                                </div>
                                <p className="text-xs text-slate-400 font-semibold">Direct Seller &amp; Buyer Portal</p>
                            </div>
                        </div>

                        <h1 className="text-4xl font-black tracking-tight leading-tight">
                            Manage your store, listings, orders &amp; M-Pesa sales in <span className="text-orange-400">one portal</span>.
                        </h1>

                        <p className="text-sm text-slate-300 leading-relaxed">
                            Sign in directly to your Listfy Marketplace account to publish wholesale products, vehicles, properties, hospitality stays, and respond to verified buyer RFQs.
                        </p>

                        <div className="grid grid-cols-2 gap-3 pt-2">
                            {[
                                { icon: Store, title: 'Retail & Wholesale', sub: 'Inventory, POS & Online Storefront' },
                                { icon: Building2, title: 'Properties & Rentals', sub: 'Listings, Leads & Tenant Portal' },
                                { icon: Car, title: 'Auto & Showrooms', sub: 'Verified Vehicles & Inquiries' },
                                { icon: Smartphone, title: 'Instant M-Pesa', sub: 'Automated Payments & Receipts' },
                            ].map(item => {
                                const Icon = item.icon;
                                return (
                                    <div key={item.title} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                                        <Icon className="w-4 h-4 text-orange-400" />
                                        <p className="text-xs font-black text-white">{item.title}</p>
                                        <p className="text-[11px] text-slate-400">{item.sub}</p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Sign-In Form */}
                    <div className="w-full max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
                        <div className="text-center space-y-2">
                            <div className="inline-flex lg:hidden items-center justify-center mb-1">
                                <ListfyLogo size={48} className="rounded-2xl shadow-lg" />
                            </div>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-500/15 text-orange-300 text-[10px] font-black uppercase tracking-widest">
                                <ShoppingBag className="w-3 h-3" /> Listfy Direct Portal Login
                            </span>
                            <h2 className="text-2xl font-black text-white">Sign In to Marketplace</h2>
                            <p className="text-xs text-slate-400">
                                For verified sellers, store owners, landlords, dealers &amp; marketplace buyers.
                            </p>
                        </div>

                        {error && (
                            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-bold">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                    Email or Phone Number
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        required
                                        autoComplete="username"
                                        placeholder="you@business.co.ke or 07XX..."
                                        value={identifier}
                                        onChange={e => setIdentifier(e.target.value)}
                                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                    Password
                                </label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(v => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF6000] to-[#FF4500] hover:from-orange-500 hover:to-orange-600 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-orange-600/20 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                                <span>{loading ? 'Signing In...' : 'Sign In to Portal'}</span>
                                {!loading && <ArrowRight className="w-4 h-4" />}
                            </button>
                        </form>

                        <div className="pt-4 border-t border-slate-800 space-y-3 text-center">
                            <p className="text-xs text-slate-400">
                                Want to sell on Listfy Marketplace?
                            </p>
                            <button
                                type="button"
                                onClick={() => { window.location.href = `${window.location.origin}/?view=marketplace&onboard=1`; }}
                                className="w-full py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
                            >
                                <Sparkles className="w-3.5 h-3.5" /> Onboard Your Business Free
                            </button>
                            {!isNativeApp && (
                                <a
                                    href="/downloads/EduAI-Marketplace.apk"
                                    download="EduAI-Marketplace.apk"
                                    className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-2"
                                >
                                    <Download className="w-3.5 h-3.5 text-orange-400" /> Download Listfy Marketplace Android App (.APK)
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <footer className="py-4 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Secured by EduAI Marketplace · M-Pesa Verified Sellers</span>
            </footer>
        </div>
    );
};

export default MarketplaceLoginPage;
