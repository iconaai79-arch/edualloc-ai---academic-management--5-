import React, { useState, useEffect, useMemo, useRef } from 'react';
import { StockReceipt, StockReceiptItem, Supplier, RetailInventoryItem, RetailSerializedItem, RetailStore, User } from '../../types';
import { apiService } from '../../services/apiService';
import { PlusIcon } from '../icons/PlusIcon';
import { ArchiveBoxIcon as Package } from '../icons/ArchiveBoxIcon';
import { TrashIcon } from '../icons/TrashIcon';
import { MagnifyingGlassIcon as SearchIcon } from '../icons/MagnifyingGlassIcon';
import { TruckIcon } from '../icons/TruckIcon';
import { DocumentTextIcon as ReceiptIcon } from '../icons/DocumentTextIcon';
import { syncInventoryWithReceipt } from '../../utils/inventorySync';
import {
    isElectronicOrSerializedItem,
    normalizeSerial,
    parseSerialBatch,
    validateReceiptScanning
} from '../../utils/retailSerialUtils';
import { BarcodeCameraScanner, playScanBeep } from './BarcodeCameraScanner';
import { Camera, ScanBarcode, CheckCircle2, AlertTriangle, X, Cpu } from 'lucide-react';

interface RetailStockReceiptsProps {
    institutionId: string;
    currentUser: User;
    lockedStoreId?: string | null;
}

export function RetailStockReceipts({ institutionId, currentUser, lockedStoreId }: RetailStockReceiptsProps) {
    const [receipts, setReceipts] = useState<StockReceipt[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [stores, setStores] = useState<RetailStore[]>([]);
    const [inventoryItems, setInventoryItems] = useState<RetailInventoryItem[]>([]);
    const [serializedRecords, setSerializedRecords] = useState<RetailSerializedItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [editingReceiptId, setEditingReceiptId] = useState<string | null>(null);
    const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null);

    const [formData, setFormData] = useState<Partial<StockReceipt>>({
        supplierId: '',
        storeId: lockedStoreId || '',
        referenceNumber: '',
        receiptDate: new Date().toISOString().split('T')[0],
        notes: '',
        items: []
    });

    const [itemSearchQuery, setItemSearchQuery] = useState('');
    const [showItemDropdown, setShowItemDropdown] = useState(false);

    // Scanning state
    const [globalScanInput, setGlobalScanInput] = useState('');
    const [activeSerialItemIndex, setActiveSerialItemIndex] = useState<number | null>(null);
    const [serialDrafts, setSerialDrafts] = useState<Record<number, string>>({});
    const [expandedSerialRows, setExpandedSerialRows] = useState<Record<number, boolean>>({});
    const [requireUnitScanForAll, setRequireUnitScanForAll] = useState(true);
    const [scanFeedback, setScanFeedback] = useState<{ type: 'ok' | 'error' | 'info'; message: string } | null>(null);
    const [cameraTarget, setCameraTarget] = useState<'global' | number | null>(null);
    const serialInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

    const flashFeedback = (type: 'ok' | 'error' | 'info', message: string) => {
        setScanFeedback({ type, message });
        playScanBeep(type === 'error' ? 'error' : 'ok');
    };

    useEffect(() => {
        // Auto-migration to ensure retail_stock_receipts table exists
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
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
            ALTER TABLE public.retail_stock_receipts ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

            -- Enable RLS
            ALTER TABLE public.retail_stock_receipts ENABLE ROW LEVEL SECURITY;

            -- Recreate policies with standard tenancy and fallback checks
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

            CREATE TABLE IF NOT EXISTS public.retail_serialized_items (
                id TEXT PRIMARY KEY,
                institution_id TEXT NOT NULL,
                item_id TEXT NOT NULL,
                store_id TEXT,
                serial_number TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'in_stock',
                cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
                sold_price NUMERIC(12, 2),
                sale_id TEXT,
                receipt_id TEXT,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
            ALTER TABLE public.retail_serialized_items ADD COLUMN IF NOT EXISTS receipt_id TEXT;
            ALTER TABLE public.retail_serialized_items ENABLE ROW LEVEL SECURITY;
            DROP POLICY IF EXISTS "Users can view serialized items for their institution" ON public.retail_serialized_items;
            DROP POLICY IF EXISTS "Admins can manage serialized items for their institution" ON public.retail_serialized_items;
            DROP POLICY IF EXISTS "Users can view retail_serialized_items" ON public.retail_serialized_items;
            DROP POLICY IF EXISTS "Admins can manage retail_serialized_items" ON public.retail_serialized_items;
            CREATE POLICY "Users can view retail_serialized_items"
                ON public.retail_serialized_items FOR SELECT
                USING (
                    institution_id::text = public.get_curr_user_inst_id()
                    OR (public.get_curr_user_inst_id() IS NULL AND (auth.role() = 'anon' OR auth.role() = 'authenticated'))
                );
            CREATE POLICY "Admins can manage retail_serialized_items"
                ON public.retail_serialized_items FOR ALL
                USING (
                    institution_id::text = public.get_curr_user_inst_id()
                    OR (public.get_curr_user_inst_id() IS NULL AND (auth.role() = 'anon' OR auth.role() = 'authenticated'))
                );
            GRANT ALL ON TABLE public.retail_serialized_items TO anon, authenticated, service_role;
            NOTIFY pgrst, 'reload schema';
        `;
        apiService.runMigration(migrationSql)
            .then(() => fetchData())
            .catch(() => fetchData());
    }, [institutionId]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const [receiptsData, suppliersData, itemsData, storesData, serialsData] = await Promise.all([
                apiService.fetchModuleRecords<StockReceipt>('retail_stock_receipts', institutionId),
                apiService.fetchModuleRecords<Supplier>('suppliers', institutionId),
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId),
                apiService.fetchModuleRecords<RetailStore>('retail_stores', institutionId).catch(() => []),
                apiService.fetchModuleRecords<RetailSerializedItem>('retail_serialized_items', institutionId).catch(() => [])
            ]);
            
            // Merge with local fallback receipts if any
            let mergedReceipts = receiptsData || [];
            try {
                const localReceipts = JSON.parse(localStorage.getItem('eduai_fallback_stock_receipts') || '[]');
                if (localReceipts.length > 0) {
                    const dbIds = new Set(mergedReceipts.map(r => r.id));
                    const uniqueLocal = localReceipts.filter((r: any) => !dbIds.has(r.id));
                    mergedReceipts = [...mergedReceipts, ...uniqueLocal];
                }
            } catch (e) {
                console.error("Failed to parse local fallback receipts:", e);
            }

            let mergedSerials: RetailSerializedItem[] = Array.isArray(serialsData) ? serialsData : [];
            try {
                const localSerials = JSON.parse(localStorage.getItem('eduai_fallback_serialized_items') || '[]');
                if (Array.isArray(localSerials) && localSerials.length > 0) {
                    const dbSerialIds = new Set(mergedSerials.map(s => s.id));
                    const uniqueLocalSerials = localSerials.filter((s: any) => s && s.institutionId === institutionId && !dbSerialIds.has(s.id));
                    mergedSerials = [...mergedSerials, ...uniqueLocalSerials];
                }
            } catch {}

            setReceipts(mergedReceipts);
            setSuppliers(suppliersData || []);
            setInventoryItems(itemsData || []);
            setStores(storesData || []);
            setSerializedRecords(mergedSerials);
        } catch (error) {
            console.error('Failed to load stock receipts data:', error);
            try {
                const localReceipts = JSON.parse(localStorage.getItem('eduai_fallback_stock_receipts') || '[]');
                setReceipts(localReceipts);
            } catch {}
        } finally {
            setIsLoading(false);
        }
    };

    const existingSerialsSet = useMemo(() => {
        const set = new Set<string>();
        for (const rec of serializedRecords) {
            if (editingReceiptId && (rec as any).receiptId === editingReceiptId) continue;
            if (editingReceiptId && (rec as any).receipt_id === editingReceiptId) continue;
            const sn = normalizeSerial((rec as any).serialNumber || (rec as any).serial_number || '');
            if (sn) set.add(sn.toLowerCase());
        }
        // Also guard against serials already recorded on completed receipts (in case table sync was offline)
        for (const r of receipts) {
            if (editingReceiptId && r.id === editingReceiptId) continue;
            for (const it of (r.items || [])) {
                for (const sn of (it.serialNumbers || [])) {
                    const norm = normalizeSerial(sn).toLowerCase();
                    if (norm) set.add(norm);
                }
            }
        }
        return set;
    }, [serializedRecords, receipts, editingReceiptId]);

    const handleAddItem = (inventoryItem: RetailInventoryItem, addedByScan = false) => {
        const currentItems = formData.items || [];
        const existingItemIndex = currentItems.findIndex(i => i.itemId === inventoryItem.id);
        const shouldTrackSerial = isElectronicOrSerializedItem(inventoryItem);

        if (existingItemIndex >= 0) {
            const newItems = [...currentItems];
            const existing = newItems[existingItemIndex];
            const updated: StockReceiptItem = {
                ...existing,
                quantity: existing.quantity + 1,
                scannedCount: addedByScan && !existing.requiresSerialScan
                    ? (existing.scannedCount || 0) + 1
                    : existing.scannedCount
            };
            newItems[existingItemIndex] = updated;
            setFormData(prev => ({ ...prev, items: newItems }));
            if (existing.requiresSerialScan) {
                setExpandedSerialRows(prev => ({ ...prev, [existingItemIndex]: true }));
                setActiveSerialItemIndex(existingItemIndex);
                setTimeout(() => serialInputRefs.current[existingItemIndex]?.focus(), 60);
            }
        } else {
            const newIndex = currentItems.length;
            const nextItem: StockReceiptItem = {
                itemId: inventoryItem.id,
                itemName: inventoryItem.name,
                sku: inventoryItem.sku,
                barcode: inventoryItem.barcode,
                category: inventoryItem.category,
                quantity: 1,
                unitCost: inventoryItem.costPrice || 0,
                requiresSerialScan: shouldTrackSerial,
                serialNumbers: [],
                scannedCount: addedByScan && !shouldTrackSerial ? 1 : 0,
                scanSkipped: false
            };
            setFormData(prev => ({
                ...prev,
                items: [...(prev.items || []), nextItem]
            }));
            if (shouldTrackSerial) {
                setExpandedSerialRows(prev => ({ ...prev, [newIndex]: true }));
                setActiveSerialItemIndex(newIndex);
                flashFeedback('info', `${inventoryItem.name} is electronic — scan its Serial / IMEI number.`);
                setTimeout(() => serialInputRefs.current[newIndex]?.focus(), 60);
            }
        }
        setItemSearchQuery('');
        setShowItemDropdown(false);
    };

    const handleAttachSerials = (itemIndex: number, rawInput: string): boolean => {
        const parsed = parseSerialBatch(rawInput);
        if (parsed.length === 0) return false;

        const currentItems = [...(formData.items || [])];
        const item = currentItems[itemIndex];
        if (!item) return false;

        const currentSerials = Array.isArray(item.serialNumbers) ? [...item.serialNumbers] : [];
        const allOtherReceiptSerials = new Set<string>();
        currentItems.forEach((it, idx) => {
            if (idx === itemIndex) return;
            (it.serialNumbers || []).forEach(s => allOtherReceiptSerials.add(normalizeSerial(s).toLowerCase()));
        });
        const currentLower = new Set(currentSerials.map(s => normalizeSerial(s).toLowerCase()));

        const added: string[] = [];
        const rejected: string[] = [];

        for (const sn of parsed) {
            const key = sn.toLowerCase();
            if (currentLower.has(key)) {
                rejected.push(`${sn} (already scanned)`);
                continue;
            }
            if (allOtherReceiptSerials.has(key)) {
                rejected.push(`${sn} (used on another item)`);
                continue;
            }
            if (existingSerialsSet.has(key)) {
                rejected.push(`${sn} (already in stock)`);
                continue;
            }
            currentSerials.push(sn);
            currentLower.add(key);
            added.push(sn);
        }

        const nextQty = Math.max(Number(item.quantity || 1), currentSerials.length);
        currentItems[itemIndex] = {
            ...item,
            requiresSerialScan: true,
            serialNumbers: currentSerials,
            quantity: nextQty
        };
        setFormData(prev => ({ ...prev, items: currentItems }));
        setSerialDrafts(prev => ({ ...prev, [itemIndex]: '' }));
        setExpandedSerialRows(prev => ({ ...prev, [itemIndex]: true }));

        if (rejected.length > 0 && added.length === 0) {
            flashFeedback('error', `Duplicate blocked: ${rejected.join(', ')}`);
            return false;
        }
        if (rejected.length > 0) {
            flashFeedback('error', `Added ${added.length}, blocked duplicate(s): ${rejected.join(', ')}`);
        } else {
            const remaining = Math.max(0, nextQty - currentSerials.length);
            flashFeedback(
                'ok',
                remaining === 0
                    ? `✓ All ${currentSerials.length}/${nextQty} serial/IMEI scanned for ${item.itemName}!`
                    : `Scanned ${added.length} SN (${currentSerials.length}/${nextQty}) for ${item.itemName}`
            );
            // Auto-advance to next incomplete serialized item when done
            if (remaining === 0) {
                const nextIncomplete = currentItems.findIndex((it, idx) =>
                    idx !== itemIndex &&
                    it.requiresSerialScan &&
                    (it.serialNumbers?.length || 0) < Number(it.quantity || 0)
                );
                if (nextIncomplete >= 0) {
                    setActiveSerialItemIndex(nextIncomplete);
                    setExpandedSerialRows(prev => ({ ...prev, [nextIncomplete]: true }));
                    setTimeout(() => serialInputRefs.current[nextIncomplete]?.focus(), 80);
                } else {
                    setActiveSerialItemIndex(null);
                }
            }
        }
        return added.length > 0;
    };

    const handleRemoveSerial = (itemIndex: number, serialIndex: number) => {
        const currentItems = [...(formData.items || [])];
        const item = currentItems[itemIndex];
        if (!item) return;
        const nextSerials = [...(item.serialNumbers || [])];
        nextSerials.splice(serialIndex, 1);
        currentItems[itemIndex] = { ...item, serialNumbers: nextSerials };
        setFormData(prev => ({ ...prev, items: currentItems }));
    };

    const handleGlobalScan = (rawCode: string) => {
        const code = normalizeSerial(rawCode);
        if (!code) return;
        const codeLow = code.toLowerCase();

        // Check if it matches an inventory item barcode or SKU
        const matchedInventory = inventoryItems.find(i =>
            (i.barcode && i.barcode.trim().toLowerCase() === codeLow) ||
            (i.sku && i.sku.trim().toLowerCase() === codeLow)
        );

        // If a serialized line is currently selected AND the scanned code is NOT a known product SKU/barcode,
        // treat it as a Serial/IMEI scan for that active line!
        if (activeSerialItemIndex !== null && formData.items?.[activeSerialItemIndex]?.requiresSerialScan && !matchedInventory) {
            handleAttachSerials(activeSerialItemIndex, code);
            setGlobalScanInput('');
            return;
        }

        const currentItems = formData.items || [];
        if (matchedInventory) {
            const existingIdx = currentItems.findIndex(i => i.itemId === matchedInventory.id);
            if (existingIdx >= 0) {
                const existing = currentItems[existingIdx];
                if (existing.requiresSerialScan) {
                    setExpandedSerialRows(prev => ({ ...prev, [existingIdx]: true }));
                    setActiveSerialItemIndex(existingIdx);
                    flashFeedback('info', `${existing.itemName} found — now scan its Serial / IMEI (${(existing.serialNumbers?.length || 0)}/${existing.quantity}).`);
                    setTimeout(() => serialInputRefs.current[existingIdx]?.focus(), 60);
                } else {
                    const nextScanned = (existing.scannedCount || 0) + 1;
                    const nextQty = Math.max(Number(existing.quantity || 0), nextScanned);
                    const nextItems = [...currentItems];
                    nextItems[existingIdx] = { ...existing, scannedCount: nextScanned, quantity: nextQty, scanSkipped: false };
                    setFormData(prev => ({ ...prev, items: nextItems }));
                    flashFeedback('ok', `✓ Scanned ${existing.itemName} (${nextScanned}/${nextQty})`);
                }
            } else {
                handleAddItem(matchedInventory, true);
                if (!isElectronicOrSerializedItem(matchedInventory)) {
                    flashFeedback('ok', `✓ Added & scanned ${matchedInventory.name}`);
                }
            }
            setGlobalScanInput('');
            return;
        }

        // If there's an incomplete serialized line waiting for a serial number, attach it automatically
        const waitingIdx = currentItems.findIndex(it =>
            it.requiresSerialScan && (it.serialNumbers?.length || 0) < Number(it.quantity || 0)
        );
        if (waitingIdx >= 0) {
            handleAttachSerials(waitingIdx, code);
            setGlobalScanInput('');
            return;
        }

        flashFeedback('error', `No product matched barcode/SKU "${code}". Search manually or select an electronic item to scan its Serial/IMEI.`);
        setGlobalScanInput('');
    };

    // Global USB/Bluetooth handheld scanner listener while Receive Stock modal is open
    useEffect(() => {
        if (!isAddModalOpen || cameraTarget !== null) return;
        let buffer = '';
        let lastTime = Date.now();

        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (
                target && (
                    target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable
                )
            ) {
                return;
            }
            const now = Date.now();
            if (now - lastTime > 65) buffer = '';
            if (e.key === 'Enter' && buffer.length >= 3) {
                e.preventDefault();
                handleGlobalScan(buffer);
                buffer = '';
            } else if (e.key.length === 1) {
                buffer += e.key;
                lastTime = now;
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    });

    const handleUpdateItem = (index: number, field: keyof StockReceiptItem, value: any) => {
        const newItems = [...(formData.items || [])];
        newItems[index] = { ...newItems[index], [field]: value };
        setFormData({ ...formData, items: newItems });
    };

    const handleToggleSerialRequired = (index: number) => {
        const newItems = [...(formData.items || [])];
        const current = newItems[index];
        if (!current) return;
        const nextReq = !current.requiresSerialScan;
        newItems[index] = {
            ...current,
            requiresSerialScan: nextReq,
            serialNumbers: current.serialNumbers || []
        };
        setFormData({ ...formData, items: newItems });
        if (nextReq) {
            setExpandedSerialRows(prev => ({ ...prev, [index]: true }));
            setActiveSerialItemIndex(index);
            setTimeout(() => serialInputRefs.current[index]?.focus(), 60);
        } else if (activeSerialItemIndex === index) {
            setActiveSerialItemIndex(null);
        }
    };

    const syncSerializedItemsForReceipt = async (receipt: StockReceipt, isUpdateOrDelete = false, deleteOnly = false) => {
        const effectiveStoreId = receipt.storeId || lockedStoreId || stores[0]?.id || 'main';
        const nowIso = new Date().toISOString();

        // Remove previous non-sold serial records for this receipt when editing or deleting
        if (isUpdateOrDelete) {
            const oldRows = serializedRecords.filter(r =>
                ((r as any).receiptId === receipt.id || (r as any).receipt_id === receipt.id) &&
                r.status !== 'sold'
            );
            for (const row of oldRows) {
                await apiService.deleteModuleRecord('retail_serialized_items', row.id).catch(() => {});
            }
            try {
                const localSerials = JSON.parse(localStorage.getItem('eduai_fallback_serialized_items') || '[]');
                const filtered = localSerials.filter((s: any) => !(((s.receiptId === receipt.id || s.receipt_id === receipt.id)) && s.status !== 'sold'));
                localStorage.setItem('eduai_fallback_serialized_items', JSON.stringify(filtered));
            } catch {}
        }

        if (deleteOnly) return;

        const newRecords: RetailSerializedItem[] = [];
        for (const it of (receipt.items || [])) {
            if (!it.requiresSerialScan || !Array.isArray(it.serialNumbers) || it.serialNumbers.length === 0) continue;
            for (const rawSn of it.serialNumbers) {
                const sn = normalizeSerial(rawSn);
                if (!sn) continue;
                const rec: RetailSerializedItem = {
                    id: `ser_${receipt.id}_${Math.random().toString(36).substring(2, 8)}_${Date.now().toString(36)}`,
                    institutionId,
                    itemId: it.itemId,
                    storeId: effectiveStoreId,
                    serialNumber: sn,
                    status: 'in_stock',
                    costPrice: Number(it.unitCost || 0),
                    receiptId: receipt.id,
                    createdAt: nowIso
                };
                try {
                    await apiService.saveModuleRecord('retail_serialized_items', rec);
                } catch {
                    // Saved in fallback below
                }
                newRecords.push(rec);
            }
        }

        if (newRecords.length > 0) {
            try {
                const localSerials = JSON.parse(localStorage.getItem('eduai_fallback_serialized_items') || '[]');
                localStorage.setItem('eduai_fallback_serialized_items', JSON.stringify([...localSerials, ...newRecords]));
            } catch {}
        }
    };

    const scanValidation = useMemo(() => {
        return validateReceiptScanning(formData.items || [], {
            existingSerials: existingSerialsSet,
            requireUnitScanForAll
        });
    }, [formData.items, existingSerialsSet, requireUnitScanForAll]);

    const handleRemoveItem = (index: number) => {
        const newItems = [...(formData.items || [])];
        newItems.splice(index, 1);
        setFormData({ ...formData, items: newItems });
        setActiveSerialItemIndex(prev => {
            if (prev === null) return null;
            if (prev === index) return null;
            return prev > index ? prev - 1 : prev;
        });
        setCameraTarget(prev => {
            if (typeof prev !== 'number') return prev;
            if (prev === index) return null;
            return prev > index ? prev - 1 : prev;
        });
        setExpandedSerialRows({});
        setSerialDrafts({});
    };

    const calculateTotal = () => {
        return (formData.items || []).reduce((total, item) => total + (item.quantity * item.unitCost), 0);
    };

    const isDirectorOrManager = useMemo(() => {
        const roleLow = String(currentUser?.role || '').toLowerCase();
        return (
            ['admin', 'super_admin', 'director', 'managing_director', 'owner', 'manager', 'store_manager', 'principal', 'head_teacher'].includes(roleLow) ||
            (typeof window !== 'undefined' && Boolean(localStorage.getItem('eduai_super_admin_session')))
        );
    }, [currentUser?.role]);

    const handleReprintStockReceipt = (receipt: StockReceipt) => {
        const items = Array.isArray(receipt.items) ? receipt.items : [];
        const win = window.open('', '_blank', 'width=720,height=820');
        if (!win) {
            alert('Please allow popups to reprint stock receipts.');
            return;
        }
        win.document.write(`<!doctype html><html><head><title>Stock Receipt Reprint - ${receipt.referenceNumber}</title><style>
            body{font-family:system-ui,-apple-system,sans-serif;padding:28px;color:#0f172a;max-width:720px;margin:0 auto;}
            .hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:18px;}
            .badge{display:inline-block;padding:4px 10px;border:1.5px solid #0f172a;border-radius:6px;font-weight:900;font-size:11px;letter-spacing:1px;}
            table{width:100%;border-collapse:collapse;margin-top:14px;}
            th,td{border-bottom:1px solid #e2e8f0;padding:10px 8px;text-align:left;font-size:12px;}
            th{background:#f8fafc;text-transform:uppercase;font-size:10px;letter-spacing:0.8px;}
            .r{text-align:right;} .tot{font-size:16px;font-weight:900;}
            .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin-bottom:10px;}
        </style></head><body>
            <div class="hdr">
                <div>
                    <h2 style="margin:0;font-size:20px;text-transform:uppercase;">Goods Received Note / Stock Receipt</h2>
                    <p style="margin:4px 0 0;color:#64748b;font-size:12px;">Ref: <strong>${receipt.referenceNumber}</strong></p>
                </div>
                <span class="badge">*** REPRINT ***</span>
            </div>
            <div class="meta">
                <div><strong>Supplier:</strong> ${receipt.supplierName || 'N/A'}</div>
                <div><strong>Receipt Date:</strong> ${new Date(receipt.receiptDate).toLocaleDateString()}</div>
                <div><strong>Status:</strong> ${String(receipt.status || 'completed').toUpperCase()}</div>
                <div><strong>Reprinted On:</strong> ${new Date().toLocaleString()}</div>
            </div>
            ${receipt.notes ? `<p style="font-size:12px;color:#475569;"><strong>Notes:</strong> ${receipt.notes}</p>` : ''}
            <table>
                <thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Unit Cost</th><th class="r">Line Total</th></tr></thead>
                <tbody>
                    ${items.map((it, idx) => `<tr>
                        <td>${idx + 1}</td>
                        <td>
                            ${it.itemName}
                            ${Array.isArray(it.serialNumbers) && it.serialNumbers.length > 0
                                ? `<div style="margin-top:4px;font-size:10px;color:#334155;font-family:monospace;"><strong>SN / IMEI (${it.serialNumbers.length}):</strong> ${it.serialNumbers.join(', ')}</div>`
                                : ''}
                        </td>
                        <td class="r">${Number(it.quantity || 0)}</td>
                        <td class="r">KES ${Number(it.unitCost || 0).toLocaleString()}</td>
                        <td class="r"><strong>KES ${(Number(it.quantity || 0) * Number(it.unitCost || 0)).toLocaleString()}</strong></td>
                    </tr>`).join('')}
                </tbody>
                <tfoot>
                    <tr><td colspan="4" class="r tot">GRAND TOTAL</td><td class="r tot">KES ${Number(receipt.totalAmount || 0).toLocaleString()}</td></tr>
                </tfoot>
            </table>
            <script>window.onload=function(){window.print();}</script>
        </body></html>`);
        win.document.close();
    };

    const handleReviewPendingStockReceipt = async (receipt: StockReceipt, decision: 'approved' | 'rejected') => {
        const req = (receipt as any)?.metadata?.pendingRequest;
        if (!req) return;
        const msg = decision === 'approved'
            ? `Approve this ${req.type.toUpperCase()} request by ${req.requestedByName}? Inventory will be updated immediately.`
            : `Reject this ${req.type.toUpperCase()} request by ${req.requestedByName}? The original receipt & stock will remain untouched.`;
        if (!window.confirm(msg)) return;

        try {
            const existingMeta = (receipt as any).metadata || {};
            const history = Array.isArray(existingMeta.approvalHistory) ? existingMeta.approvalHistory : [];

            if (decision === 'rejected') {
                const restored: any = {
                    ...receipt,
                    status: 'completed',
                    metadata: {
                        ...existingMeta,
                        pendingRequest: null,
                        approvalHistory: [...history, { ...req, status: 'rejected', reviewedByName: currentUser.name, reviewedAt: new Date().toISOString() }]
                    }
                };
                await apiService.updateModuleRecord('retail_stock_receipts', receipt.id, restored).catch(() => apiService.saveModuleRecord('retail_stock_receipts', restored));
                await fetchData();
                alert('Request rejected. Original stock receipt remains intact.');
                return;
            }

            // APPROVED
            // 1. Revert old stock quantities
            const inventoryItemArr = await apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId) || [];
            for (const oldItem of (receipt.items || [])) {
                const item = inventoryItemArr.find(i => i.id === oldItem.itemId);
                if (item) {
                    const revertedQty = Math.max(0, Number(item.quantity || 0) - Number(oldItem.quantity || 0));
                    await apiService.saveModuleRecord('retail_inventory_items', {
                        ...item,
                        quantity: revertedQty,
                        lastUpdated: new Date().toISOString()
                    });
                    item.quantity = revertedQty;
                }
            }

            if (req.type === 'delete') {
                await syncSerializedItemsForReceipt(receipt, true, true);
                await apiService.deleteModuleRecord('retail_stock_receipts', receipt.id).catch(() => {});
                alert('Delete request approved — receipt removed and stock reverted!');
            } else {
                const approvedReceipt: any = {
                    ...receipt,
                    supplierId: req.proposedReceipt.supplierId,
                    supplierName: req.proposedReceipt.supplierName,
                    storeId: req.proposedReceipt.storeId || receipt.storeId,
                    storeName: req.proposedReceipt.storeName || receipt.storeName,
                    referenceNumber: req.proposedReceipt.referenceNumber,
                    receiptDate: req.proposedReceipt.receiptDate,
                    totalAmount: req.proposedReceipt.totalAmount,
                    items: req.proposedReceipt.items,
                    notes: req.proposedReceipt.notes,
                    status: 'completed',
                    metadata: {
                        ...existingMeta,
                        pendingRequest: null,
                        approvalHistory: [...history, { ...req, status: 'approved', reviewedByName: currentUser.name, reviewedAt: new Date().toISOString() }]
                    }
                };
                await apiService.updateModuleRecord('retail_stock_receipts', receipt.id, approvedReceipt).catch(() => apiService.saveModuleRecord('retail_stock_receipts', approvedReceipt));
                await syncInventoryWithReceipt(
                    institutionId,
                    (approvedReceipt.items || []).map((item: any) => ({
                        itemId: item.itemId,
                        itemName: item.itemName,
                        quantity: Number(item.quantity || 0),
                        unitCost: Number(item.unitCost || 0)
                    }))
                );
                await syncSerializedItemsForReceipt(approvedReceipt, true, false);
                alert('Edit request approved — stock receipt updated and inventory reconciled!');
            }

            await fetchData();
            if (typeof window !== 'undefined' && window.dispatchEvent) {
                window.dispatchEvent(new CustomEvent('inventory_updated'));
            }
        } catch (err) {
            console.error('Failed to review stock receipt request:', err);
            alert('Failed to process approval. Please try again.');
        }
    };

    const handleDeleteReceipt = async (receipt: StockReceipt) => {
        if (!isDirectorOrManager) {
            const reason = window.prompt(`Deleting receipt ${receipt.referenceNumber} requires Director/Manager approval.\n\nEnter reason for deletion request:`);
            if (!reason || !reason.trim()) return;
            try {
                const existingMeta = (receipt as any).metadata || {};
                const pendingReceipt: any = {
                    ...receipt,
                    status: 'pending_delete_approval',
                    metadata: {
                        ...existingMeta,
                        pendingRequest: {
                            type: 'delete',
                            status: 'pending',
                            requestedById: currentUser.id,
                            requestedByName: currentUser.name,
                            requestedAt: new Date().toISOString(),
                            reason: reason.trim()
                        }
                    }
                };
                await apiService.updateModuleRecord('retail_stock_receipts', receipt.id, pendingReceipt).catch(() => apiService.saveModuleRecord('retail_stock_receipts', pendingReceipt));
                await fetchData();
                alert('Delete request submitted — pending Director/Manager approval.');
            } catch (err) {
                console.error('Failed to submit delete request:', err);
                alert('Failed to submit delete request.');
            }
            return;
        }

        if (!window.confirm(`Are you sure you want to delete receipt ${receipt.referenceNumber}? This will revert the added stock from inventory.`)) {
            return;
        }

        try {
            // 1. Fetch fresh inventory items once
            const inventoryItemArr = await apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId) || [];
            
            // 2. Revert stock sequentially and update local memory item
            for (const receiptItem of (receipt.items || [])) {
                const item = inventoryItemArr.find(i => i.id === receiptItem.itemId);
                
                if (item) {
                    const currentQty = Number(item.quantity || 0);
                    const receivedQty = Number(receiptItem.quantity || 0);
                    const revertedQty = Math.max(0, currentQty - receivedQty);

                    const updatedItem: RetailInventoryItem = {
                        ...item,
                        quantity: revertedQty,
                        lastUpdated: new Date().toISOString()
                    };

                    await apiService.saveModuleRecord('retail_inventory_items', updatedItem);
                    item.quantity = revertedQty;
                }
            }

            // 3. Remove linked non-sold serial numbers & delete stock receipt record
            await syncSerializedItemsForReceipt(receipt, true, true);
            try {
                await apiService.deleteModuleRecord('retail_stock_receipts', receipt.id);
            } catch (err) {
                console.warn("Failed to delete stock receipt from DB, checking local storage:", err);
            }

            // Always update fallback local storage just in case
            try {
                const localReceipts = JSON.parse(localStorage.getItem('eduai_fallback_stock_receipts') || '[]');
                const filtered = localReceipts.filter((r: any) => r.id !== receipt.id);
                localStorage.setItem('eduai_fallback_stock_receipts', JSON.stringify(filtered));
            } catch (lsErr) {
                console.error("Failed to remove receipt from local storage:", lsErr);
            }

            await fetchData();
            if (typeof window !== 'undefined' && window.dispatchEvent) {
                window.dispatchEvent(new CustomEvent('inventory_updated'));
            }
            alert('Receipt deleted and stock balance reverted successfully!');
        } catch (error) {
            console.error('Failed to delete receipt:', error);
            alert('Failed to delete receipt. Please try again.');
        }
    };

    const handleSaveReceipt = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.supplierId) {
            alert('Please select a supplier.');
            return;
        }

        if (!formData.items || formData.items.length === 0) {
            alert('Please add at least one item to the receipt.');
            return;
        }

        // Enforce serial/IMEI scanning for all electronic/serialized items (and unit scan if enabled)
        if (!scanValidation.valid) {
            const summary = scanValidation.issues.slice(0, 5).map(i => `• ${i.message}`).join('\n');
            alert(`Scanning incomplete — please scan every required item before saving:\n\n${summary}`);
            const firstIdx = scanValidation.issues[0]?.itemIndex;
            if (firstIdx !== undefined) {
                setExpandedSerialRows(prev => ({ ...prev, [firstIdx]: true }));
                setActiveSerialItemIndex(firstIdx);
                setTimeout(() => serialInputRefs.current[firstIdx]?.focus(), 80);
            }
            return;
        }

        try {
            const supplier = suppliers.find(s => s.id === formData.supplierId);
            const selectedStore = stores.find(s => s.id === (formData.storeId || lockedStoreId));
            const totalAmount = calculateTotal();
            
            const oldReceipt = editingReceiptId ? receipts.find(r => r.id === editingReceiptId) : null;

            // Non-Director/Manager editing an existing receipt submits Pending Approval (no stock mutation yet!)
            if (editingReceiptId && oldReceipt && !isDirectorOrManager) {
                const reason = window.prompt(`Editing receipt ${oldReceipt.referenceNumber} requires Director/Manager approval.\n\nEnter reason for edit request:`);
                if (!reason || !reason.trim()) return;
                const existingMeta = (oldReceipt as any).metadata || {};
                const pendingReceipt: any = {
                    ...oldReceipt,
                    status: 'pending_edit_approval',
                    metadata: {
                        ...existingMeta,
                        pendingRequest: {
                            type: 'edit',
                            status: 'pending',
                            requestedById: currentUser.id,
                            requestedByName: currentUser.name,
                            requestedAt: new Date().toISOString(),
                            reason: reason.trim(),
                            proposedReceipt: {
                                supplierId: formData.supplierId,
                                supplierName: supplier?.name || 'Unknown',
                                storeId: selectedStore?.id || formData.storeId || lockedStoreId || undefined,
                                storeName: selectedStore?.name || undefined,
                                referenceNumber: formData.referenceNumber || oldReceipt.referenceNumber,
                                receiptDate: formData.receiptDate || oldReceipt.receiptDate,
                                totalAmount,
                                items: formData.items,
                                notes: formData.notes
                            }
                        }
                    }
                };
                await apiService.updateModuleRecord('retail_stock_receipts', editingReceiptId, pendingReceipt).catch(() => apiService.saveModuleRecord('retail_stock_receipts', pendingReceipt));
                setIsAddModalOpen(false);
                setEditingReceiptId(null);
                setFormData({
                    supplierId: '',
                    storeId: lockedStoreId || stores[0]?.id || '',
                    referenceNumber: '',
                    receiptDate: new Date().toISOString().split('T')[0],
                    notes: '',
                    items: []
                });
                setScanFeedback(null);
                setExpandedSerialRows({});
                setActiveSerialItemIndex(null);
                await fetchData();
                alert('Edit request submitted — pending Director/Manager approval. Inventory will update once approved.');
                return;
            }

            // Revert old inventory stock if Director/Manager is editing directly
            if (oldReceipt) {
                const inventoryItemArr = await apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId) || [];
                for (const oldItem of oldReceipt.items) {
                    const item = inventoryItemArr.find(i => i.id === oldItem.itemId);
                    if (item) {
                        const cur = Number(item.quantity || 0);
                        const oldQty = Number(oldItem.quantity || 0);
                        const rev = Math.max(0, cur - oldQty);
                        item.quantity = rev;
                        item.lastUpdated = new Date().toISOString();
                        await apiService.saveModuleRecord('retail_inventory_items', item);
                    }
                }
            }

            const receipt: StockReceipt = {
                id: editingReceiptId || `SR-${Date.now()}`,
                institutionId,
                supplierId: formData.supplierId,
                supplierName: supplier?.name || 'Unknown',
                storeId: selectedStore?.id || formData.storeId || lockedStoreId || undefined,
                storeName: selectedStore?.name || undefined,
                referenceNumber: formData.referenceNumber || `REF-${Date.now()}`,
                receiptDate: formData.receiptDate || new Date().toISOString(),
                totalAmount,
                items: formData.items,
                recordedBy: currentUser.id,
                status: 'completed',
                notes: formData.notes,
                createdAt: oldReceipt?.createdAt || new Date().toISOString()
            };

            // Save or Update the receipt
            try {
                if (editingReceiptId) {
                    await apiService.updateModuleRecord('retail_stock_receipts', editingReceiptId, receipt);
                } else {
                    await apiService.saveModuleRecord('retail_stock_receipts', receipt);
                }
            } catch (receiptErr) {
                console.warn("Failed to save/update stock receipt record in DB, saving to fallback local storage:", receiptErr);
                try {
                    const localReceipts = JSON.parse(localStorage.getItem('eduai_fallback_stock_receipts') || '[]');
                    if (editingReceiptId) {
                        const idx = localReceipts.findIndex((r: any) => r.id === editingReceiptId);
                        if (idx >= 0) {
                            localReceipts[idx] = receipt;
                        } else {
                            localReceipts.push(receipt);
                        }
                    } else {
                        localReceipts.push(receipt);
                    }
                    localStorage.setItem('eduai_fallback_stock_receipts', JSON.stringify(localReceipts));
                } catch (lsErr) {
                    console.error("Failed to save fallback receipt to localStorage:", lsErr);
                }
            }

            // Persist scanned serial / IMEI numbers into retail_serialized_items
            try {
                await syncSerializedItemsForReceipt(receipt, Boolean(editingReceiptId), false);
            } catch (serErr) {
                console.warn('Failed to sync serialized items:', serErr);
            }

            // Automatically update or create inventory quantities with new receipt values
            try {
                await syncInventoryWithReceipt(
                    institutionId,
                    (receipt.items || []).map(item => ({
                        itemId: item.itemId,
                        itemName: item.itemName,
                        quantity: Number(item.quantity || 0),
                        unitCost: Number(item.unitCost || 0),
                        storeId: receipt.storeId,
                        storeName: receipt.storeName
                    }))
                );
            } catch (stockUpdateErr) {
                console.error("Failed to update inventory stock levels:", stockUpdateErr);
            }

            setIsAddModalOpen(false);
            setEditingReceiptId(null);
            setFormData({
                supplierId: '',
                storeId: lockedStoreId || stores[0]?.id || '',
                referenceNumber: '',
                receiptDate: new Date().toISOString().split('T')[0],
                notes: '',
                items: []
            });
            setScanFeedback(null);
            setExpandedSerialRows({});
            setActiveSerialItemIndex(null);
            fetchData();
            if (typeof window !== 'undefined' && window.dispatchEvent) {
                window.dispatchEvent(new CustomEvent('inventory_updated'));
            }
            alert(editingReceiptId ? 'Stock receipt updated successfully!' : 'Stock receipt saved and inventory updated successfully!');
        } catch (error) {
            console.error('Failed to save/update receipt:', error);
            alert('Failed to save stock receipt. Please try again.');
        }
    };

    const filteredReceipts = useMemo(() => {
        return receipts.filter(r => 
            (r.referenceNumber || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (r.supplierName || '').toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [receipts, searchQuery]);

    const filteredInventoryItems = useMemo(() => {
        if (!itemSearchQuery) return inventoryItems;
        return inventoryItems.filter(i => 
            i.name.toLowerCase().includes(itemSearchQuery.toLowerCase()) ||
            i.sku.toLowerCase().includes(itemSearchQuery.toLowerCase())
        );
    }, [inventoryItems, itemSearchQuery]);

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-end">
                <div>
                    <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white">Receive Stock</h2>
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Log incoming deliveries and auto-update inventory</p>
                </div>
                <button
                    onClick={() => {
                        setEditingReceiptId(null);
                        setFormData({
                            supplierId: '',
                            storeId: lockedStoreId || stores[0]?.id || '',
                            referenceNumber: '',
                            receiptDate: new Date().toISOString().split('T')[0],
                            notes: '',
                            items: []
                        });
                        setRequireUnitScanForAll(true);
                        setScanFeedback(null);
                        setExpandedSerialRows({});
                        setActiveSerialItemIndex(null);
                        setSerialDrafts({});
                        setGlobalScanInput('');
                        setIsAddModalOpen(true);
                    }}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95"
                >
                    <PlusIcon className="w-4 h-4" />
                    New Receipt
                </button>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-indigo-50 dark:bg-slate-800/50 p-6 rounded-[2rem] border border-white dark:border-slate-700 shadow-sm relative overflow-hidden group">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-indigo-100/50 dark:bg-indigo-900/20 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
                    <div className="relative z-10">
                        <div className="p-3 bg-white dark:bg-slate-700 rounded-2xl w-fit shadow-sm mb-4">
                            <TruckIcon className="w-5 h-5 text-indigo-600" />
                        </div>
                        <p className="text-3xl font-black text-slate-900 dark:text-white">{receipts.length}</p>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-1">Total Deliveries</p>
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] border border-white dark:border-slate-700 shadow-sm relative overflow-hidden group md:col-span-2">
                    <div className="relative z-10 flex h-full items-center gap-4">
                        <div className="flex-1">
                            <div className="relative">
                                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input 
                                    type="text" 
                                    placeholder="SEARCH RECEIPTS..." 
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-12 pr-4 py-3 bg-white dark:bg-slate-700 rounded-2xl border-none text-[10px] font-black uppercase tracking-widest focus:ring-2 focus:ring-indigo-500 shadow-sm outline-none"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Receipts List */}
            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 p-8 shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-slate-50 dark:border-slate-700">
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Date & Ref</th>
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Supplier</th>
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Items</th>
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Total Value</th>
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Status</th>
                                <th className="pb-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right w-36">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={6} className="py-20 text-center">
                                        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                                        <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-4">Loading receipts...</p>
                                    </td>
                                </tr>
                            ) : filteredReceipts.map(receipt => {
                                const pendingReq = (receipt as any)?.metadata?.pendingRequest;
                                const isPendingApproval = pendingReq?.status === 'pending' || String(receipt.status || '').startsWith('pending_');
                                return (
                                <React.Fragment key={receipt.id}>
                                <tr className={`group hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors ${isPendingApproval ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''}`}>
                                    <td className="py-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                                <ReceiptIcon className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black uppercase tracking-tight text-slate-900 dark:text-white">{new Date(receipt.receiptDate).toLocaleDateString()}</p>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{receipt.referenceNumber}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-5">
                                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-tight">{receipt.supplierName}</span>
                                    </td>
                                    <td className="py-5">
                                        {(() => {
                                            const totalSerials = (receipt.items || []).reduce((acc, it) => acc + (Array.isArray(it.serialNumbers) ? it.serialNumbers.length : 0), 0);
                                            return (
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-tight">{receipt.items.length} unique item(s)</span>
                                                    {totalSerials > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedReceiptId(expandedReceiptId === receipt.id ? null : receipt.id)}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[9px] font-black uppercase tracking-wider"
                                                        >
                                                            <Cpu className="w-3 h-3" />
                                                            {totalSerials} SN{totalSerials === 1 ? '' : 's'}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </td>
                                    <td className="py-5">
                                        <span className="text-xs font-black text-slate-900 dark:text-white tracking-tight">KES {receipt.totalAmount.toLocaleString()}</span>
                                    </td>
                                    <td className="py-5 text-center">
                                        <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                            isPendingApproval
                                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                                : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                                        }`}>
                                            {isPendingApproval ? 'Pending Approval' : receipt.status}
                                        </span>
                                    </td>
                                    <td className="py-5 text-right">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleReprintStockReceipt(receipt)}
                                                className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                                            >
                                                Reprint
                                            </button>
                                            {!isPendingApproval && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setFormData({
                                                                supplierId: receipt.supplierId,
                                                                storeId: receipt.storeId || lockedStoreId || stores[0]?.id || '',
                                                                referenceNumber: receipt.referenceNumber,
                                                                receiptDate: new Date(receipt.receiptDate).toISOString().split('T')[0],
                                                                notes: receipt.notes || '',
                                                                items: (receipt.items || []).map(it => ({
                                                                    ...it,
                                                                    serialNumbers: Array.isArray(it.serialNumbers) ? [...it.serialNumbers] : []
                                                                }))
                                                            });
                                                            setRequireUnitScanForAll(false);
                                                            setScanFeedback(null);
                                                            setExpandedSerialRows({});
                                                            setActiveSerialItemIndex(null);
                                                            setSerialDrafts({});
                                                            setEditingReceiptId(receipt.id);
                                                            setIsAddModalOpen(true);
                                                        }}
                                                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                                                    >
                                                        {isDirectorOrManager ? 'Edit' : 'Request Edit'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteReceipt(receipt)}
                                                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                                                    >
                                                        {isDirectorOrManager ? 'Delete' : 'Req. Delete'}
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                                {expandedReceiptId === receipt.id && (
                                    <tr className="bg-indigo-50/40 dark:bg-indigo-950/20">
                                        <td colSpan={6} className="px-5 py-4">
                                            <div className="space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-300">
                                                        Scanned Serial / IMEI Numbers — {receipt.referenceNumber}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedReceiptId(null)}
                                                        className="text-[10px] font-black uppercase text-slate-400 hover:text-slate-600"
                                                    >
                                                        Hide
                                                    </button>
                                                </div>
                                                {(receipt.items || []).filter(it => Array.isArray(it.serialNumbers) && it.serialNumbers.length > 0).map((it, idx) => (
                                                    <div key={idx} className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-indigo-100 dark:border-indigo-900/50">
                                                        <p className="text-[10px] font-black uppercase text-slate-700 dark:text-slate-200 mb-2">
                                                            {it.itemName} ({it.serialNumbers!.length} unit{it.serialNumbers!.length === 1 ? '' : 's'})
                                                        </p>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {it.serialNumbers!.map((sn, sIdx) => (
                                                                <span key={sIdx} className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                                                                    {sn}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                {isPendingApproval && pendingReq && (
                                    <tr className="bg-amber-50/80 dark:bg-amber-950/20">
                                        <td colSpan={6} className="px-4 py-3">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                                <div>
                                                    <p className="font-black text-amber-900 dark:text-amber-300 uppercase">
                                                        {pendingReq.type === 'delete' ? 'DELETE REQUEST' : 'EDIT REQUEST'} by {pendingReq.requestedByName}
                                                    </p>
                                                    <p className="text-amber-800 dark:text-amber-200 font-medium">
                                                        Reason: <strong>{pendingReq.reason}</strong>
                                                        {pendingReq.type === 'edit' && pendingReq.proposedReceipt && (
                                                            <> • Original: <strong>KES {Number(receipt.totalAmount || 0).toLocaleString()}</strong> → Proposed: <strong>KES {Number(pendingReq.proposedReceipt.totalAmount || 0).toLocaleString()}</strong></>
                                                        )}
                                                    </p>
                                                </div>
                                                {isDirectorOrManager ? (
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleReviewPendingStockReceipt(receipt, 'approved')}
                                                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider shadow"
                                                        >
                                                            ✓ Approve
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleReviewPendingStockReceipt(receipt, 'rejected')}
                                                            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase tracking-wider shadow"
                                                        >
                                                            ✕ Reject
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-[10px] font-black uppercase text-amber-700">Pending Director / Manager Approval</span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                </React.Fragment>
                                );
                            })}
                            {!isLoading && filteredReceipts.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-20 text-center text-slate-400 text-[10px] font-black uppercase tracking-widest">
                                        No receipts found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Receipt Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[500] flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-[3rem] w-full max-w-4xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-300 flex flex-col max-h-[90vh]">
                        <div className="p-8 bg-slate-900 text-white flex justify-between items-center shrink-0">
                            <div>
                                <h3 className="text-xl font-black uppercase tracking-tight">
                                    {editingReceiptId ? 'Edit Stock Receipt' : 'Receive Stock'}
                                </h3>
                                <p className="text-indigo-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">
                                    {editingReceiptId ? 'Modify delivery record & adjust inventory' : 'Log delivery & update inventory'}
                                </p>
                            </div>
                            <button 
                                onClick={() => {
                                    setIsAddModalOpen(false);
                                    setEditingReceiptId(null);
                                }} 
                                className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-black uppercase tracking-widest transition-colors"
                            >
                                Close
                            </button>
                        </div>

                        <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6">
                            <div className={`grid grid-cols-1 gap-4 ${stores.length > 0 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Supplier *</label>
                                    <select
                                        value={formData.supplierId}
                                        onChange={(e) => setFormData({...formData, supplierId: e.target.value})}
                                        className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none text-xs font-bold uppercase tracking-tight focus:ring-2 focus:ring-indigo-500 outline-none appearance-none"
                                    >
                                        <option value="">-- Select Supplier --</option>
                                        {suppliers.map(s => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                                {stores.length > 0 && (
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Receiving Store</label>
                                        <select
                                            value={formData.storeId || lockedStoreId || ''}
                                            onChange={(e) => setFormData({...formData, storeId: e.target.value})}
                                            disabled={Boolean(lockedStoreId)}
                                            className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none text-xs font-bold uppercase tracking-tight focus:ring-2 focus:ring-indigo-500 outline-none appearance-none disabled:opacity-60"
                                        >
                                            <option value="">-- Default Store --</option>
                                            {stores.map(st => (
                                                <option key={st.id} value={st.id}>{st.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Reference / Invoice No. *</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.referenceNumber}
                                        onChange={(e) => setFormData({...formData, referenceNumber: e.target.value})}
                                        className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none text-xs font-bold uppercase tracking-tight focus:ring-2 focus:ring-indigo-500 outline-none"
                                        placeholder="e.g. INV-20234"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Date Received *</label>
                                    <input
                                        type="date"
                                        required
                                        value={formData.receiptDate}
                                        onChange={(e) => setFormData({...formData, receiptDate: e.target.value})}
                                        className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-none text-xs font-bold uppercase tracking-tight focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Dedicated Barcode / Serial / IMEI Scan Bar */}
                            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <ScanBarcode className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-900 dark:text-indigo-200">
                                            {activeSerialItemIndex !== null && formData.items?.[activeSerialItemIndex]
                                                ? `Scanning Serial / IMEI for: ${formData.items[activeSerialItemIndex].itemName}`
                                                : 'Scan Product Barcode, SKU, or Electronic Serial / IMEI'}
                                        </span>
                                    </div>
                                    <label className="inline-flex items-center gap-2 text-[10px] font-bold text-indigo-800 dark:text-indigo-300 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={requireUnitScanForAll}
                                            onChange={e => setRequireUnitScanForAll(e.target.checked)}
                                            className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        Require scan check for every unit
                                    </label>
                                </div>
                                <div className="flex gap-2">
                                    <div className="relative flex-1">
                                        <ScanBarcode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            value={globalScanInput}
                                            onChange={e => setGlobalScanInput(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleGlobalScan(globalScanInput);
                                                }
                                            }}
                                            placeholder={
                                                activeSerialItemIndex !== null
                                                    ? 'Scan IMEI / Serial No. with USB scanner or type & press Enter...'
                                                    : 'Scan barcode / SKU with USB scanner (or press Enter)...'
                                            }
                                            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleGlobalScan(globalScanInput)}
                                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0"
                                    >
                                        Add Scan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCameraTarget(activeSerialItemIndex !== null ? activeSerialItemIndex : 'global')}
                                        className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0"
                                        title="Scan with Camera"
                                    >
                                        <Camera className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Camera</span>
                                    </button>
                                </div>
                                {scanFeedback && (
                                    <div className={`px-3 py-2 rounded-xl text-[11px] font-bold flex items-center gap-2 ${
                                        scanFeedback.type === 'error'
                                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200'
                                            : scanFeedback.type === 'ok'
                                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'
                                                : 'bg-white text-indigo-800 dark:bg-slate-800 dark:text-indigo-200'
                                    }`}>
                                        {scanFeedback.type === 'error'
                                            ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                            : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                                        <span>{scanFeedback.message}</span>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-3">
                                    <div>
                                        <h4 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Received Items</h4>
                                        {scanValidation.totalRequiredSerials > 0 && (
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mt-0.5">
                                                Electronic Serials / IMEIs Scanned: {scanValidation.totalScannedSerials} / {scanValidation.totalRequiredSerials}
                                            </p>
                                        )}
                                    </div>
                                    <div className="relative w-full sm:w-72">
                                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                        <input
                                            type="text"
                                            placeholder="SEARCH INVENTORY..."
                                            value={itemSearchQuery}
                                            onChange={(e) => {
                                                setItemSearchQuery(e.target.value);
                                                setShowItemDropdown(true);
                                            }}
                                            onFocus={() => setShowItemDropdown(true)}
                                            className="w-full pl-10 pr-4 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl border-none text-[10px] font-black uppercase tracking-widest focus:ring-2 focus:ring-indigo-500 outline-none"
                                        />
                                        {showItemDropdown && itemSearchQuery && (
                                            <div className="absolute z-10 w-full mt-2 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 max-h-48 overflow-y-auto">
                                                {filteredInventoryItems.length > 0 ? (
                                                    filteredInventoryItems.slice(0, 10).map(item => {
                                                        const isElec = isElectronicOrSerializedItem(item);
                                                        return (
                                                            <button
                                                                key={item.id}
                                                                type="button"
                                                                onClick={() => handleAddItem(item)}
                                                                className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors border-b border-slate-50 dark:border-slate-700/50 last:border-0 flex items-center justify-between gap-2"
                                                            >
                                                                <div className="min-w-0">
                                                                    <div className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{item.name}</div>
                                                                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.sku}{item.barcode ? ` • ${item.barcode}` : ''}</div>
                                                                </div>
                                                                {isElec && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 text-[8px] font-black uppercase shrink-0">
                                                                        SN Req
                                                                    </span>
                                                                )}
                                                            </button>
                                                        );
                                                    })
                                                ) : (
                                                    <div className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-slate-400">No items found</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {formData.items && formData.items.length > 0 ? (
                                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                        <table className="w-full text-left">
                                            <thead>
                                                <tr className="border-b border-slate-200 dark:border-slate-700">
                                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400">Item &amp; Scan Status</th>
                                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 w-24">Qty Recv</th>
                                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 w-32 text-right">Unit Cost (KES)</th>
                                                    <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-400 w-32 text-right">Total (KES)</th>
                                                    <th className="px-4 py-3 w-12"></th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                                                {formData.items.map((item, index) => {
                                                    const serials = Array.isArray(item.serialNumbers) ? item.serialNumbers : [];
                                                    const qty = Number(item.quantity || 0);
                                                    const isSerialComplete = item.requiresSerialScan && serials.length === qty && qty > 0;
                                                    const isUnitComplete = !item.requiresSerialScan && ((item.scannedCount || 0) >= qty || Boolean(item.scanSkipped));
                                                    const isSerialOpen = Boolean(expandedSerialRows[index]) || (Boolean(item.requiresSerialScan) && serials.length !== qty);
                                                    const isActiveSerial = activeSerialItemIndex === index;

                                                    return (
                                                    <React.Fragment key={index}>
                                                    <tr className={isActiveSerial ? 'bg-indigo-50/50 dark:bg-indigo-950/20' : ''}>
                                                        <td className="px-4 py-3">
                                                            <div className="text-xs font-bold text-slate-900 dark:text-white uppercase truncate">{item.itemName}</div>
                                                            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                                {item.sku}{item.barcode ? ` • ${item.barcode}` : ''}
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleSerialRequired(index)}
                                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider transition-colors ${
                                                                        item.requiresSerialScan
                                                                            ? isSerialComplete
                                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                                                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                                                            : 'bg-slate-200/70 text-slate-500 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-700 dark:text-slate-300'
                                                                    }`}
                                                                >
                                                                    <Cpu className="w-3 h-3" />
                                                                    {item.requiresSerialScan
                                                                        ? `SN/IMEI ${serials.length}/${qty}${isSerialComplete ? ' ✓' : ''}`
                                                                        : '+ Track SN/IMEI'}
                                                                </button>

                                                                {item.requiresSerialScan ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const nextOpen = !isSerialOpen;
                                                                            setExpandedSerialRows(prev => ({ ...prev, [index]: nextOpen }));
                                                                            if (nextOpen) {
                                                                                setActiveSerialItemIndex(index);
                                                                                setTimeout(() => serialInputRefs.current[index]?.focus(), 60);
                                                                            }
                                                                        }}
                                                                        className="px-2 py-0.5 rounded-md bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 text-[9px] font-black uppercase tracking-wider"
                                                                    >
                                                                        {isSerialOpen ? 'Hide Scanner' : 'Scan SNs'}
                                                                    </button>
                                                                ) : (
                                                                    <>
                                                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                                                                            isUnitComplete
                                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                                                                : requireUnitScanForAll
                                                                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                                                                    : 'bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                                                                        }`}>
                                                                            <ScanBarcode className="w-3 h-3" />
                                                                            {item.scanSkipped
                                                                                ? 'No Barcode'
                                                                                : `Scanned ${item.scannedCount || 0}/${qty}${isUnitComplete ? ' ✓' : ''}`}
                                                                        </span>
                                                                        {requireUnitScanForAll && (item.scannedCount || 0) < qty && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleUpdateItem(index, 'scanSkipped', !item.scanSkipped)}
                                                                                className="px-2 py-0.5 rounded-md bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-200 text-[9px] font-bold uppercase tracking-wider"
                                                                            >
                                                                                {item.scanSkipped ? 'Require Scan' : 'No Barcode'}
                                                                            </button>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={item.quantity}
                                                                onChange={(e) => handleUpdateItem(index, 'quantity', parseInt(e.target.value) || 0)}
                                                                className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border-none text-xs font-bold text-center focus:ring-2 focus:ring-indigo-500 outline-none"
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={item.unitCost}
                                                                onChange={(e) => handleUpdateItem(index, 'unitCost', parseFloat(e.target.value) || 0)}
                                                                className="w-full p-2 bg-white dark:bg-slate-900 rounded-lg border-none text-xs font-bold text-right focus:ring-2 focus:ring-indigo-500 outline-none"
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3 text-right">
                                                            <span className="text-xs font-black text-slate-900 dark:text-white tracking-tight">
                                                                {(item.quantity * item.unitCost).toLocaleString()}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveItem(index)}
                                                                className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                                                            >
                                                                <TrashIcon className="w-4 h-4" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                    {item.requiresSerialScan && isSerialOpen && (
                                                        <tr className="bg-white dark:bg-slate-900/70">
                                                            <td colSpan={5} className="px-4 py-3.5">
                                                                <div className={`p-3 rounded-xl border space-y-2.5 ${
                                                                    isSerialComplete
                                                                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/50 dark:bg-emerald-950/10'
                                                                        : 'border-amber-200 bg-amber-50/40 dark:border-amber-800/50 dark:bg-amber-950/10'
                                                                }`}>
                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                                                            Serial / IMEI Numbers Required: {serials.length} / {qty}
                                                                        </span>
                                                                        {serials.length > 0 && serials.length !== qty && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleUpdateItem(index, 'quantity', serials.length)}
                                                                                className="text-[9px] font-black uppercase tracking-wider text-indigo-600 hover:text-indigo-700 underline"
                                                                            >
                                                                                Match Qty to Scanned ({serials.length})
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <input
                                                                            ref={el => { serialInputRefs.current[index] = el; }}
                                                                            type="text"
                                                                            value={serialDrafts[index] || ''}
                                                                            onFocus={() => setActiveSerialItemIndex(index)}
                                                                            onChange={e => setSerialDrafts(prev => ({ ...prev, [index]: e.target.value }))}
                                                                            onKeyDown={e => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.preventDefault();
                                                                                    handleAttachSerials(index, serialDrafts[index] || '');
                                                                                }
                                                                            }}
                                                                            onPaste={e => {
                                                                                const text = e.clipboardData?.getData('text') || '';
                                                                                if (/[\r\n,;\t]/.test(text)) {
                                                                                    e.preventDefault();
                                                                                    handleAttachSerials(index, text);
                                                                                }
                                                                            }}
                                                                            placeholder="Scan Serial / IMEI (or paste multiple separated by newline/comma)..."
                                                                            className="flex-1 px-3 py-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-[11px] font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleAttachSerials(index, serialDrafts[index] || '')}
                                                                            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0"
                                                                        >
                                                                            Add
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setCameraTarget(index)}
                                                                            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 shrink-0"
                                                                            title="Scan Serial / IMEI with Camera"
                                                                        >
                                                                            <Camera className="w-3.5 h-3.5" />
                                                                            Cam
                                                                        </button>
                                                                    </div>
                                                                    {serials.length > 0 && (
                                                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                                                            {serials.map((sn, sIdx) => (
                                                                                <span
                                                                                    key={`${sn}-${sIdx}`}
                                                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100"
                                                                                >
                                                                                    <span>{sn}</span>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => handleRemoveSerial(index, sIdx)}
                                                                                        className="text-rose-500 hover:text-rose-700"
                                                                                        title="Remove serial"
                                                                                    >
                                                                                        <X className="w-3 h-3" />
                                                                                    </button>
                                                                                </span>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                    </React.Fragment>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot>
                                                <tr className="border-t border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                                                    <td colSpan={3} className="px-4 py-4 text-[10px] font-black uppercase tracking-widest text-slate-500 text-right">Grand Total:</td>
                                                    <td className="px-4 py-4 text-right">
                                                        <span className="text-sm font-black text-indigo-600 dark:text-indigo-400 tracking-tight">
                                                            KES {calculateTotal().toLocaleString()}
                                                        </span>
                                                    </td>
                                                    <td></td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-3xl text-center">
                                        <Package className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Scan a barcode above or search items to add to receipt</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="p-6 sm:p-8 border-t border-slate-100 dark:border-slate-800 shrink-0 space-y-3">
                            {(formData.items?.length || 0) > 0 && !scanValidation.valid && (
                                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[11px] font-bold space-y-1">
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        Scan Required Before Saving ({scanValidation.issues.length} pending)
                                    </div>
                                    <ul className="list-disc pl-5 space-y-0.5 text-[10px]">
                                        {scanValidation.issues.slice(0, 4).map((iss, idx) => (
                                            <li key={idx}>{iss.message}</li>
                                        ))}
                                        {scanValidation.issues.length > 4 && (
                                            <li>...and {scanValidation.issues.length - 4} more item(s)</li>
                                        )}
                                    </ul>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={handleSaveReceipt}
                                disabled={(formData.items?.length || 0) > 0 && !scanValidation.valid}
                                className="w-full py-4 bg-indigo-600 disabled:bg-slate-300 disabled:dark:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100 disabled:shadow-none hover:bg-indigo-700 transition-all active:scale-95 flex items-center justify-center gap-2"
                            >
                                {editingReceiptId ? 'Save & Adjust Inventory Stock' : 'Save & Process Inventory Update'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {cameraTarget !== null && (
                <BarcodeCameraScanner
                    title={
                        cameraTarget === 'global'
                            ? 'Scan Product Barcode / SKU'
                            : `Scan Serial / IMEI — ${formData.items?.[cameraTarget]?.itemName || 'Item'}`
                    }
                    subtitle={
                        cameraTarget === 'global'
                            ? 'Hold camera over each product barcode or serial label.'
                            : 'Scan each unit’s unique Serial Number or IMEI barcode.'
                    }
                    continuous
                    onScan={(code) => {
                        if (cameraTarget === 'global') {
                            handleGlobalScan(code);
                        } else {
                            handleAttachSerials(cameraTarget, code);
                        }
                    }}
                    onClose={() => setCameraTarget(null)}
                />
            )}
        </div>
    );
}
