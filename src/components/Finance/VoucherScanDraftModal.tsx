import React, { useMemo, useRef, useState } from 'react';
import {
    Camera, Upload, Sparkles, CheckCircle2, AlertTriangle, Trash2, Plus,
    Eye, X, Loader2, FileSpreadsheet, Layers, CheckSquare, Square, ZoomIn
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Expense, Institution, User, VoteHead } from '../../types';
import { apiService } from '../../services/apiService';
import { checkSingleDateClosedFyGuard, FinancialYearPeriod } from '../../utils/financialYearLock';

export interface VoucherDraftRow {
    rowId: string;
    sourceImageId: string;
    sourceFileName: string;
    imageDataUrl: string;
    selected: boolean;
    date: string;
    voucherNumber: string;
    payeeName: string;
    description: string;
    category: string;
    voteHeadId: string;
    bankAccountId: string;
    paymentMethod: string;
    paymentReference: string;
    approvedBy: string;
    amount: number;
    confidence: 'high' | 'medium' | 'low';
    voucherExpectedTotal: number;
    notes: string;
}

interface VoucherScanDraftModalProps {
    isOpen: boolean;
    onClose: () => void;
    institution: Institution;
    currentUser: User | null;
    voteHeads: VoteHead[];
    bankAccounts: any[];
    existingExpenses: Expense[];
    closedFinancialYears: FinancialYearPeriod[];
    onPostExpense: (expensePayload: any) => Promise<void> | void;
    onLogAction?: (action: string) => Promise<void> | void;
}

const EXPENSE_CATEGORIES = ['Salaries', 'Utilities', 'Maintenance', 'Supplies', 'Marketing', 'Taxes', 'Other'];
const PAYMENT_METHODS = ['Cash', 'Cheque', 'M-Pesa', 'EFT', 'Bank Transfer'];

const compressImageFileToDataUrl = (file: File, maxDimension = 1600, quality = 0.85): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => resolve(String(reader.result || ''));
            img.onload = () => {
                let { width, height } = img;
                if (width > maxDimension || height > maxDimension) {
                    const ratio = Math.min(maxDimension / width, maxDimension / height);
                    width = Math.round(width * ratio);
                    height = Math.round(height * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(String(reader.result || ''));
                    return;
                }
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
    });
};

const dataUrlToFile = (dataUrl: string, fileName: string): File | null => {
    try {
        const parts = dataUrl.split(',');
        if (parts.length < 2) return null;
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) u8arr[n] = bstr.charCodeAt(n);
        return new File([u8arr], fileName, { type: mime });
    } catch {
        return null;
    }
};

export const VoucherScanDraftModal: React.FC<VoucherScanDraftModalProps> = ({
    isOpen,
    onClose,
    institution,
    currentUser,
    voteHeads,
    bankAccounts,
    existingExpenses,
    closedFinancialYears,
    onPostExpense,
    onLogAction
}) => {
    const [rows, setRows] = useState<VoucherDraftRow[]>([]);
    const [isScanning, setIsScanning] = useState(false);
    const [scanProgress, setScanProgress] = useState<{ current: number; total: number; label: string }>({ current: 0, total: 0, label: '' });
    const [isPosting, setIsPosting] = useState(false);
    const [postProgress, setPostProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
    const [previewRowId, setPreviewRowId] = useState<string | null>(null);
    const [bulkBankId, setBulkBankId] = useState('');
    const [bulkVoteHeadId, setBulkVoteHeadId] = useState('');
    const [bulkMethod, setBulkMethod] = useState('');
    const [attachPhotosOnPost, setAttachPhotosOnPost] = useState(true);
    const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const cameraInputRef = useRef<HTMLInputElement | null>(null);

    const existingPvSet = useMemo(() => {
        const set = new Set<string>();
        (existingExpenses || []).forEach(exp => {
            const ref = String(exp.referenceNumber || (exp as any).reference_number || '').trim().toUpperCase();
            if (ref && ref !== 'N/A') set.add(ref);
        });
        return set;
    }, [existingExpenses]);

    // Check per-source-image sum vs voucher expected total
    const sourceImageSumMap = useMemo(() => {
        const map = new Map<string, number>();
        rows.forEach(r => {
            if (!r.sourceImageId) return;
            map.set(r.sourceImageId, (map.get(r.sourceImageId) || 0) + (Number(r.amount) || 0));
        });
        return map;
    }, [rows]);

    if (!isOpen) return null;

    const matchVoteHeadId = (hint: string): string => {
        const norm = String(hint || '').trim().toLowerCase();
        if (!norm || !voteHeads?.length) return '';
        const exact = voteHeads.find(v => String(v.name || '').trim().toLowerCase() === norm);
        if (exact) return exact.id;
        const partial = voteHeads.find(v => {
            const vn = String(v.name || '').trim().toLowerCase();
            return vn.includes(norm) || norm.includes(vn);
        });
        return partial?.id || '';
    };

    const matchBankAccountId = (hint: string): string => {
        const norm = String(hint || '').trim().toLowerCase();
        if (!norm || !bankAccounts?.length) return '';
        const found = bankAccounts.find(ba => {
            const label = `${ba.bankName || ba.bank_name || ''} ${ba.accountName || ba.account_name || ''} ${ba.accountNumber || ba.account_number || ''}`.toLowerCase();
            return label.includes(norm);
        });
        return found?.id || '';
    };

    const normalizeCategory = (raw: string): string => {
        const norm = String(raw || '').trim().toLowerCase();
        const found = EXPENSE_CATEGORIES.find(c => c.toLowerCase() === norm);
        return found || 'Other';
    };

    const normalizeMethod = (raw: string): string => {
        const norm = String(raw || '').trim().toLowerCase();
        if (norm.includes('mpesa') || norm.includes('m-pesa')) return 'M-Pesa';
        if (norm.includes('cheq') || norm.includes('chq')) return 'Cheque';
        if (norm.includes('eft')) return 'EFT';
        if (norm.includes('bank') || norm.includes('rtgs') || norm.includes('transfer')) return 'Bank Transfer';
        return 'Cash';
    };

    const handleFilesSelected = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
        if (files.length === 0) {
            setStatusBanner({ type: 'error', message: 'Please select image files (JPG, PNG, WebP) of your payment vouchers.' });
            return;
        }

        setIsScanning(true);
        setStatusBanner(null);
        setScanProgress({ current: 0, total: files.length, label: 'Preparing photos...' });

        const voteHeadNames = (voteHeads || []).map(v => v.name).filter(Boolean);
        const bankLabels = (bankAccounts || []).map(b => `${b.bankName || b.bank_name || ''} - ${b.accountName || b.account_name || ''}`.trim()).filter(Boolean);
        const todayIso = new Date().toISOString().split('T')[0];

        const extractedRows: VoucherDraftRow[] = [];
        let failedCount = 0;

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            setScanProgress({ current: i + 1, total: files.length, label: `Reading voucher ${i + 1} of ${files.length}: ${file.name}` });
            try {
                const compressedDataUrl = await compressImageFileToDataUrl(file);
                const sourceImageId = `img_${Date.now()}_${i}`;

                const resp = await fetch('/api/ai', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        mode: 'extract_payment_voucher',
                        imageBase64: compressedDataUrl,
                        mimeType: 'image/jpeg',
                        voteHeads: voteHeadNames,
                        bankAccounts: bankLabels
                    })
                });

                const data = await resp.json().catch(() => ({}));
                if (!resp.ok || !data?.extracted) {
                    throw new Error(data?.message || data?.error || 'Could not extract voucher');
                }

                const ext = data.extracted;
                const items: any[] = Array.isArray(ext.items) && ext.items.length > 0
                    ? ext.items
                    : [{
                        description: ext.notes || 'Payment Voucher Expense',
                        category: 'Other',
                        voteHeadName: '',
                        amount: Number(ext.voucherTotal) || 0,
                        confidence: ext.confidence || 'low'
                    }];

                const matchedBankId = matchBankAccountId(ext.bankAccountHint || '') || (bankAccounts?.length === 1 ? bankAccounts[0].id : '');
                const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ext.voucherDate || '').trim())
                    ? String(ext.voucherDate).trim()
                    : todayIso;

                items.forEach((item, idx) => {
                    const confRaw = String(item?.confidence || ext.confidence || 'medium').toLowerCase();
                    const confidence: 'high' | 'medium' | 'low' =
                        confRaw === 'high' ? 'high' : confRaw === 'low' ? 'low' : 'medium';

                    extractedRows.push({
                        rowId: `vrow_${Date.now()}_${i}_${idx}`,
                        sourceImageId,
                        sourceFileName: file.name,
                        imageDataUrl: compressedDataUrl,
                        selected: true,
                        date: cleanDate,
                        voucherNumber: String(ext.voucherNumber || '').trim(),
                        payeeName: String(ext.payeeName || '').trim(),
                        description: String(item?.description || '').trim() || 'Voucher Expense',
                        category: normalizeCategory(item?.category || 'Other'),
                        voteHeadId: matchVoteHeadId(item?.voteHeadName || ''),
                        bankAccountId: matchedBankId,
                        paymentMethod: normalizeMethod(ext.paymentMethod || 'Cash'),
                        paymentReference: String(ext.paymentReference || '').trim(),
                        approvedBy: String(ext.approvedBy || '').trim(),
                        amount: Number(item?.amount) || 0,
                        confidence,
                        voucherExpectedTotal: Number(ext.voucherTotal) || 0,
                        notes: String(ext.notes || '').trim()
                    });
                });
            } catch (err) {
                console.error(`Failed to extract voucher ${file.name}:`, err);
                failedCount++;
                // Still add a manual row with the photo attached so the user can fill it while viewing the photo!
                try {
                    const fallbackDataUrl = await compressImageFileToDataUrl(file);
                    extractedRows.push({
                        rowId: `vrow_${Date.now()}_${i}_manual`,
                        sourceImageId: `img_${Date.now()}_${i}`,
                        sourceFileName: file.name,
                        imageDataUrl: fallbackDataUrl,
                        selected: true,
                        date: todayIso,
                        voucherNumber: '',
                        payeeName: '',
                        description: `Manual review needed (${file.name})`,
                        category: 'Other',
                        voteHeadId: '',
                        bankAccountId: bankAccounts?.length === 1 ? bankAccounts[0].id : '',
                        paymentMethod: 'Cash',
                        paymentReference: '',
                        approvedBy: '',
                        amount: 0,
                        confidence: 'low',
                        voucherExpectedTotal: 0,
                        notes: 'AI could not read this photo clearly — click the photo thumbnail to verify and type values.'
                    });
                } catch {}
            }
        }

        setRows(prev => [...prev, ...extractedRows]);
        setIsScanning(false);
        setStatusBanner({
            type: failedCount > 0 ? 'info' : 'success',
            message: failedCount > 0
                ? `Extracted ${extractedRows.length - failedCount} row(s). ${failedCount} photo(s) need manual review (click the photo thumbnail to zoom).`
                : `Extracted ${extractedRows.length} draft expense row(s) from ${files.length} voucher photo(s). Review cells below before posting.`
        });
    };

    const updateRow = (rowId: string, patch: Partial<VoucherDraftRow>) => {
        setRows(prev => prev.map(r => (r.rowId === rowId ? { ...r, ...patch } : r)));
    };

    const deleteRow = (rowId: string) => {
        setRows(prev => prev.filter(r => r.rowId !== rowId));
        if (previewRowId === rowId) setPreviewRowId(null);
    };

    const addBlankRow = () => {
        const todayIso = new Date().toISOString().split('T')[0];
        setRows(prev => [
            ...prev,
            {
                rowId: `vrow_manual_${Date.now()}`,
                sourceImageId: '',
                sourceFileName: 'Manual Entry',
                imageDataUrl: '',
                selected: true,
                date: todayIso,
                voucherNumber: '',
                payeeName: '',
                description: '',
                category: 'Other',
                voteHeadId: bulkVoteHeadId || '',
                bankAccountId: bulkBankId || (bankAccounts?.length === 1 ? bankAccounts[0].id : ''),
                paymentMethod: bulkMethod || 'Cash',
                paymentReference: '',
                approvedBy: '',
                amount: 0,
                confidence: 'high',
                voucherExpectedTotal: 0,
                notes: ''
            }
        ]);
    };

    const applyBulkValues = () => {
        setRows(prev => prev.map(r => {
            if (!r.selected) return r;
            return {
                ...r,
                ...(bulkBankId ? { bankAccountId: bulkBankId } : {}),
                ...(bulkVoteHeadId ? { voteHeadId: bulkVoteHeadId } : {}),
                ...(bulkMethod ? { paymentMethod: bulkMethod } : {})
            };
        }));
        setStatusBanner({ type: 'info', message: 'Applied bulk values to all selected rows.' });
    };

    const allSelected = rows.length > 0 && rows.every(r => r.selected);
    const toggleSelectAll = () => {
        const next = !allSelected;
        setRows(prev => prev.map(r => ({ ...r, selected: next })));
    };

    const selectedRows = rows.filter(r => r.selected);
    const selectedTotal = selectedRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

    const handleExportDraftExcel = () => {
        if (rows.length === 0) return;
        const sheetRows = rows.map((r, idx) => {
            const vh = voteHeads.find(v => v.id === r.voteHeadId);
            const ba = bankAccounts.find(b => b.id === r.bankAccountId);
            return {
                '#': idx + 1,
                Date: r.date,
                'PV / Voucher No.': r.voucherNumber || '',
                Payee: r.payeeName || '',
                Description: r.description || '',
                Category: r.category,
                'Vote Head': vh?.name || '',
                'Bank Account': ba ? `${ba.bankName || ba.bank_name} (${ba.accountNumber || ba.account_number})` : '',
                'Payment Method': r.paymentMethod,
                'Payment Ref': r.paymentReference || '',
                'Amount (KES)': Number(r.amount) || 0,
                'AI Confidence': r.confidence.toUpperCase(),
                'Source File': r.sourceFileName
            };
        });
        const ws = XLSX.utils.json_to_sheet(sheetRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Voucher Draft');
        XLSX.writeFile(wb, `Payment_Voucher_Draft_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const handlePostVerified = async () => {
        if (selectedRows.length === 0) {
            setStatusBanner({ type: 'error', message: 'Select at least one row to post.' });
            return;
        }
        const invalidRows = selectedRows.filter(r => !r.description.trim() || (Number(r.amount) || 0) <= 0);
        if (invalidRows.length > 0) {
            setStatusBanner({
                type: 'error',
                message: `${invalidRows.length} selected row(s) have a missing description or zero amount. Please fix or uncheck them before posting.`
            });
            return;
        }

        // Verify closed financial year guard on all selected dates
        for (const r of selectedRows) {
            const guard = checkSingleDateClosedFyGuard(
                r.date || new Date().toISOString().split('T')[0],
                closedFinancialYears,
                currentUser,
                'post scanned voucher expense'
            );
            if (!guard.allowed) return;
        }

        setIsPosting(true);
        setPostProgress({ current: 0, total: selectedRows.length });
        setStatusBanner(null);

        try {
            // 1. Upload unique voucher photos once (if attachPhotosOnPost is enabled)
            const uploadedUrlBySourceId = new Map<string, string>();
            if (attachPhotosOnPost) {
                const uniqueImages = new Map<string, { dataUrl: string; fileName: string }>();
                selectedRows.forEach(r => {
                    if (r.sourceImageId && r.imageDataUrl && !uniqueImages.has(r.sourceImageId)) {
                        uniqueImages.set(r.sourceImageId, { dataUrl: r.imageDataUrl, fileName: r.sourceFileName || 'voucher.jpg' });
                    }
                });
                for (const [sourceId, info] of uniqueImages.entries()) {
                    try {
                        const fileObj = dataUrlToFile(info.dataUrl, info.fileName.replace(/\.[^.]+$/, '') + '.jpg');
                        if (fileObj) {
                            const storagePath = `vouchers/${institution.id}/pv_${Date.now()}_${sourceId}.jpg`;
                            const url = await apiService.uploadFile('eduai', storagePath, fileObj, 'image/jpeg');
                            if (typeof url === 'string' && url) {
                                uploadedUrlBySourceId.set(sourceId, url);
                            }
                        }
                    } catch (uErr) {
                        console.warn('[VoucherScanDraftModal] Optional voucher photo upload skipped:', uErr);
                    }
                }
            }

            // 2. Post each verified expense row
            const postedIds = new Set<string>();
            for (let i = 0; i < selectedRows.length; i++) {
                const r = selectedRows[i];
                setPostProgress({ current: i + 1, total: selectedRows.length });
                const refNo = r.voucherNumber.trim() || `PV-${Date.now().toString().slice(-5)}${i}`;
                const methodStr = r.paymentReference.trim()
                    ? `${r.paymentMethod} (${r.paymentReference.trim()})`
                    : r.paymentMethod;
                const attachmentUrl = uploadedUrlBySourceId.get(r.sourceImageId) || undefined;

                await onPostExpense({
                    id: `exp_${Date.now()}_${i}`,
                    institutionId: institution.id,
                    category: r.category || 'Other',
                    amount: Number(r.amount),
                    description: r.description.trim(),
                    date: r.date || new Date().toISOString().split('T')[0],
                    referenceNumber: refNo,
                    status: 'paid',
                    voteHeadId: r.voteHeadId || undefined,
                    bankAccountId: r.bankAccountId || undefined,
                    payeeName: r.payeeName.trim() || undefined,
                    approvedBy: r.approvedBy.trim() || 'Admin',
                    paymentMethod: methodStr,
                    recordedBy: currentUser?.name || 'Accountant',
                    receiptUrl: attachmentUrl,
                    attachmentUrl: attachmentUrl
                });
                postedIds.add(r.rowId);
            }

            if (onLogAction) {
                await onLogAction(`Posted ${postedIds.size} verified expense(s) totaling KES ${selectedTotal.toLocaleString()} via AI Payment Voucher Scanner`);
            }

            setRows(prev => prev.filter(r => !postedIds.has(r.rowId)));
            setStatusBanner({
                type: 'success',
                message: `Successfully posted ${postedIds.size} expense(s) totaling KES ${selectedTotal.toLocaleString()} to the Expenditure Log!`
            });

            if (rows.length === postedIds.size) {
                setTimeout(() => onClose(), 1200);
            }
        } catch (err: any) {
            console.error('[VoucherScanDraftModal] Failed to post expenses:', err);
            setStatusBanner({
                type: 'error',
                message: `Error while posting expenses: ${err?.message || 'Unknown error'}`
            });
        } finally {
            setIsPosting(false);
        }
    };

    const previewRow = rows.find(r => r.rowId === previewRowId) || null;

    return (
        <div className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-fade-in">
            <div className="bg-white w-full max-w-[96vw] xl:max-w-7xl h-[92vh] rounded-[2rem] shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-left">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base sm:text-lg font-black tracking-tight">AI Payment Voucher Scanner &amp; Draft Sheet</h3>
                            <p className="text-[11px] text-indigo-200/80 font-medium">
                                Snap or upload paper Payment Vouchers → Verify &amp; edit in Excel-style grid → Post to Expenses in 1 click
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            disabled={isScanning || isPosting}
                            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50"
                        >
                            <Camera className="w-4 h-4" /> Take Photo
                        </button>
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isScanning || isPosting}
                            className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-50"
                        >
                            <Upload className="w-4 h-4" /> Upload Vouchers
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isPosting}
                            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                            title="Close"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                            handleFilesSelected(e.target.files);
                            e.target.value = '';
                        }}
                    />
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                            handleFilesSelected(e.target.files);
                            e.target.value = '';
                        }}
                    />
                </div>

                {/* Progress / Status Banners */}
                {isScanning && (
                    <div className="px-6 py-3 bg-indigo-50 border-b border-indigo-100 flex items-center gap-4">
                        <Loader2 className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
                        <div className="flex-1">
                            <div className="flex justify-between text-xs font-bold text-indigo-900 mb-1">
                                <span>{scanProgress.label || 'Scanning payment vouchers with AI Vision...'}</span>
                                <span>{scanProgress.current} / {scanProgress.total}</span>
                            </div>
                            <div className="w-full h-2 bg-indigo-200 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-indigo-600 transition-all duration-300"
                                    style={{ width: `${scanProgress.total ? Math.round((scanProgress.current / scanProgress.total) * 100) : 15}%` }}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {statusBanner && (
                    <div className={`px-6 py-2.5 border-b text-xs font-bold flex items-center justify-between gap-3 ${
                        statusBanner.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : statusBanner.type === 'error'
                                ? 'bg-rose-50 border-rose-200 text-rose-800'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}>
                        <div className="flex items-center gap-2">
                            {statusBanner.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                            <span>{statusBanner.message}</span>
                        </div>
                        <button type="button" onClick={() => setStatusBanner(null)} className="opacity-60 hover:opacity-100">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Bulk Edit Toolbar (when rows exist) */}
                {rows.length > 0 && (
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                                <Layers className="w-3.5 h-3.5" /> Bulk Apply to Selected ({selectedRows.length}):
                            </span>
                            <select
                                value={bulkVoteHeadId}
                                onChange={(e) => setBulkVoteHeadId(e.target.value)}
                                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700"
                            >
                                <option value="">Vote Head...</option>
                                {voteHeads.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                            </select>
                            <select
                                value={bulkBankId}
                                onChange={(e) => setBulkBankId(e.target.value)}
                                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700"
                            >
                                <option value="">Bank Account...</option>
                                {bankAccounts.map(b => (
                                    <option key={b.id} value={b.id}>
                                        {b.bankName || b.bank_name} - {b.accountNumber || b.account_number}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={bulkMethod}
                                onChange={(e) => setBulkMethod(e.target.value)}
                                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700"
                            >
                                <option value="">Method...</option>
                                {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                            <button
                                type="button"
                                onClick={applyBulkValues}
                                disabled={!bulkBankId && !bulkVoteHeadId && !bulkMethod}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider disabled:opacity-40"
                            >
                                Apply
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={addBlankRow}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Row
                            </button>
                            <button
                                type="button"
                                onClick={handleExportDraftExcel}
                                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                            >
                                <FileSpreadsheet className="w-3.5 h-3.5" /> Export Draft (.xlsx)
                            </button>
                        </div>
                    </div>
                )}

                {/* Main Content Area: Empty Dropzone OR Excel-Like Grid + Optional Side Photo Preview */}
                <div className="flex-1 flex min-h-0 overflow-hidden">
                    {rows.length === 0 ? (
                        <div
                            className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/70"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                                e.preventDefault();
                                handleFilesSelected(e.dataTransfer.files);
                            }}
                        >
                            <div className="max-w-lg w-full p-10 rounded-[2rem] border-2 border-dashed border-indigo-300 bg-white shadow-sm space-y-5">
                                <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                    <Camera className="w-8 h-8" />
                                </div>
                                <div>
                                    <h4 className="text-lg font-black text-slate-900">Drop Payment Voucher Photos Here</h4>
                                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                        Snap photos of handwritten or printed school Payment Vouchers (1 or up to 20 at once). AI will read the PV number, date, payee, line items, vote head, and amount into an editable Excel-style verification sheet.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => cameraInputRef.current?.click()}
                                        disabled={isScanning}
                                        className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-sm"
                                    >
                                        <Camera className="w-4 h-4" /> Take Photo with Camera
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isScanning}
                                        className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-sm"
                                    >
                                        <Upload className="w-4 h-4" /> Select Voucher Photos
                                    </button>
                                </div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Nothing is posted until you verify &amp; click &ldquo;Post Verified Expenses&rdquo;
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Excel-like Editable Grid */}
                            <div className="flex-1 overflow-auto bg-white">
                                <table className="w-full border-collapse text-xs min-w-[1180px]">
                                    <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 border-b border-slate-300">
                                        <tr>
                                            <th className="p-2 border-r border-slate-200 w-9 text-center">
                                                <button type="button" onClick={toggleSelectAll} title="Select / Deselect All">
                                                    {allSelected ? <CheckSquare className="w-4 h-4 text-indigo-600 mx-auto" /> : <Square className="w-4 h-4 text-slate-400 mx-auto" />}
                                                </button>
                                            </th>
                                            <th className="p-2 border-r border-slate-200 w-14 text-center text-[10px] font-black uppercase">Photo</th>
                                            <th className="p-2 border-r border-slate-200 w-32 text-left text-[10px] font-black uppercase">Date</th>
                                            <th className="p-2 border-r border-slate-200 w-28 text-left text-[10px] font-black uppercase">PV / Ref #</th>
                                            <th className="p-2 border-r border-slate-200 w-40 text-left text-[10px] font-black uppercase">Payee (Paid To)</th>
                                            <th className="p-2 border-r border-slate-200 min-w-[210px] text-left text-[10px] font-black uppercase">Particulars / Description</th>
                                            <th className="p-2 border-r border-slate-200 w-28 text-left text-[10px] font-black uppercase">Category</th>
                                            <th className="p-2 border-r border-slate-200 w-36 text-left text-[10px] font-black uppercase">Vote Head</th>
                                            <th className="p-2 border-r border-slate-200 w-40 text-left text-[10px] font-black uppercase">Bank Account</th>
                                            <th className="p-2 border-r border-slate-200 w-28 text-left text-[10px] font-black uppercase">Method</th>
                                            <th className="p-2 border-r border-slate-200 w-28 text-right text-[10px] font-black uppercase">Amount (KES)</th>
                                            <th className="p-2 border-r border-slate-200 w-28 text-center text-[10px] font-black uppercase">Checks</th>
                                            <th className="p-2 w-10 text-center text-[10px] font-black uppercase">Del</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {rows.map((row) => {
                                            const isDuplicatePv = Boolean(row.voucherNumber.trim() && existingPvSet.has(row.voucherNumber.trim().toUpperCase()));
                                            const imgSum = row.sourceImageId ? (sourceImageSumMap.get(row.sourceImageId) || 0) : 0;
                                            const hasTotalMismatch = row.voucherExpectedTotal > 0 && Math.abs(imgSum - row.voucherExpectedTotal) > 1;
                                            const needsAttention = row.confidence !== 'high' || isDuplicatePv || hasTotalMismatch || !row.description.trim() || row.amount <= 0;

                                            return (
                                                <tr
                                                    key={row.rowId}
                                                    className={`transition-colors ${
                                                        !row.selected
                                                            ? 'bg-slate-50/70 opacity-55'
                                                            : previewRowId === row.rowId
                                                                ? 'bg-indigo-50/70'
                                                                : needsAttention
                                                                    ? 'bg-amber-50/40 hover:bg-amber-50/80'
                                                                    : 'hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <td className="p-1.5 border-r border-slate-200 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={row.selected}
                                                            onChange={(e) => updateRow(row.rowId, { selected: e.target.checked })}
                                                            className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200 text-center">
                                                        {row.imageDataUrl ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewRowId(previewRowId === row.rowId ? null : row.rowId)}
                                                                className="relative group w-10 h-10 rounded-lg overflow-hidden border border-slate-300 mx-auto block"
                                                                title="Click to inspect original voucher photo"
                                                            >
                                                                <img src={row.imageDataUrl} alt="Voucher" className="w-full h-full object-cover" />
                                                                <span className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                                                    <ZoomIn className="w-3.5 h-3.5" />
                                                                </span>
                                                            </button>
                                                        ) : (
                                                            <span className="text-[10px] text-slate-400">—</span>
                                                        )}
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <input
                                                            type="date"
                                                            value={row.date}
                                                            onChange={(e) => updateRow(row.rowId, { date: e.target.value })}
                                                            className="w-full px-1.5 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-800"
                                                        />
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <input
                                                            type="text"
                                                            value={row.voucherNumber}
                                                            onChange={(e) => updateRow(row.rowId, { voucherNumber: e.target.value })}
                                                            placeholder="PV-..."
                                                            className={`w-full px-1.5 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-mono font-bold ${isDuplicatePv ? 'text-rose-700 bg-rose-50' : 'text-slate-800'}`}
                                                        />
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <input
                                                            type="text"
                                                            value={row.payeeName}
                                                            onChange={(e) => updateRow(row.rowId, { payeeName: e.target.value })}
                                                            placeholder="Payee name..."
                                                            className="w-full px-1.5 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-800"
                                                        />
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <input
                                                            type="text"
                                                            value={row.description}
                                                            onChange={(e) => updateRow(row.rowId, { description: e.target.value })}
                                                            placeholder="Expense particulars..."
                                                            className="w-full px-1.5 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-900"
                                                        />
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <select
                                                            value={row.category}
                                                            onChange={(e) => updateRow(row.rowId, { category: e.target.value })}
                                                            className="w-full px-1 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-700"
                                                        >
                                                            {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                                        </select>
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <select
                                                            value={row.voteHeadId}
                                                            onChange={(e) => updateRow(row.rowId, { voteHeadId: e.target.value })}
                                                            className="w-full px-1 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-700"
                                                        >
                                                            <option value="">-- Unassigned --</option>
                                                            {voteHeads.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                                        </select>
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <select
                                                            value={row.bankAccountId}
                                                            onChange={(e) => updateRow(row.rowId, { bankAccountId: e.target.value })}
                                                            className="w-full px-1 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-700"
                                                        >
                                                            <option value="">-- Optional --</option>
                                                            {bankAccounts.map(ba => (
                                                                <option key={ba.id} value={ba.id}>
                                                                    {ba.bankName || ba.bank_name} ({ba.accountNumber || ba.account_number})
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <select
                                                            value={row.paymentMethod}
                                                            onChange={(e) => updateRow(row.rowId, { paymentMethod: e.target.value })}
                                                            className="w-full px-1 py-1.5 bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-semibold text-slate-700"
                                                        >
                                                            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                                                        </select>
                                                    </td>
                                                    <td className="p-1 border-r border-slate-200">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            step="0.01"
                                                            value={row.amount || ''}
                                                            onChange={(e) => updateRow(row.rowId, { amount: Number(e.target.value) || 0 })}
                                                            className="w-full px-1.5 py-1.5 text-right bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-500 rounded outline-none font-black tabular-nums text-slate-900"
                                                        />
                                                    </td>
                                                    <td className="p-1.5 border-r border-slate-200 text-center">
                                                        <div className="flex flex-col items-center gap-1">
                                                            {isDuplicatePv && (
                                                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-black uppercase">Dup PV</span>
                                                            )}
                                                            {hasTotalMismatch && (
                                                                <span
                                                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase"
                                                                    title={`Items sum to KES ${imgSum.toLocaleString()} vs voucher total KES ${row.voucherExpectedTotal.toLocaleString()}`}
                                                                >
                                                                    Sum ≠ {row.voucherExpectedTotal.toLocaleString()}
                                                                </span>
                                                            )}
                                                            {!isDuplicatePv && !hasTotalMismatch && (
                                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                                                    row.confidence === 'high'
                                                                        ? 'bg-emerald-100 text-emerald-700'
                                                                        : row.confidence === 'medium'
                                                                            ? 'bg-amber-100 text-amber-800'
                                                                            : 'bg-rose-100 text-rose-700'
                                                                }`}>
                                                                    {row.confidence === 'high' ? 'Verified' : 'Check'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="p-1.5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteRow(row.rowId)}
                                                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                                                            title="Delete draft row"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Side-by-side Voucher Photo Inspector */}
                            {previewRow && previewRow.imageDataUrl && (
                                <div className="w-full sm:w-[360px] lg:w-[420px] shrink-0 border-l border-slate-200 bg-slate-900 text-white flex flex-col">
                                    <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                                        <div className="min-w-0">
                                            <p className="text-xs font-black truncate flex items-center gap-1.5">
                                                <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                                                {previewRow.voucherNumber || previewRow.sourceFileName}
                                            </p>
                                            <p className="text-[10px] text-slate-400 truncate">
                                                Voucher Total: KES {(previewRow.voucherExpectedTotal || previewRow.amount).toLocaleString()}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setPreviewRowId(null)}
                                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="flex-1 overflow-auto p-3 flex items-center justify-center bg-slate-950">
                                        <img
                                            src={previewRow.imageDataUrl}
                                            alt="Payment Voucher"
                                            className="max-w-full rounded-xl shadow-lg border border-slate-700"
                                        />
                                    </div>
                                    {previewRow.notes && (
                                        <div className="px-4 py-2.5 bg-amber-500/15 border-t border-amber-400/20 text-[11px] text-amber-200">
                                            <strong className="font-black uppercase text-[10px] block mb-0.5">AI Note:</strong>
                                            {previewRow.notes}
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer Action Bar */}
                <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={attachPhotosOnPost}
                                onChange={(e) => setAttachPhotosOnPost(e.target.checked)}
                                className="w-4 h-4 rounded accent-indigo-600"
                            />
                            Attach original voucher photo to posted expenses (Audit Trail)
                        </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                        <div className="text-right">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                {selectedRows.length} of {rows.length} Selected
                            </p>
                            <p className="text-base font-black text-slate-900 tabular-nums">
                                Total: KES {selectedTotal.toLocaleString()}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={handlePostVerified}
                            disabled={isPosting || isScanning || selectedRows.length === 0}
                            className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-2 transition-all disabled:opacity-50"
                        >
                            {isPosting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Posting {postProgress.current}/{postProgress.total}...
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="w-4 h-4" />
                                    Post {selectedRows.length} Verified Expense{selectedRows.length === 1 ? '' : 's'}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
