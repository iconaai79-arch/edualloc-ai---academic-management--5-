import React, { useEffect, useMemo, useState } from 'react';
import { apiService } from '../../services/apiService';
import type { ReportFinancialYearOption } from './FinancialYearReportsView';
import { SearchIcon } from '../icons/SearchIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';

interface BankReconciliationViewProps {
    institution: any;
    selectedFy: ReportFinancialYearOption | null;
    bankAccounts: any[];
    allReceipts: any[];
    allExpenses: any[];
    letterheadUrl?: string;
    logoUrl?: string;
    loadLetterheadImageForPdf: (url: string) => Promise<{ dataUrl: string; width: number; height: number; format: 'PNG' | 'JPEG' } | null>;
    onExportCsv: (filename: string, headers: string[], rows: any[][]) => void;
    onLogAction?: (msg: string) => Promise<void> | void;
}

const parseAmt = (v: any): number => {
    if (typeof v === 'number') return isNaN(v) ? 0 : v;
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(String(v).replace(/[^0-9.-]/g, ''));
    return isNaN(n) ? 0 : n;
};

const toIsoDate = (raw: any): string => {
    if (!raw) return '';
    if (raw instanceof Date) return isNaN(raw.getTime()) ? '' : raw.toISOString().slice(0, 10);
    const s = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

const fmtKes = (v: number) =>
    v < 0 ? `(KSh ${Math.abs(Math.round(v)).toLocaleString()})` : `KSh ${Math.round(v).toLocaleString()}`;

export const BankReconciliationView: React.FC<BankReconciliationViewProps> = ({
    institution,
    selectedFy,
    bankAccounts,
    allReceipts,
    allExpenses,
    letterheadUrl = '',
    logoUrl = '',
    loadLetterheadImageForPdf,
    onExportCsv,
    onLogAction,
}) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const curYrStart = `${new Date().getFullYear()}-01-01`;

    const [selectedAccountId, setSelectedAccountId] = useState<string>(() => bankAccounts?.[0]?.id || 'ALL');
    const [startDate, setStartDate] = useState<string>(selectedFy?.startDate || curYrStart);
    const [asOfDate, setAsOfDate] = useState<string>(selectedFy?.endDate || todayIso);

    const [openingCashBook, setOpeningCashBook] = useState<string>('0');
    const [bankStatementClosing, setBankStatementClosing] = useState<string>('0');
    const [bankCharges, setBankCharges] = useState<string>('0');
    const [interestEarned, setInterestEarned] = useState<string>('0');
    const [notes, setNotes] = useState<string>('');

    const [clearedIds, setClearedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<'all' | 'receipts' | 'expenses' | 'uncleared'>('all');
    const [page, setPage] = useState<number>(1);
    const PER_PAGE = 25;

    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [saveMessage, setSaveMessage] = useState<string>('');
    const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

    useEffect(() => {
        if (selectedFy) {
            setStartDate(selectedFy.startDate || curYrStart);
            setAsOfDate(selectedFy.endDate || todayIso);
        }
    }, [selectedFy?.id]);

    useEffect(() => {
        setPage(1);
    }, [selectedAccountId, startDate, asOfDate, searchQuery, typeFilter]);

    const selectedAccount = useMemo(
        () => (bankAccounts || []).find(a => a.id === selectedAccountId) || null,
        [bankAccounts, selectedAccountId]
    );

    const storageKey = `eduai_bank_recon_${institution?.id || 'inst'}_${selectedAccountId || 'ALL'}_${startDate}_${asOfDate}`;
    const moduleStateId = `bank_recon_${institution?.id || 'inst'}_${selectedAccountId || 'ALL'}`;

    // Load saved reconciliation state for this account/period
    useEffect(() => {
        let cancelled = false;
        const hydrate = async () => {
            try {
                const rawLocal = localStorage.getItem(storageKey);
                if (rawLocal) {
                    const parsed = JSON.parse(rawLocal);
                    if (parsed && typeof parsed === 'object') {
                        setOpeningCashBook(String(parsed.openingCashBook ?? '0'));
                        setBankStatementClosing(String(parsed.bankStatementClosing ?? '0'));
                        setBankCharges(String(parsed.bankCharges ?? '0'));
                        setInterestEarned(String(parsed.interestEarned ?? '0'));
                        setNotes(String(parsed.notes ?? ''));
                        setClearedIds(new Set(Array.isArray(parsed.clearedIds) ? parsed.clearedIds : []));
                        return;
                    }
                }
            } catch {}

            if (institution?.id) {
                try {
                    const recs = await apiService.fetchModuleRecords<any>('institution_module_states', institution.id);
                    if (cancelled || !Array.isArray(recs)) return;
                    const match = recs.find(r => r?.id === moduleStateId || r?.moduleId === 'bank_reconciliation');
                    const saved = match?.data?.snapshot || match?.data;
                    if (saved && saved.accountId === selectedAccountId) {
                        setOpeningCashBook(String(saved.openingCashBook ?? '0'));
                        setBankStatementClosing(String(saved.bankStatementClosing ?? '0'));
                        setBankCharges(String(saved.bankCharges ?? '0'));
                        setInterestEarned(String(saved.interestEarned ?? '0'));
                        setNotes(String(saved.notes ?? ''));
                        setClearedIds(new Set(Array.isArray(saved.clearedIds) ? saved.clearedIds : []));
                    } else {
                        setClearedIds(new Set());
                    }
                } catch {}
            }
        };
        hydrate();
        return () => {
            cancelled = true;
        };
    }, [storageKey, institution?.id, moduleStateId, selectedAccountId]);

    const matchesSelectedAccount = (rec: any): boolean => {
        if (selectedAccountId === 'ALL' || !selectedAccount) return true;
        const recBankId = String(rec.bankAccountId || rec.bank_account_id || '').trim();
        if (recBankId) return recBankId === selectedAccountId;

        const acctType = String(selectedAccount.type || selectedAccount.accountType || '').toUpperCase();
        const method = String(rec.paymentMethod || rec.payment_method || '').toLowerCase();
        if (acctType === 'MPESA' && /mpesa|m-pesa|paybill/.test(method)) return true;
        if (acctType === 'CASH' && /cash/.test(method)) return true;
        if (acctType === 'BANK' && /bank|transfer|eft|cheque|direct|deposit/.test(method)) return true;
        return false;
    };

    const cashBookEntries = useMemo(() => {
        const list: Array<{
            id: string;
            date: string;
            ref: string;
            description: string;
            party: string;
            method: string;
            kind: 'receipt' | 'expense';
            amount: number;
        }> = [];

        (allReceipts || []).forEach(r => {
            if (!r?.id || !matchesSelectedAccount(r)) return;
            const dt = toIsoDate(r.paymentDate || r.payment_date || r.date || r.createdAt || r.created_at);
            if (startDate && (!dt || dt < startDate)) return;
            if (asOfDate && (!dt || dt > asOfDate)) return;
            const amt = parseAmt(r.amountPaid ?? r.amount_paid ?? r.amount);
            if (amt <= 0) return;
            list.push({
                id: `rec_${r.id}`,
                date: dt,
                ref: String(r.receiptNumber || r.receipt_number || r.relatedTransactionId || r.related_transaction_id || '—'),
                description: String(r.paidFor || r.paid_for || 'Fee Receipt'),
                party: String(r.studentName || r.student_name || 'Student'),
                method: String(r.paymentMethod || r.payment_method || '—'),
                kind: 'receipt',
                amount: amt,
            });
        });

        (allExpenses || []).forEach(e => {
            if (!e?.id || !matchesSelectedAccount(e)) return;
            const dt = toIsoDate(e.date || e.expenseDate || e.createdAt || e.created_at);
            if (startDate && (!dt || dt < startDate)) return;
            if (asOfDate && (!dt || dt > asOfDate)) return;
            const amt = parseAmt(e.amount ?? e.total_amount);
            if (amt <= 0) return;
            list.push({
                id: `exp_${e.id}`,
                date: dt,
                ref: String(e.referenceNumber || e.reference_number || 'PV'),
                description: String(e.description || e.category || 'Expense Voucher'),
                party: String(e.payeeName || e.payee_name || 'Supplier / Payee'),
                method: String(e.paymentMethod || e.payment_method || '—'),
                kind: 'expense',
                amount: amt,
            });
        });

        return list.sort((a, b) => b.date.localeCompare(a.date));
    }, [allReceipts, allExpenses, selectedAccountId, selectedAccount, startDate, asOfDate]);

    const reconMetrics = useMemo(() => {
        let totalReceipts = 0;
        let clearedReceipts = 0;
        let depositsInTransit = 0;
        let depositsInTransitCount = 0;

        let totalExpenses = 0;
        let clearedExpenses = 0;
        let unpresentedCheques = 0;
        let unpresentedChequesCount = 0;

        cashBookEntries.forEach(entry => {
            const isCleared = clearedIds.has(entry.id);
            if (entry.kind === 'receipt') {
                totalReceipts += entry.amount;
                if (isCleared) clearedReceipts += entry.amount;
                else {
                    depositsInTransit += entry.amount;
                    depositsInTransitCount++;
                }
            } else {
                totalExpenses += entry.amount;
                if (isCleared) clearedExpenses += entry.amount;
                else {
                    unpresentedCheques += entry.amount;
                    unpresentedChequesCount++;
                }
            }
        });

        const openBal = parseAmt(openingCashBook);
        const rawClosingCashBook = openBal + totalReceipts - totalExpenses;
        const chargesAmt = parseAmt(bankCharges);
        const interestAmt = parseAmt(interestEarned);
        const adjustedCashBookBalance = rawClosingCashBook + interestAmt - chargesAmt;

        const stmtBal = parseAmt(bankStatementClosing);
        const adjustedBankBalance = stmtBal + depositsInTransit - unpresentedCheques;
        const variance = adjustedBankBalance - adjustedCashBookBalance;
        const isBalanced = Math.abs(variance) < 1;

        return {
            totalReceipts,
            clearedReceipts,
            depositsInTransit,
            depositsInTransitCount,
            totalExpenses,
            clearedExpenses,
            unpresentedCheques,
            unpresentedChequesCount,
            openBal,
            rawClosingCashBook,
            chargesAmt,
            interestAmt,
            adjustedCashBookBalance,
            stmtBal,
            adjustedBankBalance,
            variance,
            isBalanced,
        };
    }, [cashBookEntries, clearedIds, openingCashBook, bankStatementClosing, bankCharges, interestEarned]);

    const filteredEntries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return cashBookEntries.filter(e => {
            if (typeFilter === 'receipts' && e.kind !== 'receipt') return false;
            if (typeFilter === 'expenses' && e.kind !== 'expense') return false;
            if (typeFilter === 'uncleared' && clearedIds.has(e.id)) return false;
            if (q) {
                const hay = `${e.ref} ${e.description} ${e.party} ${e.method} ${e.date}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [cashBookEntries, typeFilter, clearedIds, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PER_PAGE));
    const safePage = Math.min(page, totalPages);
    const pagedEntries = useMemo(
        () => filteredEntries.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE),
        [filteredEntries, safePage]
    );

    const toggleCleared = (id: string) => {
        setClearedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleMarkFilteredCleared = () => {
        setClearedIds(prev => {
            const next = new Set(prev);
            filteredEntries.forEach(e => next.add(e.id));
            return next;
        });
    };

    const handleUnmarkFilteredCleared = () => {
        setClearedIds(prev => {
            const next = new Set(prev);
            filteredEntries.forEach(e => next.delete(e.id));
            return next;
        });
    };

    const handleSaveSnapshot = async () => {
        setIsSaving(true);
        setSaveMessage('');
        try {
            const snapshot = {
                accountId: selectedAccountId,
                accountLabel: selectedAccount ? `${selectedAccount.bankName} - ${selectedAccount.accountName}` : 'Consolidated All Accounts',
                startDate,
                asOfDate,
                openingCashBook: reconMetrics.openBal,
                bankStatementClosing: reconMetrics.stmtBal,
                bankCharges: reconMetrics.chargesAmt,
                interestEarned: reconMetrics.interestAmt,
                adjustedBankBalance: reconMetrics.adjustedBankBalance,
                adjustedCashBookBalance: reconMetrics.adjustedCashBookBalance,
                variance: reconMetrics.variance,
                notes,
                clearedIds: Array.from(clearedIds),
                savedAt: new Date().toISOString(),
            };
            localStorage.setItem(storageKey, JSON.stringify(snapshot));
            if (institution?.id) {
                const nowIso = new Date().toISOString();
                await apiService.saveModuleRecord('institution_module_states', {
                    id: moduleStateId,
                    institutionId: institution.id,
                    institution_id: institution.id,
                    moduleId: 'bank_reconciliation',
                    module_id: 'bank_reconciliation',
                    status: 'active',
                    data: { snapshot },
                    updatedAt: nowIso,
                    updated_at: nowIso,
                });
            }
            if (onLogAction) {
                await onLogAction(
                    `Saved Bank Reconciliation (${snapshot.accountLabel}, ${startDate} → ${asOfDate}): Adjusted Bank ${fmtKes(reconMetrics.adjustedBankBalance)}, Adjusted Cash Book ${fmtKes(reconMetrics.adjustedCashBookBalance)}, Variance ${fmtKes(reconMetrics.variance)}.`
                );
            }
            setSaveMessage('Reconciliation snapshot saved to PostgreSQL!');
            setTimeout(() => setSaveMessage(''), 5000);
        } catch (err: any) {
            alert('Failed to save reconciliation snapshot: ' + (err?.message || 'Unknown error'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleExportReconCsv = () => {
        const headers = ['Section', 'Item / Reference', 'Date', 'Party / Method', 'Amount (KSh)', 'Status'];
        const rows: any[][] = [
            ['BANK STATEMENT', 'Closing Balance per Bank Statement', asOfDate, '', reconMetrics.stmtBal, 'Statement'],
            ['BANK STATEMENT', 'Add: Deposits in Transit (Cleared Pending)', '', `${reconMetrics.depositsInTransitCount} item(s)`, reconMetrics.depositsInTransit, 'Add'],
            ['BANK STATEMENT', 'Less: Unpresented Cheques / Payments', '', `${reconMetrics.unpresentedChequesCount} item(s)`, -reconMetrics.unpresentedCheques, 'Less'],
            ['BANK STATEMENT', 'Adjusted Bank Statement Balance', asOfDate, '', reconMetrics.adjustedBankBalance, reconMetrics.isBalanced ? 'Reconciled' : 'Variance'],
            ['CASH BOOK', 'Opening Cash Book Balance', startDate, '', reconMetrics.openBal, 'Opening'],
            ['CASH BOOK', 'Add: Total Period Receipts', '', '', reconMetrics.totalReceipts, 'Receipts'],
            ['CASH BOOK', 'Less: Total Period Expenses', '', '', -reconMetrics.totalExpenses, 'Expenses'],
            ['CASH BOOK', 'Add: Bank Interest / Direct Credits', '', '', reconMetrics.interestAmt, 'Add'],
            ['CASH BOOK', 'Less: Bank Charges / Fees', '', '', -reconMetrics.chargesAmt, 'Less'],
            ['CASH BOOK', 'Adjusted Cash Book Balance', asOfDate, '', reconMetrics.adjustedCashBookBalance, reconMetrics.isBalanced ? 'Reconciled' : 'Variance'],
            ['RECONCILIATION', 'Net Variance', asOfDate, '', reconMetrics.variance, reconMetrics.isBalanced ? 'BALANCED' : 'UNRECONCILED'],
        ];
        cashBookEntries
            .filter(e => !clearedIds.has(e.id))
            .forEach(e => {
                rows.push([
                    e.kind === 'receipt' ? 'DEPOSIT IN TRANSIT' : 'UNPRESENTED PAYMENT',
                    `${e.ref} — ${e.description}`,
                    e.date,
                    `${e.party} (${e.method})`,
                    e.amount,
                    'Uncleared',
                ]);
            });
        onExportCsv(`bank_reconciliation_${selectedAccountId}_${asOfDate}.csv`, headers, rows);
    };

    const handleDownloadReconPdf = async () => {
        setIsDownloadingPdf(true);
        try {
            const { jsPDF } = await import('jspdf');
            const autoTableModule = await import('jspdf-autotable');
            const autoTable = (autoTableModule as any).default || autoTableModule;

            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageWidth = doc.internal.pageSize.getWidth();
            let headerY = 14;

            const lhImg = await loadLetterheadImageForPdf(letterheadUrl);
            if (lhImg) {
                const maxW = pageWidth - 28;
                const maxH = 24;
                const ratio = Math.min(maxW / lhImg.width, maxH / lhImg.height);
                const drawW = lhImg.width * ratio;
                const drawH = lhImg.height * ratio;
                doc.addImage(lhImg.dataUrl, lhImg.format, (pageWidth - drawW) / 2, 7, drawW, drawH);
                headerY = 7 + drawH + 5;
            } else {
                const lgImg = await loadLetterheadImageForPdf(logoUrl);
                let nameX = 14;
                if (lgImg) {
                    doc.addImage(lgImg.dataUrl, lgImg.format, 14, 8, 12, 12);
                    nameX = 29;
                }
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(15, 23, 42);
                doc.text(institution?.name || 'ACADEMIC INSTITUTION', nameX, 15);
                headerY = 22;
            }

            const acctLabel = selectedAccount
                ? `${selectedAccount.bankName} — ${selectedAccount.accountName} (${selectedAccount.accountNumber || ''})`
                : 'Consolidated All Cash & Bank Accounts';

            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(79, 70, 229);
            doc.text('BANK RECONCILIATION STATEMENT', 14, headerY);

            doc.setFontSize(8.5);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(100, 116, 139);
            doc.text(`Account: ${acctLabel}  |  Period: ${startDate} to ${asOfDate}  |  Generated: ${new Date().toLocaleDateString('en-KE')}`, 14, headerY + 5);

            autoTable(doc, {
                startY: headerY + 10,
                head: [['Reconciliation Schedule', 'Amount (KSh)']],
                body: [
                    ['Balance as per Bank Statement', fmtKes(reconMetrics.stmtBal)],
                    [`Add: Deposits in Transit (${reconMetrics.depositsInTransitCount} item(s))`, fmtKes(reconMetrics.depositsInTransit)],
                    [`Less: Unpresented Cheques / Payments (${reconMetrics.unpresentedChequesCount} item(s))`, `(${fmtKes(reconMetrics.unpresentedCheques)})`],
                    [{ content: 'Adjusted Bank Statement Balance', styles: { fontStyle: 'bold' } }, { content: fmtKes(reconMetrics.adjustedBankBalance), styles: { fontStyle: 'bold' } }],
                    ['Opening Cash Book Balance', fmtKes(reconMetrics.openBal)],
                    ['Add: Total Period Cash Book Receipts', fmtKes(reconMetrics.totalReceipts)],
                    ['Less: Total Period Cash Book Payments / Expenses', `(${fmtKes(reconMetrics.totalExpenses)})`],
                    ['Add: Interest / Direct Bank Credits (unposted)', fmtKes(reconMetrics.interestAmt)],
                    ['Less: Bank Charges / Commissions (unposted)', `(${fmtKes(reconMetrics.chargesAmt)})`],
                    [{ content: 'Adjusted Cash Book Balance', styles: { fontStyle: 'bold' } }, { content: fmtKes(reconMetrics.adjustedCashBookBalance), styles: { fontStyle: 'bold' } }],
                    [
                        { content: reconMetrics.isBalanced ? 'RECONCILIATION STATUS: BALANCED' : 'RECONCILIATION VARIANCE', styles: { fontStyle: 'bold', textColor: reconMetrics.isBalanced ? [5, 150, 105] : [225, 29, 72] } },
                        { content: fmtKes(reconMetrics.variance), styles: { fontStyle: 'bold', textColor: reconMetrics.isBalanced ? [5, 150, 105] : [225, 29, 72] } },
                    ],
                ],
                theme: 'grid',
                headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
                styles: { fontSize: 8.5, cellPadding: 2.5 },
                columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
            });

            const uncleared = cashBookEntries.filter(e => !clearedIds.has(e.id));
            if (uncleared.length > 0) {
                const startY2 = ((doc as any).lastAutoTable?.finalY || 140) + 8;
                doc.setFontSize(9.5);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(15, 23, 42);
                doc.text(`Uncleared Reconciling Items (${uncleared.length})`, 14, startY2);

                autoTable(doc, {
                    startY: startY2 + 3,
                    head: [['Date', 'Type', 'Ref', 'Party & Description', 'Amount (KSh)']],
                    body: uncleared.slice(0, 80).map(u => [
                        u.date,
                        u.kind === 'receipt' ? 'Deposit in Transit' : 'Unpresented Payment',
                        u.ref,
                        `${u.party} — ${u.description}`,
                        fmtKes(u.amount),
                    ]),
                    theme: 'striped',
                    headStyles: { fillColor: [79, 70, 229], fontSize: 8 },
                    styles: { fontSize: 7.5, cellPadding: 2 },
                    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
                });
            }

            doc.save(`Bank_Reconciliation_${asOfDate}.pdf`);
        } catch (err: any) {
            alert('PDF generation failed: ' + (err?.message || 'Unknown error'));
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-300 text-left">
            {/* Hero Header */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-[2rem] p-6 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                            Cash Book vs Bank Statement
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${
                            reconMetrics.isBalanced
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                                : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                        }`}>
                            {reconMetrics.isBalanced ? '✅ Reconciled (Zero Variance)' : `⚠️ Variance: ${fmtKes(reconMetrics.variance)}`}
                        </span>
                    </div>
                    <h3 className="text-xl font-black tracking-tight mt-2">Bank &amp; M-Pesa Reconciliation Statement</h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                        Tick cleared statement items to isolate Deposits in Transit &amp; Unpresented Cheques and verify closing cash integrity.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleSaveSnapshot}
                        disabled={isSaving}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                        {isSaving ? 'Saving...' : '💾 Save Snapshot'}
                    </button>
                    <button
                        type="button"
                        onClick={handleExportReconCsv}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer"
                    >
                        📊 Export CSV
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadReconPdf}
                        disabled={isDownloadingPdf}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                        {isDownloadingPdf ? 'Generating...' : '📥 Download Statement PDF'}
                    </button>
                </div>
            </div>

            {saveMessage && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                    <CheckCircleIcon className="w-5 h-5 text-emerald-600" />
                    <span>{saveMessage}</span>
                </div>
            )}

            {/* Statement Inputs & Account Filter */}
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="md:col-span-2">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Bank / M-Pesa Account</label>
                    <select
                        value={selectedAccountId}
                        onChange={(e) => setSelectedAccountId(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-900 dark:text-white"
                    >
                        <option value="ALL">Consolidated (All Accounts)</option>
                        {(bankAccounts || []).map(ba => (
                            <option key={ba.id} value={ba.id}>
                                {ba.bankName} — {ba.accountName} ({ba.accountNumber || ba.type})
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">From Date</label>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">As Of Date</label>
                    <input
                        type="date"
                        value={asOfDate}
                        onChange={(e) => setAsOfDate(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Opening Cash Book (KSh)</label>
                    <input
                        type="number"
                        value={openingCashBook}
                        onChange={(e) => setOpeningCashBook(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-indigo-500 mb-1">Bank Stmt Closing (KSh)</label>
                    <input
                        type="number"
                        value={bankStatementClosing}
                        onChange={(e) => setBankStatementClosing(e.target.value)}
                        className="w-full px-3 py-2.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-black font-mono text-indigo-700 dark:text-indigo-300"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Unposted Bank Charges</label>
                    <input
                        type="number"
                        value={bankCharges}
                        onChange={(e) => setBankCharges(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Unposted Interest Earned</label>
                    <input
                        type="number"
                        value={interestEarned}
                        onChange={(e) => setInterestEarned(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold font-mono"
                    />
                </div>
                <div className="md:col-span-4">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Reconciliation Notes / Auditor Remarks</label>
                    <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Monthly KCB Main Tuition account reconciliation verified against statement..."
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold"
                    />
                </div>
            </div>

            {/* Side-by-Side Reconciliation Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Bank Statement Reconciliation</h4>
                    <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">Closing Balance per Bank Statement</span>
                            <span className="font-mono font-bold">{fmtKes(reconMetrics.stmtBal)}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">+ Deposits in Transit ({reconMetrics.depositsInTransitCount})</span>
                            <span className="font-mono font-bold text-emerald-600">{fmtKes(reconMetrics.depositsInTransit)}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-rose-600 dark:text-rose-400">− Unpresented Cheques / Payments ({reconMetrics.unpresentedChequesCount})</span>
                            <span className="font-mono font-bold text-rose-600">({fmtKes(reconMetrics.unpresentedCheques)})</span>
                        </div>
                        <div className="flex justify-between pt-2 text-sm font-black text-slate-900 dark:text-white">
                            <span>Adjusted Bank Balance</span>
                            <span className="font-mono text-indigo-600 dark:text-indigo-400">{fmtKes(reconMetrics.adjustedBankBalance)}</span>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Cash Book Reconciliation</h4>
                    <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">Opening Balance + Period Receipts ({fmtKes(reconMetrics.totalReceipts)})</span>
                            <span className="font-mono font-bold">{fmtKes(reconMetrics.openBal + reconMetrics.totalReceipts)}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-rose-600 dark:text-rose-400">− Period Cash Book Expenses &amp; Vouchers</span>
                            <span className="font-mono font-bold text-rose-600">({fmtKes(reconMetrics.totalExpenses)})</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">+ Bank Interest − Bank Charges</span>
                            <span className="font-mono font-bold">{fmtKes(reconMetrics.interestAmt - reconMetrics.chargesAmt)}</span>
                        </div>
                        <div className="flex justify-between pt-2 text-sm font-black text-slate-900 dark:text-white">
                            <span>Adjusted Cash Book Balance</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">{fmtKes(reconMetrics.adjustedCashBookBalance)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Transaction Clearing Table */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search ref, party, description..."
                                className="pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold w-60"
                            />
                        </div>
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value as any)}
                            className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold"
                        >
                            <option value="all">All Entries ({cashBookEntries.length})</option>
                            <option value="uncleared">Uncleared Only</option>
                            <option value="receipts">Receipts / Deposits</option>
                            <option value="expenses">Expenses / Vouchers</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleMarkFilteredCleared}
                            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                        >
                            ✓ Mark Filtered Cleared
                        </button>
                        <button
                            type="button"
                            onClick={handleUnmarkFilteredCleared}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                        >
                            Reset Filtered
                        </button>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                <th className="py-3 px-4 text-center w-24">Cleared?</th>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">Ref / Receipt / PV</th>
                                <th className="py-3 px-4">Party &amp; Description</th>
                                <th className="py-3 px-4">Method</th>
                                <th className="py-3 px-4">Type</th>
                                <th className="py-3 px-4 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {pagedEntries.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-10 text-center text-slate-400 font-bold">
                                        No cash book transactions found for this account and period.
                                    </td>
                                </tr>
                            ) : (
                                pagedEntries.map(entry => {
                                    const isCleared = clearedIds.has(entry.id);
                                    return (
                                        <tr
                                            key={entry.id}
                                            onClick={() => toggleCleared(entry.id)}
                                            className={`cursor-pointer transition-colors ${
                                                isCleared
                                                    ? 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70'
                                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                            }`}
                                        >
                                            <td className="py-2.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={isCleared}
                                                    onChange={() => toggleCleared(entry.id)}
                                                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
                                                />
                                            </td>
                                            <td className="py-2.5 px-4 font-mono whitespace-nowrap">{entry.date}</td>
                                            <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{entry.ref}</td>
                                            <td className="py-2.5 px-4">
                                                <div className="font-bold text-slate-900 dark:text-white">{entry.party}</div>
                                                <div className="text-[11px] text-slate-500 truncate max-w-xs">{entry.description}</div>
                                            </td>
                                            <td className="py-2.5 px-4">{entry.method}</td>
                                            <td className="py-2.5 px-4">
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                    entry.kind === 'receipt'
                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                                }`}>
                                                    {entry.kind === 'receipt' ? (isCleared ? 'Cleared Deposit' : 'Deposit in Transit') : (isCleared ? 'Cleared Payment' : 'Unpresented')}
                                                </span>
                                            </td>
                                            <td className={`py-2.5 px-4 text-right font-mono font-black ${entry.kind === 'receipt' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {fmtKes(entry.amount)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {filteredEntries.length > PER_PAGE && (
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                        <span>Showing {(safePage - 1) * PER_PAGE + 1}–{Math.min(safePage * PER_PAGE, filteredEntries.length)} of {filteredEntries.length}</span>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage <= 1} className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40">Prev</button>
                            <span className="font-mono">Page {safePage} / {totalPages}</span>
                            <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40">Next</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
