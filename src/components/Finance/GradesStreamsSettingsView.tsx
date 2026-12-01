import React, { useState } from 'react';
import type { Course } from '../../types';
import { AcademicCapIcon } from '../icons/AcademicCapIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { apiService } from '../../services/apiService';

export interface GradesStreamsSettingsViewProps {
    institution: any;
    onRefreshData?: () => Promise<void>;
    localCourses: Course[];
    setLocalCourses: React.Dispatch<React.SetStateAction<Course[]>>;
    selectedGradeForStreams: Course | null;
    setSelectedGradeForStreams: React.Dispatch<React.SetStateAction<Course | null>>;
    lastCourseMutationAtRef: React.MutableRefObject<number>;
    scheduleCourseRefresh: () => void;
}

export const GradesStreamsSettingsView: React.FC<GradesStreamsSettingsViewProps> = ({
    institution,
    onRefreshData,
    localCourses,
    setLocalCourses,
    selectedGradeForStreams,
    setSelectedGradeForStreams,
    lastCourseMutationAtRef,
    scheduleCourseRefresh,
}) => {
    const [newGradeName, setNewGradeName] = useState('');
    const [newGradeCode, setNewGradeCode] = useState('');
    const [isCreatingGrade, setIsCreatingGrade] = useState(false);
    const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
    const [editGradeName, setEditGradeName] = useState('');
    const [editGradeCode, setEditGradeCode] = useState('');
    const [newStreamName, setNewStreamName] = useState('');
    const [editingStreamId, setEditingStreamId] = useState<string | null>(null);
    const [editStreamName, setEditStreamName] = useState('');
    const [isSavingStream, setIsSavingStream] = useState(false);

    return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left animate-in fade-in duration-300">
        {/* Left Column: Grades / Courses */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Grade Levels (Courses)</h3>
                <button 
                    onClick={() => {
                        setIsCreatingGrade(!isCreatingGrade);
                        setNewGradeName('');
                        setNewGradeCode('');
                        setEditingGradeId(null);
                    }}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                >
                    {isCreatingGrade ? 'Cancel' : 'Add Grade'}
                </button>
            </div>

            {/* Add Grade Form */}
            {isCreatingGrade && (
                <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-100 dark:border-slate-800/80 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">New Grade Level Details</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Grade Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Grade 3" 
                                value={newGradeName}
                                onChange={e => setNewGradeName(e.target.value)}
                                className="w-full mt-1 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-xl outline-none focus:ring-2 focus:ring-indigo-550 text-xs font-bold text-slate-855 dark:text-white"
                            />
                        </div>
                        <div>
                            <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Code</label>
                            <input 
                                type="text" 
                                placeholder="e.g. G3" 
                                value={newGradeCode}
                                onChange={e => setNewGradeCode(e.target.value)}
                                className="w-full mt-1 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-855 rounded-xl outline-none focus:ring-2 focus:ring-indigo-550 text-xs font-bold text-slate-855 dark:text-white"
                            />
                        </div>
                    </div>
                    <button 
                        onClick={async () => {
                            if (!newGradeName || !newGradeCode) return alert("Please fill in both fields.");
                            const newCourse: Course = {
                                id: `course_${Date.now()}`,
                                name: newGradeName.trim(),
                                code: newGradeCode.trim(),
                                institutionId: institution.id,
                                institution_id: institution.id,
                                departmentId: '',
                                academicLevelId: '',
                                levels: [],
                                streams: []
                            } as any;
                            try {
                                await apiService.saveModuleRecord('courses', newCourse);
                                setLocalCourses(prev => [...(prev || []), newCourse]);
                                const updated = await apiService.fetchModuleRecords<Course>('courses', institution.id, undefined, { bypassCache: true, forceRefresh: true });
                                if (updated && updated.length > 0) {
                                    setLocalCourses(updated);
                                }
                                setIsCreatingGrade(false);
                                setNewGradeName('');
                                setNewGradeCode('');
                                onRefreshData?.();
                                alert("Grade added successfully!");
                            } catch (err: any) {
                                console.error("Failed to add grade:", err);
                                alert(`Failed to add grade: ${err?.message || 'Unknown error'}`);
                            }
                        }}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/20"
                    >
                        Create Grade Level
                    </button>
                </div>
            )}

            {/* Grades List */}
            <div className="space-y-3">
                {localCourses.map(course => {
                    const isEditing = editingGradeId === course.id;
                    const isSelected = selectedGradeForStreams?.id === course.id;
                    return (
                        <div 
                            key={course.id}
                            onClick={() => setSelectedGradeForStreams(course)}
                            className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-3 ${
                                isSelected 
                                ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/60 shadow-sm'
                                : 'bg-slate-50/50 dark:bg-slate-950/30 border-slate-100 dark:border-slate-850 hover:bg-slate-100/30 dark:hover:bg-slate-900/20'
                            }`}
                        >
                            <div className="flex justify-between items-start">
                                {isEditing ? (
                                    <div className="flex-1 space-y-3 pr-4" onClick={e => e.stopPropagation()}>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input 
                                                type="text" 
                                                value={editGradeName}
                                                onChange={e => setEditGradeName(e.target.value)}
                                                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <input 
                                                type="text" 
                                                value={editGradeCode}
                                                onChange={e => setEditGradeCode(e.target.value)}
                                                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                        </div>
                                         <div className="flex gap-2">
                                            <button 
                                                onClick={async () => {
                                                    if (!editGradeName || !editGradeCode) return alert("Fill in fields.");
                                                    const fullCourse: Course = {
                                                        ...course,
                                                        name: editGradeName.trim(),
                                                        code: editGradeCode.trim(),
                                                        institutionId: institution.id,
                                                        institution_id: institution.id
                                                    } as any;
                                                    try {
                                                        await apiService.saveModuleRecord('courses', fullCourse);
                                                        setLocalCourses(prev => (prev || []).map(c => c.id === fullCourse.id ? fullCourse : c));
                                                        setEditingGradeId(null);
                                                        if (selectedGradeForStreams?.id === course.id) {
                                                            setSelectedGradeForStreams(fullCourse);
                                                        }
                                                        const updated = await apiService.fetchModuleRecords<Course>('courses', institution.id, undefined, { bypassCache: true, forceRefresh: true });
                                                        if (updated && updated.length > 0) {
                                                            setLocalCourses(updated);
                                                            if (selectedGradeForStreams?.id === course.id) {
                                                                setSelectedGradeForStreams(updated.find(c => c.id === course.id) || null);
                                                            }
                                                        }
                                                        onRefreshData?.();
                                                    } catch (err: any) {
                                                        console.error("Failed to update grade:", err);
                                                        alert(`Failed to update grade: ${err?.message || 'Unknown error'}`);
                                                    }
                                                }}
                                                className="px-3 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold"
                                            >
                                                Save
                                            </button>
                                            <button 
                                                onClick={() => setEditingGradeId(null)}
                                                className="px-3 py-1 bg-slate-300 text-slate-700 rounded text-[10px] font-bold"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <p className="text-sm font-black text-slate-800 dark:text-white">{course.name}</p>
                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Code: {course.code}</p>
                                    </div>
                                )}

                                <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                                    <button 
                                        onClick={() => {
                                            setEditingGradeId(course.id);
                                            setEditGradeName(course.name);
                                            setEditGradeCode(course.code || '');
                                        }}
                                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors"
                                    >
                                        <PencilIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button 
                                        onClick={async () => {
                                            if (!window.confirm("Are you sure you want to delete this grade?")) return;
                                            try {
                                                await apiService.deleteModuleRecord('courses', course.id);
                                                setLocalCourses(prev => (prev || []).filter(c => c.id !== course.id));
                                                if (selectedGradeForStreams?.id === course.id) {
                                                    setSelectedGradeForStreams(null);
                                                }
                                                const updated = await apiService.fetchModuleRecords<Course>('courses', institution.id);
                                                setLocalCourses(updated || []);
                                                onRefreshData?.();
                                            } catch (err: any) {
                                                console.error("Failed to delete grade:", err);
                                                alert(`Failed to delete grade: ${err?.message || 'Unknown error'}`);
                                            }
                                        }}
                                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                                    >
                                        <TrashIcon className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5 mt-1">
                                {(course.levels || []).map(lvl => (
                                    <span key={lvl.id} className="text-[9px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-750">
                                        {lvl.name}
                                    </span>
                                ))}
                                {(course.levels || []).length === 0 && (
                                    <span className="text-[9px] text-slate-400 font-bold italic">No streams allocated</span>
                                )}
                            </div>
                        </div>
                    );
                })}

                {localCourses.length === 0 && (
                    <div className="py-12 text-center text-slate-400 text-xs font-medium">
                        No grade levels registered. Click "Add Grade" to set one up.
                    </div>
                )}
            </div>
        </div>

        {/* Right Column: Streams management */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
            {selectedGradeForStreams ? (
                <div className="space-y-6">
                    <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                        <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Streams for {selectedGradeForStreams.name}</h3>
                        <p className="text-xs text-slate-500 font-semibold mt-0.5">Define stream names or divisions assigned to this grade level.</p>
                    </div>

                    {/* Add Stream Section */}
                    <div className="flex gap-2">
                        <input 
                            type="text" 
                            placeholder="Add new stream (e.g. East)"
                            value={newStreamName}
                            onChange={e => setNewStreamName(e.target.value)}
                            onKeyDown={async (e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    const btn = document.getElementById('btn-add-finance-stream');
                                    if (btn) btn.click();
                                }
                            }}
                            className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-bold text-slate-800 dark:text-white"
                        />
                        <button 
                            id="btn-add-finance-stream"
                            disabled={isSavingStream}
                            onClick={async () => {
                                if (isSavingStream) return;
                                const trimmedStream = newStreamName.trim();
                                if (!trimmedStream) return alert("Enter stream name.");
                                
                                // Always read the latest version of the selected grade from localCourses to avoid stale snapshots
                                const latestGrade = (localCourses || []).find(c => c.id === selectedGradeForStreams.id) || selectedGradeForStreams;
                                const existingLevels = latestGrade.levels || [];
                                if (existingLevels.some(l => l.name.toLowerCase() === trimmedStream.toLowerCase())) {
                                    return alert(`Stream "${trimmedStream}" already exists for this grade.`);
                                }

                                const newLevel = {
                                    id: `lvl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                                    name: trimmedStream,
                                    subjectIds: [],
                                    subjectMetadata: []
                                };
                                const updatedLevels = [...existingLevels, newLevel];
                                const updatedStreams = Array.from(new Set([...(latestGrade.streams || []), ...existingLevels.map(l => l.name), trimmedStream]));
                                
                                const fullCourse: Course = {
                                    ...latestGrade,
                                    levels: updatedLevels,
                                    streams: updatedStreams,
                                    institutionId: institution.id,
                                    institution_id: institution.id
                                } as any;

                                setIsSavingStream(true);
                                lastCourseMutationAtRef.current = Date.now();
                                // Update local state immediately so consecutive additions always see the latest list
                                setLocalCourses(prev => (prev || []).map(c => c.id === fullCourse.id ? fullCourse : c));
                                setSelectedGradeForStreams(fullCourse);
                                setNewStreamName('');

                                try {
                                    await apiService.saveModuleRecord('courses', fullCourse);
                                    lastCourseMutationAtRef.current = Date.now();
                                    scheduleCourseRefresh();
                                } catch (err: any) {
                                    console.error("Failed to save stream:", err);
                                    // Revert on failure
                                    setLocalCourses(prev => (prev || []).map(c => c.id === latestGrade.id ? latestGrade : c));
                                    setSelectedGradeForStreams(latestGrade);
                                    setNewStreamName(trimmedStream);
                                    alert(`Failed to save stream: ${err?.message || 'Unknown error'}`);
                                } finally {
                                    setIsSavingStream(false);
                                }
                            }}
                            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/20 whitespace-nowrap cursor-pointer"
                        >
                            {isSavingStream ? 'Saving...' : 'Add Stream'}
                        </button>
                    </div>

                    {/* Streams List */}
                    <div className="space-y-2">
                        {(selectedGradeForStreams.levels || []).map(lvl => {
                            const isEditingStream = editingStreamId === lvl.id;
                            return (
                                <div key={lvl.id} className="flex justify-between items-center p-4 bg-slate-50/50 dark:bg-slate-955/20 border border-slate-100 dark:border-slate-850 rounded-xl">
                                    {isEditingStream ? (
                                        <div className="flex items-center gap-2 flex-1 pr-4">
                                            <input 
                                                type="text" 
                                                value={editStreamName}
                                                onChange={e => setEditStreamName(e.target.value)}
                                                onKeyDown={async (e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        const btn = document.getElementById(`btn-save-stream-${lvl.id}`);
                                                        if (btn) btn.click();
                                                    }
                                                }}
                                                className="flex-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <button 
                                                id={`btn-save-stream-${lvl.id}`}
                                                disabled={isSavingStream}
                                                onClick={async () => {
                                                    if (isSavingStream) return;
                                                    const trimmed = editStreamName.trim();
                                                    if (!trimmed) return;
                                                    const latestGrade = (localCourses || []).find(c => c.id === selectedGradeForStreams.id) || selectedGradeForStreams;
                                                    const updatedLevels = (latestGrade.levels || []).map(l => 
                                                        l.id === lvl.id ? { ...l, name: trimmed } : l
                                                    );
                                                    const updatedStreams = updatedLevels.map(l => l.name);
                                                    const fullCourse: Course = {
                                                        ...latestGrade,
                                                        levels: updatedLevels,
                                                        streams: updatedStreams,
                                                        institutionId: institution.id,
                                                        institution_id: institution.id
                                                    } as any;

                                                    setIsSavingStream(true);
                                                    lastCourseMutationAtRef.current = Date.now();
                                                    setLocalCourses(prev => (prev || []).map(c => c.id === fullCourse.id ? fullCourse : c));
                                                    setSelectedGradeForStreams(fullCourse);
                                                    setEditingStreamId(null);

                                                    try {
                                                        await apiService.saveModuleRecord('courses', fullCourse);
                                                        lastCourseMutationAtRef.current = Date.now();
                                                        scheduleCourseRefresh();
                                                    } catch (err: any) {
                                                        console.error("Failed to update stream:", err);
                                                        setLocalCourses(prev => (prev || []).map(c => c.id === latestGrade.id ? latestGrade : c));
                                                        setSelectedGradeForStreams(latestGrade);
                                                        alert(`Failed to update stream: ${err?.message || 'Unknown error'}`);
                                                    } finally {
                                                        setIsSavingStream(false);
                                                    }
                                                }}
                                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                                            >
                                                Save
                                            </button>
                                            <button 
                                                onClick={() => setEditingStreamId(null)}
                                                className="px-3 py-1.5 bg-slate-300 hover:bg-slate-400 text-slate-700 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{lvl.name}</span>
                                            <div className="flex gap-1">
                                                <button 
                                                    onClick={() => {
                                                        setEditingStreamId(lvl.id);
                                                        setEditStreamName(lvl.name);
                                                    }}
                                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    <PencilIcon className="w-3.5 h-3.5" />
                                                </button>
                                                <button 
                                                    disabled={isSavingStream}
                                                    onClick={async () => {
                                                        if (isSavingStream) return;
                                                        if (!window.confirm("Are you sure you want to delete this stream?")) return;
                                                        const latestGrade = (localCourses || []).find(c => c.id === selectedGradeForStreams.id) || selectedGradeForStreams;
                                                        const updatedLevels = (latestGrade.levels || []).filter(l => l.id !== lvl.id);
                                                        const updatedStreams = updatedLevels.map(l => l.name);
                                                        const fullCourse: Course = {
                                                            ...latestGrade,
                                                            levels: updatedLevels,
                                                            streams: updatedStreams,
                                                            institutionId: institution.id,
                                                            institution_id: institution.id
                                                        } as any;

                                                        setIsSavingStream(true);
                                                        lastCourseMutationAtRef.current = Date.now();
                                                        setLocalCourses(prev => (prev || []).map(c => c.id === fullCourse.id ? fullCourse : c));
                                                        setSelectedGradeForStreams(fullCourse);

                                                        try {
                                                            await apiService.saveModuleRecord('courses', fullCourse);
                                                            lastCourseMutationAtRef.current = Date.now();
                                                            scheduleCourseRefresh();
                                                        } catch (err: any) {
                                                            console.error("Failed to delete stream:", err);
                                                            setLocalCourses(prev => (prev || []).map(c => c.id === latestGrade.id ? latestGrade : c));
                                                            setSelectedGradeForStreams(latestGrade);
                                                            alert(`Failed to delete stream: ${err?.message || 'Unknown error'}`);
                                                        } finally {
                                                            setIsSavingStream(false);
                                                        }
                                                    }}
                                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    <TrashIcon className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            );
                        })}

                        {(selectedGradeForStreams.levels || []).length === 0 && (
                            <div className="py-8 text-center text-slate-450 text-xs font-semibold italic">
                                No streams configured for this grade level.
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="h-full min-h-[300px] flex flex-col justify-center items-center text-center p-6 space-y-3">
                    <div className="w-12 h-12 bg-slate-50 dark:bg-slate-950/60 rounded-full flex justify-center items-center">
                        <AcademicCapIcon className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">No Grade Selected</p>
                        <p className="text-xs text-slate-450 mt-1 max-w-[240px]">Select a grade level from the list on the left to manage and view its allocated streams.</p>
                    </div>
                </div>
            )}
        </div>
    </div>
    );
};
