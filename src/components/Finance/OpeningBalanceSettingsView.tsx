import React, { useState, useEffect } from 'react';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { CheckIcon } from '../icons/CheckIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { ShieldCheckIcon } from '../icons/ShieldCheckIcon';
import { SparklesIcon } from '../icons/SparklesIcon';
import { XIcon } from '../icons/XIcon';

interface OpeningBalanceRowProps {
    student: any;
    currentBalance: number;
    admNumber: string;
    studentClass: string;
    canEdit: boolean;
    onBalanceChange: (studentId: string, amount: number) => void;
}

const OpeningBalanceRow: React.FC<OpeningBalanceRowProps> = React.memo(({
    student,
    currentBalance,
    admNumber,
    studentClass,
    canEdit,
    onBalanceChange
}) => {
    const [localVal, setLocalVal] = useState<string>(
        currentBalance !== undefined && currentBalance !== 0 ? String(currentBalance) : ''
    );
    const debounceTimerRef = React.useRef<any>(null);

    useEffect(() => {
        setLocalVal(currentBalance !== undefined && currentBalance !== 0 ? String(currentBalance) : '');
    }, [currentBalance]);

    useEffect(() => {
        return () => {
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        };
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setLocalVal(val);
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => {
            const num = Number(val) || 0;
            if (num !== currentBalance) {
                onBalanceChange(student.id, num);
            }
        }, 350);
    };

    const handleBlur = () => {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        const parsed = Number(localVal) || 0;
        if (parsed !== currentBalance) {
            onBalanceChange(student.id, parsed);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
            const parsed = Number(localVal) || 0;
            onBalanceChange(student.id, parsed);
            (e.target as HTMLInputElement).blur();
        }
    };

    return (
        <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
            <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center text-xs font-black text-indigo-600 dark:text-indigo-400 shrink-0">
                        {(student.name || 'S').charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <div className="text-sm font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {student.name}
                        </div>
                    </div>
                </div>
            </td>
            <td className="px-6 py-4">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                    {admNumber}
                </span>
            </td>
            <td className="px-6 py-4">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {studentClass}
                </span>
            </td>
            <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-2">
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">KSh</span>
                    <input
                        type="number"
                        value={localVal}
                        disabled={!canEdit}
                        onChange={handleInputChange}
                        onBlur={handleBlur}
                        onKeyDown={handleKeyDown}
                        placeholder="0.00"
                        className={`w-44 text-right px-3.5 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 font-black text-slate-900 dark:text-white text-sm transition-all shadow-inner ${
                            !canEdit ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-900' : 'hover:border-indigo-300'
                        }`}
                    />
                </div>
            </td>
        </tr>
    );
});
OpeningBalanceRow.displayName = 'OpeningBalanceRow';

export interface OpeningBalanceSettingsViewProps {
    availableOpeningBalanceClasses: string[];
    availableOpeningBalanceYears: string[];
    canEditOpeningBalances: boolean;
    extractStudentOpeningBalance: (s: any, yearOverride?: string) => number;
    filteredOpeningBalanceStudents: any[];
    getStudentAdmNumber: (s: any) => string;
    handleAuditAndReallocateReceipts: () => Promise<void>;
    handleAutoReconcilePrepayments: () => void;
    handleOpeningBalanceChange: (studentId: string, amount: number) => void;
    handleSaveOpeningBalances: () => Promise<void>;
    isSavingBalances: boolean;
    openingBalanceClassFilter: string;
    setOpeningBalanceClassFilter: React.Dispatch<React.SetStateAction<string>>;
    openingBalancePage: number;
    setOpeningBalancePage: React.Dispatch<React.SetStateAction<number>>;
    openingBalancePerPage: number | 'All';
    setOpeningBalancePerPage: React.Dispatch<React.SetStateAction<number | 'All'>>;
    openingBalanceSearchInput: string;
    setOpeningBalanceSearchInput: React.Dispatch<React.SetStateAction<string>>;
    openingBalanceStats: any;
    openingBalanceStatusFilter: 'all' | 'has_balance' | 'zero_balance' | 'prepayment';
    setOpeningBalanceStatusFilter: React.Dispatch<React.SetStateAction<'all' | 'has_balance' | 'zero_balance' | 'prepayment'>>;
    openingBalanceYear: string;
    setOpeningBalanceYear: React.Dispatch<React.SetStateAction<string>>;
    openingBalancesMap: Record<string, number>;
    paginatedOpeningBalanceStudents: any[];
    setImporterYear: React.Dispatch<React.SetStateAction<string>>;
    setShowImporter: React.Dispatch<React.SetStateAction<boolean>>;
    studentClassGroup: (s: any) => string;
    studentListForOpeningBalances: any[];
    unsavedOpeningBalancesCount: number;
}

export const OpeningBalanceSettingsView: React.FC<OpeningBalanceSettingsViewProps> = ({
    availableOpeningBalanceClasses,
    availableOpeningBalanceYears,
    canEditOpeningBalances,
    extractStudentOpeningBalance,
    filteredOpeningBalanceStudents,
    getStudentAdmNumber,
    handleAuditAndReallocateReceipts,
    handleAutoReconcilePrepayments,
    handleOpeningBalanceChange,
    handleSaveOpeningBalances,
    isSavingBalances,
    openingBalanceClassFilter,
    setOpeningBalanceClassFilter,
    openingBalancePage,
    setOpeningBalancePage,
    openingBalancePerPage,
    setOpeningBalancePerPage,
    openingBalanceSearchInput,
    setOpeningBalanceSearchInput,
    openingBalanceStats,
    openingBalanceStatusFilter,
    setOpeningBalanceStatusFilter,
    openingBalanceYear,
    setOpeningBalanceYear,
    openingBalancesMap,
    paginatedOpeningBalanceStudents,
    setImporterYear,
    setShowImporter,
    studentClassGroup,
    studentListForOpeningBalances,
    unsavedOpeningBalancesCount,
}) => {
    return (
    <div className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6 text-left">
        {!canEditOpeningBalances && (
            <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
                <ShieldCheckIcon className="w-5 h-5 text-amber-600 shrink-0" />
                <span>Restricted Access: Opening balances are view-only. Editing or importing requires Reseller, Director, or Group Admin authorization.</span>
            </div>
        )}

        {/* Top Header & Statistics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-850/60 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Students</p>
                <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{studentListForOpeningBalances.length.toLocaleString()}</p>
                <p className="text-[10px] text-slate-500 font-semibold">{filteredOpeningBalanceStudents.length} matching filter</p>
            </div>
            <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30">
                <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Net Opening Total</p>
                <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">KSh {openingBalanceStats.totalSum.toLocaleString()}</p>
                <p className="text-[10px] text-indigo-500/80 font-semibold">Ledger Starting Sum</p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30">
                <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest">With Arrears (&gt;0)</p>
                <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1">{openingBalanceStats.withBal.toLocaleString()}</p>
                <p className="text-[10px] text-rose-500/80 font-semibold">Students owing fees</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30">
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Prepayments (&lt;0)</p>
                <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{openingBalanceStats.prepayment.toLocaleString()}</p>
                <p className="text-[10px] text-emerald-500/80 font-semibold">In Advance / Credit</p>
            </div>
        </div>

        {/* Action Buttons & Save Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/60">
            <div>
                <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">Student Opening Balances</h3>
                    {unsavedOpeningBalancesCount > 0 && (
                        <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700/50 rounded-lg text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            {unsavedOpeningBalancesCount} Unsaved
                        </span>
                    )}
                </div>
                <p className="text-xs text-slate-500 font-medium">Type values directly or upload an Excel sheet. Edits are buffered instantly without freezing the browser.</p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
                {canEditOpeningBalances && (
                    <>
                        <button 
                            type="button"
                            onClick={handleAutoReconcilePrepayments}
                            className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-amber-600 hover:text-white transition-all flex items-center gap-2 border border-amber-200 dark:border-amber-900/50 cursor-pointer shadow-xs active:scale-95"
                            title="Scan and auto-clear duplicate prepayment opening balances that match existing receipts"
                        >
                            <SparklesIcon className="w-4 h-4" />
                            Reconcile
                        </button>
                        <button 
                            type="button"
                            onClick={handleAuditAndReallocateReceipts}
                            className="px-4 py-2.5 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-2 border border-indigo-200 dark:border-indigo-900/50 cursor-pointer shadow-xs active:scale-95"
                            title="Audit and re-allocate misattributed receipts to their rightful student ledgers"
                        >
                            <ShieldCheckIcon className="w-4 h-4" />
                            Fix Misallocated
                        </button>
                        <button 
                            onClick={() => {
                                setImporterYear(openingBalanceYear);
                                setShowImporter(true);
                            }}
                            className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-450 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-emerald-650 hover:text-white transition-all flex items-center gap-2 border border-emerald-100 dark:border-emerald-900/50 cursor-pointer"
                        >
                            <ArrowUpTrayIcon className="w-4 h-4" />
                            Import Excel ({openingBalanceYear})
                        </button>
                    </>
                )}
                <button 
                    onClick={() => handleSaveOpeningBalances()}
                    disabled={isSavingBalances || !canEditOpeningBalances}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md hover:bg-indigo-700 transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                    <CheckIcon className="w-4 h-4" />
                    {isSavingBalances ? 'Saving...' : `Save ${openingBalanceYear}`}
                </button>
            </div>
        </div>

        {/* Spacious, Dedicated Search & Filter Area */}
        <div className="space-y-3 p-4 rounded-3xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800">
            <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <SearchIcon className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search student by name, admission number, or registration code..."
                        value={openingBalanceSearchInput}
                        onChange={(e) => setOpeningBalanceSearchInput(e.target.value)}
                        className="w-full pl-12 pr-10 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white shadow-xs placeholder:text-slate-400"
                    />
                    {openingBalanceSearchInput && (
                        <button
                            onClick={() => setOpeningBalanceSearchInput('')}
                            className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full"
                        >
                            <XIcon className="w-4 h-4" />
                        </button>
                    )}
                </div>
                <select
                    value={openingBalanceYear}
                    onChange={(e) => setOpeningBalanceYear(e.target.value)}
                    className="px-5 py-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl outline-none font-black text-indigo-700 dark:text-indigo-300 text-sm shadow-xs cursor-pointer"
                    title="Select the academic/financial year for these opening balances"
                >
                    {availableOpeningBalanceYears.map((yr) => (
                        <option key={yr} value={yr}>Year: {yr}</option>
                    ))}
                </select>
                <select
                    value={openingBalanceClassFilter}
                    onChange={(e) => setOpeningBalanceClassFilter(e.target.value)}
                    className="px-5 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none font-bold text-slate-700 dark:text-slate-200 text-sm shadow-xs cursor-pointer"
                >
                    <option value="All">All Classes &amp; Grades</option>
                    {availableOpeningBalanceClasses.map((cls: any) => (
                        <option key={cls} value={cls}>{cls}</option>
                    ))}
                </select>
            </div>

            {/* Quick Filter Status Badges */}
            <div className="flex gap-2 flex-wrap items-center pt-1">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider mr-1">Status Filter:</span>
                <button
                    type="button"
                    onClick={() => setOpeningBalanceStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        openingBalanceStatusFilter === 'all'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100'
                    }`}
                >
                    All ({studentListForOpeningBalances.length})
                </button>
                <button
                    type="button"
                    onClick={() => setOpeningBalanceStatusFilter('has_balance')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        openingBalanceStatusFilter === 'has_balance'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 hover:bg-rose-50'
                    }`}
                >
                    Has Balance &gt; 0 ({openingBalanceStats.withBal})
                </button>
                <button
                    type="button"
                    onClick={() => setOpeningBalanceStatusFilter('zero_balance')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        openingBalanceStatusFilter === 'zero_balance'
                            ? 'bg-slate-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100'
                    }`}
                >
                    Zero Balance ({openingBalanceStats.zeroBal})
                </button>
                <button
                    type="button"
                    onClick={() => setOpeningBalanceStatusFilter('prepayment')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        openingBalanceStatusFilter === 'prepayment'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 hover:bg-emerald-50'
                    }`}
                >
                    Prepayments &lt; 0 ({openingBalanceStats.prepayment})
                </button>
            </div>
        </div>

        {/* Table with Paginated & Lightweight Opening Balance Rows */}
        <div className="overflow-x-auto border border-slate-100 dark:border-slate-800/60 rounded-3xl">
            <table className="w-full border-collapse">
                <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-850">
                        <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Student</th>
                        <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Adm Number</th>
                        <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Class / Course</th>
                        <th className="px-6 py-4 text-right text-[9px] font-black text-slate-400 uppercase tracking-widest w-64">Opening Balance (KSh)</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-850">
                    {paginatedOpeningBalanceStudents.map(student => {
                        const currentBal = openingBalancesMap[student.id] !== undefined ? openingBalancesMap[student.id] : extractStudentOpeningBalance(student);
                        const adm = student.admissionNumber || student.admission_number || getStudentAdmNumber(student) || '—';
                        const cls = student.className || studentClassGroup(student) || '—';
                        return (
                            <OpeningBalanceRow
                                key={student.id}
                                student={student}
                                currentBalance={currentBal}
                                admNumber={adm}
                                studentClass={cls}
                                canEdit={canEditOpeningBalances}
                                onBalanceChange={handleOpeningBalanceChange}
                            />
                        );
                    })}
                    {filteredOpeningBalanceStudents.length === 0 && (
                        <tr>
                            <td colSpan={4} className="py-12 text-center text-xs text-slate-400">
                                <p className="font-bold text-slate-500">No students match your search filter.</p>
                                <p className="text-[11px] text-slate-400 mt-1">Try resetting the class filter or clearing the search box.</p>
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>

        {/* Pagination Controls */}
        {filteredOpeningBalanceStudents.length > 0 && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-2">
                <div className="flex items-center gap-3 text-xs text-slate-500 font-semibold">
                    <span>
                        Showing {openingBalancePerPage === 'All' ? 1 : Math.min((openingBalancePage - 1) * openingBalancePerPage + 1, filteredOpeningBalanceStudents.length)} to {openingBalancePerPage === 'All' ? filteredOpeningBalanceStudents.length : Math.min(openingBalancePage * openingBalancePerPage, filteredOpeningBalanceStudents.length)} of {filteredOpeningBalanceStudents.length} students
                    </span>
                    <div className="flex items-center gap-1.5 ml-2">
                        <span className="text-[11px] text-slate-400">Rows:</span>
                        <select
                            value={openingBalancePerPage}
                            onChange={(e) => {
                                const val = e.target.value === 'All' ? 'All' : Number(e.target.value);
                                setOpeningBalancePerPage(val);
                                setOpeningBalancePage(1);
                            }}
                            className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold outline-none cursor-pointer"
                        >
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value="All">All</option>
                        </select>
                    </div>
                </div>

                {openingBalancePerPage !== 'All' && (
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => setOpeningBalancePage(1)}
                            disabled={openingBalancePage === 1}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-200 transition-all"
                        >
                            First
                        </button>
                        <button
                            onClick={() => setOpeningBalancePage(p => Math.max(1, p - 1))}
                            disabled={openingBalancePage === 1}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-200 transition-all"
                        >
                            Prev
                        </button>
                        <span className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black">
                            Page {openingBalancePage} of {Math.max(1, Math.ceil(filteredOpeningBalanceStudents.length / openingBalancePerPage))}
                        </span>
                        <button
                            onClick={() => setOpeningBalancePage(p => Math.min(Math.ceil(filteredOpeningBalanceStudents.length / (openingBalancePerPage as number)), p + 1))}
                            disabled={openingBalancePage >= Math.ceil(filteredOpeningBalanceStudents.length / openingBalancePerPage)}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-200 transition-all"
                        >
                            Next
                        </button>
                        <button
                            onClick={() => setOpeningBalancePage(Math.max(1, Math.ceil(filteredOpeningBalanceStudents.length / (openingBalancePerPage as number))))}
                            disabled={openingBalancePage >= Math.ceil(filteredOpeningBalanceStudents.length / openingBalancePerPage)}
                            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-200 transition-all"
                        >
                            Last
                        </button>
                    </div>
                )}
            </div>
        )}
    </div>
    );
};
