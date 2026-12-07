import React, { useState, useEffect } from 'react';
import { Sparkles, Volume2, VolumeX, ChevronLeft, ChevronRight, X, Upload, CheckCircle2 } from 'lucide-react';

interface TimetableAvatarTutorialProps {
    isOpen: boolean;
    onClose: () => void;
    onOpenImporter?: () => void;
}

const TUTORIAL_STEPS = [
    {
        title: '1. Choose Academic Year & Term',
        speech: 'Welcome to Smart Timetable! First, make sure you have selected the active Academic Year and Term or Semester at the top before importing or generating.',
        tip: 'The Import Schedule button activates automatically once an Academic Year and Term are selected.',
    },
    {
        title: '2. Export XML or Excel from aSc',
        speech: 'If your timetable is in an aSc dot roz file, open it in aSc TimeTables and click File, Export, then choose aSc TimeTables XML. You can also export to Excel.',
        tip: 'aSc XML preserves all periods, breaks, joint-stream electives, and teacher assignments cleanly.',
    },
    {
        title: '3. Click Import Schedule (aSc / Excel)',
        speech: 'Next, click the Import Schedule button in Smart Timetable and upload your dot xml or Excel file.',
        tip: 'You can launch the importer directly from the button below when you are ready.',
        showImportCta: true,
    },
    {
        title: '4. Link XML Teachers, Subjects & Classes',
        speech: 'EduAI automatically matches your teachers, subjects, and classes. Review the Teachers tab to link any remaining aSc teacher names to your existing staff, and pick a Default Room if needed.',
        tip: 'Unlinked teachers or subjects will be shown clearly in the skipped list before importing.',
    },
    {
        title: '5. Preview & Import Cards',
        speech: 'Click Preview Linked Timetable to inspect the expanded lessons, days, and times. When everything looks right, click Import Entries.',
        tip: 'All 5 days and period start/end times are decoded automatically from the XML.',
    },
    {
        title: '6. Commit, Authorise & Download PDF',
        speech: 'Finally, review your Generation Preview Matrix and click Commit and Authorise to publish the timetable, or Download PDF for printing.',
        tip: 'You can reopen this Avatar Guide anytime from the Smart Timetable toolbar.',
    },
];

export const TimetableAvatarTutorial: React.FC<TimetableAvatarTutorialProps> = ({
    isOpen,
    onClose,
    onOpenImporter,
}) => {
    const [stepIdx, setStepIdx] = useState(0);
    const [voiceEnabled, setVoiceEnabled] = useState(true);
    const [isSpeaking, setIsSpeaking] = useState(false);

    const current = TUTORIAL_STEPS[stepIdx];

    useEffect(() => {
        if (!isOpen || !voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            setIsSpeaking(false);
            return;
        }

        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(current.speech);
        utter.rate = 1.0;
        utter.pitch = 1.05;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        synth.speak(utter);

        return () => {
            synth.cancel();
            setIsSpeaking(false);
        };
    }, [isOpen, stepIdx, voiceEnabled, current.speech]);

    if (!isOpen) return null;

    const handleClose = () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        onClose();
    };

    return (
        <div className="fixed bottom-5 right-5 z-[120] w-[calc(100vw-2.5rem)] max-w-md rounded-3xl border border-indigo-400/30 bg-slate-900/95 text-white shadow-2xl shadow-indigo-950/70 backdrop-blur-xl overflow-hidden">
            {/* Header with Animated AI Avatar */}
            <div className="p-4 bg-gradient-to-r from-indigo-950 via-slate-900 to-emerald-950/60 border-b border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="relative">
                        {isSpeaking && (
                            <span className="absolute -inset-1 rounded-2xl bg-emerald-400/40 animate-ping" />
                        )}
                        <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center shadow-lg border border-white/20">
                            {/* Friendly Avatar Face */}
                            <div className="flex flex-col items-center">
                                <div className="flex gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                </div>
                                <div className={`mt-1.5 rounded-full bg-white transition-all ${isSpeaking ? 'w-3 h-1.5 animate-pulse' : 'w-2.5 h-0.5'}`} />
                            </div>
                        </div>
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            EduAI Timetable Guide
                        </p>
                        <p className="text-xs font-bold text-slate-300">
                            Step {stepIdx + 1} of {TUTORIAL_STEPS.length}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setVoiceEnabled(v => !v)}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200"
                        title={voiceEnabled ? 'Mute voice' : 'Enable voice'}
                    >
                        {voiceEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                    </button>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-300 hover:text-white"
                        title="Close guide"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Step Content */}
            <div className="p-5 space-y-3">
                <h4 className="text-sm font-black text-white">{current.title}</h4>
                <p className="text-xs text-slate-200 leading-relaxed">{current.speech}</p>
                <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-400/20 text-[11px] text-indigo-200 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{current.tip}</span>
                </div>

                {current.showImportCta && onOpenImporter && (
                    <button
                        type="button"
                        onClick={() => {
                            onOpenImporter();
                        }}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
                    >
                        <Upload className="w-4 h-4" />
                        Open Import Schedule Now
                    </button>
                )}
            </div>

            {/* Footer Controls */}
            <div className="px-5 py-3 bg-slate-950/70 border-t border-white/10 flex items-center justify-between gap-2">
                <button
                    type="button"
                    disabled={stepIdx === 0}
                    onClick={() => setStepIdx(i => Math.max(0, i - 1))}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-xs font-bold flex items-center gap-1"
                >
                    <ChevronLeft className="w-4 h-4" />
                    Back
                </button>

                <div className="flex gap-1.5">
                    {TUTORIAL_STEPS.map((_, idx) => (
                        <button
                            key={idx}
                            type="button"
                            onClick={() => setStepIdx(idx)}
                            className={`h-2 rounded-full transition-all ${
                                idx === stepIdx ? 'w-5 bg-emerald-400' : 'w-2 bg-white/20 hover:bg-white/40'
                            }`}
                            aria-label={`Go to step ${idx + 1}`}
                        />
                    ))}
                </div>

                {stepIdx < TUTORIAL_STEPS.length - 1 ? (
                    <button
                        type="button"
                        onClick={() => setStepIdx(i => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1"
                    >
                        Next
                        <ChevronRight className="w-4 h-4" />
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={handleClose}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
                    >
                        Done
                    </button>
                )}
            </div>
        </div>
    );
};
