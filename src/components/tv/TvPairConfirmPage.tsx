import React, { useState } from 'react';
import { CheckCircle2, Tv } from 'lucide-react';
import { DEFAULT_TV_PLAYLIST, type TvSlideId } from '../../utils/tvDisplayUtils';

interface TvPairConfirmPageProps {
    initialCode?: string;
    institutionId?: string;
    institutionName?: string;
    onBack?: () => void;
}

const SLIDE_LABELS: Record<TvSlideId, string> = {
    overview: 'Overview KPIs',
    timetable: 'Live Timetable',
    attendance: 'Attendance Feed',
    transport: 'Transport Board',
    notices: 'Notices & Events',
    photos: 'Event Photo Wall',
};

export const TvPairConfirmPage: React.FC<TvPairConfirmPageProps> = ({
    initialCode = '',
    institutionId = '',
    institutionName = '',
    onBack,
}) => {
    const [code, setCode] = useState(initialCode.toUpperCase());
    const [instId, setInstId] = useState(institutionId);
    const [deviceName, setDeviceName] = useState('Main Reception TV');
    const [dwellSeconds, setDwellSeconds] = useState(15);
    const [tickerText, setTickerText] = useState('');
    const [playlist, setPlaylist] = useState<TvSlideId[]>([...DEFAULT_TV_PLAYLIST]);
    const [submitting, setSubmitting] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const toggleSlide = (id: TvSlideId) => {
        setPlaylist(prev => (prev.includes(id) ? (prev.length > 1 ? prev.filter(s => s !== id) : prev) : [...prev, id]));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            const res = await fetch('/api/tv-display?action=pair_approve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: code.trim().toUpperCase(),
                    institutionId: instId.trim(),
                    deviceName: deviceName.trim(),
                    playlist,
                    dwellSeconds,
                    tickerText: tickerText.trim() || undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Could not pair TV.');
            setDone(true);
        } catch (err: any) {
            setError(err?.message || 'Pairing failed.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-8 space-y-6 shadow-2xl">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center">
                        <Tv className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black">Pair Smart TV Screen</h1>
                        <p className="text-xs text-slate-400">Works with LG webOS &amp; Android TV</p>
                    </div>
                </div>

                {done ? (
                    <div className="text-center py-8 space-y-4">
                        <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto" />
                        <h2 className="text-2xl font-black">TV Paired Successfully</h2>
                        <p className="text-sm text-slate-400">Your TV screen will switch to live mode automatically within a few seconds.</p>
                        {onBack && (
                            <button onClick={onBack} className="px-6 py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase cursor-pointer">
                                Back to Portal
                            </button>
                        )}
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="text-[10px] font-black uppercase text-slate-400">Pairing Code (shown on TV)</label>
                            <input
                                required
                                value={code}
                                onChange={e => setCode(e.target.value.toUpperCase())}
                                placeholder="AB23CD"
                                className="mt-1 w-full px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 font-mono text-lg font-black tracking-widest uppercase"
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase text-slate-400">Institution ID {institutionName ? `(${institutionName})` : ''}</label>
                            <input
                                required
                                value={instId}
                                onChange={e => setInstId(e.target.value)}
                                placeholder="Sign in to portal first or paste Institution ID"
                                className="mt-1 w-full px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400">Screen Name</label>
                                <input value={deviceName} onChange={e => setDeviceName(e.target.value)} className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold" />
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase text-slate-400">Seconds / Slide</label>
                                <input type="number" min={5} max={120} value={dwellSeconds} onChange={e => setDwellSeconds(Number(e.target.value))} className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold" />
                            </div>
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase text-slate-400">Bottom Ticker Message (Optional)</label>
                            <input value={tickerText} onChange={e => setTickerText(e.target.value)} placeholder="Defaults to latest announcements" className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold" />
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase text-slate-400">Screens to Rotate</label>
                            <div className="mt-1.5 grid grid-cols-2 gap-2">
                                {DEFAULT_TV_PLAYLIST.map(id => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => toggleSlide(id)}
                                        className={`px-3 py-2 rounded-xl border text-xs font-bold text-left cursor-pointer ${
                                            playlist.includes(id) ? 'bg-indigo-600/25 border-indigo-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'
                                        }`}
                                    >
                                        {SLIDE_LABELS[id]}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {error && <p className="text-xs font-bold text-rose-400 bg-rose-950/50 border border-rose-800 p-3 rounded-xl">{error}</p>}

                        <button type="submit" disabled={submitting} className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider cursor-pointer">
                            {submitting ? 'Pairing...' : 'Activate TV Screen'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};
