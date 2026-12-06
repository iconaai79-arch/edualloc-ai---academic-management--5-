import type {
    RetailLayawayItem,
    RetailLayawayPayment,
    RetailLayawayPlan,
    RetailLayawayStatus
} from '../types';

/** Safely parses a number or PostgreSQL decimal string into a finite number rounded to 2 decimals. */
export const parseLayawayNum = (val: any, fallback = 0): number => {
    if (typeof val === 'number') {
        return Number.isFinite(val) ? Math.round(val * 100) / 100 : fallback;
    }
    if (val === null || val === undefined || val === '') return fallback;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
};

/** Generates a sequential or unique LP-YYYY-XXXX layaway plan reference. */
export const generateLayawayPlanNumber = (existingCount = 0): string => {
    const year = new Date().getFullYear();
    const seq = Math.max(1, Math.floor(existingCount) + 1);
    const suffix = String(seq).padStart(4, '0');
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return existingCount > 0 ? `LP-${year}-${suffix}` : `LP-${year}-${suffix}-${rand}`;
};

const VALID_STATUSES: ReadonlySet<string> = new Set([
    'active',
    'ready_for_pickup',
    'handed_over',
    'cancelled',
    'refunded',
    'forfeited'
]);

/** Normalizes a snake_case or camelCase database row into a strongly typed RetailLayawayPlan. */
export const normalizeLayawayPlan = (raw: any): RetailLayawayPlan => {
    const r = raw || {};
    let parsedItems: RetailLayawayItem[] = [];
    const rawItems = r.items ?? r.items_json ?? [];
    if (Array.isArray(rawItems)) {
        parsedItems = rawItems;
    } else if (typeof rawItems === 'string' && rawItems.trim()) {
        try {
            const p = JSON.parse(rawItems);
            if (Array.isArray(p)) parsedItems = p;
        } catch (_) {}
    }

    const items: RetailLayawayItem[] = parsedItems.map((it: any) => ({
        itemId: String(it?.itemId ?? it?.item_id ?? ''),
        name: String(it?.name ?? 'Retail Product'),
        quantity: Math.max(1, parseLayawayNum(it?.quantity, 1)),
        unitPrice: Math.max(0, parseLayawayNum(it?.unitPrice ?? it?.unit_price, 0)),
        basePrice: it?.basePrice !== undefined || it?.base_price !== undefined
            ? Math.max(0, parseLayawayNum(it?.basePrice ?? it?.base_price, 0))
            : undefined,
        serialNumber: it?.serialNumber ?? it?.serial_number ?? undefined
    }));

    const itemsTotalFallback = items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    const totalAmount = Math.max(0, parseLayawayNum(r.totalAmount ?? r.total_amount, itemsTotalFallback));
    const depositAmount = Math.max(0, parseLayawayNum(r.depositAmount ?? r.deposit_amount, 0));
    const amountPaid = Math.min(totalAmount, Math.max(0, parseLayawayNum(r.amountPaid ?? r.amount_paid, depositAmount)));
    const computedBalance = Math.max(0, Math.round((totalAmount - amountPaid) * 100) / 100);
    const rawStatus = String(r.status || (computedBalance <= 0 && totalAmount > 0 ? 'ready_for_pickup' : 'active')).toLowerCase();
    const status: RetailLayawayStatus = (VALID_STATUSES.has(rawStatus) ? rawStatus : 'active') as RetailLayawayStatus;

    return {
        id: String(r.id || ''),
        institutionId: String(r.institutionId ?? r.institution_id ?? ''),
        storeId: r.storeId ?? r.store_id ?? undefined,
        planNumber: String(r.planNumber ?? r.plan_number ?? ''),
        customerId: r.customerId ?? r.customer_id ?? null,
        customerName: String(r.customerName ?? r.customer_name ?? 'Retail Customer'),
        customerPhone: String(r.customerPhone ?? r.customer_phone ?? ''),
        customerEmail: r.customerEmail ?? r.customer_email ?? undefined,
        agentId: r.agentId ?? r.agent_id ?? undefined,
        items,
        totalAmount,
        depositAmount,
        minDepositPercent: r.minDepositPercent !== undefined || r.min_deposit_percent !== undefined
            ? parseLayawayNum(r.minDepositPercent ?? r.min_deposit_percent, 0)
            : undefined,
        amountPaid,
        balanceRemaining: computedBalance,
        installmentFrequency: (r.installmentFrequency ?? r.installment_frequency ?? 'flexible') as RetailLayawayPlan['installmentFrequency'],
        targetCompletionDate: r.targetCompletionDate ?? r.target_completion_date ?? undefined,
        nextDueDate: r.nextDueDate ?? r.next_due_date ?? undefined,
        status: status === 'active' && computedBalance <= 0 && totalAmount > 0 ? 'ready_for_pickup' : status,
        stockReserved: r.stockReserved !== undefined ? Boolean(r.stockReserved) : (r.stock_reserved !== undefined ? Boolean(r.stock_reserved) : true),
        stockRestocked: r.stockRestocked !== undefined ? Boolean(r.stockRestocked) : Boolean(r.stock_restocked),
        handedOverAt: r.handedOverAt ?? r.handed_over_at ?? undefined,
        handedOverBy: r.handedOverBy ?? r.handed_over_by ?? undefined,
        handoverNotes: r.handoverNotes ?? r.handover_notes ?? undefined,
        handoverSignature: r.handoverSignature ?? r.handover_signature ?? undefined,
        linkedSaleId: r.linkedSaleId ?? r.linked_sale_id ?? undefined,
        cancellationReason: r.cancellationReason ?? r.cancellation_reason ?? undefined,
        refundAmount: r.refundAmount !== undefined || r.refund_amount !== undefined
            ? parseLayawayNum(r.refundAmount ?? r.refund_amount, 0)
            : undefined,
        notes: r.notes ?? undefined,
        metadata: typeof r.metadata === 'object' && r.metadata !== null ? r.metadata : undefined,
        createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
        updatedAt: r.updatedAt ?? r.updated_at ?? undefined
    };
};

/** Normalizes a snake_case or camelCase database row into a RetailLayawayPayment. */
export const normalizeLayawayPayment = (raw: any): RetailLayawayPayment => {
    const p = raw || {};
    return {
        id: String(p.id || ''),
        institutionId: String(p.institutionId ?? p.institution_id ?? ''),
        planId: String(p.planId ?? p.plan_id ?? ''),
        planNumber: p.planNumber ?? p.plan_number ?? undefined,
        amount: Math.max(0, parseLayawayNum(p.amount, 0)),
        paymentMethod: String(p.paymentMethod ?? p.payment_method ?? 'cash'),
        referenceCode: p.referenceCode ?? p.reference_code ?? undefined,
        balanceAfter: Math.max(0, parseLayawayNum(p.balanceAfter ?? p.balance_after, 0)),
        recordedBy: p.recordedBy ?? p.recorded_by ?? undefined,
        recordedByName: p.recordedByName ?? p.recorded_by_name ?? undefined,
        paidAt: String(p.paidAt ?? p.paid_at ?? p.createdAt ?? p.created_at ?? new Date().toISOString()),
        notes: p.notes ?? undefined,
        metadata: typeof p.metadata === 'object' && p.metadata !== null ? p.metadata : undefined,
        createdAt: p.createdAt ?? p.created_at ?? undefined
    };
};

/** Computes layaway payment progress percentages and completion flag. */
export const computeLayawayProgress = (totalAmount: number, amountPaid: number) => {
    const total = Math.max(0, parseLayawayNum(totalAmount, 0));
    const paid = Math.min(total, Math.max(0, parseLayawayNum(amountPaid, 0)));
    const balanceRemaining = Math.max(0, Math.round((total - paid) * 100) / 100);
    const percentPaid = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
    return {
        totalAmount: total,
        amountPaid: paid,
        balanceRemaining,
        percentPaid,
        isFullyPaid: total > 0 && balanceRemaining <= 0
    };
};

/**
 * Validates and applies an installment payment to a layaway plan.
 * Rejects invalid amounts, completed/cancelled plans, and overpayments beyond remaining balance.
 */
export const applyLayawayInstallment = (
    plan: RetailLayawayPlan,
    paymentAmount: number
): { amountPaid: number; balanceRemaining: number; status: RetailLayawayStatus } => {
    if (plan.status === 'handed_over') {
        throw new Error('This layaway plan has already been completed and handed over.');
    }
    if (plan.status === 'cancelled' || plan.status === 'refunded' || plan.status === 'forfeited') {
        throw new Error(`Cannot record installment on a ${plan.status} plan.`);
    }

    const pay = parseLayawayNum(paymentAmount, 0);
    if (pay <= 0) {
        throw new Error('Installment amount must be greater than zero.');
    }

    const remaining = Math.max(0, Math.round((plan.totalAmount - plan.amountPaid) * 100) / 100);
    if (pay > remaining + 0.01) {
        throw new Error(`Payment KES ${pay.toLocaleString()} exceeds remaining balance of KES ${remaining.toLocaleString()}.`);
    }

    const nextPaid = Math.min(plan.totalAmount, Math.round((plan.amountPaid + pay) * 100) / 100);
    const nextBalance = Math.max(0, Math.round((plan.totalAmount - nextPaid) * 100) / 100);
    const nextStatus: RetailLayawayStatus = nextBalance <= 0 ? 'ready_for_pickup' : 'active';

    return {
        amountPaid: nextPaid,
        balanceRemaining: nextBalance,
        status: nextStatus
    };
};

/** Enforces that products can only be released after 100% completion (`ready_for_pickup` and balance 0). */
export const canHandOverLayawayPlan = (plan: RetailLayawayPlan): { allowed: boolean; reason?: string } => {
    if (!plan) {
        return { allowed: false, reason: 'Layaway plan not found.' };
    }
    if (plan.status === 'handed_over') {
        return { allowed: false, reason: 'Product was already handed over to the customer.' };
    }
    if (plan.status === 'cancelled' || plan.status === 'refunded' || plan.status === 'forfeited') {
        return { allowed: false, reason: `Plan is ${plan.status}; stock cannot be handed over.` };
    }
    const remaining = Math.max(0, Math.round((plan.totalAmount - plan.amountPaid) * 100) / 100);
    if (remaining > 0 || plan.balanceRemaining > 0) {
        const displayBal = Math.max(remaining, plan.balanceRemaining);
        return { allowed: false, reason: `Clear remaining balance of KES ${displayBal.toLocaleString()} before handing over the product.` };
    }
    if (plan.status !== 'ready_for_pickup') {
        return { allowed: false, reason: 'Plan must be in Ready for Pickup status before handover.' };
    }
    return { allowed: true };
};

/**
 * Generates commission ledger entries upon layaway completion/handover.
 * Commissions are withheld during installments and recorded only when the sale completes.
 */
export const computeLayawayCommissions = (plan: RetailLayawayPlan, saleId: string) => {
    if (!plan.agentId) return [];
    const nowIso = new Date().toISOString();
    return (plan.items || [])
        .map(it => {
            const basePrice = Math.max(0, parseLayawayNum(it.basePrice, 0));
            const soldPrice = Math.max(0, parseLayawayNum(it.unitPrice, 0));
            if (soldPrice <= basePrice) return null;
            const commissionAmount = Math.round((soldPrice - basePrice) * it.quantity * 100) / 100;
            if (commissionAmount <= 0) return null;
            return {
                institutionId: plan.institutionId,
                agentId: plan.agentId,
                saleId,
                itemId: it.itemId,
                basePrice,
                soldPrice,
                commissionAmount,
                serialNumber: it.serialNumber,
                isPaid: false,
                createdAt: nowIso
            };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
};

/** Computes per-item inventory quantity deltas for reserving (-qty) or restocking (+qty) layaway stock. */
export const computeLayawayStockDelta = (
    items: RetailLayawayItem[],
    mode: 'reserve' | 'restock'
): Map<string, number> => {
    const deltas = new Map<string, number>();
    const sign = mode === 'reserve' ? -1 : 1;
    (items || []).forEach(it => {
        if (!it?.itemId) return;
        const qty = Math.max(0, parseLayawayNum(it.quantity, 0));
        if (qty <= 0) return;
        deltas.set(it.itemId, (deltas.get(it.itemId) || 0) + sign * qty);
    });
    return deltas;
};

