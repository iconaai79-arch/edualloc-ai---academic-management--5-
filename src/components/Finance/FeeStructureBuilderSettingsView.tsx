import React, { useState } from 'react';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { DownloadIcon } from '../icons/DownloadIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { XIcon } from '../icons/XIcon';
import { parseFeeBuilderAmount } from '../../utils/feeStructureBuilderUtils.ts';

export interface FeeStructureBuilderSettingsViewProps {
    academicYears: any[];
    courses: any[];
    semesters: any[];
    voteHeads: any[];
    isDrivingSchool: boolean;
    builderAYId: string;
    setBuilderAYId: React.Dispatch<React.SetStateAction<string>>;
    builderCourseId: string;
    setBuilderCourseId: React.Dispatch<React.SetStateAction<string>>;
    dsFeeStructures: any[];
    getTermTotal: (semId: string) => number;
    getYearlyTotal: () => number;
    handleDeleteDsFeeStructure: (id: string) => Promise<void>;
    handleDownloadFeeStructureTemplate: () => void;
    handleSaveDsFeeStructure: (payload: any) => Promise<void>;
    handleSaveFeeStructure: () => Promise<void>;
    setFeeImportTargetAYId: React.Dispatch<React.SetStateAction<string>>;
    setFeeImportTargetCourseId: React.Dispatch<React.SetStateAction<string>>;
    setShowFeeStructureImporter: React.Dispatch<React.SetStateAction<boolean>>;
    spreadsheetAmounts: Record<string, Record<string, number>>;
    setSpreadsheetAmounts: React.Dispatch<React.SetStateAction<Record<string, Record<string, number>>>>;
    spreadsheetTargets: Record<string, 'all' | 'boarder' | 'day_scholar'>;
    setSpreadsheetTargets: React.Dispatch<React.SetStateAction<Record<string, 'all' | 'boarder' | 'day_scholar'>>>;
}

export const FeeStructureBuilderSettingsView: React.FC<FeeStructureBuilderSettingsViewProps> = ({
    academicYears,
    courses,
    semesters,
    voteHeads,
    isDrivingSchool,
    builderAYId,
    setBuilderAYId,
    builderCourseId,
    setBuilderCourseId,
    dsFeeStructures,
    getTermTotal,
    getYearlyTotal,
    handleDeleteDsFeeStructure,
    handleDownloadFeeStructureTemplate,
    handleSaveDsFeeStructure,
    handleSaveFeeStructure,
    setFeeImportTargetAYId,
    setFeeImportTargetCourseId,
    setShowFeeStructureImporter,
    spreadsheetAmounts,
    setSpreadsheetAmounts,
    spreadsheetTargets,
    setSpreadsheetTargets,
}) => {
    const [showDsFeeForm, setShowDsFeeForm] = useState(false);
    const [editingDsFee, setEditingDsFee] = useState<any>(null);

    return (
    isDrivingSchool ? (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8 text-left w-full">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">Driving School Fee Structures</h3>
                    <p className="text-xs font-medium text-slate-400">Configure pricing and standard fee vote breakdowns for license classes.</p>
                </div>
                <button 
                    onClick={() => {
                        setEditingDsFee({
                            className: 'Class B',
                            description: 'Standard License Course',
                            items: [
                                { name: 'Tuition Fee', amount: 15000, priority: 1 },
                                { name: 'PDL', amount: 1500, priority: 2 },
                                { name: 'Assessment', amount: 2000, priority: 3 }
                            ],
                            totalAmount: 18500
                        });
                        setShowDsFeeForm(true);
                    }}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all shadow-md animate-pulse"
                >
                    <PlusIcon className="w-4 h-4" />
                    Add Class Fee
                </button>
            </div>

            {showDsFeeForm && (
                <div className="p-8 bg-slate-50 dark:bg-slate-950 rounded-[2rem] border border-slate-200 dark:border-slate-800 space-y-6">
                    <div className="flex justify-between items-center">
                        <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                            {editingDsFee?.id ? 'Edit Class Fee Structure' : 'Add New Class Fee Structure'}
                        </h4>
                        <button 
                            onClick={() => {
                                setShowDsFeeForm(false);
                                setEditingDsFee(null);
                            }}
                            className="text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <XIcon className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2 text-left">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">License Class / Category *</label>
                            <input 
                                type="text" 
                                value={editingDsFee?.className || ''}
                                onChange={e => setEditingDsFee((prev: any) => ({ ...prev, className: e.target.value }))}
                                placeholder="e.g. Class B"
                                className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-xs text-slate-900 dark:text-white"
                            />
                        </div>
                        <div className="space-y-2 text-left">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Description</label>
                            <input 
                                type="text" 
                                value={editingDsFee?.description || ''}
                                onChange={e => setEditingDsFee((prev: any) => ({ ...prev, description: e.target.value }))}
                                placeholder="e.g. Standard Manual Car Course"
                                className="w-full px-5 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-xs text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex justify-between items-center">
                            <h5 className="text-[10px] font-black text-indigo-650 uppercase tracking-widest">Fee Vote Items (Breakdown)</h5>
                            <button 
                                onClick={() => {
                                    const currentItems = editingDsFee?.items || [];
                                    setEditingDsFee((prev: any) => ({
                                        ...prev,
                                        items: [...currentItems, { name: '', amount: 0, priority: currentItems.length + 1 }]
                                    }));
                                }}
                                className="text-[10px] font-black text-indigo-600 hover:text-indigo-750 uppercase tracking-widest flex items-center gap-1"
                            >
                                <PlusIcon className="w-3.5 h-3.5" /> Add Item
                            </button>
                        </div>

                        <div className="space-y-3">
                            {(editingDsFee?.items || []).map((item: any, idx: number) => (
                                <div key={idx} className="flex gap-4 items-center bg-white dark:bg-slate-900 p-4 rounded-xl border dark:border-slate-800">
                                    <input 
                                        type="text" 
                                        value={item.name} 
                                        onChange={e => {
                                            const updatedItems = [...(editingDsFee?.items || [])];
                                            updatedItems[idx].name = e.target.value;
                                            setEditingDsFee((prev: any) => ({ ...prev, items: updatedItems }));
                                        }}
                                        placeholder="Fee Item Name (e.g. Tuition Fee)"
                                        className="flex-1 px-4 py-2 border dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-lg font-bold text-xs"
                                    />
                                    <input 
                                        type="number" 
                                        value={item.amount || ''} 
                                        onChange={e => {
                                            const updatedItems = [...(editingDsFee?.items || [])];
                                            updatedItems[idx].amount = Number(e.target.value);
                                            setEditingDsFee((prev: any) => ({ ...prev, items: updatedItems }));
                                        }}
                                        placeholder="Amount KES"
                                        className="w-32 px-4 py-2 border dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-lg text-right font-bold text-xs"
                                    />
                                    <button 
                                        onClick={() => {
                                            const updatedItems = (editingDsFee?.items || []).filter((_: any, i: number) => i !== idx);
                                            setEditingDsFee((prev: any) => ({ ...prev, items: updatedItems }));
                                        }}
                                        className="p-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg transition-colors"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t">
                        <div className="font-bold text-sm text-slate-500">
                            Total Structure Fee: <span className="font-black text-slate-900 dark:text-white text-lg">KES {
                                (editingDsFee?.items || []).reduce((sum: number, it: any) => sum + (it.amount || 0), 0).toLocaleString()
                            }</span>
                        </div>
                        <div className="flex gap-3">
                            <button 
                                onClick={() => {
                                    setShowDsFeeForm(false);
                                    setEditingDsFee(null);
                                }}
                                className="px-6 py-3 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-355 rounded-xl text-xs font-black uppercase tracking-wider"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={async () => {
                                    if (!editingDsFee?.className?.trim()) {
                                        alert('Please specify a Class Name.');
                                        return;
                                    }
                                    const total = (editingDsFee?.items || []).reduce((sum: number, it: any) => sum + (it.amount || 0), 0);
                                    const payload = {
                                        ...editingDsFee,
                                        totalAmount: total
                                    };
                                    await handleSaveDsFeeStructure(payload);
                                    setShowDsFeeForm(false);
                                    setEditingDsFee(null);
                                }}
                                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md"
                            >
                                Save Fee Structure
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {dsFeeStructures.length === 0 ? (
                    <p className="col-span-2 text-center text-xs font-medium text-slate-400 py-8">No fee structures configured yet.</p>
                ) : (
                    dsFeeStructures.map((fee: any) => {
                        let itemsArr: any[] = [];
                        if (typeof fee.items === 'string') {
                            try { itemsArr = JSON.parse(fee.items); } catch(e){}
                        } else if (Array.isArray(fee.items)) {
                            itemsArr = fee.items;
                        }
                        return (
                            <div key={fee.id} className="p-8 bg-slate-50 dark:bg-slate-800/40 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 group relative text-left">
                                <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button 
                                        onClick={() => {
                                            setEditingDsFee({
                                                ...fee,
                                                items: itemsArr
                                            });
                                            setShowDsFeeForm(true);
                                        }}
                                        className="p-2 bg-white dark:bg-slate-700 rounded-lg text-slate-400 hover:text-indigo-650 shadow-sm border border-slate-100 dark:border-slate-600"
                                    >
                                        <PencilIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button 
                                        onClick={() => handleDeleteDsFeeStructure(fee.id)}
                                        className="p-2 bg-white dark:bg-slate-700 rounded-lg text-slate-400 hover:text-rose-600 shadow-sm border border-slate-100 dark:border-slate-600"
                                    >
                                        <TrashIcon className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="flex items-center justify-between mb-4">
                                    <span className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-[9px] font-black uppercase tracking-widest">{fee.className}</span>
                                    <p className="text-lg font-black text-slate-900 dark:text-white tracking-tight">KES {fee.totalAmount?.toLocaleString()}</p>
                                </div>
                                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-350 mb-1">{fee.description || 'Standard Course'}</h4>
                                <p className="text-[10px] font-medium text-slate-400 mb-3">{itemsArr.length} Fee items included</p>
                                {itemsArr.length > 0 && (
                                    <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-700/50 pt-3">
                                        {itemsArr.map((item: any, i: number) => (
                                            <div key={i} className="flex items-center justify-between text-[11px]">
                                                <span className="text-slate-500 dark:text-slate-400 font-medium">{item.name}</span>
                                                <span className="text-slate-700 dark:text-slate-300 font-bold">KES {item.amount?.toLocaleString()}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    ) : (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8 text-left w-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                <div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Cohort Fee Structure Builder</h3>
                    <p className="text-xs font-medium text-slate-400">Map specific courses and academic years to itemized votehead amounts across Term 1, Term 2, and Term 3 in a spreadsheet-like grid.</p>
                </div>
                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleDownloadFeeStructureTemplate}
                        className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                        title="Download Fee Structure Excel Template"
                    >
                        <DownloadIcon className="w-3.5 h-3.5" />
                        Template
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setFeeImportTargetCourseId(builderCourseId);
                            setFeeImportTargetAYId(builderAYId);
                            setShowFeeStructureImporter(true);
                        }}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md flex items-center gap-1.5"
                        title="Import Fee Structure from Excel"
                    >
                        <ArrowUpTrayIcon className="w-3.5 h-3.5" />
                        Import Excel
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Select Cohort Course</label>
                    <select 
                        value={builderCourseId}
                        onChange={e => setBuilderCourseId(e.target.value)}
                        className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none font-bold text-slate-700 dark:text-slate-350 text-sm"
                    >
                        <option value="">Choose Course</option>
                        {(courses || []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>
                <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Target Academic Year</label>
                    <select 
                        value={builderAYId}
                        onChange={e => setBuilderAYId(e.target.value)}
                        className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none font-bold text-slate-700 dark:text-slate-355 text-sm"
                    >
                        <option value="">Select Academic Year</option>
                        {(academicYears || []).map(ay => <option key={ay.id} value={ay.id}>{ay.name}</option>)}
                    </select>
                </div>
            </div>

            {/* Spreadsheet Grid of configured voteheads for multi-term amount assignment */}
            {builderCourseId && builderAYId && (
                <div className="space-y-6 animate-in slide-in-from-bottom duration-300">
                    <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest pb-2 border-b">Configure Multi-Term Amounts & Targets</h4>
                    
                    <div className="overflow-x-auto rounded-3xl border border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-950">
                        <table className="w-full border-collapse text-left text-xs">
                            <thead>
                                <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 font-black uppercase tracking-widest text-[9px] text-slate-450">
                                    <th className="p-4">Votehead Name</th>
                                    {(semesters || []).map(sem => (
                                        <th key={sem.id} className="p-4 text-right">{sem.name}</th>
                                    ))}
                                    <th className="p-4 text-center w-48">Applicable To</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(voteHeads || []).length === 0 ? (
                                    <tr>
                                        <td colSpan={(semesters || []).length + 2} className="p-8 text-center text-slate-400 italic">No configured voteheads found. Setup voteheads in settings to assign values.</td>
                                    </tr>
                                ) : (
                                    (voteHeads || []).map(vh => (
                                        <tr key={vh.id} className="border-b border-slate-200 dark:border-slate-850 hover:bg-slate-100/50 dark:hover:bg-slate-900/40 transition-colors">
                                            <td className="p-4 font-bold text-slate-800 dark:text-white">
                                                <p className="font-extrabold text-sm">{vh.name}</p>
                                                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Priority Rank #{vh.priority}</p>
                                            </td>
                                            {(semesters || []).map(sem => (
                                                <td key={sem.id} className="p-2 text-right">
                                                    <input
                                                        type="number"
                                                        placeholder="0"
                                                        value={parseFeeBuilderAmount(spreadsheetAmounts[vh.id]?.[sem.id]) || ''}
                                                        onChange={e => {
                                                            const val = e.target.value === '' ? 0 : parseFeeBuilderAmount(e.target.value);
                                                            setSpreadsheetAmounts(prev => ({
                                                                ...prev,
                                                                [vh.id]: {
                                                                    ...(prev[vh.id] || {}),
                                                                    [sem.id]: val
                                                                }
                                                            }));
                                                        }}
                                                        className="w-28 px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-right text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-1 focus:ring-indigo-500"
                                                    />
                                                </td>
                                            ))}
                                            <td className="p-2 text-center">
                                                <select
                                                    value={spreadsheetTargets[vh.id] || 'all'}
                                                    onChange={e => {
                                                        const val = e.target.value as any;
                                                        setSpreadsheetTargets(prev => ({
                                                            ...prev,
                                                            [vh.id]: val
                                                        }));
                                                    }}
                                                    className="px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 cursor-pointer outline-none w-full"
                                                >
                                                    <option value="all">All Students</option>
                                                    <option value="boarder">Boarders Only</option>
                                                    <option value="day_scholar">Day Scholars Only</option>
                                                </select>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-100 dark:bg-slate-900 font-extrabold border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                                    <td className="p-4 text-xs font-black">Term / Semester Totals</td>
                                    {(semesters || []).map(sem => (
                                        <td key={sem.id} className="p-4 text-right text-xs font-black text-slate-900 dark:text-white">
                                            KES {getTermTotal(sem.id).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                                        </td>
                                    ))}
                                    <td className="p-4 text-center">
                                        <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">Clearances</span>
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div className="pt-6 border-t border-slate-100 dark:border-slate-850 flex justify-between items-center">
                        <div className="text-slate-500 font-extrabold text-sm">
                            Yearly Cumulative Total: <span className="font-black text-indigo-600 dark:text-indigo-400 text-xl ml-2">KES {getYearlyTotal().toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span>
                        </div>
                        <button 
                            onClick={handleSaveFeeStructure}
                            className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg hover:scale-105 transition-all"
                        >
                            Save Structure Cohort
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
    );
};
