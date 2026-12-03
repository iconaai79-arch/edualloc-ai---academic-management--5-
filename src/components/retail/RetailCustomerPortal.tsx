import React, { useState, useEffect } from 'react';
import { WalletIcon as Wallet } from '../icons/WalletIcon';
import { SmartphoneIcon as Smartphone } from '../icons/SmartphoneIcon';
import { StarIcon as Star } from '../icons/StarIcon';
import { ClockIcon as Clock } from '../icons/ClockIcon';
import { MapPinIcon as MapPin } from '../icons/MapPinIcon';
import { ArchiveBoxIcon as Package } from '../icons/ArchiveBoxIcon';

import { FileTextIcon as FileText } from '../icons/FileTextIcon';
import { ShoppingCartIcon as ShoppingCart } from '../icons/ShoppingCartIcon';
import { UserIcon as UserIconAlt } from '../icons/UserIcon';
import { XIcon as X } from '../icons/XIcon';
import { ChevronRightIcon as ChevronRight } from '../icons/ChevronRightIcon';
import { SearchIcon as Search } from '../icons/SearchIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { GiftIcon as Gift } from '../icons/GiftIcon';
import { CalendarDaysIcon as Calendar } from '../icons/CalendarDaysIcon';
import { CreditCardIcon as CreditCard } from '../icons/CreditCardIcon';
import { ArrowPathIcon as History } from '../icons/ArrowPathIcon';
import { ZapIcon as Zap } from '../icons/ZapIcon';
import { DownloadIcon as Download } from '../icons/DownloadIcon';
import { PlayCircleIcon as PlayCircle } from '../icons/PlayCircleIcon';
import { ArrowUpRightIcon as ArrowUpRight } from '../icons/ArrowUpRightIcon';

import { User, ServiceBooking, Institution, RetailSale, CarInvoice, CarPayment, RetailLayawayPlan, RetailLayawayPayment } from '../../types';
import { apiService } from '../../services/apiService';
import { AiSalesAgentWidget } from '../public/AiSalesAgentWidget';
import { normalizeLayawayPlan, normalizeLayawayPayment, computeLayawayProgress } from '../../utils/retailLayawayUtils';

interface RetailCustomerPortalProps {
    currentUser: User;
    currentInstitution: Institution;
}

export function RetailCustomerPortal({ currentUser, currentInstitution }: RetailCustomerPortalProps) {
    const isCarWash = currentInstitution?.businessSubType === 'Car Wash';
    const isAutoSales = currentInstitution?.businessSubType?.toLowerCase().includes('car') || currentInstitution?.businessSubType?.toLowerCase().includes('auto');
    const [activeTab, setActiveTab] = useState<'overview' | 'booking' | 'wallet' | 'loyalty' | 'financing'>('overview');
    const [bookings, setBookings] = useState<ServiceBooking[]>([]);
    const [sales, setSales] = useState<RetailSale[]>([]);
    const [carInvoices, setCarInvoices] = useState<CarInvoice[]>([]);
    const [carPayments, setCarPayments] = useState<CarPayment[]>([]);
    const [layawayPlans, setLayawayPlans] = useState<RetailLayawayPlan[]>([]);
    const [layawayPayments, setLayawayPayments] = useState<RetailLayawayPayment[]>([]);
    const [expandedLayawayId, setExpandedLayawayId] = useState<string | null>(null);
    const [points, setPoints] = useState(currentUser.loyaltyPoints || 0);
    const [walletBalance, setWalletBalance] = useState(currentUser.walletBalance || 0);
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

    useEffect(() => {
        const loadCustomerData = async () => {
            // Mock Bookings
            setBookings([
                {
                    id: 'bk_1',
                    customerName: currentUser.name,
                    customerPhone: currentUser.phoneNumber,
                    serviceType: isCarWash ? 'Executive Car Wash' : 'Standard Product Order',
                    bookingDate: '2026-03-05',
                    bookingTime: '10:00 AM',
                    status: 'confirmed',
                    institutionId: currentUser.institutionId,
                    createdAt: new Date().toISOString()
                }
            ]);

            // Fetch actual sales where customer matches
            try {
                const [allSales, allCarInvoices, allCarPayments, rawLayawayPlans, rawLayawayPayments] = await Promise.all([
                    apiService.fetchModuleRecords<RetailSale>('retail_sales', currentUser.institutionId),
                    isAutoSales ? apiService.fetchModuleRecords<CarInvoice>('car_sales_invoices', currentUser.institutionId) : Promise.resolve([]),
                    isAutoSales ? apiService.fetchModuleRecords<CarPayment>('car_sales_payments', currentUser.institutionId) : Promise.resolve([]),
                    apiService.fetchModuleRecords<any>('retail_layaway_plans', currentUser.institutionId).catch(() => []),
                    apiService.fetchModuleRecords<any>('retail_layaway_payments', currentUser.institutionId).catch(() => [])
                ]);

                const customerSales = allSales.filter(s =>
                    (s.customerPhone && s.customerPhone === currentUser.phoneNumber) ||
                    (s.customerEmail && s.customerEmail === currentUser.email)
                ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                setSales(customerSales);

                const userPhoneDigits = String(currentUser.phoneNumber || '').replace(/\D/g, '').slice(-9);
                const userEmailLower = String(currentUser.email || '').trim().toLowerCase();
                const matchedPlans = (rawLayawayPlans || [])
                    .map(normalizeLayawayPlan)
                    .filter(p => {
                        const planPhoneDigits = String(p.customerPhone || '').replace(/\D/g, '').slice(-9);
                        const planEmailLower = String(p.customerEmail || '').trim().toLowerCase();
                        return (
                            (Boolean(userPhoneDigits) && planPhoneDigits === userPhoneDigits) ||
                            (Boolean(userEmailLower) && planEmailLower === userEmailLower) ||
                            (Boolean(currentUser.id) && p.customerId === currentUser.id)
                        );
                    })
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                setLayawayPlans(matchedPlans);

                const matchedPlanIds = new Set(matchedPlans.map(p => p.id));
                const matchedPayments = (rawLayawayPayments || [])
                    .map(normalizeLayawayPayment)
                    .filter(pay => matchedPlanIds.has(pay.planId))
                    .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());
                setLayawayPayments(matchedPayments);

                if (isAutoSales) {
                    const customerInvoices = allCarInvoices.filter(inv => 
                        (inv.clientPhone && inv.clientPhone === currentUser.phoneNumber) ||
                        (inv.clientEmail && inv.clientEmail === currentUser.email) ||
                        inv.clientName === currentUser.name
                    );
                    setCarInvoices(customerInvoices);

                    const invoiceIds = new Set(customerInvoices.map(i => i.id));
                    const customerPayments = allCarPayments.filter(p => invoiceIds.has(p.invoiceId));
                    setCarPayments(customerPayments);
                }
            } catch (error) {
                console.error("Failed to load customer sales:", error);
            }
        };

        loadCustomerData();
    }, [currentUser, isCarWash, isAutoSales]);

    const stats = [
        { label: 'Wallet Balance', value: `KES ${walletBalance?.toLocaleString()}`, icon: Wallet, color: 'text-emerald-600', bg: 'bg-emerald-50' },
        { label: 'Loyalty Points', value: points?.toLocaleString(), icon: Gift, color: 'text-indigo-600', bg: 'bg-indigo-50' },
        { label: isCarWash ? 'Total Visits' : 'Total Orders', value: '12', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
    ];

    const handleTopUp = async () => {
        // Simulate STK Push
        const amount = 500;
        alert(`Initiated KES ${amount} Top-up via M-Pesa. Please check your phone.`);
        // In real app, we would call apiService.initiateMpesaPayment
        setTimeout(() => {
            setWalletBalance((prev: number) => prev + amount);
            alert('Top-up successful! Your wallet has been updated.');
        }, 2000);
    };

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20">
            {/* Premium Header */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                                <Zap className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="text-xl font-black text-slate-800 tracking-tight">Customer Portal</h1>
                                <p className="text-slate-500 text-xs font-medium">Welcome back, {currentUser.name}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <button className="p-2.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all">
                                <Star className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {stats.map((stat, i) => (
                        <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                            <div className="flex items-center justify-between mb-4">
                                <div className={`p-3 rounded-2xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
                                    <stat.icon className="w-6 h-6" />
                                </div>
                                <ArrowUpRight className="w-5 h-5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            </div>
                            <h3 className="text-slate-500 text-sm font-bold uppercase tracking-wider mb-1">{stat.label}</h3>
                            <p className="text-2xl font-black text-slate-900 tracking-tight">{stat.value}</p>
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Main Content Area */}
                    <div className="lg:col-span-2 space-y-8">
                        {/* Auto Financing Section */}
                        {activeTab === 'financing' && isAutoSales && (
                            <section className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
                                <div className="bg-white rounded-[2.5rem] border border-slate-100 p-10 shadow-sm">
                                    <div className="flex justify-between items-center mb-8">
                                        <div>
                                            <h2 className="text-2xl font-black text-slate-800 tracking-tight uppercase italic">Vehicle Purchase & Financing</h2>
                                            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Track your installments and payment history</p>
                                        </div>
                                    </div>

                                    {carInvoices.length > 0 ? (
                                        <div className="space-y-8">
                                            {carInvoices.map(invoice => (
                                                <div key={invoice.id} className="p-8 bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex flex-col md:flex-row justify-between gap-6 mb-8">
                                                        <div className="space-y-1">
                                                            <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">Invoice #{invoice.invoiceNumber}</p>
                                                            <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase">Vehicle Acquisition</h3>
                                                            <p className="text-slate-500 text-sm">Status: <span className="uppercase font-bold text-indigo-500">{invoice.status.replace('_', ' ')}</span></p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-2xl font-black text-slate-900 dark:text-white">KES {invoice.totalAmount?.toLocaleString()}</p>
                                                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Valuation</p>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                                                        <div className="p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Paid Amount</p>
                                                            <p className="text-xl font-black text-emerald-500">KES {invoice.paidAmount?.toLocaleString()}</p>
                                                        </div>
                                                        <div className="p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Remaining Balance</p>
                                                            <p className="text-xl font-black text-rose-500">KES {invoice.balanceAmount?.toLocaleString()}</p>
                                                        </div>
                                                        <div className="p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Progress</p>
                                                            <div className="flex items-center gap-3">
                                                                <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                                    <div 
                                                                        className="h-full bg-indigo-600 rounded-full"
                                                                        style={{ width: `${(invoice.paidAmount / invoice.totalAmount) * 100}%` }}
                                                                    />
                                                                </div>
                                                                <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                                                                    {Math.round((invoice.paidAmount / invoice.totalAmount) * 100)}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {invoice.isInstallment && (
                                                        <div className="mb-8 p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800/30">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                                                                    <Calendar className="w-5 h-5" />
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-bold text-indigo-900 dark:text-indigo-100 uppercase tracking-tight">Active Installment Plan</p>
                                                                    <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                                                                        KES {invoice.installmentAmount?.toLocaleString()} {invoice.installmentFrequency} • {invoice.totalInstallments} total terms
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="space-y-4">
                                                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Recent Payments</h4>
                                                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 overflow-hidden">
                                                            <table className="w-full text-left">
                                                                <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-100 dark:border-slate-700">
                                                                    <tr>
                                                                        <th className="px-6 py-4 text-[9px] font-black uppercase text-slate-400">Date</th>
                                                                        <th className="px-6 py-4 text-[9px] font-black uppercase text-slate-400">Reference</th>
                                                                        <th className="px-6 py-4 text-[9px] font-black uppercase text-slate-400 text-right">Amount</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                                                                    {carPayments.filter(p => p.invoiceId === invoice.id).map(payment => (
                                                                        <tr key={payment.id}>
                                                                            <td className="px-6 py-4 text-xs font-bold text-slate-600 dark:text-slate-400">{new Date(payment.paymentDate).toLocaleDateString()}</td>
                                                                            <td className="px-6 py-4 text-xs font-black text-slate-800 dark:text-white uppercase">{payment.receiptNumber}</td>
                                                                            <td className="px-6 py-4 text-xs font-black text-emerald-600 text-right">KES {payment.amount?.toLocaleString()}</td>
                                                                        </tr>
                                                                    ))}
                                                                    {carPayments.filter(p => p.invoiceId === invoice.id).length === 0 && (
                                                                        <tr>
                                                                            <td colSpan={3} className="px-6 py-10 text-center text-xs text-slate-400 font-medium italic">No payments recorded yet.</td>
                                                                        </tr>
                                                                    )}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-20 bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                                            <FileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                                            <p className="text-slate-400 font-black uppercase tracking-widest text-xs">No vehicle purchase records found for your account.</p>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        {activeTab === 'overview' && (
                            <>
                                {layawayPlans.length > 0 && (
                                    <section className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 shadow-sm mb-8">
                                        <div className="flex items-center justify-between mb-6">
                                            <div className="flex items-center gap-3">
                                                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center">
                                                    <Clock className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h2 className="text-lg font-black text-slate-800">Installment Plans (Lipa Pole Pole)</h2>
                                                    <p className="text-xs text-slate-500 font-medium">Products are reserved for you and released upon 100% completion.</p>
                                                </div>
                                            </div>
                                            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                                                {layawayPlans.length} {layawayPlans.length === 1 ? 'Plan' : 'Plans'}
                                            </span>
                                        </div>

                                        <div className="space-y-4">
                                            {layawayPlans.map(plan => {
                                                const progress = computeLayawayProgress(plan.totalAmount, plan.amountPaid);
                                                const planReceipts = layawayPayments.filter(pay => pay.planId === plan.id);
                                                const isExpanded = expandedLayawayId === plan.id;
                                                const statusInfo =
                                                    plan.status === 'ready_for_pickup'
                                                        ? { label: 'Ready for Pickup — Visit Store to Collect', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                                                        : plan.status === 'handed_over'
                                                        ? { label: 'Handed Over', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
                                                        : plan.status === 'active'
                                                        ? { label: 'Paying', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
                                                        : { label: plan.status.toUpperCase(), cls: 'bg-slate-100 text-slate-600 border-slate-200' };

                                                return (
                                                    <div key={plan.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="font-mono text-xs font-black text-slate-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                                                                    {plan.planNumber}
                                                                </span>
                                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${statusInfo.cls}`}>
                                                                    {statusInfo.label}
                                                                </span>
                                                            </div>
                                                            <button
                                                                onClick={() => setExpandedLayawayId(isExpanded ? null : plan.id)}
                                                                className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                                                            >
                                                                <FileText className="w-3.5 h-3.5" />
                                                                {isExpanded ? 'Hide Receipts' : `Receipts (${planReceipts.length})`}
                                                            </button>
                                                        </div>

                                                        <div className="flex flex-wrap gap-2">
                                                            {plan.items.map((it, idx) => (
                                                                <span key={idx} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                                                    {it.quantity}x {it.name} (KES {(it.unitPrice * it.quantity).toLocaleString()})
                                                                </span>
                                                            ))}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <div className="flex items-center justify-between text-xs font-bold">
                                                                <span className="text-emerald-600">
                                                                    Paid: KES {plan.amountPaid.toLocaleString()} ({progress.percentPaid}%)
                                                                </span>
                                                                <span className="text-slate-600">
                                                                    Balance:{' '}
                                                                    <strong className={plan.balanceRemaining > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                                                                        KES {plan.balanceRemaining.toLocaleString()}
                                                                    </strong>{' '}
                                                                    / Total KES {plan.totalAmount.toLocaleString()}
                                                                </span>
                                                            </div>
                                                            <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-slate-200">
                                                                <div
                                                                    className={`h-full rounded-full transition-all ${progress.isFullyPaid ? 'bg-emerald-500' : 'bg-amber-500'}`}
                                                                    style={{ width: `${progress.percentPaid}%` }}
                                                                />
                                                            </div>
                                                        </div>

                                                        {isExpanded && (
                                                            <div className="pt-2 overflow-x-auto">
                                                                <table className="w-full text-left text-xs bg-white rounded-xl overflow-hidden border border-slate-200">
                                                                    <thead className="bg-slate-100 text-[10px] font-black uppercase text-slate-500">
                                                                        <tr>
                                                                            <th className="px-3 py-2">Date</th>
                                                                            <th className="px-3 py-2">Method / Ref</th>
                                                                            <th className="px-3 py-2 text-right">Amount</th>
                                                                            <th className="px-3 py-2 text-right">Balance After</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-slate-100">
                                                                        {planReceipts.map(r => (
                                                                            <tr key={r.id}>
                                                                                <td className="px-3 py-2 text-slate-600">{new Date(r.paidAt).toLocaleDateString()}</td>
                                                                                <td className="px-3 py-2 font-semibold uppercase">{r.paymentMethod}{r.referenceCode ? ` #${r.referenceCode}` : ''}</td>
                                                                                <td className="px-3 py-2 text-right font-black text-emerald-600">KES {r.amount.toLocaleString()}</td>
                                                                                <td className="px-3 py-2 text-right font-bold text-slate-700">KES {r.balanceAfter.toLocaleString()}</td>
                                                                            </tr>
                                                                        ))}
                                                                        {planReceipts.length === 0 && (
                                                                            <tr>
                                                                                <td colSpan={4} className="px-3 py-4 text-center text-slate-400 italic">No installment receipts yet.</td>
                                                                            </tr>
                                                                        )}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </section>
                                )}

                                {/* Live Tracker (Simulated - Only for Car Wash) */}
                                {isCarWash && (
                            <section className="bg-indigo-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl shadow-indigo-200 mb-8">
                                <div className="relative z-10">
                                    <div className="flex items-center justify-between mb-8">
                                        <div>
                                            <span className="bg-indigo-500/30 text-indigo-100 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-indigo-400/30">
                                                Live Service Tracker
                                            </span>
                                            <h2 className="text-2xl font-black mt-3">Executive Detail in Progress</h2>
                                        </div>
                                        <div className="h-16 w-16 rounded-full border-4 border-indigo-400/30 flex items-center justify-center bg-white/10 backdrop-blur-md">
                                            <span className="text-xl font-black">75%</span>
                                        </div>
                                    </div>

                                    <div className="space-y-6">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center border-4 border-white/20">
                                                <CheckCircleIcon className="w-12 h-12 text-emerald-600 mb-4" />
                                            </div>
                                            <div>
                                                <p className="font-bold text-sm">Interior Vacuuming</p>
                                                <p className="text-indigo-200 text-xs">Completed at 10:15 AM</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-indigo-600 border-4 border-white/20 animate-pulse">
                                                <PlayCircle className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="font-bold text-sm">Exterior Foam Wash</p>
                                                <p className="text-indigo-200 text-xs">Currently active</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 opacity-50">
                                            <div className="w-10 h-10 rounded-full bg-indigo-500/50 flex items-center justify-center border-4 border-white/20">
                                                <div className="w-2 h-2 rounded-full bg-white" />
                                            </div>
                                            <div>
                                                <p className="font-bold text-sm">Wax & Polish</p>
                                                <p className="text-indigo-200 text-xs">Next step</p>
                                            </div>
                                        </div>
                                    </div>

                                    <button className="mt-8 w-full py-4 bg-white text-indigo-900 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-100 transition-all flex items-center justify-center gap-2">
                                        View Live CCTV Feed <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Decorative background circle */}
                                <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                            </section>
                        )}

                        {/* Booking Section */}
                        <section className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm">
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-xl font-black text-slate-800 tracking-tight">{isCarWash ? 'Your Bookings' : 'Your Orders'}</h2>
                                <button
                                    onClick={() => setIsBookingModalOpen(true)}
                                    className="bg-indigo-600 text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                                >
                                    {isCarWash ? 'Book New Service' : 'Place New Order'}
                                </button>
                            </div>

                            {bookings.length > 0 ? (
                                <div className="space-y-4">
                                    {bookings.map((booking) => (
                                        <div key={booking.id} className="flex items-center justify-between p-5 rounded-2xl bg-slate-50 border border-slate-100 group hover:border-indigo-200 transition-all">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                                                    <Calendar className="w-6 h-6" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-800">{booking.serviceType}</p>
                                                    <p className="text-slate-500 text-xs">{booking.bookingDate} at {booking.bookingTime}</p>
                                                </div>
                                            </div>
                                            <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${booking.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-slate-50 text-slate-500 border-slate-200'
                                                }`}>
                                                {booking.status}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12">
                                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Calendar className="w-10 h-10 text-slate-300" />
                                    </div>
                                    <p className="text-slate-500 font-medium">No upcoming bookings found</p>
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>

            {/* Sidebar Area */}
            <div className="space-y-8">
                {/* Wallet Manager */}
                <section className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm">
                    <h2 className="text-lg font-black text-slate-800 mb-6">Digital Wallet</h2>
                    <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 rounded-2xl p-6 text-white mb-6 shadow-xl shadow-indigo-100 relative overflow-hidden">
                                <div className="relative z-10">
                                    <p className="text-indigo-200 text-[10px] font-black uppercase tracking-widest mb-1">Available Balance</p>
                                    <p className="text-3xl font-black mb-6">KES {walletBalance?.toLocaleString()}</p>
                                    <button
                                        onClick={handleTopUp}
                                        className="w-full py-3 bg-white text-indigo-900 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                                    >
                                        <CreditCard className="w-4 h-4" /> Top Up via M-Pesa
                                    </button>
                                </div>
                                <div className="absolute top-0 right-0 p-4 opacity-20">
                                    <Zap className="w-20 h-20" />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest">Recent Transactions</h3>
                                <div className="flex items-center justify-between py-2">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                            <ArrowUpRight className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold">M-Pesa Deposit</p>
                                            <p className="text-[10px] text-slate-400">Mar 04, 2026</p>
                                        </div>
                                    </div>
                                    <span className="text-sm font-black text-emerald-600">+500</span>
                                </div>
                                {/* Show actual recent sales in the wallet history if any exist */}
                                {sales.slice(0, 3).map(sale => (
                                    <div key={sale.id} className="flex items-center justify-between py-3 border-b border-slate-50 last:border-0">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                                <Package className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-800">
                                                    {sale.items.length > 0 ? sale.items[0].name : 'Retail Purchase'}
                                                    {sale.items.length > 1 && ` +${sale.items.length - 1} more`}
                                                </p>
                                                <p className="text-xs text-slate-500">{new Date(sale.createdAt).toLocaleDateString()}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-sm font-black text-slate-800">KES {sale.totalAmount.toFixed(2)}</span>
                                            <button
                                                className="block text-[10px] uppercase font-bold text-indigo-600 tracking-widest hover:underline mt-1"
                                                onClick={() => alert(`Downloading Invoice for Sale \nTotal: KES {sale.totalAmount}\nItems: ${sale.items.map(i => i.name).join(', ')}`)}
                                            >
                                                Receipt
                                            </button>
                                        </div>
                                    </div>
                                ))}

                                {sales.length === 0 && (
                                    <div className="flex items-center justify-between py-2 opacity-50">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-slate-50 text-slate-600 flex items-center justify-center">
                                                <Package className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold">{isCarWash ? 'Standard Wash' : 'Grocery Bundle'}</p>
                                                <p className="text-[10px] text-slate-400">Mar 01, 2026</p>
                                            </div>
                                        </div>
                                        <span className="text-sm font-black text-slate-600">-250</span>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Loyalty Card */}
                        <section className="bg-white rounded-3xl border border-slate-100 p-8 shadow-sm bg-gradient-to-br from-white to-amber-50/30">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-lg font-black text-slate-800">Loyalty Rewards</h2>
                                <Gift className="w-6 h-6 text-amber-500" />
                            </div>

                            <div className="mb-6">
                                <div className="flex justify-between items-end mb-2">
                                    <p className="text-3xl font-black text-slate-900">{points}</p>
                                    <p className="text-xs text-slate-500 font-medium">150 to next reward</p>
                                </div>
                                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                    <div
                                        className="h-full bg-gradient-to-r from-amber-400 to-amber-600 rounded-full"
                                        style={{ width: `${(points / 1000) * 100}%` }}
                                    />
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl bg-white border border-amber-100 shadow-sm">
                                <p className="text-xs font-bold text-amber-800 mb-1">Available Reward</p>
                                <p className="text-sm font-black text-slate-800 mb-3 underline decoration-amber-300 decoration-2 underline-offset-4">{isCarWash ? 'Free Engine Wash' : '10% Off Next Order'}</p>
                                <button className="w-full py-2 bg-amber-500 text-white rounded-xl font-black uppercase tracking-widest text-[9px] hover:bg-amber-600 transition-all">
                                    Redeem Now
                                </button>
                            </div>
                        </section>

                        {/* Quick Actions */}
                        <section className="space-y-3">
                            {isAutoSales && (
                                <button 
                                    onClick={() => setActiveTab('financing')}
                                    className={`w-full p-4 border rounded-2xl flex items-center justify-between transition-all group ${activeTab === 'financing' ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-100 hover:border-indigo-200'}`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${activeTab === 'financing' ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600'}`}>
                                            <CreditCard className="w-5 h-5" />
                                        </div>
                                        <span className={`text-sm font-bold ${activeTab === 'financing' ? 'text-indigo-900' : 'text-slate-700'}`}>Auto Financing</span>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-slate-300" />
                                </button>
                            )}
                            <button 
                                onClick={() => setActiveTab('overview')}
                                className="w-full p-4 bg-white border border-slate-100 rounded-2xl flex items-center justify-between hover:border-indigo-200 transition-all group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all">
                                        <History className="w-5 h-5" />
                                    </div>
                                    <span className="text-sm font-bold text-slate-700">Service History</span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                            <button className="w-full p-4 bg-white border border-slate-100 rounded-2xl flex items-center justify-between hover:border-indigo-200 transition-all group">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-all">
                                        <MapPin className="w-5 h-5" />
                                    </div>
                                    <span className="text-sm font-bold text-slate-700">Find Branches</span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-300" />
                            </button>
                        </section>
                    </div>
                </div>
            </div>

            {/* Service Booking Modal (Simplified) */}
            {isBookingModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center px-4 backdrop-blur-sm bg-slate-900/40">
                    <div className="bg-white rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-2xl animate-scale-in">
                        <div className="p-8 border-b border-slate-100">
                            <h2 className="text-2xl font-black text-slate-800 tracking-tight">{isCarWash ? 'Schedule Service' : 'New Order'}</h2>
                            <p className="text-slate-500 text-sm font-medium">{isCarWash ? 'Pick a time that works for you' : 'Customize your order details'}</p>
                        </div>
                        <div className="p-8 space-y-6">
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{isCarWash ? 'Select Service' : 'Product Category'}</label>
                                <select className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none ring-indigo-500 focus:ring-2">
                                    {isCarWash ? (
                                        <>
                                            <option>Standard Maintenance Wash</option>
                                            <option>Executive Detail</option>
                                            <option>Leather Treatment</option>
                                            <option>Ceramic Coating</option>
                                        </>
                                    ) : (
                                        <>
                                            <option>Daily Essentials</option>
                                            <option>Hardwares & Tools</option>
                                            <option>Electronic Gadgets</option>
                                            <option>Seasonal Wholesale</option>
                                        </>
                                    )}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{isCarWash ? 'Date' : 'Order Date'}</label>
                                    <input type="date" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">{isCarWash ? 'Time' : 'Qty / Specs'}</label>
                                    {isCarWash ? (
                                        <input type="time" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none" />
                                    ) : (
                                        <input type="text" placeholder="e.g. 5 Units" className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold outline-none" />
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="p-8 bg-slate-50 flex gap-4">
                            <button
                                onClick={() => setIsBookingModalOpen(false)}
                                className="flex-1 py-4 bg-white border border-slate-200 rounded-2xl font-black uppercase tracking-widest text-xs text-slate-500 hover:bg-slate-100 transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    alert(`${isCarWash ? 'Booking' : 'Order'} submitted successfully! You will receive a confirmation SMS shortly.`);
                                    setIsBookingModalOpen(false);
                                }}
                                className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                            >
                                {isCarWash ? 'Confirm Booking' : 'Place Order'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Assistant for Customer Portal */}
            {currentInstitution && (
                <AiSalesAgentWidget
                    institution={currentInstitution}
                    agentName={`${currentInstitution.name} Assistant`}
                    welcomeMessage={`Hello ${currentUser.name || 'there'}! Need assistance with your records, payments, or booking a new order? Let me know!`}
                    contactPhone={(currentInstitution as any).phone || currentInstitution.phoneNumber}
                    contactEmail={currentInstitution.email}
                />
            )}
        </div>
    );
}

