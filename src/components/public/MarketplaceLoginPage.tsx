import React, { useEffect, useState } from 'react';
import {
    ArrowLeft, ArrowRight, Building2, Car, CheckCircle2, Download, Eye, EyeOff, KeyRound,
    Lock, Mail, Phone, ShieldCheck, ShoppingBag, Smartphone, Sparkles, Store,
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
    const [view, setView] = useState<'login' | 'forgot' | 'otp' | 'sent' | 'reset'>(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            if (params.get('resetToken')) return 'reset';
        }
        return 'login';
    });
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    // Forgot password / recovery states
    const [recoveryMethod, setRecoveryMethod] = useState<'email' | 'phone'>('phone');
    const [recoveryEmail, setRecoveryEmail] = useState('');
    const [recoveryPhone, setRecoveryPhone] = useState('');
    const [otpCode, setOtpCode] = useState('');
    const [resetToken, setResetToken] = useState(() => {
        if (typeof window !== 'undefined') {
            return new URLSearchParams(window.location.search).get('resetToken') || '';
        }
        return '';
    });
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);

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
        setSuccessMsg(null);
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

    const openForgotPassword = () => {
        setError(null);
        setSuccessMsg(null);
        const trimmed = identifier.trim();
        if (trimmed.includes('@')) {
            setRecoveryMethod('email');
            setRecoveryEmail(trimmed);
        } else if (trimmed) {
            setRecoveryMethod('phone');
            setRecoveryPhone(trimmed);
        }
        setView('forgot');
    };

    const handleRequestReset = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setError(null);
        setSuccessMsg(null);
        const target = recoveryMethod === 'email' ? recoveryEmail.trim().toLowerCase() : recoveryPhone.trim();
        if (!target) {
            setError(recoveryMethod === 'email' ? 'Enter your registered email address.' : 'Enter your registered phone number.');
            return;
        }
        setLoading(true);
        try {
            const res = await apiService.resetPassword(target, recoveryMethod);
            if (!res.success) {
                setError(res.message || 'Account verification failed.');
                return;
            }
            if (recoveryMethod === 'email') {
                setView('sent');
            } else {
                setOtpCode('');
                setSuccessMsg(view === 'otp' ? 'A new verification code has been sent to your phone.' : null);
                setView('otp');
            }
        } catch (err: any) {
            setError(err?.message || 'Could not initiate password reset. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMsg(null);
        const cleanOtp = otpCode.replace(/\D/g, '').trim();
        if (!cleanOtp) {
            setError('Enter the verification code sent to your phone.');
            return;
        }
        setLoading(true);
        try {
            const res = await apiService.verifyResetOtp(recoveryPhone.trim(), cleanOtp);
            if (!res.success || !res.resetToken) {
                setError(res.message || 'Invalid or expired verification code.');
                return;
            }
            setResetToken(res.resetToken);
            setNewPassword('');
            setConfirmPassword('');
            setView('reset');
        } catch (err: any) {
            setError(err?.message || 'OTP verification failed.');
        } finally {
            setLoading(false);
        }
    };

    const handleSetNewPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMsg(null);
        if (newPassword.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        const token = resetToken || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('resetToken') || '' : '');
        if (!token) {
            setError('Missing or expired reset token. Please request a new reset.');
            return;
        }
        setLoading(true);
        try {
            const res = await apiService.resetPasswordWithToken(token, newPassword);
            if (!res.success) {
                setError(res.message || 'Failed to update password.');
                return;
            }
            if (typeof window !== 'undefined' && window.location.search.includes('resetToken')) {
                const url = new URL(window.location.href);
                url.searchParams.delete('resetToken');
                window.history.replaceState({}, document.title, url.pathname + url.search);
            }
            setResetToken('');
            setOtpCode('');
            setNewPassword('');
            setConfirmPassword('');
            setPassword('');
            setSuccessMsg('Password updated successfully! You can now sign in with your new password.');
            setView('login');
        } catch (err: any) {
            setError(err?.message || 'Password reset failed.');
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

                    {/* Right Sign-In / Recovery Form */}
                    <div className="w-full max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
                        <div className="text-center space-y-2">
                            <div className="inline-flex lg:hidden items-center justify-center mb-1">
                                <ListfyLogo size={48} className="rounded-2xl shadow-lg" />
                            </div>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-500/15 text-orange-300 text-[10px] font-black uppercase tracking-widest">
                                {view === 'login' ? (
                                    <><ShoppingBag className="w-3 h-3" /> Listfy Direct Portal Login</>
                                ) : (
                                    <><KeyRound className="w-3 h-3" /> Account Password Recovery</>
                                )}
                            </span>
                            <h2 className="text-2xl font-black text-white">
                                {view === 'login' && 'Sign In to Marketplace'}
                                {view === 'forgot' && 'Reset Your Password'}
                                {view === 'otp' && 'Verify Reset Code'}
                                {view === 'sent' && 'Check Your Email'}
                                {view === 'reset' && 'Set New Password'}
                            </h2>
                            <p className="text-xs text-slate-400">
                                {view === 'login' && 'For verified sellers, store owners, landlords, dealers & marketplace buyers.'}
                                {view === 'forgot' && 'Enter your registered phone number or email to receive a reset code or link.'}
                                {view === 'otp' && `Enter the 6-digit verification code sent to ${recoveryPhone}.`}
                                {view === 'sent' && `If an account exists for ${recoveryEmail}, a recovery link has been sent.`}
                                {view === 'reset' && 'Choose a strong new password (at least 6 characters).'}
                            </p>
                        </div>

                        {error && (
                            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-bold">
                                {error}
                            </div>
                        )}

                        {successMsg && (
                            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-start gap-2">
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{successMsg}</span>
                            </div>
                        )}

                        {view === 'login' && (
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
                                    <div className="flex items-center justify-between">
                                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Password
                                        </label>
                                        <button
                                            type="button"
                                            onClick={openForgotPassword}
                                            className="text-[11px] font-bold text-orange-400 hover:text-orange-300"
                                        >
                                            Forgot password?
                                        </button>
                                    </div>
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
                        )}

                        {view === 'forgot' && (
                            <form onSubmit={handleRequestReset} className="space-y-4">
                                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                                    <button
                                        type="button"
                                        onClick={() => { setRecoveryMethod('phone'); setError(null); }}
                                        className={`py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-colors ${recoveryMethod === 'phone' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'}`}
                                    >
                                        Phone OTP
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setRecoveryMethod('email'); setError(null); }}
                                        className={`py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-colors ${recoveryMethod === 'email' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'}`}
                                    >
                                        Email Link
                                    </button>
                                </div>

                                {recoveryMethod === 'phone' ? (
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Registered Phone Number
                                        </label>
                                        <div className="relative">
                                            <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="tel"
                                                required
                                                autoFocus
                                                placeholder="07XX XXX XXX"
                                                value={recoveryPhone}
                                                onChange={e => setRecoveryPhone(e.target.value)}
                                                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                            Registered Email Address
                                        </label>
                                        <div className="relative">
                                            <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="email"
                                                required
                                                autoFocus
                                                placeholder="you@business.co.ke"
                                                value={recoveryEmail}
                                                onChange={e => setRecoveryEmail(e.target.value)}
                                                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                            />
                                        </div>
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF6000] to-[#FF4500] hover:from-orange-500 hover:to-orange-600 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-orange-600/20 disabled:opacity-60"
                                >
                                    {loading ? 'Sending...' : recoveryMethod === 'phone' ? 'Send Reset OTP' : 'Send Recovery Link'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => { setError(null); setSuccessMsg(null); setView('login'); }}
                                    className="w-full py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-white"
                                >
                                    Back to Sign In
                                </button>
                            </form>
                        )}

                        {view === 'otp' && (
                            <form onSubmit={handleVerifyOtp} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                        6-Digit Verification Code
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        maxLength={6}
                                        required
                                        autoFocus
                                        placeholder="······"
                                        value={otpCode}
                                        onChange={e => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        className="w-full py-3.5 px-4 rounded-xl bg-slate-950 border border-slate-700 text-center text-2xl font-black tracking-[0.5em] text-white placeholder:text-slate-600 outline-none focus:border-orange-500"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF6000] to-[#FF4500] hover:from-orange-500 hover:to-orange-600 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-orange-600/20 disabled:opacity-60"
                                >
                                    {loading ? 'Verifying...' : 'Verify Code'}
                                </button>

                                <div className="flex items-center justify-between text-[11px] font-bold">
                                    <button
                                        type="button"
                                        disabled={loading}
                                        onClick={() => handleRequestReset()}
                                        className="text-orange-400 hover:text-orange-300 disabled:opacity-50"
                                    >
                                        Resend code
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setError(null); setSuccessMsg(null); setView('forgot'); }}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Change number
                                    </button>
                                </div>
                            </form>
                        )}

                        {view === 'sent' && (
                            <div className="space-y-4 text-center">
                                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                                    <CheckCircle2 className="w-7 h-7" />
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">
                                    Open the recovery link sent to your email (valid for 1 hour) to set a new password.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => { setError(null); setSuccessMsg(null); setView('login'); }}
                                    className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-black uppercase tracking-widest"
                                >
                                    Return to Sign In
                                </button>
                            </div>
                        )}

                        {view === 'reset' && (
                            <form onSubmit={handleSetNewPassword} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            required
                                            autoFocus
                                            minLength={6}
                                            autoComplete="new-password"
                                            placeholder="Min 6 characters"
                                            value={newPassword}
                                            onChange={e => setNewPassword(e.target.value)}
                                            className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(v => !v)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                        >
                                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            required
                                            minLength={6}
                                            autoComplete="new-password"
                                            placeholder="Re-enter new password"
                                            value={confirmPassword}
                                            onChange={e => setConfirmPassword(e.target.value)}
                                            className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF6000] to-[#FF4500] hover:from-orange-500 hover:to-orange-600 text-white text-xs font-black uppercase tracking-widest shadow-lg shadow-orange-600/20 disabled:opacity-60"
                                >
                                    {loading ? 'Updating Password...' : 'Update Password'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => { setError(null); setSuccessMsg(null); setView('login'); }}
                                    className="w-full py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-white"
                                >
                                    Cancel
                                </button>
                            </form>
                        )}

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
