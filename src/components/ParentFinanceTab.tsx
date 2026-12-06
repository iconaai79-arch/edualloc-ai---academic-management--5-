import React, { useMemo, useState } from 'react';
import {
    CreditCard, Receipt as ReceiptIcon, FileText, Printer,
    CheckCircle2, AlertCircle, Wallet, Bus, BookOpen
} from 'lucide-react';
import type { User } from '../types';
import type { TransportFeeInvoice } from './TransportBillingManager';

interface ParentFinanceTabProps {
    childrenList: User[];
    schoolInvoices: any[];
    schoolReceipts: any[];
    remedialInvoices: any[];
    transportInvoices: TransportFeeInvoice[];
    onPayTransportInvoice?: (inv: TransportFeeInvoice) => void;
    onPayRemedialInvoice?: (inv: any) => void;
    onOpenPocketMoney?: () => void;
}

export const ParentFinanceTab: React.FC<ParentFinanceTabProps> = ({
    childrenList,
    schoolInvoices,
    schoolReceipts,
    remedialInvoices,
    transportInvoices,
    onPayTransportInvoice,
    onPayRemedialInvoice,
    onOpenPocketMoney,
}) => {
    const [selectedChildId, setSelectedChildId] = useState<string>('all');
    const [subSection, setSubSection] = useState<'invoices' | 'receipts' | 'other'>('invoices');

    const childIds = useMemo(() => {
        if (selectedChildId === 'all') return new Set(childrenList.map(c => c.id));
        return new Set([selectedChildId]);
    }, [childrenList, selectedChildId]);

    const filteredSchoolInvoices = useMemo(
        () => (schoolInvoices || []).filter(inv => inv && childIds.has(inv.studentId || inv.student_id)),
        [schoolInvoices, childIds]
    );

    const filteredReceipts = useMemo(
        () =>
            (schoolReceipts || [])
                .filter(r => r && childIds.has(r.studentId || r.student_id))
                .sort((a, b) => Date.parse(b.paymentDate || b.createdAt || '') - Date.parse(a.paymentDate || a.createdAt || '')),
        [schoolReceipts, childIds]
    );

    const filteredRemedial = useMemo(
        () => (remedialInvoices || []).filter(inv => inv && childIds.has(inv.studentId || inv.student_id)),
        [remedialInvoices, childIds]
    );

    const filteredTransport = useMemo(
        () => (transportInvoices || []).filter(inv => inv && childIds.has(inv.studentId)),
        [transportInvoices, childIds]
    );

    const totals = useMemo(() => {
        const schoolBilled = filteredSchoolInvoices.reduce((s, inv) => s + Number(inv.totalAmount ?? inv.amount ?? 0), 0);
        const schoolPaid = filteredSchoolInvoices.reduce((s, inv) => s + Number(inv.paidAmount ?? 0), 0);
        const schoolBalance = Math.max(
            0,
            filteredSchoolInvoices.reduce((s, inv) => {
                const bal = inv.balance !== undefined ? Number(inv.balance) : Math.max(0, Number(inv.totalAmount ?? inv.amount ?? 0) - Number(inv.paidAmount ?? 0));
                return s + Math.max(0, bal);
            }, 0)
        );
        const transportDue = filteredTransport
            .filter(t => t.status !== 'paid')
            .reduce((s, t) => s + Number(t.finalAmount ?? t.baseAmount ?? 0), 0);
        const remedialDue = filteredRemedial
            .filter(r => r.status !== 'paid')
            .reduce((s, r) => s + Math.max(0, Number(r.balance ?? (Number(r.totalAmount ?? r.amount ?? 0) - Number(r.paidAmount ?? 0)))), 0);

        return {
            schoolBilled,
            schoolPaid,
            schoolBalance,
            transportDue,
            remedialDue,
            totalOutstanding: schoolBalance + transportDue + remedialDue,
        };
    }, [filteredSchoolInvoices, filteredTransport, filteredRemedial]);

    const nextPayableAction = useMemo(() => {
        const unpaidRemedial = filteredRemedial.find(r => r.status !== 'paid');
        if (unpaidRemedial && onPayRemedialInvoice) {
            return { label: 'Pay Remedial via M-Pesa', onClick: () => onPayRemedialInvoice(unpaidRemedial) };
        }
        const unpaidTransport = filteredTransport.find(t => t.status !== 'paid');
        if (unpaidTransport && onPayTransportInvoice) {
            return { label: 'Pay Transport via M-Pesa', onClick: () => onPayTransportInvoice(unpaidTransport) };
        }
        return null;
    }, [filteredRemedial, filteredTransport, onPayRemedialInvoice, onPayTransportInvoice]);

    return (
        <div className="space-y-5 pb-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                        Fees &amp; Finance
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        Unified school fee invoices, M-Pesa receipts, transport, and remedial balances.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-sm active:scale-95"
                    >
                        <Printer className="w-4 h-4 text-emerald-500" />
                        <span>Print Statement</span>
                    </button>
                    {onOpenPocketMoney && (
                        <button
                            type="button"
                            onClick={onOpenPocketMoney}
                            className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-sm active:scale-95"
                        >
                            <Wallet className="w-4 h-4" />
                            <span>Pocket Money</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Child Filter Pills */}
            {childrenList.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    <button
                        type="button"
                        onClick={() => setSelectedChildId('all')}
                        className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                            selectedChildId === 'all'
                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        All Children ({childrenList.length})
                    </button>
                    {childrenList.map(child => (
                        <button
                            key={child.id}
                            type="button"
                            onClick={() => setSelectedChildId(child.id)}
                            className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                selectedChildId === child.id
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                        >
                            {child.name}
                        </button>
                    ))}
                </div>
            )}

            {/* Android Hero Balance Card */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white p-6 rounded-3xl shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
                            Total Outstanding Balance
                        </p>
                        <p className="text-3xl sm:text-4xl font-black tracking-tight mt-1">
                            KES {totals.totalOutstanding.toLocaleString()}
                        </p>
                    </div>
                    {nextPayableAction && (
                        <button
                            type="button"
                            onClick={nextPayableAction.onClick}
                            className="min-h-[48px] px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95"
                        >
                            <CreditCard className="w-4 h-4" />
                            <span>{nextPayableAction.label}</span>
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tuition Billed</p>
                        <p className="font-black text-sm mt-0.5">KES {totals.schoolBilled.toLocaleString()}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Paid</p>
                        <p className="font-black text-sm text-emerald-300 mt-0.5">KES {totals.schoolPaid.toLocaleString()}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Transport &amp; Rem.</p>
                        <p className="font-black text-sm text-amber-300 mt-0.5">
                            KES {(totals.transportDue + totals.remedialDue).toLocaleString()}
                        </p>
                    </div>
                </div>
            </div>

            {/* Segmented Sub-Tabs */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl">
                {[
                    { id: 'invoices', label: `Invoices (${filteredSchoolInvoices.length})`, icon: FileText },
                    { id: 'receipts', label: `Receipts (${filteredReceipts.length})`, icon: ReceiptIcon },
                    { id: 'other', label: `Transport & Remedial (${filteredTransport.length + filteredRemedial.length})`, icon: Bus },
                ].map(tab => {
                    const Icon = tab.icon;
                    const active = subSection === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSubSection(tab.id as any)}
                            className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex items-center justify-center gap-2 transition-all ${
                                active
                                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Invoices Cards */}
            {subSection === 'invoices' && (
                <div className="space-y-3">
                    {filteredSchoolInvoices.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No fee invoices found</p>
                        </div>
                    ) : (
                        filteredSchoolInvoices.map(inv => {
                            const amount = Number(inv.totalAmount ?? inv.amount ?? 0);
                            const paid = Number(inv.paidAmount ?? 0);
                            const balance = inv.balance !== undefined ? Number(inv.balance) : Math.max(0, amount - paid);
                            const isCleared = balance <= 0 || String(inv.status || '').toLowerCase() === 'paid';
                            return (
                                <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-black text-slate-900 dark:text-white text-sm">
                                                {inv.invoiceNumber || inv.id}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {inv.studentName || 'Student'} • Due: {inv.dueDate || inv.createdAt?.split('T')[0] || 'N/A'}
                                            </p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                            isCleared ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {isCleared ? 'Cleared' : 'Balance Due'}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
                                        <div>
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Billed</span>
                                            <span className="font-bold text-slate-800 dark:text-slate-200">KES {amount.toLocaleString()}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Paid</span>
                                            <span className="font-bold text-emerald-600">KES {paid.toLocaleString()}</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Balance</span>
                                            <span className={`font-black ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                KES {Math.max(0, balance).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Receipts Cards */}
            {subSection === 'receipts' && (
                <div className="space-y-3">
                    {filteredReceipts.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <ReceiptIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No payment receipts yet</p>
                        </div>
                    ) : (
                        filteredReceipts.map(rec => (
                            <div key={rec.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                <div>
                                    <p className="font-black text-slate-900 dark:text-white text-sm">
                                        {rec.receiptNumber || rec.id}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {rec.paymentMethod || 'M-Pesa'} {rec.referenceNumber ? `• Ref: ${rec.referenceNumber}` : ''}
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {rec.paymentDate || rec.createdAt?.split('T')[0] || 'Recorded'}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="font-black text-emerald-600 text-base">
                                        KES {Number(rec.amount || 0).toLocaleString()}
                                    </p>
                                    <span className="text-[10px] font-bold uppercase text-slate-400">Confirmed</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Transport & Remedial Bills */}
            {subSection === 'other' && (
                <div className="space-y-3">
                    {filteredTransport.length === 0 && filteredRemedial.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No transport or remedial bills</p>
                        </div>
                    ) : (
                        <>
                            {filteredTransport.map(inv => (
                                <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                    <div>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-orange-600">
                                            <Bus className="w-3 h-3" /> Transport
                                        </span>
                                        <p className="font-black text-slate-900 dark:text-white text-sm">{inv.routeName} ({inv.period})</p>
                                        <p className="text-xs text-slate-500">{inv.studentName} • KES {Number(inv.finalAmount ?? inv.baseAmount ?? 0).toLocaleString()}</p>
                                    </div>
                                    {inv.status === 'paid' ? (
                                        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Paid</span>
                                    ) : (
                                        onPayTransportInvoice && (
                                            <button
                                                type="button"
                                                onClick={() => onPayTransportInvoice(inv)}
                                                className="min-h-[44px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95"
                                            >
                                                Pay Now
                                            </button>
                                        )
                                    )}
                                </div>
                            ))}
                            {filteredRemedial.map(inv => {
                                const bal = Math.max(0, Number(inv.balance ?? (Number(inv.totalAmount ?? inv.amount ?? 0) - Number(inv.paidAmount ?? 0))));
                                return (
                                    <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                        <div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-indigo-600">
                                                <BookOpen className="w-3 h-3" /> Remedial
                                            </span>
                                            <p className="font-black text-slate-900 dark:text-white text-sm">{inv.invoiceNumber || inv.id}</p>
                                            <p className="text-xs text-slate-500">Balance: KES {bal.toLocaleString()}</p>
                                        </div>
                                        {inv.status === 'paid' || bal <= 0 ? (
                                            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Paid</span>
                                        ) : (
                                            onPayRemedialInvoice && (
                                                <button
                                                    type="button"
                                                    onClick={() => onPayRemedialInvoice(inv)}
                                                    className="min-h-[44px] px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95"
                                                >
                                                    Pay Now
                                                </button>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </>
                    )}
                </div>
            )}
        </div>
    );
};
