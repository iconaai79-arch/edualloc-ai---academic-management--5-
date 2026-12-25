import type { RetailSale, RetailStore, User } from '../types';

export interface SaleModeBreakdown {
    modeKey: string;
    modeLabel: string;
    orders: number;
    units: number;
    revenue: number;
}

export interface AgentBreakdown {
    agentId: string;
    agentName: string;
    orders: number;
    units: number;
    revenue: number;
    modes: SaleModeBreakdown[];
}

export interface StoreBreakdown {
    storeId: string;
    storeName: string;
    orders: number;
    units: number;
    revenue: number;
    agents: AgentBreakdown[];
    modes: SaleModeBreakdown[];
    sales: NormalizedSummarySale[];
}

export interface NormalizedSummarySale {
    id: string;
    reference: string;
    createdAt: string;
    dateKey: string;
    storeId: string;
    storeName: string;
    agentId: string;
    agentName: string;
    modeKey: string;
    modeLabel: string;
    customerName: string;
    itemCount: number;
    units: number;
    amount: number;
    raw: RetailSale;
}

export interface UnifiedSalesSummary {
    totalRevenue: number;
    totalOrders: number;
    totalUnits: number;
    stores: StoreBreakdown[];
    agents: (AgentBreakdown & { stores: { storeId: string; storeName: string; orders: number; units: number; revenue: number }[]; sales: NormalizedSummarySale[] })[];
    modes: (SaleModeBreakdown & {
        stores: { storeId: string; storeName: string; orders: number; units: number; revenue: number }[];
        agents: { agentId: string; agentName: string; orders: number; units: number; revenue: number }[];
        sales: NormalizedSummarySale[];
    })[];
    sales: NormalizedSummarySale[];
}

const toNum = (v: any): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

export function normalizePaymentMode(rawMethod: any): { key: string; label: string } {
    const raw = String(rawMethod || '').trim();
    const low = raw.toLowerCase();
    if (!low) return { key: 'unspecified', label: 'Unspecified' };
    if (low.includes('mpesa') || low.includes('m-pesa') || low.includes('mobile') || low.includes('stk') || low.includes('till') || low.includes('paybill')) {
        return { key: 'mpesa', label: 'M-Pesa' };
    }
    if (low.includes('cash')) return { key: 'cash', label: 'Cash' };
    if (low.includes('card') || low.includes('visa') || low.includes('mastercard') || low.includes('pos')) {
        return { key: 'card', label: 'Card' };
    }
    if (low.includes('bank') || low.includes('transfer') || low.includes('eft') || low.includes('rtgs') || low.includes('pesalink') || low.includes('cheque')) {
        return { key: 'bank', label: 'Bank' };
    }
    if (low.includes('credit') || low.includes('invoice') || low.includes('account') || low.includes('debt')) {
        return { key: 'credit', label: 'Credit' };
    }
    if (low.includes('split') || low.includes('mixed')) return { key: 'split', label: 'Split' };
    if (low.includes('wallet')) return { key: 'wallet', label: 'Wallet' };
    if (low.includes('layaway') || low.includes('lipa')) return { key: 'layaway', label: 'Layaway' };
    return {
        key: low.replace(/[^a-z0-9]+/g, '_'),
        label: raw.charAt(0).toUpperCase() + raw.slice(1)
    };
}

export function normalizeRetailSalesForSummary(
    sales: RetailSale[],
    stores: RetailStore[] = [],
    users: User[] = []
): NormalizedSummarySale[] {
    const storeMap = new Map<string, string>();
    (stores || []).forEach(st => {
        if (st?.id) storeMap.set(String(st.id), st.name || 'Unnamed Store');
    });

    const userMap = new Map<string, string>();
    (users || []).forEach(u => {
        if (u?.id) userMap.set(String(u.id), u.name || u.email || 'Staff');
    });

    return (sales || []).map(sale => {
        const s: any = sale || {};
        const rawStoreId = String(s.storeId || s.store_id || s.metadata?.storeId || s.metadata?.store_id || '').trim();
        const storeId = rawStoreId || 'unassigned_store';
        const storeName = storeMap.get(rawStoreId) || s.storeName || s.store_name || s.metadata?.storeName || (rawStoreId ? rawStoreId : 'Unassigned / Main Store');

        const rawAgentId = String(
            s.agentId || s.agent_id || s.cashierId || s.cashier_id || s.soldBy || s.sold_by || s.recordedBy || s.recorded_by || s.metadata?.agentId || ''
        ).trim();
        const agentId = rawAgentId || 'walkin_counter';
        const agentName = userMap.get(rawAgentId)
            || s.agentName || s.agent_name || s.cashierName || s.cashier_name || s.soldByName || s.metadata?.agentName || s.metadata?.cashierName
            || (rawAgentId ? rawAgentId : 'Direct / Counter');

        const rawPayment = s.paymentMethod || s.payment_method || s.paymentMode || s.payment_mode || s.mode || s.metadata?.paymentMethod;
        const { key: modeKey, label: modeLabel } = normalizePaymentMode(rawPayment);

        const createdAt = String(s.createdAt || s.created_at || s.date || '');
        const dateKey = createdAt ? createdAt.slice(0, 10) : '';

        const items = Array.isArray(s.items) ? s.items : [];
        const units = items.reduce((sum: number, it: any) => sum + Math.max(0, toNum(it?.quantity ?? it?.qty ?? 1)), 0);
        const amount = Math.max(0, toNum(s.totalAmount ?? s.total_amount ?? s.grandTotal ?? s.grand_total ?? 0));

        return {
            id: String(s.id || ''),
            reference: String(s.receiptNumber || s.receipt_number || s.reference || s.id || '').slice(-12),
            createdAt,
            dateKey,
            storeId,
            storeName,
            agentId,
            agentName,
            modeKey,
            modeLabel,
            customerName: String(s.customerName || s.customer_name || 'Walk-in Customer'),
            itemCount: items.length,
            units: units || (items.length > 0 ? items.length : 0),
            amount,
            raw: sale
        };
    });
}

function addMode(map: Map<string, SaleModeBreakdown>, s: NormalizedSummarySale) {
    let cur = map.get(s.modeKey);
    if (!cur) {
        cur = { modeKey: s.modeKey, modeLabel: s.modeLabel, orders: 0, units: 0, revenue: 0 };
        map.set(s.modeKey, cur);
    }
    cur.orders += 1;
    cur.units += s.units;
    cur.revenue += s.amount;
}

export function buildUnifiedSalesSummary(
    sales: RetailSale[],
    stores: RetailStore[] = [],
    users: User[] = [],
    filters: {
        startDate?: string;
        endDate?: string;
        storeId?: string;
        agentId?: string;
        modeKey?: string;
        search?: string;
    } = {}
): UnifiedSalesSummary {
    const normalized = normalizeRetailSalesForSummary(sales, stores, users);
    const searchLow = String(filters.search || '').trim().toLowerCase();

    const filtered = normalized.filter(s => {
        if (filters.startDate && s.dateKey && s.dateKey < filters.startDate) return false;
        if (filters.endDate && s.dateKey && s.dateKey > filters.endDate) return false;
        if (filters.storeId && filters.storeId !== 'all' && s.storeId !== filters.storeId) return false;
        if (filters.agentId && filters.agentId !== 'all' && s.agentId !== filters.agentId) return false;
        if (filters.modeKey && filters.modeKey !== 'all' && s.modeKey !== filters.modeKey) return false;
        if (searchLow) {
            const hay = `${s.storeName} ${s.agentName} ${s.modeLabel} ${s.customerName} ${s.reference} ${s.id}`.toLowerCase();
            if (!hay.includes(searchLow)) return false;
        }
        return true;
    });

    const storeBuckets = new Map<string, {
        storeId: string; storeName: string; orders: number; units: number; revenue: number;
        agents: Map<string, { agentId: string; agentName: string; orders: number; units: number; revenue: number; modes: Map<string, SaleModeBreakdown> }>;
        modes: Map<string, SaleModeBreakdown>;
        sales: NormalizedSummarySale[];
    }>();

    const agentBuckets = new Map<string, {
        agentId: string; agentName: string; orders: number; units: number; revenue: number;
        modes: Map<string, SaleModeBreakdown>;
        stores: Map<string, { storeId: string; storeName: string; orders: number; units: number; revenue: number }>;
        sales: NormalizedSummarySale[];
    }>();

    const modeBuckets = new Map<string, {
        modeKey: string; modeLabel: string; orders: number; units: number; revenue: number;
        stores: Map<string, { storeId: string; storeName: string; orders: number; units: number; revenue: number }>;
        agents: Map<string, { agentId: string; agentName: string; orders: number; units: number; revenue: number }>;
        sales: NormalizedSummarySale[];
    }>();

    let totalRevenue = 0;
    let totalUnits = 0;

    for (const s of filtered) {
        totalRevenue += s.amount;
        totalUnits += s.units;

        // Store bucket
        let sb = storeBuckets.get(s.storeId);
        if (!sb) {
            sb = {
                storeId: s.storeId,
                storeName: s.storeName,
                orders: 0,
                units: 0,
                revenue: 0,
                agents: new Map(),
                modes: new Map(),
                sales: []
            };
            storeBuckets.set(s.storeId, sb);
        }
        sb.orders += 1;
        sb.units += s.units;
        sb.revenue += s.amount;
        sb.sales.push(s);
        addMode(sb.modes, s);

        let sa = sb.agents.get(s.agentId);
        if (!sa) {
            sa = { agentId: s.agentId, agentName: s.agentName, orders: 0, units: 0, revenue: 0, modes: new Map() };
            sb.agents.set(s.agentId, sa);
        }
        sa.orders += 1;
        sa.units += s.units;
        sa.revenue += s.amount;
        addMode(sa.modes, s);

        // Agent bucket
        let ab = agentBuckets.get(s.agentId);
        if (!ab) {
            ab = {
                agentId: s.agentId,
                agentName: s.agentName,
                orders: 0,
                units: 0,
                revenue: 0,
                modes: new Map(),
                stores: new Map(),
                sales: []
            };
            agentBuckets.set(s.agentId, ab);
        }
        ab.orders += 1;
        ab.units += s.units;
        ab.revenue += s.amount;
        ab.sales.push(s);
        addMode(ab.modes, s);
        const abStore = ab.stores.get(s.storeId) || { storeId: s.storeId, storeName: s.storeName, orders: 0, units: 0, revenue: 0 };
        abStore.orders += 1;
        abStore.units += s.units;
        abStore.revenue += s.amount;
        ab.stores.set(s.storeId, abStore);

        // Mode bucket
        let mb = modeBuckets.get(s.modeKey);
        if (!mb) {
            mb = {
                modeKey: s.modeKey,
                modeLabel: s.modeLabel,
                orders: 0,
                units: 0,
                revenue: 0,
                stores: new Map(),
                agents: new Map(),
                sales: []
            };
            modeBuckets.set(s.modeKey, mb);
        }
        mb.orders += 1;
        mb.units += s.units;
        mb.revenue += s.amount;
        mb.sales.push(s);
        const mbStore = mb.stores.get(s.storeId) || { storeId: s.storeId, storeName: s.storeName, orders: 0, units: 0, revenue: 0 };
        mbStore.orders += 1;
        mbStore.units += s.units;
        mbStore.revenue += s.amount;
        mb.stores.set(s.storeId, mbStore);
        const mbAgent = mb.agents.get(s.agentId) || { agentId: s.agentId, agentName: s.agentName, orders: 0, units: 0, revenue: 0 };
        mbAgent.orders += 1;
        mbAgent.units += s.units;
        mbAgent.revenue += s.amount;
        mb.agents.set(s.agentId, mbAgent);
    }

    const sortRev = <T extends { revenue: number }>(arr: T[]) => arr.sort((a, b) => b.revenue - a.revenue);

    return {
        totalRevenue,
        totalOrders: filtered.length,
        totalUnits,
        sales: filtered,
        stores: sortRev(Array.from(storeBuckets.values()).map(sb => ({
            storeId: sb.storeId,
            storeName: sb.storeName,
            orders: sb.orders,
            units: sb.units,
            revenue: sb.revenue,
            modes: sortRev(Array.from(sb.modes.values())),
            agents: sortRev(Array.from(sb.agents.values()).map(a => ({
                ...a,
                modes: sortRev(Array.from(a.modes.values()))
            }))),
            sales: sb.sales
        }))),
        agents: sortRev(Array.from(agentBuckets.values()).map(ab => ({
            agentId: ab.agentId,
            agentName: ab.agentName,
            orders: ab.orders,
            units: ab.units,
            revenue: ab.revenue,
            modes: sortRev(Array.from(ab.modes.values())),
            stores: sortRev(Array.from(ab.stores.values())),
            sales: ab.sales
        }))),
        modes: sortRev(Array.from(modeBuckets.values()).map(mb => ({
            modeKey: mb.modeKey,
            modeLabel: mb.modeLabel,
            orders: mb.orders,
            units: mb.units,
            revenue: mb.revenue,
            stores: sortRev(Array.from(mb.stores.values())),
            agents: sortRev(Array.from(mb.agents.values())),
            sales: mb.sales
        })))
    };
}
