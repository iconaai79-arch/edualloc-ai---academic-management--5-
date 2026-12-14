import React from 'react';

interface PhotoApertureLoaderProps {
    message?: string;
    subtext?: string;
    fullScreen?: boolean;
}

/**
 * Lightweight pure-SVG + CSS DSLR Camera Aperture & Autofocus Viewfinder loader
 * designed specifically for Event Photo Galleries, Photographer Studio & Print Lab.
 */
export const PhotoApertureLoader: React.FC<PhotoApertureLoaderProps> = ({
    message = 'Focusing Event Gallery...',
    subtext = 'Preparing crisp high-resolution previews',
    fullScreen = true,
}) => {
    return (
        <div
            className={`${
                fullScreen ? 'min-h-screen' : 'min-h-[340px] py-16'
            } w-full flex flex-col items-center justify-center bg-slate-950 text-white relative overflow-hidden select-none px-4`}
        >
            <style>{`
                @keyframes apertureSpin {
                    0% { transform: rotate(0deg) scale(1); }
                    45% { transform: rotate(42deg) scale(0.84); }
                    55% { transform: rotate(42deg) scale(0.84); }
                    100% { transform: rotate(90deg) scale(1); }
                }
                @keyframes shutterFlash {
                    0%, 42%, 62%, 100% { opacity: 0; transform: scale(0.75); }
                    50% { opacity: 0.75; transform: scale(1.18); }
                }
                @keyframes bracketFocus {
                    0%, 100% { transform: scale(1.08); opacity: 0.55; }
                    48%, 56% { transform: scale(0.94); opacity: 1; }
                }
                @keyframes focusDot {
                    0%, 40%, 100% { opacity: 0.25; transform: scale(0.8); }
                    50%, 65% { opacity: 1; transform: scale(1.25); }
                }
                .photo-aperture-iris {
                    transform-origin: 60px 60px;
                    animation: apertureSpin 2.1s cubic-bezier(0.65, 0, 0.35, 1) infinite;
                }
                .photo-shutter-flash {
                    transform-origin: 60px 60px;
                    animation: shutterFlash 2.1s ease-in-out infinite;
                }
                .photo-vf-brackets {
                    transform-origin: 60px 60px;
                    animation: bracketFocus 2.1s cubic-bezier(0.65, 0, 0.35, 1) infinite;
                }
                .photo-focus-dot {
                    transform-origin: 60px 60px;
                    animation: focusDot 2.1s ease-in-out infinite;
                }
            `}</style>

            {/* Ambient darkroom studio glow */}
            <div className="pointer-events-none absolute w-72 h-72 rounded-full bg-rose-500/15 blur-3xl -top-16 -right-12" />
            <div className="pointer-events-none absolute w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl -bottom-16 -left-12" />

            <div className="relative flex flex-col items-center gap-5 z-10">
                {/* DSLR Viewfinder + 6-Blade Aperture SVG */}
                <div className="relative w-32 h-32 flex items-center justify-center">
                    <svg viewBox="0 0 120 120" className="w-32 h-32 overflow-visible" aria-hidden="true">
                        <defs>
                            <linearGradient id="lensRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#f43f5e" />
                                <stop offset="50%" stopColor="#fbbf24" />
                                <stop offset="100%" stopColor="#6366f1" />
                            </linearGradient>
                            <radialGradient id="flashGlow" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                                <stop offset="50%" stopColor="#fde68a" stopOpacity="0.35" />
                                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                            </radialGradient>
                        </defs>

                        {/* Autofocus Corner Brackets */}
                        <g className="photo-vf-brackets" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" fill="none">
                            <path d="M12 28 L12 12 L28 12" />
                            <path d="M92 12 L108 12 L108 28" />
                            <path d="M108 92 L108 108 L92 108" />
                            <path d="M28 108 L12 108 L12 92" />
                        </g>

                        {/* Outer Lens Barrel Ring */}
                        <circle cx="60" cy="60" r="38" fill="#0f172a" stroke="url(#lensRingGrad)" strokeWidth="2.5" />
                        <circle cx="60" cy="60" r="32" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="3 4" />

                        {/* 6-Blade Rotating Aperture Iris */}
                        <g className="photo-aperture-iris">
                            {[0, 60, 120, 180, 240, 300].map(angle => (
                                <path
                                    key={angle}
                                    d="M60 28 L79 44 L66 56 L51 39 Z"
                                    fill="rgba(248,250,252,0.14)"
                                    stroke="url(#lensRingGrad)"
                                    strokeWidth="1.4"
                                    strokeLinejoin="round"
                                    transform={`rotate(${angle} 60 60)`}
                                />
                            ))}
                        </g>

                        {/* Shutter Flash Pulse */}
                        <circle cx="60" cy="60" r="24" fill="url(#flashGlow)" className="photo-shutter-flash" />

                        {/* Center AF Lock Dot */}
                        <circle cx="60" cy="60" r="4.5" fill="#10b981" className="photo-focus-dot" />
                    </svg>
                </div>

                {/* Camera HUD Telemetry Line */}
                <div className="flex items-center gap-3 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[10px] tracking-widest text-slate-300 uppercase">
                    <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        AF-LOCK
                    </span>
                    <span className="text-slate-600">|</span>
                    <span>f/1.8</span>
                    <span className="text-slate-600">|</span>
                    <span>1/250s</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-amber-300">RAW HD</span>
                </div>

                <div className="text-center space-y-1">
                    <p className="text-sm sm:text-base font-black tracking-tight text-white">{message}</p>
                    {subtext && <p className="text-xs text-slate-400">{subtext}</p>}
                </div>
            </div>
        </div>
    );
};

export default PhotoApertureLoader;
