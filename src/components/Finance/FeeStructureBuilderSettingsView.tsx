import React, { useState, useMemo, useEffect } from 'react';
import { generateFeeStructurePdf } from '../../services/pdfService';
import { generateStampDataUri } from '../../utils/stampGenerator';
import { apiService } from '../../services/apiService';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { DownloadIcon } from '../icons/DownloadIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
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
    institution?: any;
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
    institution,
}) => {
    const [showDsFeeForm, setShowDsFeeForm] = useState(false);
    const [editingDsFee, setEditingDsFee] = useState<any>(null);
    const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
    const [pdfAudienceMode, setPdfAudienceMode] = useState<'combined' | 'day_scholar' | 'boarder'>('combined');
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [hydratedInstitution, setHydratedInstitution] = useState<any>(institution || null);
    const [resolvedStampUrl, setResolvedStampUrl] = useState<string | null>(null);

    useEffect(() => {
        setHydratedInstitution(institution || null);
    }, [institution]);

    // Fetch fresh institution letterheadConfig when preview modal opens so uploaded letterhead always loads
    useEffect(() => {
        if (!showPdfPreviewModal || !institution?.id) return;
        apiService.fetchInstitutions(institution.id)
            .then((list) => {
                if (Array.isArray(list) && list.length > 0) {
                    setHydratedInstitution((prev: any) => ({ ...(prev || {}), ...list[0] }));
                }
            })
            .catch(() => {});
    }, [showPdfPreviewModal, institution?.id]);

    const effectiveInst = hydratedInstitution || institution;
    const instLetterheadConfig = effectiveInst?.letterheadConfig || effectiveInst?.letterhead_config || {};
    const letterheadHeaderUrl: string | null =
        instLetterheadConfig?.headerImageUrl ||
        instLetterheadConfig?.header_image_url ||
        effectiveInst?.headerImageUrl ||
        effectiveInst?.header_image_url ||
        effectiveInst?.letterheadImageUrl ||
        effectiveInst?.letterhead_image_url ||
        null;
    const letterheadFooterUrl: string | null =
        instLetterheadConfig?.footerImageUrl ||
        instLetterheadConfig?.footer_image_url ||
        effectiveInst?.footerImageUrl ||
        effectiveInst?.footer_image_url ||
        null;
    const letterheadFooterText: string =
        instLetterheadConfig?.footerText ||
        instLetterheadConfig?.footer_text ||
        effectiveInst?.footerText ||
        '';
    const instLogoUrl: string | null =
        effectiveInst?.logoUrl ||
        effectiveInst?.logo_url ||
        instLetterheadConfig?.logoUrl ||
        null;

    // Resolve official stamp (uploaded image or auto-generated Kenyan rubber stamp) for Live Preview & Print
    useEffect(() => {
        if (!showPdfPreviewModal) return;
        let cancelled = false;
        const resolveStamp = async () => {
            if (instLetterheadConfig?.showStamp === false || instLetterheadConfig?.stampConfig?.mode === 'none') {
                if (!cancelled) setResolvedStampUrl(null);
                return;
            }
            const uploaded =
                instLetterheadConfig?.stampConfig?.stampImageUrl ||
                instLetterheadConfig?.stampImageUrl ||
                effectiveInst?.stampImageUrl ||
                effectiveInst?.stamp_image_url ||
                effectiveInst?.stampUrl ||
                effectiveInst?.stamp_url ||
                null;
            const preferUploaded = Boolean(uploaded && (instLetterheadConfig?.stampConfig?.mode === 'uploaded' || !instLetterheadConfig?.stampConfig));
            if (preferUploaded && uploaded) {
                if (!cancelled) setResolvedStampUrl(uploaded);
                return;
            }
            try {
                const uri = await generateStampDataUri(instLetterheadConfig?.stampConfig, new Date(), effectiveInst);
                if (!cancelled) setResolvedStampUrl(uri || uploaded || null);
            } catch {
                if (!cancelled) setResolvedStampUrl(uploaded || null);
            }
        };
        resolveStamp();
        return () => { cancelled = true; };
    }, [showPdfPreviewModal, effectiveInst]);

    // ─── Mixed School (Day vs Boarder) Real-Time Computation ───
    const selectedCourse = useMemo(() => (courses || []).find(c => c.id === builderCourseId), [courses, builderCourseId]);
    const selectedAY = useMemo(() => (academicYears || []).find(ay => ay.id === builderAYId), [academicYears, builderAYId]);

    const structuredRows = useMemo(() => {
        return (voteHeads || [])
            .map(vh => {
                const target = (spreadsheetTargets[vh.id] || 'all') as 'all' | 'boarder' | 'day_scholar';
                const termAmounts: Record<string, number> = {};
                let annualTotal = 0;
                (semesters || []).forEach(sem => {
                    const amt = parseFeeBuilderAmount(spreadsheetAmounts[vh.id]?.[sem.id]);
                    termAmounts[sem.id] = amt;
                    annualTotal += amt;
                });
                return { vh, target, termAmounts, annualTotal };
            })
            .filter(r => r.annualTotal > 0);
    }, [voteHeads, semesters, spreadsheetAmounts, spreadsheetTargets]);

    const isMixedStructure = useMemo(() => {
        const hasBoarder = structuredRows.some(r => r.target === 'boarder');
        const hasDay = structuredRows.some(r => r.target === 'day_scholar');
        return hasBoarder || hasDay;
    }, [structuredRows]);

    const getCategoryTermTotal = (category: 'day_scholar' | 'boarder', semId: string) =>
        structuredRows
            .filter(r => r.target === 'all' || r.target === category)
            .reduce((sum, r) => sum + (r.termAmounts[semId] || 0), 0);

    const getCategoryAnnualTotal = (category: 'day_scholar' | 'boarder') =>
        (semesters || []).reduce((sum, sem) => sum + getCategoryTermTotal(category, sem.id), 0);

    const dayAnnualTotal = useMemo(() => getCategoryAnnualTotal('day_scholar'), [structuredRows, semesters]);
    const boarderAnnualTotal = useMemo(() => getCategoryAnnualTotal('boarder'), [structuredRows, semesters]);

    const previewRows = useMemo(() => {
        if (pdfAudienceMode === 'combined') return structuredRows;
        return structuredRows.filter(r => r.target === 'all' || r.target === pdfAudienceMode);
    }, [structuredRows, pdfAudienceMode]);

    const formatKes = (n: number) => `KES ${Math.round(n || 0).toLocaleString()}`;
    const targetBadgeLabel = (t: 'all' | 'boarder' | 'day_scholar') =>
        t === 'boarder' ? 'Boarders Only' : t === 'day_scholar' ? 'Day Scholars Only' : 'All Students';

    const handleDownloadFeeStructurePdf = async () => {
        setIsDownloadingPdf(true);
        try {
            const semList = semesters || [];
            const dayTermTotals: Record<string, number> = {};
            const boarderTermTotals: Record<string, number> = {};
            semList.forEach(s => {
                dayTermTotals[s.id] = getCategoryTermTotal('day_scholar', s.id);
                boarderTermTotals[s.id] = getCategoryTermTotal('boarder', s.id);
            });

            const { doc, filename } = await generateFeeStructurePdf({
                institution: effectiveInst,
                courseName: selectedCourse?.name || 'All Classes',
                academicYearName: selectedAY?.name || '',
                audienceMode: pdfAudienceMode,
                semesters: semList,
                rows: previewRows.map(r => ({
                    name: r.vh.name,
                    target: r.target,
                    termAmounts: r.termAmounts,
                    annualTotal: r.annualTotal,
                })),
                dayTermTotals,
                dayAnnualTotal,
                boarderTermTotals,
                boarderAnnualTotal,
            });
            doc.save(filename);
        } catch (err) {
            console.error('Failed to generate Fee Structure PDF:', err);
            alert('Failed to generate PDF. You can use the Print button instead.');
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const handlePrintFeeStructure = () => {
        const semList = semesters || [];
        const win = window.open('', '_blank', 'width=900,height=950');
        if (!win) {
            alert('Please allow popups to print the Fee Structure.');
            return;
        }
        const modeTitle = pdfAudienceMode === 'combined'
            ? 'Official Fee Structure — Combined (Day Scholars & Boarders)'
            : pdfAudienceMode === 'day_scholar'
                ? 'Official Fee Structure — Day Scholars'
                : 'Official Fee Structure — Boarders';
        const paybill = effectiveInst?.mpesaPaybill || effectiveInst?.paybillNumber || effectiveInst?.metadata?.mpesaPaybill;
        const bankName = effectiveInst?.bankName || effectiveInst?.metadata?.bankName;
        const bankAcc = effectiveInst?.bankAccountNumber || effectiveInst?.metadata?.bankAccountNumber;
        const contactLine = [effectiveInst?.address, effectiveInst?.phone || effectiveInst?.phoneNumber, effectiveInst?.email].filter(Boolean).join(' • ');

        const letterheadHtml = letterheadHeaderUrl
            ? `<div class="lh-wrap"><img src="${letterheadHeaderUrl}" alt="School Letterhead" class="lh-img" /></div>`
            : `<div class="banner">
                ${instLogoUrl ? `<img src="${instLogoUrl}" alt="Logo" class="logo-img" />` : ''}
                <h1>${effectiveInst?.name || 'Official School Fee Structure'}</h1>
                ${contactLine ? `<p>${contactLine}</p>` : ''}
               </div>`;

        win.document.write(`<!doctype html><html><head><title>${modeTitle} - ${selectedCourse?.name || ''}</title><style>
            @page { size: A4; margin: 12mm; }
            body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 14px; }
            .lh-wrap { text-align: center; border-bottom: 2px solid #cbd5e1; padding-bottom: 10px; margin-bottom: 14px; }
            .lh-img { max-width: 100%; max-height: 150px; object-fit: contain; display: block; margin: 0 auto; }
            .logo-img { width: 54px; height: 54px; object-fit: contain; background: #fff; border-radius: 10px; padding: 4px; margin-bottom: 6px; }
            .banner { background: #1e293b; color: #fff; padding: 16px 20px; border-radius: 12px; text-align: center; margin-bottom: 14px; }
            .banner h1 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 0.5px; }
            .banner p { margin: 4px 0 0; font-size: 11px; color: #cbd5e1; }
            .sub-bar { background: #1e293b; color: #fff; text-align: center; padding: 10px 14px; border-radius: 8px; margin-bottom: 16px; }
            .sub-bar .t1 { font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; }
            .sub-bar .t2 { font-size: 11px; color: #cbd5e1; margin-top: 2px; }
            h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.8px; color: #334155; margin: 16px 0 8px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
            th { background: #f1f5f9; text-transform: uppercase; font-size: 10px; letter-spacing: 0.6px; text-align: left; }
            .r { text-align: right; } .b { font-weight: 800; }
            .day-row { background: #f0fdfa; font-weight: 800; }
            .brd-row { background: #eef2ff; font-weight: 800; }
            .badge { display: inline-block; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-weight: 700; background: #f1f5f9; }
            .pay { margin-top: 14px; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 11px; }
            .sigs { display: flex; justify-content: space-between; margin-top: 40px; font-size: 11px; color: #475569; }
            .sig-line { width: 220px; border-top: 1px solid #94a3b8; padding-top: 6px; text-align: center; }
            .ft-wrap { margin-top: 24px; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px; }
            .ft-img { max-width: 100%; max-height: 70px; object-fit: contain; display: block; margin: 0 auto 4px; }
            .ft-txt { font-size: 10px; color: #64748b; }
        </style></head><body>
            ${letterheadHtml}
            <div class="sub-bar">
                <div class="t1">${modeTitle}</div>
                <div class="t2">${selectedCourse?.name || 'Cohort'} • ${selectedAY?.name || ''}</div>
            </div>
            <h2>1. Detailed Votehead Breakdown (KES)</h2>
            <table>
                <thead>
                    <tr>
                        <th>Votehead</th>
                        ${pdfAudienceMode === 'combined' ? '<th>Applies To</th>' : ''}
                        ${semList.map(s => `<th class="r">${s.name}</th>`).join('')}
                        <th class="r">Annual Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${previewRows.map(r => `<tr>
                        <td class="b">${r.vh.name}</td>
                        ${pdfAudienceMode === 'combined' ? `<td><span class="badge">${targetBadgeLabel(r.target)}</span></td>` : ''}
                        ${semList.map(s => `<td class="r">${(r.termAmounts[s.id] || 0).toLocaleString()}</td>`).join('')}
                        <td class="r b">${r.annualTotal.toLocaleString()}</td>
                    </tr>`).join('')}
                    ${pdfAudienceMode !== 'combined' ? `<tr class="${pdfAudienceMode === 'day_scholar' ? 'day-row' : 'brd-row'}">
                        <td>${pdfAudienceMode === 'day_scholar' ? 'TOTAL DAY SCHOLAR FEES' : 'TOTAL BOARDER FEES'}</td>
                        ${semList.map(s => `<td class="r">${getCategoryTermTotal(pdfAudienceMode, s.id).toLocaleString()}</td>`).join('')}
                        <td class="r">${getCategoryAnnualTotal(pdfAudienceMode).toLocaleString()}</td>
                    </tr>` : ''}
                </tbody>
            </table>
            ${pdfAudienceMode === 'combined' ? `
                <h2>2. Mixed School Summary — Day Scholars vs. Boarders (KES)</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Student Category</th>
                            ${semList.map(s => `<th class="r">${s.name}</th>`).join('')}
                            <th class="r">Annual Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr class="day-row">
                            <td>Day Scholars (All + Day Items)</td>
                            ${semList.map(s => `<td class="r">${getCategoryTermTotal('day_scholar', s.id).toLocaleString()}</td>`).join('')}
                            <td class="r">${dayAnnualTotal.toLocaleString()}</td>
                        </tr>
                        <tr class="brd-row">
                            <td>Boarders (All + Boarding Items)</td>
                            ${semList.map(s => `<td class="r">${getCategoryTermTotal('boarder', s.id).toLocaleString()}</td>`).join('')}
                            <td class="r">${boarderAnnualTotal.toLocaleString()}</td>
                        </tr>
                        ${boarderAnnualTotal > dayAnnualTotal ? `<tr>
                            <td class="b">Boarding Differential (Boarder − Day)</td>
                            ${semList.map(s => `<td class="r">${Math.max(0, getCategoryTermTotal('boarder', s.id) - getCategoryTermTotal('day_scholar', s.id)).toLocaleString()}</td>`).join('')}
                            <td class="r b">${(boarderAnnualTotal - dayAnnualTotal).toLocaleString()}</td>
                        </tr>` : ''}
                    </tbody>
                </table>
            ` : ''}
            ${(paybill || bankName || bankAcc) ? `<div class="pay"><strong>Official Payment Details:</strong> ${[paybill ? `M-Pesa Paybill: ${paybill} (A/C: Admission No.)` : null, bankName ? `Bank: ${bankName}${bankAcc ? ` • A/C: ${bankAcc}` : ''}` : null].filter(Boolean).join(' | ')}</div>` : ''}
            <div class="sigs" style="align-items:flex-end;">
                <div class="sig-line">Principal / Head Teacher Signature &amp; Stamp</div>
                ${resolvedStampUrl ? `<div style="text-align:center;"><img src="${resolvedStampUrl}" alt="Official School Stamp" style="width:110px;height:110px;object-fit:contain;display:block;margin:-18px auto 0;" /></div>` : ''}
                <div class="sig-line">Bursar / Finance Officer</div>
            </div>
            ${(letterheadFooterUrl || letterheadFooterText) ? `<div class="ft-wrap">
                ${letterheadFooterUrl ? `<img src="${letterheadFooterUrl}" alt="Footer" class="ft-img" />` : ''}
                ${letterheadFooterText ? `<div class="ft-txt">${letterheadFooterText}</div>` : ''}
            </div>` : ''}
            <script>
                (function() {
                    var imgs = Array.prototype.slice.call(document.images || []);
                    var pending = imgs.filter(function(i) { return !i.complete; });
                    var done = false;
                    function triggerPrint() {
                        if (done) return;
                        done = true;
                        setTimeout(function() { window.print(); }, 250);
                    }
                    if (pending.length === 0) {
                        triggerPrint();
                    } else {
                        var left = pending.length;
                        pending.forEach(function(img) {
                            img.onload = img.onerror = function() {
                                left--;
                                if (left <= 0) triggerPrint();
                            };
                        });
                        setTimeout(triggerPrint, 3500);
                    }
                })();
            </script>
        </body></html>`);
        win.document.close();
    };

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
                <div className="flex flex-wrap items-center gap-2.5">
                    {builderCourseId && builderAYId && (
                        <button
                            type="button"
                            onClick={() => {
                                setPdfAudienceMode('combined');
                                setShowPdfPreviewModal(true);
                            }}
                            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md flex items-center gap-1.5"
                            title="Preview or Print Official Fee Structure PDF (Day & Boarder Summary)"
                        >
                            <PrinterIcon className="w-3.5 h-3.5" />
                            PDF Preview / Print
                        </button>
                    )}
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
                                    <td className="p-4 text-xs font-black">All Configured Voteheads</td>
                                    {(semesters || []).map(sem => (
                                        <td key={sem.id} className="p-4 text-right text-xs font-black text-slate-900 dark:text-white">
                                            KES {getTermTotal(sem.id).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                                        </td>
                                    ))}
                                    <td className="p-4 text-center">
                                        <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">Combined</span>
                                    </td>
                                </tr>
                                {isMixedStructure && (
                                    <>
                                        <tr className="bg-teal-50/80 dark:bg-teal-950/30 border-t border-teal-200/60 dark:border-teal-900/50 text-teal-900 dark:text-teal-200">
                                            <td className="p-3.5 text-xs font-black uppercase">☀️ Day Scholars Total (All + Day)</td>
                                            {(semesters || []).map(sem => (
                                                <td key={sem.id} className="p-3.5 text-right text-xs font-black">
                                                    {formatKes(getCategoryTermTotal('day_scholar', sem.id))}
                                                </td>
                                            ))}
                                            <td className="p-3.5 text-center text-xs font-black">
                                                {formatKes(dayAnnualTotal)} / yr
                                            </td>
                                        </tr>
                                        <tr className="bg-indigo-50/80 dark:bg-indigo-950/30 border-t border-indigo-200/60 dark:border-indigo-900/50 text-indigo-900 dark:text-indigo-200">
                                            <td className="p-3.5 text-xs font-black uppercase">🛏️ Boarders Total (All + Boarding)</td>
                                            {(semesters || []).map(sem => (
                                                <td key={sem.id} className="p-3.5 text-right text-xs font-black">
                                                    {formatKes(getCategoryTermTotal('boarder', sem.id))}
                                                </td>
                                            ))}
                                            <td className="p-3.5 text-center text-xs font-black">
                                                {formatKes(boarderAnnualTotal)} / yr
                                            </td>
                                        </tr>
                                    </>
                                )}
                            </tfoot>
                        </table>
                    </div>

                    <div className="pt-6 border-t border-slate-100 dark:border-slate-850 flex flex-wrap justify-between items-center gap-4">
                        <div className="text-slate-500 font-extrabold text-sm">
                            {isMixedStructure ? (
                                <div className="flex flex-wrap items-center gap-4">
                                    <span>Day Scholars: <strong className="text-teal-600 dark:text-teal-400">{formatKes(dayAnnualTotal)}/yr</strong></span>
                                    <span>•</span>
                                    <span>Boarders: <strong className="text-indigo-600 dark:text-indigo-400">{formatKes(boarderAnnualTotal)}/yr</strong></span>
                                </div>
                            ) : (
                                <>Yearly Cumulative Total: <span className="font-black text-indigo-600 dark:text-indigo-400 text-xl ml-2">KES {getYearlyTotal().toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</span></>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setPdfAudienceMode('combined');
                                    setShowPdfPreviewModal(true);
                                }}
                                className="px-6 py-4 bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg transition-all flex items-center gap-2"
                            >
                                <PrinterIcon className="w-4 h-4" />
                                Preview / Print PDF
                            </button>
                            <button 
                                onClick={handleSaveFeeStructure}
                                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg hover:scale-105 transition-all"
                            >
                                Save Structure Cohort
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Live A4 Fee Structure PDF Preview & Print Modal ─── */}
            {showPdfPreviewModal && (
                <div className="fixed inset-0 z-[500] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-4xl max-h-[92vh] overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col">
                        {/* Modal Controls Header */}
                        <div className="p-5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
                            <div>
                                <h3 className="text-base font-black uppercase tracking-tight">Fee Structure PDF Preview</h3>
                                <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">
                                    {selectedCourse?.name || 'Cohort'} • {selectedAY?.name || ''}
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700">
                                    {([
                                        ['combined', 'Combined (Day & Boarder)'],
                                        ['day_scholar', 'Day Only'],
                                        ['boarder', 'Boarder Only']
                                    ] as const).map(([mode, label]) => (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => setPdfAudienceMode(mode)}
                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                                                pdfAudienceMode === mode ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={handlePrintFeeStructure}
                                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow"
                                >
                                    <PrinterIcon className="w-3.5 h-3.5" />
                                    Print
                                </button>
                                <button
                                    type="button"
                                    disabled={isDownloadingPdf}
                                    onClick={handleDownloadFeeStructurePdf}
                                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow"
                                >
                                    <DownloadIcon className="w-3.5 h-3.5" />
                                    {isDownloadingPdf ? 'Building...' : 'Download PDF'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowPdfPreviewModal(false)}
                                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                                >
                                    <XIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Simulated A4 Paper Preview */}
                        <div className="p-6 sm:p-8 overflow-y-auto bg-slate-100 dark:bg-slate-950 flex-1">
                            <div className="bg-white text-slate-900 rounded-2xl shadow-lg border border-slate-200 p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
                                {/* Official School Letterhead (uses uploaded letterhead headerImageUrl when configured) */}
                                {letterheadHeaderUrl ? (
                                    <div className="space-y-3">
                                        <div className="border-b-2 border-slate-200 pb-3 text-center">
                                            <img
                                                src={letterheadHeaderUrl}
                                                alt="Official School Letterhead"
                                                className="max-h-40 w-full object-contain mx-auto"
                                            />
                                        </div>
                                        <div className="bg-slate-900 text-white rounded-xl py-2.5 px-4 text-center">
                                            <p className="text-xs font-black uppercase tracking-widest">
                                                {pdfAudienceMode === 'combined'
                                                    ? 'Official Fee Structure — Combined (Day & Boarding)'
                                                    : pdfAudienceMode === 'day_scholar'
                                                        ? 'Official Fee Structure — Day Scholars'
                                                        : 'Official Fee Structure — Boarders'}
                                            </p>
                                            <p className="text-[11px] text-slate-300 font-semibold mt-0.5">
                                                {selectedCourse?.name} • {selectedAY?.name}
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-slate-900 text-white rounded-2xl p-5 text-center space-y-1">
                                        {instLogoUrl && (
                                            <img src={instLogoUrl} alt="Logo" className="w-14 h-14 rounded-xl object-contain mx-auto mb-2 bg-white p-1" />
                                        )}
                                        <h2 className="text-lg font-black uppercase tracking-wide">
                                            {effectiveInst?.name || 'Official School Fee Structure'}
                                        </h2>
                                        <p className="text-[11px] text-slate-300">
                                            {[effectiveInst?.address, effectiveInst?.phone || effectiveInst?.phoneNumber, effectiveInst?.email].filter(Boolean).join(' • ') || 'Official Academic Fee Schedule'}
                                        </p>
                                        <div className="inline-block mt-2 px-3 py-1 rounded-full bg-indigo-600 text-[10px] font-black uppercase tracking-widest">
                                            {pdfAudienceMode === 'combined'
                                                ? 'Combined Fee Structure (Day & Boarding)'
                                                : pdfAudienceMode === 'day_scholar'
                                                    ? 'Day Scholars Fee Structure'
                                                    : 'Boarders Fee Structure'} — {selectedCourse?.name} ({selectedAY?.name})
                                        </div>
                                    </div>
                                )}

                                {/* Section 1: Detailed Votehead Breakdown */}
                                <div className="space-y-2">
                                    <h4 className="text-[11px] font-black uppercase tracking-widest text-slate-600">
                                        1. Detailed Votehead Breakdown (KES)
                                    </h4>
                                    {previewRows.length === 0 ? (
                                        <p className="text-xs text-slate-400 italic py-6 text-center border border-dashed rounded-xl">
                                            No fee amounts entered for this selection yet. Enter amounts in the grid first.
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-black uppercase text-slate-600">
                                                        <th className="p-3">Votehead</th>
                                                        {pdfAudienceMode === 'combined' && <th className="p-3">Applies To</th>}
                                                        {(semesters || []).map(sem => (
                                                            <th key={sem.id} className="p-3 text-right">{sem.name}</th>
                                                        ))}
                                                        <th className="p-3 text-right">Annual Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200">
                                                    {previewRows.map(r => (
                                                        <tr key={r.vh.id}>
                                                            <td className="p-3 font-bold text-slate-800">{r.vh.name}</td>
                                                            {pdfAudienceMode === 'combined' && (
                                                                <td className="p-3">
                                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                                                        r.target === 'boarder' ? 'bg-indigo-100 text-indigo-700' :
                                                                        r.target === 'day_scholar' ? 'bg-teal-100 text-teal-700' :
                                                                        'bg-slate-100 text-slate-600'
                                                                    }`}>
                                                                        {targetBadgeLabel(r.target)}
                                                                    </span>
                                                                </td>
                                                            )}
                                                            {(semesters || []).map(sem => (
                                                                <td key={sem.id} className="p-3 text-right font-semibold">
                                                                    {(r.termAmounts[sem.id] || 0).toLocaleString()}
                                                                </td>
                                                            ))}
                                                            <td className="p-3 text-right font-black text-slate-900">
                                                                {r.annualTotal.toLocaleString()}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                    {pdfAudienceMode !== 'combined' && (
                                                        <tr className={pdfAudienceMode === 'day_scholar' ? 'bg-teal-50 font-black text-teal-900' : 'bg-indigo-50 font-black text-indigo-900'}>
                                                            <td className="p-3 uppercase">
                                                                {pdfAudienceMode === 'day_scholar' ? 'Total Day Scholar Fees' : 'Total Boarder Fees'}
                                                            </td>
                                                            {(semesters || []).map(sem => (
                                                                <td key={sem.id} className="p-3 text-right">
                                                                    {getCategoryTermTotal(pdfAudienceMode, sem.id).toLocaleString()}
                                                                </td>
                                                            ))}
                                                            <td className="p-3 text-right">
                                                                {getCategoryAnnualTotal(pdfAudienceMode).toLocaleString()}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

                                {/* Section 2: Mixed School Summary (Day vs Boarder) */}
                                {pdfAudienceMode === 'combined' && previewRows.length > 0 && (
                                    <div className="space-y-2">
                                        <h4 className="text-[11px] font-black uppercase tracking-widest text-teal-700">
                                            2. Mixed School Summary — Day Scholars vs. Boarders (KES)
                                        </h4>
                                        <div className="overflow-x-auto rounded-xl border border-teal-200">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-teal-700 text-white text-[10px] font-black uppercase">
                                                        <th className="p-3">Student Category</th>
                                                        {(semesters || []).map(sem => (
                                                            <th key={sem.id} className="p-3 text-right">{sem.name}</th>
                                                        ))}
                                                        <th className="p-3 text-right">Annual Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200">
                                                    <tr className="bg-teal-50/70 font-black text-teal-950">
                                                        <td className="p-3">☀️ Day Scholars (All + Day Items)</td>
                                                        {(semesters || []).map(sem => (
                                                            <td key={sem.id} className="p-3 text-right">
                                                                {getCategoryTermTotal('day_scholar', sem.id).toLocaleString()}
                                                            </td>
                                                        ))}
                                                        <td className="p-3 text-right">{dayAnnualTotal.toLocaleString()}</td>
                                                    </tr>
                                                    <tr className="bg-indigo-50/70 font-black text-indigo-950">
                                                        <td className="p-3">🛏️ Boarders (All + Boarding Items)</td>
                                                        {(semesters || []).map(sem => (
                                                            <td key={sem.id} className="p-3 text-right">
                                                                {getCategoryTermTotal('boarder', sem.id).toLocaleString()}
                                                            </td>
                                                        ))}
                                                        <td className="p-3 text-right">{boarderAnnualTotal.toLocaleString()}</td>
                                                    </tr>
                                                    {boarderAnnualTotal > dayAnnualTotal && (
                                                        <tr className="bg-white font-bold text-slate-600">
                                                            <td className="p-3">Boarding Differential (Boarder − Day)</td>
                                                            {(semesters || []).map(sem => (
                                                                <td key={sem.id} className="p-3 text-right">
                                                                    {Math.max(0, getCategoryTermTotal('boarder', sem.id) - getCategoryTermTotal('day_scholar', sem.id)).toLocaleString()}
                                                                </td>
                                                            ))}
                                                            <td className="p-3 text-right font-black text-slate-900">
                                                                {(boarderAnnualTotal - dayAnnualTotal).toLocaleString()}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* Signatures & Official Rubber Stamp Footer */}
                                <div className="pt-8 grid grid-cols-3 gap-4 items-end text-[11px] text-slate-500">
                                    <div className="border-t border-slate-300 pt-2 text-center font-bold">
                                        Principal / Head Teacher Signature &amp; Stamp
                                    </div>
                                    <div className="flex justify-center">
                                        {resolvedStampUrl && (
                                            <img
                                                src={resolvedStampUrl}
                                                alt="Official School Stamp"
                                                className="w-24 h-24 object-contain -mt-8 opacity-90"
                                            />
                                        )}
                                    </div>
                                    <div className="border-t border-slate-300 pt-2 text-center font-bold">
                                        Bursar / Finance Officer
                                    </div>
                                </div>

                                {(letterheadFooterUrl || letterheadFooterText) && (
                                    <div className="pt-4 border-t border-slate-200 text-center space-y-1">
                                        {letterheadFooterUrl && (
                                            <img src={letterheadFooterUrl} alt="Official Footer" className="max-h-16 w-full object-contain mx-auto" />
                                        )}
                                        {letterheadFooterText && (
                                            <p className="text-[10px] text-slate-500 font-medium">{letterheadFooterText}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
    );
};
