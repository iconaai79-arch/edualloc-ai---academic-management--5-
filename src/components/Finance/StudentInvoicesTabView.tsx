import React, { useState } from 'react';
import { ArrowPathIcon } from '../icons/ArrowPathIcon';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { CheckBadgeIcon } from '../icons/CheckBadgeIcon';
import { ChevronRightIcon } from '../icons/ChevronRightIcon';
import { ClipboardListIcon } from '../icons/ClipboardListIcon';
import { ClockIcon } from '../icons/ClockIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { SparklesIcon } from '../icons/SparklesIcon';
import { Trash2Icon } from '../icons/Trash2Icon';
import { TrashIcon } from '../icons/TrashIcon';
import { UserGroupIcon } from '../icons/UserGroupIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { ZapIcon } from '../icons/ZapIcon';
import { AutomatedBilling } from './AutomatedBilling';
import { InvoiceHistoryManager } from './InvoiceHistoryManager';
import { apiService } from '../../services/apiService';
import * as pdfService from '../../services/pdfService';

export interface StudentInvoicesTabViewProps {
    academicYears: any[];
    companyDetails: any;
    courses: any[];
    currentUser: any;
    feeStructures: any[];
    institution: any;
    onGenerateInvoices?: any;
    onRefreshData?: () => Promise<void>;
    semesters: any[];
    students: any[];
    userName?: string;
    invoicesMainTab: 'ledger' | 'uninvoiced' | 'history' | 'wizard';
    setInvoicesMainTab: React.Dispatch<React.SetStateAction<'ledger' | 'uninvoiced' | 'history' | 'wizard'>>;
    invoiceClassFilter: string;
    setInvoiceClassFilter: React.Dispatch<React.SetStateAction<string>>;
    invoiceStatusFilter: string;
    setInvoiceStatusFilter: React.Dispatch<React.SetStateAction<string>>;
    invoiceYearFilter: string;
    setInvoiceYearFilter: React.Dispatch<React.SetStateAction<string>>;
    defaultCalendarYearFilter: string;
    availableBalanceYearOptions: {
        yearOptions: Array<{ openingYear: string; label: string; [key: string]: any }>;
        fyOptions: Array<{ value: string; label: string; [key: string]: any }>;
        [key: string]: any;
    };
    selectedInvoiceYearMeta: any;
    searchInvoiceQuery: string;
    setSearchInvoiceQuery: React.Dispatch<React.SetStateAction<string>>;
    invoiceCurrentPage: number;
    setInvoiceCurrentPage: React.Dispatch<React.SetStateAction<number>>;
    totalInvoicePages: number;
    filteredStudentInvoices: any[];
    paginatedStudentInvoices: any[];
    yearScopedInvoices: any[];
    invoicePaidAmountMap: Map<string, number>;
    mergedStudents: any[];
    mergedStudentsMap: Map<string, any>;
    studentFinanceData: any[];
    cleanId: (id?: string) => string;
    isNameUnknown: (name: any) => boolean;
    isSyntheticAdm: (val: any) => boolean;
    parseMoneyAmount: (amt: any) => number;
    getStudentAdmNumber: (s: any) => string;
    studentClassGroup: (s: any) => string;
    setEditingInvoice: React.Dispatch<React.SetStateAction<any>>;
    setSelectedInvoiceForDetails: React.Dispatch<React.SetStateAction<any>>;
    setShowExcelInvoiceModal: React.Dispatch<React.SetStateAction<boolean>>;
    rawUninvoicedStudents: any[];
    filteredUninvoicedStudents: any[];
    groupedUninvoicedByClass: Record<string, any[]>;
    availableUninvoicedStreams: string[];
    selectedUninvoicedIds: Set<string>;
    setSelectedUninvoicedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
    uninvoicedAcademicYearId: string;
    setUninvoicedAcademicYearId: React.Dispatch<React.SetStateAction<string>>;
    uninvoicedSemesterId: string;
    setUninvoicedSemesterId: React.Dispatch<React.SetStateAction<string>>;
    uninvoicedBillingScope: 'all_time' | 'term' | 'annual';
    setUninvoicedBillingScope: React.Dispatch<React.SetStateAction<'all_time' | 'term' | 'annual'>>;
    uninvoicedClassFilter: string;
    setUninvoicedClassFilter: React.Dispatch<React.SetStateAction<string>>;
    uninvoicedStreamFilter: string;
    setUninvoicedStreamFilter: React.Dispatch<React.SetStateAction<string>>;
    uninvoicedSearchQuery: string;
    setUninvoicedSearchQuery: React.Dispatch<React.SetStateAction<string>>;
    uninvoicedIncludeTransport: boolean;
    setUninvoicedIncludeTransport: React.Dispatch<React.SetStateAction<boolean>>;
    uninvoicedSelectedAYName: string;
    uninvoicedSelectedSemName: string;
    isAutoInvoicing: boolean;
    autoInvoiceProgressText: string;
    handleAutoInvoiceStudents: (targetStudentIds?: string[]) => Promise<void>;
}

export const StudentInvoicesTabView: React.FC<StudentInvoicesTabViewProps> = ({
    academicYears,
    companyDetails,
    courses,
    currentUser,
    feeStructures,
    institution,
    onGenerateInvoices,
    onRefreshData,
    semesters,
    students,
    userName,
    invoicesMainTab,
    setInvoicesMainTab,
    invoiceClassFilter,
    setInvoiceClassFilter,
    invoiceStatusFilter,
    setInvoiceStatusFilter,
    invoiceYearFilter,
    setInvoiceYearFilter,
    defaultCalendarYearFilter,
    availableBalanceYearOptions,
    selectedInvoiceYearMeta,
    searchInvoiceQuery,
    setSearchInvoiceQuery,
    invoiceCurrentPage,
    setInvoiceCurrentPage,
    totalInvoicePages,
    filteredStudentInvoices,
    paginatedStudentInvoices,
    yearScopedInvoices,
    invoicePaidAmountMap,
    mergedStudents,
    mergedStudentsMap,
    studentFinanceData,
    cleanId,
    isNameUnknown,
    isSyntheticAdm,
    parseMoneyAmount,
    getStudentAdmNumber,
    studentClassGroup,
    setEditingInvoice,
    setSelectedInvoiceForDetails,
    setShowExcelInvoiceModal,
    rawUninvoicedStudents,
    filteredUninvoicedStudents,
    groupedUninvoicedByClass,
    availableUninvoicedStreams,
    selectedUninvoicedIds,
    setSelectedUninvoicedIds,
    uninvoicedAcademicYearId,
    setUninvoicedAcademicYearId,
    uninvoicedSemesterId,
    setUninvoicedSemesterId,
    uninvoicedBillingScope,
    setUninvoicedBillingScope,
    uninvoicedClassFilter,
    setUninvoicedClassFilter,
    uninvoicedStreamFilter,
    setUninvoicedStreamFilter,
    uninvoicedSearchQuery,
    setUninvoicedSearchQuery,
    uninvoicedIncludeTransport,
    setUninvoicedIncludeTransport,
    uninvoicedSelectedAYName,
    uninvoicedSelectedSemName,
    isAutoInvoicing,
    autoInvoiceProgressText,
    handleAutoInvoiceStudents,
}) => {
    const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<Set<string>>(new Set());
    const [isPrintingInvoiceId, setIsPrintingInvoiceId] = useState<string | null>(null);
    const [collapsedUninvoicedClasses, setCollapsedUninvoicedClasses] = useState<Set<string>>(new Set());

    return (
    <div className="space-y-6">
        {/* Sub-tabs header for Student Invoices */}
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-2 flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar-horizontal">
            <div className="flex items-center gap-1.5">
                {[
                    { id: 'ledger', label: 'Invoices Ledger', icon: ClipboardListIcon, count: filteredStudentInvoices.length },
                    { id: 'uninvoiced', label: 'Un-invoiced Students', icon: UserGroupIcon, count: rawUninvoicedStudents.length, isWarning: rawUninvoicedStudents.length > 0 },
                    { id: 'history', label: 'Batch History & Undo', icon: ClockIcon },
                    { id: 'wizard', label: 'Billing Wizard', icon: SparklesIcon },
                ].map(tab => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setInvoicesMainTab(tab.id as any)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all duration-200 cursor-pointer ${
                            invoicesMainTab === tab.id
                                ? (tab.id === 'uninvoiced' ? 'bg-amber-600 text-white shadow-md' : 'bg-indigo-600 text-white shadow-md')
                                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <tab.icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                        {(tab as any).count !== undefined && (tab as any).count > 0 && (
                            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none ${
                                invoicesMainTab === tab.id 
                                    ? 'bg-white/25 text-white' 
                                    : (tab.id === 'uninvoiced' ? 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-300 border border-amber-300 dark:border-amber-800' : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300')
                            }`}>
                                {(tab as any).count}
                            </span>
                        )}
                    </button>
                ))}
            </div>
            <div className="flex items-center gap-2">
                {invoicesMainTab === 'uninvoiced' && rawUninvoicedStudents.length > 0 && (
                    <button
                        onClick={() => handleAutoInvoiceStudents()}
                        disabled={isAutoInvoicing}
                        className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                        <ZapIcon className="w-3.5 h-3.5" />
                        <span>{selectedUninvoicedIds.size > 0 ? `⚡ Invoice Selected (${selectedUninvoicedIds.size})` : `⚡ Invoice All Unbilled (${rawUninvoicedStudents.length})`}</span>
                    </button>
                )}
                <button
                    onClick={() => setShowExcelInvoiceModal(true)}
                    className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap"
                >
                    <ArrowUpTrayIcon className="w-3.5 h-3.5" />
                    <span>Import Excel</span>
                </button>
            </div>
        </div>

        {invoicesMainTab === 'wizard' ? (
            <AutomatedBilling 
                feeStructures={feeStructures}
                students={students}
                academicYears={academicYears}
                semesters={semesters}
                institution={institution}
                onGenerateInvoices={onGenerateInvoices}
                companyDetails={companyDetails}
                courses={courses || []}
                onOpenHistory={() => setInvoicesMainTab('history')}
                onBackToLedger={() => setInvoicesMainTab('ledger')}
            />
        ) : invoicesMainTab === 'history' ? (
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 px-6 py-4 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <span>📅 Period Scope:</span>
                        {selectedInvoiceYearMeta ? (
                            <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase">
                                {selectedInvoiceYearMeta.label}
                            </span>
                        ) : (
                            <span className="text-slate-500">All Years (Cumulative)</span>
                        )}
                    </div>
                    <select
                        value={invoiceYearFilter}
                        onChange={(e) => setInvoiceYearFilter(e.target.value)}
                        className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-700 dark:text-slate-300 text-xs cursor-pointer"
                    >
                        <optgroup label="Calendar Years">
                            {availableBalanceYearOptions.yearOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </optgroup>
                        {availableBalanceYearOptions.fyOptions.length > 0 && (
                            <optgroup label="Financial Years (Audit Period)">
                                {availableBalanceYearOptions.fyOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </optgroup>
                        )}
                        <option value="all">📅 All Years (Cumulative)</option>
                    </select>
                </div>
                <InvoiceHistoryManager
                    invoices={yearScopedInvoices}
                    students={mergedStudents || (students || [])}
                    institution={institution}
                    currentUserName={userName || currentUser?.name || 'Finance Officer'}
                    onRefreshData={onRefreshData}
                    onOpenWizard={() => setInvoicesMainTab('wizard')}
                    onOpenExcelImporter={() => setShowExcelInvoiceModal(true)}
                />
            </div>
        ) : invoicesMainTab === 'uninvoiced' ? (
        <div className="space-y-6 text-left animate-in fade-in duration-300">
            {/* Header stats block for Un-invoiced students */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-amber-200 dark:border-amber-900/50 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl -mr-6 -mt-6"></div>
                    <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider">Un-invoiced Students</span>
                    <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">{rawUninvoicedStudents.length}</h3>
                    <p className="text-[10px] text-slate-500 font-semibold mt-1">Students missing billing invoices</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                    <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">Estimated Unbilled Fees</span>
                    <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        KES {rawUninvoicedStudents.reduce((sum, s) => sum + s.estimatedAmount, 0).toLocaleString()}
                    </h3>
                    <p className="text-[10px] text-slate-500 font-semibold mt-1">Based on applicable fee structures</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                    <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Affected Classes</span>
                    <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">{Object.keys(groupedUninvoicedByClass).length}</h3>
                    <p className="text-[10px] text-slate-500 font-semibold mt-1">Classes containing unbilled students</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                    <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Selected For Invoicing</span>
                    <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                        {selectedUninvoicedIds.size > 0 ? selectedUninvoicedIds.size : 'All'}
                    </h3>
                    <p className="text-[10px] text-slate-500 font-semibold mt-1">
                        KES {(selectedUninvoicedIds.size > 0 
                            ? rawUninvoicedStudents.filter(s => selectedUninvoicedIds.has(s.id)).reduce((sum, s) => sum + s.estimatedAmount, 0)
                            : rawUninvoicedStudents.reduce((sum, s) => sum + s.estimatedAmount, 0)
                        ).toLocaleString()} total value
                    </p>
                </div>
            </div>

            {/* Billing Scope & Period Selection Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-[2.5rem] p-6 lg:p-7 text-white shadow-xl border border-indigo-900/40 relative overflow-hidden">
                <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-60 h-60 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/20 border border-amber-400/30 rounded-full text-[10px] font-black uppercase tracking-widest text-amber-300">
                            <span>⚡</span> Invoicing Target & Audit Scope
                        </div>
                        <h3 className="text-xl font-black uppercase tracking-tight">Select Audit Scope & Billing Period</h3>
                        <p className="text-xs text-indigo-200 max-w-xl font-medium leading-relaxed">
                            {uninvoicedBillingScope === 'all_time' && 'Showing students who have NO invoices at all in the system. Use this to catch any unbilled student.'}
                            {uninvoicedBillingScope === 'term' && `Showing students missing invoices specifically for ${uninvoicedSelectedSemName} (${uninvoicedSelectedAYName}).`}
                            {uninvoicedBillingScope === 'annual' && `Showing students missing annual full-year billing for ${uninvoicedSelectedAYName}.`}
                        </p>
                    </div>

                    <div className="bg-white/10 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/15 flex flex-col gap-3 min-w-[320px]">
                        {/* Scope Toggle: All-Time vs Term vs Annual */}
                        <div className="flex items-center gap-1.5 bg-black/30 p-1.5 rounded-xl border border-white/10 overflow-x-auto">
                            <button
                                type="button"
                                onClick={() => setUninvoicedBillingScope('all_time')}
                                className={`flex-1 py-2 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                                    uninvoicedBillingScope === 'all_time'
                                        ? 'bg-amber-600 text-white shadow-md'
                                        : 'text-indigo-200 hover:text-white'
                                }`}
                            >
                                🌐 All-Time Unbilled
                            </button>
                            <button
                                type="button"
                                onClick={() => setUninvoicedBillingScope('term')}
                                className={`flex-1 py-2 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                                    uninvoicedBillingScope === 'term'
                                        ? 'bg-indigo-600 text-white shadow-md'
                                        : 'text-indigo-200 hover:text-white'
                                }`}
                            >
                                📅 Term Invoicing
                            </button>
                            <button
                                type="button"
                                onClick={() => setUninvoicedBillingScope('annual')}
                                className={`flex-1 py-2 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                                    uninvoicedBillingScope === 'annual'
                                        ? 'bg-purple-600 text-white shadow-md'
                                        : 'text-indigo-200 hover:text-white'
                                }`}
                            >
                                📆 Annual Billing
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Academic Year Dropdown */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-black uppercase tracking-widest text-indigo-200">Academic Year</label>
                                <select
                                    value={uninvoicedAcademicYearId}
                                    onChange={(e) => setUninvoicedAcademicYearId(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-900/90 text-white rounded-xl border border-white/20 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
                                >
                                    {(academicYears && academicYears.length > 0 ? academicYears : [{ id: 'ay_2026', name: '2026' }]).map((ay: any) => (
                                        <option key={ay.id} value={ay.id}>
                                            {ay.name || ay.id} {ay.status === 'Active' || ay.isCurrent ? '• Active' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Term Dropdown (Active when in Term mode) */}
                            <div className="flex flex-col gap-1">
                                <label className="text-[9px] font-black uppercase tracking-widest text-indigo-200">
                                    {uninvoicedBillingScope === 'annual' ? 'Billing Mode' : 'Select Term'}
                                </label>
                                {uninvoicedBillingScope === 'annual' ? (
                                    <div className="px-3 py-2 bg-amber-500/20 text-amber-200 border border-amber-400/30 rounded-xl text-xs font-bold flex items-center justify-between">
                                        <span>All Terms Combined</span>
                                        <span className="text-[10px]">✨ Full Year</span>
                                    </div>
                                ) : (
                                    <select
                                        value={uninvoicedSemesterId}
                                        onChange={(e) => setUninvoicedSemesterId(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-900/90 text-white rounded-xl border border-white/20 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
                                    >
                                        {(semesters && semesters.length > 0 ? semesters : [{ id: 'sem_1', name: 'Term 1' }, { id: 'sem_2', name: 'Term 2' }, { id: 'sem_3', name: 'Term 3' }]).map((sem: any) => (
                                            <option key={sem.id} value={sem.id}>
                                                {sem.name || sem.id} {sem.status === 'Active' || sem.isCurrent ? '• Current' : ''}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        </div>

                        {/* Transport fee toggle */}
                        <div className="flex items-center justify-between pt-2 border-t border-white/10">
                            <label className="flex items-center gap-2 text-xs font-bold text-indigo-100 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={uninvoicedIncludeTransport}
                                    onChange={(e) => setUninvoicedIncludeTransport(e.target.checked)}
                                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                />
                                <span>Include Transport Fee</span>
                            </label>
                            <span className="text-[10px] font-black text-amber-300 uppercase tracking-wider">
                                {uninvoicedBillingScope === 'annual' ? 'Annual Aggregate' : 'Term Tariff'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Un-invoiced Filter & Controls */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Un-invoiced Students Audit & Auto-Invoicing</h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                {filteredUninvoicedStudents.length} Students
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 font-semibold mt-0.5">
                            Grouped by Class & Stream. Select any group of students or click Auto-Invoice to bill all missing students instantly.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        {filteredUninvoicedStudents.length > 0 && (
                            <>
                                <button
                                    onClick={() => {
                                        if (selectedUninvoicedIds.size === filteredUninvoicedStudents.length) {
                                            setSelectedUninvoicedIds(new Set());
                                        } else {
                                            setSelectedUninvoicedIds(new Set(filteredUninvoicedStudents.map(s => s.id)));
                                        }
                                    }}
                                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-white rounded-2xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    {selectedUninvoicedIds.size === filteredUninvoicedStudents.length ? 'Deselect All' : `Select All (${filteredUninvoicedStudents.length})`}
                                </button>
                                <button
                                    onClick={() => handleAutoInvoiceStudents()}
                                    disabled={isAutoInvoicing}
                                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-amber-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
                                >
                                    {isAutoInvoicing ? (
                                        <>
                                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                                            <span>{autoInvoiceProgressText || 'Processing Batch Invoices...'}</span>
                                        </>
                                    ) : (
                                        <>
                                            <ZapIcon className="w-4 h-4" />
                                            <span>{selectedUninvoicedIds.size > 0 ? `⚡ Auto-Invoice Selected (${selectedUninvoicedIds.size})` : `⚡ Auto-Invoice All Filtered (${filteredUninvoicedStudents.length})`}</span>
                                        </>
                                    )}
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Filter Controls Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="relative">
                        <SearchIcon className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={uninvoicedSearchQuery}
                            onChange={(e) => setUninvoicedSearchQuery(e.target.value)}
                            placeholder="Search by student name or admission number..."
                            className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-amber-500"
                        />
                    </div>
                    <div>
                        <select
                            value={uninvoicedClassFilter}
                            onChange={(e) => {
                                setUninvoicedClassFilter(e.target.value);
                                setUninvoicedStreamFilter('All');
                            }}
                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-amber-500 cursor-pointer"
                        >
                            <option value="All">All Classes / Grades ({rawUninvoicedStudents.length})</option>
                            {Array.from(new Set(rawUninvoicedStudents.map(s => s.className))).sort().map(cls => (
                                <option key={cls} value={cls}>
                                    {cls} ({rawUninvoicedStudents.filter(s => s.className === cls).length})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <select
                            value={uninvoicedStreamFilter}
                            onChange={(e) => setUninvoicedStreamFilter(e.target.value)}
                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:border-amber-500 cursor-pointer"
                        >
                            <option value="All">All Streams ({availableUninvoicedStreams.length} available)</option>
                            {availableUninvoicedStreams.map(st => (
                                <option key={st} value={st}>{st}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Class-Grouped Tables List */}
                {Object.keys(groupedUninvoicedByClass).length === 0 ? (
                    <div className="py-16 text-center bg-slate-50 dark:bg-slate-950/40 rounded-3xl border border-slate-100 dark:border-slate-800/80">
                        <CheckBadgeIcon className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                        <h4 className="text-base font-black text-slate-800 dark:text-white">All Students Invoiced!</h4>
                        <p className="text-xs text-slate-500 font-semibold max-w-md mx-auto mt-1">
                            No un-invoiced student records found matching the active filters. All students have invoices issued in the ledger.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {Object.entries(groupedUninvoicedByClass).map(([className, classStudents]) => {
                            const classTotalEst = classStudents.reduce((sum, s) => sum + s.estimatedAmount, 0);
                            const classStudentIds = classStudents.map(s => s.id);
                            const isAllClassSelected = classStudentIds.every(id => selectedUninvoicedIds.has(id));
                            const isCollapsed = collapsedUninvoicedClasses.has(className);

                            return (
                                <div key={className} className="bg-slate-50/50 dark:bg-slate-950/40 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
                                    {/* Class Banner Header */}
                                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCollapsedUninvoicedClasses(prev => {
                                                        const next = new Set(prev);
                                                        if (next.has(className)) next.delete(className);
                                                        else next.add(className);
                                                        return next;
                                                    });
                                                }}
                                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer text-slate-500"
                                            >
                                                <ChevronRightIcon className={`w-4 h-4 transition-transform duration-200 ${!isCollapsed ? 'rotate-90' : ''}`} />
                                            </button>
                                            <input
                                                type="checkbox"
                                                checked={isAllClassSelected}
                                                onChange={() => {
                                                    setSelectedUninvoicedIds(prev => {
                                                        const next = new Set(prev);
                                                        if (isAllClassSelected) {
                                                            classStudentIds.forEach(id => next.delete(id));
                                                        } else {
                                                            classStudentIds.forEach(id => next.add(id));
                                                        }
                                                        return next;
                                                    });
                                                }}
                                                className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                                            />
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                                        {className}
                                                    </h4>
                                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                        {classStudents.length} Unbilled
                                                    </span>
                                                </div>
                                                <p className="text-[10px] text-slate-500 font-semibold">
                                                    Class estimated billing: <span className="font-bold text-slate-700 dark:text-slate-300">KES {classTotalEst.toLocaleString()}</span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleAutoInvoiceStudents(classStudentIds)}
                                                disabled={isAutoInvoicing}
                                                className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                                            >
                                                ⚡ Invoice {className} ({classStudents.length})
                                            </button>
                                        </div>
                                    </div>

                                    {/* Students Table */}
                                    {!isCollapsed && (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-100/50 dark:bg-slate-900/50 text-[10px] font-black uppercase text-slate-400 tracking-wider border-b border-slate-200/60 dark:border-slate-800/60">
                                                        <th className="p-3.5 pl-6 w-10"></th>
                                                        <th className="p-3.5">Adm No</th>
                                                        <th className="p-3.5">Student Name</th>
                                                        <th className="p-3.5">Stream</th>
                                                        <th className="p-3.5">Residence</th>
                                                        <th className="p-3.5">Applicable Fees Breakdown</th>
                                                        <th className="p-3.5 text-right">Est. Total</th>
                                                        <th className="p-3.5 pr-6 text-right">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/50">
                                                    {classStudents.map(studentItem => {
                                                        const isSelected = selectedUninvoicedIds.has(studentItem.id);
                                                        return (
                                                            <tr
                                                                key={studentItem.id}
                                                                className={`hover:bg-white/80 dark:hover:bg-slate-900/80 transition-colors ${
                                                                    isSelected ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                                                                }`}
                                                            >
                                                                <td className="p-3.5 pl-6">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isSelected}
                                                                        onChange={() => {
                                                                            setSelectedUninvoicedIds(prev => {
                                                                                const next = new Set(prev);
                                                                                if (next.has(studentItem.id)) next.delete(studentItem.id);
                                                                                else next.add(studentItem.id);
                                                                                return next;
                                                                            });
                                                                        }}
                                                                        className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                                                                    />
                                                                </td>
                                                                <td className="p-3.5 font-bold font-mono text-slate-600 dark:text-slate-400">
                                                                    {studentItem.admNo}
                                                                </td>
                                                                <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                                                                    {studentItem.name}
                                                                </td>
                                                                <td className="p-3.5 font-semibold text-slate-600 dark:text-slate-400">
                                                                    {studentItem.stream !== '—' ? (
                                                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                                                            {studentItem.stream}
                                                                        </span>
                                                                    ) : '—'}
                                                                </td>
                                                                <td className="p-3.5">
                                                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase ${
                                                                        studentItem.isBoarder 
                                                                            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300' 
                                                                            : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                                                    }`}>
                                                                        {studentItem.isBoarder ? 'Boarder' : 'Day Scholar'}
                                                                    </span>
                                                                </td>
                                                                <td className="p-3.5 max-w-xs">
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {studentItem.applicableFeeStructures.length > 0 ? (
                                                                            studentItem.applicableFeeStructures.slice(0, 3).map((fs: any, idx: number) => (
                                                                                <span key={idx} className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[9px] font-medium text-slate-600 dark:text-slate-400">
                                                                                    {fs.name || fs.voteHeadName || 'Fee'}: KES {parseMoneyAmount(fs.amount || (fs as any).allocatedAmount || 0).toLocaleString()}
                                                                                </span>
                                                                            ))
                                                                        ) : (
                                                                            <span className="text-[10px] text-amber-500 font-medium italic">Standard fee structure</span>
                                                                        )}
                                                                        {studentItem.applicableFeeStructures.length > 3 && (
                                                                            <span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[9px] font-medium text-slate-500">
                                                                                +{studentItem.applicableFeeStructures.length - 3} more
                                                                            </span>
                                                                        )}
                                                                        {studentItem.transportAmount > 0 && (
                                                                            <span className="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded text-[9px] font-bold">
                                                                                🚌 Transport: KES {studentItem.transportAmount.toLocaleString()}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="p-3.5 text-right font-black text-slate-900 dark:text-white">
                                                                    KES {studentItem.estimatedAmount.toLocaleString()}
                                                                </td>
                                                                <td className="p-3.5 pr-6 text-right">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleAutoInvoiceStudents([studentItem.id])}
                                                                        disabled={isAutoInvoicing}
                                                                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold uppercase transition-all shadow-xs active:scale-95 cursor-pointer disabled:opacity-50"
                                                                    >
                                                                        ⚡ Invoice
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
        ) : (
        <div className="space-y-6 text-left animate-in fade-in duration-300">
        {/* Header stats block */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Total Invoices</span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">{filteredStudentInvoices.length}</h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Generated and loaded records</p>
            </div>
             <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">Total Invoiced</span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    KES {filteredStudentInvoices.reduce((sum, inv) => {
                        const amt = inv.totalAmount || (inv as any).total_amount || 0;
                        return sum + parseMoneyAmount(amt);
                    }, 0).toLocaleString()}
                </h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Cumulative student billings</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-450 tracking-wider">Collected / Paid</span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    KES {filteredStudentInvoices.reduce((sum, inv) => {
                        const paid = invoicePaidAmountMap.get(inv.id) || 0;
                        return sum + paid;
                    }, 0).toLocaleString()}
                </h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Amount cleared from receipts</p>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800/60 shadow-sm">
                <span className="text-[10px] font-black uppercase text-rose-650 tracking-wider">Outstanding Balance</span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    KES {Math.max(0, filteredStudentInvoices.reduce((sum, inv) => {
                        const paid = invoicePaidAmountMap.get(inv.id) || 0;
                        const totalAmt = parseMoneyAmount(inv.totalAmount || (inv as any).total_amount || 0);
                        return sum + Math.max(0, totalAmt - paid);
                    }, 0)).toLocaleString()}
                </h3>
                <p className="text-[10px] text-slate-500 font-semibold mt-1">Unpaid billing totals</p>
            </div>
        </div>

        {/* Invoice List & Filters */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
                <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Student Invoices Ledger</h3>
                    <p className="text-xs text-slate-500 font-semibold mt-0.5">Track, audit, print and manage all academic billing invoices issued to students.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <button
                        onClick={() => setShowExcelInvoiceModal(true)}
                        className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-emerald-500/20 active:scale-95 cursor-pointer"
                        title="Import and bill students directly from Excel / CSV spreadsheet"
                    >
                        <ArrowUpTrayIcon className="w-4 h-4" />
                        <span>📥 Import Excel Invoices</span>
                    </button>
                    <button
                        onClick={() => setInvoicesMainTab('history')}
                        className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                        title="View batch billing history and undo invoices"
                    >
                        <ClockIcon className="w-4 h-4" />
                        <span>📜 Batch History & Undo</span>
                    </button>
                    <button
                        onClick={() => setInvoicesMainTab('wizard')}
                        className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-indigo-500/20 active:scale-95 cursor-pointer"
                    >
                        <SparklesIcon className="w-4 h-4" />
                        <span>⚡ Open Billing Wizard</span>
                    </button>
                </div>
                {selectedInvoiceIds.size > 0 && (
                    <button
                        onClick={async () => {
                            if (!window.confirm(`Are you sure you want to permanently delete the ${selectedInvoiceIds.size} selected invoice(s)? This will remove them completely and cannot be undone.`)) return;
                            try {
                                const idsArray = Array.from(selectedInvoiceIds);
                                await apiService.deleteModuleRecord('invoices', idsArray.join(','));
                                setSelectedInvoiceIds(new Set());
                                if (onRefreshData) {
                                    await onRefreshData();
                                }
                                alert("Selected invoice(s) deleted successfully.");
                            } catch (err) {
                                console.error("Failed to delete invoices:", err);
                                alert("Failed to delete selected invoices.");
                            }
                        }}
                        className="flex items-center gap-2 px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-rose-500/20 active:scale-95 animate-in slide-in-from-right duration-300"
                    >
                        <Trash2Icon className="w-4 h-4" />
                        Delete Selected ({selectedInvoiceIds.size})
                    </button>
                )}
            </div>

            {/* Filters Bar */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <SearchIcon className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by student name, admission number, or invoice reference..."
                        value={searchInvoiceQuery}
                        onChange={(e) => setSearchInvoiceQuery(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-bold text-slate-900 dark:text-white"
                    />
                </div>
                <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                    className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none font-bold text-slate-700 dark:text-slate-300 text-xs cursor-pointer focus:ring-2 focus:ring-indigo-500"
                >
                    <option value="All">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="partial">Partial</option>
                    <option value="cancelled">Cancelled</option>
                </select>
                <select
                    value={invoiceClassFilter}
                    onChange={(e) => setInvoiceClassFilter(e.target.value)}
                    className="px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none font-bold text-slate-700 dark:text-slate-300 text-xs cursor-pointer focus:ring-2 focus:ring-indigo-500"
                >
                    <option value="All">All Classes</option>
                    {Array.from(new Set(students.map(s => studentClassGroup(s)))).map(cls => (
                        <option key={cls} value={cls}>{cls}</option>
                    ))}
                </select>
                <select
                    value={invoiceYearFilter}
                    onChange={(e) => setInvoiceYearFilter(e.target.value)}
                    className={`px-4 py-3 border rounded-2xl outline-none font-bold text-xs cursor-pointer focus:ring-2 focus:ring-indigo-500 ${
                        invoiceYearFilter !== 'all'
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                    title="Filter student invoices by Calendar Year or Financial Year"
                >
                    <optgroup label="Calendar Years">
                        {availableBalanceYearOptions.yearOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                    </optgroup>
                    {availableBalanceYearOptions.fyOptions.length > 0 && (
                        <optgroup label="Financial Years (Audit Period)">
                            {availableBalanceYearOptions.fyOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </optgroup>
                    )}
                    <option value="all">📅 All Years (Cumulative)</option>
                </select>
            </div>

            {/* Active Period Scope & Reset Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 dark:bg-slate-950/80 border border-slate-100 dark:border-slate-800 rounded-2xl text-xs font-bold">
                <div className="flex flex-wrap items-center gap-3">
                    <span className="text-slate-600 dark:text-slate-300">
                        {filteredStudentInvoices.length.toLocaleString()} Invoice(s)
                    </span>
                    {selectedInvoiceYearMeta ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider">
                            📅 {selectedInvoiceYearMeta.shortLabel}
                        </span>
                    ) : (
                        <span className="px-2.5 py-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider">
                            📅 All Years (Cumulative)
                        </span>
                    )}
                </div>
                {(searchInvoiceQuery.trim() || invoiceStatusFilter !== 'All' || invoiceClassFilter !== 'All' || invoiceYearFilter !== defaultCalendarYearFilter) && (
                    <button
                        type="button"
                        onClick={() => {
                            setSearchInvoiceQuery('');
                            setInvoiceStatusFilter('All');
                            setInvoiceClassFilter('All');
                            setInvoiceYearFilter(defaultCalendarYearFilter);
                        }}
                        className="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                    >
                        ✕ Reset Filters
                    </button>
                )}
            </div>

            {/* Invoices Table */}
            <div className="overflow-x-auto border border-slate-100 dark:border-slate-800/60 rounded-3xl">
                <table className="w-full border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800/60">
                            <th className="px-6 py-4 text-left w-10">
                                <input
                                    type="checkbox"
                                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                                    checked={paginatedStudentInvoices.length > 0 && paginatedStudentInvoices.every(inv => selectedInvoiceIds.has(inv.id))}
                                    onChange={(e) => {
                                        const newSelected = new Set(selectedInvoiceIds);
                                        if (e.target.checked) {
                                            paginatedStudentInvoices.forEach(inv => newSelected.add(inv.id));
                                        } else {
                                            paginatedStudentInvoices.forEach(inv => newSelected.delete(inv.id));
                                        }
                                        setSelectedInvoiceIds(newSelected);
                                    }}
                                />
                            </th>
                            <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Invoice Number</th>
                            <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Student</th>
                            <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Class / Grade</th>
                            <th className="px-6 py-4 text-right text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Amount</th>
                            <th className="px-6 py-4 text-right text-[9px] font-black text-slate-400 uppercase tracking-widest">Paid Amount</th>
                            <th className="px-6 py-4 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                            <th className="px-6 py-4 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Date Issued</th>
                            <th className="px-6 py-4 text-center text-[9px] font-black text-slate-400 uppercase tracking-widest">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-850">
                        {paginatedStudentInvoices.map(inv => {
                            const rawStudentId = String(inv.studentId || (inv as any).student_id || (inv as any).userId || (inv as any).user_id || '').trim();
                            const invAdm = String(inv.admissionNumber || (inv as any).admission_number || (inv as any).studentAdmissionNumber || (inv as any).admNo || (inv as any).adm_no || (inv as any).metadata?.admissionNumber || (inv as any).metadata?.admNo || '').trim();
                            const invName = String((inv as any).studentName || (inv as any).student_name || '').trim();

                            let student = rawStudentId ? (mergedStudentsMap.get(rawStudentId) || mergedStudentsMap.get(rawStudentId.toLowerCase()) || mergedStudentsMap.get(cleanId(rawStudentId)) || mergedStudentsMap.get(rawStudentId.replace(/^(u_|enr_|usr_|stu_|student_)/i, ''))) : null;
                            if (!student && invAdm) {
                                student = mergedStudentsMap.get(invAdm) || mergedStudentsMap.get(invAdm.toLowerCase()) || mergedStudentsMap.get(invAdm.replace(/^(adm-|adm)/i, ''));
                            }
                            if (!student && invName && !isNameUnknown(invName)) {
                                student = mergedStudentsMap.get(invName.toLowerCase());
                            }
                            if (!student) {
                                student = (mergedStudents.length > 0 ? mergedStudents : (students || [])).find((s: any) => {
                                    if (!s) return false;
                                    const sId = String(s.id || s.userId || s.user_id || '').trim().toLowerCase();
                                    const rawSId = sId.replace(/^(u_|enr_|usr_|stu_|student_)/i, '');
                                    const cleanStId = rawStudentId.toLowerCase().replace(/^(u_|enr_|usr_|stu_|student_)/i, '');
                                    if (rawStudentId && (sId === rawStudentId.toLowerCase() || rawSId === cleanStId || sId === cleanStId)) return true;
                                    const sAdm = String(getStudentAdmNumber(s) || '').trim().toLowerCase();
                                    if (rawStudentId && sAdm && (sAdm === rawStudentId.toLowerCase() || sAdm === cleanStId)) return true;
                                    if (invAdm && sAdm && (sAdm === invAdm.toLowerCase() || sAdm === invAdm.toLowerCase().replace(/^(adm-|adm)/i, ''))) return true;
                                    if (invName && s.name && String(s.name).trim().toLowerCase() === invName.toLowerCase()) return true;
                                    return false;
                                }) || (rawStudentId ? studentFinanceData.find(s => s.id === rawStudentId) : null);
                            }

                            const admNum = (student ? getStudentAdmNumber(student) : '') || (invAdm && !isSyntheticAdm(invAdm) ? invAdm : '') || (student && student.admissionNumber) || '—';
                            const studentName = (student && student.name && !isNameUnknown(student.name)) ? student.name :
                                                (student && (student as any).studentName && !isNameUnknown((student as any).studentName)) ? (student as any).studentName :
                                                (invName && !isNameUnknown(invName)) ? invName :
                                                (admNum && admNum !== '—' ? `Student ${admNum}` : 'Unknown Student');
                            const gradeName = (student ? studentClassGroup(student) : null) || (inv as any).studentClass || (inv as any).className || (inv as any).gradeLevel || '—';
                            const paidAmount = invoicePaidAmountMap.get(inv.id) || 0;
                            const totalAmount = Number(inv.totalAmount || (inv as any).total_amount || 0);
                            const effectiveStatus = (paidAmount >= totalAmount && totalAmount > 0)
                                ? 'paid'
                                : (paidAmount > 0 ? 'partial' : (inv.status || 'pending'));

                            return (
                                <tr key={inv.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors">
                                    <td className="px-6 py-4 w-10">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                                            checked={selectedInvoiceIds.has(inv.id)}
                                            onChange={(e) => {
                                                const newSelected = new Set(selectedInvoiceIds);
                                                if (e.target.checked) {
                                                    newSelected.add(inv.id);
                                                } else {
                                                    newSelected.delete(inv.id);
                                                }
                                                setSelectedInvoiceIds(newSelected);
                                            }}
                                        />
                                    </td>
                                    <td className="px-6 py-4 text-xs font-black text-slate-800 dark:text-slate-100">{inv.invoiceNumber || (inv as any).invoice_number || '—'}</td>
                                    <td className="px-6 py-4">
                                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{studentName}</div>
                                        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">ADM: {admNum}</div>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-bold text-slate-600 dark:text-slate-400">{gradeName}</td>
                                    <td className="px-6 py-4 text-right text-xs font-black text-slate-900 dark:text-white">KES {totalAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-right text-xs font-bold text-emerald-600">KES {paidAmount.toLocaleString()}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                            effectiveStatus === 'paid'
                                                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-455 border-emerald-200 dark:border-emerald-500/20'
                                                : effectiveStatus === 'partial'
                                                ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-455 border-blue-200 dark:border-blue-500/20'
                                                : effectiveStatus === 'cancelled'
                                                ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-450 border-rose-200 dark:border-rose-500/20'
                                                : 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-450 border-amber-200 dark:border-amber-500/20'
                                        }`}>
                                            {effectiveStatus}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap">
                                        <div className="flex items-center gap-1.5">
                                            <span>{inv.issueDate || ((inv as any).createdAt ? new Date((inv as any).createdAt).toISOString().split('T')[0] : '—')}</span>
                                            <button
                                                type="button"
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    const cur = inv.issueDate || ((inv as any).createdAt ? new Date((inv as any).createdAt).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
                                                    const newDate = prompt("Enter new Date Added / Issue Date (YYYY-MM-DD):", cur);
                                                    if (newDate && newDate.trim() !== '' && newDate.trim() !== cur) {
                                                        try {
                                                            const isoDate = new Date(newDate.trim()).toISOString();
                                                            await apiService.updateModuleRecord('invoices', inv.id, {
                                                                ...inv,
                                                                issueDate: newDate.trim(),
                                                                issue_date: newDate.trim(),
                                                                createdAt: isoDate,
                                                                created_at: isoDate,
                                                                updatedAt: new Date().toISOString(),
                                                                updated_at: new Date().toISOString()
                                                            });
                                                            if (onRefreshData) {
                                                                await onRefreshData();
                                                            }
                                                            alert("Invoice date updated successfully!");
                                                        } catch (err) {
                                                            console.error(err);
                                                            alert("Failed to update invoice date.");
                                                        }
                                                    }
                                                }}
                                                className="p-1 text-slate-400 hover:text-indigo-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                                title="Edit Date Added"
                                            >
                                                <PencilIcon className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <div className="flex justify-center items-center gap-1">
                                            <button
                                                onClick={() => {
                                                    const enrichedInv = {
                                                        ...inv,
                                                        studentId: student?.id || inv.studentId || (inv as any).student_id,
                                                        admissionNumber: (admNum && admNum !== '—') ? admNum : (inv.admissionNumber || (inv as any).admission_number || (inv as any).studentAdmissionNumber || (inv as any).admNo),
                                                        studentName: (studentName && studentName !== 'Unknown Student') ? studentName : ((inv as any).studentName || (inv as any).student_name || (inv as any).name),
                                                        className: (gradeName && gradeName !== '—') ? gradeName : ((inv as any).className || (inv as any).studentClass || (inv as any).class_name)
                                                    };
                                                    setEditingInvoice(enrichedInv);
                                                }}
                                                title="Edit Invoice"
                                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors"
                                            >
                                                <PencilIcon className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setSelectedInvoiceForDetails(inv)}
                                                title="View Details"
                                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors"
                                            >
                                                <EyeIcon className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={async () => {
                                                    setIsPrintingInvoiceId(inv.id);
                                                    try {
                                                        const studentId = inv.studentId || (inv as any).student_id;
                                                        const student = studentId ? studentFinanceData.find(s => s.id === studentId) : null;
                                                        const invWithStudent = student ? {
                                                            ...inv,
                                                            student: {
                                                                name: student.name,
                                                                admissionNumber: student.admissionNumber || student.admission_number || '',
                                                                className: student.className || ''
                                                            }
                                                        } : inv;
                                                        const dataUri = await pdfService.generateInvoicePdfDataUri(
                                                            invWithStudent as any,
                                                            institution,
                                                            companyDetails!,
                                                            institution.logoUrl || null
                                                        );
                                                        const printWindow = window.open();
                                                        if (printWindow) {
                                                            printWindow.document.write(`<iframe src="${dataUri}" style="width:100%; height:100%; border:none;"></iframe>`);
                                                        }
                                                    } catch (err) {
                                                        console.error("Failed to print invoice PDF:", err);
                                                        alert("Failed to generate PDF for printing.");
                                                    } finally {
                                                        setIsPrintingInvoiceId(null);
                                                    }
                                                }}
                                                disabled={isPrintingInvoiceId === inv.id}
                                                title="Print PDF Invoice"
                                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-emerald-600 rounded-lg transition-colors flex items-center justify-center disabled:opacity-50"
                                            >
                                                {isPrintingInvoiceId === inv.id ? (
                                                    <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                                ) : (
                                                    <PrinterIcon className="w-4 h-4" />
                                                )}
                                            </button>
                                            {inv.status !== 'cancelled' && (
                                                <button
                                                    onClick={async () => {
                                                        if (!confirm("Are you sure you want to cancel this invoice? This will remove its due outstanding balance from the student's ledger.")) return;
                                                        try {
                                                            await apiService.updateModuleRecord('invoices', inv.id, { status: 'cancelled' });
                                                            if (onRefreshData) {
                                                                await onRefreshData();
                                                            }
                                                            alert("Invoice cancelled successfully!");
                                                        } catch (err) {
                                                            console.error(err);
                                                            alert("Failed to cancel invoice.");
                                                        }
                                                    }}
                                                    title="Cancel Invoice"
                                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                                                >
                                                    <XCircleIcon className="w-4 h-4" />
                                                </button>
                                            )}
                                            <button
                                                onClick={async () => {
                                                    if (!window.confirm(`Are you sure you want to permanently delete invoice ${inv.invoiceNumber || (inv as any).invoice_number || ''}? This action cannot be undone.`)) return;
                                                    try {
                                                        await apiService.deleteModuleRecord('invoices', inv.id);
                                                        const newSelected = new Set(selectedInvoiceIds);
                                                        newSelected.delete(inv.id);
                                                        setSelectedInvoiceIds(newSelected);
                                                        if (onRefreshData) {
                                                            await onRefreshData();
                                                        }
                                                        alert("Invoice deleted successfully.");
                                                    } catch (err) {
                                                        console.error("Failed to delete invoice:", err);
                                                        alert("Failed to delete invoice.");
                                                    }
                                                }}
                                                title="Delete Invoice"
                                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                                            >
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {filteredStudentInvoices.length === 0 && (
                            <tr>
                                <td colSpan={9} className="py-12 text-center text-xs text-slate-450 italic font-semibold">
                                    No student invoices matched the filter criteria.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
            {totalInvoicePages > 1 && (
                <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Page {invoiceCurrentPage} of {totalInvoicePages}</span>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setInvoiceCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={invoiceCurrentPage === 1}
                            className="px-4 py-2 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 dark:text-slate-350 dark:hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all disabled:opacity-50"
                        >
                            Prev
                        </button>
                        <button
                            onClick={() => setInvoiceCurrentPage(prev => Math.min(totalInvoicePages, prev + 1))}
                            disabled={invoiceCurrentPage === totalInvoicePages}
                            className="px-4 py-2 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 dark:text-slate-350 dark:hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    </div>
    )}
    </div>
    );
};
