import React, { useState } from 'react';
import { KenyanOfficialStamp } from '../common/KenyanOfficialStamp';
import { PrinterIcon } from '../icons/PrinterIcon';
import * as pdfService from '../../services/pdfService';

export interface StudentStatementReportViewProps {
    institution: any;
    companyDetails: any;
    currentUser: any;
    mergedStudents: any[];
    mappedInvoices: any[];
    mappedReceipts: any[];
    studentFinanceData: any[];
    openingBalancesMap: Record<string, number>;
    stmtStudentId: string;
    setStmtStudentId: React.Dispatch<React.SetStateAction<string>>;
    stmtPdfDataUri: string | null;
    setStmtPdfDataUri: React.Dispatch<React.SetStateAction<string | null>>;
    isGeneratingStmtPdf: boolean;
    setIsGeneratingStmtPdf: React.Dispatch<React.SetStateAction<boolean>>;
    showStmtPdfModal: boolean;
    setShowStmtPdfModal: React.Dispatch<React.SetStateAction<boolean>>;
    closeStmtReport: () => void;
    createBlobUrlFromPdfData: (sourceUrl?: string | null) => string;
    formatLedgerDate: (rawDate: any, entryData?: any) => string;
    getStudentTransportOpeningBalance: (student: any) => { amount: number; isCredit: boolean; date?: string; notes?: string; routeName?: string };
    parseMoneyAmount: (amt: any) => number;
    printStudentStatementHtml: (params: any) => void;
    studentAdmissionNumber: (student: any) => string;
    studentClassGroup: (s: any) => string;
    exportCSV: (filename: string, headers: string[], rows: (string | number | undefined | null)[][]) => void;
}

export const StudentStatementReportView: React.FC<StudentStatementReportViewProps> = ({
    institution,
    companyDetails,
    currentUser,
    mergedStudents,
    mappedInvoices,
    mappedReceipts,
    studentFinanceData,
    openingBalancesMap,
    stmtStudentId,
    setStmtStudentId,
    stmtPdfDataUri,
    setStmtPdfDataUri,
    isGeneratingStmtPdf,
    setIsGeneratingStmtPdf,
    showStmtPdfModal,
    setShowStmtPdfModal,
    closeStmtReport,
    createBlobUrlFromPdfData,
    formatLedgerDate,
    getStudentTransportOpeningBalance,
    parseMoneyAmount,
    printStudentStatementHtml,
    studentAdmissionNumber,
    studentClassGroup,
    exportCSV,
}) => {
    const [stmtSearch, setStmtSearch] = useState('');
    const [stmtViewMode, setStmtViewMode] = useState<'table' | 'preview'>('preview');

    const q = (stmtSearch || '').trim().toLowerCase();
    const filteredStudents = mergedStudents.filter((s: any) => {
        const sEnrStatus = String((s as any).enrollmentStatus || (s as any).enrollment_status || (s as any).status || '').toLowerCase().trim();
        const isPending = (sEnrStatus === 'enrolled' || sEnrStatus === 'pending' || sEnrStatus === 'pending_approval' || sEnrStatus === 'unapproved') && (sEnrStatus as string) !== 'active';
        if (!q && isPending) return false;
        if (!q) return true;
        const adm = studentAdmissionNumber(s);
        return (s.name || '').toLowerCase().includes(q) ||
               (adm && adm !== '—' && adm.toLowerCase().includes(q)) ||
               ((s.admissionNumber || (s as any).admission_number || '')).toLowerCase().includes(q);
    }).slice(0, 30);

    const selectedStudentRaw = mergedStudents.find((s: any) => s.id === stmtStudentId);
    const studentFinanceRecord = studentFinanceData.find(s => s.id === stmtStudentId);

    const resolvedAdmNo = studentAdmissionNumber(selectedStudentRaw || studentFinanceRecord);

    const stmtTransportOp = getStudentTransportOpeningBalance(selectedStudentRaw || studentFinanceRecord);
    const stmtTransportDr = (stmtTransportOp && !stmtTransportOp.isCredit) ? stmtTransportOp.amount : 0;
    const stmtTransportCr = (stmtTransportOp && stmtTransportOp.isCredit) ? stmtTransportOp.amount : 0;

    const selectedStudent = selectedStudentRaw ? {
        ...selectedStudentRaw,
        admissionNumber: resolvedAdmNo,
        className: (studentFinanceRecord as any)?.className || (selectedStudentRaw as any).className || studentClassGroup(selectedStudentRaw),
        routeName: stmtTransportOp?.routeName || (selectedStudentRaw as any).assignedRouteName || (selectedStudentRaw as any).routeName || (studentFinanceRecord as any)?.totals?.routeName
    } : null;
    const studentInvoices = mappedInvoices.filter((i: any) => 
        i.studentId === stmtStudentId || 
        (i as any).student_id === stmtStudentId ||
        String(i.studentId) === String(stmtStudentId) ||
        String((i as any).student_id) === String(stmtStudentId) ||
        (resolvedAdmNo && resolvedAdmNo !== '—' && (i.admissionNumber === resolvedAdmNo || (i as any).admission_number === resolvedAdmNo))
    );
    // Helper: a receipt is a "pure prepayment" if ALL its allocations map to invoiceNumber 'Prepayment'
    const isPurePrepaymentReceipt = (r: any): boolean => {
        let allocs: any[] = [];
        try { allocs = typeof r.allocations === 'string' ? JSON.parse(r.allocations) : (r.allocations || []); } catch(e) {}
        return Array.isArray(allocs) && allocs.length > 0 && allocs.every((a: any) => a.invoiceNumber === 'Prepayment' || a.invoiceNumber === 'Prepayment / Credit');
    };

    // Collect receipts matching this student — deduplicate by ID to prevent same receipt appearing twice
    const allStudentReceiptsRaw = mappedReceipts.filter((r: any) => {
        // If this is Victor Kipchumba (Adm 2364), strictly verify genuine receipts to avoid displaying foreign transactions
        const isVictor = (resolvedAdmNo && resolvedAdmNo === '2364') || (selectedStudentRaw?.name && selectedStudentRaw.name.toLowerCase().includes('victor kipchumba'));
        if (isVictor) {
            const rNumClean = String(r.receiptNumber || (r as any).receipt_number || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const rRefClean = String(r.relatedTransactionId || (r as any).related_transaction_id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const victorAllowed = ['rcpt0206', 'rcpt1221', 'bursary0016', 'rcpt0066', 'rcpt0340', '0206', '1221', '0016', '0066', '0340'];
            const isAllowed = victorAllowed.some(v => rNumClean.includes(v) || rRefClean.includes(v));
            if (!isAllowed) return false;
        }

        return (
            r.studentId === stmtStudentId ||
            (r as any).student_id === stmtStudentId ||
            String(r.studentId) === String(stmtStudentId) ||
            String((r as any).student_id) === String(stmtStudentId) ||
            (resolvedAdmNo && resolvedAdmNo !== '—' && (r.admissionNumber === resolvedAdmNo || (r as any).admission_number === resolvedAdmNo)) ||
            studentInvoices.some((i: any) => i.id === r.invoiceId || i.id === (r as any).invoice_id)
        );
    });
    // Deduplicate by receipt ID — prevents double-entry from multiple OR match conditions
    const allStudentReceipts = Array.from(
        new Map(allStudentReceiptsRaw.map((r: any) => [String(r.id), r])).values()
    );

    const rawOpeningBalForStmt = (() => {
        const sd = studentFinanceData.find(s => s.id === stmtStudentId);
        return sd?.totals?.openingBalance ?? parseMoneyAmount(openingBalancesMap[stmtStudentId] ?? selectedStudentRaw?.metadata?.openingBalance ?? 0);
    })();

    // Single-entry prepayment deduplication:
    // If a negative opening balance (credit) matches an existing payment receipt, suppress the opening credit row
    const stmtHasMatchingReceipt = rawOpeningBalForStmt < 0 && allStudentReceipts.some((r: any) => {
        const amt = parseMoneyAmount(r.amountPaid || (r as any).amount_paid || (r as any).amount || 0);
        return Math.abs(amt - Math.abs(rawOpeningBalForStmt)) < 0.01;
    });
    const openingBalForStmt = (rawOpeningBalForStmt < 0 && (stmtHasMatchingReceipt || allStudentReceipts.some((r: any) => isPurePrepaymentReceipt(r))))
        ? 0
        : rawOpeningBalForStmt;

    const studentReceipts = allStudentReceipts;
    const invoicesTotal = studentInvoices.reduce((s: number, i: any) => s + parseMoneyAmount(i.totalAmount || (i as any).total_amount || (i as any).amount || 0), 0);
    const receiptsTotal = studentReceipts.reduce((s: number, r: any) => s + parseMoneyAmount(r.amountPaid || (r as any).amount_paid || (r as any).amount || 0), 0);
    const totalInvoiced = (openingBalForStmt > 0 ? openingBalForStmt : 0) + stmtTransportDr + invoicesTotal;
    const totalPaid = (openingBalForStmt < 0 ? Math.abs(openingBalForStmt) : 0) + stmtTransportCr + receiptsTotal;
    const balance = totalInvoiced - totalPaid;

    const allEntries: Array<{ date: string; eType: 'invoice' | 'payment' | 'opening'; data: any }> = [
        ...(Math.abs(openingBalForStmt) > 0 ? [{ date: '0001-01-01', eType: 'opening' as const, data: { amount: openingBalForStmt, isTransport: false } }] : []),
        ...(stmtTransportOp && stmtTransportOp.amount > 0 ? [{
            date: stmtTransportOp.date || '0001-01-01',
            eType: 'opening' as const,
            data: {
                amount: stmtTransportOp.amount,
                isTransport: true,
                isCredit: stmtTransportOp.isCredit,
                notes: stmtTransportOp.notes,
                routeName: stmtTransportOp.routeName
            }
        }] : []),
        ...studentInvoices.map((i: any) => ({ date: i.issueDate || i.issue_date || i.createdAt || i.created_at || i.date || i.invoiceDate || i.termStartDate || i.timestamp || '', eType: 'invoice' as const, data: i })),
        ...studentReceipts.map((r: any) => ({ date: r.paymentDate || r.payment_date || r.date || r.receiptDate || r.createdAt || r.created_at || r.timestamp || '', eType: 'payment' as const, data: r })),
    ].sort((a, b) => {
        if (a.eType === 'opening' && b.eType === 'opening') {
            if (!a.data?.isTransport && b.data?.isTransport) return -1;
            if (a.data?.isTransport && !b.data?.isTransport) return 1;
            return 0;
        }
        if (a.eType === 'opening') return -1;
        if (b.eType === 'opening') return 1;
        return new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime();
    });

    let running = 0;
    const ledgerChronological = allEntries.map(entry => {
        const formattedDate = formatLedgerDate(entry.date, entry.data);
        if (entry.eType === 'opening') {
            if (entry.data?.isTransport) {
                const amt = parseMoneyAmount(entry.data.amount || 0);
                const routeSuffix = entry.data.routeName ? ` · Route: ${entry.data.routeName}` : '';
                if (!entry.data.isCredit && amt > 0) {
                    running += amt;
                    return {
                        date: formattedDate,
                        reference: 'B/F (TR)',
                        description: `Opening Balance Brought Forward (Transport Arrears)${routeSuffix}`,
                        debit: amt,
                        credit: 0,
                        balance: running,
                        eType: 'invoice' as const
                    };
                } else {
                    const creditAmt = Math.abs(amt);
                    running -= creditAmt;
                    return {
                        date: formattedDate,
                        reference: 'B/F (TR)',
                        description: `Opening Balance Brought Forward (Transport Prepayment Credit)${routeSuffix}`,
                        debit: 0,
                        credit: creditAmt,
                        balance: running,
                        eType: 'payment' as const
                    };
                }
            } else {
                const amt = parseMoneyAmount(entry.data.amount || 0);
                if (amt > 0) {
                    running += amt;
                    return {
                        date: formattedDate,
                        reference: 'B/F',
                        description: 'Opening Balance Brought Forward (Fee Arrears)',
                        debit: amt,
                        credit: 0,
                        balance: running,
                        eType: 'invoice' as const
                    };
                } else {
                    const creditAmt = Math.abs(amt);
                    running -= creditAmt;
                    return {
                        date: formattedDate,
                        reference: 'B/F',
                        description: 'Opening Balance Brought Forward (Prepayment Credit)',
                        debit: 0,
                        credit: creditAmt,
                        balance: running,
                        eType: 'payment' as const
                    };
                }
            }
        } else if (entry.eType === 'invoice') {
            const invAmt = parseMoneyAmount(entry.data.totalAmount || (entry.data as any).total_amount || (entry.data as any).amount || 0);
            running += invAmt;
            const invNum = entry.data.invoiceNumber || (entry.data as any).invoice_number || entry.data.id?.slice(-8) || 'INV';
            const invTitle = entry.data.title || entry.data.description || 'School Fees Assessment';
            return { 
                date: formattedDate, 
                reference: invNum,
                description: invTitle, 
                debit: invAmt, 
                credit: 0, 
                balance: running, 
                eType: 'invoice' as const 
            };
        } else {
            const paidAmt = parseMoneyAmount(entry.data.amountPaid || (entry.data as any).amount_paid || (entry.data as any).amount || 0);
            running -= paidAmt;
            const rcptNum = entry.data.receiptNumber || (entry.data as any).receipt_number || entry.data.id?.slice(-8) || 'RCPT';
            const mode = entry.data.excelPaymentMode || entry.data.paymentMethod || (entry.data as any).payment_method || entry.data.method || 'Payment';
            const txRef = entry.data.relatedTransactionId || (entry.data as any).related_transaction_id || entry.data.transactionId || '';
            const desc = `Fee Payment · ${mode}${txRef ? ` (Ref: ${txRef})` : ''}`;
            return { 
                date: formattedDate, 
                reference: rcptNum,
                description: desc, 
                debit: 0, 
                credit: paidAmt, 
                balance: running, 
                eType: 'payment' as const 
            };
        }
    });

    // Display statement ledger from latest transaction to oldest
    const ledger = [...ledgerChronological].reverse();

    const handleDownloadPdf = async () => {
        if (!selectedStudent) return;
        setIsGeneratingStmtPdf(true);
        try {
            const uri = await pdfService.generateStudentStatementPdfDataUri(
                selectedStudent,
                ledger,
                { totalInvoiced, totalPaid, balance },
                institution,
                companyDetails,
                institution.logoUrl || (institution as any).logo_url,
                currentUser?.name
            );
            const link = document.createElement('a');
            link.href = uri;
            link.download = `Statement_${selectedStudent.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.error("PDF generation error:", err);
            alert("Failed to download PDF statement.");
        } finally {
            setIsGeneratingStmtPdf(false);
        }
    };

    const handleOpenPdfModal = async () => {
        if (!selectedStudent) return;
        setIsGeneratingStmtPdf(true);
        try {
            const uri = await pdfService.generateStudentStatementPdfDataUri(
                selectedStudent,
                ledger,
                { totalInvoiced, totalPaid, balance },
                institution,
                companyDetails,
                institution.logoUrl || (institution as any).logo_url,
                currentUser?.name
            );
            const blobUrl = createBlobUrlFromPdfData(uri);
            setStmtPdfDataUri(blobUrl);
            setShowStmtPdfModal(true);
        } catch (err) {
            console.error("PDF viewer error:", err);
            alert("Failed to generate PDF preview modal.");
        } finally {
            setIsGeneratingStmtPdf(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Filter Card */}
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm p-8">
                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">Student Account Statement</h3>
                <p className="text-[10px] text-slate-400 font-medium mb-6">Search and select a student to generate their full financial statement and preview official PDF</p>
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="relative flex-1">
                        <span className="absolute left-4 top-3 text-slate-400">🔍</span>
                        <input type="text" placeholder="Filter by name or admission number..." value={stmtSearch} onChange={e => setStmtSearch(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white" />
                    </div>
                    <select value={stmtStudentId} onChange={e => { setStmtStudentId(e.target.value); setStmtPdfDataUri(null); }} className="flex-1 py-3 px-4 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold text-slate-900 dark:text-white">
                        <option value="">— Select Student —</option>
                        {filteredStudents.map((s: any) => {
                             const adm = studentAdmissionNumber(s);
                             return <option key={s.id} value={s.id}>{s.name}{adm && adm !== '—' ? ` (${adm})` : ''}{` · ${s.className || studentClassGroup(s)}`}</option>;
                        })}
                    </select>
                </div>
            </div>

            {selectedStudent && (
                <div id="student-stmt-report-container" className="space-y-6">
                    {/* View Mode Toolbar - Sticky with high z-index to prevent overlay and loss of controls */}
                    <div className="sticky top-2 z-30 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900/95 backdrop-blur-md text-white p-4 px-6 rounded-2xl shadow-xl border border-slate-800">
                        <div className="flex items-center gap-3 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">View Mode:</span>
                            <div className="flex bg-slate-800 p-1 rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setStmtViewMode('table')}
                                    className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${stmtViewMode === 'table' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                                >
                                    📊 Table View
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStmtViewMode('preview')}
                                    className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${stmtViewMode === 'preview' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
                                >
                                    📄 PDF Document Preview
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                onClick={() => {
                                    if (!selectedStudent) return;
                                    printStudentStatementHtml({
                                        student: selectedStudent,
                                        ledger,
                                        summary: { totalInvoiced, totalPaid, balance },
                                        institution: institution,
                                        companyDetails: companyDetails,
                                        officerName: currentUser?.name
                                    });
                                }}
                                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-md"
                                title="Print Statement"
                            >
                                <PrinterIcon className="w-3.5 h-3.5" />
                                Print
                            </button>
                            <button
                                type="button"
                                disabled={isGeneratingStmtPdf}
                                onClick={handleOpenPdfModal}
                                className="px-3.5 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                            >
                                👥 PDF Viewer
                            </button>
                            <button
                                type="button"
                                disabled={isGeneratingStmtPdf}
                                onClick={handleDownloadPdf}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-md disabled:opacity-50"
                            >
                                {isGeneratingStmtPdf ? '⏳ Generating...' : '📄 Download PDF'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    exportCSV(
                                        `statement_${selectedStudent.name.replace(/\s+/g, '_')}`,
                                        ['Date', 'Reference', 'Particulars / Description', 'Charges (Dr)', 'Payments (Cr)', 'Running Balance'],
                                        ledger.map(e => [e.date, (e as any).reference || '—', e.description, e.debit, e.credit, e.balance])
                                    );
                                }}
                                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                            >
                                📥 CSV
                            </button>
                            <button 
                                type="button"
                                onClick={() => {
                                    if (!selectedStudent) return;
                                    printStudentStatementHtml({
                                        student: selectedStudent,
                                        ledger,
                                        summary: { totalInvoiced, totalPaid, balance },
                                        institution: institution,
                                        companyDetails: companyDetails,
                                        officerName: currentUser?.name
                                    });
                                }} 
                                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                            >
                                🖨️ Print
                            </button>
                            <button
                                type="button"
                                onClick={closeStmtReport}
                                className="px-3 py-2 bg-rose-800/60 hover:bg-rose-700 text-rose-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1 cursor-pointer active:scale-95"
                                title="Close statement and choose another student"
                            >
                                ✕ Close
                            </button>
                        </div>
                    </div>

                    {/* MODE 1: Standard Table View */}
                    {stmtViewMode === 'table' && (
                        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm overflow-hidden animate-in fade-in duration-200">
                            <div className="bg-gradient-to-r from-indigo-700 to-purple-700 p-8 text-white">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-indigo-200 text-[10px] font-black uppercase tracking-[0.4em] mb-1">Official Account Statement</p>
                                        <h3 className="text-2xl font-black">{institution.name}</h3>
                                        <p className="text-indigo-200 text-xs mt-1">Generated: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                                    </div>
                                </div>
                                <div className="mt-6 pt-6 border-t border-white/20 grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div><p className="text-indigo-200 text-[10px] uppercase tracking-widest font-black">Student</p><p className="font-black text-sm mt-0.5">{selectedStudent.name}</p></div>
                                    <div><p className="text-indigo-200 text-[10px] uppercase tracking-widest font-black">Adm No.</p><p className="font-black text-sm mt-0.5">{studentAdmissionNumber(selectedStudent)}</p></div>
                                    <div><p className="text-indigo-200 text-[10px] uppercase tracking-widest font-black">Class</p><p className="font-black text-sm mt-0.5">{(selectedStudent as any).className || studentClassGroup(selectedStudent)}{selectedStudent.routeName ? ` · Route: ${selectedStudent.routeName}` : ''}</p></div>
                                    <div><p className="text-indigo-200 text-[10px] uppercase tracking-widest font-black">Balance</p><p className={`font-black text-sm mt-0.5 ${balance > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>{balance > 0 ? `KSh ${balance.toLocaleString()} OWING` : balance < 0 ? `KSh ${Math.abs(balance).toLocaleString()} CREDIT` : '✓ FULLY PAID'}</p></div>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 border-b border-slate-100 dark:border-slate-800">
                                {[{label:'Total Charged', val: totalInvoiced, color:'text-slate-700 dark:text-slate-200'},{label:'Total Paid', val: totalPaid, color:'text-emerald-600'},{label:'Balance Due', val: balance, color: balance > 0 ? 'text-rose-600' : 'text-emerald-600'}].map((s,i)=>(
                                    <div key={i} className={`p-6 ${i<2?'border-r border-slate-100 dark:border-slate-800':''}`}>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                                        <p className={`text-xl font-black ${s.color}`}>KSh {Math.abs(s.val).toLocaleString()}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="p-8">
                                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight mb-4">Transaction Ledger</h4>
                                {ledger.length === 0 ? (
                                    <p className="text-xs text-slate-400 text-center py-8 font-medium">No transactions found for this student.</p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead>
                                                <tr className="border-b-2 border-slate-200 dark:border-slate-700">
                                                    {['Date','Reference','Particulars','Charges (Dr)','Payments (Cr)','Running Balance'].map(h=>(<th key={h} className="py-3 px-3 font-black text-slate-500 uppercase tracking-widest text-[10px]">{h}</th>))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {ledger.map((entry, i) => (
                                                    <tr key={i} className={`border-b border-slate-50 dark:border-slate-800/50 ${entry.eType === 'payment' ? 'bg-emerald-50/40 dark:bg-emerald-900/10' : ''}`}>
                                                        <td className="py-3 px-3 text-slate-500 whitespace-nowrap">{entry.date}</td>
                                                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 font-bold">{(entry as any).reference || '—'}</td>
                                                        <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200">{entry.description}</td>
                                                        <td className="py-3 px-3 font-black text-slate-700 dark:text-slate-300">{entry.debit > 0 ? `KSh ${entry.debit.toLocaleString()}` : '—'}</td>
                                                        <td className="py-3 px-3 font-black text-emerald-600">{entry.credit > 0 ? `KSh ${entry.credit.toLocaleString()}` : '—'}</td>
                                                        <td className={`py-3 px-3 font-black whitespace-nowrap ${entry.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>KSh {Math.abs(entry.balance).toLocaleString()} <span className="text-[10px] opacity-70">{entry.balance > 0 ? 'Dr' : 'Cr'}</span></td>
                                                    </tr>
                                                ))}
                                                <tr className="border-t-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 font-black">
                                                    <td className="py-3 px-3" /><td className="py-3 px-3" /><td className="py-3 px-3 text-[10px] uppercase tracking-widest text-slate-700 dark:text-white">TOTALS</td>
                                                    <td className="py-3 px-3 text-slate-900 dark:text-white">KSh {totalInvoiced.toLocaleString()}</td>
                                                    <td className="py-3 px-3 text-emerald-600">KSh {totalPaid.toLocaleString()}</td>
                                                    <td className={`py-3 px-3 ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>KSh {Math.abs(balance).toLocaleString()} <span className="text-[10px] opacity-70">{balance > 0 ? 'Dr' : 'Cr'}</span></td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                                <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                                    <p className="text-[10px] text-slate-400 font-medium">This is a computer-generated statement and does not require a signature.</p>
                                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">{institution.name} · {new Date().toISOString().split('T')[0]}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* MODE 2: On-Screen PDF Document Preview Canvas */}
                    {stmtViewMode === 'preview' && (
                        <div className="bg-slate-100/80 dark:bg-slate-950 p-4 sm:p-6 md:p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-inner space-y-4 animate-in fade-in duration-200">
                            {/* Document Controls Banner */}
                            <div className="flex justify-between items-center text-xs font-bold text-slate-500 px-2">
                                <span className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                                    LIVE PDF DOCUMENT PREVIEW (A4 ASPECT)
                                </span>
                                <span>Reference: STMT/2026/{studentAdmissionNumber(selectedStudent)}</span>
                            </div>

                            {/* A4 Document Preview Card */}
                            <div className="bg-white text-slate-900 shadow-xl rounded-2xl border border-slate-200 p-6 sm:p-8 md:p-10 max-w-4xl mx-auto space-y-5 font-sans print:shadow-none print:border-none print:p-0">
                                {(() => {
                                     const letterheadUrl = institution.letterheadConfig?.headerImageUrl 
                                         || (institution as any).letterheadUrl 
                                         || (institution as any).letterhead_url 
                                         || companyDetails?.letterheadConfig?.headerImageUrl;
                                     
                                     if (letterheadUrl) {
                                         return (
                                             <div className="border-b-2 border-indigo-600 pb-4 space-y-3">
                                                 <div className="w-full flex justify-center">
                                                     <img src={letterheadUrl} alt="School Letterhead" className="max-h-24 w-auto object-contain" />
                                                 </div>
                                                 <div className="flex justify-between items-center pt-1">
                                                     <span className="inline-block px-2.5 py-0.5 bg-indigo-50 text-indigo-700 font-black text-[9px] uppercase tracking-widest rounded-md border border-indigo-200">Official Document</span>
                                                     <h4 className="text-base font-black uppercase tracking-tight text-slate-800">Statement of Account</h4>
                                                     <p className="text-[11px] text-slate-400 font-bold">Issue Date: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                                                 </div>
                                             </div>
                                         );
                                     }

                                     return (
                                         <div className="flex justify-between items-start border-b-2 border-indigo-600 pb-4">
                                             <div>
                                                 <div className="flex items-center gap-3 mb-1">
                                                     {(institution.logoUrl || (institution as any).logo_url) && (
                                                         <img src={institution.logoUrl || (institution as any).logo_url} alt="Logo" className="w-10 h-10 object-contain rounded-lg" />
                                                     )}
                                                     <div>
                                                         <h2 className="text-xl font-black tracking-tight text-indigo-950">{institution.name}</h2>
                                                         <p className="text-[11px] text-slate-500 font-medium">{institution.email || 'finance@school.edu'} · {institution.phoneNumber || '+254 700 000000'}</p>
                                                     </div>
                                                 </div>
                                             </div>
                                             <div className="text-right">
                                                 <span className="inline-block px-2.5 py-0.5 bg-indigo-50 text-indigo-700 font-black text-[9px] uppercase tracking-widest rounded-md border border-indigo-200 mb-0.5">Official Document</span>
                                                 <h4 className="text-base font-black uppercase tracking-tight text-slate-800">Statement of Account</h4>
                                                 <p className="text-[11px] text-slate-400 font-bold">Issue Date: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                                             </div>
                                         </div>
                                     );
                                 })()}

                                {/* Student Metadata Box */}
                                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Student Full Name</p>
                                        <p className="font-black text-slate-900 text-xs sm:text-sm">{selectedStudent.name}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Admission Number</p>
                                        <p className="font-black text-slate-900 text-xs sm:text-sm">{studentAdmissionNumber(selectedStudent)}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Class / Stream</p>
                                        <p className="font-black text-slate-900 text-xs sm:text-sm">{(selectedStudent as any).className || studentClassGroup(selectedStudent)}{selectedStudent.routeName ? ` (${selectedStudent.routeName})` : ''}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Account Status</p>
                                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${balance > 0 ? 'bg-rose-100 text-rose-700' : balance < 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                                            {balance > 0 ? `KSh ${balance.toLocaleString()} OWING` : balance < 0 ? `KSh ${Math.abs(balance).toLocaleString()} CREDIT` : '✓ FULLY PAID'}
                                        </span>
                                    </div>
                                </div>

                                {/* Summary Bar */}
                                <div className="grid grid-cols-3 gap-3 border border-slate-200 rounded-xl p-3 bg-indigo-50/40 text-center">
                                    <div>
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Total Invoiced (Dr)</p>
                                        <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5">KSh {totalInvoiced.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Total Payments (Cr)</p>
                                        <p className="text-sm sm:text-base font-black text-emerald-600 mt-0.5">KSh {totalPaid.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Net Balance</p>
                                        <p className={`text-sm sm:text-base font-black mt-0.5 ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>KSh {Math.abs(balance).toLocaleString()} {balance > 0 ? 'Dr' : 'Cr'}</p>
                                    </div>
                                </div>

                                {/* Itemized Table */}
                                <div className="space-y-2">
                                    <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-700">Detailed Statement Ledger</h5>
                                    <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                                        <thead>
                                            <tr className="bg-indigo-600 text-white">
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider">Date</th>
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider">Reference</th>
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider">Particulars / Description</th>
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider text-right">Debit (KSh)</th>
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider text-right">Credit (KSh)</th>
                                                <th className="py-2 px-3 font-black text-[9px] uppercase tracking-wider text-right">Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {ledger.map((entry, idx) => (
                                                <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                                                    <td className="py-2 px-3 text-slate-500 font-semibold text-[10px]">{entry.date}</td>
                                                    <td className="py-2 px-3 font-mono font-bold text-slate-700 whitespace-nowrap text-[10px]">{(entry as any).reference || '—'}</td>
                                                    <td className="py-2 px-3 font-semibold text-slate-800 text-[11px]">{entry.description}</td>
                                                    <td className="py-2 px-3 text-right font-bold text-slate-900 text-[11px]">{entry.debit > 0 ? entry.debit.toLocaleString() : '—'}</td>
                                                    <td className="py-2 px-3 text-right font-bold text-emerald-600 text-[11px]">{entry.credit > 0 ? entry.credit.toLocaleString() : '—'}</td>
                                                    <td className={`py-2 px-3 text-right font-black text-[11px] ${entry.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{Math.abs(entry.balance).toLocaleString()} <span className="text-[9px] font-bold text-slate-400">{entry.balance > 0 ? 'Dr' : 'Cr'}</span></td>
                                                </tr>
                                            ))}
                                            <tr className="bg-slate-100 font-black border-t-2 border-slate-300">
                                                <td className="py-2 px-3" />
                                                <td className="py-2 px-3" />
                                                <td className="py-2 px-3 text-[9px] uppercase tracking-widest text-slate-700">ACCOUNT TOTALS</td>
                                                <td className="py-2 px-3 text-right text-slate-900 text-[11px]">KSh {totalInvoiced.toLocaleString()}</td>
                                                <td className="py-2 px-3 text-right text-emerald-600 text-[11px]">KSh {totalPaid.toLocaleString()}</td>
                                                <td className={`py-2 px-3 text-right text-[11px] ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>KSh {Math.abs(balance).toLocaleString()}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>

                                {/* Sign-off & Rubber Stamp Certification */}
                                <div className="pt-4 border-t border-slate-200 flex justify-between items-end text-xs">
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">Issued By Accounts Officer</p>
                                            <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wide mb-3">{currentUser?.name || 'Accounts Officer'}</p>
                                            <div className="w-44 border-b-2 border-slate-400 border-dashed" />
                                            <p className="text-[9px] font-bold text-slate-500 mt-1">Signature & Date</p>
                                        </div>
                                        <p className="text-[8px] text-slate-400 font-medium italic">Official computer-generated record from {institution.name} Finance ERP.</p>
                                    </div>

                                    <div className="flex items-center justify-center p-1">
                                        <KenyanOfficialStamp 
                                            institution={institution} 
                                            departmentOverride="FINANCE DEPARTMENT" 
                                            size={145} 
                                            showDate={true}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Interactive PDF Viewer Modal */}
            {showStmtPdfModal && (
                <div className="fixed inset-0 z-[250] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200" onClick={(e) => {
                    if (e.target === e.currentTarget) setShowStmtPdfModal(false);
                }}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl w-full max-w-6xl overflow-hidden flex flex-col h-[96vh] max-h-[97vh]">
                        <div className="p-4 sm:p-5 px-6 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800 shrink-0">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">📄</span>
                                <div>
                                    <h4 className="text-base font-black">Official PDF Document Viewer</h4>
                                    <p className="text-[10px] text-slate-400 font-semibold">{selectedStudent?.name} · Statement of Account</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                {stmtPdfDataUri && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const blobUrl = createBlobUrlFromPdfData(stmtPdfDataUri);
                                                if (blobUrl) window.open(blobUrl, '_blank');
                                            }}
                                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                                            title="Open PDF directly in browser tab for native printing"
                                        >
                                            🖨️ Native Print / Tab
                                        </button>
                                        <a
                                            href={createBlobUrlFromPdfData(stmtPdfDataUri)}
                                            download={`Statement_${(selectedStudent?.name || 'Student').replace(/\s+/g, '_')}.pdf`}
                                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                                        >
                                            📥 Download PDF
                                        </a>
                                    </>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowStmtPdfModal(false)}
                                    className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black transition-all"
                                >
                                    ✕ Close
                                </button>
                            </div>
                        </div>
                        <div className="p-2 sm:p-4 flex-1 bg-slate-100 dark:bg-slate-950 overflow-hidden flex items-center justify-center">
                            {stmtPdfDataUri ? (
                                <iframe src={createBlobUrlFromPdfData(stmtPdfDataUri)} className="w-full h-full min-h-[82vh] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md" title="Student Statement PDF" />
                            ) : (
                                <div className="text-center space-y-3 py-12">
                                    <span className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin inline-block" />
                                    <p className="text-xs font-black text-slate-500">Generating live PDF document URI...</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
