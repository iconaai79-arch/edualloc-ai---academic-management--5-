import React, { useState } from 'react';
import { CheckIcon } from '../icons/CheckIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { Trash2Icon } from '../icons/Trash2Icon';
import { XIcon } from '../icons/XIcon';
import { apiService } from '../../services/apiService';
import { isEduInstitution } from '../../utils/roleUtils';

export interface FinancialYearSettingsViewProps {
    institution: any;
    onLogAction?: (action: string) => void;
    onRefreshData?: () => Promise<void>;
    financialYears: any[];
    hasCustomFinancialYears: boolean;
    isPrivateSchool: boolean;
    schoolOwnership: string;
    setSchoolOwnership: React.Dispatch<React.SetStateAction<any>>;
    editingFyId: string | null;
    setEditingFyId: React.Dispatch<React.SetStateAction<string | null>>;
    editFyName: string;
    setEditFyName: React.Dispatch<React.SetStateAction<string>>;
    editFyStartDate: string;
    setEditFyStartDate: React.Dispatch<React.SetStateAction<string>>;
    editFyEndDate: string;
    setEditFyEndDate: React.Dispatch<React.SetStateAction<string>>;
    editFyStatus: string;
    setEditFyStatus: React.Dispatch<React.SetStateAction<any>>;
    handleDeleteFy: (id: string, name: string) => void;
    handleSaveEditFy: (id: string) => void;
    handleStartEditFy: (fy: any) => void;
    handleToggleFyStatus: (id: string) => void;
    updateAndPersistFinancialYears: (updated: any[]) => void;
    setIsYearEndRollForwardOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setRollForwardDefaultMode: React.Dispatch<React.SetStateAction<any>>;
    setRollForwardSourceFyId: React.Dispatch<React.SetStateAction<string | undefined>>;
}

export const FinancialYearSettingsView: React.FC<FinancialYearSettingsViewProps> = ({
    institution,
    onLogAction,
    onRefreshData,
    financialYears,
    hasCustomFinancialYears,
    isPrivateSchool,
    schoolOwnership,
    setSchoolOwnership,
    editingFyId,
    setEditingFyId,
    editFyName,
    setEditFyName,
    editFyStartDate,
    setEditFyStartDate,
    editFyEndDate,
    setEditFyEndDate,
    editFyStatus,
    setEditFyStatus,
    handleDeleteFy,
    handleSaveEditFy,
    handleStartEditFy,
    handleToggleFyStatus,
    updateAndPersistFinancialYears,
    setIsYearEndRollForwardOpen,
    setRollForwardDefaultMode,
    setRollForwardSourceFyId,
}) => {
    const [isSavingOwnership, setIsSavingOwnership] = useState(false);
    const [newFyName, setNewFyName] = useState('');
    const [newFyStartDate, setNewFyStartDate] = useState('');
    const [newFyEndDate, setNewFyEndDate] = useState('');

    return (
    <div className="space-y-6 text-left animate-in fade-in duration-300">
        {/* School Ownership Classification Card (Public vs Private) */}
        {isEduInstitution(institution) && (
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-tight">School Ownership &amp; Funding Model</h3>
                        <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                            isPrivateSchool
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                        }`}>
                            {schoolOwnership} School
                        </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {isPrivateSchool
                            ? 'Private School mode: GoK Capitation and NG-CDF Bursaries modules are hidden in Finance.'
                            : 'Public School mode: GoK Capitation and NG-CDF Bursaries modules are enabled in Finance.'}
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {(['Public', 'Private'] as const).map(opt => (
                        <button
                            key={opt}
                            type="button"
                            disabled={isSavingOwnership || schoolOwnership === opt}
                            onClick={async () => {
                                if (!institution?.id) return;
                                setIsSavingOwnership(true);
                                try {
                                    await apiService.updateInstitution(institution.id, {
                                        schoolOwnership: opt,
                                        school_ownership: opt,
                                        metadata: { ...((institution as any).metadata || {}), schoolOwnership: opt }
                                    } as any);
                                    (institution as any).schoolOwnership = opt;
                                    (institution as any).school_ownership = opt;
                                    setSchoolOwnership(opt);
                                    if (onLogAction) {
                                        await onLogAction(`Updated school ownership classification to ${opt} School`);
                                    }
                                    if (onRefreshData) {
                                        await onRefreshData();
                                    }
                                } catch (err: any) {
                                    alert('Failed to update school ownership: ' + (err?.message || err));
                                } finally {
                                    setIsSavingOwnership(false);
                                }
                            }}
                            className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer disabled:cursor-default ${
                                schoolOwnership === opt
                                    ? (opt === 'Private'
                                        ? 'bg-amber-600 text-white shadow-md'
                                        : 'bg-emerald-600 text-white shadow-md')
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {opt} School
                        </button>
                    ))}
                </div>
            </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
        {/* Configuration Form */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Create Financial Year</h3>
            <div className="space-y-4">
                <div className="space-y-1">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Financial Year Name</label>
                    <input
                        type="text"
                        placeholder="e.g. FY 2027"
                        value={newFyName}
                        onChange={(e) => setNewFyName(e.target.value)}
                        className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900 dark:text-white"
                    />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Start Date</label>
                        <input
                            type="date"
                            value={newFyStartDate}
                            onChange={(e) => setNewFyStartDate(e.target.value)}
                            className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-955 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900 dark:text-white text-xs"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">End Date</label>
                        <input
                            type="date"
                            value={newFyEndDate}
                            onChange={(e) => setNewFyEndDate(e.target.value)}
                            className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-955 border border-slate-100 dark:border-slate-800 rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900 dark:text-white text-xs"
                        />
                    </div>
                </div>
                <button
                    onClick={() => {
                        if (!newFyName.trim() || !newFyStartDate || !newFyEndDate) {
                            return alert("Please enter name, start date, and end date!");
                        }
                        const newItem = { 
                            id: `fy_${Date.now()}`, 
                            name: newFyName.trim(), 
                            startDate: newFyStartDate, 
                            endDate: newFyEndDate, 
                            status: 'Active' as const 
                        };
                        updateAndPersistFinancialYears([...financialYears, newItem]);
                        setNewFyName('');
                        setNewFyStartDate('');
                        setNewFyEndDate('');
                        alert(`Financial Year "${newItem.name}" created and activated!`);
                    }}
                    className="w-full py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md hover:bg-indigo-700 active:scale-95 transition-all text-center cursor-pointer"
                >
                    Activate Financial Year
                </button>
            </div>
        </div>

        {/* Configured Financial Years Registry */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Configured Financial Periods</h3>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {financialYears.length} Periods
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setRollForwardDefaultMode('financial_year');
                        setRollForwardSourceFyId(undefined);
                        setIsYearEndRollForwardOpen(true);
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-[10px] font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                >
                    🔄 Year-End Roll-Forward &amp; Close
                </button>
            </div>

            {financialYears.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-400">No financial periods configured yet.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {financialYears.map(fy => {
                        const isEditing = editingFyId === fy.id;

                        if (isEditing) {
                            return (
                                <div key={fy.id} className="p-5 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-2xl border-2 border-indigo-500/40 space-y-4 animate-in fade-in duration-200">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                                            Editing Financial Period
                                        </span>
                                        <button
                                            onClick={() => setEditingFyId(null)}
                                            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                                        >
                                            <XIcon className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div className="space-y-3">
                                        <div>
                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Period Name</label>
                                            <input
                                                type="text"
                                                value={editFyName}
                                                onChange={(e) => setEditFyName(e.target.value)}
                                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                                placeholder="e.g. FY 2026/2027"
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Start Date</label>
                                                <input
                                                    type="date"
                                                    value={editFyStartDate}
                                                    onChange={(e) => setEditFyStartDate(e.target.value)}
                                                    className="w-full px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">End Date</label>
                                                <input
                                                    type="date"
                                                    value={editFyEndDate}
                                                    onChange={(e) => setEditFyEndDate(e.target.value)}
                                                    className="w-full px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Status</label>
                                            <select
                                                value={editFyStatus}
                                                onChange={(e) => setEditFyStatus(e.target.value as any)}
                                                className="w-full px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                            >
                                                <option value="Active">Active</option>
                                                <option value="Closed">Closed</option>
                                                <option value="Draft">Draft</option>
                                                <option value="Archived">Archived</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                                        <button
                                            type="button"
                                            onClick={() => setEditingFyId(null)}
                                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleSaveEditFy(fy.id)}
                                            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-md shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-1.5"
                                        >
                                            <CheckIcon className="w-3.5 h-3.5" />
                                            <span>Save Changes</span>
                                        </button>
                                    </div>
                                </div>
                            );
                        }

                        return (
                            <div key={fy.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-900 hover:border-slate-200 dark:hover:border-slate-800 transition-all gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-black text-slate-900 dark:text-white">{fy.name}</p>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${
                                            fy.status === 'Active'
                                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                                            : fy.status === 'Draft'
                                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                                            : fy.status === 'Archived'
                                            ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                        }`}>
                                            {fy.status}
                                        </span>
                                        {hasCustomFinancialYears && (fy.status === 'Closed' || fy.status === 'Archived') && (
                                            <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                                🔒 Locked
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-1">
                                        Cycle: {fy.startDate || '—'} to {fy.endDate || '—'}
                                    </p>
                                </div>

                                {/* Action Buttons: Roll & Close, Status Toggle, Edit, Delete */}
                                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                                    {fy.status === 'Active' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setRollForwardDefaultMode('financial_year');
                                                setRollForwardSourceFyId(fy.id);
                                                setIsYearEndRollForwardOpen(true);
                                            }}
                                            className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-all"
                                            title="Carry forward closing balances to next year and close this period"
                                        >
                                            Roll &amp; Close
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleToggleFyStatus(fy.id)}
                                        className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all ${
                                            fy.status === 'Active'
                                            ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                            : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                        }`}
                                        title={fy.status === 'Active' ? 'Mark Period as Closed' : 'Activate this Period'}
                                    >
                                        {fy.status === 'Active' ? 'Close' : 'Activate'}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleStartEditFy(fy)}
                                        className="p-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-600 dark:text-indigo-400 rounded-xl transition-all border border-indigo-100 dark:border-indigo-800"
                                        title="Edit Period Name & Cycle Dates"
                                    >
                                        <PencilIcon className="w-3.5 h-3.5" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDeleteFy(fy.id, fy.name)}
                                        className="p-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900 text-rose-600 dark:text-rose-400 rounded-xl transition-all border border-rose-100 dark:border-rose-800"
                                        title="Delete Financial Period"
                                    >
                                        <Trash2Icon className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
        </div>
    </div>
    );
};
