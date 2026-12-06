import React, { useMemo, useState } from 'react';
import {
    BookOpen, Calendar, CheckCircle2, Clock, Award, TrendingUp,
    Printer, AlertCircle, MapPin, User as UserIcon, BookMarked, X
} from 'lucide-react';
import { KenyanOfficialStamp } from './common/KenyanOfficialStamp';
import type {
    User, Course, StudentAttendance, TimetableEntry,
    Subject, Room, Assessment, AssessmentMark, LeaveOutRequest
} from '../types';

interface ParentAcademicsTabProps {
    childrenList: User[];
    courses: Course[];
    subjects: Subject[];
    assessments: Assessment[];
    assessmentMarks: AssessmentMark[];
    studentAttendances: StudentAttendance[];
    generatedTimetable: TimetableEntry[];
    leaveOutRequests: LeaveOutRequest[];
    getSubjectById: (id: string) => Subject | undefined;
    getLecturerById: (id: string) => User | undefined;
    getRoomById: (id: string) => Room | undefined;
    libraryTransactions?: any[];
    libraryFines?: any[];
    libraryBooks?: any[];
    institutionName?: string;
    institutionAddress?: string;
    institutionPhone?: string;
    institutionEmail?: string;
    institutionLogoUrl?: string;
    institutionLetterheadUrl?: string;
    institutionObject?: any;
    institutionId?: string;
    onOpenSynergy?: () => void;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function computeLetterGrade(score: number): string {
    if (score >= 80) return 'A';
    if (score >= 75) return 'A-';
    if (score >= 70) return 'B+';
    if (score >= 65) return 'B';
    if (score >= 60) return 'B-';
    if (score >= 55) return 'C+';
    if (score >= 50) return 'C';
    if (score >= 45) return 'C-';
    if (score >= 40) return 'D+';
    if (score >= 35) return 'D';
    return 'E';
}

export const ParentAcademicsTab: React.FC<ParentAcademicsTabProps> = ({
    childrenList,
    courses,
    subjects,
    assessments,
    assessmentMarks,
    studentAttendances,
    generatedTimetable,
    leaveOutRequests,
    getSubjectById,
    getLecturerById,
    getRoomById,
    libraryTransactions = [],
    libraryFines = [],
    libraryBooks = [],
    institutionName,
    institutionAddress,
    institutionPhone,
    institutionEmail,
    institutionLogoUrl,
    institutionLetterheadUrl,
    institutionObject,
    institutionId,
    onOpenSynergy,
}) => {
    const [selectedChildId, setSelectedChildId] = useState<string>(() => childrenList[0]?.id || '');
    const [subSection, setSubSection] = useState<'results' | 'timetable' | 'attendance' | 'leave_outs' | 'library'>('results');
    const [isReportCardOpen, setIsReportCardOpen] = useState<boolean>(false);
    const todayIdx = Math.max(0, Math.min(5, new Date().getDay() - 1));
    const [selectedDay, setSelectedDay] = useState<string>(DAYS[todayIdx] || 'Monday');

    const activeChild = useMemo(
        () => childrenList.find(c => c.id === selectedChildId) || childrenList[0],
        [childrenList, selectedChildId]
    );

    const activeCourse = useMemo(
        () => (courses || []).find(c => c.id === activeChild?.courseId),
        [courses, activeChild]
    );

    const childMarks = useMemo(() => {
        if (!activeChild) return [];
        return (assessmentMarks || [])
            .filter(m => m && m.studentId === activeChild.id && m.marks !== null && m.marks !== undefined)
            .map(m => {
                const asmt = (assessments || []).find(a => a.id === m.assessmentId);
                const sub = asmt?.subjectId ? (getSubjectById(asmt.subjectId) || subjects.find(s => s.id === asmt.subjectId)) : undefined;
                const numericMark = Number(m.marks) || 0;
                const maxMarks = Number(asmt?.maxMarks || 100) || 100;
                const pct = Math.round((numericMark / maxMarks) * 100);
                return {
                    id: m.id,
                    subjectName: sub?.name || asmt?.title || 'Subject',
                    subjectCode: sub?.code || '',
                    assessmentTitle: asmt?.title || 'Assessment',
                    term: (asmt as any)?.semesterId || (asmt as any)?.term || 'Current Term',
                    score: numericMark,
                    maxMarks,
                    pct,
                    grade: computeLetterGrade(pct),
                    remarks: (m as any).remarks || (m as any).comment || '',
                };
            });
    }, [activeChild, assessmentMarks, assessments, subjects, getSubjectById]);

    const meanPct = useMemo(() => {
        if (childMarks.length === 0) return 0;
        const sum = childMarks.reduce((acc, m) => acc + m.pct, 0);
        return Math.round((sum / childMarks.length) * 10) / 10;
    }, [childMarks]);

    const childAttendances = useMemo(() => {
        if (!activeChild) return [];
        return (studentAttendances || [])
            .filter(a => a && a.studentId === activeChild.id)
            .sort((a, b) => Date.parse(b.date || '') - Date.parse(a.date || ''));
    }, [activeChild, studentAttendances]);

    const attendanceRate = useMemo(() => {
        if (childAttendances.length === 0) return 100;
        const present = childAttendances.filter(a => a.status === 'present' || a.status === 'late').length;
        return Math.round((present / childAttendances.length) * 100);
    }, [childAttendances]);

    const dayLessons = useMemo(() => {
        if (!activeChild) return [];
        return (generatedTimetable || [])
            .filter(t => {
                if (!t) return false;
                const dayMatch = String(t.day || '').toLowerCase() === selectedDay.toLowerCase();
                if (!dayMatch) return false;
                if (activeChild.enrolledSubjectIds?.length) {
                    return activeChild.enrolledSubjectIds.includes(t.subjectId);
                }
                if (activeChild.courseId) {
                    return t.courseId === activeChild.courseId;
                }
                return true;
            })
            .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
    }, [activeChild, generatedTimetable, selectedDay]);

    const childLeaveOuts = useMemo(() => {
        if (!activeChild) return [];
        return (leaveOutRequests || []).filter(l => l && l.studentId === activeChild.id);
    }, [activeChild, leaveOutRequests]);

    const bookTitleMap = useMemo(() => {
        const map = new Map<string, string>();
        (libraryBooks || []).forEach((b: any) => {
            if (b?.id && b?.title) map.set(String(b.id), String(b.title));
        });
        return map;
    }, [libraryBooks]);

    const childLibraryData = useMemo(() => {
        if (!activeChild) return { active: [], returned: [], overdueCount: 0, fines: [], unpaidFinesTotal: 0 };
        const txns = (libraryTransactions || []).filter(t => {
            const uid = t?.userId || t?.user_id || t?.studentId || t?.student_id || t?.borrowerId || t?.borrower_id;
            return uid === activeChild.id;
        });
        const active: any[] = [];
        const returned: any[] = [];
        let overdueCount = 0;
        const todayMs = Date.now();

        txns.forEach((t: any) => {
            const status = String(t.status || '').toLowerCase();
            const isReturned = status === 'returned' || Boolean(t.returnDate || t.return_date || t.returnedAt);
            const title = t.bookTitle || t.book_title || bookTitleMap.get(String(t.bookId || t.book_id || '')) || 'Library Book';
            const dueRaw = t.dueDate || t.due_date;
            const dueMs = dueRaw ? Date.parse(dueRaw) : NaN;
            const daysDiff = !Number.isNaN(dueMs) ? Math.ceil((dueMs - todayMs) / (1000 * 60 * 60 * 24)) : null;
            const enriched = { ...t, _title: title, _dueRaw: dueRaw, _daysDiff: daysDiff };
            if (isReturned) {
                returned.push(enriched);
            } else {
                if (daysDiff !== null && daysDiff < 0) overdueCount += 1;
                active.push(enriched);
            }
        });

        const fines = (libraryFines || []).filter(f => {
            const uid = f?.userId || f?.user_id || f?.studentId || f?.student_id || f?.borrowerId || f?.borrower_id;
            return uid === activeChild.id;
        });
        const unpaidFinesTotal = fines.reduce((sum: number, f: any) => {
            if (String(f.status || '').toLowerCase() === 'paid') return sum;
            const total = Number(f.amount ?? f.fineAmount ?? 0);
            const paid = Number(f.paidAmount ?? f.paid_amount ?? 0);
            return sum + Math.max(0, total - paid);
        }, 0);

        return { active, returned, overdueCount, fines, unpaidFinesTotal };
    }, [activeChild, libraryTransactions, libraryFines, bookTitleMap]);

    if (!activeChild) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-10 text-center border border-slate-200 dark:border-slate-700">
                <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="font-black text-slate-700 dark:text-slate-200 uppercase text-sm">No Linked Students Found</p>
                <p className="text-xs text-slate-400 mt-1">Ask your school administrator to link your child to this Parent Portal.</p>
            </div>
        );
    }

    return (
        <div className="space-y-5 pb-8 animate-fade-in">
            {/* Header + Child Switcher Pills (Android Thumb-Friendly) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                        Academics &amp; Progress
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        Exam marks, attendance, daily timetable, and leave-out passes.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsReportCardOpen(true)}
                        className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-sm active:scale-95"
                    >
                        <Printer className="w-4 h-4 text-indigo-500" />
                        <span>Report Card</span>
                    </button>
                    {onOpenSynergy && (
                        <button
                            type="button"
                            onClick={onOpenSynergy}
                            className="min-h-[44px] px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-sm active:scale-95"
                        >
                            Message Teacher
                        </button>
                    )}
                </div>
            </div>

            {childrenList.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    {childrenList.map(child => {
                        const selected = child.id === activeChild.id;
                        return (
                            <button
                                key={child.id}
                                type="button"
                                onClick={() => setSelectedChildId(child.id)}
                                className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex items-center gap-2 transition-all active:scale-95 ${
                                    selected
                                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                <UserIcon className="w-3.5 h-3.5" />
                                <span>{child.name}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Mobile-First 2x2 KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Mean Score</p>
                    <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                            {childMarks.length > 0 ? `${meanPct}%` : '—'}
                        </span>
                        {childMarks.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {computeLetterGrade(meanPct)}
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 truncate">{activeCourse?.name || 'Enrolled Class'}</p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Attendance</p>
                    <p className={`text-2xl font-black mt-1 ${attendanceRate >= 85 ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {attendanceRate}%
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">{childAttendances.length} logged sessions</p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Assessments</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{childMarks.length}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Graded entries</p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Leave-Out Passes</p>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{childLeaveOuts.length}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Active &amp; past requests</p>
                </div>
            </div>

            {/* Segmented Pill Tabs */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl">
                {[
                    { id: 'results', label: 'Results & Grades', icon: Award },
                    { id: 'timetable', label: 'Timetable', icon: Calendar },
                    { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
                    { id: 'leave_outs', label: 'Leave-Outs', icon: Clock },
                    { id: 'library', label: 'Library', icon: BookMarked },
                ].map(tab => {
                    const Icon = tab.icon;
                    const active = subSection === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSubSection(tab.id as any)}
                            className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex items-center justify-center gap-2 transition-all ${
                                active
                                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Sub-Section Content (Vertical Android Cards) */}
            {subSection === 'results' && (
                <div className="space-y-3">
                    {childMarks.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <TrendingUp className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No published exam marks yet</p>
                            <p className="text-xs text-slate-400 mt-1">Results will appear here as soon as teachers publish assessments.</p>
                        </div>
                    ) : (
                        childMarks.map(m => (
                            <div key={m.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-black text-slate-900 dark:text-white text-sm uppercase truncate">{m.subjectName}</span>
                                        {m.subjectCode && (
                                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[10px] font-mono font-bold text-slate-500">
                                                {m.subjectCode}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">{m.assessmentTitle}</p>
                                    {m.remarks && <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 italic">“{m.remarks}”</p>}
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="flex items-center justify-end gap-2">
                                        <span className="text-lg font-black text-slate-900 dark:text-white">{m.score}/{m.maxMarks}</span>
                                        <span className="px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-black">
                                            {m.grade}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-slate-400 mt-0.5">{m.pct}%</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {subSection === 'timetable' && (
                <div className="space-y-4">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {DAYS.map(day => (
                            <button
                                key={day}
                                type="button"
                                onClick={() => setSelectedDay(day)}
                                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                    selectedDay === day
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                {day.slice(0, 3)}
                            </button>
                        ))}
                    </div>

                    {dayLessons.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No classes scheduled for {selectedDay}</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {dayLessons.map(lesson => {
                                const sub = getSubjectById(lesson.subjectId);
                                const teacher = getLecturerById(lesson.lecturerId);
                                const room = getRoomById(lesson.roomId);
                                return (
                                    <div key={lesson.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                        <div>
                                            <p className="text-[11px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                                                {lesson.startTime} – {lesson.endTime}
                                            </p>
                                            <p className="font-black text-slate-900 dark:text-white text-sm mt-0.5">{sub?.name || 'Lesson'}</p>
                                            <p className="text-xs text-slate-500 mt-0.5">{teacher?.name || 'Teacher TBA'}</p>
                                        </div>
                                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 shrink-0">
                                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                            {room?.name || 'Room'}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {subSection === 'attendance' && (
                <div className="space-y-3">
                    {childAttendances.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">100% Attendance (No absences logged)</p>
                        </div>
                    ) : (
                        childAttendances.slice(0, 30).map(att => (
                            <div key={att.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white text-sm">{att.date}</p>
                                    <p className="text-xs text-slate-400">{(att as any).subjectId ? (getSubjectById((att as any).subjectId)?.name || 'Subject Roll Call') : 'Daily Roll Call'}</p>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                                    att.status === 'present'
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : att.status === 'late'
                                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}>
                                    {att.status}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            )}

            {subSection === 'leave_outs' && (
                <div className="space-y-3">
                    {childLeaveOuts.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No leave-out passes recorded</p>
                        </div>
                    ) : (
                        childLeaveOuts.map(req => (
                            <div key={req.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                                <div>
                                    <p className="font-bold text-slate-900 dark:text-white text-sm">{req.reason || 'Leave-Out Pass'}</p>
                                    <p className="text-xs text-slate-400 mt-0.5">
                                        {(req as any).departureTime || (req as any).departureDate || req.createdAt} {((req as any).expectedReturnTime || (req as any).expectedReturnDate) ? `→ Return: ${(req as any).expectedReturnTime || (req as any).expectedReturnDate}` : ''}
                                    </p>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                    req.status === 'approved' || (req.status as string) === 'returned' || req.status === 'checked_out'
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : req.status === 'rejected'
                                            ? 'bg-rose-100 text-rose-700'
                                            : 'bg-amber-100 text-amber-700'
                                }`}>
                                    {req.status}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            )}

            {subSection === 'library' && (
                <div className="space-y-4">
                    {/* End-of-Term Clearance Banner */}
                    {(() => {
                        const isCleared = childLibraryData.active.length === 0 && childLibraryData.unpaidFinesTotal <= 0;
                        return (
                            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4 ${
                                isCleared
                                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                                    : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                            }`}>
                                <div>
                                    <p className={`text-[10px] font-black uppercase tracking-widest ${isCleared ? 'text-emerald-600' : 'text-amber-600'}`}>
                                        End-of-Term Library Clearance
                                    </p>
                                    <p className="font-black text-slate-900 dark:text-white text-sm mt-0.5">
                                        {isCleared
                                            ? 'Cleared — No unreturned books or pending fines'
                                            : `${childLibraryData.active.length} unreturned book(s) • KES ${childLibraryData.unpaidFinesTotal.toLocaleString()} unpaid fine(s)`}
                                    </p>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                    isCleared ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                                }`}>
                                    {isCleared ? 'Cleared' : 'Action Needed'}
                                </span>
                            </div>
                        );
                    })()}

                    {/* Library KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <span className="text-[10px] font-black uppercase text-slate-400 block">Borrowed</span>
                            <span className="text-xl font-black text-slate-900 dark:text-white">{childLibraryData.active.length}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <span className="text-[10px] font-black uppercase text-rose-500 block">Overdue</span>
                            <span className="text-xl font-black text-rose-600">{childLibraryData.overdueCount}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <span className="text-[10px] font-black uppercase text-emerald-500 block">Books Returned</span>
                            <span className="text-xl font-black text-emerald-600">{childLibraryData.returned.length}</span>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <span className="text-[10px] font-black uppercase text-amber-500 block">Unpaid Fines</span>
                            <span className="text-xl font-black text-amber-600">KES {childLibraryData.unpaidFinesTotal.toLocaleString()}</span>
                        </div>
                    </div>

                    {/* Active Borrowed Books */}
                    <div className="space-y-2">
                        <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500">Currently Borrowed Books</h4>
                        {childLibraryData.active.length === 0 ? (
                            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 text-center border border-slate-200 dark:border-slate-700 text-xs text-slate-400 font-bold">
                                No books currently checked out.
                            </div>
                        ) : (
                            childLibraryData.active.map((b: any) => {
                                const isOverdue = b._daysDiff !== null && b._daysDiff < 0;
                                return (
                                    <div key={b.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                                        <div>
                                            <p className="font-black text-slate-900 dark:text-white text-sm">{b._title}</p>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                {b.accessionNumber || b.copyId ? `Copy: ${b.accessionNumber || b.copyId} • ` : ''}
                                                Due: {b._dueRaw ? String(b._dueRaw).split('T')[0] : 'N/A'}
                                            </p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                            isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'
                                        }`}>
                                            {b._daysDiff === null
                                                ? 'Checked Out'
                                                : isOverdue
                                                    ? `Overdue ${Math.abs(b._daysDiff)}d`
                                                    : b._daysDiff === 0
                                                        ? 'Due Today'
                                                        : `Due in ${b._daysDiff}d`}
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Library Fines */}
                    {childLibraryData.fines.length > 0 && (
                        <div className="space-y-2">
                            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500">Library Fines &amp; Charges</h4>
                            {childLibraryData.fines.map((f: any) => {
                                const amt = Number(f.amount ?? f.fineAmount ?? 0);
                                const paid = Number(f.paidAmount ?? f.paid_amount ?? 0);
                                const rem = Math.max(0, amt - paid);
                                const isPaid = String(f.status || '').toLowerCase() === 'paid' || rem <= 0;
                                return (
                                    <div key={f.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                                        <div>
                                            <p className="font-bold text-slate-900 dark:text-white text-sm">{f.reason || 'Library Fine'}</p>
                                            <p className="text-xs text-slate-500">Total: KES {amt.toLocaleString()} • Paid: KES {paid.toLocaleString()}</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                            isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                        }`}>
                                            {isPaid ? 'Paid' : `KES ${rem.toLocaleString()} Due`}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Returned Reading History */}
                    {childLibraryData.returned.length > 0 && (
                        <div className="space-y-2">
                            <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-500">Reading History (Returned)</h4>
                            {childLibraryData.returned.slice(0, 15).map((b: any) => (
                                <div key={b.id} className="bg-white dark:bg-slate-800 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4 text-xs">
                                    <div>
                                        <p className="font-bold text-slate-900 dark:text-white">{b._title}</p>
                                        <p className="text-slate-400">Returned: {String(b.returnDate || b.return_date || b.returnedAt || '').split('T')[0] || 'Recorded'}</p>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Returned</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Official Academic Report Card Preview Modal */}
            {isReportCardOpen && (() => {
                const letterheadUrl =
                    institutionLetterheadUrl ||
                    institutionObject?.letterheadConfig?.headerImageUrl ||
                    institutionObject?.letterheadUrl ||
                    institutionObject?.letterhead_url;
                const instLogo = institutionLogoUrl || institutionObject?.logoUrl || institutionObject?.logo_url;
                const instName = institutionName || institutionObject?.name || 'School Academic Office';
                const admNo = activeChild.admissionNumber || (activeChild as any).admission_number || (activeChild as any).admNumber || (activeChild as any).staffId || '—';
                const classLabel = activeCourse?.name || (activeChild as any).className || (activeChild as any).gradeLevel || (activeChild as any).grade || 'Enrolled Class';
                const stampInst = institutionObject || {
                    id: institutionId || 'inst',
                    name: instName,
                    address: institutionAddress,
                    phoneNumber: institutionPhone,
                    email: institutionEmail,
                    logoUrl: instLogo,
                };
                const overallGrade = childMarks.length > 0 ? computeLetterGrade(meanPct) : '—';

                return (
                    <div
                        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
                        onClick={() => setIsReportCardOpen(false)}
                    >
                        <div
                            className="bg-white dark:bg-slate-900 w-full sm:max-w-3xl max-h-[92vh] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
                                <div>
                                    <h3 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                                        Official Academic Report Card
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {instName} • {activeChild.name}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="min-h-[40px] px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 active:scale-95"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>Print / PDF</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsReportCardOpen(false)}
                                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                        aria-label="Close report card"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="p-5 sm:p-8 overflow-y-auto bg-white text-slate-900 space-y-6">
                                {/* School Letterhead */}
                                {letterheadUrl ? (
                                    <div className="w-full flex justify-center pb-3 border-b border-slate-200">
                                        <img src={letterheadUrl} alt="Institution Letterhead" className="max-h-24 sm:max-h-28 w-auto object-contain" />
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center text-center pb-4 border-b-2 border-slate-800 space-y-1">
                                        {instLogo ? (
                                            <img src={instLogo} alt="Institution Logo" className="w-16 h-16 object-contain rounded-xl mb-1" />
                                        ) : (
                                            <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center font-black text-slate-500 text-lg mb-1">
                                                {instName.slice(0, 2).toUpperCase()}
                                            </div>
                                        )}
                                        <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 uppercase">{instName}</h2>
                                        {institutionAddress && <p className="text-xs text-slate-600 font-medium">{institutionAddress}</p>}
                                        {(institutionPhone || institutionEmail) && (
                                            <p className="text-xs text-slate-600 font-medium">
                                                {[institutionPhone ? `TEL: ${institutionPhone}` : '', institutionEmail ? `EMAIL: ${institutionEmail}` : ''].filter(Boolean).join(' • ')}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="text-center">
                                    <h3 className="text-lg sm:text-xl font-black tracking-wide text-slate-950 uppercase">
                                        STUDENT ACADEMIC PROGRESS REPORT
                                    </h3>
                                </div>

                                {/* Student Info Box */}
                                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">STUDENT NAME</p>
                                        <p className="font-black text-slate-900 mt-0.5">{activeChild.name}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">ADMISSION NO</p>
                                        <p className="font-mono font-black text-slate-900 mt-0.5">{admNo}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">CLASS / GRADE</p>
                                        <p className="font-bold text-slate-800 mt-0.5">{classLabel}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">MEAN &amp; ATTENDANCE</p>
                                        <p className="font-black text-indigo-700 mt-0.5">
                                            {childMarks.length > 0 ? `${meanPct}% (${overallGrade})` : '—'} • {attendanceRate}% Att
                                        </p>
                                    </div>
                                </div>

                                {/* Marks Table */}
                                {childMarks.length === 0 ? (
                                    <div className="py-8 text-center text-xs font-bold text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                                        No assessment marks have been published for this student yet.
                                    </div>
                                ) : (
                                    <div className="border border-slate-200 rounded-xl overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead>
                                                <tr className="bg-indigo-600 text-white">
                                                    <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[10px]">Subject</th>
                                                    <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[10px]">Assessment</th>
                                                    <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[10px] text-right">Score</th>
                                                    <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[10px] text-right">%</th>
                                                    <th className="py-2.5 px-3 font-black uppercase tracking-wider text-[10px] text-center">Grade</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {childMarks.map((r, idx) => (
                                                    <tr key={r.id} className={`border-b border-slate-100 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                                                        <td className="py-2.5 px-3 font-bold text-slate-900">{r.subjectName}</td>
                                                        <td className="py-2.5 px-3 text-slate-600">{r.assessmentTitle}</td>
                                                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 text-right">{r.score} / {r.maxMarks}</td>
                                                        <td className="py-2.5 px-3 font-bold text-slate-900 text-right">{r.pct}%</td>
                                                        <td className="py-2.5 px-3 text-center">
                                                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-black text-[10px]">{r.grade}</span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {/* Sign-off & Clean Stamp */}
                                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                                    <div className="space-y-1 text-left">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">ISSUED BY ACADEMICS OFFICE</p>
                                        <p className="text-sm font-black text-slate-900 uppercase">{instName}</p>
                                        <div className="w-40 border-b-2 border-dashed border-slate-300 my-2 pt-2" />
                                        <p className="text-[10px] text-slate-400 font-bold">
                                            Issue Date: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </p>
                                    </div>
                                    <div className="shrink-0 flex items-center justify-center p-1">
                                        <KenyanOfficialStamp
                                            institution={stampInst as any}
                                            departmentOverride="ACADEMICS"
                                            size={115}
                                            showDate={true}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};
