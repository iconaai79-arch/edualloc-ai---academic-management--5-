import React, { useMemo, useRef, useState } from 'react';
import {
    Bell,
    CheckCircle2,
    CreditCard,
    FileText,
    Pencil,
    Plus,
    Printer,
    Receipt,
    RotateCcw,
    Search,
    Trash2,
    X,
    Ban,
    AlertTriangle
} from 'lucide-react';
import {
    independentTransportService,
    type IndependentBill,
    type IndependentOperator,
    type IndependentPayment,
    type IndependentRoute,
    type IndependentSubscription
} from '../../services/independentTransportService';
import { apiService } from '../../services/apiService';
import { printEposThermalReceiptElement } from '../Finance/EposThermalReceiptPreview';

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

interface Props {
    operator: IndependentOperator;
    routes: IndependentRoute[];
    subscriptions: IndependentSubscription[];
    bills: IndependentBill[];
    payments: IndependentPayment[];
    currentUserName?: string;
    smsInstitutionId: string;
    onReload: () => Promise<void>;
    onFlash: (type: 'ok' | 'err', text: string) => void;
    onSendFeeReminder: (bill: IndependentBill) => Promise<void>;
}

export const IndependentBillingPanel: React.FC<Props> = ({
    operator,
    routes,
    subscriptions,
    bills,
    payments,
    currentUserName,
    smsInstitutionId,
    onReload,
    onFlash,
    onSendFeeReminder
}) => {
    const [subTab, setSubTab] = useState<'invoices' | 'payments'>('invoices');

    // Generate bills
    const [billPeriod, setBillPeriod] = useState(() => new Date().toISOString().slice(0, 7));
    const [generatingBills, setGeneratingBills] = useState(false);

    // Invoice filters
    const [invSearch, setInvSearch] = useState('');
    const [invStatus, setInvStatus] = useState<'all' | 'unpaid' | 'partial' | 'paid' | 'waived'>('all');
    const [invPeriod, setInvPeriod] = useState('all');
    const [invSchool, setInvSchool] = useState('all');
    const [invRoute, setInvRoute] = useState('all');

    // Payment filters
    const [paySearch, setPaySearch] = useState('');
    const [payStatus, setPayStatus] = useState<'all' | 'posted' | 'reversed'>('all');

    // Invoice Create/Edit modal
    const [showInvModal, setShowInvModal] = useState(false);
    const [editInvId, setEditInvId] = useState<string | null>(null);
    const [invSubId, setInvSubId] = useState('');
    const [invStudentSearch, setInvStudentSearch] = useState('');
    const [invPickerOpen, setInvPickerOpen] = useState(false);
    const [invFormPeriod, setInvFormPeriod] = useState(() => new Date().toISOString().slice(0, 7));
    const [invFormAmt, setInvFormAmt] = useState('');
    const [invFormNotes, setInvFormNotes] = useState('');
    const [invSaving, setInvSaving] = useState(false);

    // Post Payment modal (works standalone OR targeted to a bill)
    const [showPayModal, setShowPayModal] = useState(false);
    const [payTargetSubId, setPayTargetSubId] = useState('');
    const [payStudentSearch, setPayStudentSearch] = useState('');
    const [payPickerOpen, setPayPickerOpen] = useState(false);
    const [payTargetBillId, setPayTargetBillId] = useState(''); // '' = auto-allocate oldest unpaid
    const [payAmount, setPayAmount] = useState('');
    const [payMethod, setPayMethod] = useState('mpesa');
    const [payRef, setPayRef] = useState('');
    const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [payNotes, setPayNotes] = useState('');
    const [paySendSms, setPaySendSms] = useState(true);
    const [payError, setPayError] = useState<string | null>(null);
    const [paySaving, setPaySaving] = useState(false);

    // Reverse payment modal
    const [reverseTarget, setReverseTarget] = useState<IndependentPayment | null>(null);
    const [reverseReason, setReverseReason] = useState('');
    const [reversing, setReversing] = useState(false);

    // Bulk remind state
    const [remindingBulk, setRemindingBulk] = useState(false);

    // Instant 80mm thermal receipt preview
    const [receiptPreview, setReceiptPreview] = useState<IndependentPayment | null>(null);
    const receiptPrintRef = useRef<HTMLDivElement | null>(null);

    const periodOptions = useMemo(() => {
        const set = new Set<string>();
        bills.forEach(b => { if (b.periodLabel) set.add(b.periodLabel); });
        return Array.from(set).sort((a, b) => b.localeCompare(a));
    }, [bills]);

    const schoolOptions = useMemo(() => {
        const map = new Map<string, string>();
        bills.forEach(b => { if (b.schoolName) map.set(b.schoolName.toLowerCase(), b.schoolName); });
        return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
    }, [bills]);

    const stats = useMemo(() => {
        const activeBills = bills.filter(b => b.status !== 'waived');
        const totalBilled = activeBills.reduce((s, b) => s + Number(b.amount || 0), 0);
        const totalBillPaid = activeBills.reduce((s, b) => s + Number(b.amountPaid || 0), 0);
        const outstanding = activeBills.reduce((s, b) => s + Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0)), 0);
        const advanceCredits = payments
            .filter(p => p.status === 'posted' && !p.billId)
            .reduce((s, p) => s + Number(p.amount || 0), 0);
        const unpaidCount = bills.filter(b => b.status === 'unpaid' || b.status === 'partial').length;
        return { totalBilled, totalBillPaid, outstanding, advanceCredits, unpaidCount };
    }, [bills, payments]);

    const filteredBills = useMemo(() => {
        const q = invSearch.trim().toLowerCase();
        return bills.filter(b => {
            if (invStatus !== 'all' && b.status !== invStatus) return false;
            if (invPeriod !== 'all' && b.periodLabel !== invPeriod) return false;
            if (invSchool !== 'all' && (b.schoolName || '').toLowerCase() !== invSchool.toLowerCase()) return false;
            if (invRoute !== 'all' && b.routeId !== invRoute) return false;
            if (q) {
                const hay = [b.studentName, b.schoolName, b.periodLabel, b.paymentReference, b.parentPhone, b.notes]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [bills, invSearch, invStatus, invPeriod, invSchool, invRoute]);

    const filteredPayments = useMemo(() => {
        const q = paySearch.trim().toLowerCase();
        return payments.filter(p => {
            if (payStatus !== 'all' && p.status !== payStatus) return false;
            if (q) {
                const hay = [p.receiptNumber, p.studentName, p.schoolName, p.paymentReference, p.paymentMethod, p.periodLabel, p.notes]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [payments, paySearch, payStatus]);

    const selectedStudentBills = useMemo(
        () => bills.filter(b => b.subscriptionId === payTargetSubId && (b.status === 'unpaid' || b.status === 'partial')),
        [bills, payTargetSubId]
    );

    const openBalanceBySubId = useMemo(() => {
        const map = new Map<string, number>();
        bills.forEach(b => {
            if (b.status === 'unpaid' || b.status === 'partial') {
                const due = Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0));
                map.set(b.subscriptionId, (map.get(b.subscriptionId) || 0) + due);
            }
        });
        return map;
    }, [bills]);

    const filterStudentsByQuery = (query: string) => {
        const q = query.trim().toLowerCase();
        if (!q) return subscriptions;
        return subscriptions.filter(s => {
            const hay = [s.studentName, s.schoolName, s.gradeOrClass, s.parentName, s.parentPhone, s.pickupLandmark, s.dropoffLandmark]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return hay.includes(q);
        });
    };

    const payModalStudents = useMemo(() => filterStudentsByQuery(payStudentSearch), [subscriptions, payStudentSearch]);
    const invModalStudents = useMemo(() => filterStudentsByQuery(invStudentSearch), [subscriptions, invStudentSearch]);
    const selectedPayStudent = useMemo(() => subscriptions.find(s => s.id === payTargetSubId) || null, [subscriptions, payTargetSubId]);
    const selectedInvStudent = useMemo(() => subscriptions.find(s => s.id === invSubId) || null, [subscriptions, invSubId]);

    const openNewInvoiceModal = () => {
        setEditInvId(null);
        setInvSubId('');
        setInvStudentSearch('');
        setInvPickerOpen(true);
        setInvFormPeriod(billPeriod || new Date().toISOString().slice(0, 7));
        setInvFormAmt('');
        setInvFormNotes('');
        setShowInvModal(true);
    };

    const openEditInvoiceModal = (bill: IndependentBill) => {
        setEditInvId(bill.id);
        setInvSubId(bill.subscriptionId);
        const sub = subscriptions.find(s => s.id === bill.subscriptionId);
        setInvStudentSearch(sub ? `${sub.studentName} — ${sub.schoolName}` : '');
        setInvPickerOpen(false);
        setInvFormPeriod(bill.periodLabel);
        setInvFormAmt(String(bill.amount));
        setInvFormNotes(bill.notes || '');
        setShowInvModal(true);
    };

    const openPostPaymentModal = (opts?: { bill?: IndependentBill; subscriptionId?: string }) => {
        if (opts?.bill) {
            const sub = subscriptions.find(s => s.id === opts.bill!.subscriptionId);
            setPayTargetSubId(opts.bill.subscriptionId);
            setPayStudentSearch(sub ? `${sub.studentName} — ${sub.schoolName}` : (opts.bill.studentName || ''));
            setPayPickerOpen(false);
            setPayTargetBillId(opts.bill.id);
            setPayAmount(String(Math.max(0, Number(opts.bill.amount || 0) - Number(opts.bill.amountPaid || 0))));
        } else {
            const subId = opts?.subscriptionId || '';
            const sub = subscriptions.find(s => s.id === subId);
            setPayTargetSubId(subId);
            setPayStudentSearch(sub ? `${sub.studentName} — ${sub.schoolName}` : '');
            setPayPickerOpen(!subId);
            setPayTargetBillId('');
            setPayAmount(sub?.feeAmount ? String(sub.feeAmount) : '');
        }
        setPayMethod('mpesa');
        setPayRef('');
        setPayDate(new Date().toISOString().slice(0, 10));
        setPayNotes('');
        setPaySendSms(true);
        setPayError(null);
        setShowPayModal(true);
    };

    const handleGenerateBills = async () => {
        if (!billPeriod.trim()) return;
        setGeneratingBills(true);
        try {
            const count = await independentTransportService.generateBills(operator.id, billPeriod.trim());
            onFlash('ok', count > 0 ? `Generated ${count} invoice(s) for ${billPeriod.trim()}.` : `All active students already have invoices for ${billPeriod.trim()}.`);
            await onReload();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to generate invoices.');
        } finally {
            setGeneratingBills(false);
        }
    };

    const handleSaveInvoice = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!invSubId || !invFormPeriod.trim() || Number(invFormAmt) <= 0) return;
        setInvSaving(true);
        try {
            await independentTransportService.saveBill({
                id: editInvId || undefined,
                operatorId: operator.id,
                subscriptionId: invSubId,
                periodLabel: invFormPeriod.trim(),
                amount: Number(invFormAmt),
                notes: invFormNotes.trim() || undefined,
            });
            setShowInvModal(false);
            onFlash('ok', editInvId ? 'Invoice updated.' : 'Invoice created.');
            await onReload();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to save invoice.');
        } finally {
            setInvSaving(false);
        }
    };

    const handleToggleWaive = async (bill: IndependentBill) => {
        const nextStatus = bill.status === 'waived' ? 'unpaid' : 'waived';
        try {
            await independentTransportService.setBillStatus(bill.id, operator.id, nextStatus);
            onFlash('ok', nextStatus === 'waived' ? 'Invoice waived.' : 'Invoice reopened.');
            await onReload();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to update invoice status.');
        }
    };

    const handleDeleteInvoice = async (bill: IndependentBill) => {
        if (!window.confirm(`Delete invoice for ${bill.studentName || 'student'} (${bill.periodLabel})?`)) return;
        try {
            await independentTransportService.deleteBill(bill.id, operator.id);
            onFlash('ok', 'Invoice deleted.');
            await onReload();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to delete invoice.');
        }
    };

    const handlePostPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        setPayError(null);
        const amt = Number(payAmount);
        if (!payTargetSubId) {
            setPayError('Please select a student from the search list first.');
            return;
        }
        if (!Number.isFinite(amt) || amt <= 0) {
            setPayError('Please enter a valid payment amount greater than 0.');
            return;
        }
        setPaySaving(true);
        const targetSub = subscriptions.find(s => s.id === payTargetSubId);
        const targetBill = bills.find(b => b.id === payTargetBillId);
        try {
            const paidAtIso = payDate
                ? new Date(`${payDate}T${new Date().toTimeString().slice(0, 8)}`).toISOString()
                : new Date().toISOString();
            const res = await independentTransportService.postPayment({
                operatorId: operator.id,
                subscriptionId: payTargetSubId,
                billId: payTargetBillId || undefined,
                amount: amt,
                paymentMethod: payMethod,
                paymentReference: payRef.trim() || undefined,
                notes: payNotes.trim() || undefined,
                paidAt: paidAtIso,
                postedBy: currentUserName || operator.ownerName || operator.businessName,
            });

            // Send SMS payment receipt confirmation to parent (non-blocking for recording)
            let smsOutcome = '';
            if (paySendSms && targetSub?.parentPhone) {
                const refPart = payRef.trim() ? ` Ref: ${payRef.trim()}.` : '';
                const balPart = res.updatedBalance !== undefined
                    ? ` Bal: ${fmt(res.updatedBalance)}.`
                    : '';
                const smsMsg = `${operator.businessName}: Received ${fmt(amt)} (${payMethod.toUpperCase()}) for ${targetSub.studentName}.${refPart} Rcpt: ${res.receiptNumber}.${balPart} Thank you!`;
                const smsUnits = Math.max(1, Math.ceil(smsMsg.length / 160));
                try {
                    const smsRes = await apiService.sendSms(targetSub.parentPhone, smsMsg, undefined, smsUnits, smsInstitutionId);
                    if (smsRes?.success) {
                        smsOutcome = ` • SMS sent to ${targetSub.parentPhone}`;
                    } else {
                        smsOutcome = ` • SMS failed: ${smsRes?.message || 'gateway error'}`;
                    }
                } catch (smsErr: any) {
                    smsOutcome = ` • SMS failed: ${smsErr?.message || 'network error'}`;
                }
            } else if (paySendSms && !targetSub?.parentPhone) {
                smsOutcome = ' • SMS skipped (no parent phone)';
            }

            setShowPayModal(false);
            setSubTab('payments');
            onFlash(
                smsOutcome.includes('SMS failed') ? 'err' : 'ok',
                `Payment posted! Receipt #${res.receiptNumber}${smsOutcome}`
            );
            await onReload();

            // Open instant receipt preview for the posted payment
            if (res.payments?.[0]) {
                const linkedBill = bills.find(b => b.id === (res.payments[0].billId || payTargetBillId)) || targetBill;
                setReceiptPreview({
                    ...res.payments[0],
                    studentName: targetSub?.studentName,
                    schoolName: targetSub?.schoolName,
                    parentName: targetSub?.parentName,
                    parentPhone: targetSub?.parentPhone,
                    gradeOrClass: targetSub?.gradeOrClass,
                    periodLabel: linkedBill?.periodLabel || null,
                    amount: amt,
                });
            }
        } catch (err: any) {
            const msg = err?.message || 'Failed to post payment.';
            setPayError(msg);
            onFlash('err', msg);
        } finally {
            setPaySaving(false);
        }
    };

    const handleConfirmReverse = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!reverseTarget) return;
        setReversing(true);
        try {
            await independentTransportService.reversePayment(reverseTarget.id, operator.id, reverseReason.trim() || 'Reversed by operator');
            setReverseTarget(null);
            setReverseReason('');
            onFlash('ok', `Payment #${reverseTarget.receiptNumber} reversed and invoice balance updated.`);
            await onReload();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to reverse payment.');
        } finally {
            setReversing(false);
        }
    };

    const handleBulkRemindUnpaid = async () => {
        const targets = filteredBills.filter(b => (b.status === 'unpaid' || b.status === 'partial') && b.parentPhone);
        if (targets.length === 0) {
            onFlash('err', 'No unpaid or partial invoices with parent phone numbers in the current view.');
            return;
        }
        if (!window.confirm(`Send SMS fee reminders to ${targets.length} unpaid/partial invoice contact(s)?`)) return;
        setRemindingBulk(true);
        let sent = 0;
        let failed = 0;
        try {
            for (const b of targets) {
                const due = Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0));
                const msg = `${operator.businessName}: Friendly reminder that transport fee of ${fmt(due)} for ${b.studentName || 'your child'} (${b.periodLabel}) is due. Pay via M-Pesa to ${operator.mpesaPhoneNumber || operator.phoneNumber}.`;
                try {
                    const res = await apiService.sendSms(b.parentPhone!, msg, undefined, 1, smsInstitutionId);
                    if (res?.success) sent++;
                    else failed++;
                } catch (_) {
                    failed++;
                }
            }
            onFlash(sent > 0 ? 'ok' : 'err', `Reminders dispatched: ${sent} sent${failed > 0 ? `, ${failed} failed` : ''}.`);
        } finally {
            setRemindingBulk(false);
        }
    };

    return (
        <div className="space-y-5">
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Billed</p>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{fmt(stats.totalBilled)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{bills.filter(b => b.status !== 'waived').length} active invoice(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Collected</p>
                    <p className="text-xl font-black text-emerald-600 mt-1">{fmt(stats.totalBillPaid)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{payments.filter(p => p.status === 'posted').length} posted payment(s)</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Outstanding</p>
                    <p className="text-xl font-black text-rose-600 mt-1">{fmt(stats.outstanding)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{stats.unpaidCount} unpaid / partial</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Advance / Unallocated</p>
                    <p className="text-xl font-black text-indigo-600 mt-1">{fmt(stats.advanceCredits)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Payments ahead of bills</p>
                </div>
            </div>

            {/* Action Bar */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        value={billPeriod}
                        onChange={e => setBillPeriod(e.target.value)}
                        placeholder="Period (e.g. 2027-01)"
                        className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold w-40"
                    />
                    <button
                        type="button"
                        disabled={generatingBills || subscriptions.length === 0}
                        onClick={handleGenerateBills}
                        className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-black uppercase disabled:opacity-50"
                    >
                        {generatingBills ? 'Generating...' : 'Generate Bills'}
                    </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={remindingBulk || stats.unpaidCount === 0}
                        onClick={handleBulkRemindUnpaid}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-black uppercase disabled:opacity-40"
                    >
                        <Bell className="w-3.5 h-3.5" />
                        {remindingBulk ? 'Sending...' : 'Remind Unpaid'}
                    </button>
                    <button
                        type="button"
                        disabled={subscriptions.length === 0}
                        onClick={openNewInvoiceModal}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-40"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Invoice
                    </button>
                    <button
                        type="button"
                        disabled={subscriptions.length === 0}
                        onClick={() => openPostPaymentModal()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-40 shadow-sm"
                    >
                        <CreditCard className="w-3.5 h-3.5" /> Post Payment
                    </button>
                </div>
            </div>

            {/* Sub-tabs: Invoices vs Payments & Receipts */}
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900/60 p-1.5 rounded-2xl w-fit border border-slate-200 dark:border-slate-800">
                <button
                    type="button"
                    onClick={() => setSubTab('invoices')}
                    className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        subTab === 'invoices'
                            ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                >
                    <FileText className="w-3.5 h-3.5" />
                    Invoices ({bills.length})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('payments')}
                    className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        subTab === 'payments'
                            ? 'bg-white dark:bg-slate-800 text-emerald-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                >
                    <Receipt className="w-3.5 h-3.5" />
                    Payments &amp; Receipts ({payments.length})
                </button>
            </div>

            {/* ── INVOICES VIEW ── */}
            {subTab === 'invoices' && (
                <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={invSearch}
                                onChange={e => setInvSearch(e.target.value)}
                                placeholder="Search student, school, period, ref..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold outline-none focus:border-indigo-500"
                            />
                        </div>
                        <select value={invStatus} onChange={e => setInvStatus(e.target.value as any)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                            <option value="all">All Statuses</option>
                            <option value="unpaid">Unpaid</option>
                            <option value="partial">Partial</option>
                            <option value="paid">Paid</option>
                            <option value="waived">Waived</option>
                        </select>
                        <select value={invPeriod} onChange={e => setInvPeriod(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                            <option value="all">All Periods</option>
                            {periodOptions.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                        <select value={invSchool} onChange={e => setInvSchool(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                            <option value="all">All Schools</option>
                            {schoolOptions.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <select value={invRoute} onChange={e => setInvRoute(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                            <option value="all">All Routes</option>
                            {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                        </select>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Period / Notes</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Amount</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Paid</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Balance</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredBills.map(b => {
                                    const bal = b.status === 'waived' ? 0 : Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0));
                                    return (
                                        <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                            <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">
                                                {b.studentName || 'Student'}
                                                <div className="text-[10px] font-semibold text-slate-400">{b.schoolName}{b.parentPhone ? ` • ${b.parentPhone}` : ''}</div>
                                            </td>
                                            <td className="px-5 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                                                {b.periodLabel}
                                                {b.notes && <div className="text-[10px] font-normal text-slate-400 line-clamp-1">{b.notes}</div>}
                                            </td>
                                            <td className="px-5 py-3 text-xs text-right font-bold">{fmt(b.amount)}</td>
                                            <td className="px-5 py-3 text-xs text-right font-black text-emerald-600">{fmt(b.amountPaid)}</td>
                                            <td className={`px-5 py-3 text-xs text-right font-black ${bal > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{fmt(bal)}</td>
                                            <td className="px-5 py-3 text-center">
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                    b.status === 'paid'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : b.status === 'partial'
                                                        ? 'bg-amber-50 text-amber-700'
                                                        : b.status === 'waived'
                                                        ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                                        : 'bg-rose-50 text-rose-700'
                                                }`}>
                                                    {b.status}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    {(b.status === 'unpaid' || b.status === 'partial') && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => openPostPaymentModal({ bill: b })}
                                                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase"
                                                            >
                                                                Pay
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => onSendFeeReminder(b)}
                                                                className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-[9px] font-black uppercase"
                                                                title="Send SMS reminder"
                                                            >
                                                                Remind
                                                            </button>
                                                        </>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditInvoiceModal(b)}
                                                        title="Edit invoice"
                                                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleWaive(b)}
                                                        title={b.status === 'waived' ? 'Reopen invoice' : 'Waive invoice'}
                                                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    >
                                                        {b.status === 'waived' ? <RotateCcw className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                                                    </button>
                                                    {Number(b.amountPaid || 0) === 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteInvoice(b)}
                                                            title="Delete invoice"
                                                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredBills.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-12 text-center text-xs font-bold text-slate-400">
                                            No invoices match the current filter. Click <strong>Generate Bills</strong> or <strong>New Invoice</strong>.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── PAYMENTS & RECEIPTS VIEW ── */}
            {subTab === 'payments' && (
                <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={paySearch}
                                onChange={e => setPaySearch(e.target.value)}
                                placeholder="Search receipt #, student, M-Pesa ref..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold outline-none focus:border-emerald-500"
                            />
                        </div>
                        <select value={payStatus} onChange={e => setPayStatus(e.target.value as any)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                            <option value="all">All Statuses</option>
                            <option value="posted">Posted</option>
                            <option value="reversed">Reversed</option>
                        </select>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Receipt #</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Date</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Invoice / Allocation</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Method / Ref</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Amount</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                    <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredPayments.map(p => (
                                    <tr key={p.id} className={p.status === 'reversed' ? 'opacity-60' : ''}>
                                        <td className="px-5 py-3 font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">{p.receiptNumber}</td>
                                        <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">
                                            {p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-GB') : '—'}
                                        </td>
                                        <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">
                                            {p.studentName || 'Student'}
                                            <div className="text-[10px] font-normal text-slate-400">{p.schoolName}</div>
                                        </td>
                                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                                            {p.periodLabel ? p.periodLabel : <span className="text-indigo-600 font-bold">Advance / Credit</span>}
                                            {p.reversalReason && <div className="text-[10px] text-rose-500 font-semibold">Reason: {p.reversalReason}</div>}
                                        </td>
                                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300 uppercase">
                                            {p.paymentMethod}
                                            {p.paymentReference && <div className="font-mono text-[10px] text-slate-400 normal-case">{p.paymentReference}</div>}
                                        </td>
                                        <td className="px-5 py-3 text-xs text-right font-black text-emerald-600">{fmt(p.amount)}</td>
                                        <td className="px-5 py-3 text-center">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                p.status === 'posted' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                            }`}>
                                                {p.status}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setReceiptPreview(p)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[9px] font-black uppercase"
                                                >
                                                    <Printer className="w-3 h-3" /> Receipt
                                                </button>
                                                {p.status === 'posted' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setReverseTarget(p); setReverseReason(''); }}
                                                        title="Reverse payment"
                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[9px] font-black uppercase"
                                                    >
                                                        <RotateCcw className="w-3 h-3" /> Reverse
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredPayments.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="px-5 py-12 text-center text-xs font-bold text-slate-400">
                                            No payments recorded yet. Click <strong>Post Payment</strong> to record one.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ── MODAL: Create / Edit Invoice ── */}
            {showInvModal && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowInvModal(false)}>
                    <form onSubmit={handleSaveInvoice} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
                        <div className="flex justify-between items-center">
                            <h3 className="font-black text-base uppercase tracking-tight">{editInvId ? 'Edit Invoice' : 'Create Single Invoice'}</h3>
                            <button type="button" onClick={() => setShowInvModal(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <div className="space-y-1.5 relative">
                            <span className="text-[10px] font-black uppercase text-slate-400">Student *</span>
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={invStudentSearch}
                                    onFocus={() => setInvPickerOpen(true)}
                                    onChange={e => {
                                        setInvStudentSearch(e.target.value);
                                        setInvPickerOpen(true);
                                        if (invSubId) setInvSubId('');
                                    }}
                                    placeholder="Search student, school or parent phone..."
                                    className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500"
                                />
                                {(invStudentSearch || invSubId) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setInvSubId('');
                                            setInvStudentSearch('');
                                            setInvPickerOpen(true);
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        title="Clear student"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                            {selectedInvStudent && !invPickerOpen && (
                                <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                                    Selected: {selectedInvStudent.studentName} ({selectedInvStudent.schoolName})
                                </p>
                            )}
                            {invPickerOpen && (
                                <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
                                    {invModalStudents.map(s => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => {
                                                setInvSubId(s.id);
                                                setInvStudentSearch(`${s.studentName} — ${s.schoolName}`);
                                                setInvPickerOpen(false);
                                                if (!editInvId && s.feeAmount) {
                                                    setInvFormAmt(String(s.feeAmount));
                                                }
                                            }}
                                            className={`w-full text-left px-3 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition-colors flex items-center justify-between gap-2 ${
                                                s.id === invSubId ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : ''
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <p className="text-xs font-black text-slate-900 dark:text-white truncate">{s.studentName}</p>
                                                <p className="text-[10px] text-slate-500 truncate">{s.schoolName}{s.parentPhone ? ` • ${s.parentPhone}` : ''}</p>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-400 shrink-0">{fmt(s.feeAmount)}</span>
                                        </button>
                                    ))}
                                    {invModalStudents.length === 0 && (
                                        <p className="px-3 py-4 text-center text-xs font-bold text-slate-400">No matching students found.</p>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Period / Label *</span>
                                <input required value={invFormPeriod} onChange={e => setInvFormPeriod(e.target.value)} placeholder="e.g. 2027-01" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Amount (KES) *</span>
                                <input required type="number" min="1" step="any" value={invFormAmt} onChange={e => setInvFormAmt(e.target.value)} placeholder="e.g. 2800" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                            </label>
                        </div>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-black uppercase text-slate-400">Notes (optional)</span>
                            <input value={invFormNotes} onChange={e => setInvFormNotes(e.target.value)} placeholder="e.g. Mid-month joiner, arrears B/F, custom fee" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                        </label>
                        <div className="flex justify-end gap-2 pt-1">
                            <button type="button" onClick={() => setShowInvModal(false)} className="px-4 py-2.5 text-xs font-bold text-slate-500">Cancel</button>
                            <button type="submit" disabled={invSaving || !invSubId} className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                {invSaving ? 'Saving...' : editInvId ? 'Save Changes' : 'Create Invoice'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ── MODAL: Post Payment (Standalone or Bill-linked) ── */}
            {showPayModal && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowPayModal(false)}>
                    <form onSubmit={handlePostPayment} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800">
                        <div className="flex justify-between items-center">
                            <h3 className="font-black text-base uppercase tracking-tight">Post Payment</h3>
                            <button type="button" onClick={() => setShowPayModal(false)}><X className="w-4 h-4" /></button>
                        </div>
                        <div className="space-y-1.5 relative">
                            <span className="text-[10px] font-black uppercase text-slate-400">Student *</span>
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={payStudentSearch}
                                    onFocus={() => setPayPickerOpen(true)}
                                    onChange={e => {
                                        setPayStudentSearch(e.target.value);
                                        setPayPickerOpen(true);
                                        if (payTargetSubId) {
                                            setPayTargetSubId('');
                                            setPayTargetBillId('');
                                        }
                                    }}
                                    placeholder="Search student, school or parent phone..."
                                    className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-emerald-500"
                                />
                                {(payStudentSearch || payTargetSubId) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPayTargetSubId('');
                                            setPayTargetBillId('');
                                            setPayStudentSearch('');
                                            setPayAmount('');
                                            setPayPickerOpen(true);
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        title="Clear student"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                            {selectedPayStudent && !payPickerOpen && (
                                <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                    Selected: {selectedPayStudent.studentName} ({selectedPayStudent.schoolName})
                                    {selectedPayStudent.parentPhone ? ` • ${selectedPayStudent.parentPhone}` : ''}
                                </p>
                            )}
                            {payPickerOpen && (
                                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
                                    {payModalStudents.map(s => {
                                        const due = openBalanceBySubId.get(s.id) || 0;
                                        return (
                                            <button
                                                key={s.id}
                                                type="button"
                                                onClick={() => {
                                                    setPayTargetSubId(s.id);
                                                    setPayTargetBillId('');
                                                    setPayStudentSearch(`${s.studentName} — ${s.schoolName}`);
                                                    setPayPickerOpen(false);
                                                    setPayAmount(due > 0 ? String(due) : (s.feeAmount ? String(s.feeAmount) : ''));
                                                }}
                                                className={`w-full text-left px-3 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors flex items-center justify-between gap-2 ${
                                                    s.id === payTargetSubId ? 'bg-emerald-50/70 dark:bg-emerald-950/40' : ''
                                                }`}
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">{s.studentName}</p>
                                                    <p className="text-[10px] text-slate-500 truncate">{s.schoolName}{s.parentPhone ? ` • ${s.parentPhone}` : ''}</p>
                                                </div>
                                                <span className={`text-[10px] font-black shrink-0 ${due > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    {due > 0 ? `Due ${fmt(due)}` : 'Cleared'}
                                                </span>
                                            </button>
                                        );
                                    })}
                                    {payModalStudents.length === 0 && (
                                        <p className="px-3 py-4 text-center text-xs font-bold text-slate-400">No matching students found.</p>
                                    )}
                                </div>
                            )}
                        </div>
                        {payTargetSubId && (
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Apply To Invoice</span>
                                <select
                                    value={payTargetBillId}
                                    onChange={e => {
                                        const nextBillId = e.target.value;
                                        setPayTargetBillId(nextBillId);
                                        if (nextBillId) {
                                            const b = selectedStudentBills.find(x => x.id === nextBillId);
                                            if (b) setPayAmount(String(Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0))));
                                        }
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold"
                                >
                                    <option value="">Auto-allocate oldest unpaid ({selectedStudentBills.length} open)</option>
                                    {selectedStudentBills.map(b => {
                                        const due = Math.max(0, Number(b.amount || 0) - Number(b.amountPaid || 0));
                                        return <option key={b.id} value={b.id}>{b.periodLabel} — Due: {fmt(due)}</option>;
                                    })}
                                </select>
                            </label>
                        )}
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Amount (KES) *</span>
                                <input required type="number" min="1" step="any" value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="Amount" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-black" />
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Payment Date</span>
                                <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                            </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">Method</span>
                                <select value={payMethod} onChange={e => setPayMethod(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="mpesa">M-Pesa</option>
                                    <option value="cash">Cash</option>
                                    <option value="bank">Bank Transfer</option>
                                    <option value="cheque">Cheque</option>
                                </select>
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-400">M-Pesa / Ref</span>
                                <input value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="e.g. UJ4K91X2" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                            </label>
                        </div>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-black uppercase text-slate-400">Notes (optional)</span>
                            <input value={payNotes} onChange={e => setPayNotes(e.target.value)} placeholder="Paid by parent / notes" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                        </label>
                        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={paySendSms}
                                onChange={e => setPaySendSms(e.target.checked)}
                                className="rounded accent-emerald-600 w-4 h-4 shrink-0"
                            />
                            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 leading-tight">
                                Send SMS payment receipt to parent
                                {selectedPayStudent?.parentPhone ? (
                                    <span className="block text-[10px] font-mono text-emerald-700 dark:text-emerald-400">{selectedPayStudent.parentPhone}</span>
                                ) : null}
                            </span>
                        </label>
                        {payError && (
                            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{payError}</span>
                            </div>
                        )}
                        <button type="submit" disabled={paySaving || !payTargetSubId} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50 flex items-center justify-center gap-2">
                            <CheckCircle2 className="w-4 h-4" />
                            {paySaving ? 'Posting...' : 'Post Payment & Generate Receipt'}
                        </button>
                    </form>
                </div>
            )}

            {/* ── MODAL: Reverse Payment ── */}
            {reverseTarget && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setReverseTarget(null)}>
                    <form onSubmit={handleConfirmReverse} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-2xl border border-rose-200 dark:border-rose-900">
                        <div className="flex items-start gap-3">
                            <div className="p-2.5 rounded-2xl bg-rose-100 text-rose-600 shrink-0"><AlertTriangle className="w-5 h-5" /></div>
                            <div>
                                <h3 className="font-black text-base text-slate-900 dark:text-white">Reverse Payment?</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    #{reverseTarget.receiptNumber} • {reverseTarget.studentName} • <strong>{fmt(reverseTarget.amount)}</strong>
                                </p>
                            </div>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                            The payment will be marked as <strong>reversed</strong> for audit history and its amount will be added back to the linked invoice balance.
                        </p>
                        <input
                            required
                            value={reverseReason}
                            onChange={e => setReverseReason(e.target.value)}
                            placeholder="Reason for reversal (e.g. duplicate posting)"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold"
                        />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setReverseTarget(null)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                            <button type="submit" disabled={reversing} className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                {reversing ? 'Reversing...' : 'Confirm Reversal'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ── MODAL: Instant 80mm Transport Payment Receipt ── */}
            {receiptPreview && (
                <div className="fixed inset-0 z-[900] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setReceiptPreview(null)}>
                    <div className="bg-slate-900 border border-slate-700 rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-black uppercase text-white">Transport Receipt (80mm)</h3>
                                <p className="text-[10px] font-bold text-emerald-400">#{receiptPreview.receiptNumber}</p>
                            </div>
                            <button type="button" onClick={() => setReceiptPreview(null)} className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
                        </div>
                        <div className="p-6 bg-slate-950/60 flex justify-center overflow-y-auto max-h-[65vh]">
                            <div
                                ref={receiptPrintRef}
                                className="epos-paper w-[300px] bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 px-5 py-6 font-mono text-[11px] leading-snug"
                            >
                                <div className="epos-center text-center">
                                    <h4 className="epos-inst-name text-[13px] font-black uppercase">{operator.businessName}</h4>
                                    <p className="epos-sub text-[10px] text-slate-600">{operator.town}{operator.county ? `, ${operator.county}` : ''}</p>
                                    <p className="epos-sub text-[10px] text-slate-600">Tel: {operator.phoneNumber}</p>
                                </div>
                                <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />
                                <p className="epos-center text-center font-black uppercase text-[11px] mb-2">
                                    {receiptPreview.status === 'reversed' ? '*** REVERSED RECEIPT ***' : 'OFFICIAL TRANSPORT RECEIPT'}
                                </p>
                                <div className="space-y-0.5 text-[10.5px]">
                                    <p className="epos-meta-line"><span className="font-bold">Receipt No:</span> {receiptPreview.receiptNumber}</p>
                                    <p className="epos-meta-line"><span className="font-bold">Date:</span> {new Date(receiptPreview.paidAt).toLocaleString('en-GB')}</p>
                                    <p className="epos-meta-line"><span className="font-bold">Student:</span> {receiptPreview.studentName || 'N/A'}</p>
                                    <p className="epos-meta-line"><span className="font-bold">School:</span> {receiptPreview.schoolName || 'N/A'}</p>
                                    {receiptPreview.parentPhone && <p className="epos-meta-line"><span className="font-bold">Parent Tel:</span> {receiptPreview.parentPhone}</p>}
                                    <p className="epos-meta-line"><span className="font-bold">Mode:</span> {receiptPreview.paymentMethod.toUpperCase()}</p>
                                    {receiptPreview.paymentReference && <p className="epos-meta-line break-all"><span className="font-bold">Ref:</span> {receiptPreview.paymentReference}</p>}
                                </div>
                                <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />
                                <div className="epos-row flex justify-between font-bold text-[10.5px]">
                                    <span>{receiptPreview.periodLabel ? `Transport Fee (${receiptPreview.periodLabel})` : 'Transport Fee (Advance)'}</span>
                                    <span className="shrink-0">{fmt(receiptPreview.amount)}</span>
                                </div>
                                <hr className="epos-divider border-0 border-t border-dashed border-slate-400 my-3" />
                                <div className="epos-row epos-row-total flex justify-between font-black text-[11.5px]">
                                    <span>TOTAL PAID:</span>
                                    <span>{fmt(receiptPreview.amount)}</span>
                                </div>
                                {receiptPreview.postedBy && (
                                    <p className="epos-center text-center text-[10px] text-slate-600 mt-3">Posted by: {receiptPreview.postedBy}</p>
                                )}
                                <p className="epos-center text-center text-[10px] italic text-slate-600 mt-2">Thank you for your payment!</p>
                                <p className="epos-center text-center text-[10px] font-bold mt-1">*{receiptPreview.receiptNumber}*</p>
                            </div>
                        </div>
                        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => printEposThermalReceiptElement(receiptPrintRef.current, `Receipt-${receiptPreview.receiptNumber}`)}
                                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-2"
                            >
                                <Printer className="w-4 h-4" /> Print Receipt
                            </button>
                            <button type="button" onClick={() => setReceiptPreview(null)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">Close</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
