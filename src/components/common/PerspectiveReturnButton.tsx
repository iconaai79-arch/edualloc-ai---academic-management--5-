
import React, { useState } from 'react';
import { Role } from '../../types';
import { ArrowRightOnRectangleIcon } from '../icons/ArrowRightOnRectangleIcon';

export const PerspectiveReturnButton: React.FC<{
    role: Role | null;
    isImpersonatedSession?: boolean;
    impersonatorType?: 'super_admin' | 'reseller' | null;
    onReturn: () => void;
    onAccessAlumnaPortal?: (school: any) => void;
    onRestoreSession?: () => void;
    hasCurrentUser?: boolean;
    isPublicView?: boolean;
    hideReturnToLogin?: boolean;
}> = ({ role, isImpersonatedSession, impersonatorType, onReturn, onRestoreSession, hasCurrentUser, isPublicView, hideReturnToLogin }) => {
    const [isPinnedOpen, setIsPinnedOpen] = useState<boolean>(() => {
        try {
            return localStorage.getItem('eduai_return_btn_pinned') === 'true';
        } catch {
            return false;
        }
    });

    const togglePinned = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsPinnedOpen(prev => {
            const next = !prev;
            try {
                localStorage.setItem('eduai_return_btn_pinned', String(next));
            } catch {}
            return next;
        });
    };

    const isMarketplaceHost = typeof window !== 'undefined' && (
        window.location.hostname === 'marketplace.eduai.co.ke' || 
        window.location.hostname.includes('marketplace') ||
        new URLSearchParams(window.location.search).get('view') === 'marketplace' ||
        new URLSearchParams(window.location.search).get('view') === 'auto_market' ||
        new URLSearchParams(window.location.search).get('view') === 'showroom'
    );
    const isShowcaseHost = typeof window !== 'undefined' && (
        window.location.hostname === 'www.eduai.co.ke' ||
        window.location.hostname === 'eduai.co.ke' ||
        window.location.hostname === 'showcase.eduai.co.ke' ||
        window.location.hostname.includes('showcase') ||
        new URLSearchParams(window.location.search).get('view') === 'showcase' ||
        new URLSearchParams(window.location.search).get('view') === 'marketing'
    );

    if (!role && !isImpersonatedSession && hasCurrentUser) return null;
    if (!hasCurrentUser && !isPublicView) return null;
    if (!hasCurrentUser && (hideReturnToLogin || isMarketplaceHost || isShowcaseHost)) return null;

    const isReseller = impersonatorType === 'reseller';
    const mainLabel = isImpersonatedSession
        ? (isReseller ? 'Return to Reseller Portal' : 'Return to Super Admin')
        : (role || '').replace('_', ' ');
    const subLabel = isImpersonatedSession ? (isReseller ? 'Reseller Access' : 'System Access') : 'Viewing as';

    return (
        <div className={`fixed ${isPublicView ? 'top-6 right-6 md:bottom-12 md:right-12' : 'bottom-4 left-3'} z-[200] animate-fade-in-up no-print flex flex-col gap-2`}>
            {(role || isImpersonatedSession) && (
                <div className={`group inline-flex items-center p-1 bg-slate-900/95 backdrop-blur-sm text-white rounded-full shadow-2xl border-2 transition-all duration-200 ${isReseller ? 'border-emerald-500 hover:border-emerald-400' : 'border-indigo-500 hover:border-indigo-400'}`}>
                    <button
                        type="button"
                        onClick={isImpersonatedSession ? onRestoreSession : onReturn}
                        title={mainLabel}
                        className="flex items-center gap-0 group-hover:gap-2.5 transition-all duration-200 focus:outline-none"
                    >
                        <div className={`w-9 h-9 ${isReseller ? 'bg-emerald-600 group-hover:bg-emerald-500' : 'bg-indigo-600 group-hover:bg-indigo-500'} rounded-full flex items-center justify-center shadow-lg transition-colors shrink-0`}>
                            <ArrowRightOnRectangleIcon className="w-4 h-4 text-white" />
                        </div>
                        <div className={`text-left overflow-hidden whitespace-nowrap transition-all duration-200 ${isPinnedOpen ? 'max-w-[220px] opacity-100 pr-2' : 'max-w-0 opacity-0 group-hover:max-w-[220px] group-hover:opacity-100 group-hover:pr-2'}`}>
                            <p className={`text-[9px] font-black uppercase tracking-widest opacity-80 ${isReseller ? 'text-emerald-200' : 'text-indigo-200'}`}>
                                {subLabel}
                            </p>
                            <p className="text-xs font-black uppercase tracking-tight text-white">
                                {mainLabel}
                            </p>
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={togglePinned}
                        title={isPinnedOpen ? 'Collapse button' : 'Keep button expanded'}
                        aria-label={isPinnedOpen ? 'Collapse return button' : 'Expand return button'}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0 mr-0.5"
                    >
                        <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${isPinnedOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                        </svg>
                    </button>
                </div>
            )}
            {!hasCurrentUser && (
                <div className="group inline-flex items-center p-1 bg-slate-900/95 backdrop-blur-sm text-white rounded-full shadow-2xl border-2 border-orange-500 transition-all duration-200">
                    <button
                        type="button"
                        onClick={onReturn}
                        title="Return to Login"
                        className="flex items-center gap-0 group-hover:gap-2.5 transition-all duration-200 focus:outline-none"
                    >
                        <div className="w-9 h-9 bg-orange-600 rounded-full flex items-center justify-center shadow-lg group-hover:bg-orange-500 transition-colors shrink-0">
                            <ArrowRightOnRectangleIcon className="w-4 h-4 text-white" />
                        </div>
                        <div className={`text-left overflow-hidden whitespace-nowrap transition-all duration-200 ${isPinnedOpen ? 'max-w-[180px] opacity-100 pr-2' : 'max-w-0 opacity-0 group-hover:max-w-[180px] group-hover:opacity-100 group-hover:pr-2'}`}>
                            <p className="text-[9px] font-black uppercase tracking-widest opacity-80 text-orange-200">Public Access</p>
                            <p className="text-xs font-black uppercase tracking-tight text-white">Return to Login</p>
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={togglePinned}
                        title={isPinnedOpen ? 'Collapse button' : 'Keep button expanded'}
                        aria-label={isPinnedOpen ? 'Collapse return button' : 'Expand return button'}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0 mr-0.5"
                    >
                        <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${isPinnedOpen ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
};
