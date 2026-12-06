import React, { useMemo, useState } from 'react';
import {
    BookOpen, Calendar, CheckCircle2, Clock, Award, TrendingUp,
    Printer, AlertCircle, MapPin, User as UserIcon
} from 'lucide-react';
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
    onOpenSynergy,
}) => {
    const [selectedChildId, setSelectedChildId] = useState<string>(() => childrenList[0]?.id || '');
    const [subSection, setSubSection] = useState<'results' | 'timetable' | 'attendance' | 'leave_outs'>('results');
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
                        onClick={() => window.print()}
                        className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-sm active:scale-95"
                    >
                        <Printer className="w-4 h-4 text-indigo-500" />
                        <span>Print Summary</span>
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
        </div>
    );
};
