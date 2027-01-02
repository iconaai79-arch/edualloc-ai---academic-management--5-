import React, { useState, useMemo, useEffect } from 'react';
import type { AcademicYear, Semester, User, Course, Institution, Invoice, Receipt } from '../../types';
import {
    checkPromotionUnlockEligibility,
    buildDefaultClassProgressionMap,
    executeBatchStudentPromotion,
    getValidPromotionTargetOptions,
    isGraduationTarget,
    validatePromotionTarget,
    PromotionCandidate,
} from '../../services/promotionService';
import { apiService } from '../../services/apiService';
import { computePeriodStudentBalances } from '../../utils/openingBalanceUtils';
import { XIcon } from '../icons/XIcon';
import { ShieldCheckIcon } from '../icons/ShieldCheckIcon';

interface StudentPromotionWizardProps {
    isOpen: boolean;
    onClose: () => void;
    activeAcademicYear: AcademicYear | null;
    semesters: Semester[];
    students: User[];
    courses: Course[];
    institution: Institution;
    currentUser: User;
    invoices?: Invoice[];
    receipts?: Receipt[];
    onPromotionSuccess?: () => void;
}

export const StudentPromotionWizard: React.FC<StudentPromotionWizardProps> = ({
    isOpen,
    onClose,
    activeAcademicYear,
    semesters,
    students,
    courses,
    institution,
    currentUser,
    invoices,
    receipts,
    onPromotionSuccess
}) => {
    // 1. Lock & Eligibility Check
    const [overrideUnlocked, setOverrideUnlocked] = useState(false);
    const eligibility = useMemo(() => {
        return checkPromotionUnlockEligibility(activeAcademicYear, semesters, overrideUnlocked);
    }, [activeAcademicYear, semesters, overrideUnlocked]);

    // 2. Wizard Stepper State
    const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

    // Step 1: Mapping & Target Year Config (derive next year from activeAcademicYear when available)
    const defaultNextYearNum = useMemo(() => {
        const match = String(activeAcademicYear?.startDate || activeAcademicYear?.name || '').match(/\b(19\d{2}|20\d{2})\b/);
        const activeYr = match ? Number(match[1]) : NaN;
        const currentYr = new Date().getFullYear();
        if (Number.isFinite(activeYr) && activeYr >= 2000 && activeYr < currentYr) {
            return activeYr + 1;
        }
        return currentYr;
    }, [activeAcademicYear]);
    const [targetYearName, setTargetYearName] = useState(() => `Academic Year ${defaultNextYearNum}`);
    const [targetStartDate, setTargetStartDate] = useState(() => `${defaultNextYearNum}-01-01`);
    const [targetEndDate, setTargetEndDate] = useState(() => `${defaultNextYearNum}-12-31`);

    useEffect(() => {
        if (!isOpen) return;
        setTargetYearName(`Academic Year ${defaultNextYearNum}`);
        setTargetStartDate(`${defaultNextYearNum}-01-01`);
        setTargetEndDate(`${defaultNextYearNum}-12-31`);
    }, [isOpen, defaultNextYearNum]);
    const [progressionRules, setProgressionRules] = useState<Record<string, string>>(() => {
        return buildDefaultClassProgressionMap(courses, students);
    });

    // Keep progression rules synced with the institution's real courses & enrolled student classes
    useEffect(() => {
        if (!isOpen) return;
        setProgressionRules(buildDefaultClassProgressionMap(courses, students));
    }, [isOpen, courses, students]);

    const classStudentCounts = useMemo(() => {
        const courseById = new Map<string, string>();
        (courses || []).forEach(c => { if (c?.id && c?.name) courseById.set(String(c.id), String(c.name).trim()); });
        const counts: Record<string, number> = {};
        (students || []).forEach(s => {
            if (s.role !== 'student' || (s as any).status === 'inactive' || (s as any).status === 'graduated') return;
            const cls = String((s as any).className || (s as any).gradeLevel || s.metadata?.gradeLevel || ((s as any).courseId ? courseById.get(String((s as any).courseId)) : '') || 'Unassigned').trim();
            counts[cls] = (counts[cls] || 0) + 1;
        });
        return counts;
    }, [courses, students]);

    // Step 2: Student Candidates Roster & Ledger Fetching
    const [classFilter, setClassFilter] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [candidates, setCandidates] = useState<PromotionCandidate[]>([]);
    const [isExecuting, setIsExecuting] = useState(false);
    const [ruleError, setRuleError] = useState<string | null>(null);
    const [fetchedInvoices, setFetchedInvoices] = useState<Invoice[]>([]);
    const [fetchedReceipts, setFetchedReceipts] = useState<Receipt[]>([]);
    const [isLoadingLedger, setIsLoadingLedger] = useState(false);
    const [rollOverCalendarBalances, setRollOverCalendarBalances] = useState(true);

    const sourceCalYear = useMemo(() => {
        const yr = activeAcademicYear?.startDate?.slice(0, 4);
        return yr && /^\d{4}$/.test(yr) ? yr : String(new Date().getFullYear());
    }, [activeAcademicYear]);

    const targetCalYear = useMemo(() => {
        const yr = targetStartDate?.slice(0, 4);
        return yr && /^\d{4}$/.test(yr) ? yr : String(new Date().getFullYear() + 1);
    }, [targetStartDate]);

    useEffect(() => {
        if (!isOpen || !institution?.id) return;
        if (invoices !== undefined && receipts !== undefined) return;
        let cancelled = false;
        setIsLoadingLedger(true);
        Promise.all([
            invoices !== undefined ? Promise.resolve(invoices) : apiService.fetchInvoices(institution.id).catch(() => []),
            receipts !== undefined ? Promise.resolve(receipts) : apiService.fetchReceipts(institution.id).catch(() => []),
        ])
            .then(([invs, recs]) => {
                if (cancelled) return;
                setFetchedInvoices(Array.isArray(invs) ? invs : []);
                setFetchedReceipts(Array.isArray(recs) ? recs : []);
            })
            .finally(() => {
                if (!cancelled) setIsLoadingLedger(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, institution?.id, invoices, receipts]);

    const effectiveInvoices = invoices !== undefined ? invoices : fetchedInvoices;
    const effectiveReceipts = receipts !== undefined ? receipts : fetchedReceipts;

    // Initialize candidates when entering Step 2 or changing rules
    const initializeCandidates = () => {
        const activeStudents = students.filter(s => s.role === 'student' && (s as any).status !== 'inactive' && (s as any).status !== 'graduated');
        const periodBalances = computePeriodStudentBalances(
            activeStudents,
            effectiveInvoices,
            effectiveReceipts,
            {
                mode: 'calendar_year',
                startDate: `${sourceCalYear}-01-01`,
                endDate: `${sourceCalYear}-12-31`,
                calendarYear: sourceCalYear,
            }
        );

        const courseById = new Map<string, string>();
        (courses || []).forEach(c => { if (c?.id && c?.name) courseById.set(String(c.id), String(c.name).trim()); });

        const initialCandidates: PromotionCandidate[] = activeStudents.map(s => {
            const cls = String((s as any).className || (s as any).gradeLevel || s.metadata?.gradeLevel || ((s as any).courseId ? courseById.get(String((s as any).courseId)) : '') || 'Unassigned').trim();
            const strm = (s as any).stream || s.metadata?.stream || '';
            const defaultTarget = progressionRules[cls] || 'Next Level';
            const isGrad = defaultTarget === 'Graduated' || defaultTarget === 'Alumni';
            const bal = periodBalances.get(String(s.id).trim());

            return {
                student: s,
                currentClass: cls,
                currentStream: strm,
                targetClass: isGrad ? 'Alumni' : defaultTarget,
                targetStream: strm,
                action: isGrad ? 'graduated' : 'promoted',
                closingBalance: bal ? bal.closingBalance : (s.metadata?.openingBalance || 0),
                openingBf: bal?.openingBf || 0,
                yearInvoiced: bal?.invoiced || 0,
                yearPaid: bal?.paid || 0,
            };
        });
        setCandidates(initialCandidates);
    };

    if (!isOpen) return null;

    const filteredCandidates = candidates.filter(c => {
        const matchesClass = classFilter === 'All' || c.currentClass === classFilter;
        const matchesSearch = c.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            ((c.student as any).admissionNumber || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesClass && matchesSearch;
    });

    const allClassNames = useMemo(() => Object.keys(progressionRules), [progressionRules]);

    const invalidRuleEntries = useMemo(() => {
        return Object.entries(progressionRules)
            .map(([fromCls, toCls]) => ({ fromCls, toCls, check: validatePromotionTarget(fromCls, toCls) }))
            .filter(entry => !entry.check.valid);
    }, [progressionRules]);

    const updateCandidateAction = (studentId: string, action: PromotionCandidate['action'], targetClass?: string) => {
        setCandidates(prev => prev.map(c => {
            if (c.student.id !== studentId) return c;
            let updatedTarget = targetClass ?? c.targetClass;
            if (action === 'repeated') updatedTarget = c.currentClass;
            else if (action === 'graduated') updatedTarget = 'Alumni';
            else if (action === 'withdrawn') updatedTarget = 'Withdrawn';
            else if (action === 'promoted') {
                const candidateTarget = targetClass || progressionRules[c.currentClass] || '';
                const check = validatePromotionTarget(c.currentClass, candidateTarget);
                if (check.valid) {
                    updatedTarget = candidateTarget;
                } else {
                    const fallbackOptions = getValidPromotionTargetOptions(c.currentClass, allClassNames);
                    updatedTarget = fallbackOptions[0] || 'Graduated';
                }
            }
            return { ...c, action, targetClass: updatedTarget };
        }));
    };

    const handleExecutePromotion = async () => {
        if (!activeAcademicYear) return;
        setIsExecuting(true);
        try {
            const res = await executeBatchStudentPromotion(
                candidates,
                activeAcademicYear,
                targetYearName,
                targetStartDate,
                targetEndDate,
                currentUser.id,
                institution.id,
                {
                    courses,
                    targetCalendarYear: targetCalYear,
                    rollOverCalendarBalances,
                }
            );
            alert(`🎉 Success! Promoted ${res.count} students to ${targetYearName}${rollOverCalendarBalances ? ` and rolled Calendar Year ${targetCalYear} opening balances` : ''}.`);
            if (onPromotionSuccess) onPromotionSuccess();
            onClose();
        } catch (err: any) {
            alert('Failed to execute student promotion: ' + (err.message || err));
        } finally {
            setIsExecuting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[92vh]">
                {/* Header */}
                <div className="p-6 md:p-8 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl font-black">
                            🎓
                        </div>
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight">End-of-Year Student Promotion Wizard</h3>
                            <p className="text-xs text-slate-400 font-medium">Batch promote students, update class levels, and roll over opening fee balances</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black transition-all cursor-pointer"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Locked Banner / Screen */}
                {!eligibility.canUnlock ? (
                    <div className="p-10 text-center space-y-6 flex-1 flex flex-col items-center justify-center">
                        <div className="w-20 h-20 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center text-4xl shadow-inner">
                            🔒
                        </div>
                        <div className="max-w-lg space-y-2">
                            <h4 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Promotion Wizard Locked</h4>
                            <p className="text-xs text-slate-500 font-medium leading-relaxed">{eligibility.reason}</p>
                        </div>

                        <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/40 max-w-md text-xs font-semibold text-amber-800 dark:text-amber-300">
                            💡 Student promotions are restricted during active learning terms to prevent accidental class corruption.
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                if (confirm("SECURITY OVERRIDE:\nAre you sure you want to unlock student promotions during an active term?")) {
                                    setOverrideUnlocked(true);
                                }
                            }}
                            className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-md cursor-pointer flex items-center gap-2"
                        >
                            <ShieldCheckIcon className="w-4 h-4" />
                            <span>Unlock via Super-Admin Security Override</span>
                        </button>
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Stepper Bar */}
                        <div className="bg-slate-100 dark:bg-slate-950 p-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center px-8 text-xs font-black uppercase tracking-wider">
                            {[
                                { num: 1, label: '1. Target Year & Progression Rules' },
                                { num: 2, label: '2. Student Exceptions Roster' },
                                { num: 3, label: '3. Financial Rollover Review' },
                                { num: 4, label: '4. Final Execution' }
                            ].map(s => (
                                <div
                                    key={s.num}
                                    className={`flex items-center gap-2 ${step === s.num ? 'text-indigo-600 dark:text-indigo-400 font-black' : step > s.num ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}
                                >
                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] ${step === s.num ? 'bg-indigo-600 text-white' : step > s.num ? 'bg-emerald-600 text-white' : 'bg-slate-300 dark:bg-slate-800'}`}>{s.num}</span>
                                    <span>{s.label}</span>
                                </div>
                            ))}
                        </div>

                        {/* Content Body */}
                        <div className="p-8 flex-1 overflow-y-auto space-y-6">
                            {/* STEP 1: Target Year & Rules */}
                            {step === 1 && (
                                <div className="space-y-6 animate-in fade-in duration-200">
                                    <div className="bg-indigo-50 dark:bg-indigo-950/40 p-6 rounded-3xl border border-indigo-100 dark:border-indigo-900/40 space-y-4">
                                        <h4 className="text-sm font-black text-indigo-950 dark:text-indigo-200 uppercase tracking-tight">Upcoming Academic Year Setup</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">New Academic Year Name</label>
                                                <input type="text" value={targetYearName} onChange={e => setTargetYearName(e.target.value)} className="w-full p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">Start Date</label>
                                                <input type="date" value={targetStartDate} onChange={e => setTargetStartDate(e.target.value)} className="w-full p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs" />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1 block">End Date</label>
                                                <input type="date" value={targetEndDate} onChange={e => setTargetEndDate(e.target.value)} className="w-full p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-xs" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800/60 space-y-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Class Progression Mapping Rules</h4>
                                                <p className="text-xs text-slate-500 font-medium">
                                                    Loaded from {institution?.name || 'your institution'}&apos;s active grades &amp; classes ({Object.keys(progressionRules).length} found). Choose the next class from each dropdown — same-level classes (e.g. Form 4 B → Form 4 Y) are blocked.
                                                </p>
                                            </div>
                                        </div>
                                        {(ruleError || invalidRuleEntries.length > 0) && (
                                            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-bold">
                                                {ruleError || invalidRuleEntries[0].check.reason}
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {Object.entries(progressionRules).map(([fromCls, toCls]) => {
                                                const check = validatePromotionTarget(fromCls, toCls);
                                                const options = getValidPromotionTargetOptions(fromCls, allClassNames);
                                                const selectOptions = check.valid && !options.includes(toCls) && toCls
                                                    ? [toCls, ...options]
                                                    : options;
                                                return (
                                                    <div
                                                        key={fromCls}
                                                        className={`p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border ${check.valid ? 'border-slate-200 dark:border-slate-800' : 'border-rose-400 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'}`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <span className="text-xs font-black text-slate-800 dark:text-white">{fromCls}</span>
                                                                {classStudentCounts[fromCls] != null && (
                                                                    <span className="ml-2 px-1.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">
                                                                        {classStudentCounts[fromCls]}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-400 shrink-0">➔</span>
                                                            <select
                                                                value={selectOptions.includes(toCls) ? toCls : ''}
                                                                onChange={e => {
                                                                    setRuleError(null);
                                                                    setProgressionRules(prev => ({ ...prev, [fromCls]: e.target.value }));
                                                                }}
                                                                className={`py-1.5 px-3 bg-white dark:bg-slate-900 border rounded-lg text-xs font-black w-44 outline-none cursor-pointer focus:border-indigo-500 ${check.valid ? 'text-indigo-600 dark:text-indigo-400 border-slate-200 dark:border-slate-700' : 'text-rose-600 border-rose-400'}`}
                                                            >
                                                                {!selectOptions.includes(toCls) && (
                                                                    <option value="">-- Select Next Class --</option>
                                                                )}
                                                                {selectOptions.map(opt => (
                                                                    <option key={opt} value={opt}>
                                                                        {isGraduationTarget(opt) ? `🎓 ${opt}` : opt}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                        {!check.valid && (
                                                            <p className="text-[10px] font-bold text-rose-600 mt-1.5">{check.reason}</p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: Student Candidates Roster */}
                            {step === 2 && (
                                <div className="space-y-6 animate-in fade-in duration-200">
                                    <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                                        <div className="flex items-center gap-3 flex-1 w-full">
                                            <input
                                                type="text"
                                                placeholder="Search student by name or admission number..."
                                                value={searchQuery}
                                                onChange={e => setSearchQuery(e.target.value)}
                                                className="px-4 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold w-full max-w-xs border outline-none"
                                            />
                                            <select
                                                value={classFilter}
                                                onChange={e => setClassFilter(e.target.value)}
                                                className="px-4 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold border outline-none"
                                            >
                                                <option value="All">All Current Classes</option>
                                                {Object.keys(progressionRules).map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </div>
                                        <div className="text-xs font-black text-slate-500">
                                            Showing {filteredCandidates.length} of {candidates.length} Students
                                        </div>
                                    </div>

                                    <div className="overflow-x-auto max-h-[400px] border border-slate-200 dark:border-slate-800 rounded-2xl">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-900 text-white sticky top-0">
                                                <tr>
                                                    <th className="py-3 px-4 uppercase text-[10px] font-black">Student Name</th>
                                                    <th className="py-3 px-4 uppercase text-[10px] font-black">Current Class</th>
                                                    <th className="py-3 px-4 uppercase text-[10px] font-black">Target Class</th>
                                                    <th className="py-3 px-4 uppercase text-[10px] font-black">Closing Balance</th>
                                                    <th className="py-3 px-4 uppercase text-[10px] font-black text-center">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {filteredCandidates.map(c => (
                                                    <tr key={c.student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                                                            {c.student.name}
                                                            <span className="block text-[10px] font-normal text-slate-400">{(c.student as any).admissionNumber || '—'}</span>
                                                        </td>
                                                        <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">{c.currentClass}</td>
                                                        <td className="py-3 px-4 font-black text-indigo-600 dark:text-indigo-400">
                                                            {c.action === 'promoted' ? (() => {
                                                                const opts = getValidPromotionTargetOptions(c.currentClass, allClassNames);
                                                                const selectOpts = opts.includes(c.targetClass) ? opts : [c.targetClass, ...opts].filter(Boolean);
                                                                const isTargetValid = validatePromotionTarget(c.currentClass, c.targetClass).valid;
                                                                return (
                                                                    <select
                                                                        value={c.targetClass}
                                                                        onChange={e => updateCandidateAction(c.student.id, 'promoted', e.target.value)}
                                                                        className={`py-1 px-2.5 bg-white dark:bg-slate-900 border rounded-lg text-xs font-black outline-none cursor-pointer ${isTargetValid ? 'text-indigo-600 dark:text-indigo-400 border-slate-200 dark:border-slate-700' : 'text-rose-600 border-rose-400'}`}
                                                                    >
                                                                        {selectOpts.map(opt => (
                                                                            <option key={opt} value={opt}>
                                                                                {isGraduationTarget(opt) ? `🎓 ${opt}` : opt}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                );
                                                            })() : (
                                                                <span className={c.action === 'repeated' ? 'text-amber-600' : c.action === 'graduated' ? 'text-purple-600' : 'text-rose-600'}>
                                                                    {c.targetClass}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className={`py-3 px-4 font-black ${c.closingBalance > 0 ? 'text-rose-600' : c.closingBalance < 0 ? 'text-indigo-600' : 'text-emerald-600'}`}>
                                                            {c.closingBalance < 0
                                                                ? `(KSh ${Math.abs(c.closingBalance).toLocaleString()} Cr)`
                                                                : `KSh ${c.closingBalance.toLocaleString()}`}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <select
                                                                value={c.action}
                                                                onChange={e => updateCandidateAction(c.student.id, e.target.value as PromotionCandidate['action'])}
                                                                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider outline-none cursor-pointer ${c.action === 'promoted' ? 'bg-emerald-100 text-emerald-800' : c.action === 'repeated' ? 'bg-amber-100 text-amber-800' : c.action === 'graduated' ? 'bg-purple-100 text-purple-800' : 'bg-rose-100 text-rose-800'}`}
                                                            >
                                                                <option value="promoted">🟢 Promote</option>
                                                                <option value="repeated">🟡 Repeat Grade</option>
                                                                <option value="graduated">🎓 Graduate (Alumni)</option>
                                                                <option value="withdrawn">🔴 Exit / Withdraw</option>
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: Financial Rollover Review */}
                            {step === 3 && (() => {
                                const totalArrears = candidates.reduce((sum, c) => sum + (c.closingBalance > 0 ? c.closingBalance : 0), 0);
                                const totalPrepayments = candidates.reduce((sum, c) => sum + (c.closingBalance < 0 ? Math.abs(c.closingBalance) : 0), 0);
                                const netRollForward = candidates.reduce((sum, c) => sum + (c.closingBalance || 0), 0);
                                return (
                                    <div className="space-y-6 animate-in fade-in duration-200">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            <div className="bg-emerald-50 dark:bg-emerald-950/40 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/40 text-center">
                                                <p className="text-[10px] font-black uppercase text-emerald-600">Promoting</p>
                                                <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">{candidates.filter(c => c.action === 'promoted').length}</p>
                                            </div>
                                            <div className="bg-amber-50 dark:bg-amber-950/40 p-5 rounded-2xl border border-amber-200 dark:border-amber-900/40 text-center">
                                                <p className="text-[10px] font-black uppercase text-amber-600">Repeating</p>
                                                <p className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">{candidates.filter(c => c.action === 'repeated').length}</p>
                                            </div>
                                            <div className="bg-purple-50 dark:bg-purple-950/40 p-5 rounded-2xl border border-purple-200 dark:border-purple-900/40 text-center">
                                                <p className="text-[10px] font-black uppercase text-purple-600">Graduating</p>
                                                <p className="text-2xl font-black text-purple-700 dark:text-purple-300 mt-1">{candidates.filter(c => c.action === 'graduated').length}</p>
                                            </div>
                                            <div className="bg-rose-50 dark:bg-rose-950/40 p-5 rounded-2xl border border-rose-200 dark:border-rose-900/40 text-center">
                                                <p className="text-[10px] font-black uppercase text-rose-600">Withdrawing</p>
                                                <p className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-1">{candidates.filter(c => c.action === 'withdrawn').length}</p>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div>
                                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">Calendar Year Balance Transfer Summary ({sourceCalYear} → {targetCalYear})</h4>
                                                    <p className="text-slate-500 font-medium mt-0.5">Computed from {sourceCalYear} Opening B/F + {sourceCalYear} Invoiced − {sourceCalYear} Paid.</p>
                                                </div>
                                                <label className="flex items-center gap-2.5 bg-white dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        checked={rollOverCalendarBalances}
                                                        onChange={(e) => setRollOverCalendarBalances(e.target.checked)}
                                                        className="rounded text-indigo-600"
                                                    />
                                                    <span className="font-black text-slate-800 dark:text-slate-100 text-[11px]">
                                                        Carry forward Dec 31 closing balances as Calendar Year {targetCalYear} Opening B/F for Parents &amp; Fee Balances
                                                    </span>
                                                </label>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border flex justify-between items-center font-black">
                                                    <span className="text-slate-600 dark:text-slate-300">Total Arrears (&gt; 0):</span>
                                                    <span className="text-rose-600">KSh {totalArrears.toLocaleString()}</span>
                                                </div>
                                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border flex justify-between items-center font-black">
                                                    <span className="text-slate-600 dark:text-slate-300">Total Prepayments (&lt; 0):</span>
                                                    <span className="text-indigo-600">KSh {totalPrepayments.toLocaleString()}</span>
                                                </div>
                                                <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border flex justify-between items-center font-black">
                                                    <span className="text-slate-600 dark:text-slate-300">Net Balance Roll-Forward:</span>
                                                    <span className={netRollForward >= 0 ? 'text-amber-600' : 'text-indigo-600'}>
                                                        {netRollForward < 0 ? `(KSh ${Math.abs(netRollForward).toLocaleString()})` : `KSh ${netRollForward.toLocaleString()}`}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50 text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                                                🛡️ Audit Protection: This academic promotion only updates Calendar Year balances (<code>openingBalancesByYear[{targetCalYear}]</code>). Financial Year audit balances (<code>openingBalancesByFy</code>) and Financial Year periods remain untouched for auditors.
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* STEP 4: Execution Confirmation */}
                            {step === 4 && (
                                <div className="space-y-6 text-center py-6 animate-in fade-in duration-200 max-w-xl mx-auto">
                                    <div className="w-16 h-16 rounded-full bg-indigo-600 text-white flex items-center justify-center text-3xl mx-auto shadow-lg">
                                        🚀
                                    </div>
                                    <div>
                                        <h4 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Ready to Conclude Year & Promote Students</h4>
                                        <p className="text-xs text-slate-500 font-medium mt-1">This operation will finalize Academic Year {activeAcademicYear?.name}, create {targetYearName}, and update student grade levels.</p>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isExecuting}
                                        onClick={handleExecutePromotion}
                                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-sm font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 cursor-pointer disabled:opacity-50"
                                    >
                                        {isExecuting ? '⏳ Processing Batch Promotion...' : '🎉 Execute Student Promotion & Open New Year'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Navigation Footer */}
                        <div className="p-6 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center px-8">
                            <button
                                type="button"
                                disabled={step === 1}
                                onClick={() => setStep(prev => (prev - 1) as any)}
                                className="px-5 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                            >
                                Back
                            </button>
                            {step < 4 && (
                                <button
                                    type="button"
                                    disabled={step === 1 && (isLoadingLedger || invalidRuleEntries.length > 0)}
                                    onClick={() => {
                                        if (step === 1) {
                                            if (invalidRuleEntries.length > 0) {
                                                setRuleError(invalidRuleEntries[0].check.reason || 'Please fix invalid class mappings before proceeding.');
                                                return;
                                            }
                                            setRuleError(null);
                                            initializeCandidates();
                                        }
                                        setStep(prev => (prev + 1) as any);
                                    }}
                                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md cursor-pointer disabled:opacity-50"
                                >
                                    {step === 1 && isLoadingLedger ? 'Loading Fee Ledger...' : 'Next Step ➔'}
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
