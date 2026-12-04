import React from 'react';

/**
 * MarkInputCell — isolated, lag-free mark entry cell.
 * Keeps its own local display value so typing never triggers a global
 * broadsheetStudentRows re-render. The expensive `onCommit` callback is
 * only called onBlur or on keyboard navigation away from the cell.
 */
const areCellPropsEqual = (prev: MarkInputCellProps, next: MarkInputCellProps) => {
    return (
        prev.inputId === next.inputId &&
        prev.initialValue === next.initialValue &&
        prev.maxScore === next.maxScore &&
        prev.disabled === next.disabled &&
        prev.stIndex === next.stIndex &&
        prev.pIdx === next.pIdx
    );
};

export interface MarkInputCellProps {
    inputId: string;
    initialValue: number | string;
    maxScore: number;
    disabled: boolean;
    stIndex: number;
    pIdx: number;
    onCommit: (val: number) => void;
}

export const MarkInputCell: React.FC<MarkInputCellProps> = React.memo(({
    inputId,
    initialValue,
    maxScore,
    disabled,
    stIndex,
    pIdx,
    onCommit,
}) => {
    const [localVal, setLocalVal] = React.useState<string>(
        initialValue === 0 || initialValue === '' || initialValue === undefined ? '' : String(initialValue)
    );
    // Track the committed numeric value so blur & navigation never trigger duplicate commits
    const lastCommittedValRef = React.useRef<number>(
        initialValue === 0 || initialValue === '' || initialValue === undefined ? 0 : Number(initialValue)
    );
    const onCommitRef = React.useRef(onCommit);
    onCommitRef.current = onCommit;

    // Sync when external value changes (e.g. initial load, publish, CSV import)
    const prevInitial = React.useRef(initialValue);
    React.useEffect(() => {
        const numVal = initialValue === 0 || initialValue === '' || initialValue === undefined ? 0 : Number(initialValue);
        lastCommittedValRef.current = numVal;
        if (prevInitial.current !== initialValue) {
            prevInitial.current = initialValue;
            // Never overwrite the input if user is actively focused on it
            if (document.activeElement?.id !== inputId) {
                setLocalVal(initialValue === 0 || initialValue === '' || initialValue === undefined ? '' : String(initialValue));
            }
        }
    }, [initialValue, inputId]);

    const commit = React.useCallback(() => {
        const parsed = parseFloat(localVal);
        const num = localVal === '' || isNaN(parsed) ? 0 : Math.max(0, Math.min(maxScore, parsed));
        // Only trigger onCommit if the value actually changed
        if (num !== lastCommittedValRef.current) {
            lastCommittedValRef.current = num;
            if (parsed > maxScore) {
                setLocalVal(String(num));
            }
            onCommitRef.current(num);
        }
    }, [localVal, maxScore]);

    // Instant, 0ms synchronous focus & text selection (Excel-style spreadsheet navigation)
    const navigateSync = (targetId: string) => {
        const el = document.getElementById(targetId) as HTMLInputElement | null;
        if (el) {
            el.focus({ preventScroll: false });
            try {
                el.select();
            } catch (_) {}
            el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
            return true;
        }
        return false;
    };

    return (
        <div className="flex items-center justify-center gap-1.5">
            <input
                id={inputId}
                type="text"
                inputMode="decimal"
                pattern="[0-9]*"
                value={localVal}
                placeholder="0"
                disabled={disabled}
                onFocus={(e) => {
                    try {
                        e.target.select();
                    } catch (_) {}
                }}
                onChange={(e) => {
                    if (disabled) return;
                    const val = e.target.value;
                    // Allow empty or numeric digits with optional single decimal point
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                        setLocalVal(val);
                    }
                }}
                onBlur={() => {
                    if (!disabled) commit();
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        const nextId = `mark-input-${stIndex + 1}-${pIdx}`;
                        navigateSync(nextId);
                        commit();
                    } else if (e.key === 'ArrowUp' || (e.shiftKey && e.key === 'Enter')) {
                        e.preventDefault();
                        const prevId = `mark-input-${stIndex - 1}-${pIdx}`;
                        navigateSync(prevId);
                        commit();
                    } else if (e.key === 'ArrowRight') {
                        const nextColId = `mark-input-${stIndex}-${pIdx + 1}`;
                        if (document.getElementById(nextColId)) {
                            e.preventDefault();
                            navigateSync(nextColId);
                            commit();
                        } else {
                            const nextRowFirstId = `mark-input-${stIndex + 1}-0`;
                            if (document.getElementById(nextRowFirstId)) {
                                e.preventDefault();
                                navigateSync(nextRowFirstId);
                                commit();
                            }
                        }
                    } else if (e.key === 'ArrowLeft') {
                        const prevColId = `mark-input-${stIndex}-${pIdx - 1}`;
                        if (document.getElementById(prevColId)) {
                            e.preventDefault();
                            navigateSync(prevColId);
                            commit();
                        }
                    } else if (e.key === 'Tab') {
                        e.preventDefault();
                        if (e.shiftKey) {
                            const prevColId = `mark-input-${stIndex}-${pIdx - 1}`;
                            if (document.getElementById(prevColId)) {
                                navigateSync(prevColId);
                            } else {
                                navigateSync(`mark-input-${stIndex - 1}-0`);
                            }
                        } else {
                            const nextColId = `mark-input-${stIndex}-${pIdx + 1}`;
                            if (document.getElementById(nextColId)) {
                                navigateSync(nextColId);
                            } else {
                                navigateSync(`mark-input-${stIndex + 1}-0`);
                            }
                        }
                        commit();
                    }
                }}
                className={`w-20 px-2 py-1.5 text-center font-mono font-black border-2 rounded-lg shadow-sm text-xs transition-colors ${
                    disabled
                        ? 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                        : 'text-slate-900 dark:text-white bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 placeholder-slate-400'
                }`}
            />
            <span className="text-[10px] font-bold text-slate-400">/ {maxScore}</span>
        </div>
    );
}, areCellPropsEqual);

export interface StudentSubjectRowProps {
    st: any;
    stIndex: number;
    singleSubjectPapers: any[];
    singleSubjectMaxTotal: number;
    selectedSubjectFilter: string;
    selectedClassFilter: string;
    activeExamClasses: string[];
    isPublished: boolean;
    isUnsaved?: boolean;
    getStudentPaperMark: (st: any, paperKey: string, subName?: string, paperName?: string) => { val: number; hasMark: boolean };
    onUpdateMark: (admNo: string, fieldKey: string, newValue: number, studentName?: string, studentClass?: string) => void;
}

export const StudentSubjectRow: React.FC<StudentSubjectRowProps> = React.memo(({
    st,
    stIndex,
    singleSubjectPapers,
    singleSubjectMaxTotal,
    selectedSubjectFilter,
    isPublished,
    isUnsaved = false,
    getStudentPaperMark,
    onUpdateMark
}) => {
    const rawTotal = React.useMemo(() => {
        return singleSubjectPapers.reduce((sum: number, p: any) => {
            const markInfo = getStudentPaperMark(st, p.key, selectedSubjectFilter, p.label);
            const val = (st as any)[p.key] !== undefined ? (st as any)[p.key] : (markInfo.hasMark ? markInfo.val : 0);
            return sum + (Number(val) || 0);
        }, 0);
    }, [st, singleSubjectPapers, selectedSubjectFilter, getStudentPaperMark]);

    return (
        <tr className={`hover:bg-blue-50/50 dark:hover:bg-slate-800/60 transition-colors ${isUnsaved ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}`}>
            <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{st.admNo}</td>
            <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-200">{st.name}</td>

            {/* Paper Editable Score Inputs */}
            {singleSubjectPapers.map((paper: any, pIdx: number) => {
                const markInfo = getStudentPaperMark(st, paper.key, selectedSubjectFilter, paper.label);
                const currentVal = (st as any)[paper.key] !== undefined ? (st as any)[paper.key] : (markInfo.hasMark ? markInfo.val : '');
                const displayVal = (currentVal === undefined || currentVal === null || currentVal === 0) ? '' : currentVal;
                const inputId = `mark-input-${stIndex}-${pIdx}`;
                return (
                    <td key={pIdx} className="px-3 py-2 text-center bg-indigo-50/20 dark:bg-indigo-950/20 border-x border-slate-100 dark:border-slate-800">
                        <MarkInputCell
                            inputId={inputId}
                            initialValue={displayVal}
                            maxScore={paper.maxScore}
                            disabled={isPublished}
                            stIndex={stIndex}
                            pIdx={pIdx}
                            onCommit={(val) => onUpdateMark(st.admNo, paper.key, val, st.name, st.class)}
                        />
                    </td>
                );
            })}

            <td className="px-4 py-3 text-center font-mono font-black text-slate-900 dark:text-white">
                <span className="text-sm font-extrabold text-indigo-700 dark:text-indigo-300">{rawTotal}</span>
                <span className="text-[11px] text-slate-400 font-semibold ml-1">/ {singleSubjectMaxTotal}</span>
            </td>
        </tr>
    );
}, (prev, next) => {
    return (
        prev.st === next.st &&
        prev.stIndex === next.stIndex &&
        prev.isPublished === next.isPublished &&
        prev.isUnsaved === next.isUnsaved &&
        prev.singleSubjectPapers === next.singleSubjectPapers &&
        prev.singleSubjectMaxTotal === next.singleSubjectMaxTotal &&
        prev.selectedSubjectFilter === next.selectedSubjectFilter &&
        prev.selectedClassFilter === next.selectedClassFilter
    );
});
