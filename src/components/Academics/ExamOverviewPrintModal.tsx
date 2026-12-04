import React from 'react';
import type { Institution } from '../../types';
import { DocumentArrowDownIcon } from '../icons/DocumentArrowDownIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { KenyanOfficialStamp } from '../common/KenyanOfficialStamp';

export interface ExamOverviewPrintModalProps {
    isOpen: boolean;
    onClose: () => void;
    onDownloadPdf: () => void;
    isGeneratingPdf: boolean;
    currentInstitution?: Institution | null;
    selectedYearGroup: string;
    selectedStream: string;
    selectedExamObj: { title: string; term?: string; year?: string | number; type?: string; [key: string]: any };
    isPrimaryOrCBC: boolean;
    studentPerformanceData: any[];
    performanceSummary: { testedCount: number; meanScore: number; meanGrade: string; meanPoints: number; [key: string]: any };
    performanceDelta: { formatted: string; isPositive: boolean; prevTitle: string; [key: string]: any };
    comparativeExamTrends: Array<{ code?: string; title?: string; meanScore?: number; [key: string]: any }>;
    top10Students: any[];
    bottom10Students: any[];
    streamChampions: any[];
    mostImproved: any[];
    mostDropping: any[];
    subjectRankings: any[];
    classPreviousExamsComparison: { examSeries?: any[]; rows?: any[]; averages?: Record<string, number> };
    overallGradesDistributionData: { total: number; rows?: any[] };
    gradesDistributionPerClassData: { expectedGrades?: string[]; rows?: any[]; totalRow?: any; percentRow?: any };
    gradesDistributionVsPreviousExamsData: { examSeries?: any[]; rows?: any[] };
    subjectPerformancePerClassData: { subjects?: any[]; classRows?: any[]; mGradeSummary?: Record<string, any> };
    gradesDistributionPerSubjectData: { expectedGrades?: string[]; subjectsData?: any[] };
    subjectPerformanceComparisonVsPreviousData: { examSeries?: any[]; rows?: any[] };
    improvementDistribution: { total: number; slices?: any[] };
    dropDistribution: { total: number; slices?: any[] };
}

export const ExamOverviewPrintModal: React.FC<ExamOverviewPrintModalProps> = ({
    isOpen,
    onClose,
    onDownloadPdf,
    isGeneratingPdf,
    currentInstitution,
    selectedYearGroup,
    selectedStream,
    selectedExamObj,
    isPrimaryOrCBC,
    studentPerformanceData,
    performanceSummary,
    performanceDelta,
    comparativeExamTrends,
    top10Students,
    bottom10Students,
    streamChampions,
    mostImproved,
    mostDropping,
    subjectRankings,
    classPreviousExamsComparison,
    overallGradesDistributionData,
    gradesDistributionPerClassData,
    gradesDistributionVsPreviousExamsData,
    subjectPerformancePerClassData,
    gradesDistributionPerSubjectData,
    subjectPerformanceComparisonVsPreviousData,
    improvementDistribution,
    dropDistribution,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-fade-in no-print">
            <div className="bg-slate-900 text-white rounded-3xl border border-slate-700 w-full max-w-6xl max-h-[96vh] flex flex-col shadow-2xl overflow-hidden">
                {/* Modal Top Action Toolbar */}
                <div className="p-4 sm:p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-600 rounded-xl shadow-inner">
                            <DocumentArrowDownIcon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h3 className="font-black text-sm uppercase tracking-wider text-white">
                                Academic Exam Overview &mdash; Paginated PDF Document Preview
                            </h3>
                            <p className="text-[11px] text-slate-400 font-semibold">
                                {selectedYearGroup} &bull; {selectedExamObj.title} &bull; 6 Formatted A4 Pages &bull; 16 Structured Sections &bull; {studentPerformanceData.length} Candidates
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => window.print()}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                        >
                            <PrinterIcon className="w-4 h-4" /> Print / Save PDF
                        </button>
                        <button
                            onClick={onDownloadPdf}
                            disabled={isGeneratingPdf}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                            <ArrowUpTrayIcon className="w-4 h-4" /> {isGeneratingPdf ? 'Generating...' : 'Download PDF'}
                        </button>
                        <button
                            onClick={onClose}
                            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-black rounded-xl transition-all cursor-pointer"
                        >
                            ✕ Close
                        </button>
                    </div>
                </div>

                {/* Paginated Printable Document Container */}
                <div className="p-4 sm:p-8 overflow-y-auto bg-slate-950/70 flex-1 flex flex-col items-center gap-8 custom-scrollbar pdf-preview-print-container">
                    <style>{`
                        @media print {
                            body * {
                                visibility: hidden;
                            }
                            .pdf-preview-print-container, .pdf-preview-print-container * {
                                visibility: visible;
                            }
                            .pdf-preview-print-container {
                                position: absolute;
                                left: 0;
                                top: 0;
                                width: 100%;
                                margin: 0;
                                padding: 0;
                                background: transparent !important;
                            }
                            .pdf-page-sheet {
                                page-break-after: always;
                                break-after: page;
                                page-break-inside: avoid;
                                break-inside: avoid;
                                box-shadow: none !important;
                                border: none !important;
                                margin: 0 !important;
                                padding: 15mm 12mm !important;
                                min-height: 297mm;
                                width: 210mm;
                            }
                            .no-print {
                                display: none !important;
                            }
                        }
                    `}</style>

                    {/* ========================================================================= */}
                    {/* PAGE 1: EXECUTIVE PERFORMANCE SUMMARY & TOP 10 COHORT MERIT LIST */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-6">
                            {/* Official School Letterhead Banner */}
                            <div className="border-b-2 border-slate-900 pb-5 flex justify-between items-start">
                                <div>
                                    <h1 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                                        {currentInstitution?.name || 'ACADEMIC MANAGEMENT SYSTEM'}
                                    </h1>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">
                                        OFFICIAL ACADEMIC EXAM OVERVIEW &amp; PERFORMANCE ANALYSIS REPORT
                                    </p>
                                    <p className="text-[11px] font-semibold text-slate-700 mt-2">
                                        Class Cohort: <strong className="text-slate-900">{selectedYearGroup}</strong> &bull; Stream: <strong className="text-slate-900">{selectedStream === 'all' ? 'All Streams' : selectedStream.replace(/\s*stream\s*$/i, '').trim()}</strong> &bull; Exam: <strong className="text-slate-900">{selectedExamObj.title}</strong>
                                    </p>
                                    <p className="text-[11px] font-semibold text-slate-600">
                                        Term: <strong className="text-slate-900">{selectedExamObj.term || 'TERM 1'} {selectedExamObj.year || '2026'}</strong> &bull; Total Candidates: <strong className="text-slate-900">{studentPerformanceData.length}</strong>
                                    </p>
                                </div>

                                <div className="text-right space-y-1">
                                    <span className="inline-block px-3 py-1 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded shadow-sm">
                                        CONFIDENTIAL REPORT
                                    </span>
                                    <p className="text-[9px] font-bold text-slate-500">
                                        Date: {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </p>
                                </div>
                            </div>

                            {/* SECTION 1: PERFORMANCE SUMMARY */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1 flex items-center justify-between">
                                    <span>1. PERFORMANCE SUMMARY</span>
                                    <span className="text-[10px] font-bold text-indigo-700">{selectedExamObj.type || 'EXAM'}</span>
                                </h3>
                                <div className="grid grid-cols-4 gap-3">
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">STUDENTS ENROLLED</span>
                                        <span className="text-xl font-black text-slate-900 mt-0.5 block">{performanceSummary.testedCount}</span>
                                        <span className="text-[8.5px] font-semibold text-slate-500 block">Active Sitting</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">MEAN SCORE</span>
                                        <div className="flex items-center justify-center gap-1.5 mt-0.5">
                                            <span className="text-xl font-black text-indigo-700">{performanceSummary.meanScore.toFixed(1)}%</span>
                                            <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded text-[9px] font-black">{performanceSummary.meanGrade}</span>
                                        </div>
                                        <span className="text-[8.5px] font-semibold text-slate-500 block">{isPrimaryOrCBC ? 'CBC Scale' : '8-4-4'}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">MEAN POINTS</span>
                                        <span className="text-xl font-black text-slate-900 mt-0.5 block">{performanceSummary.meanPoints.toFixed(2)} pts</span>
                                        <span className="text-[8.5px] font-semibold text-slate-500 block">Out of {isPrimaryOrCBC ? '4.00' : '12.00'}</span>
                                    </div>
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">PERFORMANCE INCREASE</span>
                                        <span className={`text-xl font-black mt-0.5 block ${performanceDelta.isPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
                                            {performanceDelta.formatted}
                                        </span>
                                        <span className="text-[8.5px] font-semibold text-slate-500 block truncate">Vs {performanceDelta.prevTitle}</span>
                                    </div>
                                </div>

                                {/* Spline Chart: Other Exams Mean Scores */}
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                    <div className="flex justify-between items-center text-[9.5px] font-black uppercase text-slate-600">
                                        <span>HISTORICAL EXAM TRAJECTORY &amp; MEAN SCORE BENCHMARKS</span>
                                        <span>Exam Mean (%)</span>
                                    </div>
                                    <div className="h-32 w-full flex items-center justify-center">
                                        <svg viewBox="0 0 500 120" className="w-full h-full overflow-visible">
                                            <line x1="30" y1="20" x2="480" y2="20" stroke="#e2e8f0" strokeDasharray="3 3" />
                                            <line x1="30" y1="60" x2="480" y2="60" stroke="#e2e8f0" strokeDasharray="3 3" />
                                            <line x1="30" y1="100" x2="480" y2="100" stroke="#e2e8f0" strokeDasharray="3 3" />
                                            {(() => {
                                                const series = comparativeExamTrends || [];
                                                if (series.length === 0) return null;
                                                const step = series.length > 1 ? 420 / (series.length - 1) : 420;
                                                const pts = series.map((s, i) => {
                                                    const x = 40 + i * step;
                                                    const val = s.meanScore || 70;
                                                    const y = 105 - ((val - 40) / 60) * 85;
                                                    return { x, y: Math.max(15, Math.min(110, y)), label: s.code || s.title, val };
                                                });
                                                const pathD = pts.reduce((acc, p, i) => i === 0 ? `M ${p.x},${p.y}` : `${acc} L ${p.x},${p.y}`, '');
                                                return (
                                                    <>
                                                        <path d={pathD} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinecap="round" />
                                                        {pts.map((p, idx) => (
                                                            <g key={idx}>
                                                                <circle cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#4f46e5" strokeWidth="2" />
                                                                <text x={p.x} y={p.y - 7} textAnchor="middle" className="text-[7.5px] font-black fill-slate-900">
                                                                    {p.val.toFixed(1)}%
                                                                </text>
                                                                <text x={p.x} y="116" textAnchor="middle" className="text-[7px] font-bold fill-slate-500">
                                                                    {p.label}
                                                                </text>
                                                            </g>
                                                        ))}
                                                    </>
                                                );
                                            })()}
                                        </svg>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 2: TOP 10 OVERALL STUDENTS */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1 flex justify-between">
                                    <span>2. TOP 10 OVERALL STUDENTS</span>
                                    <span className="text-[9px] text-slate-500">Cohort Merit List</span>
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-10 text-center">Rank</th>
                                            <th className="p-1.5 border border-slate-800 w-24">Adm No</th>
                                            <th className="p-1.5 border border-slate-800">Student Name</th>
                                            <th className="p-1.5 border border-slate-800 w-28">Class / Stream</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Total Marks</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Mean Score</th>
                                            <th className="p-1.5 border border-slate-800 w-14 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {top10Students.map((st, idx) => (
                                            <tr key={st.student?.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.rank}</td>
                                                <td className="p-1.5 border border-slate-200 font-mono">{st.student?.admissionNo || st.student?.id}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{st.student?.name}</td>
                                                <td className="p-1.5 border border-slate-200">{st.student?.studentClass || selectedYearGroup}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.totalMarks > 0 ? st.totalMarks : '-'}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-indigo-700">{st.meanScore.toFixed(1)}%</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.grade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 1 of 6</span>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* PAGE 2: VARIANCE & STUDENT MOVEMENT ANALYTICS */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-5">
                            {/* Running Header */}
                            <div className="border-b border-slate-300 pb-2.5 flex justify-between items-center text-[10px]">
                                <span className="font-black uppercase text-slate-800">
                                    {currentInstitution?.name || 'Academic Management System'} &mdash; {selectedExamObj.title}
                                </span>
                                <span className="font-bold text-slate-500">
                                    Class: {selectedYearGroup} ({selectedStream === 'all' ? 'All Streams' : selectedStream})
                                </span>
                            </div>

                            {/* SECTION 3: BOTTOM 10 OVERALL STUDENTS */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1 flex justify-between">
                                    <span>3. BOTTOM 10 OVERALL STUDENTS</span>
                                    <span className="text-[9px] text-slate-500">Target Support Group</span>
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-10 text-center">Rank</th>
                                            <th className="p-1.5 border border-slate-800 w-24">Adm No</th>
                                            <th className="p-1.5 border border-slate-800">Student Name</th>
                                            <th className="p-1.5 border border-slate-800 w-28">Class / Stream</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Total Marks</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Mean Score</th>
                                            <th className="p-1.5 border border-slate-800 w-14 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {bottom10Students.map((st, idx) => (
                                            <tr key={st.student?.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.rank}</td>
                                                <td className="p-1.5 border border-slate-200 font-mono">{st.student?.admissionNo || st.student?.id}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{st.student?.name}</td>
                                                <td className="p-1.5 border border-slate-200">{st.student?.studentClass || selectedYearGroup}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.totalMarks > 0 ? st.totalMarks : '-'}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-slate-700">{st.meanScore.toFixed(1)}%</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.grade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* SECTION 4: TOP STUDENT PER CLASS STREAM */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    4. TOP STUDENT PER CLASS STREAM
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-10 text-center">Rank</th>
                                            <th className="p-1.5 border border-slate-800 w-36">Class / Stream</th>
                                            <th className="p-1.5 border border-slate-800 w-24">Adm No</th>
                                            <th className="p-1.5 border border-slate-800">Student Name</th>
                                            <th className="p-1.5 border border-slate-800 w-24 text-center">Mean Score</th>
                                            <th className="p-1.5 border border-slate-800 w-16 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {streamChampions.map((row, idx) => (
                                            <tr key={row.stream || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{row.rank}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold">{row.stream}</td>
                                                <td className="p-1.5 border border-slate-200 font-mono">{row.admNo}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{row.studentName}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-indigo-700">{row.meanScore}%</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{row.grade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* SECTION 5: MOST IMPROVED STUDENTS */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-emerald-800 border-b border-emerald-300 pb-1 flex justify-between">
                                    <span>5. MOST IMPROVED STUDENTS</span>
                                    <span className="text-[9px] text-emerald-700 font-bold">Positive Progress</span>
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-emerald-800 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-emerald-700 w-10 text-center">#</th>
                                            <th className="p-1.5 border border-emerald-700 w-24">Adm No</th>
                                            <th className="p-1.5 border border-emerald-700">Student Name</th>
                                            <th className="p-1.5 border border-emerald-700 w-28">Class / Stream</th>
                                            <th className="p-1.5 border border-emerald-700 w-24 text-center">Prior Marks</th>
                                            <th className="p-1.5 border border-emerald-700 w-24 text-center">Current Marks</th>
                                            <th className="p-1.5 border border-emerald-700 w-20 text-center">Deviation</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {mostImproved.slice(0, 6).map((st, idx) => (
                                            <tr key={st.admNo || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.rank || idx + 1}</td>
                                                <td className="p-1.5 border border-slate-200 font-mono">{st.admNo}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{st.name}</td>
                                                <td className="p-1.5 border border-slate-200">{st.stream}</td>
                                                <td className="p-1.5 border border-slate-200 text-center">{st.prevMarks}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-slate-900">{st.meanMarks}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-black text-emerald-700">+{st.percentDiff}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* SECTION 6: MOST DROPPING STUDENTS */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-rose-800 border-b border-rose-300 pb-1 flex justify-between">
                                    <span>6. MOST DROPPING STUDENTS</span>
                                    <span className="text-[9px] text-rose-700 font-bold">Requires Remedial Support</span>
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-rose-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-rose-800 w-10 text-center">#</th>
                                            <th className="p-1.5 border border-rose-800 w-24">Adm No</th>
                                            <th className="p-1.5 border border-rose-800">Student Name</th>
                                            <th className="p-1.5 border border-rose-800 w-28">Class / Stream</th>
                                            <th className="p-1.5 border border-rose-800 w-24 text-center">Prior Marks</th>
                                            <th className="p-1.5 border border-rose-800 w-24 text-center">Current Marks</th>
                                            <th className="p-1.5 border border-rose-800 w-20 text-center">Deviation</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {mostDropping.slice(0, 6).map((st, idx) => (
                                            <tr key={st.admNo || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{st.rank || idx + 1}</td>
                                                <td className="p-1.5 border border-slate-200 font-mono">{st.admNo}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{st.name}</td>
                                                <td className="p-1.5 border border-slate-200">{st.stream}</td>
                                                <td className="p-1.5 border border-slate-200 text-center">{st.prevMarks}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-slate-900">{st.meanMarks}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-black text-rose-700">{st.percentDiff}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 2 of 6</span>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* PAGE 3: SUBJECT RANKINGS, STREAM COMPARISON & GRADE DISTRIBUTION */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-6">
                            {/* Running Header */}
                            <div className="border-b border-slate-300 pb-2.5 flex justify-between items-center text-[10px]">
                                <span className="font-black uppercase text-slate-800">
                                    {currentInstitution?.name || 'Academic Management System'} &mdash; {selectedExamObj.title}
                                </span>
                                <span className="font-bold text-slate-500">
                                    Class: {selectedYearGroup} ({selectedStream === 'all' ? 'All Streams' : selectedStream})
                                </span>
                            </div>

                            {/* SECTION 7: SUBJECT PERFORMANCE RANKING */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    7. SUBJECT PERFORMANCE RANKING
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-10 text-center">Rank</th>
                                            <th className="p-1.5 border border-slate-800">Subject Name</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Code</th>
                                            <th className="p-1.5 border border-slate-800 w-20 text-center">Entry</th>
                                            <th className="p-1.5 border border-slate-800 w-24 text-center">Mean Marks</th>
                                            <th className="p-1.5 border border-slate-800 w-16 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {subjectRankings.map((sr, idx) => (
                                            <tr key={sr.subject?.id || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{sr.rank}</td>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{sr.subject?.name}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-mono">{sr.subject?.code}</td>
                                                <td className="p-1.5 border border-slate-200 text-center">{sr.entry}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold text-indigo-700">{sr.meanScoreFormatted}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{sr.grade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* SECTION 8: CLASS PERFORMANCE COMPARISON WITH PREVIOUS EXAMS */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    8. CLASS PERFORMANCE COMPARISON WITH PREVIOUS EXAMS
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-36">Class / Stream</th>
                                            {(classPreviousExamsComparison.examSeries || []).map(ser => (
                                                <th key={ser.id} className="p-1.5 border border-slate-800 text-center">{ser.title}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(classPreviousExamsComparison.rows || []).map((row, idx) => (
                                            <tr key={row.stream} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{row.stream}</td>
                                                {(classPreviousExamsComparison.examSeries || []).map(ser => (
                                                    <td key={ser.id} className="p-1.5 border border-slate-200 text-center font-mono font-semibold">
                                                        {(row.scores?.[ser.id] || 0).toFixed(4)}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-slate-100 font-black border-t-2 border-slate-400">
                                        <tr>
                                            <td className="p-1.5 border border-slate-300 uppercase">Average</td>
                                            {(classPreviousExamsComparison.examSeries || []).map(ser => (
                                                <td key={ser.id} className="p-1.5 border border-slate-300 text-center font-mono text-indigo-700 font-black">
                                                    {(classPreviousExamsComparison.averages?.[ser.id] || 0).toFixed(4)}
                                                </td>
                                            ))}
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* SECTION 9: OVERALL GRADES DISTRIBUTION */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1 flex justify-between">
                                    <span>9. OVERALL GRADES DISTRIBUTION</span>
                                    <span className="text-[9px] text-slate-500">Total Enrolled: {overallGradesDistributionData.total} Candidates</span>
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800">Grade</th>
                                            <th className="p-1.5 border border-slate-800 w-28 text-center">Frequency (Count)</th>
                                            <th className="p-1.5 border border-slate-800 w-28 text-center">Share (%)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(overallGradesDistributionData.rows || []).map((r, idx) => (
                                            <tr key={r.grade} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{r.grade}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-mono font-bold">{r.count}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-mono text-indigo-700 font-bold">{r.percent}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 3 of 6</span>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* PAGE 4: COHORT GRADES DISTRIBUTION & HISTORICAL COMPARISONS */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-6">
                            {/* Running Header */}
                            <div className="border-b border-slate-300 pb-2.5 flex justify-between items-center text-[10px]">
                                <span className="font-black uppercase text-slate-800">
                                    {currentInstitution?.name || 'Academic Management System'} &mdash; {selectedExamObj.title}
                                </span>
                                <span className="font-bold text-slate-500">
                                    Class: {selectedYearGroup} ({selectedStream === 'all' ? 'All Streams' : selectedStream})
                                </span>
                            </div>

                            {/* SECTION 10: OVERALL COHORT GRADES DISTRIBUTION */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    10. OVERALL COHORT GRADES DISTRIBUTION
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800">Class</th>
                                            {(gradesDistributionPerClassData.expectedGrades || []).map(g => (
                                                <th key={g} className="p-1.5 border border-slate-800 text-center">{g}</th>
                                            ))}
                                            <th className="p-1.5 border border-slate-800 text-center">Entry</th>
                                            <th className="p-1.5 border border-slate-800 text-center">Mean Marks</th>
                                            <th className="p-1.5 border border-slate-800 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(gradesDistributionPerClassData.rows || []).map((row, idx) => (
                                            <tr key={row.className} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{row.className}</td>
                                                {(gradesDistributionPerClassData.expectedGrades || []).map(g => (
                                                    <td key={g} className="p-1.5 border border-slate-200 text-center">{row.counts?.[g] ?? 0}</td>
                                                ))}
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{row.entry}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-mono font-bold">{row.meanMarks.toFixed(2)}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-bold">{row.grade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-slate-100 font-black border-t-2 border-slate-400">
                                        <tr>
                                            <td className="p-1.5 border border-slate-300 uppercase">Total</td>
                                            {(gradesDistributionPerClassData.expectedGrades || []).map(g => (
                                                <td key={g} className="p-1.5 border border-slate-300 text-center font-bold">{gradesDistributionPerClassData.totalRow?.counts?.[g] ?? 0}</td>
                                            ))}
                                            <td className="p-1.5 border border-slate-300 text-center font-black">{gradesDistributionPerClassData.totalRow?.entry}</td>
                                            <td className="p-1.5 border border-slate-300 text-center font-mono font-black">{gradesDistributionPerClassData.totalRow?.meanMarks?.toFixed(2)}</td>
                                            <td className="p-1.5 border border-slate-300 text-center font-black">{gradesDistributionPerClassData.totalRow?.grade}</td>
                                        </tr>
                                        <tr>
                                            <td className="p-1.5 border border-slate-300 uppercase">Percentage</td>
                                            {(gradesDistributionPerClassData.expectedGrades || []).map(g => (
                                                <td key={g} className="p-1.5 border border-slate-300 text-center font-bold">{gradesDistributionPerClassData.percentRow?.counts?.[g] ?? '0%'}</td>
                                            ))}
                                            <td colSpan={3} className="p-1.5 border border-slate-300"></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* SECTION 11: GRADES DISTRIBUTION COMPARISON WITH PREVIOUS EXAMS */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    11. GRADES DISTRIBUTION COMPARISON WITH OTHER PREVIOUS EXAMS
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800 w-24">Grade</th>
                                            {(gradesDistributionVsPreviousExamsData.examSeries || []).map(ser => (
                                                <th key={ser.id} className="p-1.5 border border-slate-800 text-center">{ser.title}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(gradesDistributionVsPreviousExamsData.rows || []).map((row, idx) => (
                                            <tr key={row.grade} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{row.grade}</td>
                                                {(gradesDistributionVsPreviousExamsData.examSeries || []).map(ser => (
                                                    <td key={ser.id} className="p-1.5 border border-slate-200 text-center font-mono font-semibold">
                                                        {row.counts?.[ser.id] ?? 0}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 4 of 6</span>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* PAGE 5: SUBJECT PERFORMANCE PER CLASS & SUBJECT COMPARISONS */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-6">
                            {/* Running Header */}
                            <div className="border-b border-slate-300 pb-2.5 flex justify-between items-center text-[10px]">
                                <span className="font-black uppercase text-slate-800">
                                    {currentInstitution?.name || 'Academic Management System'} &mdash; {selectedExamObj.title}
                                </span>
                                <span className="font-bold text-slate-500">
                                    Class: {selectedYearGroup} ({selectedStream === 'all' ? 'All Streams' : selectedStream})
                                </span>
                            </div>

                            {/* SECTION 12: SUBJECT PERFORMANCE PER CLASS */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    12. SUBJECT PERFORMANCE PER CLASS
                                </h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                        <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                            <tr>
                                                <th className="p-1.5 border border-slate-800">Class</th>
                                                {(subjectPerformancePerClassData.subjects || []).map(s => (
                                                    <th key={s.code} className="p-1.5 border border-slate-800 text-center">{s.code}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {(subjectPerformancePerClassData.classRows || []).map((cr, idx) => (
                                                <tr key={cr.className || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="p-1.5 border border-slate-200 font-bold uppercase">{cr.className}</td>
                                                    {(subjectPerformancePerClassData.subjects || []).map(s => {
                                                        const res = cr.subjectScores?.[s.code];
                                                        return (
                                                            <td key={s.code} className="p-1.5 border border-slate-200 text-center font-mono font-semibold">
                                                                {res ? `${res.meanMarks.toFixed(2)} ${res.grade}` : '—'}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                        <tfoot className="bg-slate-100 font-black border-t-2 border-slate-400">
                                            <tr>
                                                <td className="p-1.5 border border-slate-300 uppercase">M.Grade</td>
                                                {(subjectPerformancePerClassData.subjects || []).map(s => {
                                                    const res = subjectPerformancePerClassData.mGradeSummary?.[s.code];
                                                    return (
                                                        <td key={s.code} className="p-1.5 border border-slate-300 text-center font-mono text-indigo-700 font-black">
                                                            {res ? `${res.meanMarks.toFixed(2)} ${res.grade}` : '—'}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>

                            {/* SECTION 13: GRADES DISTRIBUTION PER SUBJECT */}
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    13. GRADES DISTRIBUTION PER SUBJECT
                                </h3>
                                <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                    <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                        <tr>
                                            <th className="p-1.5 border border-slate-800">Subject Name</th>
                                            <th className="p-1.5 border border-slate-800 w-16 text-center">Code</th>
                                            {(gradesDistributionPerSubjectData.expectedGrades || []).map(g => (
                                                <th key={g} className="p-1.5 border border-slate-800 text-center">{g}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(gradesDistributionPerSubjectData.subjectsData || []).map((sd: any, idx: number) => (
                                            <tr key={sd.code || sd.name || sd.subject || idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                <td className="p-1.5 border border-slate-200 font-bold uppercase">{sd.name || sd.subject || '-'}</td>
                                                <td className="p-1.5 border border-slate-200 text-center font-mono font-bold">{sd.code || '-'}</td>
                                                {(gradesDistributionPerSubjectData.expectedGrades || []).map((g: string) => (
                                                    <td key={g} className="p-1.5 border border-slate-200 text-center font-semibold">{sd.counts?.[g] ?? 0}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* SECTION 14: SUBJECT PERFORMANCE COMPARISON WITH PREVIOUS EXAMS */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1">
                                    14. SUBJECT PERFORMANCE COMPARISON WITH OTHER PREVIOUS EXAMS
                                </h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-[9.5px] border border-slate-300 text-left">
                                        <thead className="bg-slate-900 text-white font-bold uppercase text-[8.5px]">
                                            <tr>
                                                <th className="p-1.5 border border-slate-800">Subject Name</th>
                                                <th className="p-1.5 border border-slate-800 w-16 text-center">Code</th>
                                                {(subjectPerformanceComparisonVsPreviousData.examSeries || []).map(ser => (
                                                    <th key={ser.id} className="p-1.5 border border-slate-800 text-center">{ser.title}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {(subjectPerformanceComparisonVsPreviousData.rows || []).map((row, idx) => (
                                                <tr key={row.code} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                                    <td className="p-1.5 border border-slate-200 font-bold uppercase">{row.name}</td>
                                                    <td className="p-1.5 border border-slate-200 text-center font-mono font-bold">{row.code}</td>
                                                    {(subjectPerformanceComparisonVsPreviousData.examSeries || []).map(ser => {
                                                        const val = row.scores?.[ser.id] || 0;
                                                        return (
                                                            <td key={ser.id} className="p-1.5 border border-slate-200 text-center font-mono font-semibold">
                                                                {val > 0 ? val.toFixed(4) : '—'}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 5 of 6</span>
                        </div>
                    </div>

                    {/* ========================================================================= */}
                    {/* PAGE 6: MOVEMENT PER GRADE & OFFICIAL ENDORSEMENTS / SIGNATURES */}
                    {/* ========================================================================= */}
                    <div className="pdf-page-sheet bg-white text-slate-900 p-8 sm:p-12 rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl min-h-[1120px] flex flex-col justify-between font-sans text-xs relative">
                        <div className="space-y-8">
                            {/* Running Header */}
                            <div className="border-b border-slate-300 pb-2.5 flex justify-between items-center text-[10px]">
                                <span className="font-black uppercase text-slate-800">
                                    {currentInstitution?.name || 'Academic Management System'} &mdash; {selectedExamObj.title}
                                </span>
                                <span className="font-bold text-slate-500">
                                    Class: {selectedYearGroup} ({selectedStream === 'all' ? 'All Streams' : selectedStream})
                                </span>
                            </div>

                            {/* SECTION 15 & 16: IMPROVEMENT & DROP PER GRADE DISTRIBUTION */}
                            <div className="grid grid-cols-2 gap-6">
                                {/* SECTION 15 */}
                                <div className="space-y-2">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-emerald-800 border-b border-emerald-300 pb-1">
                                        15. IMPROVEMENT PER GRADE
                                    </h3>
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-4">
                                        <div className="w-20 h-20 shrink-0">
                                            <svg viewBox="0 0 100 100" className="w-full h-full">
                                                <circle cx="50" cy="50" r="38" fill="none" stroke="#10b981" strokeWidth="12" />
                                                <text x="50" y="54" textAnchor="middle" className="text-[12px] font-black fill-slate-900">
                                                    {improvementDistribution.total}
                                                </text>
                                            </svg>
                                        </div>
                                        <div className="space-y-1">
                                            {(improvementDistribution.slices || []).map(sl => (
                                                <div key={sl.label} className="flex items-center gap-2 text-[9px]">
                                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sl.color }} />
                                                    <span className="font-bold text-slate-700">{sl.label}:</span>
                                                    <span className="font-black text-slate-900">{sl.count} ({sl.percent}%)</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION 16 */}
                                <div className="space-y-2">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-rose-800 border-b border-rose-300 pb-1">
                                        16. DROP PER GRADE
                                    </h3>
                                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-4">
                                        <div className="w-20 h-20 shrink-0">
                                            <svg viewBox="0 0 100 100" className="w-full h-full">
                                                <circle cx="50" cy="50" r="38" fill="none" stroke="#f43f5e" strokeWidth="12" />
                                                <text x="50" y="54" textAnchor="middle" className="text-[12px] font-black fill-slate-900">
                                                    {dropDistribution.total}
                                                </text>
                                            </svg>
                                        </div>
                                        <div className="space-y-1">
                                            {(dropDistribution.slices || []).map(sl => (
                                                <div key={sl.label} className="flex items-center gap-2 text-[9px]">
                                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sl.color }} />
                                                    <span className="font-bold text-slate-700">{sl.label}:</span>
                                                    <span className="font-black text-slate-900">{sl.count} ({sl.percent}%)</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Official Institutional Endorsements & Signatures Section */}
                            <div className="pt-6 space-y-6">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 border-b-2 border-slate-900 pb-1 flex justify-between">
                                    <span>OFFICIAL INSTITUTIONAL ENDORSEMENTS &amp; AUTHENTICATION</span>
                                    <span className="text-[9px] text-slate-500 font-bold">Academic Board Approval</span>
                                </h3>

                                <div className="grid grid-cols-3 gap-6 pt-4 text-[10px]">
                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-8 flex flex-col justify-between">
                                        <div>
                                            <p className="font-black text-slate-900 uppercase tracking-wider">Class Teacher</p>
                                            <p className="text-[9px] text-slate-500">Cohort Supervisor</p>
                                        </div>
                                        <div className="border-b border-dashed border-slate-400 pb-1"></div>
                                        <div className="text-[8.5px] text-slate-400 flex justify-between font-mono">
                                            <span>Signature: ___________</span>
                                            <span>Date: ___/___/2026</span>
                                        </div>
                                    </div>

                                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-8 flex flex-col justify-between">
                                        <div>
                                            <p className="font-black text-slate-900 uppercase tracking-wider">Dean of Studies / HoD</p>
                                            <p className="text-[9px] text-slate-500">Academic Operations</p>
                                        </div>
                                        <div className="border-b border-dashed border-slate-400 pb-1"></div>
                                        <div className="text-[8.5px] text-slate-400 flex justify-between font-mono">
                                            <span>Signature: ___________</span>
                                            <span>Date: ___/___/2026</span>
                                        </div>
                                    </div>

                                    <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-200 space-y-4 flex flex-col justify-between text-center">
                                        <div>
                                            <p className="font-black text-slate-900 uppercase tracking-wider">Principal / Headteacher</p>
                                            <p className="text-[9px] text-indigo-700 font-bold">Official Seal &amp; Approval</p>
                                        </div>
                                        <div className="flex justify-center py-1">
                                            <KenyanOfficialStamp
                                                institution={currentInstitution || undefined}
                                                departmentOverride="EXAMINATIONS & ACADEMICS"
                                                size={110}
                                                showDate={true}
                                            />
                                        </div>
                                        <div className="text-[8.5px] text-slate-500 flex justify-between font-mono">
                                            <span>Signature: ___________</span>
                                            <span>Date: ___/___/2026</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Running Footer */}
                        <div className="pt-4 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-semibold">
                            <span>EDUAI ACADEMIC MANAGEMENT SYSTEM &bull; CONFIDENTIAL</span>
                            <span>Generated: {new Date().toLocaleString('en-GB')}</span>
                            <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black rounded-md">Page 6 of 6</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
