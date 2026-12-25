import React, { useState, useEffect } from 'react';
import { RetailInventoryItem, RetailSale, RetailCommissionLedger, User, RetailStore, MpesaConfig, Institution, StockReceipt } from '../../types';
import { apiService } from '../../services/apiService';
import * as pdfService from '../../services/pdfService';
import { GridIcon as LayoutDashboard } from '../icons/GridIcon';
import { ArrowTrendingUpIcon as TrendingUp } from '../icons/ArrowTrendingUpIcon';
import { DocumentMagnifyingGlassIcon as PackageSearch } from '../icons/DocumentMagnifyingGlassIcon';
import { UsersIcon as Users } from '../icons/UsersIcon';
import { CurrencyIcon as DollarSign } from '../icons/CurrencyIcon';
import { ShoppingCartIcon as ShoppingCart } from '../icons/ShoppingCartIcon';
import { ExclamationTriangleIcon as AlertTriangle } from '../icons/ExclamationTriangleIcon';
import { BarChart3Icon as BarChart3 } from '../icons/BarChart3Icon';
import { ArrowUpRightIcon as ArrowUpRight } from '../icons/ArrowUpRightIcon';
import { ArrowDownRightIcon as ArrowDownRight } from '../icons/ArrowDownRightIcon';
import { FileTextIcon as FileText } from '../icons/FileTextIcon';
import { CalendarDaysIcon as Calendar } from '../icons/CalendarDaysIcon';
import { MagnifyingGlassIcon as Search } from '../icons/MagnifyingGlassIcon';
import { EyeIcon as Eye } from '../icons/EyeIcon';
import { EnvelopeIcon as Mail } from '../icons/EnvelopeIcon';
import { FunnelIcon as Filter } from '../icons/FunnelIcon';
import { StoreIcon as StoreIcon } from '../icons/StoreIcon';
import { UserIcon } from '../icons/UserIcon';
import { UserGroupIcon } from '../icons/UserGroupIcon';
import { DownloadIcon } from '../icons/DownloadIcon';
import { PrinterIcon } from '../icons/PrinterIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { RetailUnifiedSalesSummary } from './RetailUnifiedSalesSummary';

interface RetailReportsDashboardProps {
    institutionId: string;
    users: User[];
    isEducation?: boolean;
    lockedStoreId?: string | null;
}

export function RetailReportsDashboard({ institutionId, users, isEducation, lockedStoreId }: RetailReportsDashboardProps) {
    const [activeTab, setActiveTab] = useState<'revenue' | 'inventory' | 'agents' | 'statements' | 'inventory_reports' | 'issuance' | 'receipt' | 'pos_receipts' | 'eod_sold'>('revenue');
    const [overviewRange, setOverviewRange] = useState<'today' | '7d' | '30d' | 'month' | 'all'>('30d');
    const [isLoading, setIsLoading] = useState(true);
    const tabsScrollRef = React.useRef<HTMLDivElement>(null);
    const [canScrollTabsLeft, setCanScrollTabsLeft] = useState(false);
    const [canScrollTabsRight, setCanScrollTabsRight] = useState(true);

    const updateTabScrollArrows = React.useCallback(() => {
        const el = tabsScrollRef.current;
        if (!el) return;
        setCanScrollTabsLeft(el.scrollLeft > 4);
        setCanScrollTabsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, []);

    useEffect(() => {
        const timer = setTimeout(updateTabScrollArrows, 100);
        window.addEventListener('resize', updateTabScrollArrows);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('resize', updateTabScrollArrows);
        };
    }, [updateTabScrollArrows, isLoading]);

    const scrollTabsBy = (delta: number) => {
        const el = tabsScrollRef.current;
        if (!el) return;
        el.scrollBy({ left: delta, behavior: 'smooth' });
        setTimeout(updateTabScrollArrows, 250);
    };
    const [institution, setInstitution] = useState<Institution | null>(null);

    // Data State
    const [sales, setSales] = useState<RetailSale[]>([]);
    const [inventory, setInventory] = useState<RetailInventoryItem[]>([]);
    const [commissions, setCommissions] = useState<RetailCommissionLedger[]>([]);
    const [stores, setStores] = useState<RetailStore[]>([]);
    const [stockReceipts, setStockReceipts] = useState<StockReceipt[]>([]);

    const fetchReportData = async () => {
        setIsLoading(true);
        try {
            // Auto-migration to ensure retail_stock_receipts table exists with flexible RLS
            const migrationSql = `
                CREATE TABLE IF NOT EXISTS public.retail_stock_receipts (
                    id TEXT PRIMARY KEY,
                    institution_id TEXT NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
                    supplier_id TEXT REFERENCES public.suppliers(id) ON DELETE SET NULL,
                    supplier_name TEXT,
                    reference_number TEXT NOT NULL,
                    receipt_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
                    items JSONB NOT NULL DEFAULT '[]'::jsonb,
                    recorded_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
                    status TEXT DEFAULT 'completed',
                    notes TEXT,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                ALTER TABLE public.retail_stock_receipts ENABLE ROW LEVEL SECURITY;

                DROP POLICY IF EXISTS "Users can view their institution''s retail_stock_receipts" ON public.retail_stock_receipts;
                CREATE POLICY "Users can view their institution''s retail_stock_receipts"
                    ON public.retail_stock_receipts FOR SELECT
                    USING (
                        institution_id::text = public.get_curr_user_inst_id()
                        OR (public.get_curr_user_inst_id() IS NULL AND (auth.role() = 'anon' OR auth.role() = 'authenticated'))
                    );

                DROP POLICY IF EXISTS "Admins/Agents can manage their institution''s retail_stock_receipts" ON public.retail_stock_receipts;
                CREATE POLICY "Admins/Agents can manage their institution''s retail_stock_receipts"
                    ON public.retail_stock_receipts FOR ALL
                    USING (
                        institution_id::text = public.get_curr_user_inst_id()
                        OR (public.get_curr_user_inst_id() IS NULL AND (auth.role() = 'anon' OR auth.role() = 'authenticated'))
                    );

                GRANT ALL ON TABLE public.retail_stock_receipts TO anon, authenticated, service_role;
                NOTIFY pgrst, 'reload schema';
            `;
            await apiService.runMigration(migrationSql).catch(() => {});

            const [salesData, invData, commData, storesData, insts, receiptsData, stockTxData, genInvData] = await Promise.all([
                apiService.fetchModuleRecords<RetailSale>('retail_sales', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailCommissionLedger>('retail_commission_ledger', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailStore>('retail_stores', institutionId).catch(() => []),
                apiService.fetchInstitutions(institutionId).catch(() => []),
                apiService.fetchModuleRecords<StockReceipt>('retail_stock_receipts', institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('stock_transactions', institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('inventory', institutionId).catch(() => [])
            ]);

            const instData = insts[0] || null;
            const currentUser = apiService.getSession();
            const roleLow = String(currentUser?.role || '').toLowerCase();
            const isHeadOfficeDirectorOrAdmin =
                ['admin', 'super_admin', 'director', 'managing_director', 'owner', 'principal', 'head_teacher'].includes(roleLow) ||
                (typeof window !== 'undefined' && Boolean(localStorage.getItem('eduai_super_admin_session'))) ||
                Boolean(isEducation);
            const userAssignedStoreId = String(lockedStoreId || currentUser?.departmentId || (currentUser as any)?.department_id || '').trim() || null;
            const enforcedStoreId = !isHeadOfficeDirectorOrAdmin && userAssignedStoreId ? userAssignedStoreId : null;

            const filteredSales = enforcedStoreId
                ? (salesData || []).filter((s: RetailSale) => (s.storeId || (s as any).store_id) === enforcedStoreId)
                : (salesData || []);

            const filteredStores = enforcedStoreId
                ? (storesData || []).filter((s: RetailStore) => s.id === enforcedStoreId)
                : (storesData || []);

            const lockedStoreObj = enforcedStoreId ? filteredStores.find((s: RetailStore) => s.id === enforcedStoreId) : null;
            const storeScopedUserIds = enforcedStoreId
                ? new Set((users || []).filter(u => String(u.departmentId || (u as any).department_id || '').trim() === enforcedStoreId).map(u => u.id))
                : null;

            // Merge retail_inventory_items with general inventory items for comprehensive resolution
            const combinedInventoryMap = new Map<string, any>();
            (invData || []).forEach(item => { if (item?.id) combinedInventoryMap.set(item.id, item); });
            (genInvData || []).forEach(item => {
                if (item?.id && !combinedInventoryMap.has(item.id)) {
                    combinedInventoryMap.set(item.id, {
                        ...item,
                        id: item.id,
                        name: item.name || item.itemName || 'Inventory Item',
                        quantity: Number(item.quantity || item.qty || 0),
                        costPrice: Number(item.costPrice || item.unitCost || item.cost || 0),
                        sellingPrice: Number(item.sellingPrice || item.price || 0)
                    });
                }
            });
            const rawUnifiedInventory = Array.from(combinedInventoryMap.values());
            const unifiedInventory = enforcedStoreId
                ? rawUnifiedInventory.filter((item: any) => {
                    const iStore = item.storeId || item.store_id;
                    return (
                        iStore === enforcedStoreId ||
                        (lockedStoreObj?.name && String(item.storeName || item.location || '').toLowerCase() === lockedStoreObj.name.toLowerCase()) ||
                        (Array.isArray(item.storeStocks) && item.storeStocks.some((ss: any) => (ss.storeId || ss.store_id) === enforcedStoreId))
                    );
                })
                : rawUnifiedInventory;

            // Merge stock receipts from DB, local fallback storage, and stock_transactions
            let mergedReceipts: StockReceipt[] = [...(receiptsData || [])];
            
            // Check fallback local storage
            try {
                const localReceipts = JSON.parse(localStorage.getItem('eduai_fallback_stock_receipts') || '[]');
                if (Array.isArray(localReceipts) && localReceipts.length > 0) {
                    const existingIds = new Set(mergedReceipts.map(r => r.id));
                    const uniqueLocal = localReceipts.filter((r: any) => !existingIds.has(r.id));
                    mergedReceipts = [...mergedReceipts, ...uniqueLocal];
                }
            } catch (e) {
                console.error("Failed to parse local fallback receipts:", e);
            }

            // Convert stock_transactions with 'Receipt' / 'Stock_In' / 'In' / 'Restock' / 'Receive' into StockReceipts if missing
            if (Array.isArray(stockTxData) && stockTxData.length > 0) {
                const existingIds = new Set(mergedReceipts.map(r => r.id));
                const inTx = stockTxData.filter((t: any) => {
                    const type = (t.type || '').toLowerCase();
                    return type === 'receipt' || type === 'in' || type === 'stock_in' || type === 'restock' || type === 'receive';
                });

                inTx.forEach((tx: any) => {
                    if (!existingIds.has(tx.id)) {
                        const rawDate = tx.date || tx.created_at || tx.createdAt || new Date().toISOString();
                        const qty = Number(tx.quantity || tx.qty || 1);
                        const cost = Number(tx.unitCost || tx.unit_cost || tx.price || 0);
                        const invMatch = unifiedInventory.find((i: any) => i.id === (tx.itemId || tx.item_id));
                        const itemName = tx.itemName || tx.item_name || invMatch?.name || 'Inventory Item';

                        mergedReceipts.push({
                            id: tx.id || `st-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            institutionId,
                            supplierId: tx.supplierId || tx.supplier_id || '',
                            supplierName: tx.supplierName || tx.supplier_name || tx.source || tx.receivedFrom || tx.recipient || 'Store Restock Delivery',
                            referenceNumber: tx.referenceNumber || tx.reference_number || tx.batchNumber || tx.batch_number || `TX-${tx.id?.slice(-6) || 'REC'}`,
                            receiptDate: rawDate,
                            totalAmount: qty * cost,
                            items: [{
                                itemId: tx.itemId || tx.item_id || invMatch?.id || '',
                                itemName,
                                quantity: qty,
                                unitCost: cost
                            }],
                            recordedBy: tx.userId || tx.recordedBy || tx.recorded_by || '',
                            status: 'completed',
                            notes: tx.notes || '',
                            createdAt: rawDate,
                            signature: tx.signature || null
                        } as any);
                    }
                });
            }

            const scopedCommissions = enforcedStoreId
                ? (commData || []).filter((c: any) => {
                    const cStore = c.storeId || c.store_id;
                    const cAgent = c.agentId || c.agent_id || c.userId || c.user_id;
                    return cStore === enforcedStoreId || (storeScopedUserIds && cAgent && storeScopedUserIds.has(cAgent));
                })
                : (commData || []);

            const scopedReceipts = enforcedStoreId
                ? mergedReceipts.filter((r: any) => {
                    const rStore = r.storeId || r.store_id;
                    const rBy = r.recordedBy || r.recorded_by;
                    return rStore === enforcedStoreId || (storeScopedUserIds && rBy && storeScopedUserIds.has(rBy));
                })
                : mergedReceipts;

            // Sort sales by newest first for better processing
            setSales(filteredSales.sort((a: RetailSale, b: RetailSale) => {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA;
            }));
            setInventory(unifiedInventory);
            setCommissions(scopedCommissions);
            setStores(filteredStores);
            setInstitution(instData);
            setStockReceipts(scopedReceipts.sort((a: any, b: any) => {
                const dateA = new Date(a.receiptDate || a.receipt_date || a.createdAt || a.created_at || 0).getTime();
                const dateB = new Date(b.receiptDate || b.receipt_date || b.createdAt || b.created_at || 0).getTime();
                return dateB - dateA;
            }));
        } catch (error) {
            console.error("Failed to fetch retail reports data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchReportData();

        const handleInventoryUpdated = () => {
            fetchReportData();
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('inventory_updated', handleInventoryUpdated);
            window.addEventListener('storage', handleInventoryUpdated);
        }

        return () => {
            if (typeof window !== 'undefined') {
                window.removeEventListener('inventory_updated', handleInventoryUpdated);
                window.removeEventListener('storage', handleInventoryUpdated);
            }
        };
    }, [institutionId]);

    // --- REVENUE Calculations ---
    const validSales = sales.filter(s => {
        const st = String((s as any).status || (s as any).paymentStatus || (s as any).payment_status || 'completed').toLowerCase();
        return !['cancelled', 'canceled', 'void', 'voided', 'refunded', 'failed'].includes(st);
    });
    const toSafeNum = (v: any) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
    };
    const totalRevenue = validSales.reduce((sum, sale) => sum + Math.max(0, toSafeNum(sale.totalAmount ?? (sale as any).total_amount ?? (sale as any).grandTotal ?? 0)), 0);
    const totalSalesCount = validSales.length;
    const averageOrderValue = totalSalesCount > 0 ? totalRevenue / totalSalesCount : 0;

    // Top products
    const productSalesCount: Record<string, { name: string, qty: number, revenue: number }> = {};
    validSales.forEach(sale => {
        const lineItems = Array.isArray(sale.items) ? sale.items : [];
        lineItems.forEach(item => {
            const key = item.itemId || item.name || 'unknown';
            if (!productSalesCount[key]) {
                productSalesCount[key] = { name: item.name || 'Item', qty: 0, revenue: 0 };
            }
            const qty = Math.max(0, toSafeNum(item.quantity));
            const price = Math.max(0, toSafeNum(item.unitPrice ?? (item as any).price));
            productSalesCount[key].qty += qty;
            productSalesCount[key].revenue += (price * qty);
        });
    });

    const topProducts = Object.values(productSalesCount)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);

    // --- INVENTORY Calculations ---
    const totalInventoryItems = inventory.length;
    const totalInventoryUnits = inventory.reduce((sum, item) => sum + Math.max(0, toSafeNum(item.quantity)), 0);

    // Calculate values (Cost VS SRP) with safe numeric parsing & price fallbacks
    const firstPos = (...vals: any[]) => {
        for (const v of vals) {
            const n = toSafeNum(v);
            if (n > 0) return n;
        }
        return 0;
    };
    const totalCostValue = inventory.reduce((sum, item: any) => {
        const qty = Math.max(0, toSafeNum(item.quantity));
        const unitCost = firstPos(item.costPrice, item.cost_price, item.buyingPrice, item.basePrice, item.base_price);
        return sum + (unitCost * qty);
    }, 0);
    const totalRetailValue = inventory.reduce((sum, item: any) => {
        const qty = Math.max(0, toSafeNum(item.quantity));
        const unitSrp = firstPos(item.srpPrice, item.srp_price, item.sellingPrice, item.selling_price, item.basePrice, item.base_price, item.price, item.costPrice, item.cost_price);
        return sum + (unitSrp * qty);
    }, 0);
    const projectedProfit = totalRetailValue - totalCostValue;

    const lowStockItems = inventory.filter(item => Math.max(0, toSafeNum(item.quantity)) <= toSafeNum(item.reorderLevel || 5));

    // --- AGENT Calculations ---
    const agentStats: Record<string, { name: string, salesCount: number, totalRevenue: number, totalCommission: number, pendingCommission: number }> = {};

    // Initialize agents
    users.filter(u => u.role === 'teacher' || u.role === 'lecturer').forEach(agent => {
        agentStats[agent.id] = {
            name: agent.name,
            salesCount: 0,
            totalRevenue: 0,
            totalCommission: 0,
            pendingCommission: 0
        };
    });

    // Add sales data
    validSales.forEach(sale => {
        if (sale.agentId && agentStats[sale.agentId]) {
            agentStats[sale.agentId].salesCount += 1;
            agentStats[sale.agentId].totalRevenue += Math.max(0, toSafeNum(sale.totalAmount ?? (sale as any).total_amount ?? 0));
        }
    });

    // Add commission data
    commissions.forEach(comm => {
        if (agentStats[comm.agentId]) {
            const amt = toSafeNum(comm.commissionAmount ?? (comm as any).commission_amount ?? 0);
            agentStats[comm.agentId].totalCommission += amt;
            if (!comm.isPaid) {
                agentStats[comm.agentId].pendingCommission += amt;
            }
        }
    });

    const activeAgents = Object.values(agentStats)
        .filter(stat => stat.salesCount > 0 || stat.totalCommission > 0)
        .sort((a, b) => b.totalRevenue - a.totalRevenue);

    // --- SALES STATEMENTS MANAGER COMPONENT ---
    const SalesStatementsManager = () => {
        const [summaryViewMode, setSummaryViewMode] = useState<'unified' | 'pdf'>('unified');
        const [targetType, setTargetType] = useState<'general' | 'store' | 'agent' | 'student' | 'teacher'>('general');
        const [targetId, setTargetId] = useState('');
        const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
        const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
        const [isProcessing, setIsProcessing] = useState(false);

        const retailAgentOptions = React.useMemo(() => {
            const seen = new Map<string, string>();
            validSales.forEach(s => {
                const aid = String(s.agentId || (s as any).agent_id || s.cashierId || (s as any).cashier_id || '').trim();
                if (!aid) return;
                const u = users.find(usr => usr.id === aid);
                if (!seen.has(aid)) seen.set(aid, u?.name || (s as any).agentName || aid);
            });
            Object.entries(agentStats).forEach(([id, stat]) => {
                if (!seen.has(id) && (stat.salesCount > 0 || stat.totalCommission > 0)) seen.set(id, stat.name);
            });
            return Array.from(seen.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
        }, [validSales, users]);

        const getFilteredSales = () => {
            return validSales.filter(s => {
                const rawCreated = s.createdAt || (s as any).created_at || '';
                const date = rawCreated ? String(rawCreated).split('T')[0] : '';
                const inRange = !date || (date >= startDate && date <= endDate);
                if (!inRange) return false;

                if (targetType === 'store' && targetId) return (s.storeId || (s as any).store_id) === targetId;
                if (targetType === 'agent' && targetId) return (s.agentId || (s as any).agent_id) === targetId;
                if (targetType === 'student' && targetId) {
                    return (s as any).metadata?.studentId === targetId || s.customerId === targetId;
                }
                if (targetType === 'teacher' && targetId) {
                    return (s as any).metadata?.studentId === targetId || s.customerId === targetId;
                }
                return true;
            });
        };

        const filteredSales = getFilteredSales();

        const handlePreview = async () => {
            if (targetType !== 'general' && !targetId) {
                alert(`Please select a ${targetType === 'store' ? (isEducation ? 'store/department' : 'store') : targetType === 'student' ? 'student' : targetType === 'teacher' ? 'teacher' : 'agent'}`);
                return;
            }
            if (!institution) return;

            try {
                setIsProcessing(true);
                const targetObj = targetType === 'store' 
                    ? stores.find(s => s.id === targetId) 
                    : targetType === 'student' || targetType === 'teacher' || targetType === 'agent'
                    ? users.find(u => u.id === targetId) 
                    : null;
                
                const dataUri = await pdfService.generateRetailSalesStatementPdf(
                    targetType,
                    targetObj as any,
                    filteredSales,
                    startDate,
                    endDate,
                    institution
                );

                // More reliable preview using Blobs
                const blob = await (await fetch(dataUri)).blob();
                const previewUrl = URL.createObjectURL(blob);
                window.open(previewUrl);
            } catch (err: any) {
                alert("Failed to generate PDF: " + err.message);
            } finally {
                setIsProcessing(false);
            }
        };

        return (
            <div className="space-y-6 animate-in fade-in duration-500">
                {!isEducation && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <button
                                type="button"
                                onClick={() => setSummaryViewMode('unified')}
                                className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${summaryViewMode === 'unified' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'}`}
                            >
                                Unified Sales Summary (Store • Agent • Mode)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSummaryViewMode('pdf')}
                                className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${summaryViewMode === 'pdf' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'}`}
                            >
                                Detailed Statement PDF
                            </button>
                        </div>
                    </div>
                )}

                {!isEducation && summaryViewMode === 'unified' ? (
                    <RetailUnifiedSalesSummary
                        sales={validSales}
                        stores={stores}
                        users={users}
                        institution={institution}
                        isEducation={isEducation}
                    />
                ) : (
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* Controls */}
                    <div className="lg:col-span-1 bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl flex flex-col gap-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Report Type</label>
                            <div className="grid grid-cols-1 gap-1 bg-slate-100 dark:bg-slate-900 rounded-2xl p-1">
                                <button onClick={() => { setTargetType('general'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'general' ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm' : 'text-slate-400'}`}>General</button>
                                {isEducation ? (
                                    <>
                                        <button onClick={() => { setTargetType('store'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'store' ? 'bg-white dark:bg-slate-800 text-emerald-600 shadow-sm' : 'text-slate-400'}`}>Per Store / Dept</button>
                                        <button onClick={() => { setTargetType('student'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'student' ? 'bg-white dark:bg-slate-800 text-amber-600 shadow-sm' : 'text-slate-400'}`}>Per Student</button>
                                        <button onClick={() => { setTargetType('teacher'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'teacher' ? 'bg-white dark:bg-slate-800 text-violet-600 shadow-sm' : 'text-slate-400'}`}>Per Teacher</button>
                                    </>
                                ) : (
                                    <>
                                        <button onClick={() => { setTargetType('store'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'store' ? 'bg-white dark:bg-slate-800 text-emerald-600 shadow-sm' : 'text-slate-400'}`}>Per Store</button>
                                        <button onClick={() => { setTargetType('agent'); setTargetId(''); }} className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${targetType === 'agent' ? 'bg-white dark:bg-slate-800 text-amber-600 shadow-sm' : 'text-slate-400'}`}>Per Agent</button>
                                    </>
                                )}
                            </div>
                        </div>

                        {targetType !== 'general' && (
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">
                                    Select {targetType === 'store' ? (isEducation ? 'Store / Department' : 'Store') : targetType === 'student' ? 'Student' : targetType === 'teacher' ? 'Teacher' : 'Agent'}
                                </label>
                                <select 
                                    value={targetId}
                                    onChange={(e) => setTargetId(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl p-4 font-bold outline-none transition-all text-sm appearance-none"
                                >
                                    <option value="">--- Select {targetType === 'store' ? (isEducation ? 'Store / Department' : 'Store') : targetType === 'student' ? 'Student' : targetType === 'teacher' ? 'Teacher' : 'Agent'} ---</option>
                                    {targetType === 'store' ? (
                                        stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)
                                    ) : targetType === 'student' ? (
                                        users.filter(u => u.role === 'student').map(u => (
                                            <option key={u.id} value={u.id}>
                                                {u.name} {u.admissionNumber ? `(${u.admissionNumber})` : (u as any).admission_number ? `(${(u as any).admission_number})` : ''}
                                            </option>
                                        ))
                                    ) : targetType === 'teacher' ? (
                                        users.filter(u => u.role === 'teacher').map(u => (
                                            <option key={u.id} value={u.id}>
                                                {u.name}
                                            </option>
                                        ))
                                    ) : (
                                        retailAgentOptions.map(a => (
                                            <option key={a.id} value={a.id}>{a.name}</option>
                                        ))
                                    )}
                                </select>
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Start Date</label>
                                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl p-4 font-bold outline-none transition-all text-sm" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">End Date</label>
                                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl p-4 font-bold outline-none transition-all text-sm" />
                            </div>
                        </div>

                        <div className="pt-4 space-y-3">
                            <button 
                                onClick={handlePreview}
                                disabled={isProcessing}
                                className="w-full py-4 bg-slate-900 dark:bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isProcessing ? (
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                    <Eye className="w-4 h-4" />
                                )}
                                Preview Statement
                            </button>
                            <button 
                                className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                            >
                                <Mail className="w-4 h-4" /> Email Statement
                            </button>
                        </div>
                    </div>

                    {/* Preview Area */}
                    <div className="lg:col-span-3 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden flex flex-col">
                        <div className="p-8 border-b border-slate-50 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-widest uppercase italic">Transaction Preview</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">
                                    {startDate} to {endDate} • {filteredSales.length} Transactions
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest italic">
                                    {isEducation ? 'Total Issued Value' : 'Total Revenue'}
                                </p>
                                <p className="text-2xl font-black text-slate-900 dark:text-white italic">
                                    KES {filteredSales.reduce((acc, s) => acc + Math.max(0, toSafeNum(s.totalAmount ?? (s as any).total_amount ?? 0)), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                            </div>
                        </div>

                        <div className="flex-1 overflow-auto max-h-[600px]">
                            <table className="w-full text-left">
                                <thead className="sticky top-0 bg-white dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700 z-10">
                                    <tr>
                                        <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                        <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Description</th>
                                        <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Payment</th>
                                        <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Amount (Credit)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                                    {filteredSales.map(t => (
                                        <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                            <td className="p-6 text-[10px] font-bold text-slate-500">{new Date(t.createdAt).toLocaleDateString()}</td>
                                            <td className="p-6">
                                                <p className="text-xs font-black text-slate-900 dark:text-white uppercase italic">
                                                    {isEducation ? 'Issuance' : 'Sale'} - {t.customerName || 'Walk-in Customer'}
                                                </p>
                                                <p className="text-[9px] text-slate-400 font-bold uppercase">{t.items.length} items • {stores.find(s => s.id === t.storeId)?.name || 'N/A'}</p>
                                            </td>
                                            <td className="p-6">
                                                <span className="px-2 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-lg text-[8px] font-black uppercase tracking-widest">{t.paymentMethod}</span>
                                            </td>
                                            <td className="p-6 text-right text-sm font-black text-emerald-600 italic">
                                                KES {toSafeNum(t.totalAmount ?? (t as any).total_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredSales.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="p-20 text-center text-slate-400 text-xs font-bold uppercase tracking-widest italic">No transactions found for this period</td>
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

    const InventoryReportsManager = () => {
        const [filterStoreId, setFilterStoreId] = useState(lockedStoreId || '');
        const [isFiltering, setIsFiltering] = useState(false);
        
        const filteredInventory = (filterStoreId && filterStoreId !== 'all')
            ? inventory.filter(item => 
                item.storeId === filterStoreId || 
                (item as any).store_id === filterStoreId ||
                item.storeName?.toLowerCase() === filterStoreId.toLowerCase() ||
                (item as any).location?.toLowerCase() === filterStoreId.toLowerCase()
            )
            : inventory;

        const totalUnitsCount = filteredInventory.reduce((sum, item) => sum + Math.max(0, toSafeNum(item.quantity)), 0);
        const costBasis = filteredInventory.reduce((sum, item: any) => sum + (firstPos(item.costPrice, item.cost_price, item.basePrice) * Math.max(0, toSafeNum(item.quantity))), 0);
        const retailVal = filteredInventory.reduce((sum, item: any) => sum + (firstPos(item.srpPrice, item.srp_price, item.sellingPrice, item.basePrice, item.price, item.costPrice) * Math.max(0, toSafeNum(item.quantity))), 0);
        const profit = retailVal - costBasis;
        const criticalItems = filteredInventory.filter(item => Math.max(0, toSafeNum(item.quantity)) <= toSafeNum(item.reorderLevel || 5));
        const marginPercent = retailVal > 0 ? ((profit / retailVal) * 100).toFixed(1) : '0.0';

        const handleDownloadReport = async () => {
            if (!institution) return;
            try {
                setIsFiltering(true);
                const dataUri = await pdfService.generateRetailInventoryReportPdf(
                    filteredInventory,
                    stores,
                    institution
                );
                
                // More reliable preview using Blobs
                const blob = await (await fetch(dataUri)).blob();
                const previewUrl = URL.createObjectURL(blob);
                window.open(previewUrl);
            } catch (err: any) {
                alert("Failed to generate report: " + err.message);
            } finally {
                setIsFiltering(false);
            }
        };

        return (
            <div className="space-y-8 animate-in fade-in duration-500">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-indigo-600 p-8 rounded-[2.5rem] shadow-xl text-white">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">Total Inventory Value (SRP)</p>
                        <h3 className="text-3xl font-black italic">KES {retailVal?.toLocaleString()}</h3>
                        <p className="text-[10px] font-bold text-indigo-100 uppercase mt-4">Across {totalUnitsCount} units</p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Total Asset Cost</p>
                        <h3 className="text-3xl font-black text-slate-900 dark:text-white italic">KES {costBasis?.toLocaleString()}</h3>
                        <p className="text-[10px] font-bold text-emerald-600 uppercase mt-4">Margin: {marginPercent}%</p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Critical Stock Alerts</p>
                        <h3 className="text-3xl font-black text-rose-600 italic">{criticalItems.length}</h3>
                        <p className="text-[10px] font-bold text-rose-400 uppercase mt-4">Items below reorder level</p>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden">
                    <div className="p-8 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center">
                        <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-widest uppercase italic">Inventory Valuation Report</h3>
                        <div className="flex gap-4">
                            <select 
                                value={lockedStoreId || filterStoreId}
                                onChange={(e) => { if (!lockedStoreId) setFilterStoreId(e.target.value); }}
                                disabled={Boolean(lockedStoreId)}
                                className="bg-slate-50 dark:bg-slate-900 border-none rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-widest outline-none disabled:opacity-80"
                            >
                                {!lockedStoreId && <option value="">All Stores</option>}
                                {stores.map(s => <option key={s.id} value={s.id}>{lockedStoreId ? `🔒 ${s.name}` : s.name}</option>)}
                            </select>
                            <button 
                                onClick={handleDownloadReport}
                                disabled={isFiltering}
                                className="p-3 bg-slate-900 text-white rounded-xl hover:scale-105 transition-all shadow-lg disabled:opacity-50"
                            >
                                {isFiltering ? (
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                    <FileText className="w-4 h-4" />
                                )}
                            </button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                <tr>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Item / SKU</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Category</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Quantity</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Unit Cost</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Unit SRP</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Total Cost Value</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Total Retail Value</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                                {filteredInventory.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                                        <td className="p-6">
                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase italic">{item.name}</p>
                                            <p className="text-[10px] text-slate-400 font-mono tracking-tighter">{item.sku}</p>
                                        </td>
                                        <td className="p-6">
                                            <span className="px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full text-[8px] font-black uppercase tracking-widest">{item.category}</span>
                                        </td>
                                        <td className="p-6 font-bold">
                                            <span className={`px-2 py-1 rounded-lg text-xs ${item.quantity <= item.reorderLevel ? 'bg-rose-50 text-rose-600' : 'text-slate-600'}`}>
                                                {item.quantity} {item.unit}
                                            </span>
                                        </td>
                                        <td className="p-6 text-right text-xs font-bold text-slate-400 italic">KES {(item.costPrice || 0)?.toLocaleString()}</td>
                                        <td className="p-6 text-right text-xs font-bold text-indigo-600 italic">KES {(item.srpPrice || 0)?.toLocaleString()}</td>
                                        <td className="p-6 text-right text-xs font-bold text-slate-900 dark:text-white italic">KES {((item.costPrice || 0) * (item.quantity || 0))?.toLocaleString()}</td>
                                        <td className="p-6 text-right text-sm font-black text-indigo-650 dark:text-indigo-400 italic">KES {((item.srpPrice || 0) * (item.quantity || 0))?.toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    const IssuanceLedgerManager = () => {
        const [searchQuery, setSearchQuery] = useState('');
        const [filterStoreId, setFilterStoreId] = useState(lockedStoreId || '');
        const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
        const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

        // Flatten and filter the issuance records
        const issuanceRows = sales
            .filter(sale => {
                const isIssuance = sale.paymentMethod === 'issuance' || (sale as any).metadata?.isEducationIssuance;
                if (!isIssuance) return false;

                // Date filter
                const date = sale.createdAt ? sale.createdAt.split('T')[0] : '';
                const inRange = date >= startDate && date <= endDate;
                if (!inRange) return false;

                // Store filter
                if (filterStoreId && sale.storeId !== filterStoreId) return false;

                return true;
            })
            .flatMap(sale => 
                (sale.items || []).map(item => {
                    const invItem = inventory.find(i => i.id === item.itemId);
                    const currentQty = invItem ? invItem.quantity : 0;
                    const endQty = Math.max(0, currentQty - item.quantity);

                    return {
                        id: `${sale.id}-${item.itemId}`,
                        recipientName: sale.customerName || 'N/A',
                        itemIssued: item.name,
                        qty: item.quantity,
                        currentQty,
                        endQty,
                        signature: (sale as any).signature,
                        date: sale.createdAt ? new Date(sale.createdAt).toLocaleDateString() : '—'
                    };
                })
            )
            .filter(row => {
                const matchesSearch = row.recipientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    row.itemIssued.toLowerCase().includes(searchQuery.toLowerCase());
                return matchesSearch;
            });

        return (
            <div className="space-y-8 animate-in fade-in duration-500">
                {/* Filters */}
                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl flex flex-col md:flex-row gap-6 justify-between items-end">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Search Ledger</label>
                            <div className="relative">
                                <Search className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search recipient or item..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Store / Department</label>
                            <select
                                value={lockedStoreId || filterStoreId}
                                onChange={(e) => { if (!lockedStoreId) setFilterStoreId(e.target.value); }}
                                disabled={Boolean(lockedStoreId)}
                                className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl p-3.5 font-bold outline-none transition-all text-sm appearance-none disabled:opacity-80"
                            >
                                {!lockedStoreId && <option value="">All Stores</option>}
                                {stores.map(s => <option key={s.id} value={s.id}>{lockedStoreId ? `🔒 ${s.name}` : s.name}</option>)}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Start Date</label>
                            <div className="relative">
                                <Calendar className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">End Date</label>
                            <div className="relative">
                                <Calendar className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-indigo-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Ledger Table */}
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden">
                    <div className="p-8 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center">
                        <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-widest uppercase italic">School Issuance Ledger</h3>
                        <span className="px-4 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                            {issuanceRows.length} Items Issued
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                <tr>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Recipient Name</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Item Issued</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Qty</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Current Qty</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">End Qty</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Recipient Signature</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                                {issuanceRows.map(row => (
                                    <tr key={row.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                                        <td className="p-6">
                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase italic">{row.recipientName}</p>
                                        </td>
                                        <td className="p-6">
                                            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{row.itemIssued}</p>
                                        </td>
                                        <td className="p-6 text-center font-bold text-slate-600 dark:text-slate-400">
                                            {row.qty}
                                        </td>
                                        <td className="p-6 text-center font-bold text-slate-600 dark:text-slate-400">
                                            {row.currentQty}
                                        </td>
                                        <td className="p-6 text-center font-bold text-slate-900 dark:text-white">
                                            {row.endQty}
                                        </td>
                                        <td className="p-6 text-center">
                                            {row.signature ? (
                                                <img 
                                                    src={row.signature} 
                                                    className="max-h-8 border border-slate-100 dark:border-slate-700 rounded p-0.5 bg-white mx-auto object-contain" 
                                                    alt="Signature" 
                                                />
                                            ) : (
                                                <span className="text-[10px] text-slate-400 font-bold uppercase">No Signature</span>
                                            )}
                                        </td>
                                        <td className="p-6 text-xs text-slate-500 dark:text-slate-400 font-mono">
                                            {row.date}
                                        </td>
                                    </tr>
                                ))}
                                {issuanceRows.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="p-12 text-center text-slate-400 font-bold uppercase tracking-widest">
                                            No issuance records found for the selected filters
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    // ----------------------------------------------------------------
    // RECEIPT LEDGER — sourced from retail_stock_receipts & inventory transactions
    // ----------------------------------------------------------------
    const ReceiptLedgerManager = () => {
        const [searchQuery, setSearchQuery] = useState('');
        const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
        const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
        const [allTime, setAllTime] = useState(false);

        // Normalize and flatten stock receipts into one row per item received
        const receiptRows = (stockReceipts || [])
            .filter(receipt => {
                if (allTime) return true;
                const rawDate = receipt.receiptDate || (receipt as any).receipt_date || receipt.createdAt || (receipt as any).created_at || (receipt as any).date || '';
                let dateStr = '';
                if (rawDate) {
                    if (typeof rawDate === 'string') {
                        dateStr = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
                    } else if (rawDate instanceof Date) {
                        dateStr = rawDate.toISOString().split('T')[0];
                    }
                }
                if (!dateStr) return true; // Do not drop records with empty dates
                if (startDate && dateStr < startDate) return false;
                if (endDate && dateStr > endDate) return false;
                return true;
            })
            .flatMap(receipt => {
                let itemsList: any[] = [];
                const rawItems = receipt.items;
                if (Array.isArray(rawItems)) {
                    itemsList = rawItems;
                } else if (typeof rawItems === 'string') {
                    try {
                        const parsed = JSON.parse(rawItems);
                        if (Array.isArray(parsed)) itemsList = parsed;
                    } catch (e) {}
                }

                // If receipt has direct item fields rather than items array (e.g. from stock_transactions)
                if (itemsList.length === 0 && ((receipt as any).itemId || (receipt as any).item_id || (receipt as any).itemName || (receipt as any).item_name)) {
                    itemsList = [{
                        itemId: (receipt as any).itemId || (receipt as any).item_id,
                        itemName: (receipt as any).itemName || (receipt as any).item_name || (receipt as any).name,
                        quantity: (receipt as any).quantity || (receipt as any).qty || 1,
                        unitCost: (receipt as any).unitCost || (receipt as any).unit_cost || 0
                    }];
                }

                const supplierName = receipt.supplierName || (receipt as any).supplier_name || (receipt as any).supplier || (receipt as any).source || (receipt as any).receivedFrom || 'Supplier / Delivery';
                const refNum = receipt.referenceNumber || (receipt as any).reference_number || (receipt as any).reference || receipt.id || '—';
                const rawDate = receipt.receiptDate || (receipt as any).receipt_date || receipt.createdAt || (receipt as any).created_at || (receipt as any).date || '';
                const formattedDate = rawDate ? (
                    typeof rawDate === 'string' && rawDate.includes('T')
                        ? new Date(rawDate).toLocaleDateString()
                        : String(rawDate).split('T')[0]
                ) : '—';

                return itemsList.map((item, idx) => {
                    const itemId = item.itemId || item.item_id || item.id || '';
                    const invItem = inventory.find(i => i.id === itemId || (i.name && item.itemName && i.name.toLowerCase() === item.itemName.toLowerCase()));
                    const totalEnding = invItem ? Number(invItem.quantity || 0) : 0;
                    const itemName = item.itemName || item.item_name || item.name || invItem?.name || 'Unnamed Item';
                    const qtyReceived = Number(item.quantity ?? item.qty ?? item.receivedQuantity ?? item.received_quantity ?? 0);
                    const unitCost = Number(item.unitCost ?? item.unit_cost ?? item.costPrice ?? 0);

                    return {
                        id: `${receipt.id || 'rec'}-${itemId || idx}-${idx}`,
                        receiptFrom: supplierName,
                        itemName,
                        qtyReceived,
                        totalEnding,
                        unitCost,
                        totalCost: qtyReceived * unitCost,
                        signature: (receipt as any).signature || (receipt as any).recipient_signature,
                        date: formattedDate,
                        rawDate: rawDate ? String(rawDate) : '',
                        reference: refNum,
                        notes: receipt.notes || (receipt as any).notes || ''
                    };
                });
            })
            .filter(row => {
                if (!searchQuery) return true;
                const q = searchQuery.toLowerCase();
                return (
                    (row.receiptFrom || '').toLowerCase().includes(q) ||
                    (row.itemName || '').toLowerCase().includes(q) ||
                    (row.reference || '').toLowerCase().includes(q) ||
                    (row.notes || '').toLowerCase().includes(q)
                );
            });

        const totalQtyReceived = receiptRows.reduce((sum, r) => sum + r.qtyReceived, 0);
        const totalValueReceived = receiptRows.reduce((sum, r) => sum + r.totalCost, 0);

        const handleExportCSV = () => {
            if (receiptRows.length === 0) {
                alert('No stock receipt records to export.');
                return;
            }
            const headers = ['Receipt From', 'Received Item Name', 'Qty Received', 'Unit Cost (KES)', 'Total Cost (KES)', 'Total Ending Stock', 'Reference Number', 'Date', 'Notes'];
            const rows = receiptRows.map(r => [
                `"${r.receiptFrom.replace(/"/g, '""')}"`,
                `"${r.itemName.replace(/"/g, '""')}"`,
                r.qtyReceived,
                r.unitCost,
                r.totalCost,
                r.totalEnding,
                `"${r.reference.replace(/"/g, '""')}"`,
                `"${r.date}"`,
                `"${(r.notes || '').replace(/"/g, '""')}"`
            ]);
            const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `Stock_Receipt_Ledger_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        };

        return (
            <div className="space-y-8 animate-in fade-in duration-500">
                {/* Filters */}
                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Search Ledger</label>
                            <div className="relative">
                                <Search className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Supplier, item or ref..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm"
                                />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Start Date</label>
                            <div className="relative">
                                <Calendar className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={startDate}
                                    disabled={allTime}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm disabled:opacity-50"
                                />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">End Date</label>
                            <div className="relative">
                                <Calendar className="w-5 h-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                                <input
                                    type="date"
                                    value={endDate}
                                    disabled={allTime}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-transparent focus:border-emerald-500 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none transition-all text-sm disabled:opacity-50"
                                />
                            </div>
                        </div>
                        <div className="flex items-end gap-2">
                            <button
                                type="button"
                                onClick={() => setAllTime(!allTime)}
                                className={`flex-1 py-3 px-4 rounded-2xl font-black text-xs uppercase tracking-wider transition-all border ${
                                    allTime 
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                        : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                {allTime ? '✓ All Records' : 'Show All Time'}
                            </button>
                            <button
                                type="button"
                                onClick={handleExportCSV}
                                className="p-3 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-600 rounded-2xl border border-slate-200 dark:border-slate-700 transition-all active:scale-95 flex items-center gap-1.5 font-bold text-xs"
                                title="Export CSV"
                            >
                                <DownloadIcon className="w-4 h-4" /> CSV
                            </button>
                        </div>
                    </div>
                </div>

                {/* Ledger Table */}
                <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden">
                    <div className="p-8 border-b border-slate-50 dark:border-slate-700 flex flex-wrap justify-between items-center gap-4">
                        <div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-widest uppercase italic">Stock Receipt Ledger</h3>
                            <p className="text-xs font-bold text-slate-400 mt-0.5">Comprehensive audit trail of inwards stock, deliveries & supplier receipts</p>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap">
                            <span className="px-4 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                                {receiptRows.length} Line Items
                            </span>
                            <span className="px-4 py-1.5 bg-teal-50 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                                {totalQtyReceived.toLocaleString()} Units Received
                            </span>
                            {totalValueReceived > 0 && (
                                <span className="px-4 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                                    KES {totalValueReceived.toLocaleString()} Total Value
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                <tr>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Receipt From</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Received Item Name</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Qty Received</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Total Ending Stock</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Signature</th>
                                    <th className="p-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Ref / Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50 dark:divide-slate-700/50">
                                {receiptRows.map(row => (
                                    <tr key={row.id} className="hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-colors">
                                        <td className="p-6">
                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase italic">{row.receiptFrom}</p>
                                            {row.notes && <p className="text-[10px] text-slate-400 italic mt-0.5 max-w-xs truncate">{row.notes}</p>}
                                        </td>
                                        <td className="p-6">
                                            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{row.itemName}</p>
                                            {row.unitCost > 0 && (
                                                <p className="text-[10px] font-semibold text-slate-400">@ KES {row.unitCost.toLocaleString()} = KES {row.totalCost.toLocaleString()}</p>
                                            )}
                                        </td>
                                        <td className="p-6 text-center">
                                            <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700 dark:text-emerald-400">
                                                +{row.qtyReceived}
                                            </span>
                                        </td>
                                        <td className="p-6 text-center font-black text-slate-900 dark:text-white">
                                            {row.totalEnding.toLocaleString()}
                                        </td>
                                        <td className="p-6 text-center">
                                            {row.signature ? (
                                                <img
                                                    src={row.signature}
                                                    className="max-h-8 border border-slate-100 dark:border-slate-700 rounded p-0.5 bg-white mx-auto object-contain"
                                                    alt="Signature"
                                                />
                                            ) : (
                                                <span className="text-[10px] text-slate-400 font-bold uppercase">No Signature</span>
                                            )}
                                        </td>
                                        <td className="p-6">
                                            <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{row.reference}</p>
                                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{row.date}</p>
                                        </td>
                                    </tr>
                                ))}
                                {receiptRows.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="p-12 text-center text-slate-400 font-bold uppercase tracking-widest">
                                            No stock receipt records found for the selected filters
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    const pendingPosApprovalsCount = sales.filter((s: any) => s?.metadata?.pendingEditRequest?.status === 'pending').length;

    // ----------------------------------------------------------------
    // POS RECEIPTS: REPRINT + MAKER-CHECKER EDIT / VOID APPROVALS
    // ----------------------------------------------------------------
    const PosReceiptsManager = () => {
        const [searchQuery, setSearchQuery] = useState('');
        const [statusFilter, setStatusFilter] = useState<'all' | 'pending_approval' | 'completed' | 'voided'>('all');
        const [reprintingId, setReprintingId] = useState<string | null>(null);
        const [processingId, setProcessingId] = useState<string | null>(null);

        // Edit / Void Request Modal State
        const [editingSale, setEditingSale] = useState<RetailSale | null>(null);
        const [requestType, setRequestType] = useState<'edit' | 'void'>('edit');
        const [proposedCustomerName, setProposedCustomerName] = useState('');
        const [proposedPaymentMethod, setProposedPaymentMethod] = useState('cash');
        const [proposedItems, setProposedItems] = useState<any[]>([]);
        const [editReason, setEditReason] = useState('');

        const currentUser = apiService.getSession();
        const roleLow = String(currentUser?.role || '').toLowerCase();
        const isDirectorOrManager =
            ['admin', 'super_admin', 'director', 'managing_director', 'owner', 'manager', 'store_manager', 'principal', 'head_teacher'].includes(roleLow) ||
            (typeof window !== 'undefined' && Boolean(localStorage.getItem('eduai_super_admin_session')));

        const openEditModal = (sale: RetailSale) => {
            setEditingSale(sale);
            setRequestType('edit');
            setProposedCustomerName((sale as any).customerName || (sale as any).customer_name || 'Walk-in Customer');
            setProposedPaymentMethod((sale as any).paymentMethod || (sale as any).payment_method || 'cash');
            setProposedItems(
                (Array.isArray(sale.items) ? sale.items : []).map((it: any) => ({
                    ...it,
                    quantity: Number(it.quantity || 1),
                    unitPrice: Number(it.unitPrice ?? it.price ?? 0),
                }))
            );
            setEditReason('');
        };

        const reconcileStockForSaleChange = async (oldItems: any[], newItems: any[], isVoid: boolean) => {
            const deltaByItem = new Map<string, number>();
            (oldItems || []).forEach((it: any) => {
                const id = it.itemId || it.item_id;
                if (!id) return;
                // Old sale deducted qty; reverting adds it back (+)
                deltaByItem.set(id, (deltaByItem.get(id) || 0) + Number(it.quantity || 0));
            });
            if (!isVoid) {
                (newItems || []).forEach((it: any) => {
                    const id = it.itemId || it.item_id;
                    if (!id) return;
                    // New sale deducts qty (-)
                    deltaByItem.set(id, (deltaByItem.get(id) || 0) - Number(it.quantity || 0));
                });
            }
            if (deltaByItem.size === 0) return;
            const freshInv = await apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId).catch(() => []);
            for (const [itemId, delta] of deltaByItem.entries()) {
                if (delta === 0) continue;
                const inv = (freshInv || []).find(i => i.id === itemId);
                if (!inv) continue;
                const nextQty = Math.max(0, Number(inv.quantity || 0) + delta);
                await apiService.saveModuleRecord('retail_inventory_items', {
                    ...inv,
                    quantity: nextQty,
                    lastUpdated: new Date().toISOString()
                });
            }
            if (typeof window !== 'undefined' && window.dispatchEvent) {
                window.dispatchEvent(new CustomEvent('inventory_updated'));
            }
        };

        const handleReprintReceipt = async (sale: RetailSale) => {
            setReprintingId(sale.id);
            try {
                const instObj = institution || { name: 'Retail Agency', phoneNumber: '', email: '' };
                const salePayload: any = {
                    ...sale,
                    notes: `${(sale as any).notes ? `${(sale as any).notes} • ` : ''}REPRINT (${new Date().toLocaleString()})`,
                    isReprint: true
                };
                const pdfUrl = await pdfService.generateRetailReceiptPdf(
                    salePayload,
                    instObj as any,
                    {} as any,
                    (instObj as any).logoUrl || null,
                    true,
                    isEducation
                );
                if (pdfUrl) {
                    const win = window.open('', '_blank', 'width=480,height=720');
                    if (win) {
                        win.document.write(`<!doctype html><html><head><title>Receipt Reprint - ${sale.id.slice(0, 8)}</title><style>body{margin:0;background:#111;}iframe{border:0;width:100vw;height:100vh;}</style></head><body><iframe src="${pdfUrl}" onload="setTimeout(function(){window.focus();},300)"></iframe></body></html>`);
                        win.document.close();
                    } else {
                        const a = document.createElement('a');
                        a.href = pdfUrl;
                        a.download = `Receipt-Reprint-${sale.id.slice(0, 8)}.pdf`;
                        a.click();
                    }
                    return;
                }
            } catch (err) {
                console.warn('PDF receipt reprint fallback to HTML print:', err);
            } finally {
                setReprintingId(null);
            }

            // Fallback HTML thermal receipt print
            const items = Array.isArray(sale.items) ? sale.items : [];
            const win = window.open('', '_blank', 'width=420,height=680');
            if (!win) {
                alert('Please allow popups to reprint receipts.');
                return;
            }
            win.document.write(`<!doctype html><html><head><title>Receipt Reprint</title><style>
                body{font-family:monospace;padding:16px;max-width:320px;margin:0 auto;color:#111;}
                h2,p{margin:2px 0;text-align:center;} hr{border:none;border-top:1px dashed #444;margin:10px 0;}
                table{width:100%;font-size:12px;border-collapse:collapse;} td{padding:3px 0;} .r{text-align:right;}
                .badge{display:inline-block;border:1px solid #111;padding:2px 8px;font-weight:bold;margin:6px auto;}
            </style></head><body>
                <h2>${institution?.name || 'Retail Store'}</h2>
                <p><span class="badge">*** RECEIPT REPRINT ***</span></p>
                <p>Receipt #: ${sale.id.slice(0, 12).toUpperCase()}</p>
                <p>Date: ${new Date(sale.createdAt || Date.now()).toLocaleString()}</p>
                <p>Customer: ${(sale as any).customerName || 'Walk-in Customer'}</p>
                <hr/>
                <table>${items.map((it: any) => `<tr><td>${it.name} x${it.quantity}</td><td class="r">KES ${(Number(it.unitPrice || 0) * Number(it.quantity || 0)).toLocaleString()}</td></tr>`).join('')}</table>
                <hr/>
                <table><tr><td><strong>TOTAL</strong></td><td class="r"><strong>KES ${Number(sale.totalAmount || 0).toLocaleString()}</strong></td></tr>
                <tr><td>Payment</td><td class="r">${String((sale as any).paymentMethod || 'CASH').toUpperCase()}</td></tr></table>
                <hr/><p>Reprinted on ${new Date().toLocaleString()}</p>
                <script>window.onload=function(){window.print();}</script>
            </body></html>`);
            win.document.close();
        };

        const handleSubmitEditOrVoid = async (e: React.FormEvent) => {
            e.preventDefault();
            if (!editingSale) return;
            if (!editReason.trim()) {
                alert('Please provide a reason for editing or voiding this receipt.');
                return;
            }
            setProcessingId(editingSale.id);
            try {
                const proposedTotal = requestType === 'void'
                    ? 0
                    : proposedItems.reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.unitPrice || 0)), 0);

                const existingMeta = (editingSale as any).metadata || {};
                const history = Array.isArray(existingMeta.editHistory) ? existingMeta.editHistory : [];

                if (isDirectorOrManager) {
                    // Director / Manager applies immediately with full audit trail
                    await reconcileStockForSaleChange(
                        Array.isArray(editingSale.items) ? editingSale.items : [],
                        proposedItems,
                        requestType === 'void'
                    );
                    const updatedSale: any = {
                        ...editingSale,
                        customerName: requestType === 'void' ? (editingSale as any).customerName : proposedCustomerName,
                        paymentMethod: requestType === 'void' ? (editingSale as any).paymentMethod : proposedPaymentMethod,
                        items: requestType === 'void' ? editingSale.items : proposedItems,
                        totalAmount: requestType === 'void' ? editingSale.totalAmount : proposedTotal,
                        status: requestType === 'void' ? 'voided' : ((editingSale as any).status || 'completed'),
                        metadata: {
                            ...existingMeta,
                            pendingEditRequest: null,
                            editHistory: [
                                ...history,
                                {
                                    type: requestType,
                                    status: 'approved',
                                    requestedByName: currentUser?.name || 'Director/Manager',
                                    reviewedByName: currentUser?.name || 'Director/Manager',
                                    reviewedAt: new Date().toISOString(),
                                    reason: editReason.trim(),
                                    previousTotal: Number(editingSale.totalAmount || 0),
                                    newTotal: proposedTotal
                                }
                            ]
                        }
                    };
                    await apiService.saveModuleRecord('retail_sales', updatedSale);
                    alert(requestType === 'void' ? 'Receipt voided and stock restored.' : 'Receipt updated and inventory reconciled.');
                } else {
                    // Store staff submits Pending Director/Manager Approval (no stock/revenue mutation yet!)
                    const pendingReq = {
                        id: `REQ-${Date.now()}`,
                        type: requestType,
                        status: 'pending',
                        requestedById: currentUser?.id || '',
                        requestedByName: currentUser?.name || 'Store Staff',
                        requestedAt: new Date().toISOString(),
                        reason: editReason.trim(),
                        proposedCustomerName,
                        proposedPaymentMethod,
                        proposedItems,
                        proposedTotalAmount: proposedTotal,
                        previousTotalAmount: Number(editingSale.totalAmount || 0)
                    };
                    const updatedSale: any = {
                        ...editingSale,
                        metadata: {
                            ...existingMeta,
                            pendingEditRequest: pendingReq
                        }
                    };
                    await apiService.saveModuleRecord('retail_sales', updatedSale);
                    alert('Request submitted! This receipt edit/void is now Pending Director/Manager Approval.');
                }

                setEditingSale(null);
                await fetchReportData();
            } catch (err: any) {
                console.error('Failed to submit receipt edit/void:', err);
                alert(err?.message || 'Failed to save receipt change.');
            } finally {
                setProcessingId(null);
            }
        };

        const handleReviewRequest = async (sale: RetailSale, decision: 'approved' | 'rejected') => {
            const req = (sale as any)?.metadata?.pendingEditRequest;
            if (!req) return;
            const confirmMsg = decision === 'approved'
                ? `Approve this ${req.type.toUpperCase()} request by ${req.requestedByName}? Inventory & totals will be updated immediately.`
                : `Reject this ${req.type.toUpperCase()} request by ${req.requestedByName}? The original receipt will stay unchanged.`;
            if (!window.confirm(confirmMsg)) return;

            setProcessingId(sale.id);
            try {
                const existingMeta = (sale as any).metadata || {};
                const history = Array.isArray(existingMeta.editHistory) ? existingMeta.editHistory : [];
                let updatedSale: any = {
                    ...sale,
                    metadata: {
                        ...existingMeta,
                        pendingEditRequest: null,
                        editHistory: [
                            ...history,
                            {
                                ...req,
                                status: decision,
                                reviewedByName: currentUser?.name || 'Director/Manager',
                                reviewedAt: new Date().toISOString()
                            }
                        ]
                    }
                };

                if (decision === 'approved') {
                    await reconcileStockForSaleChange(
                        Array.isArray(sale.items) ? sale.items : [],
                        req.proposedItems || [],
                        req.type === 'void'
                    );
                    if (req.type === 'void') {
                        updatedSale.status = 'voided';
                    } else {
                        updatedSale.customerName = req.proposedCustomerName || (sale as any).customerName;
                        updatedSale.paymentMethod = req.proposedPaymentMethod || (sale as any).paymentMethod;
                        updatedSale.items = req.proposedItems || sale.items;
                        updatedSale.totalAmount = Number(req.proposedTotalAmount ?? sale.totalAmount);
                    }
                }

                await apiService.saveModuleRecord('retail_sales', updatedSale);
                alert(decision === 'approved' ? 'Receipt change approved and inventory reconciled!' : 'Request rejected. Original receipt kept intact.');
                await fetchReportData();
            } catch (err: any) {
                console.error('Failed to review receipt request:', err);
                alert(err?.message || 'Failed to process approval.');
            } finally {
                setProcessingId(null);
            }
        };

        const filteredPosSales = sales.filter((s: any) => {
            const pendingReq = s?.metadata?.pendingEditRequest;
            const isPending = pendingReq?.status === 'pending';
            const st = String(s.status || 'completed').toLowerCase();
            if (statusFilter === 'pending_approval' && !isPending) return false;
            if (statusFilter === 'voided' && !['void', 'voided', 'cancelled', 'canceled', 'refunded'].includes(st)) return false;
            if (statusFilter === 'completed' && ['void', 'voided', 'cancelled', 'canceled', 'refunded'].includes(st)) return false;
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase();
            return (
                String(s.id || '').toLowerCase().includes(q) ||
                String(s.customerName || '').toLowerCase().includes(q) ||
                String(s.paymentMethod || '').toLowerCase().includes(q) ||
                String(s.metadata?.mpesaReceiptNumber || '').toLowerCase().includes(q) ||
                (Array.isArray(s.items) && s.items.some((it: any) => String(it.name || '').toLowerCase().includes(q)))
            );
        });

        return (
            <div className="space-y-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative flex-1 w-full">
                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Search receipt #, customer, M-Pesa ref, or item..."
                            className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 rounded-2xl text-xs font-bold border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {([
                            ['all', 'All Receipts'],
                            ['pending_approval', `Pending Approval (${pendingPosApprovalsCount})`],
                            ['completed', 'Completed'],
                            ['voided', 'Voided'],
                        ] as const).map(([val, label]) => (
                            <button
                                key={val}
                                onClick={() => setStatusFilter(val)}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                    statusFilter === val
                                        ? val === 'pending_approval' ? 'bg-amber-500 text-white shadow' : 'bg-indigo-600 text-white shadow'
                                        : 'bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    <th className="p-4">Receipt &amp; Date</th>
                                    <th className="p-4">Customer &amp; Items</th>
                                    <th className="p-4">Payment</th>
                                    <th className="p-4 text-right">Amount</th>
                                    <th className="p-4 text-center">Status</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                {filteredPosSales.map((sale: any) => {
                                    const pendingReq = sale?.metadata?.pendingEditRequest;
                                    const isPending = pendingReq?.status === 'pending';
                                    const st = String(sale.status || 'completed').toLowerCase();
                                    const isVoided = ['void', 'voided', 'cancelled', 'canceled', 'refunded'].includes(st);
                                    const saleItems = Array.isArray(sale.items) ? sale.items : [];
                                    return (
                                        <React.Fragment key={sale.id}>
                                            <tr className={`hover:bg-slate-50 dark:hover:bg-slate-900/40 ${isPending ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''}`}>
                                                <td className="p-4">
                                                    <p className="text-xs font-mono font-black text-slate-900 dark:text-white">#{String(sale.id).slice(0, 10).toUpperCase()}</p>
                                                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">{sale.createdAt ? new Date(sale.createdAt).toLocaleString() : '-'}</p>
                                                </td>
                                                <td className="p-4">
                                                    <p className="text-xs font-black text-slate-800 dark:text-slate-100">{sale.customerName || 'Walk-in Customer'}</p>
                                                    <p className="text-[10px] font-medium text-slate-500 mt-0.5 line-clamp-1">
                                                        {saleItems.map((it: any) => `${it.name} ×${it.quantity}`).join(', ') || 'No items listed'}
                                                    </p>
                                                </td>
                                                <td className="p-4">
                                                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">
                                                        {sale.paymentMethod || 'cash'}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-right font-black text-sm text-slate-900 dark:text-white">
                                                    <span className={isVoided ? 'line-through text-slate-400' : ''}>
                                                        KES {Number(sale.totalAmount || 0).toLocaleString()}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-center">
                                                    {isPending ? (
                                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black uppercase tracking-wider">
                                                            Pending {pendingReq.type === 'void' ? 'Void' : 'Edit'} Approval
                                                        </span>
                                                    ) : isVoided ? (
                                                        <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[9px] font-black uppercase tracking-wider">
                                                            Voided
                                                        </span>
                                                    ) : (
                                                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase tracking-wider">
                                                            Completed
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            disabled={reprintingId === sale.id}
                                                            onClick={() => handleReprintReceipt(sale)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider transition-all"
                                                        >
                                                            <PrinterIcon className="w-3.5 h-3.5" />
                                                            {reprintingId === sale.id ? 'Printing...' : 'Reprint'}
                                                        </button>
                                                        {!isVoided && !isPending && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(sale)}
                                                                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase tracking-wider transition-all"
                                                            >
                                                                {isDirectorOrManager ? 'Edit / Void' : 'Request Edit'}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                            {isPending && (
                                                <tr className="bg-amber-50/80 dark:bg-amber-950/20">
                                                    <td colSpan={6} className="px-4 py-3">
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                                            <div className="space-y-0.5">
                                                                <p className="font-black text-amber-900 dark:text-amber-300">
                                                                    {pendingReq.type === 'void' ? 'VOID REQUEST' : 'EDIT REQUEST'} by {pendingReq.requestedByName} ({new Date(pendingReq.requestedAt).toLocaleString()})
                                                                </p>
                                                                <p className="text-amber-800 dark:text-amber-200 font-medium">
                                                                    Reason: <strong>{pendingReq.reason}</strong> • Original: <strong>KES {Number(sale.totalAmount || 0).toLocaleString()}</strong> → Proposed: <strong>{pendingReq.type === 'void' ? 'VOID (KES 0)' : `KES ${Number(pendingReq.proposedTotalAmount || 0).toLocaleString()}`}</strong>
                                                                </p>
                                                            </div>
                                                            {isDirectorOrManager ? (
                                                                <div className="flex items-center gap-2 shrink-0">
                                                                    <button
                                                                        type="button"
                                                                        disabled={processingId === sale.id}
                                                                        onClick={() => handleReviewRequest(sale, 'approved')}
                                                                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider shadow"
                                                                    >
                                                                        ✓ Approve
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={processingId === sale.id}
                                                                        onClick={() => handleReviewRequest(sale, 'rejected')}
                                                                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase tracking-wider shadow"
                                                                    >
                                                                        ✕ Reject
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-[10px] font-black uppercase text-amber-700">Awaiting Director / Manager Approval</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                                {filteredPosSales.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="p-12 text-center text-xs font-black uppercase tracking-widest text-slate-400">
                                            No POS receipts match the current filter.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Edit / Void Receipt Modal */}
                {editingSale && (
                    <div className="fixed inset-0 z-[500] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                        <form onSubmit={handleSubmitEditOrVoid} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-700">
                            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight">
                                        {isDirectorOrManager ? 'Edit / Void POS Receipt' : 'Request POS Receipt Edit / Void'}
                                    </h3>
                                    <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest mt-0.5">
                                        Receipt #{String(editingSale.id).slice(0, 10).toUpperCase()} • {isDirectorOrManager ? 'Director/Manager direct approval' : 'Requires Director/Manager approval before applying'}
                                    </p>
                                </div>
                                <button type="button" onClick={() => setEditingSale(null)} className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-black">✕</button>
                            </div>
                            <div className="p-6 space-y-5">
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setRequestType('edit')}
                                        className={`py-3 rounded-2xl text-xs font-black uppercase tracking-wider border ${requestType === 'edit' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        ✏️ Edit Receipt Details
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setRequestType('void')}
                                        className={`py-3 rounded-2xl text-xs font-black uppercase tracking-wider border ${requestType === 'void' ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        🚫 Void / Cancel Receipt
                                    </button>
                                </div>

                                {requestType === 'edit' && (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Customer Name</label>
                                                <input
                                                    type="text"
                                                    value={proposedCustomerName}
                                                    onChange={e => setProposedCustomerName(e.target.value)}
                                                    className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Payment Method</label>
                                                <select
                                                    value={proposedPaymentMethod}
                                                    onChange={e => setProposedPaymentMethod(e.target.value)}
                                                    className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                                >
                                                    <option value="cash">Cash</option>
                                                    <option value="mpesa">M-Pesa</option>
                                                    <option value="card">Card / Bank</option>
                                                    <option value="credit">Credit</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Line Items</label>
                                            {proposedItems.map((it, idx) => (
                                                <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                                                    <div className="col-span-6 text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{it.name}</div>
                                                    <div className="col-span-3">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={it.quantity}
                                                            onChange={e => {
                                                                const next = [...proposedItems];
                                                                next[idx] = { ...next[idx], quantity: Math.max(0, Number(e.target.value) || 0) };
                                                                setProposedItems(next);
                                                            }}
                                                            className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                                                            title="Quantity"
                                                        />
                                                    </div>
                                                    <div className="col-span-3">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={it.unitPrice}
                                                            onChange={e => {
                                                                const next = [...proposedItems];
                                                                next[idx] = { ...next[idx], unitPrice: Math.max(0, Number(e.target.value) || 0) };
                                                                setProposedItems(next);
                                                            }}
                                                            className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                                                            title="Unit Price (KES)"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                            <div className="flex justify-between items-center pt-2 text-xs font-black">
                                                <span className="text-slate-400 uppercase">New Total</span>
                                                <span className="text-indigo-600">
                                                    KES {proposedItems.reduce((s, it) => s + (Number(it.quantity || 0) * Number(it.unitPrice || 0)), 0).toLocaleString()}
                                                </span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-widest text-rose-500">Mandatory Reason *</label>
                                    <textarea
                                        required
                                        rows={2}
                                        value={editReason}
                                        onChange={e => setEditReason(e.target.value)}
                                        placeholder="e.g. Customer returned 1 item / Wrong payment method selected..."
                                        className="w-full mt-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                                    />
                                </div>

                                <div className="flex justify-end gap-3 pt-2">
                                    <button type="button" onClick={() => setEditingSale(null)} className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black uppercase text-slate-600">
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={processingId === editingSale.id}
                                        className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase text-white shadow-lg ${requestType === 'void' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                                    >
                                        {processingId === editingSale.id
                                            ? 'Saving...'
                                            : isDirectorOrManager
                                                ? (requestType === 'void' ? 'Void Receipt Now' : 'Apply Edit Now')
                                                : 'Submit for Director/Manager Approval'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        );
    };

    // ----------------------------------------------------------------
    // END-OF-DAY (EOD) SOLD ITEMS INVENTORY RECONCILIATION
    // ----------------------------------------------------------------
    const EodSoldInventoryManager = () => {
        const [eodDate, setEodDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
        const [selectedStoreId, setSelectedStoreId] = useState<string>(lockedStoreId || 'all');
        const [exportingEodPdf, setExportingEodPdf] = useState(false);

        const toDateKey = (raw: any) => {
            if (!raw) return '';
            const s = String(raw);
            return s.includes('T') ? s.split('T')[0] : s.slice(0, 10);
        };

        const storeScopedSales = validSales.filter(s => {
            if (selectedStoreId === 'all') return true;
            return (s.storeId || (s as any).store_id) === selectedStoreId;
        });

        const salesOnDate = storeScopedSales.filter(s => toDateKey(s.createdAt || (s as any).created_at) === eodDate);
        const salesAfterDate = storeScopedSales.filter(s => {
            const dk = toDateKey(s.createdAt || (s as any).created_at);
            return dk && dk > eodDate;
        });

        // Compute sold quantities on EOD date + after EOD date (to back-calculate exact Opening & Closing stock)
        const soldTodayMap = new Map<string, { itemId: string; name: string; soldQty: number; revenue: number }>();
        const soldAfterMap = new Map<string, number>();
        const paymentBreakdown: Record<string, number> = {};

        salesOnDate.forEach(sale => {
            const method = String((sale as any).paymentMethod || (sale as any).payment_method || 'cash').toLowerCase();
            paymentBreakdown[method] = (paymentBreakdown[method] || 0) + Math.max(0, toSafeNum(sale.totalAmount ?? (sale as any).total_amount ?? 0));
            const lineItems = Array.isArray(sale.items) ? sale.items : [];
            lineItems.forEach((it: any) => {
                const key = String(it.itemId || it.item_id || it.name || 'unknown');
                const qty = Math.max(0, toSafeNum(it.quantity));
                const price = Math.max(0, toSafeNum(it.unitPrice ?? it.price));
                if (qty <= 0) return;
                const existing = soldTodayMap.get(key) || { itemId: key, name: it.name || 'Item', soldQty: 0, revenue: 0 };
                existing.soldQty += qty;
                existing.revenue += qty * price;
                soldTodayMap.set(key, existing);
            });
        });

        salesAfterDate.forEach(sale => {
            const lineItems = Array.isArray(sale.items) ? sale.items : [];
            lineItems.forEach((it: any) => {
                const key = String(it.itemId || it.item_id || it.name || 'unknown');
                const qty = Math.max(0, toSafeNum(it.quantity));
                if (qty <= 0) return;
                soldAfterMap.set(key, (soldAfterMap.get(key) || 0) + qty);
            });
        });

        // Stock receipts on EOD date & after EOD date
        const receivedTodayMap = new Map<string, number>();
        const receivedAfterMap = new Map<string, number>();
        (stockReceipts || []).forEach((rec: any) => {
            const dk = toDateKey(rec.receiptDate || rec.receipt_date || rec.createdAt || rec.created_at);
            if (!dk || dk < eodDate) return;
            const rItems = Array.isArray(rec.items) ? rec.items : [];
            rItems.forEach((it: any) => {
                const key = String(it.itemId || it.item_id || it.itemName || it.name || '');
                const qty = Math.max(0, toSafeNum(it.quantity));
                if (!key || qty <= 0) return;
                if (dk === eodDate) receivedTodayMap.set(key, (receivedTodayMap.get(key) || 0) + qty);
                else if (dk > eodDate) receivedAfterMap.set(key, (receivedAfterMap.get(key) || 0) + qty);
            });
        });

        const invById = new Map<string, any>();
        const invByName = new Map<string, any>();
        inventory.forEach(item => {
            if (item.id) invById.set(item.id, item);
            if (item.name) invByName.set(item.name.trim().toLowerCase(), item);
        });

        const eodRows = Array.from(soldTodayMap.values())
            .map(entry => {
                const inv = invById.get(entry.itemId) || invByName.get(entry.name.trim().toLowerCase());
                const currentStock = Math.max(0, toSafeNum(inv?.quantity));
                const soldAfter = soldAfterMap.get(entry.itemId) || 0;
                const rcvdToday = receivedTodayMap.get(entry.itemId) || 0;
                const rcvdAfter = receivedAfterMap.get(entry.itemId) || 0;

                // Closing(D) = Current + SoldAfter - ReceivedAfter
                const closingStock = Math.max(0, currentStock + soldAfter - rcvdAfter);
                // Opening(D) = Closing(D) + SoldToday - ReceivedToday
                const openingStock = Math.max(0, closingStock + entry.soldQty - rcvdToday);

                return {
                    id: entry.itemId,
                    name: inv?.name || entry.name,
                    sku: inv?.sku || '-',
                    openingStock,
                    receivedToday: rcvdToday,
                    soldToday: entry.soldQty,
                    closingStock,
                    avgUnitPrice: entry.soldQty > 0 ? entry.revenue / entry.soldQty : 0,
                    totalSales: entry.revenue,
                };
            })
            .sort((a, b) => b.totalSales - a.totalSales);

        const totalOpening = eodRows.reduce((s, r) => s + r.openingStock, 0);
        const totalReceived = eodRows.reduce((s, r) => s + r.receivedToday, 0);
        const totalSold = eodRows.reduce((s, r) => s + r.soldToday, 0);
        const totalClosing = eodRows.reduce((s, r) => s + r.closingStock, 0);
        const totalRevenueEod = eodRows.reduce((s, r) => s + r.totalSales, 0);
        const storeLabel = selectedStoreId === 'all'
            ? 'All Stores'
            : (stores.find(st => st.id === selectedStoreId)?.name || 'Selected Store');

        const handleExportEodPdf = async (action: 'download' | 'print') => {
            if (eodRows.length === 0) {
                alert('No sold items recorded for the selected date.');
                return;
            }
            setExportingEodPdf(true);
            try {
                const { doc, dataUri, filename } = await pdfService.generateRetailEodSoldInventoryPdf({
                    date: eodDate,
                    storeName: storeLabel,
                    institution,
                    rows: eodRows,
                    totals: {
                        distinctItems: eodRows.length,
                        totalOpening,
                        totalReceived,
                        totalSold,
                        totalClosing,
                        totalRevenue: totalRevenueEod,
                        totalTransactions: salesOnDate.length,
                        paymentBreakdown,
                    },
                });
                if (action === 'download') {
                    doc.save(filename);
                } else {
                    const blob = await (await fetch(dataUri)).blob();
                    window.open(URL.createObjectURL(blob), '_blank');
                }
            } catch (err: any) {
                alert(err?.message || 'Failed to generate End-of-Day Sold Inventory PDF.');
            } finally {
                setExportingEodPdf(false);
            }
        };

        return (
            <div className="space-y-6">
                {/* Controls Bar */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="flex flex-wrap items-end gap-4">
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Business Date</label>
                            <input
                                type="date"
                                value={eodDate}
                                onChange={e => setEodDate(e.target.value)}
                                className="block mt-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                            />
                        </div>
                        {!lockedStoreId && stores.length > 0 && (
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Store / Branch</label>
                                <select
                                    value={selectedStoreId}
                                    onChange={e => setSelectedStoreId(e.target.value)}
                                    className="block mt-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                                >
                                    <option value="all">All Stores</option>
                                    {stores.map(st => <option key={st.id} value={st.id}>{st.name}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            disabled={exportingEodPdf || eodRows.length === 0}
                            onClick={() => handleExportEodPdf('print')}
                            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow"
                        >
                            <PrinterIcon className="w-4 h-4" />
                            Preview / Print
                        </button>
                        <button
                            type="button"
                            disabled={exportingEodPdf || eodRows.length === 0}
                            onClick={() => handleExportEodPdf('download')}
                            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-lg"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            {exportingEodPdf ? 'Generating...' : 'Download EOD PDF'}
                        </button>
                    </div>
                </div>

                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Sold Items</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{eodRows.length}</p>
                        <p className="text-[10px] font-bold text-slate-400">{salesOnDate.length} receipts</p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Opening Stock</p>
                        <p className="text-2xl font-black text-slate-700 dark:text-slate-200 mt-1">{totalOpening.toLocaleString()}</p>
                        <p className="text-[10px] font-bold text-slate-400">units at start of day</p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Units Sold</p>
                        <p className="text-2xl font-black text-indigo-600 mt-1">{totalSold.toLocaleString()}</p>
                        <p className="text-[10px] font-bold text-slate-400">{totalReceived > 0 ? `+${totalReceived} restocked` : 'deducted today'}</p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Closing Stock</p>
                        <p className="text-2xl font-black text-emerald-600 mt-1">{totalClosing.toLocaleString()}</p>
                        <p className="text-[10px] font-bold text-slate-400">units remaining</p>
                    </div>
                    <div className="col-span-2 lg:col-span-1 bg-slate-900 text-white p-5 rounded-2xl shadow-lg">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-300">EOD Sales Total</p>
                        <p className="text-2xl font-black mt-1">KES {totalRevenueEod.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        <p className="text-[10px] font-bold text-slate-400">{storeLabel}</p>
                    </div>
                </div>

                {/* Graphical Visualizations (Stock Movement, Top Revenue & Payment Mix Donut) */}
                {eodRows.length > 0 && (() => {
                    const topChartRows = eodRows.slice(0, 8);
                    const maxStockVal = Math.max(
                        ...topChartRows.map(r => Math.max(r.openingStock, r.closingStock, r.soldToday)),
                        1
                    );
                    const maxRevVal = Math.max(...topChartRows.map(r => r.totalSales), 1);

                    const payEntries = Object.entries(paymentBreakdown).filter(([, v]) => v > 0);
                    const totalPayAmt = payEntries.reduce((s, [, v]) => s + v, 0) || 1;
                    const donutColors = ['#10b981', '#4f46e5', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];
                    const radius = 42;
                    const circumference = 2 * Math.PI * radius;
                    let runningOffset = 0;

                    return (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* Chart 1: Opening vs Sold vs Closing Grouped Bar Chart */}
                            <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                            Stock Movement (Opening vs Sold vs Closing)
                                        </h4>
                                        <p className="text-[10px] font-bold text-slate-400">Top {topChartRows.length} sold items</p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[10px] font-black uppercase">
                                    <span className="flex items-center gap-1.5 text-slate-500"><span className="w-2.5 h-2.5 rounded-sm bg-slate-300 dark:bg-slate-600 inline-block" /> Opening</span>
                                    <span className="flex items-center gap-1.5 text-indigo-600"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> Sold</span>
                                    <span className="flex items-center gap-1.5 text-emerald-600"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Closing</span>
                                </div>
                                <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-slate-100 dark:border-slate-700 pb-1">
                                    {topChartRows.map(row => {
                                        const openH = Math.max(4, Math.round((row.openingStock / maxStockVal) * 100));
                                        const soldH = Math.max(4, Math.round((row.soldToday / maxStockVal) * 100));
                                        const closeH = Math.max(row.closingStock > 0 ? 4 : 2, Math.round((row.closingStock / maxStockVal) * 100));
                                        return (
                                            <div key={row.id} className="flex-1 flex flex-col items-center h-full justify-end group relative min-w-0">
                                                <div className="absolute -top-9 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[9px] font-black px-2 py-1 rounded-lg whitespace-nowrap z-20 pointer-events-none shadow-lg">
                                                    {row.name.slice(0, 18)}: O:{row.openingStock} • S:{row.soldToday} • C:{row.closingStock}
                                                </div>
                                                <div className="w-full flex items-end justify-center gap-0.5 h-32">
                                                    <div className="w-2.5 bg-slate-300 dark:bg-slate-600 rounded-t-sm transition-all" style={{ height: `${openH}%` }} />
                                                    <div className="w-2.5 bg-indigo-500 rounded-t-sm transition-all" style={{ height: `${soldH}%` }} />
                                                    <div className="w-2.5 bg-emerald-500 rounded-t-sm transition-all" style={{ height: `${closeH}%` }} />
                                                </div>
                                                <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 truncate w-full text-center mt-1.5" title={row.name}>
                                                    {row.name.split(' ').slice(0, 2).join(' ')}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Chart 2: Top Sold Items by Revenue */}
                            <div className="lg:col-span-4 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                        Revenue Contribution
                                    </h4>
                                    <p className="text-[10px] font-bold text-slate-400">Top earning items on {eodDate}</p>
                                </div>
                                <div className="space-y-3">
                                    {topChartRows.slice(0, 6).map(row => {
                                        const pct = Math.max(4, Math.round((row.totalSales / maxRevVal) * 100));
                                        const share = totalRevenueEod > 0 ? Math.round((row.totalSales / totalRevenueEod) * 100) : 0;
                                        return (
                                            <div key={row.id} className="space-y-1">
                                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                                    <span className="font-bold text-slate-700 dark:text-slate-200 truncate">{row.name}</span>
                                                    <span className="font-black text-indigo-600 dark:text-indigo-400 shrink-0">
                                                        KES {Math.round(row.totalSales).toLocaleString()} ({share}%)
                                                    </span>
                                                </div>
                                                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-700"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Chart 3: Payment Mix SVG Donut */}
                            <div className="lg:col-span-3 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between space-y-4">
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                        Payment Mix
                                    </h4>
                                    <p className="text-[10px] font-bold text-slate-400">Cash vs M-Pesa &amp; others</p>
                                </div>
                                <div className="flex items-center justify-center relative py-1">
                                    <svg viewBox="0 0 110 110" className="w-32 h-32 -rotate-90">
                                        <circle cx="55" cy="55" r={radius} fill="none" stroke="currentColor" strokeWidth="14" className="text-slate-100 dark:text-slate-700" />
                                        {payEntries.map(([method, amt], idx) => {
                                            const frac = amt / totalPayAmt;
                                            const dash = frac * circumference;
                                            const segOffset = runningOffset;
                                            runningOffset += dash;
                                            return (
                                                <circle
                                                    key={method}
                                                    cx="55"
                                                    cy="55"
                                                    r={radius}
                                                    fill="none"
                                                    stroke={donutColors[idx % donutColors.length]}
                                                    strokeWidth="14"
                                                    strokeDasharray={`${dash} ${circumference - dash}`}
                                                    strokeDashoffset={-segOffset}
                                                />
                                            );
                                        })}
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                                        <span className="text-[9px] font-black uppercase text-slate-400">Total</span>
                                        <span className="text-xs font-black text-slate-900 dark:text-white">
                                            KES {Math.round(totalRevenueEod).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    {payEntries.map(([method, amt], idx) => (
                                        <div key={method} className="flex items-center justify-between text-[11px]">
                                            <span className="flex items-center gap-1.5 font-bold uppercase text-slate-600 dark:text-slate-300">
                                                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: donutColors[idx % donutColors.length] }} />
                                                {method}
                                            </span>
                                            <span className="font-black text-slate-900 dark:text-white">
                                                {Math.round((amt / totalPayAmt) * 100)}% • KES {Math.round(amt).toLocaleString()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* Itemized Sold-Only Opening vs Closing Table */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    <th className="p-4">Sold Item</th>
                                    <th className="p-4 text-right">Opening</th>
                                    <th className="p-4 text-right">Received</th>
                                    <th className="p-4 text-right">Sold</th>
                                    <th className="p-4 text-right">Closing</th>
                                    <th className="p-4 text-right">Avg Price</th>
                                    <th className="p-4 text-right">Sales Total (KES)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                                {eodRows.map(row => (
                                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30">
                                        <td className="p-4">
                                            <p className="font-black text-slate-900 dark:text-white">{row.name}</p>
                                            <p className="text-[10px] font-mono text-slate-400">{row.sku}</p>
                                        </td>
                                        <td className="p-4 text-right font-bold text-slate-600 dark:text-slate-300">{row.openingStock.toLocaleString()}</td>
                                        <td className="p-4 text-right font-bold text-teal-600">{row.receivedToday > 0 ? `+${row.receivedToday.toLocaleString()}` : '0'}</td>
                                        <td className="p-4 text-right font-black text-indigo-600">{row.soldToday.toLocaleString()}</td>
                                        <td className="p-4 text-right font-black text-emerald-600">{row.closingStock.toLocaleString()}</td>
                                        <td className="p-4 text-right font-semibold text-slate-500">KES {Math.round(row.avgUnitPrice).toLocaleString()}</td>
                                        <td className="p-4 text-right font-black text-slate-900 dark:text-white">
                                            KES {row.totalSales.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))}
                                {eodRows.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="p-14 text-center text-xs font-black uppercase tracking-widest text-slate-400">
                                            No items were sold on {eodDate} for {storeLabel}.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            {eodRows.length > 0 && (
                                <tfoot>
                                    <tr className="bg-indigo-50/80 dark:bg-indigo-950/30 border-t-2 border-indigo-200 dark:border-indigo-900 font-black text-slate-900 dark:text-white">
                                        <td className="p-4 uppercase">Summary Total ({eodRows.length} items)</td>
                                        <td className="p-4 text-right">{totalOpening.toLocaleString()}</td>
                                        <td className="p-4 text-right text-teal-600">{totalReceived > 0 ? `+${totalReceived.toLocaleString()}` : '0'}</td>
                                        <td className="p-4 text-right text-indigo-600">{totalSold.toLocaleString()}</td>
                                        <td className="p-4 text-right text-emerald-600">{totalClosing.toLocaleString()}</td>
                                        <td className="p-4 text-right">—</td>
                                        <td className="p-4 text-right text-indigo-700 dark:text-indigo-300">
                                            KES {totalRevenueEod.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-20">
                <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div>
                <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter flex items-center gap-3">
                    <BarChart3 className="w-8 h-8 text-indigo-600" />
                    {isEducation ? 'Store & Issuance Reports' : 'Business Analytics'}
                </h2>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mt-1">
                    {isEducation ? 'School Store Insights & Transaction Statements' : 'Real-time Retail Insights'}
                </p>
            </div>

            {/* Navigation with Left / Right Scroll Arrows */}
            <div className="relative flex items-center gap-2 max-w-full">
                {canScrollTabsLeft && (
                    <button
                        type="button"
                        onClick={() => scrollTabsBy(-220)}
                        title="Scroll tabs left"
                        className="shrink-0 w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-600 shadow-sm flex items-center justify-center font-black text-lg transition-all"
                    >
                        ‹
                    </button>
                )}
                <div
                    ref={tabsScrollRef}
                    onScroll={updateTabScrollArrows}
                    className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl overflow-x-auto no-scrollbar flex-1 min-w-0"
                >
                <button
                    onClick={() => setActiveTab('revenue')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'revenue' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                >
                    <TrendingUp className="w-4 h-4" /> Overview
                </button>
                <button
                    onClick={() => setActiveTab('inventory')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'inventory' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                >
                    <PackageSearch className="w-4 h-4" /> Stock Alerts
                </button>
                {!isEducation && (
                    <button
                        onClick={() => setActiveTab('agents')}
                        className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'agents' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                    >
                        <Users className="w-4 h-4" /> Agent Ranking
                    </button>
                )}
                <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 self-center mx-2"></div>
                <button
                    onClick={() => setActiveTab('statements')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'statements' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                >
                    <FileText className="w-4 h-4" /> {isEducation ? 'Student/Teacher Statements' : 'Sales Summary'}
                </button>
                <button
                    onClick={() => setActiveTab('inventory_reports')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'inventory_reports' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                >
                    <BarChart3 className="w-4 h-4" /> Full Inventory Report
                </button>
                {isEducation && (
                    <button
                        onClick={() => setActiveTab('issuance')}
                        className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'issuance' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                    >
                        <FileText className="w-4 h-4" /> Issuance Ledger
                    </button>
                )}
                <button
                    onClick={() => setActiveTab('receipt')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'receipt' ? 'bg-white text-emerald-600 shadow-md border border-emerald-100' : 'text-slate-500 hover:text-emerald-500'}`}
                >
                    <FileText className="w-4 h-4" /> Receipt Ledger
                </button>
                <button
                    onClick={() => setActiveTab('pos_receipts')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'pos_receipts' ? 'bg-white text-indigo-600 shadow-md border border-indigo-100' : 'text-slate-500 hover:text-indigo-500'}`}
                >
                    <PrinterIcon className="w-4 h-4" /> POS Receipts
                    {pendingPosApprovalsCount > 0 && (
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black">
                            {pendingPosApprovalsCount}
                        </span>
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('eod_sold')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'eod_sold' ? 'bg-white text-teal-600 shadow-md border border-teal-100' : 'text-slate-500 hover:text-teal-500'}`}
                >
                    <CheckCircleIcon className="w-4 h-4" /> EOD Sold Stock
                </button>
                </div>
                {canScrollTabsRight && (
                    <button
                        type="button"
                        onClick={() => scrollTabsBy(220)}
                        title="More tabs on right"
                        className="shrink-0 px-3 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center justify-center gap-1 text-[10px] font-black uppercase tracking-wider transition-all"
                    >
                        <span>More</span>
                        <span className="text-base leading-none">›</span>
                    </button>
                )}
            </div>

            {/* Content Area */}
            <div className="animate-fade-in-up">

                {/* ----------------- REVENUE / ANALYTICS OVERVIEW TAB ----------------- */}
                {activeTab === 'revenue' && (() => {
                    const now = new Date();
                    const todayKey = now.toISOString().slice(0, 10);
                    const monthPrefix = todayKey.slice(0, 7);
                    const daysCutoff = (days: number) => {
                        const d = new Date();
                        d.setHours(0, 0, 0, 0);
                        d.setDate(d.getDate() - (days - 1));
                        return d.toISOString().slice(0, 10);
                    };

                    const rangeSales = validSales.filter(s => {
                        if (overviewRange === 'all') return true;
                        const raw = s.createdAt || (s as any).created_at || '';
                        const dk = raw ? String(raw).slice(0, 10) : '';
                        if (!dk) return false;
                        if (overviewRange === 'today') return dk === todayKey;
                        if (overviewRange === '7d') return dk >= daysCutoff(7);
                        if (overviewRange === '30d') return dk >= daysCutoff(30);
                        if (overviewRange === 'month') return dk.startsWith(monthPrefix);
                        return true;
                    });

                    const invLookup = new Map<string, any>();
                    inventory.forEach(item => {
                        if (item.id) invLookup.set(item.id, item);
                        if (item.name) invLookup.set(item.name.trim().toLowerCase(), item);
                    });

                    let rangeRevenue = 0;
                    let rangeCogs = 0;
                    const rangePaymentMap: Record<string, number> = {};
                    const rangeCategoryMap = new Map<string, { category: string; revenue: number; profit: number; units: number }>();
                    const rangeStoreMap = new Map<string, { storeName: string; revenue: number; orders: number }>();
                    const rangeProdMap = new Map<string, { id: string; name: string; qty: number; revenue: number; profit: number; currentStock: number; reorderLevel: number }>();

                    rangeSales.forEach(sale => {
                        const saleAmt = Math.max(0, toSafeNum(sale.totalAmount ?? (sale as any).total_amount ?? 0));
                        rangeRevenue += saleAmt;

                        const pm = String((sale as any).paymentMethod || (sale as any).payment_method || 'cash').toLowerCase();
                        rangePaymentMap[pm] = (rangePaymentMap[pm] || 0) + saleAmt;

                        const sId = String(sale.storeId || (sale as any).store_id || '').trim();
                        const stObj = stores.find(st => st.id === sId);
                        const stLabel = stObj?.name || (sale as any).storeName || (isEducation ? 'Main School Store' : 'Main Store');
                        const stEntry = rangeStoreMap.get(stLabel) || { storeName: stLabel, revenue: 0, orders: 0 };
                        stEntry.revenue += saleAmt;
                        stEntry.orders += 1;
                        rangeStoreMap.set(stLabel, stEntry);

                        const lineItems = Array.isArray(sale.items) ? sale.items : [];
                        lineItems.forEach((it: any) => {
                            const qty = Math.max(0, toSafeNum(it.quantity));
                            const unitPrice = Math.max(0, toSafeNum(it.unitPrice ?? it.price));
                            const lineRev = qty * unitPrice;
                            const inv = invLookup.get(it.itemId || it.item_id) || invLookup.get(String(it.name || '').trim().toLowerCase());
                            const unitCost = inv ? firstPos(inv.costPrice, inv.cost_price, inv.buyingPrice) : 0;
                            const lineCost = unitCost * qty;
                            const lineProfit = Math.max(0, lineRev - lineCost);
                            rangeCogs += lineCost;

                            const catName = String(inv?.category || 'General Retail').trim() || 'General Retail';
                            const catEntry = rangeCategoryMap.get(catName) || { category: catName, revenue: 0, profit: 0, units: 0 };
                            catEntry.revenue += lineRev;
                            catEntry.profit += lineProfit;
                            catEntry.units += qty;
                            rangeCategoryMap.set(catName, catEntry);

                            const pKey = String(it.itemId || it.item_id || it.name || 'item');
                            const pEntry = rangeProdMap.get(pKey) || {
                                id: pKey,
                                name: inv?.name || it.name || 'Item',
                                qty: 0,
                                revenue: 0,
                                profit: 0,
                                currentStock: inv ? Math.max(0, toSafeNum(inv.quantity)) : -1,
                                reorderLevel: inv ? toSafeNum(inv.reorderLevel || 5) : 5,
                            };
                            pEntry.qty += qty;
                            pEntry.revenue += lineRev;
                            pEntry.profit += lineProfit;
                            rangeProdMap.set(pKey, pEntry);
                        });
                    });

                    const rangeOrders = rangeSales.length;
                    const rangeAov = rangeOrders > 0 ? rangeRevenue / rangeOrders : 0;
                    const rangeGrossProfit = Math.max(0, rangeRevenue - rangeCogs);
                    const rangeMarginPct = rangeRevenue > 0 ? (rangeGrossProfit / rangeRevenue) * 100 : 0;

                    // Daily Revenue & Profit Trend (last 7 or 14 days depending on filter)
                    const trendDaysCount = overviewRange === '7d' || overviewRange === 'today' ? 7 : 14;
                    const trendSeries: Array<{ key: string; label: string; revenue: number; profit: number; orders: number }> = [];
                    for (let i = trendDaysCount - 1; i >= 0; i--) {
                        const d = new Date();
                        d.setHours(0, 0, 0, 0);
                        d.setDate(d.getDate() - i);
                        trendSeries.push({
                            key: d.toISOString().slice(0, 10),
                            label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                            revenue: 0,
                            profit: 0,
                            orders: 0,
                        });
                    }
                    const trendByKey = new Map(trendSeries.map(t => [t.key, t]));
                    validSales.forEach(sale => {
                        const dk = String(sale.createdAt || (sale as any).created_at || '').slice(0, 10);
                        const bucket = trendByKey.get(dk);
                        if (!bucket) return;
                        const sAmt = Math.max(0, toSafeNum(sale.totalAmount ?? (sale as any).total_amount ?? 0));
                        let sCost = 0;
                        (Array.isArray(sale.items) ? sale.items : []).forEach((it: any) => {
                            const inv = invLookup.get(it.itemId || it.item_id) || invLookup.get(String(it.name || '').trim().toLowerCase());
                            const uc = inv ? firstPos(inv.costPrice, inv.cost_price, inv.buyingPrice) : 0;
                            sCost += uc * Math.max(0, toSafeNum(it.quantity));
                        });
                        bucket.revenue += sAmt;
                        bucket.profit += Math.max(0, sAmt - sCost);
                        bucket.orders += 1;
                    });
                    const maxTrendVal = Math.max(...trendSeries.map(t => t.revenue), 1);

                    const topCategories = Array.from(rangeCategoryMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
                    const maxCatRev = Math.max(...topCategories.map(c => c.revenue), 1);

                    const storePerf = Array.from(rangeStoreMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
                    const maxStoreRev = Math.max(...storePerf.map(s => s.revenue), 1);

                    const rangeTopProducts = Array.from(rangeProdMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
                    const maxProdRev = Math.max(...rangeTopProducts.map(p => p.revenue), 1);
                    const fastDepleting = Array.from(rangeProdMap.values())
                        .filter(p => p.currentStock >= 0 && p.currentStock <= p.reorderLevel)
                        .sort((a, b) => b.qty - a.qty)
                        .slice(0, 5);

                    const payEntries = Object.entries(rangePaymentMap).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
                    const totalPayAmt = payEntries.reduce((s, [, v]) => s + v, 0) || 1;
                    const donutColors = ['#10b981', '#4f46e5', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];
                    const radius = 42;
                    const circumference = 2 * Math.PI * radius;
                    let runningOffset = 0;

                    return (
                    <div className="space-y-6">
                        {/* Period Filter Bar */}
                        {!isEducation && (
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 px-5 py-3.5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                    Executive Performance Window
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {([
                                        ['today', 'Today'],
                                        ['7d', 'Last 7 Days'],
                                        ['30d', 'Last 30 Days'],
                                        ['month', 'This Month'],
                                        ['all', 'All Time'],
                                    ] as const).map(([key, label]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setOverviewRange(key)}
                                            className={`px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                                overviewRange === key
                                                    ? 'bg-indigo-600 text-white shadow'
                                                    : 'bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* 4 Executive KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm relative overflow-hidden group hover:border-indigo-200 transition-all">
                                <div className="relative z-10">
                                    {isEducation ? (
                                        <>
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Total Inventory Value (Cost)</p>
                                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">KES {Math.round(totalCostValue).toLocaleString()}</h3>
                                            <div className="mt-3 text-indigo-600 bg-indigo-50 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                                📦 {totalInventoryUnits.toLocaleString()} units in stock
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Gross Sales Revenue</p>
                                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">KES {Math.round(rangeRevenue).toLocaleString()}</h3>
                                            <div className="mt-3 flex items-center gap-1.5 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                                <ArrowUpRight className="w-3 h-3" /> {rangeOrders} orders • AOV KES {Math.round(rangeAov).toLocaleString()}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm relative overflow-hidden">
                                {isEducation ? (
                                    <>
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Distinct Inventory Items</p>
                                        <h3 className="text-2xl font-black text-slate-900 dark:text-white">{totalInventoryItems}</h3>
                                        <div className="mt-3 text-indigo-600 bg-indigo-50 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                            🗂️ unique items tracked
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Est. Gross Profit</p>
                                        <h3 className="text-2xl font-black text-emerald-600">KES {Math.round(rangeGrossProfit).toLocaleString()}</h3>
                                        <div className="mt-3 text-teal-700 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-300 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                            📈 {rangeMarginPct.toFixed(1)}% margin • COGS KES {Math.round(rangeCogs).toLocaleString()}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="bg-slate-900 text-white p-6 rounded-3xl shadow-lg">
                                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-300 mb-2">Live Stock Valuation (SRP)</p>
                                <h3 className="text-2xl font-black">KES {Math.round(totalRetailValue).toLocaleString()}</h3>
                                <div className="mt-3 text-slate-300 bg-white/10 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                    Cost: KES {Math.round(totalCostValue).toLocaleString()} • {totalInventoryUnits.toLocaleString()} units
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Stock Health Alerts</p>
                                <h3 className={`text-2xl font-black ${lowStockItems.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {lowStockItems.length} Low Stock
                                </h3>
                                <div className="mt-3 text-rose-600 bg-rose-50 dark:bg-rose-950/30 w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                    ⚠️ {inventory.filter(i => Math.max(0, toSafeNum(i.quantity)) === 0).length} out of stock
                                </div>
                            </div>
                        </div>

                        {/* Row 1 Charts: Daily Revenue & Profit Vertical Columns + Payment Mix Donut */}
                        {!isEducation && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                {/* Chart 1: Daily Revenue & Profit Vertical Columns */}
                                <div className="lg:col-span-8 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                                Daily Revenue &amp; Profit Trend ({trendDaysCount} Days)
                                            </h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                Vertical comparison of gross sales vs estimated profit
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3 text-[10px] font-black uppercase">
                                            <span className="flex items-center gap-1.5 text-indigo-600"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" /> Revenue</span>
                                            <span className="flex items-center gap-1.5 text-emerald-600"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Est. Profit</span>
                                        </div>
                                    </div>
                                    <div className="h-48 flex items-end justify-between gap-1.5 pt-6 border-b border-slate-100 dark:border-slate-700 pb-1">
                                        {trendSeries.map(day => {
                                            const revH = day.revenue > 0 ? Math.max(8, Math.round((day.revenue / maxTrendVal) * 100)) : 3;
                                            const profH = day.profit > 0 ? Math.max(6, Math.round((day.profit / maxTrendVal) * 100)) : 2;
                                            return (
                                                <div key={day.key} className="flex-1 flex flex-col items-center h-full justify-end group relative min-w-0">
                                                    <div className="absolute -top-9 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[9px] font-black px-2 py-1 rounded-lg whitespace-nowrap z-20 pointer-events-none shadow-lg">
                                                        {day.label}: Rev KES {Math.round(day.revenue).toLocaleString()} • Profit KES {Math.round(day.profit).toLocaleString()} ({day.orders})
                                                    </div>
                                                    <div className="w-full flex items-end justify-center gap-0.5 h-36">
                                                        <div className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${day.revenue > 0 ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'}`} style={{ height: `${revH}%` }} />
                                                        <div className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${day.profit > 0 ? 'bg-emerald-500' : 'bg-slate-100 dark:bg-slate-800'}`} style={{ height: `${profH}%` }} />
                                                    </div>
                                                    <span className="text-[8px] font-bold text-slate-400 truncate w-full text-center mt-1.5">
                                                        {day.label}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Chart 2: Payment Method Mix Donut */}
                                <div className="lg:col-span-4 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between space-y-4">
                                    <div>
                                        <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Payment Method Mix</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Cash vs M-Pesa &amp; Bank</p>
                                    </div>
                                    {payEntries.length === 0 ? (
                                        <p className="text-xs font-bold text-slate-400 text-center py-10">No sales in selected period.</p>
                                    ) : (
                                        <>
                                            <div className="flex items-center justify-center relative py-1">
                                                <svg viewBox="0 0 110 110" className="w-36 h-36 -rotate-90">
                                                    <circle cx="55" cy="55" r={radius} fill="none" stroke="currentColor" strokeWidth="14" className="text-slate-100 dark:text-slate-700" />
                                                    {payEntries.map(([method, amt], idx) => {
                                                        const dash = (amt / totalPayAmt) * circumference;
                                                        const segOffset = runningOffset;
                                                        runningOffset += dash;
                                                        return (
                                                            <circle
                                                                key={method}
                                                                cx="55"
                                                                cy="55"
                                                                r={radius}
                                                                fill="none"
                                                                stroke={donutColors[idx % donutColors.length]}
                                                                strokeWidth="14"
                                                                strokeDasharray={`${dash} ${circumference - dash}`}
                                                                strokeDashoffset={-segOffset}
                                                            />
                                                        );
                                                    })}
                                                </svg>
                                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                                                    <span className="text-[9px] font-black uppercase text-slate-400">Revenue</span>
                                                    <span className="text-xs font-black text-slate-900 dark:text-white">KES {Math.round(rangeRevenue).toLocaleString()}</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                {payEntries.map(([method, amt], idx) => (
                                                    <div key={method} className="flex items-center justify-between text-[11px]">
                                                        <span className="flex items-center gap-1.5 font-bold uppercase text-slate-600 dark:text-slate-300">
                                                            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: donutColors[idx % donutColors.length] }} />
                                                            {method}
                                                        </span>
                                                        <span className="font-black text-slate-900 dark:text-white">
                                                            {Math.round((amt / totalPayAmt) * 100)}% • KES {Math.round(amt).toLocaleString()}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Row 2 Charts: Sales by Category + Branch / Store Performance */}
                        {!isEducation && (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Chart 3: Sales by Category */}
                                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                    <div>
                                        <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Sales by Product Category</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Revenue &amp; units sold per category</p>
                                    </div>
                                    {topCategories.length === 0 ? (
                                        <p className="text-xs font-bold text-slate-400 text-center py-8">No category sales recorded in this period.</p>
                                    ) : (
                                        <div className="space-y-3.5">
                                            {topCategories.map(cat => {
                                                const pct = Math.max(6, Math.round((cat.revenue / maxCatRev) * 100));
                                                return (
                                                    <div key={cat.category} className="space-y-1">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-black text-slate-800 dark:text-slate-100">{cat.category} <span className="text-[10px] font-bold text-slate-400">({cat.units} pcs)</span></span>
                                                            <span className="font-black text-indigo-600 dark:text-indigo-400">KES {Math.round(cat.revenue).toLocaleString()}</span>
                                                        </div>
                                                        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                                            <div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-sky-500" style={{ width: `${pct}%` }} />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* Chart 4: Branch / Store Performance (Vertical Columns) */}
                                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                    <div>
                                        <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Branch / Store Performance</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Revenue &amp; order comparison across outlets</p>
                                    </div>
                                    {storePerf.length === 0 ? (
                                        <p className="text-xs font-bold text-slate-400 text-center py-8">No branch sales recorded in this period.</p>
                                    ) : (
                                        <div className="h-44 flex items-end justify-around gap-3 pt-6 border-b border-slate-100 dark:border-slate-700 pb-1">
                                            {storePerf.map((st, idx) => {
                                                const h = Math.max(12, Math.round((st.revenue / maxStoreRev) * 100));
                                                const colors = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-violet-500', 'bg-sky-500'];
                                                return (
                                                    <div key={st.storeName} className="flex-1 max-w-[90px] flex flex-col items-center h-full justify-end group relative">
                                                        <span className="text-[9px] font-black text-slate-700 dark:text-slate-200 mb-1">
                                                            KES {Math.round(st.revenue).toLocaleString()}
                                                        </span>
                                                        <div className={`w-10 rounded-t-xl ${colors[idx % colors.length]} transition-all shadow-sm`} style={{ height: `${h}%` }} />
                                                        <span className="text-[9px] font-black uppercase text-slate-500 dark:text-slate-400 truncate w-full text-center mt-1.5" title={`${st.storeName} (${st.orders} orders)`}>
                                                            {st.storeName}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Row 3: Top Best-Selling Products + Fast-Depleting Urgent Restock Alerts */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm p-6 space-y-4">
                                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">🏆 Top Performing Products</h3>
                                {rangeTopProducts.length === 0 ? (
                                    <p className="text-xs font-bold text-slate-400 text-center py-8">No sales data available for this period.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {rangeTopProducts.map((prod, idx) => {
                                            const barW = Math.max(8, Math.round((prod.revenue / maxProdRev) * 100));
                                            return (
                                                <div key={prod.id} className="p-3.5 bg-slate-50 dark:bg-slate-900/50 rounded-2xl space-y-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 flex items-center justify-center font-black text-xs shrink-0">
                                                                #{idx + 1}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-xs text-slate-900 dark:text-white truncate">{prod.name}</p>
                                                                <p className="text-[10px] text-slate-500 font-medium">{prod.qty} units sold • Profit KES {Math.round(prod.profit).toLocaleString()}</p>
                                                            </div>
                                                        </div>
                                                        <p className="font-black text-xs text-slate-900 dark:text-white shrink-0">KES {Math.round(prod.revenue).toLocaleString()}</p>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${barW}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-rose-100 dark:border-rose-900/40 shadow-sm p-6 space-y-4">
                                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">🚨 Fast-Depleting Items (Urgent Restock)</h3>
                                {fastDepleting.length === 0 ? (
                                    <p className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 p-6 rounded-2xl text-center">
                                        All recently sold items have healthy remaining stock.
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {fastDepleting.map(item => (
                                            <div key={item.id} className="flex items-center justify-between p-3.5 bg-rose-50/60 dark:bg-rose-950/20 rounded-2xl border border-rose-100 dark:border-rose-900/40">
                                                <div className="min-w-0">
                                                    <p className="font-black text-xs text-slate-900 dark:text-white truncate">{item.name}</p>
                                                    <p className="text-[10px] font-bold text-slate-500">Sold {item.qty} units in period • Reorder at ≤ {item.reorderLevel}</p>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[10px] font-black uppercase shrink-0">
                                                    {item.currentStock} left
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    );
                })()}

                {/* ----------------- INVENTORY TAB ----------------- */}
                {activeTab === 'inventory' && (
                    <div className="space-y-6">
                        {/* KPIs */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-gradient-to-br from-indigo-900 to-indigo-700 p-6 rounded-3xl shadow-xl relative overflow-hidden group text-white">
                                <div className="relative z-10">
                                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-2">
                                        {isEducation ? 'Total Inventory Cost Value' : 'Total Retail Value (SRP)'}
                                    </p>
                                    <h3 className="text-3xl font-black">KES {isEducation ? totalCostValue?.toLocaleString() : totalRetailValue?.toLocaleString()}</h3>
                                    {!isEducation && (
                                        <div className="mt-4 flex items-center gap-2 text-indigo-900 bg-white w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                            Projected Profit: KES {projectedProfit?.toLocaleString()}
                                        </div>
                                    )}
                                    {isEducation && (
                                        <div className="mt-4 flex items-center gap-2 text-indigo-900 bg-white w-fit px-3 py-1 rounded-full text-[10px] font-bold">
                                            📦 {totalInventoryUnits} units across {totalInventoryItems} items
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm relative overflow-hidden">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                                    {isEducation ? 'Assessed SRP Value' : 'Total Cost Basis'}
                                </p>
                                <h3 className="text-3xl font-black text-slate-900 dark:text-white">KES {isEducation ? totalRetailValue?.toLocaleString() : totalCostValue?.toLocaleString()}</h3>
                                {isEducation && (
                                    <p className="text-[10px] text-slate-400 font-bold mt-2 uppercase">Based on item unit prices</p>
                                )}
                            </div>

                            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm relative overflow-hidden">
                                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Stock Holding</p>
                                <h3 className="text-3xl font-black text-slate-900 dark:text-white">{totalInventoryUnits}</h3>
                                <p className="text-xs text-slate-500 font-medium mt-1">across {totalInventoryItems} distinct items</p>
                            </div>
                        </div>

                        {/* Low Stock Alerts */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-rose-100 shadow-sm p-8">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Requires Immediate Reorder</h3>
                            </div>

                            {lowStockItems.length === 0 ? (
                                <p className="text-sm font-bold text-emerald-600 bg-emerald-50 p-4 rounded-xl text-center">All inventory stock levels are healthy.</p>
                            ) : (
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-slate-100">
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Product SKU</th>
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Current Qty</th>
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Reorder Threshold</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {lowStockItems.map(item => (
                                            <tr key={item.id} className="group hover:bg-slate-50 transition-colors">
                                                <td className="py-4">
                                                    <p className="font-bold text-slate-900">{item.name}</p>
                                                    <p className="text-xs font-mono text-slate-500">{item.sku}</p>
                                                </td>
                                                <td className="py-4">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800">
                                                        {item.quantity} {item.unit}
                                                    </span>
                                                </td>
                                                <td className="py-4 font-medium text-slate-500">
                                                    {item.reorderLevel} {item.unit}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                )}

                {/* ----------------- AGENT PERFORMANCE TAB ----------------- */}
                {activeTab === 'agents' && (
                    <div className="space-y-6">

                        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm p-8 overflow-hidden">
                            <h3 className="text-lg font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tight">Agent Sales Leaderboard</h3>

                            {activeAgents.length === 0 ? (
                                <p className="text-sm font-bold text-slate-400 text-center py-10">No agent sales activity found.</p>
                            ) : (
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="border-b border-slate-100">
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Agent Name</th>
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Sales Closed</th>
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Attributed Revenue</th>
                                            <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Commissions Unpaid</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        {activeAgents.map((agent, idx) => (
                                            <tr key={idx} className="group hover:bg-slate-50 transition-colors">
                                                <td className="py-4 flex items-center gap-3">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${idx === 0 ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>
                                                        {idx + 1}
                                                    </div>
                                                    <span className="font-bold text-slate-900">{agent.name}</span>
                                                </td>
                                                <td className="py-4 font-medium text-slate-600">
                                                    {agent.salesCount} Deals
                                                </td>
                                                <td className="py-4 font-black text-teal-600 text-right">
                                                    KES {agent.totalRevenue?.toLocaleString()}
                                                </td>
                                                <td className="py-4 text-right">
                                                    {agent.pendingCommission > 0 ? (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black bg-rose-50 text-rose-600">
                                                            KES {agent.pendingCommission?.toLocaleString()} Pend.
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 text-sm font-medium">KES 0.00</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                    </div>
                )}

                {/* ----------------- STATEMENTS TAB ----------------- */}
                {activeTab === 'statements' && <SalesStatementsManager />}

                {/* ----------------- INVENTORY REPORTS TAB ----------------- */}
                {activeTab === 'inventory_reports' && <InventoryReportsManager />}

                {/* ----------------- ISSUANCE LEDGER TAB ----------------- */}
                {activeTab === 'issuance' && <IssuanceLedgerManager />}

                {/* ----------------- RECEIPT LEDGER TAB ----------------- */}
                {activeTab === 'receipt' && <ReceiptLedgerManager />}

                {/* ----------------- POS RECEIPTS & APPROVALS TAB ----------------- */}
                {activeTab === 'pos_receipts' && <PosReceiptsManager />}

                {/* ----------------- END-OF-DAY SOLD INVENTORY TAB ----------------- */}
                {activeTab === 'eod_sold' && <EodSoldInventoryManager />}
            </div>
        </div>
    );
}

