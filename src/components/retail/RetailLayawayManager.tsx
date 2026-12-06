import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    RetailCustomer,
    RetailInventoryItem,
    RetailLayawayItem,
    RetailLayawayPayment,
    RetailLayawayPlan,
    RetailLayawayStatus,
    RetailStore,
    User
} from '../../types';
import { apiService } from '../../services/apiService';
import {
    applyLayawayInstallment,
    canHandOverLayawayPlan,
    computeLayawayCommissions,
    computeLayawayProgress,
    computeLayawayStockDelta,
    generateLayawayPlanNumber,
    normalizeLayawayPayment,
    normalizeLayawayPlan,
    parseLayawayNum
} from '../../utils/retailLayawayUtils';

import { ClockIcon } from '../icons/ClockIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { ArrowPathIcon } from '../icons/ArrowPathIcon';
import { MagnifyingGlassIcon } from '../icons/MagnifyingGlassIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { BanknotesIcon } from '../icons/BanknotesIcon';
import { LockClosedIcon } from '../icons/LockClosedIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
import { XIcon } from '../icons/XIcon';
import { XCircleIcon } from '../icons/XCircleIcon';
import { ArchiveBoxIcon } from '../icons/ArchiveBoxIcon';
import { ChatBubbleBottomCenterTextIcon } from '../icons/ChatBubbleBottomCenterTextIcon';
import { DocumentTextIcon } from '../icons/DocumentTextIcon';
import { ShieldCheckIcon } from '../icons/ShieldCheckIcon';
import { UserIcon } from '../icons/UserIcon';

interface RetailLayawayManagerProps {
    institutionId: string;
    currentUser: User;
    currentInstitution?: any;
    inventory?: RetailInventoryItem[];
    retailStores?: RetailStore[];
}

type StatusFilter = 'all' | 'active' | 'ready_for_pickup' | 'handed_over' | 'cancelled';

const PAYMENT_METHODS = [
    { value: 'mpesa', label: 'M-Pesa' },
    { value: 'cash', label: 'Cash' },
    { value: 'bank', label: 'Bank Transfer' },
    { value: 'card', label: 'Card' }
];

const FREQUENCIES: Array<{ value: RetailLayawayPlan['installmentFrequency']; label: string }> = [
    { value: 'flexible', label: 'Flexible Schedule' },
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'biweekly', label: 'Bi-Weekly' },
    { value: 'monthly', label: 'Monthly' }
];

const QUICK_DEPOSIT_PERCENTS = [10, 20, 30, 50];

const STATUS_META: Record<RetailLayawayStatus, { label: string; badgeClass: string }> = {
    active: {
        label: 'Paying Installments',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/50'
    },
    ready_for_pickup: {
        label: 'Ready for Pickup',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/50'
    },
    handed_over: {
        label: 'Handed Over',
        badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-700/50'
    },
    cancelled: {
        label: 'Cancelled',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
    },
    refunded: {
        label: 'Refunded',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700/50'
    },
    forfeited: {
        label: 'Forfeited',
        badgeClass: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-700/50'
    }
};

const formatKes = (val: number) => `KES ${Math.round(parseLayawayNum(val, 0) * 100 / 100).toLocaleString()}`;

const lastNineDigits = (phone?: string) => String(phone || '').replace(/\D/g, '').slice(-9);

const createUniqueId = (prefix: string) =>
    `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

export const RetailLayawayManager: React.FC<RetailLayawayManagerProps> = ({
    institutionId,
    currentUser,
    currentInstitution,
    inventory: propInventory = [],
    retailStores = []
}) => {
    const [plans, setPlans] = useState<RetailLayawayPlan[]>([]);
    const [payments, setPayments] = useState<RetailLayawayPayment[]>([]);
    const [liveInventory, setLiveInventory] = useState<RetailInventoryItem[]>(propInventory);
    const [customers, setCustomers] = useState<RetailCustomer[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Modals state
    const [showNewModal, setShowNewModal] = useState(false);
    const [installmentTarget, setInstallmentTarget] = useState<RetailLayawayPlan | null>(null);
    const [handoverTarget, setHandoverTarget] = useState<RetailLayawayPlan | null>(null);
    const [historyTarget, setHistoryTarget] = useState<RetailLayawayPlan | null>(null);
    const [cancelTarget, setCancelTarget] = useState<RetailLayawayPlan | null>(null);
    const [certificatePlan, setCertificatePlan] = useState<RetailLayawayPlan | null>(null);

    // New Plan form state
    const [draftItems, setDraftItems] = useState<RetailLayawayItem[]>([]);
    const [selectedCatalogItemId, setSelectedCatalogItemId] = useState('');
    const [selectedCatalogQty, setSelectedCatalogQty] = useState(1);
    const [draftCustomerName, setDraftCustomerName] = useState('');
    const [draftCustomerPhone, setDraftCustomerPhone] = useState('');
    const [draftCustomerEmail, setDraftCustomerEmail] = useState('');
    const [draftDepositAmount, setDraftDepositAmount] = useState('');
    const [draftPaymentMethod, setDraftPaymentMethod] = useState('mpesa');
    const [draftReferenceCode, setDraftReferenceCode] = useState('');
    const [draftFrequency, setDraftFrequency] = useState<RetailLayawayPlan['installmentFrequency']>('flexible');
    const [draftTargetDate, setDraftTargetDate] = useState('');
    const [draftStoreId, setDraftStoreId] = useState(retailStores[0]?.id || currentUser?.departmentId || '');
    const [draftNotes, setDraftNotes] = useState('');

    // Record Installment form state
    const [instAmount, setInstAmount] = useState('');
    const [instMethod, setInstMethod] = useState('mpesa');
    const [instRef, setInstRef] = useState('');
    const [instNotes, setInstNotes] = useState('');

    // Handover form state
    const [handoverReceiver, setHandoverReceiver] = useState('');
    const [handoverNotes, setHandoverNotes] = useState('');
    const [handoverSerials, setHandoverSerials] = useState<Record<number, string>>({});

    // Cancel / Refund / Forfeit form state
    const [cancelOutcome, setCancelOutcome] = useState<'cancelled' | 'refunded' | 'forfeited'>('refunded');
    const [cancelRefundAmount, setCancelRefundAmount] = useState('0');
    const [cancelReason, setCancelReason] = useState('');

    const showToast = useCallback((type: 'success' | 'error', message: string) => {
        setToast({ type, message });
        setTimeout(() => setToast(prev => (prev?.message === message ? null : prev)), 4500);
    }, []);

    const sendBestEffortSms = useCallback(
        async (phone: string | undefined, message: string) => {
            const clean = String(phone || '').trim();
            if (!clean) return;
            try {
                await apiService.sendSms(clean, message, undefined, 1, institutionId);
            } catch (err) {
                console.warn('[RetailLayawayManager] SMS dispatch failed (non-fatal):', err);
            }
        },
        [institutionId]
    );

    const loadData = useCallback(async () => {
        if (!institutionId) return;
        setIsLoading(true);
        try {
            const [rawPlans, rawPayments, rawInventory, rawCustomers] = await Promise.all([
                apiService.fetchModuleRecords<any>('retail_layaway_plans', institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('retail_layaway_payments', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailCustomer>('retail_customers', institutionId).catch(() => [])
            ]);

            const normalizedPlans = (rawPlans || [])
                .map(normalizeLayawayPlan)
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            const normalizedPayments = (rawPayments || [])
                .map(normalizeLayawayPayment)
                .sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime());

            setPlans(normalizedPlans);
            setPayments(normalizedPayments);
            setCustomers(rawCustomers || []);

            if (rawInventory && rawInventory.length > 0) {
                setLiveInventory(rawInventory);
            } else if (propInventory.length > 0) {
                setLiveInventory(propInventory);
            }
        } catch (err) {
            console.error('[RetailLayawayManager] Load failed:', err);
            showToast('error', 'Failed to load installment plans.');
        } finally {
            setIsLoading(false);
        }
    }, [institutionId, propInventory, showToast]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        if (propInventory.length > 0 && liveInventory.length === 0) {
            setLiveInventory(propInventory);
        }
    }, [propInventory, liveInventory.length]);

    /** Applies reserve (-qty) or restock (+qty) deltas against live inventory items. */
    const applyInventoryStockDeltas = useCallback(
        async (items: RetailLayawayItem[], mode: 'reserve' | 'restock') => {
            const deltas = computeLayawayStockDelta(items, mode);
            if (deltas.size === 0) return;

            const latestInv = await apiService
                .fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId)
                .catch(() => liveInventory);
            const pool = latestInv && latestInv.length > 0 ? latestInv : liveInventory;
            const nowIso = new Date().toISOString();

            const updates: RetailInventoryItem[] = [];
            for (const [itemId, delta] of deltas.entries()) {
                const match = pool.find(i => i.id === itemId);
                if (!match) continue;
                const currentQty = parseLayawayNum(match.quantity, 0);
                const nextQty = Math.max(0, currentQty + delta);
                const updated: RetailInventoryItem = { ...match, quantity: nextQty };
                updates.push(updated);
                await apiService
                    .saveModuleRecord('retail_inventory_items', {
                        ...updated,
                        lastUpdated: nowIso
                    } as any)
                    .catch(err => console.warn('[RetailLayawayManager] Inventory sync failed:', itemId, err));
            }

            if (updates.length > 0) {
                setLiveInventory(prev =>
                    prev.map(it => updates.find(u => u.id === it.id) || it)
                );
            }
        },
        [institutionId, liveInventory]
    );

    const kpis = useMemo(() => {
        const activePlans = plans.filter(p => p.status === 'active');
        const readyPlans = plans.filter(p => p.status === 'ready_for_pickup');
        const totalCollected = plans
            .filter(p => p.status !== 'refunded')
            .reduce((sum, p) => sum + parseLayawayNum(p.amountPaid, 0), 0);
        const outstandingBalance = activePlans.reduce(
            (sum, p) => sum + parseLayawayNum(p.balanceRemaining, 0),
            0
        );
        return {
            activeCount: activePlans.length,
            readyCount: readyPlans.length,
            totalCollected,
            outstandingBalance
        };
    }, [plans]);

    const filteredPlans = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return plans.filter(p => {
            if (statusFilter === 'cancelled') {
                if (p.status !== 'cancelled' && p.status !== 'refunded' && p.status !== 'forfeited') {
                    return false;
                }
            } else if (statusFilter !== 'all' && p.status !== statusFilter) {
                return false;
            }

            if (!q) return true;
            const itemMatch = p.items.some(it => it.name.toLowerCase().includes(q));
            return (
                p.planNumber.toLowerCase().includes(q) ||
                p.customerName.toLowerCase().includes(q) ||
                p.customerPhone.toLowerCase().includes(q) ||
                itemMatch
            );
        });
    }, [plans, statusFilter, searchTerm]);

    const paymentsByPlan = useMemo(() => {
        const map = new Map<string, RetailLayawayPayment[]>();
        payments.forEach(pay => {
            const list = map.get(pay.planId) || [];
            list.push(pay);
            map.set(pay.planId, list);
        });
        return map;
    }, [payments]);

    const draftTotal = useMemo(
        () => draftItems.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0),
        [draftItems]
    );

    const openNewPlanModal = () => {
        setDraftItems([]);
        setSelectedCatalogItemId('');
        setSelectedCatalogQty(1);
        setDraftCustomerName('');
        setDraftCustomerPhone('');
        setDraftCustomerEmail('');
        setDraftDepositAmount('');
        setDraftPaymentMethod('mpesa');
        setDraftReferenceCode('');
        setDraftFrequency('flexible');
        setDraftTargetDate('');
        setDraftNotes('');
        setDraftStoreId(retailStores[0]?.id || currentUser?.departmentId || '');
        setShowNewModal(true);
    };

    const handleAddCatalogItemToDraft = () => {
        const item = liveInventory.find(i => i.id === selectedCatalogItemId);
        if (!item) return;
        const qty = Math.max(1, Math.floor(selectedCatalogQty || 1));
        const unitPrice = parseLayawayNum(item.srpPrice || item.unitPrice || item.basePrice, 0);
        const existingIdx = draftItems.findIndex(d => d.itemId === item.id);
        const alreadyQty = existingIdx >= 0 ? draftItems[existingIdx].quantity : 0;

        if (parseLayawayNum(item.quantity, 0) < alreadyQty + qty) {
            showToast('error', `Only ${item.quantity} ${item.unit || 'units'} available in stock for ${item.name}.`);
            return;
        }

        const nextItems = [...draftItems];
        if (existingIdx >= 0) {
            nextItems[existingIdx] = {
                ...nextItems[existingIdx],
                quantity: nextItems[existingIdx].quantity + qty
            };
        } else {
            nextItems.push({
                itemId: item.id,
                name: item.name,
                quantity: qty,
                unitPrice,
                basePrice: parseLayawayNum(item.basePrice ?? item.costPrice, unitPrice)
            });
        }

        setDraftItems(nextItems);
        const nextTotal = nextItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
        if (!draftDepositAmount) {
            setDraftDepositAmount(String(Math.round(nextTotal * 0.2)));
        }
        setSelectedCatalogQty(1);
    };

    const handleCreateNewPlan = async (e: React.FormEvent) => {
        e.preventDefault();
        if (draftItems.length === 0) {
            showToast('error', 'Select at least one product to reserve under this layaway plan.');
            return;
        }
        if (!draftCustomerName.trim() || !draftCustomerPhone.trim()) {
            showToast('error', 'Customer name and phone number are required.');
            return;
        }

        const totalAmount = Math.round(draftTotal * 100) / 100;
        const deposit = Math.max(0, parseLayawayNum(draftDepositAmount, 0));
        if (deposit > totalAmount) {
            showToast('error', 'Initial deposit cannot exceed the total plan amount.');
            return;
        }

        // Verify live stock availability before reserving
        for (const dItem of draftItems) {
            const invItem = liveInventory.find(i => i.id === dItem.itemId);
            if (invItem && parseLayawayNum(invItem.quantity, 0) < dItem.quantity) {
                showToast('error', `Insufficient stock for ${dItem.name}. Available: ${invItem.quantity}.`);
                return;
            }
        }

        setIsSaving(true);
        try {
            const nowIso = new Date().toISOString();
            const phoneDigits = lastNineDigits(draftCustomerPhone);
            let customerRecord = customers.find(
                c => phoneDigits && lastNineDigits(c.phoneNumber || c.phone_number) === phoneDigits
            );

            if (!customerRecord) {
                const newCustomer: RetailCustomer = {
                    id: createUniqueId('rcust'),
                    institutionId,
                    name: draftCustomerName.trim(),
                    phoneNumber: draftCustomerPhone.trim(),
                    phone_number: draftCustomerPhone.trim(),
                    email: draftCustomerEmail.trim() || undefined,
                    loyaltyPoints: 0,
                    totalSpent: 0,
                    createdAt: nowIso,
                    updatedAt: nowIso
                };
                await apiService.saveModuleRecord('retail_customers', newCustomer as any);
                customerRecord = newCustomer;
                setCustomers(prev => [newCustomer, ...prev]);
            }

            const planId = createUniqueId('rlp');
            const planNumber = generateLayawayPlanNumber(plans.length);
            const balanceRemaining = Math.max(0, Math.round((totalAmount - deposit) * 100) / 100);
            const status: RetailLayawayStatus = balanceRemaining <= 0 && totalAmount > 0 ? 'ready_for_pickup' : 'active';
            const minDepositPercent = totalAmount > 0 ? Math.round((deposit / totalAmount) * 100) : 0;

            const newPlan = normalizeLayawayPlan({
                id: planId,
                institutionId,
                storeId: draftStoreId || undefined,
                planNumber,
                customerId: customerRecord?.id || null,
                customerName: draftCustomerName.trim(),
                customerPhone: draftCustomerPhone.trim(),
                customerEmail: draftCustomerEmail.trim() || undefined,
                agentId: currentUser?.id,
                items: draftItems,
                totalAmount,
                depositAmount: deposit,
                minDepositPercent,
                amountPaid: deposit,
                balanceRemaining,
                installmentFrequency: draftFrequency,
                targetCompletionDate: draftTargetDate || undefined,
                status,
                stockReserved: true,
                stockRestocked: false,
                notes: draftNotes.trim() || undefined,
                createdAt: nowIso,
                updatedAt: nowIso
            });

            await apiService.saveModuleRecord('retail_layaway_plans', newPlan as any);

            if (deposit > 0) {
                const initialPayment = normalizeLayawayPayment({
                    id: createUniqueId('rlpay'),
                    institutionId,
                    planId,
                    planNumber,
                    amount: deposit,
                    paymentMethod: draftPaymentMethod,
                    referenceCode: draftReferenceCode.trim() || undefined,
                    balanceAfter: balanceRemaining,
                    recordedBy: currentUser?.id,
                    recordedByName: currentUser?.name,
                    paidAt: nowIso,
                    notes: 'Initial layaway deposit',
                    createdAt: nowIso
                });
                await apiService.saveModuleRecord('retail_layaway_payments', initialPayment as any);
                setPayments(prev => [initialPayment, ...prev]);
            }

            // Immediately reserve/deduct stock from inventory
            await applyInventoryStockDeltas(draftItems, 'reserve');

            setPlans(prev => [newPlan, ...prev]);
            setShowNewModal(false);

            const shopName = currentInstitution?.name || 'our store';
            const itemSummary = draftItems.map(i => `${i.name} x${i.quantity}`).join(', ');
            sendBestEffortSms(
                newPlan.customerPhone,
                `[${shopName}] Installment Plan ${planNumber} opened for ${itemSummary}. Deposit: ${formatKes(deposit)}. Balance: ${formatKes(balanceRemaining)}.${balanceRemaining <= 0 ? ' Ready for pickup!' : ''}`
            );

            showToast('success', `Installment plan ${planNumber} created & inventory reserved.`);
        } catch (err: any) {
            console.error('[RetailLayawayManager] Create plan failed:', err);
            showToast('error', err?.message || 'Failed to create installment plan.');
        } finally {
            setIsSaving(false);
        }
    };

    const openInstallmentModal = (plan: RetailLayawayPlan) => {
        setInstallmentTarget(plan);
        setInstAmount('');
        setInstMethod('mpesa');
        setInstRef('');
        setInstNotes('');
    };

    const handleRecordInstallment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!installmentTarget) return;

        const amount = parseLayawayNum(instAmount, 0);
        let transition: { amountPaid: number; balanceRemaining: number; status: RetailLayawayStatus };
        try {
            transition = applyLayawayInstallment(installmentTarget, amount);
        } catch (err: any) {
            showToast('error', err?.message || 'Invalid installment amount.');
            return;
        }

        setIsSaving(true);
        try {
            const nowIso = new Date().toISOString();
            const payment = normalizeLayawayPayment({
                id: createUniqueId('rlpay'),
                institutionId,
                planId: installmentTarget.id,
                planNumber: installmentTarget.planNumber,
                amount,
                paymentMethod: instMethod,
                referenceCode: instRef.trim() || undefined,
                balanceAfter: transition.balanceRemaining,
                recordedBy: currentUser?.id,
                recordedByName: currentUser?.name,
                paidAt: nowIso,
                notes: instNotes.trim() || 'Installment payment',
                createdAt: nowIso
            });

            const updatedPlan = normalizeLayawayPlan({
                ...installmentTarget,
                amountPaid: transition.amountPaid,
                balanceRemaining: transition.balanceRemaining,
                status: transition.status,
                updatedAt: nowIso
            });

            await Promise.all([
                apiService.saveModuleRecord('retail_layaway_payments', payment as any),
                apiService.saveModuleRecord('retail_layaway_plans', updatedPlan as any)
            ]);

            setPayments(prev => [payment, ...prev]);
            setPlans(prev => prev.map(p => (p.id === updatedPlan.id ? updatedPlan : p)));
            setInstallmentTarget(null);

            const shopName = currentInstitution?.name || 'our store';
            const pickupSuffix =
                transition.status === 'ready_for_pickup'
                    ? ' Your plan is 100% PAID and READY FOR PICKUP!'
                    : ` Remaining balance: ${formatKes(transition.balanceRemaining)}.`;
            sendBestEffortSms(
                updatedPlan.customerPhone,
                `[${shopName}] Received ${formatKes(amount)} for Plan ${updatedPlan.planNumber}. Total Paid: ${formatKes(transition.amountPaid)}.${pickupSuffix}`
            );

            showToast(
                'success',
                transition.status === 'ready_for_pickup'
                    ? `Plan ${updatedPlan.planNumber} fully paid and marked Ready for Pickup!`
                    : `Recorded ${formatKes(amount)} on ${updatedPlan.planNumber}.`
            );
        } catch (err: any) {
            console.error('[RetailLayawayManager] Record installment failed:', err);
            showToast('error', err?.message || 'Failed to record installment.');
        } finally {
            setIsSaving(false);
        }
    };

    const openHandoverModal = (plan: RetailLayawayPlan) => {
        setHandoverTarget(plan);
        setHandoverReceiver(plan.customerName || '');
        setHandoverNotes('');
        const initialSerials: Record<number, string> = {};
        plan.items.forEach((it, idx) => {
            if (it.serialNumber) initialSerials[idx] = it.serialNumber;
        });
        setHandoverSerials(initialSerials);
    };

    const handleConfirmHandover = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!handoverTarget) return;

        const gate = canHandOverLayawayPlan(handoverTarget);
        if (!gate.allowed) {
            showToast('error', gate.reason || 'Product handover is blocked until full payment.');
            return;
        }

        setIsSaving(true);
        try {
            const nowIso = new Date().toISOString();
            const saleId = createUniqueId('rsale');
            const updatedItems: RetailLayawayItem[] = handoverTarget.items.map((it, idx) => ({
                ...it,
                serialNumber: handoverSerials[idx]?.trim() || it.serialNumber
            }));

            const updatedPlan = normalizeLayawayPlan({
                ...handoverTarget,
                items: updatedItems,
                status: 'handed_over',
                handedOverAt: nowIso,
                handedOverBy: currentUser?.name || currentUser?.id,
                handoverNotes: handoverNotes.trim() || undefined,
                handoverSignature: handoverReceiver.trim() || handoverTarget.customerName,
                linkedSaleId: saleId,
                updatedAt: nowIso
            });

            // 1. Create completed RetailSale entry upon handover
            const salePayload = {
                id: saleId,
                institutionId,
                storeId: handoverTarget.storeId || retailStores[0]?.id,
                customerId: handoverTarget.customerId || undefined,
                agentId: handoverTarget.agentId || currentUser?.id,
                cashierId: currentUser?.id,
                totalAmount: handoverTarget.totalAmount,
                amountPaid: handoverTarget.amountPaid,
                paymentMethod: 'layaway',
                paymentStatus: 'paid',
                items: updatedItems.map(it => ({
                    itemId: it.itemId,
                    name: it.name,
                    quantity: it.quantity,
                    unitPrice: it.unitPrice,
                    basePrice: it.basePrice ?? it.unitPrice,
                    serialNumber: it.serialNumber
                })),
                customerName: handoverTarget.customerName,
                customerPhone: handoverTarget.customerPhone,
                customerEmail: handoverTarget.customerEmail,
                createdAt: nowIso
            };
            await apiService.saveModuleRecord('retail_sales', salePayload as any);

            // 2. Record agent commissions ONLY upon completion/handover
            const commissions = computeLayawayCommissions(updatedPlan, saleId);
            for (const comm of commissions) {
                await apiService
                    .saveModuleRecord('retail_commissions_ledger', {
                        id: createUniqueId('rcomm'),
                        ...comm
                    } as any)
                    .catch(err => console.warn('[RetailLayawayManager] Commission write warning:', err));
            }

            // 3. Persist layaway plan handover status
            await apiService.saveModuleRecord('retail_layaway_plans', updatedPlan as any);

            setPlans(prev => prev.map(p => (p.id === updatedPlan.id ? updatedPlan : p)));
            setHandoverTarget(null);
            setCertificatePlan(updatedPlan);

            const shopName = currentInstitution?.name || 'our store';
            sendBestEffortSms(
                updatedPlan.customerPhone,
                `[${shopName}] Thank you! Products under Plan ${updatedPlan.planNumber} have been handed over to ${updatedPlan.handoverSignature}. Receipt/Sale ID: ${saleId}.`
            );

            showToast(
                'success',
                `Handed over ${updatedPlan.planNumber} & recorded completed sale.${commissions.length > 0 ? ` (${commissions.length} commission entry created)` : ''}`
            );
        } catch (err: any) {
            console.error('[RetailLayawayManager] Handover failed:', err);
            showToast('error', err?.message || 'Failed to complete product handover.');
        } finally {
            setIsSaving(false);
        }
    };

    const openCancelModal = (plan: RetailLayawayPlan) => {
        setCancelTarget(plan);
        setCancelOutcome('refunded');
        setCancelRefundAmount(String(plan.amountPaid));
        setCancelReason('');
    };

    const handleConfirmCancel = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!cancelTarget) return;

        const maxPaid = parseLayawayNum(cancelTarget.amountPaid, 0);
        const refundAmt =
            cancelOutcome === 'refunded'
                ? Math.min(maxPaid, Math.max(0, parseLayawayNum(cancelRefundAmount, 0)))
                : 0;

        setIsSaving(true);
        try {
            const nowIso = new Date().toISOString();
            const shouldRestock = Boolean(cancelTarget.stockReserved && !cancelTarget.stockRestocked);

            if (shouldRestock) {
                await applyInventoryStockDeltas(cancelTarget.items, 'restock');
            }

            const updatedPlan = normalizeLayawayPlan({
                ...cancelTarget,
                status: cancelOutcome,
                cancellationReason: cancelReason.trim() || `Plan marked ${cancelOutcome}`,
                refundAmount: refundAmt,
                stockRestocked: cancelTarget.stockReserved ? true : cancelTarget.stockRestocked,
                updatedAt: nowIso
            });

            await apiService.saveModuleRecord('retail_layaway_plans', updatedPlan as any);
            setPlans(prev => prev.map(p => (p.id === updatedPlan.id ? updatedPlan : p)));
            setCancelTarget(null);

            const shopName = currentInstitution?.name || 'our store';
            sendBestEffortSms(
                updatedPlan.customerPhone,
                `[${shopName}] Installment Plan ${updatedPlan.planNumber} has been marked ${cancelOutcome.toUpperCase()}.${refundAmt > 0 ? ` Refund processed: ${formatKes(refundAmt)}.` : ''}`
            );

            showToast(
                'success',
                `Plan ${updatedPlan.planNumber} marked ${cancelOutcome}${shouldRestock ? ' and reserved inventory restocked' : ''}.`
            );
        } catch (err: any) {
            console.error('[RetailLayawayManager] Cancel plan failed:', err);
            showToast('error', err?.message || 'Failed to cancel layaway plan.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleSendReminderSms = async (plan: RetailLayawayPlan) => {
        const shopName = currentInstitution?.name || 'our store';
        const msg =
            plan.status === 'ready_for_pickup'
                ? `[${shopName}] Reminder: Your layaway plan ${plan.planNumber} is 100% PAID. Please visit our store to collect your product(s).`
                : `[${shopName}] Reminder for Plan ${plan.planNumber}: Paid ${formatKes(plan.amountPaid)} of ${formatKes(plan.totalAmount)}. Balance: ${formatKes(plan.balanceRemaining)}. Pay at your convenience to unlock pickup.`;
        await sendBestEffortSms(plan.customerPhone, msg);
        showToast('success', `Reminder SMS queued for ${plan.customerName} (${plan.customerPhone}).`);
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            {/* Toast Banner */}
            {toast && (
                <div
                    className={`p-4 rounded-2xl border font-bold text-sm flex items-center justify-between shadow-lg ${
                        toast.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-200'
                            : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/60 dark:border-rose-700 dark:text-rose-200'
                    }`}
                >
                    <span>{toast.message}</span>
                    <button onClick={() => setToast(null)} className="p-1 hover:opacity-70">
                        <XIcon className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Header & Primary Action */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm">
                <div className="flex items-center gap-4">
                    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/20">
                        <ClockIcon className="w-7 h-7" />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                            Installments &amp; Layaway (Lipa Pole Pole)
                        </h2>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Reserve products on deposit, collect progressive installments, and hand over upon 100% clearance.
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={loadData}
                        disabled={isLoading}
                        className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                    >
                        <ArrowPathIcon className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                    <button
                        onClick={openNewPlanModal}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-amber-500/25 transition-all active:scale-95"
                    >
                        <PlusIcon className="w-4 h-4" />
                        New Installment Plan
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Active Plans</p>
                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{kpis.activeCount}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Stock reserved, paying</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Ready for Pickup</p>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{kpis.readyCount}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Cleared 100%, awaiting handover</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Total Collected</p>
                    <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{formatKes(kpis.totalCollected)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Deposits &amp; installments received</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Outstanding Balance</p>
                    <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">{formatKes(kpis.outstandingBalance)}</p>
                    <p className="text-[11px] text-slate-500 mt-1">Pending before product release</p>
                </div>
            </div>

            {/* Filter Tabs & Search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-3xl border border-slate-100 dark:border-slate-700">
                <div className="flex flex-wrap gap-2">
                    {(
                        [
                            { id: 'all', label: 'All Plans' },
                            { id: 'active', label: 'Paying' },
                            { id: 'ready_for_pickup', label: 'Ready for Pickup' },
                            { id: 'handed_over', label: 'Handed Over' },
                            { id: 'cancelled', label: 'Cancelled / Refunded' }
                        ] as Array<{ id: StatusFilter; label: string }>
                    ).map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setStatusFilter(tab.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                                statusFilter === tab.id
                                    ? 'bg-slate-900 dark:bg-amber-500 text-white shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="relative w-full lg:w-80">
                    <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder="Search plan #, customer, phone, item..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                </div>
            </div>

            {/* Plans List */}
            {isLoading ? (
                <div className="py-16 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                    Loading installment plans...
                </div>
            ) : filteredPlans.length === 0 ? (
                <div className="py-16 text-center bg-white dark:bg-slate-800 rounded-[2rem] border border-dashed border-slate-200 dark:border-slate-700">
                    <ClockIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-black text-slate-600 dark:text-slate-300">No installment plans match your filter</p>
                    <p className="text-xs text-slate-400 mt-1">
                        Open a plan here or choose &ldquo;Layaway (Lipa Pole Pole)&rdquo; during checkout in Dual-Mode POS.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {filteredPlans.map(plan => {
                        const progress = computeLayawayProgress(plan.totalAmount, plan.amountPaid);
                        const meta = STATUS_META[plan.status] || STATUS_META.active;
                        const gate = canHandOverLayawayPlan(plan);
                        const planPayments = paymentsByPlan.get(plan.id) || [];

                        return (
                            <div
                                key={plan.id}
                                className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:border-amber-300 dark:hover:border-amber-600/50 transition-all"
                            >
                                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                                    {/* Left Summary */}
                                    <div className="flex-1 space-y-4">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <span className="font-mono text-sm font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-xl">
                                                {plan.planNumber}
                                            </span>
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${meta.badgeClass}`}>
                                                {meta.label}
                                            </span>
                                            {plan.stockReserved && !plan.stockRestocked && (
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-300 dark:border-cyan-700/50 flex items-center gap-1">
                                                    <ArchiveBoxIcon className="w-3.5 h-3.5" />
                                                    Stock Reserved
                                                </span>
                                            )}
                                            {plan.stockRestocked && (
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                                    Stock Restocked
                                                </span>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-bold">
                                                <UserIcon className="w-4 h-4 text-slate-400" />
                                                <span>{plan.customerName}</span>
                                                <span className="text-slate-400 font-mono">({plan.customerPhone})</span>
                                            </div>
                                            <div className="text-slate-500 dark:text-slate-400 font-medium">
                                                Opened: {new Date(plan.createdAt).toLocaleDateString()}
                                                {plan.targetCompletionDate && (
                                                    <span className="ml-3">
                                                        Target: <strong className="text-slate-700 dark:text-slate-200">{plan.targetCompletionDate}</strong>
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Reserved Items */}
                                        <div className="flex flex-wrap gap-2">
                                            {plan.items.map((it, idx) => (
                                                <div
                                                    key={`${plan.id}_item_${idx}`}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                                                >
                                                    <span className="font-black">{it.quantity}x</span> {it.name}{' '}
                                                    <span className="text-slate-400">@ {formatKes(it.unitPrice)}</span>
                                                    {it.serialNumber && (
                                                        <span className="ml-2 text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
                                                            S/N: {it.serialNumber}
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        {/* Progress Bar */}
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs font-bold">
                                                <span className="text-emerald-600 dark:text-emerald-400">
                                                    Paid: {formatKes(plan.amountPaid)} ({progress.percentPaid}%)
                                                </span>
                                                <span className="text-slate-500 dark:text-slate-400">
                                                    Total: <strong className="text-slate-900 dark:text-white">{formatKes(plan.totalAmount)}</strong>
                                                    {' · '}
                                                    Balance:{' '}
                                                    <strong className={plan.balanceRemaining > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                                                        {formatKes(plan.balanceRemaining)}
                                                    </strong>
                                                </span>
                                            </div>
                                            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-300 ${
                                                        progress.isFullyPaid ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-500 to-orange-500'
                                                    }`}
                                                    style={{ width: `${progress.percentPaid}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Actions */}
                                    <div className="flex flex-wrap lg:flex-col gap-2 lg:w-56 shrink-0">
                                        {plan.status === 'active' && (
                                            <button
                                                onClick={() => openInstallmentModal(plan)}
                                                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
                                            >
                                                <BanknotesIcon className="w-4 h-4" />
                                                Record Installment
                                            </button>
                                        )}

                                        {(plan.status === 'active' || plan.status === 'ready_for_pickup') && (
                                            gate.allowed ? (
                                                <button
                                                    onClick={() => openHandoverModal(plan)}
                                                    className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition-all"
                                                >
                                                    <CheckCircleIcon className="w-4 h-4" />
                                                    Release / Hand Over
                                                </button>
                                            ) : (
                                                <div
                                                    title={gate.reason}
                                                    className="flex-1 lg:flex-none px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700/60 border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-300 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-not-allowed"
                                                >
                                                    <LockClosedIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                                    <span>Balance Pending ({formatKes(plan.balanceRemaining)})</span>
                                                </div>
                                            )
                                        )}

                                        {plan.status === 'handed_over' && (
                                            <button
                                                onClick={() => setCertificatePlan(plan)}
                                                className="flex-1 lg:flex-none px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700/50 font-black text-xs flex items-center justify-center gap-2 hover:bg-indigo-100 transition-all"
                                            >
                                                <PrinterIcon className="w-4 h-4" />
                                                Handover Certificate
                                            </button>
                                        )}

                                        <button
                                            onClick={() => setHistoryTarget(plan)}
                                            className="flex-1 lg:flex-none px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                                        >
                                            <DocumentTextIcon className="w-4 h-4" />
                                            History ({planPayments.length})
                                        </button>

                                        {(plan.status === 'active' || plan.status === 'ready_for_pickup') && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleSendReminderSms(plan)}
                                                    className="flex-1 px-3 py-2 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-700/40 font-bold text-[11px] flex items-center justify-center gap-1.5 hover:bg-cyan-100"
                                                >
                                                    <ChatBubbleBottomCenterTextIcon className="w-3.5 h-3.5" />
                                                    SMS
                                                </button>
                                                <button
                                                    onClick={() => openCancelModal(plan)}
                                                    className="flex-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700/40 font-bold text-[11px] flex items-center justify-center gap-1.5 hover:bg-rose-100"
                                                >
                                                    <XCircleIcon className="w-3.5 h-3.5" />
                                                    Cancel
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* 1. NEW INSTALLMENT PLAN MODAL */}
            {showNewModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <form
                        onSubmit={handleCreateNewPlan}
                        className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 max-w-2xl w-full p-6 space-y-5 shadow-2xl my-8"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                    Open New Installment Plan (Lipa Pole Pole)
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Product quantity is reserved immediately; handover unlocks once 100% paid.
                                </p>
                            </div>
                            <button type="button" onClick={() => setShowNewModal(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        {/* Product Selector */}
                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
                            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                                1. Reserve Products from Inventory
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                    value={selectedCatalogItemId}
                                    onChange={e => setSelectedCatalogItemId(e.target.value)}
                                    className="flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white"
                                >
                                    <option value="">-- Select Product --</option>
                                    {liveInventory.map(item => (
                                        <option key={item.id} value={item.id} disabled={parseLayawayNum(item.quantity, 0) <= 0}>
                                            {item.name} — {formatKes(item.srpPrice || item.unitPrice || item.basePrice)} (Stock: {item.quantity})
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="number"
                                    min={1}
                                    value={selectedCatalogQty}
                                    onChange={e => setSelectedCatalogQty(Math.max(1, Number(e.target.value) || 1))}
                                    className="w-20 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-center"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddCatalogItemToDraft}
                                    disabled={!selectedCatalogItemId}
                                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-xs"
                                >
                                    + Add
                                </button>
                            </div>

                            {draftItems.length > 0 && (
                                <div className="space-y-2 pt-2">
                                    {draftItems.map((it, idx) => (
                                        <div key={`${it.itemId}_${idx}`} className="flex items-center justify-between bg-white dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                                            <span className="font-bold text-slate-800 dark:text-slate-100">
                                                {it.quantity}x {it.name} ({formatKes(it.unitPrice * it.quantity)})
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setDraftItems(prev => prev.filter((_, i) => i !== idx))}
                                                className="text-rose-500 hover:text-rose-700 font-bold"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                    <div className="text-right text-sm font-black text-slate-900 dark:text-white">
                                        Plan Total: {formatKes(draftTotal)}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Customer Info */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Customer Name *</label>
                                <input
                                    type="text"
                                    required
                                    value={draftCustomerName}
                                    onChange={e => setDraftCustomerName(e.target.value)}
                                    placeholder="e.g. Jane Muthoni"
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                />
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Phone Number *</label>
                                <input
                                    type="tel"
                                    required
                                    value={draftCustomerPhone}
                                    onChange={e => setDraftCustomerPhone(e.target.value)}
                                    placeholder="0712345678"
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                />
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Email (Optional)</label>
                                <input
                                    type="email"
                                    value={draftCustomerEmail}
                                    onChange={e => setDraftCustomerEmail(e.target.value)}
                                    placeholder="customer@email.com"
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                />
                            </div>
                        </div>

                        {/* Deposit & Schedule */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-bold text-slate-500">Initial Deposit (KES)</label>
                                    <div className="flex gap-1">
                                        {QUICK_DEPOSIT_PERCENTS.map(pct => (
                                            <button
                                                key={pct}
                                                type="button"
                                                onClick={() => setDraftDepositAmount(String(Math.round((draftTotal * pct) / 100)))}
                                                className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-[10px] font-black hover:bg-amber-200"
                                            >
                                                {pct}%
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <input
                                    type="number"
                                    min={0}
                                    max={draftTotal || undefined}
                                    step="0.01"
                                    value={draftDepositAmount}
                                    onChange={e => setDraftDepositAmount(e.target.value)}
                                    placeholder="0"
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                />
                            </div>

                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Payment Method &amp; Reference</label>
                                <div className="flex gap-2">
                                    <select
                                        value={draftPaymentMethod}
                                        onChange={e => setDraftPaymentMethod(e.target.value)}
                                        className="w-32 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                    >
                                        {PAYMENT_METHODS.map(m => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        value={draftReferenceCode}
                                        onChange={e => setDraftReferenceCode(e.target.value)}
                                        placeholder="M-Pesa / Ref #"
                                        className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Installment Frequency</label>
                                <select
                                    value={draftFrequency}
                                    onChange={e => setDraftFrequency(e.target.value as RetailLayawayPlan['installmentFrequency'])}
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                >
                                    {FREQUENCIES.map(f => (
                                        <option key={f.value} value={f.value}>{f.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Target Completion Date</label>
                                <input
                                    type="date"
                                    value={draftTargetDate}
                                    onChange={e => setDraftTargetDate(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Notes</label>
                            <input
                                type="text"
                                value={draftNotes}
                                onChange={e => setDraftNotes(e.target.value)}
                                placeholder="Optional customer agreement notes"
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            />
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowNewModal(false)}
                                className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving || draftItems.length === 0}
                                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-black text-xs uppercase tracking-wider disabled:opacity-50"
                            >
                                {isSaving ? 'Reserving...' : 'Open Plan & Reserve Stock'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* 2. RECORD INSTALLMENT MODAL */}
            {installmentTarget && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <form
                        onSubmit={handleRecordInstallment}
                        className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                    Record Installment
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {installmentTarget.planNumber} · {installmentTarget.customerName}
                                </p>
                            </div>
                            <button type="button" onClick={() => setInstallmentTarget(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/40 flex items-center justify-between text-xs">
                            <span className="font-bold text-amber-800 dark:text-amber-300">Remaining Balance</span>
                            <span className="font-black text-base text-amber-900 dark:text-amber-200">
                                {formatKes(installmentTarget.balanceRemaining)}
                            </span>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-bold text-slate-500">Installment Amount (KES) *</label>
                                <button
                                    type="button"
                                    onClick={() => setInstAmount(String(installmentTarget.balanceRemaining))}
                                    className="text-[11px] font-black text-emerald-600 hover:underline"
                                >
                                    Pay Full Remaining Balance
                                </button>
                            </div>
                            <input
                                type="number"
                                required
                                min={1}
                                max={installmentTarget.balanceRemaining}
                                step="0.01"
                                value={instAmount}
                                onChange={e => setInstAmount(e.target.value)}
                                placeholder="Enter amount"
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-black"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Method</label>
                                <select
                                    value={instMethod}
                                    onChange={e => setInstMethod(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                >
                                    {PAYMENT_METHODS.map(m => (
                                        <option key={m.value} value={m.value}>{m.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">Reference Code</label>
                                <input
                                    type="text"
                                    value={instRef}
                                    onChange={e => setInstRef(e.target.value)}
                                    placeholder="e.g. UBC881XYZ"
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Notes</label>
                            <input
                                type="text"
                                value={instNotes}
                                onChange={e => setInstNotes(e.target.value)}
                                placeholder="Optional installment note"
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            />
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setInstallmentTarget(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider disabled:opacity-50"
                            >
                                {isSaving ? 'Saving...' : 'Save Payment'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* 3. RELEASE / HANDOVER PRODUCT MODAL */}
            {handoverTarget && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <form
                        onSubmit={handleConfirmHandover}
                        className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 max-w-lg w-full p-6 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <ShieldCheckIcon className="w-6 h-6 text-emerald-600" />
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                        Release &amp; Hand Over Product
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        {handoverTarget.planNumber} · 100% Paid ({formatKes(handoverTarget.totalAmount)})
                                    </p>
                                </div>
                            </div>
                            <button type="button" onClick={() => setHandoverTarget(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        <div className="space-y-2.5">
                            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block">
                                Item Serial / IMEI Capture (Optional)
                            </label>
                            {handoverTarget.items.map((it, idx) => (
                                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                        {it.quantity}x {it.name}
                                    </div>
                                    <input
                                        type="text"
                                        value={handoverSerials[idx] || ''}
                                        onChange={e =>
                                            setHandoverSerials(prev => ({ ...prev, [idx]: e.target.value }))
                                        }
                                        placeholder="Serial / IMEI / Batch # (if tracked)"
                                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                                    />
                                </div>
                            ))}
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Collected By (Receiver Name / Sign-Off) *</label>
                            <input
                                type="text"
                                required
                                value={handoverReceiver}
                                onChange={e => setHandoverReceiver(e.target.value)}
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            />
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Handover Notes</label>
                            <input
                                type="text"
                                value={handoverNotes}
                                onChange={e => setHandoverNotes(e.target.value)}
                                placeholder="Condition checked, accessories included..."
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            />
                        </div>

                        <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-[11px] text-indigo-800 dark:text-indigo-200 font-medium">
                            Confirming release creates a completed Retail Sale, unlocks any eligible agent commissions, and generates a printable Handover Certificate.
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setHandoverTarget(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving || !canHandOverLayawayPlan(handoverTarget).allowed}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider disabled:opacity-50"
                            >
                                {isSaving ? 'Releasing...' : 'Confirm Handover'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* 4. PAYMENT HISTORY MODAL */}
            {historyTarget && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 max-w-xl w-full p-6 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                    Installment Ledger — {historyTarget.planNumber}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {historyTarget.customerName} ({historyTarget.customerPhone})
                                </p>
                            </div>
                            <button onClick={() => setHistoryTarget(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-2xl">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 dark:bg-slate-900 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Method / Ref</th>
                                        <th className="px-4 py-3 text-right">Amount</th>
                                        <th className="px-4 py-3 text-right">Balance After</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                    {(paymentsByPlan.get(historyTarget.id) || []).map(p => (
                                        <tr key={p.id}>
                                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                                                {new Date(p.paidAt).toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100 uppercase">
                                                {p.paymentMethod}
                                                {p.referenceCode && <span className="ml-1.5 font-mono text-slate-400">#{p.referenceCode}</span>}
                                            </td>
                                            <td className="px-4 py-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                                                {formatKes(p.amount)}
                                            </td>
                                            <td className="px-4 py-3 text-right font-bold text-slate-700 dark:text-slate-200">
                                                {formatKes(p.balanceAfter)}
                                            </td>
                                        </tr>
                                    ))}
                                    {(paymentsByPlan.get(historyTarget.id) || []).length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="px-4 py-8 text-center text-slate-400 italic">
                                                No installment receipts recorded yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* 5. CANCEL / REFUND / FORFEIT MODAL */}
            {cancelTarget && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <form
                        onSubmit={handleConfirmCancel}
                        className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 space-y-4 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-rose-600">
                                    Cancel Layaway Plan
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {cancelTarget.planNumber} · Paid so far: {formatKes(cancelTarget.amountPaid)}
                                </p>
                            </div>
                            <button type="button" onClick={() => setCancelTarget(null)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700">
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Outcome Status</label>
                            <select
                                value={cancelOutcome}
                                onChange={e => {
                                    const v = e.target.value as 'cancelled' | 'refunded' | 'forfeited';
                                    setCancelOutcome(v);
                                    if (v !== 'refunded') setCancelRefundAmount('0');
                                    else setCancelRefundAmount(String(cancelTarget.amountPaid));
                                }}
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                <option value="refunded">Refunded (Return payment &amp; restock)</option>
                                <option value="forfeited">Forfeited (Retain deposit &amp; restock)</option>
                                <option value="cancelled">Cancelled (Restock inventory)</option>
                            </select>
                        </div>

                        {cancelOutcome === 'refunded' && (
                            <div>
                                <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                    Refund Amount (Max {formatKes(cancelTarget.amountPaid)})
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={cancelTarget.amountPaid}
                                    step="0.01"
                                    value={cancelRefundAmount}
                                    onChange={e => setCancelRefundAmount(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                                />
                            </div>
                        )}

                        <div>
                            <label className="text-[11px] font-bold text-slate-500 block mb-1">Reason *</label>
                            <input
                                type="text"
                                required
                                value={cancelReason}
                                onChange={e => setCancelReason(e.target.value)}
                                placeholder="e.g. Customer requested cancellation / missed schedule"
                                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                            />
                        </div>

                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                            Reserved product quantities will be automatically returned to sellable inventory, and no agent commissions are generated.
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setCancelTarget(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs"
                            >
                                Back
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-wider disabled:opacity-50"
                            >
                                {isSaving ? 'Processing...' : 'Confirm & Restock'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* 6. PRINTABLE HANDOVER & CLEARANCE CERTIFICATE */}
            {certificatePlan && (
                <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white text-slate-900 rounded-[2rem] border border-slate-200 max-w-lg w-full p-8 space-y-5 shadow-2xl">
                        <div className="flex items-start justify-between border-b border-slate-200 pb-4 print:border-slate-400">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
                                    {currentInstitution?.name || 'Retail Agency'}
                                </p>
                                <h3 className="text-xl font-black mt-1">Layaway Clearance &amp; Handover Certificate</h3>
                                <p className="text-xs text-slate-500 font-mono mt-0.5">
                                    Plan: {certificatePlan.planNumber} · Sale Ref: {certificatePlan.linkedSaleId || 'COMPLETED'}
                                </p>
                            </div>
                            <button
                                onClick={() => setCertificatePlan(null)}
                                className="p-2 rounded-xl hover:bg-slate-100 print:hidden"
                            >
                                <XIcon className="w-5 h-5 text-slate-500" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                                <p className="text-slate-400 font-bold uppercase text-[10px]">Customer</p>
                                <p className="font-black text-slate-900">{certificatePlan.customerName}</p>
                                <p className="text-slate-600 font-mono">{certificatePlan.customerPhone}</p>
                            </div>
                            <div>
                                <p className="text-slate-400 font-bold uppercase text-[10px]">Collected By / Sign-Off</p>
                                <p className="font-black text-slate-900">{certificatePlan.handoverSignature || certificatePlan.customerName}</p>
                                <p className="text-slate-600">
                                    {certificatePlan.handedOverAt
                                        ? new Date(certificatePlan.handedOverAt).toLocaleString()
                                        : 'Cleared'}
                                </p>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-500">
                                    <tr>
                                        <th className="px-3 py-2">Product</th>
                                        <th className="px-3 py-2 text-center">Qty</th>
                                        <th className="px-3 py-2 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {certificatePlan.items.map((it, idx) => (
                                        <tr key={idx}>
                                            <td className="px-3 py-2 font-bold">
                                                {it.name}
                                                {it.serialNumber && (
                                                    <div className="text-[10px] font-mono text-slate-500">S/N: {it.serialNumber}</div>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-center font-bold">{it.quantity}</td>
                                            <td className="px-3 py-2 text-right font-bold">{formatKes(it.unitPrice * it.quantity)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                            <span className="font-black text-emerald-800 uppercase">Total Cleared &amp; Paid</span>
                            <span className="font-black text-base text-emerald-700">{formatKes(certificatePlan.amountPaid)}</span>
                        </div>

                        {certificatePlan.handoverNotes && (
                            <p className="text-xs text-slate-600">
                                <strong>Handover Notes:</strong> {certificatePlan.handoverNotes}
                            </p>
                        )}

                        <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-3 flex justify-between">
                            <span>Cleared By: <strong>{certificatePlan.handedOverBy || currentUser?.name || 'Staff'}</strong></span>
                            <span>Balance Remaining: <strong>KES 0</strong></span>
                        </div>

                        <div className="flex justify-end gap-3 pt-2 print:hidden">
                            <button
                                onClick={() => setCertificatePlan(null)}
                                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                            >
                                Close
                            </button>
                            <button
                                onClick={() => window.print()}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-2"
                            >
                                <PrinterIcon className="w-4 h-4" />
                                Print Certificate
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

