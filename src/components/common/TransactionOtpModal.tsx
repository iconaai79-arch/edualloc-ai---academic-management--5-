import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Smartphone, Mail, RefreshCw, X, AlertCircle, Lock, ClipboardPaste } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { extractOtpDigits, readOtpFromClipboard, startWebOtpListener } from '../../utils/otpUtils';

export interface TransactionOtpRequest {
    actorUserId?: string;
    actorRole?: string;
    institutionId?: string;
    transferType: string;
    amount: number;
    recipient: string;
    purpose: string;
    fallbackPhone?: string;
    fallbackEmail?: string;
}

interface TransactionOtpModalProps {
    isOpen: boolean;
    request: TransactionOtpRequest | null;
    onClose: () => void;
    onAuthorized: (otpAuthorizationToken: string) => void | Promise<void>;
}

export const TransactionOtpModal: React.FC<TransactionOtpModalProps> = ({
    isOpen,
    request,
    onClose,
    onAuthorized
}) => {
    const [otpCode, setOtpCode] = useState('');
    const [challengeId, setChallengeId] = useState('');
    const [otpToken, setOtpToken] = useState('');
    const [maskedPhone, setMaskedPhone] = useState('');
    const [maskedEmail, setMaskedEmail] = useState('');
    const [sentVia, setSentVia] = useState<string[]>([]);
    const [isSending, setIsSending] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [infoMsg, setInfoMsg] = useState<string | null>(null);
    const [resendCooldown, setResendCooldown] = useState(0);

    const sendOtp = useCallback(async () => {
        if (!request) return;
        setIsSending(true);
        setErrorMsg(null);
        setInfoMsg(null);
        setOtpCode('');
        try {
            const res = await apiService.requestTransactionOtp({
                actorUserId: request.actorUserId,
                actorRole: request.actorRole,
                institutionId: request.institutionId,
                transferType: request.transferType,
                amount: request.amount,
                recipient: request.recipient,
                purpose: request.purpose,
                fallbackPhone: request.fallbackPhone,
                fallbackEmail: request.fallbackEmail
            });
            if (res?.success) {
                setChallengeId(res.challengeId || '');
                setOtpToken(res.otpToken || '');
                setMaskedPhone(res.maskedPhone || '');
                setMaskedEmail(res.maskedEmail || '');
                setSentVia(Array.isArray(res.sentVia) ? res.sentVia : []);
                setInfoMsg(res.message || 'Verification code sent to your registered contact.');
                setResendCooldown(60);
            } else {
                setErrorMsg(res?.message || 'Could not send verification OTP.');
            }
        } catch (err: any) {
            setErrorMsg(err?.message || 'Network error while sending OTP.');
        } finally {
            setIsSending(false);
        }
    }, [request]);

    useEffect(() => {
        if (isOpen && request) {
            sendOtp();
        } else {
            setOtpCode('');
            setChallengeId('');
            setOtpToken('');
            setErrorMsg(null);
            setInfoMsg(null);
            setResendCooldown(0);
        }
    }, [isOpen, request, sendOtp]);

    useEffect(() => {
        if (!isOpen) return;
        const stop = startWebOtpListener((code) => {
            setOtpCode(code);
        }, 6);
        return () => stop();
    }, [isOpen]);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    if (!isOpen || !request) return null;

    const handlePaste = async () => {
        const { code, error } = await readOtpFromClipboard(6);
        if (code) {
            setOtpCode(code);
            setErrorMsg(null);
        } else if (error) {
            setErrorMsg(error);
        }
    };

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        const clean = extractOtpDigits(otpCode, 6);
        if (clean.length !== 6) {
            setErrorMsg('Please enter the 6-digit verification code.');
            return;
        }
        if (!challengeId) {
            setErrorMsg('OTP session not initialized. Please click Resend Code.');
            return;
        }

        setIsVerifying(true);
        setErrorMsg(null);
        try {
            const res = await apiService.verifyTransactionOtp({
                challengeId,
                otpCode: clean,
                otpToken,
                actorUserId: request.actorUserId,
                transferType: request.transferType,
                amount: request.amount,
                recipient: request.recipient
            });
            if (res?.success && res.otpAuthorizationToken) {
                await onAuthorized(res.otpAuthorizationToken);
            } else {
                setErrorMsg(res?.message || 'Invalid or expired verification code.');
            }
        } catch (err: any) {
            setErrorMsg(err?.message || 'Verification failed.');
        } finally {
            setIsVerifying(false);
        }
    };

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-scale-in">
                <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 to-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-white/15 rounded-2xl">
                            <ShieldCheck className="w-6 h-6 text-emerald-300" />
                        </div>
                        <div>
                            <h3 className="text-base font-black tracking-tight">Authorize Transaction</h3>
                            <p className="text-[11px] text-indigo-100">OTP verification required before disbursement</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isVerifying}
                        className="p-1.5 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleVerify} className="p-6 space-y-5">
                    {/* Transaction Summary */}
                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Purpose</span>
                            <span className="font-black text-slate-800 dark:text-white text-right">{request.purpose}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Amount</span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm">
                                KES {Number(request.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold">Recipient</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{request.recipient}</span>
                        </div>
                    </div>

                    {/* Registered Delivery Destinations */}
                    {(maskedPhone || maskedEmail) && (
                        <div className="flex flex-wrap gap-2 text-[11px]">
                            {maskedPhone && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-bold">
                                    <Smartphone className="w-3.5 h-3.5" />
                                    {maskedPhone} {sentVia.includes('SMS') ? '✓' : ''}
                                </span>
                            )}
                            {maskedEmail && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-bold">
                                    <Mail className="w-3.5 h-3.5" />
                                    {maskedEmail} {sentVia.includes('Email') ? '✓' : ''}
                                </span>
                            )}
                        </div>
                    )}

                    {infoMsg && !errorMsg && (
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                            {infoMsg}
                        </div>
                    )}

                    {errorMsg && (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {/* OTP Input */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Enter 6-Digit OTP Code
                            </label>
                            <button
                                type="button"
                                onClick={handlePaste}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                            >
                                <ClipboardPaste className="w-3.5 h-3.5" /> Paste
                            </button>
                        </div>
                        <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(extractOtpDigits(e.target.value, 6))}
                            placeholder="••••••"
                            disabled={isSending || isVerifying}
                            className="w-full text-center text-2xl font-black tracking-[0.6em] py-3.5 px-4 rounded-2xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                            autoFocus
                        />
                    </div>

                    <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Code expires in 5 minutes</span>
                        <button
                            type="button"
                            onClick={sendOtp}
                            disabled={isSending || resendCooldown > 0}
                            className="inline-flex items-center gap-1.5 font-bold text-indigo-600 hover:text-indigo-700 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
                            {isSending ? 'Sending...' : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                        </button>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isVerifying}
                            className="flex-1 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSending || isVerifying || otpCode.length !== 6}
                            className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                        >
                            <Lock className="w-3.5 h-3.5" />
                            {isVerifying ? 'Authorizing...' : 'Verify & Disburse'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
