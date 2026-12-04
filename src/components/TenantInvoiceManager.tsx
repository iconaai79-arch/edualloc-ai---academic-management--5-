
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Invoice, Institution, InvoiceItem, CompanyDetails, Receipt, MpesaTransaction } from '../types';
import { PlusIcon } from './icons/PlusIcon';
import { XIcon } from './icons/XIcon';
import { DocumentArrowDownIcon } from './icons/DocumentArrowDownIcon';
import { BuildingOfficeIcon } from './icons/BuildingOfficeIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { EyeIcon } from './icons/EyeIcon';
import { BanknotesIcon } from './icons/BanknotesIcon';
import { PencilIcon } from './icons/PencilIcon';

import { apiService } from '../services/apiService';
import { downloadInvoicePdf, downloadQuotePdf, downloadReceiptPdf } from '../services/pdfService';
import { sendEmailNotification } from '../services/emailService';
import { KenyanOfficialStamp } from './common/KenyanOfficialStamp';

interface TenantInvoiceManagerProps {
    invoices: Invoice[];
    receipts?: Receipt[];
    institutions: Institution[];
    companyDetails: CompanyDetails;
    logoUrl: string | null;
    onCreateInvoice: (institutionId: string, items: InvoiceItem[], totalAmount: number, dueDate: string, isQuote?: boolean, issueDate?: string) => void;
    onUpdateInvoiceStatus?: (invoiceId: string, status: string) => Promise<void>;
    onUpdateInvoice?: (invoiceId: string, updates: Partial<Invoice>) => Promise<void>;
}

const STATUS_OPTIONS = [
    { value: 'pending', label: 'Pending', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' },
    { value: 'partial', label: 'Partial', color: 'bg-orange-100 text-orange-850 dark:bg-orange-900/30 dark:text-orange-300' },
    { value: 'paid', label: 'Paid', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' },
    { value: 'overdue', label: 'Overdue', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' },
    { value: 'quote', label: 'Quote', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' },
    { value: 'cancelled', label: 'Cancelled', color: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300' },
];

const InvoiceStatusBadge: React.FC<{ status: string }> = ({ status }) => {
    const opt = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
    return (
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${opt.color}`}>
            {opt.label}
        </span>
    );
};

export const TenantInvoiceManager: React.FC<TenantInvoiceManagerProps> = ({
    invoices, receipts: propReceipts, institutions, companyDetails, logoUrl, onCreateInvoice, onUpdateInvoiceStatus, onUpdateInvoice
}) => {
    const [isCreating, setIsCreating] = useState(false);
    const formRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (isCreating) {
            setTimeout(() => {
                formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 100);
        }
    }, [isCreating]);
    const [documentType, setDocumentType] = useState<'invoice' | 'quote'>('invoice');
    const [selectedInstId, setSelectedInstId] = useState('');
    const [issueDate, setIssueDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [dueDate, setDueDate] = useState('');
    const [items, setItems] = useState<InvoiceItem[]>([{ description: 'Platform Subscription', quantity: 1, unitPrice: 0, amount: 0 }]);
    const [updatingStatusFor, setUpdatingStatusFor] = useState<string | null>(null);
    const [statusUpdateValues, setStatusUpdateValues] = useState<Record<string, string>>({});
    const [savingStatus, setSavingStatus] = useState<string | null>(null);
    const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
    const [tenantSearchQuery, setTenantSearchQuery] = useState('');
    
    // States for recording payment
    const [recordingPaymentFor, setRecordingPaymentFor] = useState<Invoice | null>(null);
    const [paymentAmount, setPaymentAmount] = useState<number>(0);
    const [paymentMethod, setPaymentMethod] = useState<string>('MPESA');
    const [paymentRef, setPaymentRef] = useState<string>('');
    const [paymentDate, setPaymentDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [isSubmittingPayment, setIsSubmittingPayment] = useState<boolean>(false);

    // receipts and view states
    const [receipts, setReceipts] = useState<Receipt[]>(propReceipts || []);
    const [activeTabView, setActiveTabView] = useState<'invoices' | 'receipts' | 'statements'>('invoices');
    const [selectedStatementInstId, setSelectedStatementInstId] = useState<string>('');

    // receipts search & filter
    const [receiptSearchQuery, setReceiptSearchQuery] = useState('');
    const [receiptMethodFilter, setReceiptMethodFilter] = useState('all');

    const issuerCompanyInstitution = useMemo<Institution>(() => ({
        id: 'platform_company',
        name: companyDetails?.name || 'EduAlloc AI Ltd',
        address: companyDetails?.address || 'Nairobi, Kenya',
        phoneNumber: companyDetails?.phone || '+254 700 000 000',
        email: companyDetails?.email || 'billing@edualloc.co.ke',
        logoUrl: logoUrl || companyDetails?.logoUrl || undefined,
        letterheadConfig: companyDetails?.letterheadConfig,
    } as Institution), [companyDetails, logoUrl]);

    const expectedDocNumber = useMemo(() => {
        if (editingInvoice) return editingInvoice.invoiceNumber;
        const isQuote = documentType === 'quote';
        const rawPrefix = isQuote
            ? (companyDetails?.globalQuotePrefix || 'QUO-').trim()
            : (companyDetails?.globalInvoicePrefix || 'INV-').trim();
        const cleanPrefix = rawPrefix.endsWith('-') || rawPrefix.endsWith('/') ? rawPrefix : `${rawPrefix}-`;
        
        let maxSeq = 0;
        invoices.forEach((inv: any) => {
            const isDocQuote = inv.status === 'quote' || inv.isQuote || (inv.invoiceNumber && (inv.invoiceNumber.startsWith('QUO') || inv.invoiceNumber.startsWith('QT')));
            if (isQuote ? isDocQuote : !isDocQuote) {
                const digits = parseInt(String(inv.invoiceNumber || inv.invoice_number || '').replace(/\D/g, ''), 10);
                if (!isNaN(digits) && digits > maxSeq && digits < 100000000) {
                    maxSeq = digits;
                }
            }
        });
        const configuredStart = isQuote 
            ? Number(companyDetails?.globalQuoteNextNumber || 1001)
            : Number(companyDetails?.globalInvoiceNextNumber || 1001);
        const nextSeq = Math.max(configuredStart, maxSeq > 0 ? maxSeq + 1 : configuredStart);
        return `${cleanPrefix}${nextSeq}`;
    }, [editingInvoice, documentType, companyDetails, invoices]);

    const fetchReceipts = async () => {
        try {
            const records = await apiService.fetchModuleRecords<Receipt>('receipts');
            if (records && records.length > 0) {
                const invoiceIds = new Set(invoices.map(i => i.id));
                const subscriptionReceipts = records.filter(r => {
                    const isStudent = !!(r.studentId || (r as any).student_id || (r as any).studentName || (r as any).student_name || (r as any).feeStructureId);
                    if (isStudent) return false;
                    const id = r.institutionId || (r as any).institution_id;
                    if (!id || id === 'GLOBAL') return false;
                    // Either linked to a known subscription invoice or is an institution subscription payment
                    return invoiceIds.has(r.invoiceId || '') || !!id;
                });

                setReceipts(prev => {
                    const mapById = new Map<string, Receipt>();
                    (propReceipts || []).filter(r => {
                        const isStudent = !!(r.studentId || (r as any).student_id || (r as any).studentName || (r as any).student_name || (r as any).feeStructureId);
                        const id = r.institutionId || (r as any).institution_id;
                        return !isStudent && id && id !== 'GLOBAL';
                    }).forEach(r => mapById.set(r.id, r));
                    prev.forEach(r => mapById.set(r.id, r));
                    subscriptionReceipts.forEach(r => mapById.set(r.id, r));
                    return Array.from(mapById.values());
                });
            }
        } catch (err) {
            console.error("Failed to load receipts:", err);
        }
    };

    useEffect(() => {
        if (propReceipts && propReceipts.length > 0) {
            const clean = propReceipts.filter(r => {
                const isStudent = !!(r.studentId || (r as any).student_id || (r as any).studentName || (r as any).student_name || (r as any).feeStructureId);
                const id = r.institutionId || (r as any).institution_id;
                return !isStudent && id && id !== 'GLOBAL';
            });
            setReceipts(prev => {
                const mapById = new Map<string, Receipt>();
                prev.forEach(r => mapById.set(r.id, r));
                clean.forEach(r => mapById.set(r.id, r));
                return Array.from(mapById.values());
            });
        }
        fetchReceipts();
    }, [invoices, propReceipts]);

    const statementLedger = useMemo(() => {
        if (!selectedStatementInstId) return [];

        const instInvoices = invoices.filter(
            inv => inv.institutionId === selectedStatementInstId && inv.status !== 'quote' && inv.status !== 'cancelled'
        );
        const instReceipts = receipts.filter(
            r => r.institutionId === selectedStatementInstId
        );

        const lines: {
            date: string;
            type: 'Invoice' | 'Payment';
            reference: string;
            description: string;
            debit: number;
            credit: number;
        }[] = [];

        instInvoices.forEach(inv => {
            lines.push({
                date: inv.issueDate,
                type: 'Invoice',
                reference: inv.invoiceNumber,
                description: `Platform Subscription Billing`,
                debit: inv.totalAmount,
                credit: 0
            });
        });

        instReceipts.forEach(r => {
            lines.push({
                date: r.paymentDate,
                type: 'Payment',
                reference: r.receiptNumber,
                description: r.paidFor || `Payment received via ${r.paymentMethod}`,
                debit: 0,
                credit: r.amountPaid
            });
        });

        lines.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        let runningBal = 0;
        const processedLines = lines.map(line => {
            runningBal = runningBal + line.debit - line.credit;
            return {
                ...line,
                runningBalance: runningBal
            };
        });

        return processedLines.reverse();
    }, [invoices, receipts, selectedStatementInstId]);

    const statementSummary = useMemo(() => {
        if (!selectedStatementInstId) return { totalInvoiced: 0, totalPaid: 0, balance: 0 };
        const instInvoices = invoices.filter(
            inv => inv.institutionId === selectedStatementInstId && inv.status !== 'quote' && inv.status !== 'cancelled'
        );
        const instReceipts = receipts.filter(
            r => r.institutionId === selectedStatementInstId
        );
        const totalInvoiced = instInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
        const totalPaid = instReceipts.reduce((sum, r) => sum + r.amountPaid, 0);
        return {
            totalInvoiced,
            totalPaid,
            balance: totalInvoiced - totalPaid
        };
    }, [invoices, receipts, selectedStatementInstId]);

    const institutionMap = useMemo(() => new Map<string, Institution>(institutions.map(i => [i.id, i])), [institutions]);

    const filteredReceipts = useMemo(() => {
        return receipts.filter(rec => {
            const isStudent = !!(rec.studentId || (rec as any).student_id || (rec as any).studentName || (rec as any).student_name || (rec as any).feeStructureId);
            if (isStudent) return false;
            const id = rec.institutionId || (rec as any).institution_id;
            if (!id || id === 'GLOBAL') return false;

            if (receiptMethodFilter !== 'all' && (rec.paymentMethod || '').toLowerCase() !== receiptMethodFilter.toLowerCase()) {
                return false;
            }
            if (receiptSearchQuery) {
                const q = receiptSearchQuery.toLowerCase();
                const recNum = (rec.receiptNumber || '').toLowerCase();
                const txId = (rec.relatedTransactionId || '').toLowerCase();
                const paidFor = (rec.paidFor || '').toLowerCase();
                const instName = (institutionMap.get(rec.institutionId || '')?.name || '').toLowerCase();
                if (!recNum.includes(q) && !txId.includes(q) && !paidFor.includes(q) && !instName.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [receipts, receiptMethodFilter, receiptSearchQuery, institutionMap]);

    const handleDownloadReceiptPdf = async (rec: Receipt) => {
        try {
            const inst = institutionMap.get(rec.institutionId || '') || ({ name: 'Tenant Institution' } as any);
            const fallbackTx: MpesaTransaction = {
                id: rec.relatedTransactionId || rec.id,
                transactionId: rec.relatedTransactionId || rec.receiptNumber || 'TXN-CLEARED',
                receiptNumber: rec.receiptNumber,
                amount: rec.amountPaid,
                phoneNumber: '',
                institutionId: rec.institutionId || inst?.id || '',
                timestamp: rec.paymentDate || new Date().toISOString(),
                status: 'completed',
                type: 'Paybill',
                description: rec.paidFor || 'Official Payment Receipt',
                payerName: '',
                provider: 'mpesa',
                paymentMethod: 'paybill'
            };

            await downloadReceiptPdf(
                rec,
                fallbackTx,
                inst,
                companyDetails,
                logoUrl || inst?.logoUrl || null
            );
        } catch (err: any) {
            console.error("Failed to generate receipt PDF:", err);
            alert("Failed to generate receipt PDF: " + (err.message || err));
        }
    };

    const [taxRate, setTaxRate] = useState<number>(0);

    const handleItemChange = (index: number, field: keyof InvoiceItem, value: string | number) => {
        const newItems = [...items];
        const item = { ...newItems[index], [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
            item.amount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
        }
        newItems[index] = item;
        setItems(newItems);
    };

    const addItem = () => setItems([...items, { description: '', quantity: 1, unitPrice: 0, amount: 0 }]);

    const removeItem = (index: number) => {
        if (items.length > 1) setItems(items.filter((_, i) => i !== index));
    };

    const calculateSubtotal = () => items.reduce((sum, item) => sum + item.amount, 0);
    const calculateTax = () => Math.round((calculateSubtotal() * taxRate) / 100);
    const calculateTotal = () => calculateSubtotal() + calculateTax();

    const handleCancel = () => {
        setIsCreating(false);
        setEditingInvoice(null);
        setItems([{ description: 'Platform Subscription', quantity: 1, unitPrice: 0, amount: 0 }]);
        setSelectedInstId('');
        setIssueDate(new Date().toISOString().split('T')[0]);
        setDueDate('');
        setTaxRate(0);
        setDocumentType('invoice');
    };

    const startEditing = (inv: Invoice) => {
        setEditingInvoice(inv);
        setDocumentType(inv.status === 'quote' ? 'quote' : 'invoice');
        setSelectedInstId(inv.institutionId);
        setTaxRate((inv as any).taxRate || (inv as any).tax_rate || 0);

        let formattedIssueDate = '';
        try {
            const rawIssue = inv.issueDate || (inv as any).issue_date || (inv as any).createdAt || new Date().toISOString();
            formattedIssueDate = new Date(rawIssue).toISOString().split('T')[0];
        } catch (e) {
            formattedIssueDate = new Date().toISOString().split('T')[0];
        }
        setIssueDate(formattedIssueDate);
        
        let formattedDate = '';
        try {
            formattedDate = new Date(inv.dueDate).toISOString().split('T')[0];
        } catch (e) {
            formattedDate = inv.dueDate;
        }
        setDueDate(formattedDate);
        
        const itemsList = (Array.isArray(inv.items)
            ? inv.items
            : (typeof inv.items === 'string'
                ? JSON.parse(inv.items)
                : [])) as any[];
        setItems(itemsList.length > 0 ? itemsList.map((it: any) => ({
            description: it.description || '',
            quantity: Number(it.quantity) || 1,
            unitPrice: Number(it.unitPrice) || 0,
            amount: (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)
        })) : [{ description: 'Platform Subscription', quantity: 1, unitPrice: 0, amount: 0 }]);
        
        setIsCreating(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedInstId || !dueDate || items.some(i => !i.description || i.amount <= 0)) {
            alert('Please fill in all fields correctly.');
            return;
        }

        const resolvedIssueDate = issueDate ? (issueDate.includes('T') ? issueDate : new Date(issueDate).toISOString()) : new Date().toISOString();

        if (editingInvoice) {
            if (onUpdateInvoice) {
                const nextInvNo = editingInvoice.invoiceNumber || (editingInvoice as any).invoice_number;
                const nextSubtotal = calculateSubtotal();
                const nextTax = calculateTax();
                const nextTotal = calculateTotal();
                onUpdateInvoice(editingInvoice.id, {
                    institutionId: selectedInstId,
                    institution_id: selectedInstId,
                    invoiceNumber: nextInvNo,
                    invoice_number: nextInvNo,
                    issueDate: resolvedIssueDate,
                    issue_date: resolvedIssueDate,
                    dueDate,
                    due_date: dueDate,
                    items,
                    subtotal: nextSubtotal,
                    taxRate: taxRate,
                    tax_rate: taxRate,
                    taxAmount: nextTax,
                    tax_amount: nextTax,
                    totalAmount: nextTotal,
                    total_amount: nextTotal,
                    status: documentType === 'quote' ? 'quote' : (editingInvoice.status === 'quote' ? 'pending' : editingInvoice.status)
                } as any);
            }
            setEditingInvoice(null);
        } else {
            onCreateInvoice(selectedInstId, items, calculateTotal(), dueDate, documentType === 'quote', resolvedIssueDate);
        }
        setIsCreating(false);
        setItems([{ description: 'Platform Subscription', quantity: 1, unitPrice: 0, amount: 0 }]);
        setSelectedInstId('');
        setIssueDate(new Date().toISOString().split('T')[0]);
        setDueDate('');
        setTaxRate(0);
        setDocumentType('invoice');
    };

    const handleUpdateStatus = async (invoiceId: string) => {
        const newStatus = statusUpdateValues[invoiceId];
        if (!newStatus || !onUpdateInvoiceStatus) return;
        setSavingStatus(invoiceId);
        try {
            await onUpdateInvoiceStatus(invoiceId, newStatus);
            setUpdatingStatusFor(null);
            setStatusUpdateValues(prev => { const n = { ...prev }; delete n[invoiceId]; return n; });
        } finally {
            setSavingStatus(null);
        }
    };

    const startRecordingPayment = (inv: Invoice) => {
        setRecordingPaymentFor(inv);
        
        const paidSoFar = receipts
            .filter(r => r.invoiceId === inv.id)
            .reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0);
        const remaining = Math.max(0, inv.totalAmount - paidSoFar);

        setPaymentAmount(remaining);
        setPaymentMethod('MPESA');
        setPaymentRef('');
        setPaymentDate(new Date().toISOString().split('T')[0]);
    };

    const handleRecordPaymentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!recordingPaymentFor) return;
        setIsSubmittingPayment(true);
        try {
            const rawPrefix = (companyDetails?.globalReceiptPrefix || 'RCT-').trim();
            const cleanPrefix = rawPrefix.endsWith('-') || rawPrefix.endsWith('/') ? rawPrefix : `${rawPrefix}-`;
            let receiptNumber = '';
            try {
                receiptNumber = await apiService.getNextDocumentNumber('superadmin', 'receipt');
            } catch (_) {}
            if (!receiptNumber) {
                const maxSeq = receipts.reduce((max, r: any) => {
                    const digits = parseInt(String(r.receiptNumber || r.receipt_number || '').replace(/\D/g, ''), 10);
                    return (!isNaN(digits) && digits > max && digits < 100000000) ? digits : max;
                }, 0);
                const startNum = Number(companyDetails?.globalReceiptNextNumber || 1001);
                const nextSeq = Math.max(startNum, maxSeq > 0 ? maxSeq + 1 : startNum);
                receiptNumber = `${cleanPrefix}${nextSeq}`;
            }

            const receipt = {
                id: `RCT_${Date.now()}`,
                receiptNumber: receiptNumber,
                receipt_number: receiptNumber,
                institutionId: recordingPaymentFor.institutionId,
                institution_id: recordingPaymentFor.institutionId,
                paymentDate: new Date(paymentDate).toISOString(),
                amountPaid: Number(paymentAmount),
                paidFor: `Platform Subscription Payment (Invoice ${recordingPaymentFor.invoiceNumber})`,
                paymentMethod: paymentMethod,
                relatedTransactionId: paymentRef,
                invoiceId: recordingPaymentFor.id
            };
            await apiService.saveModuleRecord('receipts', receipt);

            // Re-fetch receipts so status calculation is correct
            const updatedReceipts = await apiService.fetchModuleRecords<Receipt>('receipts');
            setReceipts(updatedReceipts || []);

            const paidSoFar = (updatedReceipts || [])
                .filter(r => r.invoiceId === recordingPaymentFor.id)
                .reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0);

            const nextStatus = paidSoFar >= recordingPaymentFor.totalAmount ? 'paid' : 'partial';

            if (onUpdateInvoiceStatus) {
                await onUpdateInvoiceStatus(recordingPaymentFor.id, nextStatus);
            } else {
                await apiService.saveModuleRecord('invoices', { ...recordingPaymentFor, status: nextStatus });
            }

            // Send payment confirmation receipt email to client
            const inst = institutions.find(i => i.id === recordingPaymentFor.institutionId);
            if (inst?.email) {
                const emailBody = `Dear Admin,\n\nThis is a confirmation that payment of KES ${Number(paymentAmount).toLocaleString()}.00 has been received and recorded for Invoice ${recordingPaymentFor.invoiceNumber}.\n\nReceipt Number: ${receipt.receiptNumber}\nPayment Date: ${new Date(paymentDate).toLocaleDateString()}\nPayment Method: ${paymentMethod}\nTransaction Reference: ${paymentRef}\n\nThank you for your business!\nThe ${companyDetails?.name || 'EduAi Network'} Team`;
                
                sendEmailNotification(
                    inst.email,
                    `Payment Confirmation & Receipt ${receipt.receiptNumber} - ${companyDetails?.name || 'EduAi Network'}`,
                    emailBody,
                    companyDetails?.emailConfig,
                    companyDetails?.name || 'EduAi Network'
                ).catch(err => console.error("Receipt email sending failed:", err));
            }

            alert(`Payment recorded successfully for Invoice ${recordingPaymentFor.invoiceNumber}`);
            setRecordingPaymentFor(null);
        } catch (err: any) {
            alert(err.message || 'Failed to record payment');
        } finally {
            setIsSubmittingPayment(false);
        }
    };

    const sortedInvoices = useMemo(() => {
        let filtered = filterStatus === 'all' ? invoices : invoices.filter(inv => inv.status === filterStatus);
        
        if (tenantSearchQuery.trim()) {
            const query = tenantSearchQuery.toLowerCase().trim();
            filtered = filtered.filter(inv => {
                const instName = institutionMap.get(inv.institutionId)?.name || '';
                const docNum = inv.invoiceNumber || '';
                return instName.toLowerCase().includes(query) || docNum.toLowerCase().includes(query);
            });
        }

        return [...filtered].sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime());
    }, [invoices, filterStatus, tenantSearchQuery, institutionMap]);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center flex-wrap gap-4">
                <div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">Tenant Invoicing</h3>
                    <p className="text-sm text-slate-500">Generate and manage subscription billing and statements for institutions.</p>
                </div>
                {activeTabView === 'invoices' && (
                    <button
                        onClick={() => setIsCreating(true)}
                        className="btn-primary flex items-center gap-2 h-11 px-6 shadow-lg shadow-indigo-100"
                    >
                        <PlusIcon className="w-5 h-5" /> New Document
                    </button>
                )}
            </div>

            {/* Sub-tab navigation */}
            <div className="flex bg-slate-100 dark:bg-slate-900/60 p-1.5 rounded-2xl w-fit">
                <button
                    onClick={() => setActiveTabView('invoices')}
                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeTabView === 'invoices'
                            ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                >
                    Invoices &amp; Quotes ({invoices.length})
                </button>
                <button
                    onClick={() => setActiveTabView('receipts')}
                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeTabView === 'receipts'
                            ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                >
                    Receipts &amp; Payments ({receipts.length})
                </button>
                <button
                    onClick={() => setActiveTabView('statements')}
                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        activeTabView === 'statements'
                            ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg'
                            : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                >
                    Tenant Statements
                </button>
            </div>

            {activeTabView === 'invoices' && (
                <>

            {/* Create Form */}
            {isCreating && (
                <div ref={formRef} className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700 animate-fade-in-up">
                    <div className="flex justify-between items-center mb-6 border-b border-slate-100 dark:border-slate-700 pb-4">
                        <div className="flex items-center gap-3">
                            {/* Invoice / Quote Toggle */}
                            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/60 rounded-xl p-1">
                                <button
                                    type="button"
                                    onClick={() => setDocumentType('invoice')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${documentType === 'invoice' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Invoice
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setDocumentType('quote')}
                                    className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${documentType === 'quote' ? 'bg-blue-500 text-white shadow' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    Quotation
                                </button>
                            </div>
                            <div className="flex items-center gap-3">
                                <h4 className={`font-black text-lg uppercase tracking-tight ${documentType === 'quote' ? 'text-blue-600' : 'text-indigo-600'}`}>
                                    {editingInvoice ? `Edit ${documentType === 'quote' ? 'Quotation' : 'Invoice'} ${editingInvoice.invoiceNumber}` : `New ${documentType === 'quote' ? 'Quotation' : 'Invoice'}`}
                                </h4>
                                {!editingInvoice && (
                                    <span className="text-[11px] font-mono font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2.5 py-0.5 rounded-lg border border-indigo-200/60 dark:border-indigo-800/60">
                                        Expected #{expectedDocNumber}
                                    </span>
                                )}
                            </div>
                        </div>
                        <button onClick={handleCancel} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors">
                            <XIcon className="w-5 h-5 text-slate-400" />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Bill To (Institution)</label>
                                <select
                                    value={selectedInstId}
                                    onChange={e => setSelectedInstId(e.target.value)}
                                    className="form-select w-full"
                                    required
                                >
                                    <option value="">-- Select Tenant --</option>
                                    {institutions.filter(inst => inst.institutionType !== 'Reseller').map(inst => (
                                        <option key={inst.id} value={inst.id}>{inst.name} ({inst.institutionCode})</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">
                                    {documentType === 'quote' ? 'Quotation Issue Date' : 'Invoice Issue Date'}
                                </label>
                                <input
                                    type="date"
                                    value={issueDate}
                                    onChange={e => setIssueDate(e.target.value)}
                                    className="form-input w-full"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">
                                    {documentType === 'quote' ? 'Quote Valid Until' : 'Payment Due Date'}
                                </label>
                                <input
                                    type="date"
                                    value={dueDate}
                                    onChange={e => setDueDate(e.target.value)}
                                    className="form-input w-full"
                                    required
                                />
                            </div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                            <div className="flex justify-between items-center mb-2 px-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Line Items</label>
                                <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Amount</span>
                            </div>
                            <div className="space-y-3">
                                {items.map((item, index) => (
                                    <div key={index} className="flex gap-3 items-start">
                                        <div className="flex-grow grid grid-cols-12 gap-3">
                                            <div className="col-span-6">
                                                <input type="text" placeholder="Description" value={item.description} onChange={e => handleItemChange(index, 'description', e.target.value)} className="form-input text-xs" required />
                                            </div>
                                            <div className="col-span-2">
                                                <input type="number" placeholder="Qty" value={item.quantity} onChange={e => handleItemChange(index, 'quantity', e.target.value)} className="form-input text-xs text-center" min="1" required />
                                            </div>
                                            <div className="col-span-4">
                                                <input type="number" placeholder="Unit Price" value={item.unitPrice} onChange={e => handleItemChange(index, 'unitPrice', e.target.value)} className="form-input text-xs" min="0" required />
                                            </div>
                                        </div>
                                        <div className="w-24 pt-2 text-right font-bold text-sm text-slate-700 dark:text-slate-200">
                                            {item.amount?.toLocaleString()}
                                        </div>
                                        <button type="button" onClick={() => removeItem(index)} className="p-2 text-slate-400 hover:text-red-500">
                                            <XIcon className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button type="button" onClick={addItem} className="mt-4 text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
                                <PlusIcon className="w-3 h-3" /> Add Line Item
                            </button>
                        </div>

                        {/* Tax Controls & Totals */}
                        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <label className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 tracking-widest">
                                    Tax / VAT Rate:
                                </label>
                                <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                                    {[0, 16, 18].map(r => (
                                        <button
                                            key={r}
                                            type="button"
                                            onClick={() => setTaxRate(r)}
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${taxRate === r ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-indigo-600'}`}
                                        >
                                            {r === 0 ? 'Exempt (0%)' : `${r}% VAT`}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-1">
                                    <input
                                        type="number"
                                        value={taxRate}
                                        onChange={e => setTaxRate(Math.max(0, parseFloat(e.target.value) || 0))}
                                        className="w-16 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs font-bold text-right outline-none dark:text-white"
                                        placeholder="0"
                                    />
                                    <span className="text-xs font-bold text-slate-400">%</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-6 text-xs font-bold">
                                <div className="text-slate-500">
                                    Subtotal: <span className="font-extrabold text-slate-800 dark:text-white">KES {calculateSubtotal().toLocaleString()}</span>
                                </div>
                                <div className="text-slate-500">
                                    Tax ({taxRate}%): <span className="font-extrabold text-indigo-600 dark:text-indigo-400">KES {calculateTax().toLocaleString()}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-between items-center pt-4 border-t border-slate-100 dark:border-slate-800">
                            <div>
                                <p className="text-xs text-slate-500">{documentType === 'quote' ? 'Total Quoted Amount' : 'Total Amount Due'}</p>
                                <p className="text-2xl font-black text-slate-900 dark:text-white">KES {calculateTotal()?.toLocaleString()}</p>
                            </div>
                            <div className="flex gap-3">
                                <button type="button" onClick={handleCancel} className="btn-secondary">Cancel</button>
                                <button type="submit" className={`${documentType === 'quote' ? 'bg-blue-600 hover:bg-blue-700' : 'btn-primary'} px-8 py-2 rounded-xl text-white text-sm font-bold transition-colors`}>
                                    {editingInvoice ? 'Save Changes' : `Generate ${documentType === 'quote' ? 'Quote' : 'Invoice'}`}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mr-2">Filter:</span>
                    {['all', ...STATUS_OPTIONS.map(s => s.value)].map(s => (
                        <button
                            key={s}
                            onClick={() => setFilterStatus(s)}
                            className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border ${filterStatus === s ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-400 hover:text-indigo-600'}`}
                        >
                            {s === 'all' ? 'All' : STATUS_OPTIONS.find(o => o.value === s)?.label || s}
                        </button>
                    ))}
                </div>

                <div className="relative min-w-[240px] max-w-xs">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </span>
                    <input
                        type="text"
                        placeholder="Search Tenant or Doc #..."
                        value={tenantSearchQuery}
                        onChange={e => setTenantSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-xl text-[10px] font-bold outline-none transition-all placeholder:text-slate-400"
                    />
                </div>
            </div>

            {/* Invoice Table */}
            <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                    <thead className="bg-slate-50 dark:bg-slate-900/50">
                        <tr>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Issue Date</th>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Doc #</th>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Institution</th>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Amount</th>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Due Date</th>
                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                            <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sortedInvoices.map(inv => {
                            const inst = institutionMap.get(inv.institutionId);
                            const isEditingStatus = updatingStatusFor === inv.id;
                            return (
                                <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300">
                                        {new Date(inv.issueDate).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                        {inv.invoiceNumber}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                            <BuildingOfficeIcon className="w-4 h-4 text-slate-400" />
                                            <span className="text-sm font-bold text-slate-800 dark:text-white">{inst?.name || 'Unknown'}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 dark:text-white">
                                        KES {inv.totalAmount?.toLocaleString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-medium text-slate-500">
                                        {new Date(inv.dueDate).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        {isEditingStatus ? (
                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={statusUpdateValues[inv.id] ?? inv.status}
                                                    onChange={e => setStatusUpdateValues(prev => ({ ...prev, [inv.id]: e.target.value }))}
                                                    className="form-select text-xs py-1 px-2 h-8 rounded-lg"
                                                >
                                                    {STATUS_OPTIONS.map(opt => (
                                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                    ))}
                                                </select>
                                                <button
                                                    onClick={() => handleUpdateStatus(inv.id)}
                                                    disabled={savingStatus === inv.id}
                                                    className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors disabled:opacity-50"
                                                    title="Save"
                                                >
                                                    <CheckCircleIcon className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => { setUpdatingStatusFor(null); setStatusUpdateValues(prev => { const n = { ...prev }; delete n[inv.id]; return n; }); }}
                                                    className="p-1 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                                                    title="Cancel"
                                                >
                                                    <XIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => { if (onUpdateInvoiceStatus) { setUpdatingStatusFor(inv.id); setStatusUpdateValues(prev => ({ ...prev, [inv.id]: inv.status })); } }}
                                                className={`${onUpdateInvoiceStatus ? 'cursor-pointer hover:opacity-80' : 'cursor-default'} transition-opacity`}
                                                title={onUpdateInvoiceStatus ? 'Click to update payment status' : ''}
                                            >
                                                <InvoiceStatusBadge status={inv.status} />
                                            </button>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right">
                                        <div className="flex justify-end gap-3">
                                            {inv.status !== 'paid' && (
                                                <button
                                                    onClick={() => startRecordingPayment(inv)}
                                                    className="text-slate-400 hover:text-emerald-600 transition-colors"
                                                    title="Record Payment"
                                                >
                                                    <BanknotesIcon className="w-5 h-5" />
                                                </button>
                                            )}
                                            {onUpdateInvoice && inv.status !== 'paid' && (
                                                <button
                                                    onClick={() => startEditing(inv)}
                                                    className="text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                                                    title={inv.status === 'quote' ? "Edit Quotation" : "Edit Invoice"}
                                                >
                                                    <PencilIcon className="w-5 h-5" />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => setPreviewInvoice(inv)}
                                                className="text-slate-400 hover:text-indigo-600 transition-colors"
                                                title="Preview on Screen"
                                            >
                                                <EyeIcon className="w-5 h-5" />
                                            </button>
                                            {inst && (
                                                <button
                                                    onClick={() => {
                                                        if (inv.status === 'quote') {
                                                            downloadQuotePdf(inv, inst, companyDetails, logoUrl, true);
                                                        } else {
                                                            downloadInvoicePdf(inv, inst, companyDetails, logoUrl, true);
                                                        }
                                                    }}
                                                    className="text-slate-400 hover:text-indigo-600 transition-colors"
                                                    title="Download PDF"
                                                >
                                                    <DocumentArrowDownIcon className="w-5 h-5" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                        {sortedInvoices.length === 0 && (
                            <tr>
                                <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                    No documents found
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
                </>
            )}

            {activeTabView === 'receipts' && (
                <div className="space-y-6 animate-fade-in">
                    {/* Top Summary Card */}
                    <div className="bg-slate-50 dark:bg-slate-900/40 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="space-y-1">
                            <h4 className="text-sm font-black uppercase tracking-widest text-slate-400">Tenant Receipts &amp; Payment Log</h4>
                            <p className="text-xs text-slate-500">Official log of cleared settlements, M-Pesa transactions, and bank receipts for institutions.</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                                Total Cleared: KES {receipts.reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0).toLocaleString()}
                            </span>
                        </div>
                    </div>

                    {/* Filter and Search */}
                    <div className="flex flex-col md:flex-row justify-between items-center gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                            <input
                                type="text"
                                placeholder="Search by receipt #, ref, tenant, or purpose..."
                                value={receiptSearchQuery}
                                onChange={e => setReceiptSearchQuery(e.target.value)}
                                className="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-indigo-600 dark:text-white w-full md:w-80"
                            />
                            <select
                                value={receiptMethodFilter}
                                onChange={e => setReceiptMethodFilter(e.target.value)}
                                className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-indigo-600 dark:text-white"
                            >
                                <option value="all">All Payment Channels</option>
                                <option value="MPESA">M-Pesa</option>
                                <option value="BANK">Bank Transfer</option>
                                <option value="CASH">Cash</option>
                                <option value="CARD">Card</option>
                                <option value="CHEQUE">Cheque</option>
                            </select>
                        </div>
                        <div className="text-xs text-slate-500 font-medium">
                            Showing <span className="font-bold text-slate-900 dark:text-white">{filteredReceipts.length}</span> of {receipts.length} receipts
                        </div>
                    </div>

                    {/* Receipts Table */}
                    <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Payment Date</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Receipt #</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Institution / Tenant</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Channel</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Ref / Code</th>
                                    <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Purpose</th>
                                    <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Amount Paid</th>
                                    <th className="px-6 py-4 text-center text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredReceipts.map(rec => {
                                    const inst = institutionMap.get(rec.institutionId || '');
                                    return (
                                        <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300">
                                                {rec.paymentDate ? new Date(rec.paymentDate).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                {rec.receiptNumber}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <BuildingOfficeIcon className="w-4 h-4 text-slate-400" />
                                                    <span className="text-sm font-bold text-slate-800 dark:text-white">{inst?.name || 'Platform Tenant'}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-700 dark:text-slate-300">
                                                {rec.paymentMethod}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-500">
                                                {rec.relatedTransactionId || '—'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                                                {rec.paidFor || 'Platform Subscription Billing'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">
                                                KES {Number(rec.amountPaid).toLocaleString()}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-center">
                                                <button
                                                    onClick={() => handleDownloadReceiptPdf(rec)}
                                                    className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1"
                                                    title="Download Official PDF Receipt"
                                                >
                                                    <DocumentArrowDownIcon className="w-4 h-4 text-emerald-600" />
                                                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">PDF</span>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredReceipts.length === 0 && (
                                    <tr>
                                        <td colSpan={8} className="px-6 py-12 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                            {receipts.length === 0 ? 'No tenant payment receipts recorded yet.' : 'No receipts match your search filters.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTabView === 'statements' && (
                <div className="space-y-6 animate-fade-in">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-50 dark:bg-slate-900/40 p-6 rounded-3xl border border-slate-100 dark:border-slate-800">
                        <div className="space-y-1">
                            <h4 className="text-sm font-black uppercase tracking-widest text-slate-450">Statement of Account</h4>
                            <p className="text-xs text-slate-500">View running ledgers and outstanding balances for each tenant.</p>
                        </div>
                        <div>
                            <select
                                value={selectedStatementInstId}
                                onChange={e => setSelectedStatementInstId(e.target.value)}
                                className="form-select w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-1 focus:ring-indigo-500 font-bold text-xs cursor-pointer text-slate-700 dark:text-slate-200"
                            >
                                <option value="">-- Select Tenant --</option>
                                {institutions.filter(inst => inst.institutionType !== 'Reseller').map(inst => (
                                    <option key={inst.id} value={inst.id}>{inst.name} ({inst.institutionCode})</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {selectedStatementInstId ? (
                        <>
                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in-up">
                                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-850">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Invoiced</span>
                                    <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-2 font-mono">
                                        KES {statementSummary.totalInvoiced.toLocaleString()}
                                    </p>
                                </div>
                                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-850">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Received</span>
                                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-2 font-mono">
                                        KES {statementSummary.totalPaid.toLocaleString()}
                                    </p>
                                </div>
                                <div className={`p-6 rounded-3xl border ${
                                    statementSummary.balance > 0 
                                        ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-100/50 dark:border-amber-900/20 text-amber-800 dark:text-amber-300'
                                        : 'bg-green-50/50 dark:bg-green-950/20 border-green-100/50 dark:border-green-900/20 text-green-800 dark:text-green-300'
                                }`}>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Outstanding Balance</span>
                                    <p className="text-2xl font-black mt-2 font-mono">
                                        KES {statementSummary.balance.toLocaleString()}
                                    </p>
                                </div>
                            </div>

                            {/* Ledger Table */}
                            <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700 animate-fade-in-up">
                                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                    <thead className="bg-slate-50 dark:bg-slate-900/50">
                                        <tr>
                                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Type</th>
                                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Reference</th>
                                            <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Description</th>
                                            <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Debit (Inv)</th>
                                            <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Credit (Paid)</th>
                                            <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Balance</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {statementLedger.map((row, idx) => (
                                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                                <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300">
                                                    {new Date(row.date).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-xs font-bold">
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-black tracking-wider ${
                                                        row.type === 'Invoice' 
                                                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300'
                                                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                                                    }`}>
                                                        {row.type}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                                                    {row.reference}
                                                </td>
                                                <td className="px-6 py-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                                                    {row.description}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                                    {row.debit > 0 ? `KES ${row.debit.toLocaleString()}` : '—'}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                    {row.credit > 0 ? `KES ${row.credit.toLocaleString()}` : '—'}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-mono font-bold text-slate-900 dark:text-white">
                                                    KES {row.runningBalance.toLocaleString()}
                                                </td>
                                            </tr>
                                        ))}
                                        {statementLedger.length === 0 && (
                                            <tr>
                                                <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                                    No transactions recorded for this tenant.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Official Statement Sign-Off & Digital Stamp */}
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        Issued By Accounts Department
                                    </p>
                                    <p className="text-sm font-black text-slate-900 dark:text-white uppercase">
                                        {companyDetails?.name || 'EduAlloc AI Ltd'}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Official Statement Verification · {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </p>
                                </div>
                                <div className="flex flex-col items-center self-center sm:self-end">
                                    <KenyanOfficialStamp
                                        institution={issuerCompanyInstitution}
                                        config={companyDetails?.letterheadConfig?.stampConfig || {
                                            mode: (companyDetails?.letterheadConfig?.stampImageUrl || companyDetails?.stampUrl) ? 'uploaded' : 'system_generated',
                                            shape: 'circle',
                                            inkColor: '#0047AB',
                                            daterColor: '#DC2626',
                                            stampImageUrl: companyDetails?.letterheadConfig?.stampImageUrl || companyDetails?.stampUrl || null,
                                            department: 'ACCOUNTS & STATEMENTS',
                                            showStars: true,
                                            showDate: true,
                                            showSignatureLine: true,
                                        }}
                                        departmentOverride={companyDetails?.letterheadConfig?.stampConfig?.department || 'ACCOUNTS & STATEMENTS'}
                                        size={130}
                                        showDate={true}
                                    />
                                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 mt-1">
                                        Official Digital Stamp
                                    </span>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-20 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[2.5rem] bg-slate-50 dark:bg-slate-900/10">
                            <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">Select a tenant from the dropdown above to view the financial statement.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Preview Modal */}
            {previewInvoice && createPortal((() => {
                const inst = institutionMap.get(previewInvoice.institutionId);
                const isQuote = previewInvoice.status === 'quote';
                return (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
                        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-700 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in-up">
                            
                            {/* Modal Header */}
                            <div className="flex justify-between items-center px-8 py-5 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
                                <h4 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Document Viewer — {isQuote ? 'Quotation' : 'Invoice'}
                                </h4>
                                <div className="flex items-center gap-3">
                                    {onUpdateInvoice && previewInvoice.status !== 'paid' && (
                                        <button
                                            onClick={() => {
                                                const target = previewInvoice;
                                                setPreviewInvoice(null);
                                                startEditing(target);
                                            }}
                                            className="btn-secondary py-1.5 px-4 text-xs flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 font-bold"
                                            title={isQuote ? "Edit Quotation Details & Issue Date" : "Edit Invoice Details & Issue Date"}
                                        >
                                            <PencilIcon className="w-4 h-4" /> {isQuote ? 'Edit Quotation' : 'Edit Invoice'}
                                        </button>
                                    )}
                                    {inst && (
                                        <button
                                            onClick={() => {
                                                if (previewInvoice.status === 'quote') {
                                                    downloadQuotePdf(previewInvoice, inst, companyDetails, logoUrl, true);
                                                } else {
                                                    downloadInvoicePdf(previewInvoice, inst, companyDetails, logoUrl, true);
                                                }
                                            }}
                                            className="btn-secondary py-1.5 px-4 text-xs flex items-center gap-1.5"
                                            title="Download PDF"
                                        >
                                            <DocumentArrowDownIcon className="w-4 h-4" /> Download PDF
                                        </button>
                                    )}
                                    <button 
                                        onClick={() => setPreviewInvoice(null)} 
                                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
                                    >
                                        <XIcon className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                                    </button>
                                </div>
                            </div>

                            {/* Modal Body / Document Sheet */}
                            <div className="flex-grow p-8 overflow-y-auto bg-slate-50 dark:bg-slate-900/20">
                                <div className="bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 rounded-3xl p-8 md:p-12 shadow-sm space-y-8 font-sans max-w-3xl mx-auto">
                                    
                                    {/* Document Header */}
                                    <div className="flex justify-between items-start flex-wrap gap-6 border-b border-slate-100 dark:border-slate-700 pb-8">
                                        <div className="space-y-3">
                                            {logoUrl ? (
                                                <img src={logoUrl} alt="Logo" className="h-16 w-auto object-contain" />
                                            ) : (
                                                <div className="h-12 w-12 bg-indigo-100 dark:bg-indigo-900/40 rounded-xl flex items-center justify-center font-black text-indigo-600 dark:text-indigo-400 text-lg">
                                                    EA
                                                </div>
                                            )}
                                            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                                                <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">{companyDetails?.name || 'EduAlloc AI Ltd'}</p>
                                                <p>{companyDetails?.address || 'Nairobi, Kenya'}</p>
                                                <p>Email: {companyDetails?.email || 'billing@edualloc.co.ke'}</p>
                                                <p>Phone: {companyDetails?.phone || '+254 700 000 000'}</p>
                                                {companyDetails?.website && <p>Web: {companyDetails.website}</p>}
                                            </div>
                                        </div>
                                        
                                        <div className="text-right space-y-2">
                                            <h2 className={`text-2xl font-black uppercase tracking-tight ${isQuote ? 'text-blue-600 dark:text-blue-400' : 'text-indigo-600 dark:text-indigo-400'}`}>
                                                {isQuote ? 'Pro-Forma Quotation' : 'Invoice'}
                                            </h2>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                                                <p><span className="font-bold text-slate-700 dark:text-slate-300">Doc Number:</span> {previewInvoice.invoiceNumber}</p>
                                                <p><span className="font-bold text-slate-700 dark:text-slate-300">Issue Date:</span> {(() => {
                                                    const raw = previewInvoice.issueDate || (previewInvoice as any).issue_date || (previewInvoice as any).createdAt;
                                                    return raw ? new Date(raw).toLocaleDateString() : 'N/A';
                                                })()}</p>
                                                <p><span className="font-bold text-slate-700 dark:text-slate-300">{isQuote ? 'Valid Until:' : 'Due Date:'}</span> {(() => {
                                                    const raw = previewInvoice.dueDate || (previewInvoice as any).due_date;
                                                    return raw ? new Date(raw).toLocaleDateString() : 'N/A';
                                                })()}</p>
                                                <div className="pt-1.5">
                                                    <InvoiceStatusBadge status={previewInvoice.status} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bill To */}
                                    <div className="space-y-2">
                                        <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">Bill To (Client)</h5>
                                        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 bg-slate-50 dark:bg-slate-900/30 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                                            <p className="font-black text-sm text-slate-800 dark:text-white">{inst?.name || 'Unknown Institution'}</p>
                                            <p><span className="font-semibold text-slate-400">Code:</span> {inst?.institutionCode || 'N/A'}</p>
                                            {inst?.email && <p><span className="font-semibold text-slate-400">Email:</span> {inst.email}</p>}
                                            {inst?.phoneNumber && <p><span className="font-semibold text-slate-400">Phone:</span> {inst.phoneNumber}</p>}
                                        </div>
                                    </div>

                                    {/* Line Items Table */}
                                    <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                                        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                                <tr>
                                                    <th className="px-5 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Description</th>
                                                    <th className="px-5 py-3 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest w-20">Qty</th>
                                                    <th className="px-5 py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest w-36">Unit Price</th>
                                                    <th className="px-5 py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest w-36">Total (KES)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {(() => {
                                                    const itemsList = Array.isArray(previewInvoice.items)
                                                        ? previewInvoice.items
                                                        : (typeof previewInvoice.items === 'string'
                                                            ? JSON.parse(previewInvoice.items)
                                                            : []);
                                                    return itemsList.map((item: any, idx: number) => (
                                                        <tr key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                                                            <td className="px-5 py-3 font-semibold text-slate-800 dark:text-white">{item.description}</td>
                                                            <td className="px-5 py-3 text-center font-mono">{item.quantity}</td>
                                                            <td className="px-5 py-3 text-right font-mono">
                                                                {(() => {
                                                                    const qty = Number(item.quantity) || 1;
                                                                    const amt = Number(item.amount);
                                                                    let uPrice = Number(item.unitPrice ?? item.unit_price ?? item.rate ?? item.price);
                                                                    if (isNaN(uPrice) || uPrice <= 0) {
                                                                        uPrice = (!isNaN(amt) && qty > 0) ? (amt / qty) : 0;
                                                                    }
                                                                    return uPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                                                })()}
                                                            </td>
                                                            <td className="px-5 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                                                                {(() => {
                                                                    const qty = Number(item.quantity) || 1;
                                                                    const amt = Number(item.amount);
                                                                    let uPrice = Number(item.unitPrice ?? item.unit_price ?? item.rate ?? item.price);
                                                                    if (isNaN(uPrice) || uPrice <= 0) {
                                                                        uPrice = (!isNaN(amt) && qty > 0) ? (amt / qty) : 0;
                                                                    }
                                                                    const finalAmt = (!isNaN(amt) && amt > 0) ? amt : (qty * uPrice);
                                                                    return finalAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                                                })()}
                                                            </td>
                                                        </tr>
                                                    ));
                                                })()}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Total Block */}
                                    <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                                        <div className="w-80 space-y-2 text-right">
                                            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                                                <span>Subtotal</span>
                                                <span className="font-mono">KES {previewInvoice.totalAmount?.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                                                <span>Tax / VAT (0%)</span>
                                                <span className="font-mono">KES 0</span>
                                            </div>
                                            <div className="flex justify-between text-lg font-black text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                                                <span>Total Amount</span>
                                                <span className="font-mono text-indigo-600 dark:text-indigo-400">KES {previewInvoice.totalAmount?.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Payment Notes */}
                                    <div className="border-t border-slate-100 dark:border-slate-700 pt-8 space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                                        <h6 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-widest text-[9px]">Payment Instructions:</h6>
                                        <p>Please pay via MPESA Paybill 400222 (Co-operative Bank), Account Name: "EduAlloc AI Limited". Or transfer directly to KCB Bank, Account Number: 1234567890, Branch: Nairobi Plaza.</p>
                                        <p className="italic">For billing disputes or support, contact billing@edualloc.co.ke.</p>
                                    </div>

                                    {/* Official Digital Stamp & Authorized Signatory */}
                                    <div className="border-t border-slate-100 dark:border-slate-700 pt-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                Electronic Verification
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                Official {companyDetails?.name || 'EduAlloc AI Ltd'} digital stamp &amp; authorized billing verification.
                                            </p>
                                        </div>
                                        <div className="flex flex-col items-center self-center sm:self-end">
                                            <KenyanOfficialStamp
                                                institution={issuerCompanyInstitution}
                                                config={companyDetails?.letterheadConfig?.stampConfig || {
                                                    mode: (companyDetails?.letterheadConfig?.stampImageUrl || companyDetails?.stampUrl) ? 'uploaded' : 'system_generated',
                                                    shape: 'circle',
                                                    inkColor: '#0047AB',
                                                    daterColor: '#DC2626',
                                                    stampImageUrl: companyDetails?.letterheadConfig?.stampImageUrl || companyDetails?.stampUrl || null,
                                                    department: isQuote ? 'ESTIMATES & QUOTES' : 'FINANCE & BILLING',
                                                    showStars: true,
                                                    showDate: true,
                                                    showSignatureLine: true,
                                                }}
                                                departmentOverride={
                                                    companyDetails?.letterheadConfig?.stampConfig?.department ||
                                                    (isQuote ? 'ESTIMATES & QUOTES' : 'FINANCE & BILLING')
                                                }
                                                date={previewInvoice.issueDate || (previewInvoice as any).issue_date || (previewInvoice as any).createdAt}
                                                size={135}
                                                showDate={true}
                                            />
                                            <div className="w-40 border-t border-slate-400 mt-1 pt-1 text-center">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                    Authorized Signature &amp; Stamp
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="px-8 py-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 flex justify-end">
                                <button 
                                    onClick={() => setPreviewInvoice(null)} 
                                    className="btn-secondary px-6"
                                >
                                    Close Preview
                                </button>
                            </div>

                        </div>
                    </div>
                );
            })(), document.body)}

            {/* Record Payment Modal */}
            {recordingPaymentFor && createPortal(
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-700 w-full max-w-md flex flex-col overflow-hidden animate-fade-in-up">
                        <div className="flex justify-between items-center px-8 py-5 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
                            <h4 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Record Payment
                            </h4>
                            <button 
                                onClick={() => setRecordingPaymentFor(null)} 
                                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"
                            >
                                <XIcon className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                            </button>
                        </div>

                        <form onSubmit={handleRecordPaymentSubmit} className="p-8 space-y-5">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Invoice Number</label>
                                <input 
                                    type="text" 
                                    value={recordingPaymentFor.invoiceNumber} 
                                    className="form-input w-full bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed font-bold" 
                                    disabled 
                                />
                                {(() => {
                                    const paidSoFar = receipts
                                        .filter(r => r.invoiceId === recordingPaymentFor.id)
                                        .reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0);
                                    const remaining = Math.max(0, recordingPaymentFor.totalAmount - paidSoFar);
                                    return (
                                        <>
                                            <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 text-xs mt-4">
                                                <div>
                                                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Invoice Total</span>
                                                    <p className="font-bold text-slate-800 dark:text-slate-200 mt-1">KES {recordingPaymentFor.totalAmount.toLocaleString()}</p>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Paid So Far</span>
                                                    <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-1">KES {paidSoFar.toLocaleString()}</p>
                                                </div>
                                            </div>

                                            <div className="mt-4">
                                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Amount Paid (KES)</label>
                                                <input 
                                                    type="number" 
                                                    value={paymentAmount} 
                                                    onChange={e => setPaymentAmount(Number(e.target.value))}
                                                    className="form-input w-full font-black text-indigo-600 dark:text-indigo-400" 
                                                    required 
                                                    min="1"
                                                />
                                                <p className="text-[10px] text-slate-400 mt-1 font-bold">
                                                    Remaining balance to pay: <span className="text-indigo-600 dark:text-indigo-400">KES {remaining.toLocaleString()}</span>
                                                </p>
                                            </div>
                                        </>
                                    );
                                })()}
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Payment Method</label>
                                    <select
                                        value={paymentMethod}
                                        onChange={e => setPaymentMethod(e.target.value)}
                                        className="form-select w-full"
                                        required
                                    >
                                        <option value="MPESA">MPESA</option>
                                        <option value="Equity Bank">Equity Bank</option>
                                        <option value="I&M Bank">I&amp;M Bank</option>
                                        <option value="KCB Bank">KCB Bank</option>
                                        <option value="NCBA Bank">NCBA Bank</option>
                                        <option value="Bank Transfer">Bank Transfer</option>
                                        <option value="Cash">Cash</option>
                                        <option value="Cheque">Cheque</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Payment Date</label>
                                    <input 
                                        type="date" 
                                        value={paymentDate} 
                                        onChange={e => setPaymentDate(e.target.value)}
                                        className="form-input w-full" 
                                        required 
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Transaction Reference / Code</label>
                                <input 
                                    type="text" 
                                    placeholder="e.g. RGX1234567" 
                                    value={paymentRef} 
                                    onChange={e => setPaymentRef(e.target.value)}
                                    className="form-input w-full font-mono uppercase" 
                                    required 
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <button type="button" onClick={() => setRecordingPaymentFor(null)} className="btn-secondary">Cancel</button>
                                <button 
                                    type="submit" 
                                    disabled={isSubmittingPayment}
                                    className="btn-primary px-8 py-2 rounded-xl text-white text-sm font-bold transition-colors disabled:opacity-50 flex items-center gap-2"
                                >
                                    {isSubmittingPayment ? 'Saving...' : 'Record Payment'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
