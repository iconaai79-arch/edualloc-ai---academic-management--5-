import React, { useState, useMemo, useEffect } from 'react';
import type {
    Invoice,
    InvoiceClient,
    InvoiceItem,
    RecurringInvoice,
    RecurringInvoiceFrequency,
    RecurringInvoiceStatus
} from '../../types';
import { apiService } from '../../services/apiService';
import {
    FREQUENCY_LABELS,
    calculateNextRunDate,
    previewUpcomingRunDates,
    computeRecurringMrrEquivalent,
    normalizeRecurringProfile
} from '../../utils/recurringInvoiceUtils';
import { PlusIcon } from '../icons/PlusIcon';
import { XIcon } from '../icons/XIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { EyeIcon } from '../icons/EyeIcon';
import { DocumentArrowDownIcon } from '../icons/DocumentArrowDownIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';

interface RecurringInvoicesTabProps {
    institutionId: string;
    profiles: RecurringInvoice[];
    clients: InvoiceClient[];
    invoices: Invoice[];
    formCurrency: string;
    formDefaultTaxRate: number;
    formDefaultTermsDays: number;
    formNotesTemplate: string;
    formTermsTemplate: string;
    seedFromInvoice?: Invoice | null;
    onClearSeed?: () => void;
    onProfilesChange: React.Dispatch<React.SetStateAction<RecurringInvoice[]>>;
    onInvoicesGenerated: (newInvoices: any[]) => void;
    onPreviewInvoice: (doc: Invoice) => void;
    onDownloadInvoice: (doc: Invoice) => void;
    onOpenAddClient: () => void;
    onLogAction?: (action: string) => void;
}

const STATUS_BADGES: Record<RecurringInvoiceStatus, { label: string; cls: string }> = {
    active: { label: 'Active', cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
    paused: { label: 'Paused', cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
    completed: { label: 'Completed', cls: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' },
    cancelled: { label: 'Cancelled', cls: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700' }
};

const TEMPLATE_TOKENS: Array<{ token: string; label: string }> = [
    { token: '{{month}}', label: 'Month' },
    { token: '{{year}}', label: 'Year' },
    { token: '{{quarter}}', label: 'Quarter' },
    { token: '{{period}}', label: 'Period' }
];

const formatDateShort = (ymd?: string) => {
    if (!ymd) return '—';
    try {
        const d = new Date(ymd);
        if (isNaN(d.getTime())) return ymd.split('T')[0];
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
        return ymd;
    }
};

export const RecurringInvoicesTab: React.FC<RecurringInvoicesTabProps> = ({
    institutionId,
    profiles,
    clients,
    invoices,
    formCurrency,
    formDefaultTaxRate,
    formDefaultTermsDays,
    formNotesTemplate,
    formTermsTemplate,
    seedFromInvoice,
    onClearSeed,
    onProfilesChange,
    onInvoicesGenerated,
    onPreviewInvoice,
    onDownloadInvoice,
    onOpenAddClient,
    onLogAction
}) => {
    const todayYmd = useMemo(() => new Date().toISOString().split('T')[0], []);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | RecurringInvoiceStatus>('all');
    const [isRunningBulk, setIsRunningBulk] = useState(false);
    const [runningProfileId, setRunningProfileId] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Modal state
    const [showModal, setShowModal] = useState(false);
    const [editingProfile, setEditingProfile] = useState<RecurringInvoice | null>(null);
    const [historyProfile, setHistoryProfile] = useState<RecurringInvoice | null>(null);

    // Form fields
    const [profileName, setProfileName] = useState('');
    const [clientId, setClientId] = useState('');
    const [frequency, setFrequency] = useState<RecurringInvoiceFrequency>('monthly');
    const [intervalCount, setIntervalCount] = useState<number>(1);
    const [dayOfMonth, setDayOfMonth] = useState<string>('');
    const [startDate, setStartDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [nextRunDate, setNextRunDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState<string>('');
    const [maxOccurrences, setMaxOccurrences] = useState<string>('');
    const [paymentTermsDays, setPaymentTermsDays] = useState<number>(formDefaultTermsDays || 14);
    const [items, setItems] = useState<InvoiceItem[]>([{ description: '', quantity: 1, unitPrice: 0, amount: 0 }]);
    const [taxRate, setTaxRate] = useState<number>(formDefaultTaxRate ?? 16);
    const [taxAmountInput, setTaxAmountInput] = useState<number>(0);
    const [taxMode, setTaxMode] = useState<'rate' | 'amount'>('rate');
    const [discount, setDiscount] = useState<number>(0);
    const [notes, setNotes] = useState<string>('');
    const [terms, setTerms] = useState<string>('');
    const [status, setStatus] = useState<RecurringInvoiceStatus>('active');
    const [autoIssue, setAutoIssue] = useState<boolean>(true);
    const [autoSendEmail, setAutoSendEmail] = useState<boolean>(true);
    const [autoSendSms, setAutoSendSms] = useState<boolean>(false);

    // Metrics
    const metrics = useMemo(() => {
        const active = profiles.filter(p => p.status === 'active');
        const paused = profiles.filter(p => p.status === 'paused');
        const dueNow = active.filter(p => p.nextRunDate && p.nextRunDate <= todayYmd);
        const mrr = active.reduce((sum, p) => sum + computeRecurringMrrEquivalent(p), 0);
        const generatedTotal = invoices
            .filter(inv => Boolean((inv as any).metadata?.recurringProfileId))
            .reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);
        return {
            activeCount: active.length,
            pausedCount: paused.length,
            dueNowCount: dueNow.length,
            mrr: Math.round(mrr),
            generatedTotal
        };
    }, [profiles, invoices, todayYmd]);

    const filteredProfiles = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return profiles.filter(p => {
            if (statusFilter !== 'all' && p.status !== statusFilter) return false;
            if (!q) return true;
            return (
                (p.profileName || '').toLowerCase().includes(q) ||
                (p.clientName || '').toLowerCase().includes(q) ||
                (p.frequency || '').toLowerCase().includes(q)
            );
        });
    }, [profiles, searchQuery, statusFilter]);

    const formSubtotal = useMemo(
        () => items.reduce((s, it) => s + (Number(it.amount) || 0), 0),
        [items]
    );

    const formTaxAmount = useMemo(() => {
        if (taxMode === 'amount') return Math.max(0, Number(taxAmountInput) || 0);
        return Number(((formSubtotal * (Number(taxRate) || 0)) / 100).toFixed(2));
    }, [formSubtotal, taxRate, taxAmountInput, taxMode]);

    const formGrandTotal = useMemo(
        () => Math.max(0, formSubtotal + formTaxAmount - (Number(discount) || 0)),
        [formSubtotal, formTaxAmount, discount]
    );

    const upcomingPreview = useMemo(() => {
        return previewUpcomingRunDates({
            nextRunDate: nextRunDate || startDate || todayYmd,
            frequency,
            intervalCount,
            dayOfMonth: dayOfMonth || undefined,
            endDate: endDate || undefined,
            maxOccurrences: maxOccurrences ? Number(maxOccurrences) : undefined,
            occurrencesGenerated: editingProfile?.occurrencesGenerated || 0,
            paymentTermsDays
        }, 3);
    }, [nextRunDate, startDate, todayYmd, frequency, intervalCount, dayOfMonth, endDate, maxOccurrences, editingProfile?.occurrencesGenerated, paymentTermsDays]);

    const openCreateModal = () => {
        setEditingProfile(null);
        setProfileName('');
        setClientId('');
        setFrequency('monthly');
        setIntervalCount(1);
        setDayOfMonth('');
        setStartDate(todayYmd);
        setNextRunDate(todayYmd);
        setEndDate('');
        setMaxOccurrences('');
        setPaymentTermsDays(formDefaultTermsDays || 14);
        setItems([{ description: '', quantity: 1, unitPrice: 0, amount: 0 }]);
        setTaxMode('rate');
        setTaxRate(formDefaultTaxRate ?? 16);
        setTaxAmountInput(0);
        setDiscount(0);
        setNotes(formNotesTemplate || '');
        setTerms(formTermsTemplate || '');
        setStatus('active');
        setAutoIssue(true);
        setAutoSendEmail(true);
        setAutoSendSms(false);
        setShowModal(true);
    };

    const openEditModal = (prof: RecurringInvoice) => {
        setEditingProfile(prof);
        setProfileName(prof.profileName || '');
        setClientId(prof.clientId || '');
        setFrequency(prof.frequency || 'monthly');
        setIntervalCount(prof.intervalCount || 1);
        setDayOfMonth(prof.dayOfMonth !== undefined && prof.dayOfMonth !== null ? String(prof.dayOfMonth) : '');
        setStartDate(prof.startDate || todayYmd);
        setNextRunDate(prof.nextRunDate || prof.startDate || todayYmd);
        setEndDate(prof.endDate || '');
        setMaxOccurrences(prof.maxOccurrences ? String(prof.maxOccurrences) : '');
        setPaymentTermsDays(prof.paymentTermsDays ?? (formDefaultTermsDays || 14));

        const editItems = (prof.items && prof.items.length > 0)
            ? prof.items.map(it => ({
                description: it.description || '',
                quantity: Number(it.quantity) || 1,
                unitPrice: Number(it.unitPrice) || 0,
                amount: Number(it.amount) || (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)
            }))
            : [{ description: '', quantity: 1, unitPrice: 0, amount: 0 }];
        setItems(editItems);

        const sub = editItems.reduce((s, it) => s + (Number(it.amount) || 0), 0);
        const r = Number(prof.taxRate ?? 0);
        const a = Number(prof.taxAmount ?? 0);
        if (r === 0 && a > 0) {
            setTaxMode('amount');
            setTaxAmountInput(a);
            setTaxRate(sub > 0 ? Number(((a / sub) * 100).toFixed(2)) : 0);
        } else {
            setTaxMode('rate');
            setTaxRate(r);
            setTaxAmountInput(a);
        }
        setDiscount(Number(prof.discountAmount || 0));
        setNotes(prof.notes || '');
        setTerms(prof.terms || '');
        setStatus(prof.status || 'active');
        setAutoIssue(prof.autoIssue !== false);
        setAutoSendEmail(Boolean(prof.autoSendEmail));
        setAutoSendSms(Boolean(prof.autoSendSms));
        setShowModal(true);
    };

    // Pre-fill modal when triggered via "Make Recurring" on an existing invoice
    useEffect(() => {
        if (!seedFromInvoice) return;
        const nextMonthDate = calculateNextRunDate(
            (seedFromInvoice.issueDate || todayYmd).split('T')[0],
            'monthly',
            1
        );
        setEditingProfile(null);
        setProfileName(`Recurring — ${seedFromInvoice.clientName || 'Corporate Client'}`);
        setClientId(seedFromInvoice.clientId || (seedFromInvoice as any).client_id || '');
        setFrequency('monthly');
        setIntervalCount(1);
        setDayOfMonth('');
        setStartDate(nextMonthDate);
        setNextRunDate(nextMonthDate);
        setEndDate('');
        setMaxOccurrences('');
        setPaymentTermsDays(formDefaultTermsDays || 14);
        const seededItems = (seedFromInvoice.items && seedFromInvoice.items.length > 0)
            ? seedFromInvoice.items.map(it => ({
                description: it.description || '',
                quantity: Number(it.quantity) || 1,
                unitPrice: Number(it.unitPrice ?? (it as any).unit_price ?? 0),
                amount: Number(it.amount) || 0
            }))
            : [{ description: seedFromInvoice.notes || 'Recurring Service', quantity: 1, unitPrice: Number(seedFromInvoice.subtotal || seedFromInvoice.totalAmount) || 0, amount: Number(seedFromInvoice.subtotal || seedFromInvoice.totalAmount) || 0 }];
        setItems(seededItems);

        const sub = seededItems.reduce((s, it) => s + (Number(it.amount) || 0), 0);
        const r = Number(seedFromInvoice.taxRate ?? (seedFromInvoice as any).tax_rate ?? 0);
        const a = Number(seedFromInvoice.taxAmount ?? (seedFromInvoice as any).tax_amount ?? 0);
        if (r === 0 && a > 0) {
            setTaxMode('amount');
            setTaxAmountInput(a);
            setTaxRate(sub > 0 ? Number(((a / sub) * 100).toFixed(2)) : 0);
        } else {
            setTaxMode('rate');
            setTaxRate(r);
            setTaxAmountInput(a);
        }
        setDiscount(Number(seedFromInvoice.discountAmount ?? (seedFromInvoice as any).discount_amount ?? 0));
        setNotes(seedFromInvoice.notes || formNotesTemplate || '');
        setTerms(seedFromInvoice.terms || formTermsTemplate || '');
        setStatus('active');
        setAutoIssue(true);
        setAutoSendEmail(true);
        setAutoSendSms(false);
        setShowModal(true);
    }, [seedFromInvoice]);

    const handleCloseModal = () => {
        setShowModal(false);
        setEditingProfile(null);
        onClearSeed?.();
    };

    const handleUpdateItem = (index: number, field: keyof InvoiceItem, val: any) => {
        const updated = [...items];
        const row = { ...updated[index], [field]: val };
        if (field === 'quantity' || field === 'unitPrice') {
            const q = field === 'quantity' ? Number(val) : Number(row.quantity);
            const p = field === 'unitPrice' ? Number(val) : Number(row.unitPrice);
            row.amount = (q || 0) * (p || 0);
        }
        updated[index] = row;
        setItems(updated);
    };

    const appendTokenToFirstItem = (tok: string) => {
        setItems(prev => {
            if (prev.length === 0) return prev;
            const copy = [...prev];
            const cur = copy[0].description || '';
            copy[0] = { ...copy[0], description: cur ? `${cur} ${tok}` : tok };
            return copy;
        });
    };

    const handleSaveSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!profileName.trim()) return alert('Please enter a recurring profile name.');
        if (!clientId) return alert('Please select a corporate client.');
        if (items.length === 0 || formSubtotal <= 0) return alert('Please add at least one line item with a positive amount.');

        const client = clients.find(c => c.id === clientId);
        const resolvedClientName = client?.clientName || (client as any)?.client_name || editingProfile?.clientName || 'Corporate Client';

        setIsSaving(true);
        try {
            const saved = await apiService.saveRecurringInvoice({
                ...(editingProfile || {}),
                institutionId,
                profileName: profileName.trim(),
                clientId,
                clientName: resolvedClientName,
                clientEmail: client?.email || editingProfile?.clientEmail || '',
                clientPhone: client?.phone || editingProfile?.clientPhone || '',
                clientTaxPin: client?.taxPin || editingProfile?.clientTaxPin || '',
                clientAddress: client?.address || editingProfile?.clientAddress || '',
                frequency,
                intervalCount: Math.max(1, Number(intervalCount) || 1),
                dayOfMonth: dayOfMonth.trim() || undefined,
                startDate: startDate || todayYmd,
                nextRunDate: nextRunDate || startDate || todayYmd,
                endDate: endDate || undefined,
                maxOccurrences: maxOccurrences ? Number(maxOccurrences) : undefined,
                paymentTermsDays: Math.max(0, Number(paymentTermsDays) || 0),
                items: items.map(it => ({
                    description: it.description || '',
                    quantity: Number(it.quantity) || 1,
                    unitPrice: Number(it.unitPrice) || 0,
                    amount: Number(it.amount) || (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)
                })),
                subtotal: formSubtotal,
                taxRate,
                taxAmount: formTaxAmount,
                discountAmount: discount,
                totalAmount: formGrandTotal,
                currency: formCurrency || 'KES',
                notes,
                terms,
                status,
                autoIssue,
                autoSendEmail,
                autoSendSms
            });

            onProfilesChange(prev => {
                const idx = prev.findIndex(p => p.id === saved.id);
                if (idx >= 0) return prev.map(p => (p.id === saved.id ? saved : p));
                return [saved, ...prev];
            });
            onLogAction?.(`${editingProfile ? 'Updated' : 'Created'} recurring invoice schedule "${saved.profileName}" for ${resolvedClientName} (${formCurrency} ${formGrandTotal.toLocaleString()} / ${FREQUENCY_LABELS[frequency]})`);
            handleCloseModal();
        } catch (err: any) {
            alert('Failed to save recurring profile: ' + (err?.message || err));
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleStatus = async (prof: RecurringInvoice) => {
        const nextStatus: RecurringInvoiceStatus = prof.status === 'active' ? 'paused' : 'active';
        try {
            const saved = await apiService.saveRecurringInvoice({ ...prof, status: nextStatus });
            onProfilesChange(prev => prev.map(p => (p.id === saved.id ? saved : p)));
            onLogAction?.(`${nextStatus === 'paused' ? 'Paused' : 'Resumed'} recurring invoice "${prof.profileName}"`);
        } catch (err: any) {
            alert('Failed to update status: ' + (err?.message || err));
        }
    };

    const handleDeleteProfile = async (prof: RecurringInvoice) => {
        if (!window.confirm(`Delete recurring invoice schedule "${prof.profileName}"? Existing generated invoices will be preserved.`)) return;
        try {
            await apiService.deleteRecurringInvoice(prof.id);
            onProfilesChange(prev => prev.filter(p => p.id !== prof.id));
            onLogAction?.(`Deleted recurring invoice schedule "${prof.profileName}"`);
        } catch (err: any) {
            alert('Failed to delete profile: ' + (err?.message || err));
        }
    };

    const applyRunResult = (res: { generatedCount: number; skippedCount: number; invoices: Invoice[]; updatedProfiles: RecurringInvoice[] }) => {
        if (res.invoices.length > 0) {
            onInvoicesGenerated(res.invoices);
        }
        if (res.updatedProfiles.length > 0) {
            onProfilesChange(prev => {
                const upMap = new Map(res.updatedProfiles.map(u => [u.id, normalizeRecurringProfile(u)]));
                return prev.map(p => upMap.get(p.id) || p);
            });
        }
    };

    const handleRunSingle = async (prof: RecurringInvoice) => {
        const confirmMsg = prof.nextRunDate && prof.nextRunDate > todayYmd
            ? `Next scheduled run is ${formatDateShort(prof.nextRunDate)}. Issue this cycle's invoice now anyway and advance the schedule?`
            : `Generate the scheduled invoice for "${prof.profileName}" (${prof.currency} ${Number(prof.totalAmount).toLocaleString()}) now?`;
        if (!window.confirm(confirmMsg)) return;

        setRunningProfileId(prof.id);
        try {
            const res = await apiService.runDueRecurringInvoices({
                institutionId,
                profileId: prof.id,
                force: true
            });
            applyRunResult(res);
            if (res.generatedCount > 0) {
                const invNo = res.invoices[0]?.invoiceNumber || (res.invoices[0] as any)?.invoice_number || '';
                onLogAction?.(`Generated recurring invoice ${invNo} from schedule "${prof.profileName}"`);
                alert(`Generated ${res.generatedCount} invoice (${invNo}) successfully.`);
            } else {
                alert(`Cycle already generated for ${prof.nextRunDate}; schedule updated cleanly.`);
            }
        } catch (err: any) {
            alert('Failed to generate invoice: ' + (err?.message || err));
        } finally {
            setRunningProfileId(null);
        }
    };

    const handleRunAllDue = async () => {
        if (metrics.dueNowCount === 0) {
            alert('No active recurring profiles are currently due on or before today.');
            return;
        }
        if (!window.confirm(`Generate invoices for all ${metrics.dueNowCount} due recurring schedule(s)?`)) return;
        setIsRunningBulk(true);
        try {
            const res = await apiService.runDueRecurringInvoices({ institutionId });
            applyRunResult(res);
            onLogAction?.(`Generated ${res.generatedCount} due recurring invoice(s) (${res.skippedCount} skipped)`);
            alert(`Generated ${res.generatedCount} invoice(s)${res.skippedCount > 0 ? ` (${res.skippedCount} skipped as already issued)` : ''}.`);
        } catch (err: any) {
            alert('Failed to generate due invoices: ' + (err?.message || err));
        } finally {
            setIsRunningBulk(false);
        }
    };

    const historyInvoices = useMemo(() => {
        if (!historyProfile) return [];
        return invoices
            .filter(inv => (inv as any).metadata?.recurringProfileId === historyProfile.id)
            .sort((a, b) => new Date(b.issueDate || 0).getTime() - new Date(a.issueDate || 0).getTime());
    }, [historyProfile, invoices]);

    const showDayOfMonthSelect = ['monthly', 'quarterly', 'semi_annual', 'annual'].includes(frequency);

    return (
        <div className="space-y-6 animate-fade-in">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Active Schedules</p>
                    <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">{metrics.activeCount}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">{metrics.pausedCount} paused</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Est. Monthly Recurring (MRR)</p>
                    <h4 className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{formCurrency} {metrics.mrr.toLocaleString()}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Normalized across frequencies</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">Due Today / Overdue</p>
                    <h4 className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{metrics.dueNowCount}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Ready for invoice issuance</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Recurring Volume Issued</p>
                    <h4 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{formCurrency} {metrics.generatedTotal.toLocaleString()}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">Cumulative generated value</p>
                </div>
            </div>

            {/* Filter & Action Toolbar */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-grow">
                    <input
                        type="text"
                        placeholder="Search recurring schedules or clients..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="flex-grow min-w-[200px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs font-medium outline-none focus:border-indigo-600 text-slate-900 dark:text-white"
                    />
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                        {(['all', 'active', 'paused', 'completed'] as const).map(st => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${
                                    statusFilter === st
                                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleRunAllDue}
                        disabled={isRunningBulk || metrics.dueNowCount === 0}
                        className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-45 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all"
                    >
                        <span>⚡</span>
                        <span>{isRunningBulk ? 'Generating...' : `Generate All Due (${metrics.dueNowCount})`}</span>
                    </button>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-all"
                    >
                        <PlusIcon className="w-4 h-4" /> New Recurring Profile
                    </button>
                </div>
            </div>

            {/* Profiles Table */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-400 text-[10px] uppercase font-black tracking-wider border-b border-slate-100 dark:border-slate-700">
                            <tr>
                                <th className="p-4">Schedule / Profile</th>
                                <th className="p-4">Client</th>
                                <th className="p-4">Frequency</th>
                                <th className="p-4">Next Run Date</th>
                                <th className="p-4 text-right">Amount</th>
                                <th className="p-4 text-center">Cycles</th>
                                <th className="p-4">Automation</th>
                                <th className="p-4 text-center">Status</th>
                                <th className="p-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredProfiles.map(prof => {
                                const isDue = prof.status === 'active' && Boolean(prof.nextRunDate) && prof.nextRunDate <= todayYmd;
                                const badge = STATUS_BADGES[prof.status] || STATUS_BADGES.active;
                                return (
                                    <tr key={prof.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40 transition-colors">
                                        <td className="p-4">
                                            <p className="font-bold text-slate-900 dark:text-white">{prof.profileName}</p>
                                            {prof.lastInvoiceNumber && (
                                                <span className="text-[10px] font-mono text-slate-400">Last: {prof.lastInvoiceNumber}</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <p className="font-semibold text-slate-800 dark:text-slate-200">{prof.clientName}</p>
                                            {prof.clientEmail && <span className="text-[10px] text-slate-400 block">{prof.clientEmail}</span>}
                                        </td>
                                        <td className="p-4">
                                            <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded-lg text-[10px] font-bold">
                                                {FREQUENCY_LABELS[prof.frequency] || prof.frequency}
                                                {prof.frequency === 'custom_days' ? ` (${prof.intervalCount || 1}d)` : ''}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-1.5">
                                                <span className={`font-bold ${isDue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                                    {formatDateShort(prof.nextRunDate)}
                                                </span>
                                                {isDue && (
                                                    <span className="px-1.5 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[9px] font-black uppercase rounded">
                                                        Due
                                                    </span>
                                                )}
                                            </div>
                                            {prof.endDate && <span className="text-[10px] text-slate-400 block">Ends: {formatDateShort(prof.endDate)}</span>}
                                        </td>
                                        <td className="p-4 text-right">
                                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                                                {prof.currency || formCurrency} {Number(prof.totalAmount || 0).toLocaleString()}
                                            </span>
                                            {Number(prof.taxAmount || 0) > 0 && (
                                                <span className="text-[10px] font-mono text-slate-400 block">
                                                    incl. {Number(prof.taxAmount).toLocaleString()} VAT
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                                            {prof.occurrencesGenerated || 0} / {prof.maxOccurrences || '∞'}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-wrap gap-1">
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${prof.autoIssue ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300' : 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'}`}>
                                                    {prof.autoIssue ? 'Auto-Issue' : 'Draft/Quote'}
                                                </span>
                                                {prof.autoSendEmail && (
                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">Email</span>
                                                )}
                                                {prof.autoSendSms && (
                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">SMS</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${badge.cls}`}>
                                                {badge.label}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex items-center justify-center gap-1">
                                                {prof.status !== 'cancelled' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRunSingle(prof)}
                                                        disabled={runningProfileId === prof.id}
                                                        className="px-2 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 rounded-lg text-[10px] font-black uppercase transition-colors disabled:opacity-50"
                                                        title="Generate this cycle's invoice immediately"
                                                    >
                                                        {runningProfileId === prof.id ? '...' : '▶ Run Now'}
                                                    </button>
                                                )}
                                                {(prof.status === 'active' || prof.status === 'paused') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleStatus(prof)}
                                                        className="px-2 py-1 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-700 rounded-lg text-[10px] font-bold transition-colors"
                                                        title={prof.status === 'active' ? 'Pause Schedule' : 'Resume Schedule'}
                                                    >
                                                        {prof.status === 'active' ? '⏸' : '▶'}
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(prof)}
                                                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                                                    title="Edit Recurring Schedule"
                                                >
                                                    <PencilIcon className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setHistoryProfile(prof)}
                                                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                                                    title="View Generated Invoice History"
                                                >
                                                    <EyeIcon className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteProfile(prof)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                                                    title="Delete Recurring Schedule"
                                                >
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredProfiles.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="p-10 text-center text-slate-400">
                                        No recurring invoice schedules found. Click <strong>+ New Recurring Profile</strong> to automate periodic billing.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* CREATE / EDIT RECURRING PROFILE MODAL */}
            {showModal && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                {editingProfile ? `Edit Schedule: ${editingProfile.profileName}` : 'New Recurring Invoice Schedule'}
                            </h3>
                            <button type="button" onClick={handleCloseModal} className="p-1 text-slate-400 hover:text-slate-600">
                                <XIcon className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
                            {/* Profile Name & Client */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">Profile Name</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Monthly Cloud Retainer"
                                        value={profileName}
                                        onChange={e => setProfileName(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-600"
                                    />
                                </div>
                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">Client</label>
                                        <button type="button" onClick={onOpenAddClient} className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                                            + Add New
                                        </button>
                                    </div>
                                    <select
                                        required
                                        value={clientId}
                                        onChange={e => setClientId(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-600"
                                    >
                                        <option value="">-- Choose Client --</option>
                                        {clients.map(c => (
                                            <option key={c.id} value={c.id}>
                                                {c.clientName || (c as any).client_name || 'Client'}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Schedule Config */}
                            <div className="p-4 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 space-y-3">
                                <p className="text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Schedule &amp; Billing Rules</p>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Frequency</label>
                                        <select
                                            value={frequency}
                                            onChange={e => setFrequency(e.target.value as RecurringInvoiceFrequency)}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-bold text-slate-900 dark:text-white outline-none"
                                        >
                                            {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
                                                <option key={k} value={k}>{lbl}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                                            {frequency === 'custom_days' ? 'Every N Days' : 'Repeat Interval'}
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={intervalCount}
                                            onChange={e => setIntervalCount(Math.max(1, Number(e.target.value) || 1))}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                    {showDayOfMonthSelect && (
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 mb-1">Day of Month</label>
                                            <select
                                                value={dayOfMonth}
                                                onChange={e => setDayOfMonth(e.target.value)}
                                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-bold text-slate-900 dark:text-white outline-none"
                                            >
                                                <option value="">Same as Start Date</option>
                                                {Array.from({ length: 28 }, (_, i) => String(i + 1)).map(d => (
                                                    <option key={d} value={d}>Day {d}</option>
                                                ))}
                                                <option value="last">Last Day of Month</option>
                                            </select>
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Terms (Days)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={paymentTermsDays}
                                            onChange={e => setPaymentTermsDays(Math.max(0, Number(e.target.value) || 0))}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Start Date</label>
                                        <input
                                            type="date"
                                            required
                                            value={startDate}
                                            onChange={e => {
                                                setStartDate(e.target.value);
                                                if (!editingProfile) setNextRunDate(e.target.value);
                                            }}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Next Run Date</label>
                                        <input
                                            type="date"
                                            required
                                            value={nextRunDate}
                                            onChange={e => setNextRunDate(e.target.value)}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">End Date (Optional)</label>
                                        <input
                                            type="date"
                                            value={endDate}
                                            onChange={e => setEndDate(e.target.value)}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Max Cycles (Optional)</label>
                                        <input
                                            type="number"
                                            min="1"
                                            placeholder="Unlimited"
                                            value={maxOccurrences}
                                            onChange={e => setMaxOccurrences(e.target.value)}
                                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 font-mono font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Live Preview of Next 3 Runs */}
                                {upcomingPreview.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                        <span className="font-bold text-slate-500">Upcoming Runs:</span>
                                        {upcomingPreview.map((run, idx) => (
                                            <span key={idx} className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 font-mono text-[10px] text-indigo-700 dark:text-indigo-300">
                                                #{idx + 1}: {run.issueDate} (Due {run.dueDate})
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Line Items */}
                            <div className="space-y-2">
                                <div className="flex flex-wrap justify-between items-center gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Line Items</span>
                                        <div className="flex items-center gap-1">
                                            {TEMPLATE_TOKENS.map(t => (
                                                <button
                                                    key={t.token}
                                                    type="button"
                                                    onClick={() => appendTokenToFirstItem(t.token)}
                                                    className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 text-slate-600 dark:text-slate-300 hover:text-indigo-600 rounded text-[10px] font-mono font-bold"
                                                    title={`Insert ${t.token} dynamic period variable`}
                                                >
                                                    +{t.token}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setItems(prev => [...prev, { description: '', quantity: 1, unitPrice: 0, amount: 0 }])}
                                        className="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                                    >
                                        + Add Item
                                    </button>
                                </div>

                                <div className="space-y-2">
                                    {items.map((item, idx) => (
                                        <div key={idx} className="flex gap-2 items-center bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                                            <input
                                                type="text"
                                                required
                                                placeholder="Service / Retainer e.g. SaaS License - {{month}} {{year}}"
                                                value={item.description}
                                                onChange={e => handleUpdateItem(idx, 'description', e.target.value)}
                                                className="flex-grow bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 outline-none text-slate-900 dark:text-white"
                                            />
                                            <input
                                                type="number"
                                                min="1"
                                                required
                                                value={item.quantity}
                                                onChange={e => handleUpdateItem(idx, 'quantity', e.target.value)}
                                                className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 font-mono font-bold text-center text-slate-900 dark:text-white outline-none"
                                            />
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                required
                                                value={item.unitPrice}
                                                onChange={e => handleUpdateItem(idx, 'unitPrice', e.target.value)}
                                                className="w-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 font-mono font-bold text-right text-slate-900 dark:text-white outline-none"
                                            />
                                            <span className="w-24 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                                                {formCurrency} {Number(item.amount).toLocaleString()}
                                            </span>
                                            {items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                                                    className="text-slate-400 hover:text-rose-500 p-1"
                                                >
                                                    <XIcon className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Totals */}
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2">
                                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                    <span>Subtotal</span>
                                    <span className="font-mono font-bold">{formCurrency} {formSubtotal.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 gap-2">
                                    <span className="flex items-center gap-1.5">
                                        VAT / Tax (%)
                                        <input
                                            type="number"
                                            step="any"
                                            min="0"
                                            value={taxRate}
                                            onChange={e => {
                                                setTaxMode('rate');
                                                setTaxRate(Number(e.target.value) || 0);
                                            }}
                                            className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <span className="font-mono text-[11px]">{formCurrency}</span>
                                        <input
                                            type="number"
                                            step="any"
                                            min="0"
                                            value={formTaxAmount}
                                            onChange={e => {
                                                const v = Math.max(0, Number(e.target.value) || 0);
                                                setTaxMode('amount');
                                                setTaxAmountInput(v);
                                                if (formSubtotal > 0) setTaxRate(Number(((v / formSubtotal) * 100).toFixed(2)));
                                            }}
                                            className="w-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-right font-mono text-[11px] font-bold text-slate-900 dark:text-white outline-none"
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
                                    <span>Discount Amount</span>
                                    <input
                                        type="number"
                                        step="any"
                                        min="0"
                                        value={discount}
                                        onChange={e => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                                        className="w-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-right font-mono text-[11px] font-bold text-slate-900 dark:text-white outline-none"
                                    />
                                </div>
                                <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between text-sm font-black text-slate-900 dark:text-white">
                                    <span>Recurring Invoice Total</span>
                                    <span className="font-mono text-indigo-600 dark:text-indigo-400">{formCurrency} {formGrandTotal.toLocaleString()}</span>
                                </div>
                            </div>

                            {/* Automation & Dispatch Toggles */}
                            <div className="flex flex-wrap items-center gap-5 p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
                                <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={autoIssue}
                                        onChange={e => setAutoIssue(e.target.checked)}
                                        className="w-4 h-4 rounded accent-indigo-600"
                                    />
                                    <span>Auto-Issue as Tax Invoice</span>
                                </label>
                                <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={autoSendEmail}
                                        onChange={e => setAutoSendEmail(e.target.checked)}
                                        className="w-4 h-4 rounded accent-indigo-600"
                                    />
                                    <span>Auto-Send Email</span>
                                </label>
                                <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={autoSendSms}
                                        onChange={e => setAutoSendSms(e.target.checked)}
                                        className="w-4 h-4 rounded accent-indigo-600"
                                    />
                                    <span>Auto-Send SMS</span>
                                </label>
                                {editingProfile && (
                                    <select
                                        value={status}
                                        onChange={e => setStatus(e.target.value as RecurringInvoiceStatus)}
                                        className="ml-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 font-bold text-slate-900 dark:text-white outline-none"
                                    >
                                        <option value="active">Active</option>
                                        <option value="paused">Paused</option>
                                        <option value="completed">Completed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Invoice Notes (supports tokens)</label>
                                    <textarea
                                        rows={2}
                                        value={notes}
                                        onChange={e => setNotes(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Terms</label>
                                    <textarea
                                        rows={2}
                                        value={terms}
                                        onChange={e => setTerms(e.target.value)}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white outline-none"
                                    />
                                </div>
                            </div>

                            <div className="pt-2 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-bold uppercase tracking-wider"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold uppercase tracking-wider shadow-md flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <CheckCircleIcon className="w-4 h-4" />
                                    {isSaving ? 'Saving...' : (editingProfile ? 'Update Schedule' : 'Save Recurring Schedule')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* HISTORY DRILLDOWN MODAL */}
            {historyProfile && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                    Generated Invoices — {historyProfile.profileName}
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Client: {historyProfile.clientName} · {historyInvoices.length} generated invoice(s)
                                </p>
                            </div>
                            <button type="button" onClick={() => setHistoryProfile(null)} className="p-1 text-slate-400 hover:text-slate-600">
                                <XIcon className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-6 max-h-[70vh] overflow-y-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 text-[10px] uppercase font-black">
                                    <tr>
                                        <th className="p-3">Invoice #</th>
                                        <th className="p-3">Issue Date</th>
                                        <th className="p-3">Due Date</th>
                                        <th className="p-3 text-right">Total</th>
                                        <th className="p-3 text-center">Status</th>
                                        <th className="p-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {historyInvoices.map(doc => (
                                        <tr key={doc.id}>
                                            <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">{doc.invoiceNumber}</td>
                                            <td className="p-3">{formatDateShort(doc.issueDate)}</td>
                                            <td className="p-3">{formatDateShort(doc.dueDate)}</td>
                                            <td className="p-3 text-right font-mono font-bold">{doc.currency || formCurrency} {Number(doc.totalAmount).toLocaleString()}</td>
                                            <td className="p-3 text-center uppercase text-[10px] font-black">{doc.status}</td>
                                            <td className="p-3 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button type="button" onClick={() => onPreviewInvoice(doc)} className="p-1 text-slate-400 hover:text-indigo-600" title="Preview">
                                                        <EyeIcon className="w-4 h-4" />
                                                    </button>
                                                    <button type="button" onClick={() => onDownloadInvoice(doc)} className="p-1 text-slate-400 hover:text-indigo-600" title="Download PDF">
                                                        <DocumentArrowDownIcon className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {historyInvoices.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="p-8 text-center text-slate-400">
                                                No invoices have been generated for this recurring schedule yet. Click <strong>Run Now</strong> to issue the first cycle.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
