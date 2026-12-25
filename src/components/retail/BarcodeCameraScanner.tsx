import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, CheckCircle2, AlertTriangle } from 'lucide-react';

interface BarcodeCameraScannerProps {
    title?: string;
    subtitle?: string;
    continuous?: boolean;
    onScan: (value: string) => void;
    onClose: () => void;
}

export function playScanBeep(kind: 'ok' | 'error' = 'ok') {
    try {
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === 'ok' ? 'sine' : 'square';
        osc.frequency.value = kind === 'ok' ? 1200 : 280;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + (kind === 'ok' ? 0.09 : 0.22));
        setTimeout(() => ctx.close().catch(() => {}), 300);
    } catch {
        // Ignore audio errors on restricted browsers
    }
}

export const BarcodeCameraScanner: React.FC<BarcodeCameraScannerProps> = ({
    title = 'Camera Barcode / Serial Scanner',
    subtitle = 'Point your camera at the barcode, IMEI, or serial number label.',
    continuous = true,
    onScan,
    onClose
}) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const rafRef = useRef<number | null>(null);
    const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
    const onScanRef = useRef(onScan);
    onScanRef.current = onScan;

    const [status, setStatus] = useState<'starting' | 'active' | 'unsupported' | 'error'>('starting');
    const [errorMsg, setErrorMsg] = useState('');
    const [lastCode, setLastCode] = useState('');
    const [scanCount, setScanCount] = useState(0);

    useEffect(() => {
        let cancelled = false;

        const stopCamera = () => {
            if (rafRef.current != null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
        };

        const start = async () => {
            const BarcodeDetectorCtor = (window as any).BarcodeDetector;
            if (!BarcodeDetectorCtor) {
                setStatus('unsupported');
                setErrorMsg('Live camera scanning is not supported in this browser. Use Chrome/Edge on Android or plug in a USB/Bluetooth barcode scanner.');
                return;
            }

            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                setStatus('unsupported');
                setErrorMsg('Camera access is unavailable (requires HTTPS or localhost). Use a USB/Bluetooth scanner or type/paste the serial number.');
                return;
            }

            let detector: any;
            try {
                const desiredFormats = [
                    'code_128', 'code_39', 'code_93', 'ean_13', 'ean_8',
                    'upc_a', 'upc_e', 'qr_code', 'itf', 'codabar', 'data_matrix'
                ];
                let formats = desiredFormats;
                if (typeof BarcodeDetectorCtor.getSupportedFormats === 'function') {
                    const supported: string[] = await BarcodeDetectorCtor.getSupportedFormats().catch(() => []);
                    const filtered = desiredFormats.filter(f => supported.includes(f));
                    if (filtered.length > 0) formats = filtered;
                }
                detector = new BarcodeDetectorCtor({ formats });
            } catch {
                detector = new BarcodeDetectorCtor();
            }

            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: 'environment' },
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    },
                    audio: false
                });
                if (cancelled) {
                    stream.getTracks().forEach(t => t.stop());
                    return;
                }
                streamRef.current = stream;
                const video = videoRef.current;
                if (!video) return;
                video.srcObject = stream;
                await video.play();
                setStatus('active');

                const detectLoop = async () => {
                    if (cancelled || !videoRef.current) return;
                    if (videoRef.current.readyState >= 2) {
                        try {
                            const codes = await detector.detect(videoRef.current);
                            if (Array.isArray(codes) && codes.length > 0) {
                                const rawVal = String(codes[0]?.rawValue || '').trim();
                                const now = Date.now();
                                if (
                                    rawVal &&
                                    (rawVal !== lastScanRef.current.code || now - lastScanRef.current.time > 1400)
                                ) {
                                    lastScanRef.current = { code: rawVal, time: now };
                                    setLastCode(rawVal);
                                    setScanCount(c => c + 1);
                                    playScanBeep('ok');
                                    try { navigator.vibrate?.(60); } catch {}
                                    onScanRef.current(rawVal);
                                    if (!continuous) {
                                        stopCamera();
                                        onClose();
                                        return;
                                    }
                                }
                            }
                        } catch {
                            // Ignore transient frame detection errors
                        }
                    }
                    rafRef.current = requestAnimationFrame(detectLoop);
                };

                rafRef.current = requestAnimationFrame(detectLoop);
            } catch (err: any) {
                setStatus('error');
                setErrorMsg(err?.message || 'Could not access the camera. Check browser camera permissions.');
            }
        };

        start();

        return () => {
            cancelled = true;
            stopCamera();
        };
    }, [continuous, onClose]);

    return (
        <div className="fixed inset-0 z-[700] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
            <div
                className="w-full max-w-md bg-slate-900 text-white rounded-3xl overflow-hidden border border-slate-700 shadow-2xl"
                onClick={e => e.stopPropagation()}
            >
                <div className="px-5 py-4 flex items-center justify-between border-b border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 shrink-0">
                            <Camera className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h4 className="text-xs font-black uppercase tracking-wider truncate">{title}</h4>
                            <p className="text-[10px] text-slate-400 truncate">{subtitle}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden">
                    <video
                        ref={videoRef}
                        playsInline
                        muted
                        className={`w-full h-full object-cover ${status === 'active' ? 'opacity-100' : 'opacity-0'}`}
                    />

                    {status === 'active' && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="w-3/4 h-1/2 border-2 border-emerald-400/90 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] relative">
                                <div className="absolute left-2 right-2 top-1/2 h-0.5 bg-rose-500/90 shadow-[0_0_8px_rgba(244,63,94,0.9)] animate-pulse" />
                            </div>
                        </div>
                    )}

                    {status === 'starting' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300">
                            <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Starting camera...</span>
                        </div>
                    )}

                    {(status === 'unsupported' || status === 'error') && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                            <AlertTriangle className="w-10 h-10 text-amber-400" />
                            <p className="text-xs font-bold text-slate-200 leading-relaxed">{errorMsg}</p>
                        </div>
                    )}
                </div>

                <div className="px-5 py-3.5 bg-slate-950 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                        {lastCode ? (
                            <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span className="text-[11px] font-mono text-emerald-300 truncate">{lastCode}</span>
                            </>
                        ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Ready to scan...
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {scanCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                                {scanCount} scanned
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider"
                        >
                            Done
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
