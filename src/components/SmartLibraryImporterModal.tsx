import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Book, Institution } from '../types';
import { XIcon } from './icons/XIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ArrowUpTrayIcon } from './icons/ArrowUpTrayIcon';
import { analyzeBookSpreadsheet } from '../services/geminiService';
import { getNextAccessionNumber, normAcc } from '../utils/accessionUtils';
import { matchLiveGradeDetailed } from '../utils/libraryUtils';
import * as XLSX from 'xlsx';

type BookMappingField = 'title' | 'author' | 'isbn' | 'accessionNumber' | 'category' | 'grade' | 'location' | 'quantity';
const ALL_BOOK_MAPPING_FIELDS: BookMappingField[] = ['title', 'author', 'isbn', 'accessionNumber', 'category', 'grade', 'location', 'quantity'];
const REQUIRED_BOOK_MAPPING_FIELDS: BookMappingField[] = ['title', 'author', 'quantity'];

interface SmartLibraryImporterModalProps {
    onClose: () => void;
    onImport: (
        items: any[],
        onProgress?: (progress: { done: number; total: number; batch: number; totalBatches: number }) => void
    ) => Promise<void>;
    institutionId: string;
    existingBooks?: Book[];
    liveGrades?: string[];
}

const guessHeaderMapping = (headers: string[]): Record<BookMappingField, string | null> => {
    const findMatch = (candidates: string[]): string | null => {
        for (const candidate of candidates) {
            const found = headers.find(h => h.toLowerCase().trim().includes(candidate.toLowerCase()));
            if (found) return found;
        }
        return null;
    };

    return {
        title: findMatch(['title', 'book name', 'book title', 'name', 'heading']),
        author: findMatch(['author', 'writer', 'by', 'author name']),
        isbn: findMatch(['isbn', 'isbn13', 'isbn10', 'barcode', 'code']),
        accessionNumber: findMatch(['accession', 'acc no', 'acc_no', 'acc', 'reg no', 'book id']),
        category: findMatch(['category', 'genre', 'subject', 'classification', 'type']),
        grade: findMatch(['target grade', 'grade', 'class level', 'academic level', 'level', 'form', 'class']),
        location: findMatch(['location', 'shelf', 'rack', 'cabinet', 'room']),
        quantity: findMatch(['quantity', 'qty', 'copies', 'count', 'stock', 'amount', 'total'])
    };
};

export const SmartLibraryImporterModal: React.FC<SmartLibraryImporterModalProps> = ({
    onClose, onImport, institutionId, existingBooks = [], liveGrades = []
}) => {
    const [step, setStep] = useState<'upload' | 'mapping' | 'preview' | 'importing' | 'finalizing' | 'success' | 'error'>('upload');
    const [fileHeaders, setFileHeaders] = useState<string[]>([]);
    const [userMapping, setUserMapping] = useState<Record<BookMappingField, string | null>>(ALL_BOOK_MAPPING_FIELDS.reduce((acc, field) => ({ ...acc, [field]: null }), {} as Record<BookMappingField, string | null>));
    const [defaultGrade, setDefaultGrade] = useState<string>('');
    const [bulkPreviewGrade, setBulkPreviewGrade] = useState<string>('');
    const [parsedData, setParsedData] = useState<{ valid: any[], invalid: { row: any, error: string }[] } | null>(null);
    const [importProgress, setImportProgress] = useState<{ done: number; total: number; batch: number; totalBatches: number } | null>(null);
    const [errorMessage, setErrorMessage] = useState('');
    const [rawData, setRawData] = useState<any[]>([]);

    const gradeOptions = React.useMemo(() => {
        const seen = new Set<string>(['all levels']);
        const extras: string[] = [];
        liveGrades.forEach(g => {
            const clean = String(g || '').trim();
            if (!clean) return;
            const k = clean.toLowerCase();
            if (seen.has(k)) return;
            seen.add(k);
            extras.push(clean);
        });
        return ['All Levels', ...extras];
    }, [liveGrades]);

    const handleFileSelect = (selectedFile: File) => {
        setStep('importing');
        setErrorMessage('');

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const jsonHeaders: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (jsonHeaders.length < 1) throw new Error("Spreadsheet is empty.");

                const headers = jsonHeaders[0].filter((h: any) => h != null && h !== '');
                setFileHeaders(headers);

                const jsonData = XLSX.utils.sheet_to_json(worksheet);
                setRawData(jsonData);

                // Run Heuristic Guessing First (instant, zero network latency)
                const guessedMapping = guessHeaderMapping(headers);
                const missingRequired = REQUIRED_BOOK_MAPPING_FIELDS.some(f => !guessedMapping[f]);

                // Only call Gemini AI when heuristic matching missed a required column, with a 4s timeout
                let aiMapping: Record<string, string | null> = {};
                if (missingRequired) {
                    try {
                        aiMapping = await Promise.race([
                            analyzeBookSpreadsheet(headers),
                            new Promise<Record<string, string | null>>((_, reject) =>
                                setTimeout(() => reject(new Error('AI mapping timeout')), 4000)
                            )
                        ]);
                    } catch (aiErr) {
                        console.warn("AI Mapping unavailable, falling back to heuristic matching:", aiErr);
                    }
                }

                const initialMapping: any = { ...guessedMapping };
                Object.keys(aiMapping).forEach(key => {
                    if (ALL_BOOK_MAPPING_FIELDS.includes(key as any) && aiMapping[key] && !initialMapping[key]) {
                        initialMapping[key] = aiMapping[key];
                    }
                });

                setUserMapping(initialMapping);
                setStep('mapping');
            } catch (error: any) {
                setErrorMessage(error.message || 'Failed to process spreadsheet.');
                setStep('error');
            }
        };
        reader.readAsArrayBuffer(selectedFile);
    };

    const handleMappingChange = (field: BookMappingField, value: string | null) => {
        setUserMapping(prev => ({ ...prev, [field]: value }));
    };

    const handleConfirmMapping = () => {
        if (!userMapping) return;

        const missingFields = REQUIRED_BOOK_MAPPING_FIELDS.filter(f => !userMapping[f]);
        if (missingFields.length > 0) {
            alert(`Please map required fields: ${missingFields.map(f => f.replace(/([A-Z])/g, ' $1')).join(', ')}.`);
            return;
        }

        const validItems: any[] = [];
        const invalidRows: { row: any, error: string }[] = [];

        // Build a tracking set & O(1) sequence generator once instead of rescanning all books per row
        const usedAccs = new Set<string>();
        (existingBooks || []).forEach(b => {
            const acc = normAcc(b.accessionNumber);
            if (acc) usedAccs.add(acc);
        });

        const seedSample = getNextAccessionNumber(existingBooks || []);
        const seedMatch = seedSample.match(/^(.*?)(\d+)$/);
        const seqPrefix = seedMatch ? seedMatch[1] : 'ACC-';
        const seqPad = seedMatch ? seedMatch[2].length : 5;
        let seqCounter = seedMatch ? parseInt(seedMatch[2], 10) : 1;

        const allocateNextAcc = (rawSeed?: string): string => {
            if (rawSeed) {
                const trimmed = rawSeed.trim().toUpperCase();
                const m = trimmed.match(/^(.*?)(\d+)$/);
                if (m) {
                    const p = m[1];
                    const pad = m[2].length;
                    let n = parseInt(m[2], 10);
                    for (let k = 0; k < 50000; k++) {
                        n++;
                        const cand = `${p}${String(n).padStart(pad, '0')}`;
                        if (!usedAccs.has(cand)) return cand;
                    }
                }
            }
            while (true) {
                const cand = `${seqPrefix}${String(seqCounter).padStart(seqPad, '0')}`;
                seqCounter++;
                if (!usedAccs.has(cand)) return cand;
            }
        };

        const batchTs = Date.now();
        const batchIso = new Date().toISOString();

        (rawData || []).forEach((row, idx) => {
            try {
                const title = row[userMapping.title!];
                const author = row[userMapping.author!];
                const quantity = parseInt(row[userMapping.quantity!] || '1');

                if (!title || !author) {
                    throw new Error("Missing required fields (Title or Author).");
                }

                const rawAccNo = userMapping.accessionNumber ? String(row[userMapping.accessionNumber] || '').trim() : '';
                let finalAccNo = normAcc(rawAccNo);
                let wasAutoAssigned = false;

                if (!finalAccNo || usedAccs.has(finalAccNo)) {
                    finalAccNo = allocateNextAcc(finalAccNo || undefined);
                    wasAutoAssigned = true;
                }

                usedAccs.add(finalAccNo);

                const isbn = userMapping.isbn ? String(row[userMapping.isbn] || '') : '';
                const category = userMapping.category ? String(row[userMapping.category] || 'General') : 'General';
                const location = userMapping.location ? String(row[userMapping.location] || '') : '';
                const rawGrade = userMapping.grade ? String(row[userMapping.grade] || '').trim() : '';
                const gradeMatch = rawGrade ? matchLiveGradeDetailed(rawGrade, gradeOptions) : null;
                const resolvedGrade = rawGrade ? gradeMatch!.value : defaultGrade;
                const gradeAutoMapped = Boolean(
                    gradeMatch &&
                    gradeMatch.matched &&
                    (gradeMatch.strategy === 'alias' || gradeMatch.strategy === 'number')
                );
                const gradeNeedsReview = Boolean(
                    gradeMatch &&
                    !gradeMatch.matched &&
                    (gradeMatch.strategy === 'ambiguous' || gradeMatch.strategy === 'unmatched')
                );

                validItems.push({
                    id: `bk_${batchTs}_${idx}_${Math.random().toString(36).substr(2, 6)}`,
                    title: String(title).trim(),
                    author: String(author).trim(),
                    isbn: String(isbn).trim(),
                    accessionNumber: finalAccNo,
                    category: String(category).trim(),
                    grade: resolvedGrade || undefined,
                    gradeRaw: rawGrade || undefined,
                    gradeAutoMapped,
                    gradeNeedsReview,
                    gradeCandidates: gradeMatch?.candidates,
                    location: String(location).trim(),
                    quantity: isNaN(quantity) ? 1 : quantity,
                    available: isNaN(quantity) ? 1 : quantity,
                    institutionId,
                    addedDate: batchIso,
                    wasAutoAssigned
                });

            } catch (e: any) {
                invalidRows.push({ row, error: e.message });
            }
        });

        setParsedData({ valid: validItems, invalid: invalidRows });
        setStep('preview');
    };

    const handleFinalImport = async () => {
        if (!parsedData?.valid) return;
        setStep('finalizing');
        setImportProgress({ done: 0, total: parsedData.valid.length, batch: 1, totalBatches: Math.max(1, Math.ceil(parsedData.valid.length / 200)) });

        try {
            const cleanItems = parsedData.valid.map(
                ({ gradeRaw: _gr, gradeAutoMapped: _ga, gradeNeedsReview: _gn, gradeCandidates: _gc, wasAutoAssigned: _wa, ...rest }) => rest
            );
            await onImport(cleanItems, (p) => setImportProgress(p));
            setStep('success');
        } catch (err: any) {
            setErrorMessage(err.message || "Failed to save data.");
            setStep('error');
        }
    };

    const modalContent = (
        <div className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 md:p-6 overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                    <div className="flex items-center gap-2">
                        <span className="p-2 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-xl">📚</span>
                        <h3 className="text-xl font-black uppercase tracking-tight text-slate-900 dark:text-white">Smart Library Batch Importer</h3>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"><XIcon className="w-6 h-6 text-slate-500" /></button>
                </div>

                <div className="p-8 flex-grow overflow-y-auto">
                    {step === 'upload' && (
                        <div className="text-center p-12 border-4 border-dashed border-slate-200 dark:border-slate-800 rounded-[2.5rem] bg-slate-50 dark:bg-slate-950/50">
                            <ArrowUpTrayIcon className="w-16 h-16 mx-auto text-indigo-500 mb-4" />
                            <h4 className="text-lg font-bold mb-2 text-slate-900 dark:text-white">Upload Book Catalog Spreadsheet</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Select an Excel (.xlsx, .xls) or CSV file containing your book list.</p>
                            <label className="bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs tracking-wider px-10 py-4 inline-block cursor-pointer shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all active:scale-95">
                                Select File
                                <input type="file" onChange={e => e.target.files?.[0] && handleFileSelect(e.target.files[0])} accept=".xlsx, .xls, .csv" className="hidden" />
                            </label>
                        </div>
                    )}

                    {step === 'mapping' && (
                        <div className="space-y-6">
                            <div className="flex items-center gap-2 mb-4">
                                <SparklesIcon className="w-6 h-6 text-indigo-500" />
                                <h4 className="font-bold text-lg text-slate-900 dark:text-white">Confirm Spreadsheet Header Mapping</h4>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {ALL_BOOK_MAPPING_FIELDS.map(field => (
                                    <div key={field} className="flex flex-col gap-2 p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <label className="text-xs font-black uppercase tracking-widest text-slate-400">
                                            {field.replace(/([A-Z])/g, ' $1')} {REQUIRED_BOOK_MAPPING_FIELDS.includes(field) && <span className="text-red-500">*</span>}
                                        </label>
                                        <select value={userMapping[field] || ''} onChange={e => handleMappingChange(field, e.target.value || null)} className="w-full px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-900 dark:text-white">
                                            <option value="">-- Choose Spreadsheet Header --</option>
                                            {fileHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                                        </select>
                                    </div>
                                ))}
                            </div>
                            <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100 dark:border-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <p className="text-xs font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Default Target Grade (Live Grades)</p>
                                    <p className="text-[11px] text-slate-600 dark:text-slate-400">Used when no Grade column is mapped or a row&apos;s Grade cell is blank.</p>
                                </div>
                                <select
                                    value={defaultGrade}
                                    onChange={e => setDefaultGrade(e.target.value)}
                                    className="sm:w-64 px-4 py-2.5 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
                                >
                                    <option value="">-- Leave Blank (Optional) --</option>
                                    {gradeOptions.map(g => (
                                        <option key={g} value={g}>{g}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex justify-end pt-4">
                                <button onClick={handleConfirmMapping} className="bg-indigo-600 text-white px-10 py-3.5 rounded-2xl font-black uppercase tracking-wider text-xs shadow-lg shadow-indigo-500/20 hover:bg-indigo-700">Review & Preview Books</button>
                            </div>
                        </div>
                    )}

                    {step === 'preview' && (
                        <div className="space-y-4 animate-fade-in-up">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <h4 className="font-black text-xl tracking-tight text-slate-900 dark:text-white">Import Preview ({parsedData?.valid.length} books)</h4>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <select
                                        value={bulkPreviewGrade}
                                        onChange={e => setBulkPreviewGrade(e.target.value)}
                                        className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                                    >
                                        <option value="">-- Set Grade for All --</option>
                                        {gradeOptions.map(g => (
                                            <option key={g} value={g}>{g}</option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!parsedData) return;
                                            setParsedData({
                                                ...parsedData,
                                                valid: parsedData.valid.map(item => ({
                                                    ...item,
                                                    grade: bulkPreviewGrade || undefined,
                                                    gradeAutoMapped: false,
                                                    gradeNeedsReview: false,
                                                    gradeCandidates: undefined
                                                }))
                                            });
                                        }}
                                        className="px-3.5 py-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-indigo-100 cursor-pointer"
                                    >
                                        Apply to All
                                    </button>
                                </div>
                            </div>
                            <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
                                <table className="min-w-full divide-y divide-slate-100 dark:divide-slate-800">
                                    <thead className="bg-slate-50 dark:bg-slate-950">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">Accession No</th>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">Book Title</th>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">Author</th>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">ISBN</th>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">Category / Shelf</th>
                                            <th className="px-4 py-3 text-left text-[10px] font-black uppercase text-slate-500">Grade</th>
                                            <th className="px-4 py-3 text-center text-[10px] font-black uppercase text-slate-500">Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {parsedData?.valid.slice(0, 25).map((v, i) => (
                                            <tr key={i} className="bg-white dark:bg-slate-900">
                                                <td className="px-4 py-3 text-xs font-mono font-bold whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded">
                                                            {v.accessionNumber}
                                                        </span>
                                                        {v.wasAutoAssigned && (
                                                            <span className="text-[8px] font-black uppercase tracking-tight bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded" title="Accession number was auto-generated to prevent duplicates">
                                                                Unique ID
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">{v.title}</td>
                                                <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{v.author}</td>
                                                <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{v.isbn || 'N/A'}</td>
                                                <td className="px-4 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-bold">{v.category || 'General'}</span>
                                                    {v.location ? <span className="ml-1 text-slate-400">({v.location})</span> : ''}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex flex-col gap-1">
                                                        <select
                                                            value={v.grade || ''}
                                                            onChange={e => {
                                                                const nextGrade = e.target.value;
                                                                setParsedData(prev => prev ? {
                                                                    ...prev,
                                                                    valid: prev.valid.map((row, rowIdx) => rowIdx === i ? {
                                                                        ...row,
                                                                        grade: nextGrade || undefined,
                                                                        gradeAutoMapped: false,
                                                                        gradeNeedsReview: false,
                                                                        gradeCandidates: undefined
                                                                    } : row)
                                                                } : prev);
                                                            }}
                                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer border ${
                                                                v.gradeNeedsReview
                                                                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-800 dark:text-amber-200'
                                                                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                                                            }`}
                                                        >
                                                            <option value="">None</option>
                                                            {gradeOptions.map(g => (
                                                                <option key={g} value={g}>{g}</option>
                                                            ))}
                                                            {v.grade && !gradeOptions.some(g => g.toLowerCase() === String(v.grade).toLowerCase()) && (
                                                                <option value={v.grade}>{v.grade}</option>
                                                            )}
                                                        </select>
                                                        {v.gradeAutoMapped && v.gradeRaw && (
                                                            <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                Auto: &ldquo;{v.gradeRaw}&rdquo; → {v.grade}
                                                            </span>
                                                        )}
                                                        {v.gradeNeedsReview && (
                                                            <span className="text-[9px] font-bold text-amber-600 dark:text-amber-400">
                                                                {v.gradeCandidates?.length
                                                                    ? `Choose: ${v.gradeCandidates.join(' / ')}`
                                                                    : 'Not in live grades'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-sm font-black text-center text-emerald-600">{v.quantity}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {parsedData && parsedData.valid.length > 25 && (
                                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    Showing first 25 of {parsedData.valid.length} books. Use &ldquo;Apply to All&rdquo; above to assign a live grade to every row.
                                </p>
                            )}
                            <div className="flex justify-end pt-4 gap-3">
                                <button onClick={() => setStep('upload')} className="px-6 py-3.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black uppercase text-xs">Restart</button>
                                <button onClick={handleFinalImport} className="bg-indigo-600 text-white px-10 py-3.5 rounded-2xl font-black uppercase text-xs shadow-lg shadow-indigo-500/20">Confirm & Import</button>
                            </div>
                        </div>
                    )}

                    {(step === 'importing' || step === 'finalizing') && (
                        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                            <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                            <h4 className="text-xl font-bold text-slate-900 dark:text-white">
                                {step === 'finalizing' ? 'Saving Books in Bulk...' : 'Processing Spreadsheet...'}
                            </h4>
                            {step === 'finalizing' && importProgress && (
                                <div className="w-full max-w-md space-y-2">
                                    <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-indigo-600 transition-all duration-200"
                                            style={{ width: `${Math.min(100, Math.round((importProgress.done / Math.max(1, importProgress.total)) * 100))}%` }}
                                        />
                                    </div>
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                        Batch {importProgress.batch} of {importProgress.totalBatches} • {importProgress.done.toLocaleString()} / {importProgress.total.toLocaleString()} books saved
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {step === 'success' && (
                        <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                            <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-[2rem] flex items-center justify-center mb-6">
                                <CheckCircleIcon className="w-10 h-10" />
                            </div>
                            <h4 className="text-2xl font-black uppercase mb-2 text-slate-900 dark:text-white">Import Successful</h4>
                            <p className="text-slate-500 dark:text-slate-400 mb-8">{parsedData?.valid.length} books added to your library catalog.</p>
                            <button onClick={onClose} className="px-10 py-3.5 bg-indigo-600 text-white rounded-2xl font-black uppercase text-xs shadow-lg">Done</button>
                        </div>
                    )}

                    {step === 'error' && (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="w-20 h-20 bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 rounded-[2rem] flex items-center justify-center mb-6">
                                <XIcon className="w-10 h-10" />
                            </div>
                            <h4 className="text-2xl font-black uppercase text-rose-600">Import Error</h4>
                            <p className="text-slate-500 dark:text-slate-400 mb-8">{errorMessage}</p>
                            <button onClick={onClose} className="px-10 py-3.5 bg-slate-900 text-white rounded-2xl font-black uppercase text-xs">Close</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};
