import React, { useState, useEffect } from 'react';
import { PencilIcon } from '../icons/PencilIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { apiService } from '../../services/apiService';

export interface AcademicCalendarSettingsViewProps {
    institution: any;
    onRefreshData?: () => Promise<void>;
    localAcademicYears: any[];
    setLocalAcademicYears: React.Dispatch<React.SetStateAction<any[]>>;
    localSemesters: any[];
    setLocalSemesters: React.Dispatch<React.SetStateAction<any[]>>;
    autoSyncTermsAndYearsByDate: (termsList: any[], yearsList: any[], silent?: boolean) => Promise<void>;
}

export const AcademicCalendarSettingsView: React.FC<AcademicCalendarSettingsViewProps> = ({
    institution,
    onRefreshData,
    localAcademicYears,
    setLocalAcademicYears,
    localSemesters,
    setLocalSemesters,
    autoSyncTermsAndYearsByDate,
}) => {
    const [isCreatingAy, setIsCreatingAy] = useState(false);
    const [newAyName, setNewAyName] = useState('');
    const [newAyStartDate, setNewAyStartDate] = useState('');
    const [newAyEndDate, setNewAyEndDate] = useState('');
    const [aySearchQuery, setAySearchQuery] = useState('');
    const [editingAyId, setEditingAyId] = useState<string | null>(null);
    const [editingAyName, setEditingAyName] = useState('');
    const [editingAyStartDate, setEditingAyStartDate] = useState('');
    const [editingAyEndDate, setEditingAyEndDate] = useState('');

    const [isCreatingTerm, setIsCreatingTerm] = useState(false);
    const [newTermAyId, setNewTermAyId] = useState('');
    const [newTermName, setNewTermName] = useState('');
    const [newTermStartDate, setNewTermStartDate] = useState('');
    const [newTermEndDate, setNewTermEndDate] = useState('');

    useEffect(() => {
        if (localAcademicYears.length > 0 && !newTermAyId) {
            setNewTermAyId(localAcademicYears[0].id);
        }
    }, [localAcademicYears, newTermAyId]);

    const [termSearchQuery, setTermSearchQuery] = useState('');
    const [termAyFilter, setTermAyFilter] = useState('');
    const [editingTermId, setEditingTermId] = useState<string | null>(null);
    const [editingTermName, setEditingTermName] = useState('');
    const [editingTermStartDate, setEditingTermStartDate] = useState('');
    const [editingTermEndDate, setEditingTermEndDate] = useState('');

    return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left animate-in fade-in duration-300">
        {/* Academic Years list */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Academic Years</h3>
                <button 
                    onClick={() => setIsCreatingAy(!isCreatingAy)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                >
                    {isCreatingAy ? 'Cancel' : 'Add Year'}
                </button>
            </div>

            {isCreatingAy && (
                <div className="p-5 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-slate-100 dark:border-slate-800/60 space-y-4 animate-in slide-in-from-top duration-200">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">+ Register Academic Year</h4>
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Academic Year Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. 2026" 
                                value={newAyName}
                                onChange={e => setNewAyName(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Start Date</label>
                                <input 
                                    type="date" 
                                    value={newAyStartDate}
                                    onChange={e => setNewAyStartDate(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">End Date</label>
                                <input 
                                    type="date" 
                                    value={newAyEndDate}
                                    onChange={e => setNewAyEndDate(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>
                        <button 
                            onClick={async () => {
                                if (!newAyName.trim() || !newAyStartDate || !newAyEndDate) {
                                    return alert("Please fill in all fields!");
                                }
                                const newAy = { 
                                    id: `ay_${Date.now()}`, 
                                    name: newAyName, 
                                    startDate: newAyStartDate, 
                                    endDate: newAyEndDate, 
                                    institutionId: institution.id, 
                                    status: 'inactive' as const 
                                };
                                try {
                                    await apiService.saveModuleRecord('academic_years', newAy);
                                    setLocalAcademicYears(prev => [...prev, newAy]);
                                    setNewAyName('');
                                    setNewAyStartDate('');
                                    setNewAyEndDate('');
                                    setIsCreatingAy(false);
                                    alert(`Academic Year ${newAyName} registered successfully!`);
                                    if (onRefreshData) {
                                        await onRefreshData();
                                    }
                                } catch (err: any) {
                                    console.error("Failed to save academic year:", err);
                                    alert("Failed to save academic year: " + (err.message || err));
                                }
                            }}
                            className="w-full py-2.5 bg-slate-900 hover:bg-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                        >
                            Register Academic Year
                        </button>
                    </div>
                </div>
            )}

            {/* Search Input for Academic Years */}
            <div className="relative">
                <input 
                    type="text" 
                    placeholder="Search academic years..." 
                    value={aySearchQuery}
                    onChange={e => setAySearchQuery(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                />
            </div>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 no-scrollbar">
                {localAcademicYears
                    .filter(ay => ay.name.toLowerCase().includes(aySearchQuery.toLowerCase()))
                    .map((ay, idx) => {
                        const isEditing = editingAyId === ay.id;
                        return (
                            <div key={ay.id} className="p-4 bg-slate-50 dark:bg-slate-955 rounded-2xl border border-slate-100 dark:border-slate-900 space-y-3">
                                {isEditing ? (
                                    <div className="space-y-3 text-left">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black uppercase text-slate-400">Name</label>
                                            <input 
                                                type="text" 
                                                value={editingAyName} 
                                                onChange={e => setEditingAyName(e.target.value)} 
                                                className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-black uppercase text-slate-400">Start Date</label>
                                                <input 
                                                    type="date" 
                                                    value={editingAyStartDate} 
                                                    onChange={e => setEditingAyStartDate(e.target.value)} 
                                                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-black uppercase text-slate-400">End Date</label>
                                                <input 
                                                    type="date" 
                                                    value={editingAyEndDate} 
                                                    onChange={e => setEditingAyEndDate(e.target.value)} 
                                                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button 
                                                onClick={() => setEditingAyId(null)} 
                                                className="px-3 py-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors"
                                            >
                                                Cancel
                                            </button>
                                            <button 
                                                onClick={async () => {
                                                    if (!editingAyName.trim() || !editingAyStartDate || !editingAyEndDate) {
                                                        return alert("Please fill in all fields!");
                                                    }
                                                    const updatedAy = { ...ay, name: editingAyName, startDate: editingAyStartDate, endDate: editingAyEndDate };
                                                    try {
                                                        await apiService.saveModuleRecord('academic_years', updatedAy);
                                                        setLocalAcademicYears(prev => prev.map(item => item.id === ay.id ? updatedAy : item));
                                                        setEditingAyId(null);
                                                        alert("Academic Year details updated!");
                                                        if (onRefreshData) await onRefreshData();
                                                    } catch (e: any) {
                                                        alert("Failed to update: " + (e.message || e));
                                                    }
                                                }} 
                                                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors"
                                            >
                                                Save
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <p className="text-sm font-black text-slate-900 dark:text-white">{ay.name}</p>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                                                {ay.startDate && ay.endDate ? `Duration: ${ay.startDate} to ${ay.endDate}` : 'Year Preset'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {(() => {
                                                const todayStr = new Date().toISOString().split('T')[0];
                                                const isDateCurrentAy = ay.startDate && ay.endDate && (String(ay.startDate).split('T')[0] <= todayStr && todayStr <= String(ay.endDate).split('T')[0]);
                                                const isAyActive = ay.status === 'active' || isDateCurrentAy;
                                                return (
                                                    <>
                                                        {!isAyActive && (
                                                            <button 
                                                                onClick={async () => {
                                                                    try {
                                                                        const activeYears = localAcademicYears.filter(y => y.status === 'active' && y.id !== ay.id);
                                                                        for (const activeAy of activeYears) {
                                                                            await apiService.saveModuleRecord('academic_years', { ...activeAy, status: 'inactive' as const });
                                                                        }
                                                                        const updatedAy = { ...ay, status: 'active' as const };
                                                                        await apiService.saveModuleRecord('academic_years', updatedAy);
                                                                        setLocalAcademicYears(prev => prev.map(item => {
                                                                            if (item.id === ay.id) return updatedAy;
                                                                            if (item.status === 'active') return { ...item, status: 'inactive' as const };
                                                                            return item;
                                                                        }));
                                                                        alert(`Academic Year ${ay.name} is now active!`);
                                                                        if (onRefreshData) await onRefreshData();
                                                                    } catch (err: any) {
                                                                        alert("Failed to activate: " + (err.message || err));
                                                                    }
                                                                }}
                                                                className="px-2.5 py-1 text-slate-500 hover:text-green-600 dark:hover:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/20 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-colors border border-transparent hover:border-green-200"
                                                            >
                                                                Activate
                                                            </button>
                                                        )}
                                                        {isDateCurrentAy ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                                                Active (Current)
                                                            </span>
                                                        ) : (
                                                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                                ay.status === 'active' 
                                                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border border-emerald-250 dark:border-emerald-500/20' 
                                                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-750'
                                                            }`}>
                                                                {ay.status === 'active' ? 'Active' : 'Inactive'}
                                                            </span>
                                                        )}
                                                    </>
                                                );
                                            })()}
                                            <button 
                                                onClick={() => {
                                                    setEditingAyId(ay.id);
                                                    setEditingAyName(ay.name);
                                                    setEditingAyStartDate(ay.startDate || '');
                                                    setEditingAyEndDate(ay.endDate || '');
                                                }}
                                                className="p-1.5 bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors"
                                                title="Edit Details"
                                            >
                                                <PencilIcon className="w-3.5 h-3.5" />
                                            </button>
                                            <button 
                                                onClick={async () => {
                                                    if (confirm(`Are you sure you want to permanently delete Academic Year "${ay.name}"?`)) {
                                                        try {
                                                            await apiService.deleteModuleRecord('academic_years', ay.id);
                                                            setLocalAcademicYears(prev => prev.filter(item => item.id !== ay.id));
                                                            alert("Academic Year deleted successfully!");
                                                            if (onRefreshData) await onRefreshData();
                                                        } catch (err: any) {
                                                            alert("Failed to delete: " + (err.message || err));
                                                        }
                                                    }
                                                }}
                                                className="p-1.5 bg-slate-100 hover:bg-red-50 dark:bg-slate-800 dark:hover:bg-red-950 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                                                title="Delete Year"
                                            >
                                                <TrashIcon className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
            </div>
        </div>

        {/* Terms / Semesters list */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Terms / Semesters</h3>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Auto-Calendar Active · Today: {new Date().toISOString().split('T')[0]}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => {
                            autoSyncTermsAndYearsByDate(localSemesters, localAcademicYears);
                            alert("Calendar synchronized! Active term updated based on current date.");
                        }}
                        className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-900/50 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-indigo-200/50 dark:border-indigo-800"
                        title="Auto-detect and activate the term matching today's date"
                    >
                        ⚡ Auto-Sync Current Term
                    </button>
                    <button 
                        onClick={() => {
                            if (localAcademicYears.length > 0 && !newTermAyId) {
                                setNewTermAyId(localAcademicYears[0].id);
                            }
                            setIsCreatingTerm(!isCreatingTerm);
                        }}
                        className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                    >
                        {isCreatingTerm ? 'Cancel' : 'Add Term'}
                    </button>
                </div>
            </div>

            {isCreatingTerm && (
                <div className="p-5 bg-slate-50 dark:bg-slate-955 rounded-3xl border border-slate-100 dark:border-slate-800/60 space-y-4 animate-in slide-in-from-top duration-200">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">+ Register Term / Semester</h4>
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Academic Year</label>
                            <select
                                value={newTermAyId}
                                onChange={e => setNewTermAyId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            >
                                <option value="">Select Academic Year</option>
                                {localAcademicYears.map(ay => (
                                    <option key={ay.id} value={ay.id}>{ay.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Term / Semester Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Term 1" 
                                value={newTermName}
                                onChange={e => setNewTermName(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Start Date</label>
                                <input 
                                    type="date" 
                                    value={newTermStartDate}
                                    onChange={e => setNewTermStartDate(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">End Date</label>
                                <input 
                                    type="date" 
                                    value={newTermEndDate}
                                    onChange={e => setNewTermEndDate(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>
                        <button 
                            onClick={async () => {
                                if (!newTermName.trim() || !newTermStartDate || !newTermEndDate) {
                                    return alert("Please fill in all fields!");
                                }
                                const targetAyId = newTermAyId || localAcademicYears[0]?.id || '';
                                if (!targetAyId) {
                                    return alert("Please register and select an Academic Year first!");
                                }
                                const newSem = { 
                                    id: `term_${Date.now()}`, 
                                    name: newTermName, 
                                    academicYearId: targetAyId, 
                                    institutionId: institution.id, 
                                    startDate: newTermStartDate, 
                                    endDate: newTermEndDate,
                                    status: 'inactive' as const
                                };
                                try {
                                    await apiService.saveModuleRecord('semesters', newSem);
                                    setLocalSemesters(prev => [...prev, newSem]);
                                    setNewTermName('');
                                    setNewTermStartDate('');
                                    setNewTermEndDate('');
                                    setIsCreatingTerm(false);
                                    alert(`Term ${newTermName} calendar entry created!`);
                                    if (onRefreshData) {
                                        await onRefreshData();
                                    }
                                } catch (err: any) {
                                    console.error("Failed to save term:", err);
                                    alert("Failed to save term: " + (err.message || err));
                                }
                            }}
                            className="w-full py-2.5 bg-slate-900 hover:bg-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                        >
                            Save Term Entry
                        </button>
                    </div>
                </div>
            )}

            {/* Search & Academic Year filters for Semesters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                    <input 
                        type="text" 
                        placeholder="Search terms..." 
                        value={termSearchQuery}
                        onChange={e => setTermSearchQuery(e.target.value)}
                        className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                    />
                </div>
                <div>
                    <select
                        value={termAyFilter}
                        onChange={e => setTermAyFilter(e.target.value)}
                        className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                    >
                        <option value="">All Academic Years</option>
                        {localAcademicYears.map(ay => (
                            <option key={ay.id} value={ay.id}>{ay.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 no-scrollbar">
                {localSemesters
                    .filter(sem => {
                        const matchesSearch = sem.name.toLowerCase().includes(termSearchQuery.toLowerCase());
                        const matchesAy = termAyFilter ? sem.academicYearId === termAyFilter : true;
                        return matchesSearch && matchesAy;
                    })
                    .map(sem => {
                        const isEditing = editingTermId === sem.id;
                        const ay = localAcademicYears.find(y => y.id === sem.academicYearId);
                        const ayName = ay ? ay.name : 'Unknown Year';
                        const todayStr = new Date().toISOString().split('T')[0];
                        const isDateCurrentTerm = sem.startDate && sem.endDate && (String(sem.startDate).split('T')[0] <= todayStr && todayStr <= String(sem.endDate).split('T')[0]);
                        const isTermPast = sem.endDate && String(sem.endDate).split('T')[0] < todayStr;
                        const isTermUpcoming = sem.startDate && String(sem.startDate).split('T')[0] > todayStr;
                        const isActive = sem.status === 'active' || isDateCurrentTerm;
                        return (
                            <div key={sem.id} className={`p-4 rounded-2xl border space-y-3 transition-all ${
                                isDateCurrentTerm 
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-800/60 shadow-sm'
                                : 'bg-slate-50 dark:bg-slate-955 border-slate-100 dark:border-slate-900'
                            }`}>
                                {isEditing ? (
                                    <div className="space-y-3 text-left">
                                        <div className="space-y-1">
                                            <label className="text-[9px] font-black uppercase text-slate-400">Name</label>
                                            <input 
                                                type="text" 
                                                value={editingTermName} 
                                                onChange={e => setEditingTermName(e.target.value)} 
                                                className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-black uppercase text-slate-400">Start Date</label>
                                                <input 
                                                    type="date" 
                                                    value={editingTermStartDate} 
                                                    onChange={e => setEditingTermStartDate(e.target.value)} 
                                                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-[9px] font-black uppercase text-slate-400">End Date</label>
                                                <input 
                                                    type="date" 
                                                    value={editingTermEndDate} 
                                                    onChange={e => setEditingTermEndDate(e.target.value)} 
                                                    className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-bold text-slate-900 dark:text-white text-xs"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button 
                                                onClick={() => setEditingTermId(null)} 
                                                className="px-3 py-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-300 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors"
                                            >
                                                Cancel
                                            </button>
                                            <button 
                                                onClick={async () => {
                                                    if (!editingTermName.trim() || !editingTermStartDate || !editingTermEndDate) {
                                                        return alert("Please fill in all fields!");
                                                    }
                                                    const updatedSem = { ...sem, name: editingTermName, startDate: editingTermStartDate, endDate: editingTermEndDate };
                                                    try {
                                                        await apiService.saveModuleRecord('semesters', updatedSem);
                                                        setLocalSemesters(prev => prev.map(item => item.id === sem.id ? updatedSem : item));
                                                        setEditingTermId(null);
                                                        alert("Term/Semester details updated!");
                                                        if (onRefreshData) await onRefreshData();
                                                    } catch (e: any) {
                                                        alert("Failed to update: " + (e.message || e));
                                                    }
                                                }} 
                                                className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors"
                                            >
                                                Save
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-black text-slate-900 dark:text-white">{sem.name}</p>
                                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold border border-slate-200 dark:border-slate-700">{ayName}</span>
                                            </div>
                                            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Duration: {sem.startDate || '—'} to {sem.endDate || '—'}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {!isActive && (
                                                <button 
                                                    onClick={async () => {
                                                        try {
                                                            const updatedSem = { ...sem, status: 'active' as const };
                                                            await apiService.saveModuleRecord('semesters', updatedSem);
                                                            setLocalSemesters(prev => prev.map(item => item.id === sem.id ? updatedSem : (item.academicYearId === sem.academicYearId ? { ...item, status: 'inactive' as const } : item)));
                                                            alert(`Term/Semester ${sem.name} is now active!`);
                                                            if (onRefreshData) await onRefreshData();
                                                        } catch (err: any) {
                                                            alert("Failed to activate: " + (err.message || err));
                                                        }
                                                    }}
                                                    className="px-2.5 py-1 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 rounded-lg text-[9px] font-bold uppercase tracking-wider transition-colors border border-transparent hover:border-indigo-200"
                                                >
                                                    Activate
                                                </button>
                                            )}
                                            {isDateCurrentTerm ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                                    Active (Current)
                                                </span>
                                            ) : (
                                                <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                    sem.status === 'active' 
                                                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-550/20' 
                                                    : isTermPast 
                                                    ? 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 border border-slate-200 dark:border-slate-800'
                                                    : 'bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40'
                                                }`}>
                                                    {sem.status === 'active' ? 'Active' : isTermPast ? 'Past Term' : isTermUpcoming ? 'Upcoming' : 'Inactive'}
                                                </span>
                                            )}
                                            <button 
                                                onClick={() => {
                                                    setEditingTermId(sem.id);
                                                    setEditingTermName(sem.name);
                                                    setEditingTermStartDate(sem.startDate || '');
                                                    setEditingTermEndDate(sem.endDate || '');
                                                }}
                                                className="p-1.5 bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors"
                                                title="Edit Details"
                                            >
                                                <PencilIcon className="w-3.5 h-3.5" />
                                            </button>
                                            <button 
                                                onClick={async () => {
                                                    if (confirm(`Are you sure you want to permanently delete Term/Semester "${sem.name}"?`)) {
                                                        try {
                                                            await apiService.deleteModuleRecord('semesters', sem.id);
                                                            setLocalSemesters(prev => prev.filter(item => item.id !== sem.id));
                                                            alert("Term/Semester deleted successfully!");
                                                            if (onRefreshData) await onRefreshData();
                                                        } catch (err: any) {
                                                            alert("Failed to delete: " + (err.message || err));
                                                        }
                                                    }
                                                }}
                                                className="p-1.5 bg-slate-100 hover:bg-red-50 dark:bg-slate-800 dark:hover:bg-red-950 text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors"
                                                title="Delete Term"
                                            >
                                                <TrashIcon className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
            </div>
        </div>
    </div>
    );
};
