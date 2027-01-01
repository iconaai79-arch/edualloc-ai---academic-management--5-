import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
    AlertTriangle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    Loader2,
    Upload,
    X,
} from 'lucide-react';
import {
    independentTransportService,
    type IndependentRoute,
    type IndependentSubscription,
} from '../../services/independentTransportService';
import { parseStudentSubscriptionRows } from '../../utils/independentTransportUtils';

interface IndependentStudentsImportModalProps {
    operatorId: string;
    routes: IndependentRoute[];
    existingSubscriptions: IndependentSubscription[];
    onClose: () => void;
    onImported: (result: { createdCount: number; skippedCount: number; failedCount: number }) => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const IndependentStudentsImportModal: React.FC<IndependentStudentsImportModalProps> = ({
    operatorId,
    routes,
    existingSubscriptions,
    onClose,
    onImported,
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
    const [sheetNames, setSheetNames] = useState<string[]>([]);
    const [selectedSheet, setSelectedSheet] = useState('');
    const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
    const [fileName, setFileName] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    const [defaultRouteId, setDefaultRouteId] = useState<string>(routes[0]?.id || '');
    const [defaultStatus, setDefaultStatus] = useState<'active' | 'pending'>('active');
    const [skipDuplicates, setSkipDuplicates] = useState(true);
    const [filterMode, setFilterMode] = useState<'all' | 'ready' | 'duplicates' | 'errors'>('all');

    const [parseError, setParseError] = useState<string | null>(null);
    const [importing, setImporting] = useState(false);

    const loadSheet = (wb: XLSX.WorkBook, sheetName: string) => {
        const ws = wb.Sheets[sheetName];
        if (!ws) {
            setRawRows([]);
            return;
        }
        const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
        setRawRows(json);
        setSelectedSheet(sheetName);
    };

    const handleFile = async (file: File | undefined | null) => {
        if (!file) return;
        setParseError(null);
        const ext = file.name.toLowerCase();
        if (!ext.endsWith('.xlsx') && !ext.endsWith('.xls') && !ext.endsWith('.csv')) {
            setParseError('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
            return;
        }
        try {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: 'array' });
            if (!wb.SheetNames.length) {
                setParseError('The uploaded file contains no worksheets.');
                return;
            }
            setWorkbook(wb);
            setSheetNames(wb.SheetNames);
            setFileName(file.name);
            loadSheet(wb, wb.SheetNames[0]);
            setFilterMode('all');
        } catch (err: any) {
            setParseError(err?.message || 'Could not read Excel file. Please check the file format.');
        }
    };

    const handleDownloadTemplate = () => {
        const sampleRoute = routes[0]?.routeName || 'Morning Main Route';
        const sampleSchool = routes[0]?.schoolsServed?.[0] || 'Greenfield Academy';
        const sampleRows = [
            {
                'Student Name': 'Brian Otieno',
                'School Name': sampleSchool,
                'Grade / Class': 'Grade 4',
                'Route Name': sampleRoute,
                'Parent Name': 'John Otieno',
                'Parent Phone': '0712345678',
                'Parent Email': 'john.otieno@example.com',
                'Pickup Landmark': 'Main Stage Gate',
                'Drop-off Landmark': 'Green Court Gate B',
                'Trip Preference': 'Both',
                'Billing Cycle': 'Monthly',
                'Fee Override': '',
                Status: 'Active',
            },
            {
                'Student Name': 'Grace Wanjiku',
                'School Name': sampleSchool,
                'Grade / Class': 'Grade 6',
                'Route Name': sampleRoute,
                'Parent Name': 'Mary Wanjiku',
                'Parent Phone': '0722334455',
                'Parent Email': '',
                'Pickup Landmark': 'Shell Petrol Station',
                'Drop-off Landmark': '',
                'Trip Preference': 'Morning Only',
                'Billing Cycle': 'Termly',
                'Fee Override': '',
                Status: 'Active',
            },
        ];

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(sampleRows);
        ws['!cols'] = [
            { wch: 22 }, { wch: 24 }, { wch: 14 }, { wch: 24 },
            { wch: 20 }, { wch: 16 }, { wch: 26 }, { wch: 22 },
            { wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
        ];
        XLSX.utils.book_append_sheet(wb, ws, 'Students');

        const routeRefRows = routes.map(r => ({
            'Route Name': r.routeName,
            'Pickup Zone': r.pickupZone || '',
            'Schools Served': r.schoolsServed.join(', '),
            'Monthly Fee (KES)': r.monthlyFee,
            'Termly Fee (KES)': r.termlyFee,
            'One-Way %': r.oneWayPct,
        }));
        if (routeRefRows.length > 0) {
            const wsRef = XLSX.utils.json_to_sheet(routeRefRows);
            XLSX.utils.book_append_sheet(wb, wsRef, 'Routes Reference');
        }

        XLSX.writeFile(wb, 'student_transport_subscriptions_template.xlsx');
    };

    const parsed = useMemo(
        () =>
            parseStudentSubscriptionRows(rawRows, routes, {
                defaultRouteId,
                defaultStatus,
                existingSubscriptions: existingSubscriptions.map(s => ({
                    routeId: s.routeId,
                    studentName: s.studentName,
                    parentPhone: s.parentPhone,
                })),
            }),
        [rawRows, routes, defaultRouteId, defaultStatus, existingSubscriptions]
    );

    const rowsToImport = useMemo(
        () =>
            parsed.rows.filter(
                r => r.errors.length === 0 && (!skipDuplicates || !r.isDuplicate)
            ),
        [parsed.rows, skipDuplicates]
    );

    const filteredRows = useMemo(() => {
        if (filterMode === 'ready') return parsed.rows.filter(r => r.errors.length === 0 && (!skipDuplicates || !r.isDuplicate));
        if (filterMode === 'duplicates') return parsed.rows.filter(r => r.isDuplicate);
        if (filterMode === 'errors') return parsed.rows.filter(r => r.errors.length > 0);
        return parsed.rows;
    }, [parsed.rows, filterMode, skipDuplicates]);

    const handleImport = async () => {
        if (rowsToImport.length === 0) return;
        setImporting(true);
        setParseError(null);
        try {
            let totalCreated = 0;
            let totalSkipped = 0;
            let totalFailed = 0;
            const CHUNK_SIZE = 400;

            for (let i = 0; i < rowsToImport.length; i += CHUNK_SIZE) {
                const slice = rowsToImport.slice(i, i + CHUNK_SIZE);
                const res = await independentTransportService.bulkImportSubscriptions({
                    operatorId,
                    skipDuplicates,
                    rows: slice.map(r => ({
                        routeId: r.routeId,
                        studentName: r.studentName,
                        schoolName: r.schoolName,
                        gradeOrClass: r.gradeOrClass || undefined,
                        parentName: r.parentName,
                        parentPhone: r.parentPhone,
                        parentEmail: r.parentEmail || undefined,
                        pickupLandmark: r.pickupLandmark || undefined,
                        dropoffLandmark: r.dropoffLandmark || undefined,
                        tripPreference: r.tripPreference,
                        billingCycle: r.billingCycle,
                        feeAmount: r.feeAmount,
                        status: r.status,
                    })),
                });
                totalCreated += res.createdCount;
                totalSkipped += res.skippedCount;
                totalFailed += res.failedRows.length;
            }

            onImported({ createdCount: totalCreated, skippedCount: totalSkipped, failedCount: totalFailed });
        } catch (err: any) {
            setParseError(err?.message || 'Failed to import students. Please try again.');
        } finally {
            setImporting(false);
        }
    };

    const tripLabel = (p: string) =>
        p === 'to_school' ? 'Morning' : p === 'from_school' ? 'Evening' : 'Both Ways';

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                            <FileSpreadsheet className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Import Student Subscriptions from Excel</h3>
                            <p className="text-xs text-slate-500">Upload .xlsx, .xls, or .csv — phones are normalized &amp; fees calculated automatically.</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-5 flex-1">
                    {/* Controls Row */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400">Default Route (fallback)</label>
                            <select
                                value={defaultRouteId}
                                onChange={e => setDefaultRouteId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                <option value="">-- Require route column --</option>
                                {routes.map(r => (
                                    <option key={r.id} value={r.id}>{r.routeName}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400">Default Status</label>
                            <select
                                value={defaultStatus}
                                onChange={e => setDefaultStatus(e.target.value as 'active' | 'pending')}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                <option value="active">Active</option>
                                <option value="pending">Pending</option>
                            </select>
                        </div>
                        <div className="flex items-center h-9">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={skipDuplicates}
                                    onChange={e => setSkipDuplicates(e.target.checked)}
                                    className="rounded text-indigo-600"
                                />
                                Skip duplicate students
                            </label>
                        </div>
                        <button
                            type="button"
                            onClick={handleDownloadTemplate}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-black uppercase hover:bg-emerald-100"
                        >
                            <Download className="w-3.5 h-3.5" /> Download Template
                        </button>
                    </div>

                    {/* Upload Zone */}
                    <div
                        onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={e => {
                            e.preventDefault();
                            setIsDragging(false);
                            handleFile(e.dataTransfer.files?.[0]);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
                            isDragging
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                                : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-indigo-400'
                        }`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            className="hidden"
                            onChange={e => {
                                handleFile(e.target.files?.[0]);
                                e.target.value = '';
                            }}
                        />
                        <Upload className="w-7 h-7 mx-auto text-indigo-500 mb-2" />
                        {fileName ? (
                            <p className="text-xs font-black text-slate-900 dark:text-white">
                                Loaded: <span className="text-indigo-600">{fileName}</span> ({rawRows.length} rows) — click to replace file
                            </p>
                        ) : (
                            <>
                                <p className="text-xs font-black text-slate-800 dark:text-slate-100">Click or drag &amp; drop your Excel / CSV file here</p>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Expected columns: <strong>Student Name</strong>, <strong>School Name</strong>, <strong>Parent Name</strong>, <strong>Parent Phone</strong> (+ optional Grade, Route Name, Pickup Landmark, Trip Preference, Billing Cycle, Fee Override, Status)
                                </p>
                            </>
                        )}
                    </div>

                    {sheetNames.length > 1 && workbook && (
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase text-slate-400">Worksheet:</span>
                            <select
                                value={selectedSheet}
                                onChange={e => loadSheet(workbook, e.target.value)}
                                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                {sheetNames.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {parseError && (
                        <div className="flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                            <span>{parseError}</span>
                        </div>
                    )}

                    {/* Summary & Preview */}
                    {parsed.summary.total > 0 && (
                        <div className="space-y-3">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Total Rows</p>
                                    <p className="text-xl font-black text-slate-900 dark:text-white">{parsed.summary.total}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                                    <p className="text-[10px] font-black uppercase text-emerald-600">Ready to Import</p>
                                    <p className="text-xl font-black text-emerald-700 dark:text-emerald-300">{rowsToImport.length}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                                    <p className="text-[10px] font-black uppercase text-amber-600">Duplicates</p>
                                    <p className="text-xl font-black text-amber-700 dark:text-amber-300">{parsed.summary.duplicates}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                                    <p className="text-[10px] font-black uppercase text-rose-600">Rows w/ Errors</p>
                                    <p className="text-xl font-black text-rose-700 dark:text-rose-300">{parsed.summary.invalid}</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {([
                                    ['all', `All (${parsed.summary.total})`],
                                    ['ready', `Ready (${rowsToImport.length})`],
                                    ['duplicates', `Duplicates (${parsed.summary.duplicates})`],
                                    ['errors', `Errors (${parsed.summary.invalid})`],
                                ] as const).map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setFilterMode(key)}
                                        className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                                            filterMode === key
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-72 overflow-y-auto">
                                <table className="w-full text-left">
                                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">Row</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">Student</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">School</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">Route</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">Parent / Phone</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400 text-right">Fee</th>
                                            <th className="px-3 py-2 text-[9px] font-black uppercase text-slate-400">Check</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                        {filteredRows.slice(0, 200).map(row => (
                                            <tr
                                                key={row.rowNumber}
                                                className={row.errors.length > 0 ? 'bg-rose-50/40 dark:bg-rose-950/10' : row.isDuplicate ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''}
                                            >
                                                <td className="px-3 py-2 font-mono text-[10px] text-slate-400">{row.rowNumber}</td>
                                                <td className="px-3 py-2 font-bold text-slate-900 dark:text-white">
                                                    {row.studentName || '—'}
                                                    {row.gradeOrClass && <span className="text-[10px] text-slate-400 font-normal"> ({row.gradeOrClass})</span>}
                                                </td>
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{row.schoolName || '—'}</td>
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                                    {row.routeName || row.routeInput || '—'}
                                                    {row.pickupLandmark && <div className="text-[10px] text-slate-400">Pickup: {row.pickupLandmark}</div>}
                                                    {row.dropoffLandmark && <div className="text-[10px] text-slate-400">Drop-off: {row.dropoffLandmark}</div>}
                                                </td>
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                                    {row.parentName || '—'}
                                                    <div className="font-mono text-[10px] text-slate-400">{row.parentPhone || '—'}</div>
                                                </td>
                                                <td className="px-3 py-2 text-right font-black">
                                                    {row.feeAmount > 0 ? fmt(row.feeAmount) : '—'}
                                                    <div className="text-[9px] text-slate-400 uppercase font-normal">{row.billingCycle} • {tripLabel(row.tripPreference)}</div>
                                                </td>
                                                <td className="px-3 py-2">
                                                    {row.errors.length > 0 ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9px] font-black">
                                                            <AlertTriangle className="w-3 h-3" /> {row.errors[0]}
                                                        </span>
                                                    ) : row.isDuplicate ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                                                            Duplicate{skipDuplicates ? ' (skip)' : ''}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black">
                                                            <CheckCircle2 className="w-3 h-3" /> Ready
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {filteredRows.length > 200 && (
                                    <p className="px-3 py-2 text-[10px] text-slate-500 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800">
                                        Showing first 200 of {filteredRows.length} rows. All {rowsToImport.length} ready rows will be imported.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleImport}
                        disabled={importing || rowsToImport.length === 0}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase shadow-sm"
                    >
                        {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {importing ? 'Importing...' : `Import ${rowsToImport.length} Student${rowsToImport.length === 1 ? '' : 's'}`}
                    </button>
                </div>
            </div>
        </div>
    );
};
