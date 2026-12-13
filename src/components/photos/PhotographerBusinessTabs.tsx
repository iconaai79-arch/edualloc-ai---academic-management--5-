import React, { useCallback, useEffect, useState } from 'react';
import {
    Calendar, Users, Package, Plus, Printer, Trash2, CheckCircle2, Phone, FileText, CreditCard
} from 'lucide-react';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import type {
    Photographer, PhotoBooking, PhotoBookingStatus, PhotoClient, PhotoServicePackage
} from '../../types';

interface Props {
    photographer: Photographer;
    activeSection: 'bookings' | 'clients' | 'packages';
    onFlash: (type: 'ok' | 'err', text: string) => void;
    onWalletChanged?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS_OPTIONS: { value: PhotoBookingStatus; label: string; color: string }[] = [
    { value: 'inquiry', label: 'Inquiry', color: 'bg-slate-100 text-slate-700' },
    { value: 'quoted', label: 'Quoted / Invoiced', color: 'bg-sky-50 text-sky-700' },
    { value: 'deposit_paid', label: 'Deposit Paid', color: 'bg-amber-50 text-amber-800' },
    { value: 'confirmed', label: 'Confirmed', color: 'bg-emerald-100 text-emerald-800' },
    { value: 'shot', label: 'Event Shot', color: 'bg-indigo-50 text-indigo-700' },
    { value: 'editing', label: 'Editing', color: 'bg-violet-50 text-violet-700' },
    { value: 'delivered', label: 'Delivered', color: 'bg-emerald-600 text-white' },
    { value: 'cancelled', label: 'Cancelled', color: 'bg-rose-50 text-rose-700' },
];

export const PhotographerBusinessTabs: React.FC<Props> = ({
    photographer,
    activeSection,
    onFlash,
    onWalletChanged,
}) => {
    const [packages, setPackages] = useState<PhotoServicePackage[]>([]);
    const [clients, setClients] = useState<PhotoClient[]>([]);
    const [bookings, setBookings] = useState<PhotoBooking[]>([]);
    const [loading, setLoading] = useState(true);

    // Modals
    const [showPkgModal, setShowPkgModal] = useState(false);
    const [pkgForm, setPkgForm] = useState({
        title: '', category: 'wedding', price: 25000, depositPct: 30, durationHours: '6', deliverables: '', description: ''
    });

    const [showClientModal, setShowClientModal] = useState(false);
    const [clientForm, setClientForm] = useState({ name: '', phoneNumber: '', email: '', notes: '' });

    const [showBookingModal, setShowBookingModal] = useState(false);
    const [bookingForm, setBookingForm] = useState({
        clientName: '', clientPhone: '', clientEmail: '', packageId: '',
        eventTitle: '', eventType: 'wedding', eventDate: '', venue: '',
        totalAmount: 25000, depositRequired: 7500, notes: ''
    });

    const [payBooking, setPayBooking] = useState<PhotoBooking | null>(null);
    const [payAmount, setPayAmount] = useState(0);
    const [payType, setPayType] = useState<'deposit' | 'balance' | 'full'>('deposit');
    const [payMethod, setPayMethod] = useState('mpesa');
    const [payReceipt, setPayReceipt] = useState('');
    const [saving, setSaving] = useState(false);

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [p, c, b] = await Promise.all([
                photoMarketplaceService.listPackages(photographer.id).catch(() => []),
                photoMarketplaceService.listClients(photographer.id).catch(() => []),
                photoMarketplaceService.listBookings(photographer.id).catch(() => []),
            ]);
            setPackages(p);
            setClients(c);
            setBookings(b);
        } finally {
            setLoading(false);
        }
    }, [photographer.id]);

    useEffect(() => { loadAll(); }, [loadAll]);

    const handleSavePackage = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await photoMarketplaceService.savePackage({
                photographerId: photographer.id,
                title: pkgForm.title,
                category: pkgForm.category,
                price: Number(pkgForm.price) || 0,
                depositPct: Number(pkgForm.depositPct) || 30,
                durationHours: pkgForm.durationHours ? Number(pkgForm.durationHours) : null,
                deliverables: pkgForm.deliverables,
                description: pkgForm.description,
                isActive: true,
            });
            setShowPkgModal(false);
            setPkgForm({ title: '', category: 'wedding', price: 25000, depositPct: 30, durationHours: '6', deliverables: '', description: '' });
            onFlash('ok', 'Service package saved! Clients can now book it from your galleries.');
            await loadAll();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save package.');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveClient = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await photoMarketplaceService.saveClient({
                photographerId: photographer.id,
                name: clientForm.name,
                phoneNumber: clientForm.phoneNumber,
                email: clientForm.email,
                notes: clientForm.notes,
            });
            setShowClientModal(false);
            setClientForm({ name: '', phoneNumber: '', email: '', notes: '' });
            onFlash('ok', 'Client added to your CRM.');
            await loadAll();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save client.');
        } finally {
            setSaving(false);
        }
    };

    const handleCreateBooking = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await photoMarketplaceService.createBooking({
                photographerId: photographer.id,
                packageId: bookingForm.packageId || null,
                clientName: bookingForm.clientName,
                clientPhone: bookingForm.clientPhone,
                clientEmail: bookingForm.clientEmail || undefined,
                eventTitle: bookingForm.eventTitle,
                eventType: bookingForm.eventType,
                eventDate: bookingForm.eventDate || undefined,
                venue: bookingForm.venue || undefined,
                totalAmount: Number(bookingForm.totalAmount) || 0,
                depositRequired: Number(bookingForm.depositRequired) || 0,
                status: 'quoted',
                notes: bookingForm.notes || undefined,
            });
            setShowBookingModal(false);
            setBookingForm({
                clientName: '', clientPhone: '', clientEmail: '', packageId: '',
                eventTitle: '', eventType: 'wedding', eventDate: '', venue: '',
                totalAmount: 25000, depositRequired: 7500, notes: ''
            });
            onFlash('ok', 'Booking & invoice created! Client was automatically added to your CRM.');
            await loadAll();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not create booking.');
        } finally {
            setSaving(false);
        }
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!payBooking) return;
        setSaving(true);
        try {
            await photoMarketplaceService.recordBookingPayment({
                bookingId: payBooking.id,
                amount: Number(payAmount),
                paymentType: payType,
                paymentMethod: payMethod,
                mpesaReceipt: payReceipt || undefined,
                manual: true,
            });
            setPayBooking(null);
            setPayReceipt('');
            onFlash('ok', 'Payment recorded and balance updated!');
            await loadAll();
            onWalletChanged?.();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to record payment.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-10 text-center text-sm font-bold text-slate-400">Loading studio workspace...</div>;

    // ------------------------------------------------------------------ BOOKINGS & INVOICES
    if (activeSection === 'bookings') {
        return (
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Bookings, Deposits &amp; Invoices</h3>
                        <p className="text-xs text-slate-500">Manage client shoots, lock dates with deposits, and print quotes, invoices &amp; receipts.</p>
                    </div>
                    <button onClick={() => setShowBookingModal(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase">
                        <Plus className="w-4 h-4" /> New Booking / Invoice
                    </button>
                </div>

                {bookings.length === 0 ? (
                    <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                        <Calendar className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-bold text-slate-500">No bookings yet</p>
                        <p className="text-xs text-slate-400 mt-1">Create a quote/booking manually or let guests book you directly from your event galleries.</p>
                    </div>
                ) : (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead><tr className="text-left text-[10px] uppercase tracking-widest text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="p-3">Ref &amp; Event</th><th className="p-3">Client</th><th className="p-3">Total / Deposit</th>
                                <th className="p-3">Paid / Balance</th><th className="p-3">Pipeline Status</th><th className="p-3 text-right">Actions</th>
                            </tr></thead>
                            <tbody>
                                {bookings.map(b => (
                                    <tr key={b.id} className="border-t border-slate-100 dark:border-slate-800">
                                        <td className="p-3">
                                            <p className="font-black text-slate-900 dark:text-white">{b.eventTitle}</p>
                                            <p className="text-[11px] text-slate-500 font-mono">{b.bookingRef} · {b.eventDate || 'TBD'} {b.venue ? `· ${b.venue}` : ''}</p>
                                        </td>
                                        <td className="p-3">
                                            <p className="font-bold">{b.clientName}</p>
                                            <p className="text-xs text-slate-500">{b.clientPhone}</p>
                                        </td>
                                        <td className="p-3 text-xs">
                                            <p className="font-bold">{fmt(b.totalAmount)}</p>
                                            <p className="text-slate-400">Dep: {fmt(b.depositRequired)}</p>
                                        </td>
                                        <td className="p-3 text-xs">
                                            <p className="font-bold text-emerald-600">{fmt(b.amountPaid)}</p>
                                            <p className={b.balanceDue > 0 ? 'font-bold text-rose-600' : 'text-emerald-600 font-bold'}>
                                                {b.balanceDue > 0 ? `Bal: ${fmt(b.balanceDue)}` : 'Fully Paid ✓'}
                                            </p>
                                        </td>
                                        <td className="p-3">
                                            <select
                                                className="form-select rounded-lg text-xs font-bold py-1"
                                                value={b.status}
                                                onChange={async e => {
                                                    const next = e.target.value as PhotoBookingStatus;
                                                    await photoMarketplaceService.updateBookingStatus(b.id, next);
                                                    setBookings(prev => prev.map(x => (x.id === b.id ? { ...x, status: next } : x)));
                                                    onFlash('ok', `Booking ${b.bookingRef} marked ${next.replace('_', ' ')}.`);
                                                }}
                                            >
                                                {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                            </select>
                                        </td>
                                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                            {b.balanceDue > 0 && (
                                                <button
                                                    onClick={() => {
                                                        setPayBooking(b);
                                                        setPayType(b.amountPaid === 0 && b.depositRequired > 0 ? 'deposit' : 'balance');
                                                        setPayAmount(b.amountPaid === 0 && b.depositRequired > 0 ? b.depositRequired : b.balanceDue);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase"
                                                >
                                                    <CreditCard className="w-3 h-3" /> Record Pay
                                                </button>
                                            )}
                                            <button
                                                onClick={() => photoMarketplaceService.printBookingDocument(b, photographer, b.amountPaid === 0 ? 'QUOTATION' : b.balanceDue > 0 ? 'INVOICE' : 'RECEIPT')}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase"
                                            >
                                                <Printer className="w-3 h-3" /> {b.amountPaid === 0 ? 'Quote' : b.balanceDue > 0 ? 'Invoice' : 'Receipt'}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* NEW BOOKING MODAL */}
                {showBookingModal && (
                    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowBookingModal(false)}>
                        <form onSubmit={handleCreateBooking} onClick={e => e.stopPropagation()}
                            className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                            <h3 className="text-lg font-black">New Client Booking / Quote</h3>
                            {packages.length > 0 && (
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Apply Service Package (optional)</label>
                                    <select className="form-select w-full rounded-xl text-sm" value={bookingForm.packageId}
                                        onChange={e => {
                                            const pk = packages.find(p => p.id === e.target.value);
                                            setBookingForm(f => ({
                                                ...f,
                                                packageId: e.target.value,
                                                eventType: pk?.category || f.eventType,
                                                totalAmount: pk ? pk.price : f.totalAmount,
                                                depositRequired: pk ? Math.round(pk.price * (pk.depositPct / 100)) : f.depositRequired,
                                            }));
                                        }}>
                                        <option value="">-- Custom Quote --</option>
                                        {packages.map(p => <option key={p.id} value={p.id}>{p.title} ({fmt(p.price)})</option>)}
                                    </select>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Client Name *</label>
                                    <input required className="form-input w-full rounded-xl text-sm" value={bookingForm.clientName}
                                        onChange={e => setBookingForm({ ...bookingForm, clientName: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Client Phone *</label>
                                    <input required className="form-input w-full rounded-xl text-sm" placeholder="07XX XXX XXX" value={bookingForm.clientPhone}
                                        onChange={e => setBookingForm({ ...bookingForm, clientPhone: e.target.value })} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Event / Shoot Title *</label>
                                <input required className="form-input w-full rounded-xl text-sm" placeholder="e.g. Brian & Mercy Wedding" value={bookingForm.eventTitle}
                                    onChange={e => setBookingForm({ ...bookingForm, eventTitle: e.target.value })} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Event Date</label>
                                    <input type="date" className="form-input w-full rounded-xl text-sm" value={bookingForm.eventDate}
                                        onChange={e => setBookingForm({ ...bookingForm, eventDate: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Venue</label>
                                    <input className="form-input w-full rounded-xl text-sm" value={bookingForm.venue}
                                        onChange={e => setBookingForm({ ...bookingForm, venue: e.target.value })} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Total Fee (KES) *</label>
                                    <input type="number" min={0} required className="form-input w-full rounded-xl text-sm" value={bookingForm.totalAmount}
                                        onChange={e => setBookingForm({ ...bookingForm, totalAmount: Number(e.target.value) })} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Deposit Required (KES)</label>
                                    <input type="number" min={0} className="form-input w-full rounded-xl text-sm" value={bookingForm.depositRequired}
                                        onChange={e => setBookingForm({ ...bookingForm, depositRequired: Number(e.target.value) })} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Deliverables / Notes</label>
                                <textarea rows={2} className="form-textarea w-full rounded-xl text-sm" placeholder="e.g. 200 edited photos, 1 A3 mount, online gallery"
                                    value={bookingForm.notes} onChange={e => setBookingForm({ ...bookingForm, notes: e.target.value })} />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setShowBookingModal(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                    {saving ? 'Saving...' : 'Create Booking'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* RECORD PAYMENT MODAL */}
                {payBooking && (
                    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setPayBooking(null)}>
                        <form onSubmit={handleRecordPayment} onClick={e => e.stopPropagation()}
                            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4">
                            <h3 className="text-lg font-black">Record Payment ({payBooking.bookingRef})</h3>
                            <p className="text-xs text-slate-500">{payBooking.clientName} · Balance Due: <b>{fmt(payBooking.balanceDue)}</b></p>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Payment Type</label>
                                    <select className="form-select w-full rounded-xl text-sm" value={payType} onChange={e => setPayType(e.target.value as any)}>
                                        <option value="deposit">Deposit</option>
                                        <option value="balance">Balance</option>
                                        <option value="full">Full Payment</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Method</label>
                                    <select className="form-select w-full rounded-xl text-sm" value={payMethod} onChange={e => setPayMethod(e.target.value)}>
                                        <option value="mpesa">M-Pesa</option>
                                        <option value="cash">Cash</option>
                                        <option value="bank">Bank Transfer</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Amount Received (KES) *</label>
                                <input type="number" min={1} required className="form-input w-full rounded-xl text-sm" value={payAmount}
                                    onChange={e => setPayAmount(Number(e.target.value))} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">M-Pesa / Reference Code (optional)</label>
                                <input className="form-input w-full rounded-xl text-sm font-mono uppercase" placeholder="e.g. QKL82X9M1P" value={payReceipt}
                                    onChange={e => setPayReceipt(e.target.value.toUpperCase())} />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setPayBooking(null)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase">
                                    {saving ? 'Saving...' : 'Save Payment'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        );
    }

    // ------------------------------------------------------------------ CLIENTS CRM
    if (activeSection === 'clients') {
        return (
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Client CRM ({clients.length})</h3>
                        <p className="text-xs text-slate-500">Clients from bookings and manual entries, with lifetime billing &amp; balances.</p>
                    </div>
                    <button onClick={() => setShowClientModal(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase">
                        <Plus className="w-4 h-4" /> Add Client
                    </button>
                </div>

                {clients.length === 0 ? (
                    <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                        <Users className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm font-bold text-slate-500">No clients saved yet</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {clients.map(c => {
                            const bal = Math.max(0, (c.totalBilled || 0) - (c.totalPaid || 0));
                            return (
                                <div key={c.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <h4 className="font-black text-slate-900 dark:text-white">{c.name}</h4>
                                            <p className="text-xs text-slate-500">{c.phoneNumber}{c.email ? ` · ${c.email}` : ''}</p>
                                        </div>
                                        <button onClick={async () => {
                                            if (!window.confirm(`Remove ${c.name} from CRM?`)) return;
                                            await photoMarketplaceService.deleteClient(c.id);
                                            setClients(prev => prev.filter(x => x.id !== c.id));
                                        }} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                                    </div>
                                    {c.notes && <p className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl">{c.notes}</p>}
                                    <div className="grid grid-cols-3 gap-2 text-center pt-1 text-[11px]">
                                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800"><p className="font-black">{c.bookingsCount || 0}</p><p className="text-slate-400">Shoots</p></div>
                                        <div className="p-2 rounded-xl bg-emerald-50"><p className="font-black text-emerald-700">{fmt(c.totalPaid || 0)}</p><p className="text-emerald-600">Paid</p></div>
                                        <div className="p-2 rounded-xl bg-rose-50"><p className="font-black text-rose-700">{fmt(bal)}</p><p className="text-rose-600">Balance</p></div>
                                    </div>
                                    <div className="flex gap-2 pt-1">
                                        <a href={`tel:${c.phoneNumber}`} className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-center text-xs font-bold inline-flex items-center justify-center gap-1">
                                            <Phone className="w-3.5 h-3.5" /> Call
                                        </a>
                                        <a href={`https://wa.me/${c.phoneNumber.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
                                            className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-center text-xs font-black">
                                            WhatsApp
                                        </a>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {showClientModal && (
                    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowClientModal(false)}>
                        <form onSubmit={handleSaveClient} onClick={e => e.stopPropagation()}
                            className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4">
                            <h3 className="text-lg font-black">Add Client</h3>
                            <input required placeholder="Full Name *" className="form-input w-full rounded-xl text-sm" value={clientForm.name}
                                onChange={e => setClientForm({ ...clientForm, name: e.target.value })} />
                            <input required placeholder="Phone Number (07XX...) *" className="form-input w-full rounded-xl text-sm" value={clientForm.phoneNumber}
                                onChange={e => setClientForm({ ...clientForm, phoneNumber: e.target.value })} />
                            <input type="email" placeholder="Email (optional)" className="form-input w-full rounded-xl text-sm" value={clientForm.email}
                                onChange={e => setClientForm({ ...clientForm, email: e.target.value })} />
                            <textarea rows={2} placeholder="Notes (e.g. prefers framed A3 prints)" className="form-textarea w-full rounded-xl text-sm" value={clientForm.notes}
                                onChange={e => setClientForm({ ...clientForm, notes: e.target.value })} />
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setShowClientModal(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Client</button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        );
    }

    // ------------------------------------------------------------------ SERVICE PACKAGES
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">Service Packages ({packages.length})</h3>
                    <p className="text-xs text-slate-500">Shown automatically when guests tap "Book This Photographer" on your event galleries.</p>
                </div>
                <button onClick={() => setShowPkgModal(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase">
                    <Plus className="w-4 h-4" /> New Package
                </button>
            </div>

            {packages.length === 0 ? (
                <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
                    <Package className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-500">No service packages yet</p>
                    <p className="text-xs text-slate-400 mt-1">Add your Wedding, Graduation, Beach or Corporate packages so clients can book &amp; pay deposits via M-Pesa.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {packages.map(p => (
                        <div key={p.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3">
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase">{p.category}</span>
                                    <button onClick={async () => {
                                        if (!window.confirm('Delete this package?')) return;
                                        await photoMarketplaceService.deletePackage(p.id);
                                        setPackages(prev => prev.filter(x => x.id !== p.id));
                                    }} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                                </div>
                                <h4 className="text-base font-black mt-2">{p.title}</h4>
                                <p className="text-xl font-black text-indigo-600 mt-1">{fmt(p.price)}</p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {p.depositPct}% booking deposit ({fmt(p.price * (p.depositPct / 100))}){p.durationHours ? ` · ${p.durationHours} hrs` : ''}
                                </p>
                                {p.deliverables && <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">{p.deliverables}</p>}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showPkgModal && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowPkgModal(false)}>
                    <form onSubmit={handleSavePackage} onClick={e => e.stopPropagation()}
                        className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4">
                        <h3 className="text-lg font-black">Create Service Package</h3>
                        <input required placeholder="Package Title (e.g. Wedding Full Day) *" className="form-input w-full rounded-xl text-sm" value={pkgForm.title}
                            onChange={e => setPkgForm({ ...pkgForm, title: e.target.value })} />
                        <div className="grid grid-cols-2 gap-3">
                            <select className="form-select w-full rounded-xl text-sm" value={pkgForm.category}
                                onChange={e => setPkgForm({ ...pkgForm, category: e.target.value })}>
                                <option value="wedding">Wedding</option>
                                <option value="graduation">Graduation</option>
                                <option value="beach">Beach / Holiday</option>
                                <option value="corporate">Corporate</option>
                                <option value="church">Church / Family</option>
                                <option value="portrait">Portrait Session</option>
                            </select>
                            <input type="number" min={0} required placeholder="Price (KES)" className="form-input w-full rounded-xl text-sm" value={pkgForm.price}
                                onChange={e => setPkgForm({ ...pkgForm, price: Number(e.target.value) })} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Deposit %</label>
                                <input type="number" min={0} max={100} className="form-input w-full rounded-xl text-sm" value={pkgForm.depositPct}
                                    onChange={e => setPkgForm({ ...pkgForm, depositPct: Number(e.target.value) })} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Hours</label>
                                <input type="number" min={1} step={0.5} className="form-input w-full rounded-xl text-sm" value={pkgForm.durationHours}
                                    onChange={e => setPkgForm({ ...pkgForm, durationHours: e.target.value })} />
                            </div>
                        </div>
                        <textarea rows={2} placeholder="Deliverables (e.g. 200 edited photos, online gallery, 1 photobook)" className="form-textarea w-full rounded-xl text-sm"
                            value={pkgForm.deliverables} onChange={e => setPkgForm({ ...pkgForm, deliverables: e.target.value })} />
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowPkgModal(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Package</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};
