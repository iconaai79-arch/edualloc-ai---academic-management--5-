import React, { useState, useEffect, useMemo } from 'react';
import { RetailInventoryItem, RetailStore, VoteHead, HISPharmacyInventory, OfficialStampConfig } from '../../types';
import { resolvePdfStampImage, drawPdfStampImage } from '../../services/pdfService';
import { ArchiveBoxIcon as Package } from '../icons/ArchiveBoxIcon';
import { PlusIcon as Plus } from '../icons/PlusIcon';
import { MagnifyingGlassIcon as Search } from '../icons/MagnifyingGlassIcon';
import { PencilIcon as Pencil } from '../icons/PencilIcon';
import { TrashIcon as Trash } from '../icons/TrashIcon';
import { AlertTriangleIcon as AlertTriangle } from '../icons/AlertTriangleIcon';
import { TagIcon as Tag } from '../icons/TagIcon';
import { RectangleStackIcon as Layers } from '../icons/RectangleStackIcon';
import { BanknotesIcon as Banknote } from '../icons/BanknotesIcon';
import { XIcon as X } from '../icons/XIcon';
import { ImageIcon } from '../icons/ImageIcon';
import { UploadIcon as Upload } from '../icons/UploadIcon';
import { CheckCircleIcon as CheckCircle } from '../icons/CheckCircleIcon';
import { TruckIcon as Truck } from '../icons/TruckIcon';
import { apiService, safeLocalStorage, toCamelCase } from '../../services/apiService';
import { localDb } from '../../services/localDb';
import { SmartRetailInventoryImporterModal } from './SmartRetailInventoryImporterModal';
import { AddPharmacyInventoryModal } from '../his/AddPharmacyInventoryModal';
import { SmartPharmacyInventoryImporterModal } from '../his/SmartPharmacyInventoryImporterModal';
import { InboundCountyConsignmentsView } from '../InboundCountyConsignmentsView';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PdfViewer } from '../PdfViewer';
import { RetailStockActionHistory } from './RetailStockActionHistory';
import { ItemActionHistoryModal } from './ItemActionHistoryModal';
import { RetailAiMarketingModal } from './RetailAiMarketingModal';
import { History as HistoryIcon, Sparkles } from 'lucide-react';

interface RetailInventoryManagerProps {
    institutionId: string;
    currentInstitution?: any;
    stores?: any[];
    inventory?: RetailInventoryItem[];
    voteHeads?: VoteHead[];
    isEducation?: boolean;
    lockedStoreId?: string | null;
}

export function RetailInventoryManager({ institutionId, currentInstitution, stores = [], inventory: propInventory, voteHeads = [], isEducation, lockedStoreId }: RetailInventoryManagerProps) {
    const [items, setItems] = useState<RetailInventoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isPharmacyAddModalOpen, setIsPharmacyAddModalOpen] = useState(false);
    const [isPharmacyImportModalOpen, setIsPharmacyImportModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<RetailInventoryItem | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [isGeneratingAiImage, setIsGeneratingAiImage] = useState(false);
    const [marketingProduct, setMarketingProduct] = useState<RetailInventoryItem | null>(null);
    const [bulkAiImageProgress, setBulkAiImageProgress] = useState<{ active: boolean; current: number; total: number; updated: number; failed: number }>({
        active: false, current: 0, total: 0, updated: 0, failed: 0
    });
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

    // Spreadsheet inline-edit state
    const [dirtyRows, setDirtyRows] = useState<Record<string, RetailInventoryItem>>({});
    const [isSavingAll, setIsSavingAll] = useState(false);
    const [lastSaved, setLastSaved] = useState<string | null>(null);
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [storeFilter, setStoreFilter] = useState(lockedStoreId || 'all');

    useEffect(() => {
        if (lockedStoreId) setStoreFilter(lockedStoreId);
    }, [lockedStoreId]);

    // Subtab state: School store stock, Inbound county consignments pipeline, Sickbay/Pharmacy, or Action History
    const [inventorySubTab, setInventorySubTab] = useState<'school' | 'county_consignments' | 'pharmacy' | 'history'>('school');
    const [historyModalItem, setHistoryModalItem] = useState<RetailInventoryItem | null>(null);
    const [historySubTabInitialItemId, setHistorySubTabInitialItemId] = useState<string | null>(null);
    const [pharmacyDrugs, setPharmacyDrugs] = useState<HISPharmacyInventory[]>([]);
    const [editingPharmacyDrug, setEditingPharmacyDrug] = useState<HISPharmacyInventory | null>(null);
    const [pharmacySearch, setPharmacySearch] = useState('');
    const [isPharmacyLoading, setIsPharmacyLoading] = useState(false);

    // Self-fetched stores (fallback when parent doesn't pass stores)
    const [localStores, setLocalStores] = useState<any[]>([]);
    // Merge prop stores + locally fetched stores (deduplicated by id, locked to assigned store if staff is scoped)
    const effectiveStores = useMemo(() => {
        const merged = [...(stores || []), ...localStores];
        const seen = new Set<string>();
        const deduped = merged.filter(s => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
        });
        if (lockedStoreId) {
            const match = deduped.filter(s => s.id === lockedStoreId);
            return match.length > 0 ? match : deduped;
        }
        return deduped;
    }, [stores, localStores, lockedStoreId]);

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    // Auto-reset page when search queries or filters are updated
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, categoryFilter, storeFilter]);

    // States for PDF Previewer
    const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
    const [pdfOrientation, setPdfOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [pdfIncludeCostPrice, setPdfIncludeCostPrice] = useState(true);
    const [pdfIncludeSku, setPdfIncludeSku] = useState(true);
    const [pdfCategoryFilter, setPdfCategoryFilter] = useState('all');

    // Default fallback categories (used if none saved in DB)
    const isBoutique = String(
        currentInstitution?.businessSubType || currentInstitution?.category || currentInstitution?.institutionType || ''
    ).toLowerCase().includes('boutique');
    const DEFAULT_CATEGORIES = isBoutique
        ? ['Dresses & Tops', 'Suits & Formal', 'Footwear', 'Handbags & Accessories', 'Jewelry & Watches', 'Fragrances & Beauty', 'Kids & Unisex', 'Other']
        : ['Stationery', 'Textbooks', 'Uniforms', 'Sports Equipment', 'Lab Supplies', 'Cleaning Supplies', 'Electronics', 'Furniture', 'Other'];
    const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);

    const fetchPharmacyDrugs = async () => {
        setIsPharmacyLoading(true);
        try {
            const drugs = await apiService.fetchModuleRecords<HISPharmacyInventory>('his_pharmacy_inventory', institutionId);
            setPharmacyDrugs(drugs || []);
        } catch (e) {
            console.warn('Could not load pharmacy inventory:', e);
        } finally {
            setIsPharmacyLoading(false);
        }
    };

    useEffect(() => {
        apiService.fetchModuleRecords('store_categories', institutionId)
            .then((data: any[]) => {
                if (data && data.length > 0) {
                    const sorted = data.sort((a, b) => a.sortOrder - b.sortOrder);
                    setCategories(sorted.map(c => c.name));
                }
            })
            .catch(() => {});
    }, [institutionId]);

    // Form data for creating/editing store item
    const [formData, setFormData] = useState<Partial<RetailInventoryItem>>({
        name: '',
        sku: '',
        category: categories[0] || 'Stationery',
        srpPrice: 0,
        basePrice: 0,
        costPrice: 0,
        quantity: 0,
        reorderLevel: 5,
        unit: 'pcs',
        imageUrl: '',
        description: '',
        barcode: '',
        marketplaceEnabled: true,
        procurementAccountId: '',
        procurementAccountName: '',
        storeId: '',
        storeName: ''
    });

    useEffect(() => {
        // Run database schema migrations to ensure all custom store and procurement columns are defined
        const migrations = [
            "ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS store_id text;",
            "ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS store_name text;",
            "ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS procurement_account_id text;",
            "ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS procurement_account_name text;"
        ];
        migrations.forEach(sql => {
            apiService.runMigration(sql).catch(() => {
                // Silently ignore failures
            });
        });

        fetchInventory();

        // Self-fetch retail stores so the dropdown is always populated
        apiService.fetchModuleRecords<any>('retail_stores', institutionId)
            .then(data => setLocalStores(data || []))
            .catch(() => {});

        // Load pharmacy inventory only for education institutions (sickbay)
        if (isEducation) {
            fetchPharmacyDrugs();
        }

        const handleInventoryUpdated = () => {
            fetchInventory();
            if (isEducation) fetchPharmacyDrugs();
        };
        const handlePharmacyUpdated = () => {
            if (isEducation) fetchPharmacyDrugs();
        };

        window.addEventListener('inventory_updated', handleInventoryUpdated);
        window.addEventListener('pharmacy_updated', handlePharmacyUpdated);

        return () => {
            window.removeEventListener('inventory_updated', handleInventoryUpdated);
            window.removeEventListener('pharmacy_updated', handlePharmacyUpdated);
        };
    }, [institutionId]);

    // Barcode Scanner Listener
    useEffect(() => {
        let buffer = '';
        let lastKeyTime = Date.now();

        const handleKeyDown = (e: KeyboardEvent) => {
            // Ignore if modal is open
            if (isAddModalOpen) {
                return;
            }

            // Ignore if focus is within an interactive element
            const target = e.target as HTMLElement;
            if (
                target && (
                    target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.tagName === 'BUTTON' ||
                    target.isContentEditable
                )
            ) {
                return;
            }

            const currentTime = Date.now();

            // If more than 50ms has passed since the last key, it's likely human typing, so clear the buffer
            if (currentTime - lastKeyTime > 50) {
                buffer = '';
            }

            if (e.key === 'Enter' && buffer.length > 3) {
                // A barcode was likely scanned
                e.preventDefault();
                const scannedBarcode = buffer;

                const existingItem = items.find(item => item.barcode === scannedBarcode);

                if (existingItem) {
                    // Item exists, open edit modal
                    setEditingItem(existingItem);
                    setFormData(existingItem);
                    setIsAddModalOpen(true);
                } else {
                    // New item
                    setEditingItem(null);
                    setFormData({
                        name: '',
                        sku: `SKU-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
                        category: categories[0] || 'Stationery',
                        srpPrice: 0,
                        costPrice: 0,
                        quantity: 1, // Default to 1 for quick scanning
                        reorderLevel: 5,
                        unit: 'pcs',
                        imageUrl: '',
                        description: '',
                        barcode: scannedBarcode,
                        marketplaceEnabled: true,
                        storeId: '',
                        storeName: ''
                    });
                    setIsAddModalOpen(true);
                }

                buffer = ''; // Reset buffer after successful scan
            } else if (e.key.length === 1) {
                // Add regular characters to the buffer
                buffer += e.key;
            }

            lastKeyTime = currentTime;
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [items, isAddModalOpen, categories]); // Re-bind when items, modal state or categories change

    // Custom PDF stock valuation report generator
    const generateCustomStockPdf = async () => {
        setIsGeneratingPdf(true);
        try {
            // Filter products based on selected category in previewer
            const sourceItems = pdfCategoryFilter === 'all' 
                ? filteredItems 
                : filteredItems.filter(i => i.category === pdfCategoryFilter);

            const doc = new jsPDF({
                orientation: pdfOrientation,
                unit: 'mm',
                format: 'a4'
            });

            const margin = 14;
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            let yPos = 20;

            // Brand header accent line
            doc.setFillColor(79, 70, 229);
            doc.rect(0, 0, pageWidth, 8, 'F');
            yPos += 5;

            // Institution Brand Title
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(22);
            doc.setTextColor(30, 41, 59);
            doc.text((currentInstitution?.name || (isEducation ? 'School Store' : 'Product Catalog')).toUpperCase(), margin, yPos);

            // Document Title
            yPos += 8;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(79, 70, 229);
            doc.text('INVENTORY STOCK STATUS REPORT', margin, yPos);

            // Metadata: Date and Filter details
            yPos += 5;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100);
            doc.text(`Generated on: ${new Date()?.toLocaleString()}`, margin, yPos);
            doc.text(`Category Filter: ${pdfCategoryFilter.toUpperCase()}`, pageWidth - margin, yPos, { align: 'right' });

            // Summary metrics box background
            yPos += 8;
            doc.setFillColor(248, 250, 252);
            doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 22, 3, 3, 'F');
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(margin, yPos, pageWidth - (margin * 2), 22, 3, 3, 'D');

            // Calculation statistics
            const totalStockCount = sourceItems.reduce((acc, i) => acc + (i.quantity || 0), 0);
            const totalCostBasis = sourceItems.reduce((acc, i) => acc + ((i.costPrice || 0) * (i.quantity || 0)), 0);
            const totalRetailValue = sourceItems.reduce((acc, i) => acc + ((i.srpPrice || 0) * (i.quantity || 0)), 0);
            const lowStockCount = sourceItems.filter(i => (i.quantity || 0) <= (i.reorderLevel || 5)).length;

            // Metrics layout
            const colWidth = (pageWidth - (margin * 2)) / 4;
            
            // Col 1: Total Stocked Qty
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.setTextColor(148, 163, 184);
            doc.text('TOTAL UNITS IN STOCK', margin + 6, yPos + 7);
            doc.setFontSize(11);
            doc.setTextColor(30, 41, 59);
            doc.text(totalStockCount?.toLocaleString(), margin + 6, yPos + 15);

            // Col 2: Total Cost Basis (optional)
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7);
            doc.setTextColor(148, 163, 184);
            doc.text(isEducation ? 'TOTAL INVENTORY VALUE' : 'TOTAL COST BASIS', margin + colWidth + 6, yPos + 7);
            doc.setFontSize(11);
            doc.setTextColor(30, 41, 59);
            doc.text(
                isEducation || pdfIncludeCostPrice 
                    ? `KES ${totalCostBasis?.toLocaleString()}` 
                    : 'N/A (Hidden)', 
                margin + colWidth + 6, 
                yPos + 15
            );

            // Col 3: Total Retail Valuation
            doc.setFontSize(7);
            doc.setTextColor(148, 163, 184);
            doc.text(isEducation ? 'ACTIVE PROCUREMENTS' : 'RETAIL VALUATION', margin + (colWidth * 2) + 6, yPos + 7);
            doc.setFontSize(11);
            doc.setTextColor(79, 70, 229);
            doc.text(
                isEducation 
                    ? `${sourceItems.filter(i => i.procurementAccountId).length} items`
                    : `KES ${totalRetailValue?.toLocaleString()}`, 
                margin + (colWidth * 2) + 6, 
                yPos + 15
            );

            // Col 4: Alert items count
            doc.setFontSize(7);
            doc.setTextColor(148, 163, 184);
            doc.text('CRITICAL STOCK ALERTS', margin + (colWidth * 3) + 6, yPos + 7);
            doc.setFontSize(11);
            doc.setTextColor(lowStockCount > 0 ? 220 : 16, 38, 225); // Red if alerts > 0, emerald otherwise
            doc.text(`${lowStockCount} items`, margin + (colWidth * 3) + 6, yPos + 15);

            yPos += 30;

            // Define dynamic headers & body values depending on customization switches
            const headers = ['NAME'];
            if (pdfIncludeSku) headers.push('SKU');
            headers.push('CATEGORY');
            headers.push('PROCUREMENT ACCOUNT');
            headers.push('STOCK LEVEL');
            if (pdfIncludeCostPrice || isEducation) {
                headers.push('UNIT COST');
                headers.push('TOTAL COST');
            }
            if (!isEducation) {
                headers.push('UNIT SRP');
                headers.push('TOTAL VALUE');
            }

            const bodyValues = sourceItems.map(item => {
                const row = [item.name];
                if (pdfIncludeSku) row.push(item.sku);
                row.push(item.category || 'Other');
                row.push(item.procurementAccountName || 'Not Assigned');
                row.push(`${item.quantity} ${item.unit || 'pcs'}`);
                if (pdfIncludeCostPrice || isEducation) {
                    row.push(`KES ${(item.costPrice || 0)?.toLocaleString()}`);
                    row.push(`KES ${((item.costPrice || 0) * (item.quantity || 0))?.toLocaleString()}`);
                }
                if (!isEducation) {
                    row.push(`KES ${(item.srpPrice || 0)?.toLocaleString()}`);
                    row.push(`KES ${((item.srpPrice || 0) * (item.quantity || 0))?.toLocaleString()}`);
                }
                return row;
            });

            // Generate autotable
            (doc as any).autoTable({
                head: [headers],
                body: bodyValues,
                startY: yPos,
                theme: 'striped',
                headStyles: { 
                    fillColor: [79, 70, 229], 
                    textColor: 255, 
                    fontSize: 8, 
                    fontStyle: 'bold',
                    halign: 'center'
                },
                styles: { 
                    fontSize: 8,
                    cellPadding: 4,
                    valign: 'middle'
                },
                columnStyles: {
                    0: { halign: 'left', fontStyle: 'bold', cellWidth: 50 },
                    // Right align money values
                    [headers.indexOf('UNIT COST')]: { halign: 'right' },
                    [headers.indexOf('UNIT SRP')]: { halign: 'right' },
                    [headers.indexOf('TOTAL VALUE')]: { halign: 'right', fontStyle: 'bold' },
                    [headers.indexOf('STOCK LEVEL')]: { halign: 'center' },
                },
                didDrawPage: (data: any) => {
                    // Footer details
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(7);
                    doc.setTextColor(150);
                    doc.text(
                        `Page ${doc.getNumberOfPages()} | Global Stock Control System`, 
                        margin, 
                        pageHeight - 8
                    );
                }
            });

            try {
                const stampLetterConfig = {
                    ...(currentInstitution?.letterheadConfig || {}),
                    headerImageUrl: currentInstitution?.letterheadConfig?.headerImageUrl ?? null,
                    stampImageUrl: currentInstitution?.letterheadConfig?.stampImageUrl ?? null,
                    stampConfig: {
                        ...(currentInstitution?.letterheadConfig?.stampConfig || {}),
                        mode: currentInstitution?.letterheadConfig?.stampConfig?.mode || 'system_generated',
                        department: 'STORES & INVENTORY',
                    } as OfficialStampConfig,
                };
                const stampImg = await resolvePdfStampImage(
                    stampLetterConfig,
                    stampLetterConfig.stampImageUrl,
                    new Date().toLocaleDateString('en-KE'),
                    currentInstitution || { id: institutionId, name: 'INSTITUTION' }
                );
                if (stampImg) {
                    const lastY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : 220;
                    const pageW = doc.internal.pageSize.getWidth();
                    const pageH = doc.internal.pageSize.getHeight();
                    let stampY = lastY;
                    if (stampY + 34 > pageH - 12) {
                        doc.addPage();
                        stampY = 24;
                    }
                    drawPdfStampImage(doc, stampImg, pageW - 48, stampY, 32, 32);
                }
            } catch {
                // Non-fatal if stamp generation fails
            }

            // Convert to Blob URL
            const pdfBlob = doc.output('blob');
            const blobUrl = URL.createObjectURL(pdfBlob);
            
            // Revoke old URL if exists to avoid memory leak
            if (pdfPreviewUrl) {
                URL.revokeObjectURL(pdfPreviewUrl);
            }

            setPdfPreviewUrl(blobUrl);
        } catch (err) {
            console.error('Custom PDF generation failed:', err);
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    // Re-generate report when options change
    useEffect(() => {
        if (isPdfModalOpen) {
            generateCustomStockPdf();
        }
    }, [pdfOrientation, pdfIncludeCostPrice, pdfIncludeSku, pdfCategoryFilter, isPdfModalOpen]);

    const handleClosePdfPreview = () => {
        setIsPdfModalOpen(false);
        if (pdfPreviewUrl) {
            URL.revokeObjectURL(pdfPreviewUrl);
            setPdfPreviewUrl(null);
        }
    };

    const belongsToInstitution = (item: any, targetInst: string): boolean => {
        if (!item || !targetInst) return false;
        const rawInst = item.institutionId || item.institution_id;
        if (!rawInst) return false;
        const cleanInst = (id: string) => String(id).trim().replace(/^inst_/i, '').toLowerCase();
        return String(rawInst).trim() === String(targetInst).trim() || cleanInst(rawInst) === cleanInst(targetInst);
    };

    const fetchInventory = async () => {
        setIsLoading(true);
        try {
            if (!institutionId) {
                setItems([]);
                return;
            }
            const [retailData, schoolData, storeStockData] = await Promise.all([
                apiService.fetchModuleRecords<RetailInventoryItem>('retail_inventory_items', institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('inventory', institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('retail_store_stock', institutionId).catch(() => [])
            ]);

            const scopedRetailData = (retailData || []).filter(item => belongsToInstitution(item, institutionId));
            const scopedSchoolData = (schoolData || []).filter(item => belongsToInstitution(item, institutionId));
            const scopedStoreStockData = (storeStockData || []).filter(item => belongsToInstitution(item, institutionId));

            const merged: RetailInventoryItem[] = [...scopedRetailData];
            if (propInventory && Array.isArray(propInventory)) {
                propInventory.forEach(pi => {
                    if (belongsToInstitution(pi, institutionId) && !merged.some(m => m.id === pi.id)) {
                        merged.push(pi);
                    }
                });
            }

            const existingIds = new Set(merged.map(i => i.id));
            const existingNames = new Set(merged.map(i => (i.name || '').trim().toLowerCase()));

            // Merge legacy/general school inventory items so stock from all stores is fully accounted for
            scopedSchoolData.forEach((leg: any) => {
                const normName = (leg.name || '').trim().toLowerCase();
                if (!existingIds.has(leg.id) && !existingNames.has(normName)) {
                    const storeIdentifier = leg.storeId || leg.store_id || leg.location || '';
                    const matchedStore = effectiveStores.find(s => 
                        s.id === storeIdentifier || 
                        s.name?.toLowerCase() === storeIdentifier.toLowerCase()
                    );
                    merged.push({
                        id: leg.id,
                        institutionId: leg.institutionId || leg.institution_id || institutionId,
                        name: leg.name,
                        sku: leg.sku || `SKU-${String(leg.id).slice(-6)}`,
                        category: leg.category || 'Stationery',
                        quantity: Number(leg.quantity || 0),
                        unit: leg.unit || 'pcs',
                        reorderLevel: Number(leg.reorderLevel || leg.minThreshold || 5),
                        costPrice: Number(leg.price || leg.costPrice || 0),
                        basePrice: Number(leg.price || leg.basePrice || 0),
                        srpPrice: Number(leg.price || leg.srpPrice || 0),
                        storeId: matchedStore ? matchedStore.id : storeIdentifier,
                        storeName: matchedStore ? matchedStore.name : (leg.location || leg.storeName || leg.store_name || (isEducation ? 'Main School Store' : 'Main Store')),
                        description: leg.description || '',
                        marketplaceEnabled: false,
                        bufferStock: 0,
                        viewCount: 0,
                        inquiryCount: 0,
                        createdAt: leg.createdAt || new Date().toISOString(),
                        lastUpdated: leg.lastUpdated || leg.last_updated || new Date().toISOString()
                    });
                }
            });

            // Resilient fallback: if remote returned empty, check local IndexedDB and localStorage
            if (merged.length === 0 && institutionId) {
                try {
                    const idbRetail = await localDb.getAll<any>('retail_inventory_items').catch(() => []);
                    const idbLegacy = await localDb.getAll<any>('inventory').catch(() => []);
                    const cleanInst = (id?: string) => id ? String(id).replace(/^inst_/, '') : '';
                    const targetClean = cleanInst(institutionId);
                    const matchInst = (item: any) => belongsToInstitution(item, institutionId);
                    const rawLocal = localStorage.getItem(`eduai_retail_inventory_${institutionId}`) ||
                                     localStorage.getItem(`eduai_retail_inventory_${targetClean}`);
                    const lsParsed = rawLocal ? JSON.parse(rawLocal) : [];
                    const fallbackRetail = (idbRetail && idbRetail.length > 0) ? idbRetail.filter(matchInst) : (Array.isArray(lsParsed) ? lsParsed.filter(matchInst) : []);
                    const fallbackLegacy = (idbLegacy && idbLegacy.length > 0) ? idbLegacy.filter(matchInst) : [];

                    fallbackRetail.forEach((fr: any) => {
                        if (fr && fr.id && !existingIds.has(fr.id)) {
                            merged.push(toCamelCase(fr));
                            existingIds.add(fr.id);
                            existingNames.add((fr.name || '').trim().toLowerCase());
                        }
                    });
                    fallbackLegacy.forEach((leg: any) => {
                        const normName = (leg.name || '').trim().toLowerCase();
                        if (leg && leg.id && !existingIds.has(leg.id) && !existingNames.has(normName)) {
                            merged.push({
                                id: leg.id,
                                institutionId: leg.institutionId || leg.institution_id || institutionId,
                                name: leg.name,
                                sku: leg.sku || `SKU-${String(leg.id).slice(-6)}`,
                                category: leg.category || 'Stationery',
                                quantity: Number(leg.quantity || 0),
                                unit: leg.unit || 'pcs',
                                reorderLevel: Number(leg.reorderLevel || leg.minThreshold || 5),
                                costPrice: Number(leg.price || leg.costPrice || 0),
                                basePrice: Number(leg.price || leg.basePrice || 0),
                                srpPrice: Number(leg.price || leg.srpPrice || 0),
                                storeId: leg.storeId || leg.store_id || '',
                                storeName: leg.storeName || leg.store_name || leg.location || (isEducation ? 'Main School Store' : 'Main Store'),
                                description: leg.description || '',
                                marketplaceEnabled: false,
                                bufferStock: 0,
                                viewCount: 0,
                                inquiryCount: 0,
                                createdAt: leg.createdAt || new Date().toISOString(),
                                lastUpdated: leg.lastUpdated || leg.last_updated || new Date().toISOString()
                            });
                            existingIds.add(leg.id);
                            existingNames.add(normName);
                        }
                    });
                } catch (_) {}
            }

            // Normalize store fields and attach store stocks for every item
            const normalized = merged.map(item => {
                const rawStoreId = item.storeId || (item as any).store_id || (item as any).location || '';
                const rawStoreName = item.storeName || (item as any).store_name || (item as any).location || '';
                const matchedStore = effectiveStores.find(s => 
                    s.id === rawStoreId || 
                    (rawStoreName && s.name?.toLowerCase() === rawStoreName.toLowerCase())
                );
                const itemStoreStocks = scopedStoreStockData.filter((ss: any) => ss.itemId === item.id || ss.item_id === item.id);
                const isMarketplaceEnabled = (item as any).marketplaceEnabled === true || (item as any).marketplaceEnabled === 'true' || (item as any).marketplaceEnabled === 1 || (item as any).marketplace_enabled === true || (item as any).marketplace_enabled === 'true' || (item as any).marketplace_enabled === 1;
                return {
                    ...item,
                    marketplaceEnabled: isMarketplaceEnabled,
                    storeId: matchedStore ? matchedStore.id : rawStoreId,
                    storeName: matchedStore ? matchedStore.name : (rawStoreName || (isEducation ? 'Main School Store' : 'Main Store')),
                    storeStocks: itemStoreStocks
                };
            });

            if (normalized.length > 0 && institutionId) {
                try {
                    localDb.bulkPut('retail_inventory_items', normalized).catch(() => {});
                    const compact = normalized.length > 50 ? normalized.slice(0, 50) : normalized;
                    safeLocalStorage.setItem(`eduai_retail_inventory_${institutionId}`, JSON.stringify(compact));
                } catch (_) {}
            }

            setItems(normalized);
        } catch (err) {
            console.error("Fetch error:", err);
            // Try last-resort cache recovery on hard fetch error (strictly scoped to current institution)
            try {
                const targetClean = String(institutionId || '').replace(/^inst_/i, '');
                const rawLocal = localStorage.getItem(`eduai_retail_inventory_${institutionId}`) ||
                                 (targetClean ? localStorage.getItem(`eduai_retail_inventory_${targetClean}`) : null);
                if (rawLocal) {
                    const parsed = JSON.parse(rawLocal);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setItems(parsed.filter(item => belongsToInstitution(item, institutionId)));
                    }
                }
            } catch (_) {}
        } finally {
            setIsLoading(false);
        }
    };

    const generateAiProductImage = async (product: { name: string; brand?: string; category?: string; subCategory?: string; specs?: any; description?: string }): Promise<string> => {
        const token = await apiService.getAuthToken().catch(() => '');
        const resp = await fetch('/api/ai', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
                mode: 'generate_product_image',
                product
            })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.imageUrl) {
            throw new Error(data?.message || data?.details || 'AI image generation failed');
        }
        // Upload generated data URI to storage when possible so DB stores a compact URL
        try {
            if (typeof data.imageUrl === 'string' && data.imageUrl.startsWith('data:')) {
                const blob = await (await fetch(data.imageUrl)).blob();
                const ext = (data.mimeType || 'image/jpeg').includes('png') ? 'png' : 'jpg';
                const safeName = (product.name || 'product').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
                const file = new File([blob], `${safeName}_${Date.now()}.${ext}`, { type: data.mimeType || 'image/jpeg' });
                const uploaded = await apiService.uploadFile(file, 'retail-products');
                const uploadedUrl = typeof uploaded === 'string' ? uploaded : (uploaded as any)?.fileUrl;
                if (uploadedUrl) return uploadedUrl;
            }
        } catch (_) {}
        return data.imageUrl;
    };

    const handleGenerateSingleAiImage = async () => {
        if (!formData.name || !String(formData.name).trim()) {
            alert('Enter the Item Name first before generating an AI photo.');
            return;
        }
        setIsGeneratingAiImage(true);
        try {
            const url = await generateAiProductImage({
                name: String(formData.name).trim(),
                brand: (formData as any).brand || (formData as any).metadata?.brand || '',
                category: formData.category || 'Smartphones',
                subCategory: (formData as any).subCategory || (formData as any).metadata?.subCategory || '',
                specs: (formData as any).metadata?.specs,
                description: formData.description || ''
            });
            const existingGallery = getItemGallery(formData);
            const nextGallery = existingGallery.length < 5
                ? [...existingGallery, url]
                : [url, ...existingGallery.slice(1)];
            setFormGallery(nextGallery);
        } catch (err: any) {
            alert(err?.message || 'Failed to generate AI image.');
        } finally {
            setIsGeneratingAiImage(false);
        }
    };

    const handleBulkAutoFillAiImages = async () => {
        const missing = items.filter(it => !it.imageUrl || !String(it.imageUrl).trim());
        if (missing.length === 0) {
            alert('All products already have images!');
            return;
        }
        if (!window.confirm(`Generate AI studio photos for ${missing.length} product(s) missing an image? This may take a moment.`)) {
            return;
        }
        setBulkAiImageProgress({ active: true, current: 0, total: missing.length, updated: 0, failed: 0 });
        let updated = 0;
        let failed = 0;
        for (let i = 0; i < missing.length; i++) {
            const it = missing[i];
            try {
                const url = await generateAiProductImage({
                    name: it.name,
                    brand: (it as any).brand || (it as any).metadata?.brand || '',
                    category: it.category || 'Smartphones',
                    subCategory: (it as any).subCategory || (it as any).metadata?.subCategory || '',
                    specs: (it as any).metadata?.specs,
                    description: it.description || ''
                });
                await apiService.updateModuleRecord('retail_inventory_items', it.id, {
                    imageUrl: url,
                    lastUpdated: new Date().toISOString()
                });
                setItems(prev => prev.map(p => p.id === it.id ? { ...p, imageUrl: url } : p));
                updated += 1;
            } catch (e) {
                console.warn(`[AI Image] Failed for ${it.name}:`, e);
                failed += 1;
            }
            setBulkAiImageProgress({ active: true, current: i + 1, total: missing.length, updated, failed });
        }
        setBulkAiImageProgress(prev => ({ ...prev, active: false }));
        alert(`AI image update complete: ${updated} updated${failed > 0 ? `, ${failed} failed` : ''}.`);
    };

    const getItemGallery = (it?: Partial<RetailInventoryItem> | null): string[] => {
        if (!it) return [];
        const raw = [
            it.imageUrl,
            ...((Array.isArray(it.metadata?.galleryImages) ? it.metadata!.galleryImages : []) as string[]),
            ...((Array.isArray((it as any).images) ? (it as any).images : []) as string[]),
        ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
        return Array.from(new Set(raw)).slice(0, 5);
    };

    const setFormGallery = (nextGallery: string[]) => {
        const clean = Array.from(new Set(nextGallery.filter(u => typeof u === 'string' && u.trim().length > 0))).slice(0, 5);
        setFormData(prev => ({
            ...prev,
            imageUrl: clean[0] || '',
            metadata: {
                ...(prev.metadata || {}),
                galleryImages: clean,
            },
        }));
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;

        const currentGallery = getItemGallery(formData);
        const remainingSlots = Math.max(0, 5 - currentGallery.length);
        if (remainingSlots === 0) {
            alert('Maximum of 5 photos per item reached. Remove a photo first to upload a new one.');
            return;
        }
        const toUpload = files.slice(0, remainingSlots);

        setIsUploading(true);
        try {
            const uploadedUrls: string[] = [];
            for (const file of toUpload) {
                const folderName = 'Retail_Inventory';
                let url = '';
                try {
                    const res = await apiService.uploadToGoogleDrive(file, folderName, { institutionId });
                    if (res.success && res.fileUrl) url = res.fileUrl;
                } catch { /* fallback below */ }
                if (!url) {
                    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
                    const path = `retail-inventory/${institutionId}/${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
                    url = (await apiService.uploadFile('eduai', path, file, file.type || 'image/jpeg')) || '';
                }
                if (url) uploadedUrls.push(url);
            }

            if (uploadedUrls.length > 0) {
                setFormGallery([...currentGallery, ...uploadedUrls]);
            } else {
                throw new Error('Upload failed');
            }
        } catch (error: any) {
            console.error('Upload Error:', error);
            alert("Failed to upload image: " + error.message);
        } finally {
            setIsUploading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            const gallery = getItemGallery(formData);
            const payload = {
                ...formData,
                imageUrl: gallery[0] || '',
                image_url: gallery[0] || '',
                metadata: {
                    ...(formData.metadata || {}),
                    galleryImages: gallery,
                },
                marketplaceEnabled: Boolean(formData.marketplaceEnabled),
                marketplace_enabled: Boolean(formData.marketplaceEnabled),
                store_id: lockedStoreId || formData.storeId || (formData as any).store_id || null,
                store_name: formData.storeName || (formData as any).store_name || null,
                institutionId,
                lastUpdated: new Date().toISOString()
            };

            await apiService.saveModuleRecord('retail_inventory_items', payload);

            setIsAddModalOpen(false);
            setEditingItem(null);
            setFormData({
                name: '',
                sku: '',
                category: categories[0] || 'Stationery',
                srpPrice: 0,
                basePrice: 0,
                costPrice: 0,
                quantity: 0,
                reorderLevel: 5,
                unit: 'pcs',
                imageUrl: '',
                description: '',
                barcode: '',
                marketplaceEnabled: true,
                procurementAccountId: '',
                procurementAccountName: '',
                storeId: '',
                storeName: ''
            });
            fetchInventory();
        } catch (err: any) {
            console.error("Save error:", err);
            alert(`Failed to save item: ${err.message || 'Unknown error'}`);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this item?')) return;
        try {
            await apiService.deleteModuleRecord('retail_inventory_items', id);
            fetchInventory();
        } catch (err) {
            console.error("Delete error:", err);
            alert('Failed to delete item');
        }
    };

    const handleBulkImport = async (items: Partial<RetailInventoryItem>[]) => {
        try {
            // Save each item
            for (const item of items) {
                await apiService.saveModuleRecord('retail_inventory_items', item);
            }
            fetchInventory();
            setIsImportModalOpen(false);
        } catch (err) {
            console.error("Bulk save error:", err);
            throw new Error("Failed to save some items.");
        }
    };

    const handleAddPharmacyDrug = async (drugData: any) => {
        try {
            const newDrug = {
                id: `drug_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                institutionId,
                name: drugData.name,
                category: drugData.category || 'General',
                sku: drugData.sku || `SKU-${Date.now()}`,
                unit: drugData.unit || 'Units',
                stockQuantity: Number(drugData.stockQuantity) || 0,
                unitPrice: Number(drugData.unitPrice) || 0,
                reorderLevel: Number(drugData.reorderLevel) || 10,
                isNarcotic: Boolean(drugData.isNarcotic),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            await apiService.saveModuleRecord('his_pharmacy_inventory', newDrug);
            setIsPharmacyAddModalOpen(false);
            setEditingPharmacyDrug(null);
            await fetchPharmacyDrugs();
            window.dispatchEvent(new CustomEvent('inventory_updated'));
            window.dispatchEvent(new CustomEvent('pharmacy_updated'));
            alert('✓ Medication added to pharmacy & sickbay inventory successfully!');
        } catch (err: any) {
            console.error(err);
            alert('Failed to save medication: ' + (err?.message || 'Error'));
        }
    };

    const handleEditPharmacyDrug = async (drugData: any) => {
        try {
            const payload = {
                ...drugData,
                institutionId,
                stockQuantity: Number(drugData.stockQuantity) || 0,
                unitPrice: Number(drugData.unitPrice) || 0,
                reorderLevel: Number(drugData.reorderLevel) || 10,
                updatedAt: new Date().toISOString()
            };
            await apiService.saveModuleRecord('his_pharmacy_inventory', payload);
            setIsPharmacyAddModalOpen(false);
            setEditingPharmacyDrug(null);
            await fetchPharmacyDrugs();
            window.dispatchEvent(new CustomEvent('inventory_updated'));
            window.dispatchEvent(new CustomEvent('pharmacy_updated'));
            alert('✓ Medication updated successfully!');
        } catch (err: any) {
            console.error(err);
            alert('Failed to update medication: ' + (err?.message || 'Error'));
        }
    };

    const handleDeletePharmacyDrug = async (drug: HISPharmacyInventory) => {
        if (!window.confirm(`Are you sure you want to remove "${drug.name}" from sickbay & pharmacy inventory?`)) return;
        try {
            await apiService.deleteModuleRecord('his_pharmacy_inventory', drug.id);
            setPharmacyDrugs(prev => prev.filter(d => d.id !== drug.id));
            window.dispatchEvent(new CustomEvent('inventory_updated'));
            window.dispatchEvent(new CustomEvent('pharmacy_updated'));
            alert(`✓ "${drug.name}" removed from inventory.`);
        } catch (err: any) {
            console.error(err);
            alert('Failed to delete medication: ' + (err?.message || 'Error'));
        }
    };

    const handleImportPharmacyDrugs = async (items: any[]) => {
        try {
            for (const item of items) {
                await apiService.saveModuleRecord('his_pharmacy_inventory', {
                    id: `drug_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                    institutionId,
                    name: item.name,
                    category: item.category || 'General',
                    sku: item.sku || `SKU-${Date.now()}`,
                    unit: item.unit || 'Units',
                    stockQuantity: Number(item.stockQuantity) || 0,
                    unitPrice: Number(item.unitPrice) || 0,
                    reorderLevel: Number(item.reorderLevel) || 10,
                    isNarcotic: Boolean(item.isNarcotic),
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                });
            }
            setIsPharmacyImportModalOpen(false);
            await fetchPharmacyDrugs();
            window.dispatchEvent(new CustomEvent('inventory_updated'));
            window.dispatchEvent(new CustomEvent('pharmacy_updated'));
            alert(`✓ Bulk import of ${items.length} medications completed!`);
        } catch (err: any) {
            console.error(err);
            alert('Bulk import failed: ' + (err?.message || 'Error'));
        }
    };

    const openEdit = (item: RetailInventoryItem) => {
        setEditingItem(item);
        setFormData(item);
        setIsAddModalOpen(true);
    };

    const filteredItems = useMemo(() => {
        const activeStoreFilter = lockedStoreId || storeFilter;
        const lockedStoreObj = lockedStoreId ? effectiveStores.find(s => s.id === lockedStoreId) : null;
        return items.filter(item => {
            const matchesSearch =
                item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.category?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
                (item.storeName?.toLowerCase() || '').includes(searchQuery.toLowerCase());
            const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
            const itemStoreId = item.storeId || (item as any).store_id;
            const matchesStore = activeStoreFilter === 'all' ||
                itemStoreId === activeStoreFilter ||
                (lockedStoreObj?.name && item.storeName?.toLowerCase() === lockedStoreObj.name.toLowerCase()) ||
                item.storeName?.toLowerCase() === activeStoreFilter.toLowerCase() ||
                (item as any).storeStocks?.some((ss: any) => (ss.storeId === activeStoreFilter || ss.store_id === activeStoreFilter));
            return matchesSearch && matchesCategory && matchesStore;
        });
    }, [items, searchQuery, categoryFilter, storeFilter, lockedStoreId, effectiveStores]);

    // Merge dirty edits on top of persisted items for display
    const displayItems = useMemo(() =>
        filteredItems.map(item => dirtyRows[item.id] ? { ...item, ...dirtyRows[item.id] } : item)
    , [filteredItems, dirtyRows]);

    const totalItems = displayItems.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

    const paginatedFilteredItems = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredItems.slice(startIndex, startIndex + itemsPerPage);
    }, [filteredItems, currentPage, itemsPerPage]);

    const paginatedDisplayItems = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return displayItems.slice(startIndex, startIndex + itemsPerPage);
    }, [displayItems, currentPage, itemsPerPage]);

    const dirtyCount = Object.keys(dirtyRows).length;

    const updateCell = (id: string, field: keyof RetailInventoryItem, value: any) => {
        setDirtyRows(prev => {
            const base = prev[id] || items.find(i => i.id === id)!;
            return { ...prev, [id]: { ...base, [field]: value } };
        });
    };

    const handleToggleVisibility = async (item: RetailInventoryItem) => {
        const newStatus = !item.marketplaceEnabled;
        setItems(prev => prev.map(i => i.id === item.id ? ({ ...i, marketplaceEnabled: newStatus, marketplace_enabled: newStatus } as any) : i));
        setDirtyRows(prev => {
            if (prev[item.id]) {
                return { ...prev, [item.id]: { ...prev[item.id], marketplaceEnabled: newStatus, marketplace_enabled: newStatus } as any };
            }
            return prev;
        });
        try {
            await apiService.saveModuleRecord('retail_inventory_items', {
                ...item,
                marketplaceEnabled: newStatus,
                marketplace_enabled: newStatus,
                store_id: item.storeId || (item as any).store_id || null,
                store_name: item.storeName || (item as any).store_name || null,
                institutionId,
                lastUpdated: new Date().toISOString()
            });
        } catch (err: any) {
            console.error('Failed to toggle item visibility:', err);
            setItems(prev => prev.map(i => i.id === item.id ? ({ ...i, marketplaceEnabled: item.marketplaceEnabled, marketplace_enabled: item.marketplaceEnabled } as any) : i));
            alert('Failed to update visibility: ' + (err?.message || 'Error'));
        }
    };

    const handleSaveAll = async () => {
        if (!dirtyCount) return;
        setIsSavingAll(true);
        try {
            for (const row of Object.values(dirtyRows)) {
                await apiService.saveModuleRecord('retail_inventory_items', {
                    ...row,
                    marketplaceEnabled: Boolean(row.marketplaceEnabled),
                    marketplace_enabled: Boolean(row.marketplaceEnabled),
                    store_id: row.storeId || (row as any).store_id || null,
                    store_name: row.storeName || (row as any).store_name || null,
                    lastUpdated: new Date().toISOString()
                });
            }
            setDirtyRows({});
            setLastSaved(new Date().toLocaleTimeString());
            await fetchInventory();
        } catch (err: any) {
            alert('Save failed: ' + err.message);
        } finally {
            setIsSavingAll(false);
        }
    };

    const handleDiscardAll = () => setDirtyRows({});

    const filteredPharmacyDrugs = useMemo(() =>
        pharmacyDrugs.filter(d =>
            d.name.toLowerCase().includes(pharmacySearch.toLowerCase()) ||
            (d.category || '').toLowerCase().includes(pharmacySearch.toLowerCase()) ||
            (d.sku || '').toLowerCase().includes(pharmacySearch.toLowerCase())
        ),
    [pharmacyDrugs, pharmacySearch]);

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            {/* Dynamic Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg shadow-indigo-200 dark:shadow-none">
                            <ImageIcon className="w-6 h-6 text-white" />
                        </div>
                        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">
                            Inventory <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-fuchsia-600">Nexus</span>
                        </h2>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-[0.3em] ml-11 flex items-center gap-2">
                        <Layers className="w-3 h-3 text-indigo-400" />
                        {inventorySubTab === 'pharmacy' ? 'Sickbay & Pharmacy Stock' : (isEducation ? 'School Stock Control' : 'Product Catalog & Stock Control')}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    <button
                        onClick={() => {
                            if (inventorySubTab === 'pharmacy') {
                                setIsPharmacyAddModalOpen(true);
                                return;
                            }
                            setEditingItem(null);
                            setFormData({
                                id: `rii_${Date.now()}`,
                                name: '',
                                sku: `SKU-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
                                category: categories[0] || 'Stationery',
                                srpPrice: 0,
                                basePrice: 0,
                                costPrice: 0,
                                quantity: 0,
                                reorderLevel: 5,
                                unit: 'pcs',
                                imageUrl: '',
                                description: '',
                                barcode: '',
                                marketplaceEnabled: false
                            });
                            setIsAddModalOpen(true);
                        }}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.15em] shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all group"
                    >
                        <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform duration-300" />
                        Add Item
                    </button>

                    <button
                        onClick={() => {
                            if (inventorySubTab === 'pharmacy') {
                                setIsPharmacyImportModalOpen(true);
                                return;
                            }
                            setIsImportModalOpen(true);
                        }}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.15em] shadow border border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                    >
                        <Upload className="w-4 h-4" />
                        Import
                    </button>

                    <button
                        onClick={handleBulkAutoFillAiImages}
                        disabled={bulkAiImageProgress.active}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.15em] shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50"
                        title="Automatically generate AI studio product images for items missing a photo"
                    >
                        <Sparkles className="w-4 h-4" />
                        {bulkAiImageProgress.active
                            ? `AI Images (${bulkAiImageProgress.current}/${bulkAiImageProgress.total})`
                            : `AI Auto-Fill Images (${items.filter(it => !it.imageUrl).length})`}
                    </button>

                    <button
                        onClick={() => setIsPdfModalOpen(true)}
                        className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-br from-fuchsia-600 to-pink-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.15em] shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition-all"
                    >
                        <Layers className="w-4 h-4" />
                        PDF Report
                    </button>
                </div>
            </div>

            {/* ─ SUBTAB SWITCHER (Institutional Stores vs Inbound County Pipeline vs Pharmacy) ─ */}
            {bulkAiImageProgress.active && (
                <div className="bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 rounded-2xl p-4 shadow-sm space-y-2">
                    <div className="flex items-center justify-between text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                        <span>Generating AI Product Photos... ({bulkAiImageProgress.current} / {bulkAiImageProgress.total})</span>
                        <span>{bulkAiImageProgress.total > 0 ? Math.round((bulkAiImageProgress.current / bulkAiImageProgress.total) * 100) : 0}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-indigo-600 transition-all duration-300"
                            style={{ width: `${bulkAiImageProgress.total > 0 ? (bulkAiImageProgress.current / bulkAiImageProgress.total) * 100 : 0}%` }}
                        />
                    </div>
                    <p className="text-[10px] font-bold text-slate-500">
                        Updated: {bulkAiImageProgress.updated} • Failed: {bulkAiImageProgress.failed}
                    </p>
                </div>
            )}
            <div className="flex flex-wrap bg-slate-100 dark:bg-slate-800/60 p-1 rounded-2xl w-fit border border-slate-200 dark:border-slate-700/50 shadow-inner gap-1">
                <button
                    onClick={() => setInventorySubTab('school')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        inventorySubTab === 'school'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                            : 'text-slate-500 hover:text-indigo-500 dark:text-slate-400'
                    }`}
                >
                    <Layers className="w-3.5 h-3.5" />
                    {isEducation ? 'School Stores Stock' : 'Product Catalog Stock'}
                    <span className="ml-1 px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-md text-[9px] font-black">
                        {items.length}
                    </span>
                </button>

                {isEducation && (
                <>
                <button
                    onClick={() => setInventorySubTab('county_consignments')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        inventorySubTab === 'county_consignments'
                            ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                            : 'text-slate-500 hover:text-emerald-500 dark:text-slate-400'
                    }`}
                >
                    <Truck className="w-3.5 h-3.5" />
                    Inbound County Consignments
                    <span className="ml-1 px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-md text-[9px] font-black flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Supply Stream
                    </span>
                </button>

                <button
                    onClick={() => {
                        setInventorySubTab('pharmacy');
                        fetchPharmacyDrugs();
                    }}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        inventorySubTab === 'pharmacy'
                            ? 'bg-white dark:bg-slate-700 text-fuchsia-600 dark:text-fuchsia-400 shadow-sm'
                            : 'text-slate-500 hover:text-fuchsia-500 dark:text-slate-400'
                    }`}
                >
                    <Banknote className="w-3.5 h-3.5" />
                    Pharmacy / Sickbay
                    {pharmacyDrugs.filter(d => d.stockQuantity <= d.reorderLevel).length > 0 ? (
                        <span className="ml-1 px-1.5 py-0.5 bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 rounded-md text-[9px] font-black animate-pulse">
                            {pharmacyDrugs.filter(d => d.stockQuantity <= d.reorderLevel).length} low
                        </span>
                    ) : (
                        <span className="ml-1 px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-md text-[9px] font-black">
                            {pharmacyDrugs.length}
                        </span>
                    )}
                </button>
                </>
                )}

                <button
                    onClick={() => {
                        setInventorySubTab('history');
                        setHistorySubTabInitialItemId(null);
                    }}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                        inventorySubTab === 'history'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                            : 'text-slate-500 hover:text-indigo-500 dark:text-slate-400'
                    }`}
                >
                    <HistoryIcon className="w-3.5 h-3.5" />
                    Action History & Ledger
                    <span className="ml-1 px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-md text-[9px] font-black flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                        Movements
                    </span>
                </button>
            </div>

            {/* ─ INBOUND COUNTY CONSIGNMENTS PANEL ─ */}
            {isEducation && inventorySubTab === 'county_consignments' && (
                <InboundCountyConsignmentsView
                    institutionId={institutionId}
                    currentInstitution={currentInstitution}
                    stores={effectiveStores}
                    onRefreshStock={fetchInventory}
                />
            )}

            {/* ─ PHARMACY / SICKBAY PANEL ─ */}
            {isEducation && inventorySubTab === 'pharmacy' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            { label: 'Total Drugs', value: pharmacyDrugs.length, color: 'indigo' },
                            { label: 'Low Stock', value: pharmacyDrugs.filter(d => d.stockQuantity <= d.reorderLevel).length, color: 'rose' },
                            { label: 'Linked to Store', value: pharmacyDrugs.filter(d => d.linkedInventoryItemId).length, color: 'emerald' },
                            { label: 'Narcotics', value: pharmacyDrugs.filter(d => d.isNarcotic).length, color: 'amber' },
                        ].map(card => (
                            <div key={card.label} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-4 shadow-sm">
                                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">{card.label}</p>
                                <p className={`text-3xl font-black tracking-tight ${
                                    card.color === 'rose' ? 'text-rose-500' :
                                    card.color === 'emerald' ? 'text-emerald-500' :
                                    card.color === 'amber' ? 'text-amber-500' : 'text-indigo-500'
                                }`}>{card.value}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-col md:flex-row gap-3 items-center">
                        <div className="relative flex-1 w-full">
                            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search drugs by name, category or SKU..."
                                value={pharmacySearch}
                                onChange={e => setPharmacySearch(e.target.value)}
                                className="w-full pl-11 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-bold placeholder:text-slate-400"
                            />
                        </div>
                        <button
                            onClick={() => {
                                setEditingPharmacyDrug(null);
                                setIsPharmacyAddModalOpen(true);
                            }}
                            className="w-full md:w-auto px-5 py-3 bg-fuchsia-600 hover:bg-fuchsia-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Add Sickbay Drug
                        </button>
                        <button
                            onClick={() => setIsPharmacyImportModalOpen(true)}
                            className="w-full md:w-auto px-5 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                            <Upload className="w-3.5 h-3.5" />
                            Import CSV
                        </button>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 overflow-auto shadow-sm">
                        {isPharmacyLoading ? (
                            <div className="py-20 text-center text-slate-400 text-sm font-bold uppercase tracking-widest animate-pulse">Loading pharmacy & sickbay inventory...</div>
                        ) : filteredPharmacyDrugs.length === 0 ? (
                            <div className="py-20 text-center">
                                <p className="text-slate-400 font-black uppercase text-xs tracking-widest">{pharmacySearch ? 'No drugs match your search.' : 'No sickbay / pharmacy drugs recorded yet.'}</p>
                                <p className="text-slate-300 dark:text-slate-600 text-[10px] mt-1">Capture drugs from EduPulse → Pharmacy / Sickbay or click "Add Sickbay Drug" above.</p>
                            </div>
                        ) : (
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
                                        {['Drug / Item','Category','Unit','Stock Qty','Reorder Lvl','Unit Price (KES)','Narcotic','Linked to Store','Status','Actions'].map(h => (
                                            <th key={h} className="text-left text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 px-4 py-3.5">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                                    {filteredPharmacyDrugs.map(drug => {
                                        const isLow = drug.stockQuantity <= drug.reorderLevel;
                                        const isLinked = Boolean(drug.linkedInventoryItemId);
                                        return (
                                            <tr key={drug.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                                                <td className="px-4 py-3">
                                                    <div>
                                                        <p className="font-bold text-slate-900 dark:text-white text-xs">{drug.name}</p>
                                                        {(drug as any).genericName && <p className="text-[10px] text-slate-400">{(drug as any).genericName}</p>}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-500 font-semibold">{drug.category || '—'}</td>
                                                <td className="px-4 py-3 text-xs text-slate-500 font-semibold uppercase">{drug.unit || 'pcs'}</td>
                                                <td className="px-4 py-3"><span className={`text-sm font-black ${isLow ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>{drug.stockQuantity}</span></td>
                                                <td className="px-4 py-3 text-xs text-slate-400 font-bold">{drug.reorderLevel}</td>
                                                <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300">{drug.unitPrice > 0 ? `KES ${drug.unitPrice.toLocaleString()}` : <span className="text-slate-300 dark:text-slate-600">—</span>}</td>
                                                <td className="px-4 py-3">{drug.isNarcotic ? <span className="px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 rounded-md text-[9px] font-black">YES</span> : <span className="text-slate-300 dark:text-slate-600 text-[9px]">—</span>}</td>
                                                <td className="px-4 py-3">{isLinked ? <span className="flex items-center gap-1 px-2 py-0.5 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400 rounded-md text-[9px] font-black w-fit"><CheckCircle className="w-3 h-3"/>Linked</span> : <span className="px-2 py-0.5 bg-slate-100 text-slate-400 dark:bg-slate-700 rounded-md text-[9px] font-black">Standalone</span>}</td>
                                                <td className="px-4 py-3">{isLow ? <span className="flex items-center gap-1 px-2 py-0.5 bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400 rounded-md text-[9px] font-black animate-pulse"><AlertTriangle className="w-3 h-3"/>Low</span> : <span className="px-2 py-0.5 bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400 rounded-md text-[9px] font-black">OK</span>}</td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            onClick={() => {
                                                                setEditingPharmacyDrug(drug);
                                                                setIsPharmacyAddModalOpen(true);
                                                            }}
                                                            title="Edit Drug"
                                                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-fuchsia-500 hover:text-white transition-all"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeletePharmacyDrug(drug)}
                                                            title="Delete Drug"
                                                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-rose-500 hover:text-white transition-all"
                                                        >
                                                            <Trash className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                    <p className="text-[10px] text-slate-400 font-semibold text-center">
                        Synchronized with <strong>EduPulse → Pharmacy / Sickbay</strong> module. Any stock adjustments or dispensing will reflect in real time.
                    </p>
                </div>
            )}

            {/* ─ SCHOOL STORE CONTENT (hidden when other tabs active) ─ */}
            {inventorySubTab === 'school' && (<>

            {/* Controls */}

            <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl p-4 rounded-2xl shadow border border-white dark:border-slate-700 flex flex-col md:flex-row gap-3 justify-between items-center">
                <div className="relative w-full md:flex-grow">
                    <Search className="w-4 h-4 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search items by name, SKU..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-slate-100 dark:bg-slate-900/50 border-none rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-bold placeholder:text-slate-400"
                    />
                </div>

                <div className="relative w-full md:w-56">
                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                        <option value="all">All Categories</option>
                        {categories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </select>
                </div>

                <div className="relative w-full md:w-56">
                    <select
                        value={lockedStoreId || storeFilter}
                        onChange={(e) => { if (!lockedStoreId) setStoreFilter(e.target.value); }}
                        disabled={Boolean(lockedStoreId)}
                        className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
                    >
                        {!lockedStoreId && (
                            <option value="all">🏢 All Stores &amp; Locations ({effectiveStores.length || 'All'})</option>
                        )}
                        {effectiveStores.map(store => (
                            <option key={store.id} value={store.id}>
                                {lockedStoreId ? `🔒 Assigned Store: ${store.name}` : `🏢 ${store.name}`}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900/50 p-1.5 rounded-xl shrink-0">
                    <button
                        onClick={() => setViewMode('grid')}
                        title="Grid view"
                        className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-slate-800 shadow text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Layers className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setViewMode('table')}
                        title="List view"
                        className={`p-2 rounded-lg transition-all ${viewMode === 'table' ? 'bg-white dark:bg-slate-800 shadow text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Search className="w-4 h-4 rotate-90" />
                    </button>
                </div>
            </div>

            {/* Item Display */}
            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-4">
                    <div className="w-12 h-12 rounded-full border-b-4 border-indigo-600 animate-spin"></div>
                    <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 animate-pulse">Loading inventory...</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {viewMode === 'grid' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {paginatedFilteredItems.map((item, idx) => (
                                <div
                                    key={item.id}
                                    style={{ animationDelay: `${idx * 50}ms` }}
                                    className="group relative bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 animate-in fade-in"
                                >
                                    {/* Product Image Stage */}
                                    <div className="h-52 bg-slate-50 dark:bg-slate-900 relative overflow-hidden">
                                        {item.imageUrl ? (
                                            <img loading="lazy" src={item.imageUrl} alt={item.name} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-125" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
                                                <Package className="w-20 h-20 text-slate-300 dark:text-slate-700" />
                                            </div>
                                        )}

                                        {/* Overlay Badges */}
                                        <div className="absolute top-6 left-6 flex flex-col gap-1.5">
                                            <span className="px-3.5 py-1.5 bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-xl text-[9px] font-black uppercase tracking-widest shadow-xl border border-white/50 text-slate-800 dark:text-slate-100">
                                                {item.category}
                                            </span>
                                            {item.storeName && (
                                                <span className="px-3 py-1 bg-indigo-600/90 backdrop-blur-md text-white rounded-xl text-[8px] font-black uppercase tracking-widest shadow-lg flex items-center gap-1">
                                                    🏢 {item.storeName}
                                                </span>
                                            )}
                                        </div>

                                        {item.marketplaceEnabled && (
                                            <div className="absolute top-6 right-6">
                                                <div className="px-4 py-2 bg-emerald-500/90 backdrop-blur-md text-white rounded-2xl shadow-xl shadow-emerald-500/20 flex items-center gap-2 border border-emerald-400/50">
                                                    <div className="w-2 h-2 rounded-full bg-white animate-pulse"></div>
                                                    <span className="text-[8px] font-black uppercase tracking-widest">Live</span>
                                                </div>
                                            </div>
                                        )}

                                        {/* Hover Action Bar */}
                                        <div className="absolute inset-0 bg-indigo-900/40 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center gap-3 backdrop-blur-sm">
                                            <button
                                                onClick={() => setHistoryModalItem(item)}
                                                title="Action History (Receipts & Issues)"
                                                className="p-4 bg-indigo-600 text-white rounded-2xl shadow-xl hover:scale-110 active:scale-95 transition-all"
                                            >
                                                <HistoryIcon className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => openEdit(item)}
                                                className="p-4 bg-white text-indigo-600 rounded-2xl shadow-xl hover:scale-110 active:scale-95 transition-all"
                                                title="Edit"
                                            >
                                                <Pencil className="w-5 h-5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(item.id)}
                                                className="p-4 bg-rose-600 text-white rounded-2xl shadow-xl hover:scale-110 active:scale-95 transition-all"
                                                title="Delete"
                                            >
                                                <Trash className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Details Information */}
                                    <div className="p-5">
                                        <div className="mb-6">
                                            <div className="flex justify-between items-start gap-4 mb-2">
                                                <h3 className="font-black text-slate-900 dark:text-white uppercase text-sm tracking-tight leading-tight line-clamp-1 group-hover:text-indigo-600 transition-colors">
                                                    {item.name}
                                                </h3>
                                                <div className="flex flex-col items-end">
                                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Price</span>
                                                    <p className="font-black text-indigo-600 text-sm">
                                                        KES {item.srpPrice?.toLocaleString()}
                                                    </p>
                                                </div>
                                            </div>
                                            <code className="text-[8px] font-mono text-slate-400 uppercase tracking-widest">{item.sku}</code>
                                        </div>

                                        <div className="flex items-center justify-between pt-6 border-t border-slate-50 dark:border-slate-800">
                                            <div className="flex flex-col">
                                                <span className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Availability</span>
                                                <div className="flex items-center gap-2">
                                                    <span className={`text-xs font-black ${item.quantity <= (item.reorderLevel || 5) ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
                                                        {item.quantity} {item.unit}
                                                    </span>
                                                    {item.quantity <= (item.reorderLevel || 5) && (
                                                        <AlertTriangle className="w-3 h-3 text-rose-500 animate-bounce" />
                                                    )}
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={(e) => { e.stopPropagation(); setMarketingProduct(item); }}
                                                className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-[9px] font-black uppercase tracking-wider transition-colors flex items-center gap-1"
                                                title="Generate AI WhatsApp, Facebook & TikTok marketing copy"
                                            >
                                                <Sparkles className="w-3 h-3" />
                                                Promote
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {filteredItems.length === 0 && (
                                <div className="col-span-full py-20 text-center flex flex-col items-center">
                                    <Package className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                                    <p className="text-xs font-black uppercase tracking-widest text-slate-300 dark:text-slate-600">No items found</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className={`relative ${dirtyCount > 0 ? 'pb-24' : ''}`}>
                            {/* Spreadsheet table */}
                            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto shadow-sm">
                                <table className="w-full text-left border-collapse" style={{ minWidth: '700px' }}>
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-slate-900/60 border-b-2 border-indigo-100 dark:border-slate-700">
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 w-8 text-center">#</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400" style={{ minWidth: '200px' }}>Item Name</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 hidden md:table-cell" style={{ minWidth: '130px' }}>Category</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-amber-500 hidden lg:table-cell" style={{ minWidth: '150px' }}>💰 Procurement A/C</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-indigo-500 hidden lg:table-cell" style={{ minWidth: '150px' }}>🏢 Store / Location</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-indigo-500 text-center" style={{ minWidth: '110px' }}>📦 Qty in Stock</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 text-right hidden sm:table-cell" style={{ minWidth: '100px' }}>Cost (KES)</th>
                                            {!isEducation && <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 text-right" style={{ minWidth: '100px' }}>Price (KES)</th>}
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 text-center hidden sm:table-cell">Visibility</th>
                                            <th className="px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-slate-400 text-center w-20">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedDisplayItems.map((item, idx) => {
                                            const isDirty = !!dirtyRows[item.id];
                                            const isLowStock = item.quantity <= (item.reorderLevel || 5);
                                            return (
                                                <tr
                                                    key={item.id}
                                                    className={`border-b border-slate-100 dark:border-slate-700/50 transition-colors ${
                                                        isDirty
                                                            ? 'bg-amber-50 dark:bg-amber-900/10'
                                                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-700/30'
                                                    }`}
                                                >
                                                    {/* Row number */}
                                                    <td className="px-3 py-1.5 text-center">
                                                        <span className="text-[9px] text-slate-300 font-mono select-none">{(currentPage - 1) * itemsPerPage + idx + 1}</span>
                                                        {isDirty && <div className="w-1.5 h-1.5 bg-amber-500 rounded-full mx-auto mt-0.5 animate-pulse" title="Unsaved changes" />}
                                                    </td>

                                                    {/* Name + Clickable Photo Gallery Trigger */}
                                                    <td className="px-1 py-1">
                                                        <div className="flex items-center gap-2">
                                                            {(() => {
                                                                const gallery = getItemGallery(item);
                                                                const cover = gallery[0] || item.imageUrl;
                                                                return (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEdit(item)}
                                                                        title={`Edit Photos (${gallery.length}/5) & Details for ${item.name}`}
                                                                        className="relative w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 overflow-hidden flex-shrink-0 group/thumb transition-all"
                                                                    >
                                                                        {cover ? (
                                                                            <img loading="lazy" src={cover} alt={item.name} className="w-full h-full object-cover" />
                                                                        ) : (
                                                                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 group-hover/thumb:text-indigo-600">
                                                                                <ImageIcon className="w-4 h-4" />
                                                                                <span className="text-[7px] font-black uppercase leading-none mt-0.5">+Photo</span>
                                                                            </div>
                                                                        )}
                                                                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                                                            <ImageIcon className="w-4 h-4" />
                                                                        </div>
                                                                        {gallery.length > 0 && (
                                                                            <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-indigo-600 text-white text-[7px] font-black leading-tight">
                                                                                {gallery.length}/5
                                                                            </span>
                                                                        )}
                                                                    </button>
                                                                );
                                                            })()}
                                                            <input
                                                                type="text"
                                                                value={item.name}
                                                                onChange={e => updateCell(item.id, 'name', e.target.value)}
                                                                onKeyDown={e => { if (e.key === 'Tab') { e.preventDefault(); (e.currentTarget.closest('tr')?.querySelector('td:nth-child(3) input, td:nth-child(3) select') as HTMLElement)?.focus(); } }}
                                                                className="flex-1 min-w-0 px-2 py-1.5 text-xs font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-300 transition-all dark:hover:border-slate-600 text-slate-800 dark:text-white"
                                                            />
                                                        </div>
                                                    </td>

                                                    {/* Category - inline select */}
                                                    <td className="px-1 py-1 hidden md:table-cell">
                                                        <select
                                                            value={item.category || 'Other'}
                                                            onChange={e => updateCell(item.id, 'category', e.target.value)}
                                                            className="w-full px-2 py-1.5 text-[10px] font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all dark:hover:border-slate-600 text-slate-600 dark:text-slate-300"
                                                        >
                                                            {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                        </select>
                                                    </td>

                                                    {/* Procurement Account select */}
                                                    <td className="px-1 py-1 hidden lg:table-cell">
                                                        <select
                                                            value={item.procurementAccountId || ''}
                                                            onChange={e => {
                                                                const selected = voteHeads.find(v => v.id === e.target.value);
                                                                updateCell(item.id, 'procurementAccountId', e.target.value || null);
                                                                updateCell(item.id, 'procurementAccountName', selected ? selected.name : null);
                                                            }}
                                                            className="w-full px-2 py-1.5 text-[10px] font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all dark:hover:border-slate-600 text-slate-600 dark:text-slate-300"
                                                        >
                                                            <option value="">— Not Assigned —</option>
                                                            {voteHeads.map(vh => (
                                                                <option key={vh.id} value={vh.id}>
                                                                    💰 {vh.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </td>

                                                    {/* Store / Location select */}
                                                    <td className="px-1 py-1 hidden lg:table-cell">
                                                        <select
                                                            value={item.storeId || ''}
                                                            onChange={e => {
                                                                const selectedStore = effectiveStores.find(s => s.id === e.target.value);
                                                                updateCell(item.id, 'storeId', e.target.value || null);
                                                                updateCell(item.id, 'storeName', selectedStore ? selectedStore.name : null);
                                                            }}
                                                            className="w-full px-2 py-1.5 text-[10px] font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all dark:hover:border-slate-600 text-slate-600 dark:text-slate-300"
                                                        >
                                                            <option value="">— Not Assigned —</option>
                                                            {effectiveStores.map(s => (
                                                                <option key={s.id} value={s.id}>
                                                                    🏢 {s.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </td>

                                                    {/* QUANTITY — the hero spreadsheet cell */}
                                                    <td className="px-1 py-1">
                                                        <div className="flex items-center gap-1 justify-center">
                                                            <button
                                                                onClick={() => updateCell(item.id, 'quantity', Math.max(0, item.quantity - 1))}
                                                                className="w-6 h-6 flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 hover:text-indigo-700 font-black text-sm transition-all select-none"
                                                                tabIndex={-1}
                                                            >−</button>
                                                            <input
                                                                type="number"
                                                                value={item.quantity}
                                                                min={0}
                                                                onChange={e => updateCell(item.id, 'quantity', Math.max(0, Number(e.target.value)))}
                                                                onFocus={e => e.target.select()}
                                                                onKeyDown={e => {
                                                                    if (e.key === 'Enter' || e.key === 'Tab') {
                                                                        e.preventDefault();
                                                                        const rows = document.querySelectorAll('[data-qty-input]');
                                                                        const arr = Array.from(rows);
                                                                        const i = arr.indexOf(e.currentTarget);
                                                                        (arr[e.shiftKey ? i - 1 : i + 1] as HTMLElement)?.focus();
                                                                    }
                                                                }}
                                                                data-qty-input
                                                                className={`w-16 text-center px-1 py-1.5 text-sm font-black rounded-lg border-2 focus:outline-none transition-all ${
                                                                    isLowStock
                                                                        ? 'border-red-300 bg-red-50 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400 focus:border-red-500'
                                                                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/20 dark:border-emerald-700 dark:text-emerald-300 focus:border-indigo-400'
                                                                }`}
                                                            />
                                                            <button
                                                                onClick={() => updateCell(item.id, 'quantity', item.quantity + 1)}
                                                                className="w-6 h-6 flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-emerald-100 hover:text-emerald-700 font-black text-sm transition-all select-none"
                                                                tabIndex={-1}
                                                            >+</button>
                                                        </div>
                                                        <div className="text-center mt-0.5">
                                                            <span className="text-[8px] text-slate-400">{item.unit || 'pcs'}</span>
                                                            {isLowStock && <span className="ml-1 text-[8px] text-red-500 font-black">LOW</span>}
                                                        </div>
                                                    </td>

                                                    {/* Cost price */}
                                                    <td className="px-1 py-1 hidden sm:table-cell">
                                                        <input
                                                            type="number"
                                                            value={item.costPrice ?? 0}
                                                            min={0}
                                                            onChange={e => updateCell(item.id, 'costPrice', Number(e.target.value))}
                                                            onFocus={e => e.target.select()}
                                                            className="w-full text-right px-2 py-1.5 text-xs font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all dark:hover:border-slate-600 text-slate-600 dark:text-slate-300"
                                                        />
                                                    </td>

                                                    {/* Selling price */}
                                                    {!isEducation && (
                                                        <td className="px-1 py-1">
                                                            <input
                                                                type="number"
                                                                value={item.srpPrice ?? 0}
                                                                min={0}
                                                                onChange={e => updateCell(item.id, 'srpPrice', Number(e.target.value))}
                                                                onFocus={e => e.target.select()}
                                                                className="w-full text-right px-2 py-1.5 text-xs font-bold bg-transparent border border-transparent rounded-lg hover:border-slate-200 focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all dark:hover:border-slate-600 text-slate-800 dark:text-white"
                                                            />
                                                        </td>
                                                    )}

                                                    {/* Visibility toggle */}
                                                    <td className="px-1 py-1 text-center hidden sm:table-cell">
                                                        <button
                                                            onClick={() => handleToggleVisibility(item)}
                                                            className={`px-2 py-1 rounded-full text-[9px] font-black transition-all border ${
                                                                item.marketplaceEnabled
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-700'
                                                                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-700 dark:border-slate-600'
                                                            }`}
                                                        >
                                                            {item.marketplaceEnabled ? '🌐 Public' : '🔒 Private'}
                                                        </button>
                                                    </td>

                                                    {/* Actions (Edit/Photos, History & Delete) */}
                                                    <td className="px-1 py-1 text-center">
                                                        <div className="flex items-center justify-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEdit(item)}
                                                                className="p-1.5 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all"
                                                                title={`Edit Item, Photos (up to 5), Specs & Discounts for ${item.name}`}
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => setHistoryModalItem(item)}
                                                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-700 rounded-lg transition-all"
                                                                title={`Action History (receipts & issues) for ${item.name}`}
                                                            >
                                                                <HistoryIcon className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDelete(item.id)}
                                                                className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all"
                                                                title="Delete item"
                                                            >
                                                                <Trash className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {displayItems.length === 0 && (
                                            <tr>
                                                <td colSpan={8} className="px-6 py-12 text-center">
                                                    <Package className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                                                    <p className="text-xs font-black uppercase tracking-widest text-slate-300 dark:text-slate-600">No items found</p>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Floating save banner */}
                            {dirtyCount > 0 && (
                                <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                    <div className="flex items-center gap-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-2xl shadow-2xl shadow-slate-900/40 border border-slate-700 dark:border-slate-200">
                                        <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                                        <span className="text-xs font-black uppercase tracking-wide">
                                            {dirtyCount} unsaved {dirtyCount === 1 ? 'change' : 'changes'}
                                        </span>
                                        <div className="flex items-center gap-2 ml-2">
                                            <button
                                                onClick={handleDiscardAll}
                                                className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wide bg-slate-700 dark:bg-slate-200 hover:bg-slate-600 dark:hover:bg-slate-300 transition-colors"
                                            >
                                                Discard
                                            </button>
                                            <button
                                                onClick={handleSaveAll}
                                                disabled={isSavingAll}
                                                className="px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wide bg-indigo-500 hover:bg-indigo-400 text-white transition-colors flex items-center gap-1.5 disabled:opacity-60"
                                            >
                                                {isSavingAll ? (
                                                    <><div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Saving...</>
                                                ) : (
                                                    <><CheckCircle className="w-3.5 h-3.5" /> Save All</>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {lastSaved && !dirtyCount && (
                                <p className="text-center text-[10px] text-emerald-600 font-black uppercase tracking-widest mt-2 animate-in fade-in">
                                    ✓ All changes saved at {lastSaved}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Pagination Controls */}
                    {totalItems > 0 && (
                        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm animate-in fade-in duration-300">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                <span>Showing</span>
                                <select
                                    value={itemsPerPage}
                                    onChange={(e) => {
                                        setItemsPerPage(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700 dark:text-slate-300 font-bold"
                                >
                                    <option value={5}>5</option>
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                </select>
                                <span>entries of <b>{totalItems}</b> total items</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                                <button
                                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                    disabled={currentPage === 1}
                                    className="p-2 rounded-xl border border-slate-100 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
                                </button>

                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                                    if (totalPages > 6 && Math.abs(pageNum - currentPage) > 2 && pageNum !== 1 && pageNum !== totalPages) {
                                        if (pageNum === 2 || pageNum === totalPages - 1) {
                                            return <span key={pageNum} className="px-1 text-slate-400">...</span>;
                                        }
                                        return null;
                                    }

                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => setCurrentPage(pageNum)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                                                currentPage === pageNum
                                                    ? 'bg-indigo-600 text-white shadow-md'
                                                    : 'border border-slate-100 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900'
                                            }`}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}

                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                                    disabled={currentPage === totalPages}
                                    className="p-2 rounded-xl border border-slate-100 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
        )}

            {/* ─ ACTION HISTORY & STOCK MOVEMENT TAB ─ */}
            {inventorySubTab === 'history' && (
                <RetailStockActionHistory
                    institutionId={institutionId}
                    inventoryItems={items}
                    stores={effectiveStores}
                    currentUser={currentInstitution}
                    selectedItemId={historySubTabInitialItemId}
                    onClearSelectedItem={() => setHistorySubTabInitialItemId(null)}
                    onInventoryUpdated={fetchInventory}
                />
            )}

            {/* Redesigned Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <div className="bg-white dark:bg-slate-800 rounded-t-3xl sm:rounded-2xl w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl animate-in fade-in slide-in-from-bottom-4 sm:zoom-in duration-300">
                        <div className="px-5 py-4 sticky top-0 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md z-10 flex justify-between items-center border-b border-slate-100 dark:border-slate-700">
                            <div>
                                <h3 className="text-lg font-black uppercase tracking-tight">{editingItem ? 'Edit Item' : 'Add Item'}</h3>
                                <p className="text-indigo-600 text-[10px] font-black uppercase tracking-widest mt-0.5">{isEducation ? 'School Inventory' : 'Product Catalog'}</p>
                            </div>
                            <button onClick={() => setIsAddModalOpen(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-all">
                                <X className="w-5 h-5 text-slate-400" />
                            </button>
                        </div>

                        <form 
                            onSubmit={handleSave} 
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
                                    e.preventDefault();
                                }
                            }}
                            className="p-5 space-y-6"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                {/* Left Side: 5-Photo Gallery Manager */}
                                <div className="space-y-3">
                                    {(() => {
                                        const gallery = getItemGallery(formData);
                                        return (
                                            <>
                                                <div className="flex items-center justify-between">
                                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                                        <ImageIcon className="w-3.5 h-3.5" /> Product Photos ({gallery.length}/5)
                                                    </label>
                                                    {gallery.length < 5 && (
                                                        <label className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase cursor-pointer inline-flex items-center gap-1">
                                                            <Upload className="w-3 h-3" /> {isUploading ? 'Uploading...' : 'Add Photos'}
                                                            <input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" disabled={isUploading} />
                                                        </label>
                                                    )}
                                                </div>

                                                {/* Main Cover Preview */}
                                                <div className="aspect-video sm:aspect-square bg-slate-50 dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 relative group overflow-hidden flex flex-col items-center justify-center">
                                                    {gallery[0] ? (
                                                        <>
                                                            <img loading="lazy" src={gallery[0]} alt="Main cover" className="w-full h-full object-cover" />
                                                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-black uppercase shadow">
                                                                ★ Main Cover
                                                            </span>
                                                            <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                                                                <label className="px-2.5 py-1.5 bg-white/95 hover:bg-white text-slate-800 rounded-xl text-[10px] font-black uppercase shadow cursor-pointer">
                                                                    Replace
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*"
                                                                        onChange={async (ev) => {
                                                                            const f = ev.target.files?.[0];
                                                                            ev.target.value = '';
                                                                            if (!f) return;
                                                                            setIsUploading(true);
                                                                            try {
                                                                                let url = '';
                                                                                try {
                                                                                    const res = await apiService.uploadToGoogleDrive(f, 'Retail_Inventory', { institutionId });
                                                                                    if (res.success && res.fileUrl) url = res.fileUrl;
                                                                                } catch {}
                                                                                if (!url) {
                                                                                    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
                                                                                    url = (await apiService.uploadFile('eduai', `retail-inventory/${institutionId}/${Date.now()}.${ext}`, f, f.type || 'image/jpeg')) || '';
                                                                                }
                                                                                if (url) {
                                                                                    const next = [...gallery];
                                                                                    next[0] = url;
                                                                                    setFormGallery(next);
                                                                                }
                                                                            } finally {
                                                                                setIsUploading(false);
                                                                            }
                                                                        }}
                                                                        className="hidden"
                                                                        disabled={isUploading}
                                                                    />
                                                                </label>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setFormGallery(gallery.slice(1))}
                                                                    className="p-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow"
                                                                    title="Remove main photo"
                                                                >
                                                                    <Trash className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <label className="w-full h-full flex flex-col items-center justify-center text-center p-6 cursor-pointer">
                                                            <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow">
                                                                {isUploading ? <div className="w-6 h-6 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" /> : <Upload className="w-7 h-7 text-indigo-400" />}
                                                            </div>
                                                            <p className="text-xs font-black text-slate-700 dark:text-white mb-1">Upload up to 5 photos</p>
                                                            <p className="text-[10px] text-slate-400">Front, back, side, box &amp; color variants (PNG/JPG)</p>
                                                            <input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" disabled={isUploading} />
                                                        </label>
                                                    )}
                                                </div>

                                                {/* 5-Slot Thumbnail Strip */}
                                                <div className="grid grid-cols-5 gap-2">
                                                    {[0, 1, 2, 3, 4].map(slotIdx => {
                                                        const url = gallery[slotIdx];
                                                        return url ? (
                                                            <div key={slotIdx} className={`relative aspect-square rounded-xl overflow-hidden border-2 group ${slotIdx === 0 ? 'border-indigo-600' : 'border-slate-200 dark:border-slate-700'}`}>
                                                                <img src={url} alt={`Photo ${slotIdx + 1}`} className="w-full h-full object-cover" />
                                                                {slotIdx > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            const reordered = [url, ...gallery.filter((_, i) => i !== slotIdx)];
                                                                            setFormGallery(reordered);
                                                                        }}
                                                                        title="Set as Main Cover"
                                                                        className="absolute bottom-0.5 left-0.5 px-1 py-0.5 rounded bg-black/70 text-white text-[8px] font-black opacity-0 group-hover:opacity-100 transition"
                                                                    >
                                                                        ★ Main
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setFormGallery(gallery.filter((_, i) => i !== slotIdx))}
                                                                    title="Remove photo"
                                                                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center text-[9px] font-black shadow"
                                                                >
                                                                    ×
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <label key={slotIdx} className="aspect-square rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center text-slate-400 hover:border-indigo-500 hover:text-indigo-600 cursor-pointer transition">
                                                                <Plus className="w-3.5 h-3.5" />
                                                                <span className="text-[8px] font-bold mt-0.5">{slotIdx + 1}</span>
                                                                <input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" disabled={isUploading} />
                                                            </label>
                                                        );
                                                    })}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={handleGenerateSingleAiImage}
                                                    disabled={isGeneratingAiImage || isUploading}
                                                    className="w-full py-2.5 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
                                                >
                                                    <Sparkles className="w-3.5 h-3.5" />
                                                    {isGeneratingAiImage ? 'Generating AI Photo...' : 'Generate AI Studio Photo'}
                                                </button>
                                            </>
                                        );
                                    })()}
                                </div>

                                {/* Right Side: Details */}
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Item Name</label>
                                        <input
                                            required
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-indigo-500 outline-none placeholder:text-slate-300"
                                            placeholder={isBoutique ? 'e.g. Silk Wrap Dress (Emerald)' : 'e.g. Exercise Books (Ruled)'}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Category</label>
                                            <select
                                                value={formData.category}
                                                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                            >
                                                {Array.from(new Set([...categories, 'Smartphones', 'Phones & Tablets', 'Electronics'])).map(cat => (
                                                    <option key={cat} value={cat}>{cat}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Unit</label>
                                            <input
                                                type="text"
                                                value={formData.unit}
                                                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                                                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                                placeholder="pcs, reams, etc."
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Sub-Category / Tier</label>
                                            <input
                                                type="text"
                                                list="retail-subcategory-presets"
                                                value={(formData as any).subCategory || (formData as any).metadata?.subCategory || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    subCategory: e.target.value,
                                                    metadata: { ...((formData as any).metadata || {}), subCategory: e.target.value }
                                                } as any)}
                                                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                                placeholder="e.g. Flagship, Mid-Range, Budget Value"
                                            />
                                            <datalist id="retail-subcategory-presets">
                                                <option value="Flagship" />
                                                <option value="Foldable" />
                                                <option value="Upper Mid-Range" />
                                                <option value="Mid-Range" />
                                                <option value="Gaming / Performance" />
                                                <option value="Budget Value" />
                                            </datalist>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Brand</label>
                                            <input
                                                type="text"
                                                value={(formData as any).brand || (formData as any).metadata?.brand || ''}
                                                onChange={(e) => setFormData({
                                                    ...formData,
                                                    brand: e.target.value,
                                                    metadata: { ...((formData as any).metadata || {}), brand: e.target.value }
                                                } as any)}
                                                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                                placeholder="e.g. Samsung, Apple, Xiaomi, Tecno"
                                            />
                                        </div>
                                    </div>

                                    {(/phone|mobile|tablet|electronics/i.test(String(formData.category || '')) || Boolean((formData as any).metadata?.specs)) && (
                                        <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/40 rounded-2xl space-y-2.5">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Device Specifications (Marketplace Search)</p>
                                            <div className="grid grid-cols-3 gap-2">
                                                <input
                                                    type="text"
                                                    placeholder="RAM (e.g. 12GB)"
                                                    value={(formData as any).metadata?.specs?.ramGb || ''}
                                                    onChange={(e) => setFormData({
                                                        ...formData,
                                                        metadata: { ...((formData as any).metadata || {}), specs: { ...((formData as any).metadata?.specs || {}), ramGb: e.target.value } }
                                                    } as any)}
                                                    className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold outline-none border border-slate-200/70 dark:border-slate-800"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Storage (e.g. 256GB)"
                                                    value={(formData as any).metadata?.specs?.storageGb || ''}
                                                    onChange={(e) => setFormData({
                                                        ...formData,
                                                        metadata: { ...((formData as any).metadata || {}), specs: { ...((formData as any).metadata?.specs || {}), storageGb: e.target.value } }
                                                    } as any)}
                                                    className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold outline-none border border-slate-200/70 dark:border-slate-800"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Battery (e.g. 5200mAh)"
                                                    value={(formData as any).metadata?.specs?.batteryMah || ''}
                                                    onChange={(e) => setFormData({
                                                        ...formData,
                                                        metadata: { ...((formData as any).metadata || {}), specs: { ...((formData as any).metadata?.specs || {}), batteryMah: e.target.value } }
                                                    } as any)}
                                                    className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold outline-none border border-slate-200/70 dark:border-slate-800"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <input
                                                    type="text"
                                                    placeholder="Processor / Chipset"
                                                    value={(formData as any).metadata?.specs?.processor || ''}
                                                    onChange={(e) => setFormData({
                                                        ...formData,
                                                        metadata: { ...((formData as any).metadata || {}), specs: { ...((formData as any).metadata?.specs || {}), processor: e.target.value } }
                                                    } as any)}
                                                    className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold outline-none border border-slate-200/70 dark:border-slate-800"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Camera (e.g. 50MP + 48MP)"
                                                    value={(formData as any).metadata?.specs?.rearCamera || ''}
                                                    onChange={(e) => setFormData({
                                                        ...formData,
                                                        metadata: { ...((formData as any).metadata || {}), specs: { ...((formData as any).metadata?.specs || {}), rearCamera: e.target.value } }
                                                    } as any)}
                                                    className="p-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold outline-none border border-slate-200/70 dark:border-slate-800"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {isBoutique && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Size / Variant</label>
                                                <input
                                                    type="text"
                                                    value={(formData as any).metadata?.size || ''}
                                                    onChange={(e) => setFormData({ ...formData, metadata: { ...((formData as any).metadata || {}), size: e.target.value } } as any)}
                                                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                                    placeholder="e.g. S, M, L, XL or 40"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Color / Style</label>
                                                <input
                                                    type="text"
                                                    value={(formData as any).metadata?.color || ''}
                                                    onChange={(e) => setFormData({ ...formData, metadata: { ...((formData as any).metadata || {}), color: e.target.value } } as any)}
                                                    className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none"
                                                    placeholder="e.g. Emerald / Gold"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Description</label>
                                        <textarea
                                            rows={3}
                                            value={formData.description}
                                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none resize-none placeholder:text-slate-300"
                                            placeholder="Notes about the item..."
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cost Price (KES)</label>
                                    <div className="relative">
                                        <Banknote className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-rose-400" />
                                        <input
                                            required
                                            type="number"
                                            value={formData.costPrice}
                                            onChange={(e) => setFormData({ ...formData, costPrice: Number(e.target.value) })}
                                            className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-rose-500"
                                        />
                                    </div>
                                </div>
                                {!isEducation && (
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Selling Price (KES)</label>
                                        <div className="relative">
                                            <Banknote className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />
                                            <input
                                                type="number"
                                                required={!isEducation}
                                                value={formData.srpPrice}
                                                onChange={(e) => setFormData({ ...formData, srpPrice: Number(e.target.value) })}
                                                className="w-full pl-9 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-indigo-500"
                                            />
                                        </div>
                                    </div>
                                )}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Stock Qty</label>
                                    <input
                                        type="number"
                                        value={formData.quantity}
                                        onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                                        className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Reorder Level</label>
                                    <input
                                        type="number"
                                        value={formData.reorderLevel}
                                        onChange={(e) => setFormData({ ...formData, reorderLevel: Number(e.target.value) })}
                                        className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">SKU / ID</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.sku}
                                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                                        className="w-full p-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-[10px] font-mono font-black placeholder:text-slate-300"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Barcode</label>
                                    <div className="relative">
                                        <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-indigo-400" />
                                        <input
                                            type="text"
                                            value={formData.barcode || ''}
                                            onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                                            className="w-full pl-8 pr-3 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-xl text-sm font-black focus:ring-2 focus:ring-indigo-500"
                                            placeholder="Scan barcode..."
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2 col-span-2 sm:col-span-1">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Marketplace Visibility</label>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, marketplaceEnabled: !formData.marketplaceEnabled })}
                                        className={`w-full py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${formData.marketplaceEnabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700'}`}
                                    >
                                        {formData.marketplaceEnabled ? '🌐 Public (Visible on Marketplace)' : '🔒 Private (Internal Only)'}
                                    </button>
                                </div>
                                {!isEducation && (
                                    <div className="space-y-2 col-span-2 sm:col-span-1">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">🚚 Pay on Delivery (POD)</label>
                                        <select
                                            value={((formData as any).metadata?.podMode as string) || 'store_default'}
                                            onChange={(e) => setFormData(prev => ({
                                                ...prev,
                                                metadata: {
                                                    ...((prev as any).metadata || {}),
                                                    podMode: e.target.value as 'store_default' | 'allow' | 'prepay_only'
                                                }
                                            }))}
                                            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-emerald-500"
                                        >
                                            <option value="store_default">Use Store Default Policy</option>
                                            <option value="allow">✓ Allow Pay on Delivery</option>
                                            <option value="prepay_only">🔒 Prepay Only (No POD)</option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            {/* Per-Product Discount Rate Controls (disabled by default — no automatic default discounts) */}
                            {!isEducation && (() => {
                                const dc = ((formData as any).metadata?.discountConfig || {}) as {
                                    enabled?: boolean;
                                    directPercent?: number;
                                    tier1MinQty?: number;
                                    tier1Percent?: number;
                                    tier2MinQty?: number;
                                    tier2Percent?: number;
                                };
                                const isEnabled = Boolean(dc.enabled);
                                const directPct = Number(dc.directPercent || 0);
                                const tier1MinQty = Number(dc.tier1MinQty || 10);
                                const tier1Pct = Number(dc.tier1Percent || 0);
                                const tier2MinQty = Number(dc.tier2MinQty || 50);
                                const tier2Pct = Number(dc.tier2Percent || 0);
                                const srp = Number(formData.srpPrice || 0);

                                const updateDiscount = (patch: Partial<typeof dc>) => {
                                    setFormData(prev => ({
                                        ...prev,
                                        metadata: {
                                            ...((prev as any).metadata || {}),
                                            discountConfig: {
                                                enabled: isEnabled,
                                                directPercent: directPct,
                                                tier1MinQty,
                                                tier1Percent: tier1Pct,
                                                tier2MinQty,
                                                tier2Percent: tier2Pct,
                                                ...patch,
                                            }
                                        }
                                    }));
                                };

                                return (
                                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <label className="text-[10px] font-black uppercase tracking-widest text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                                                    🏷️ Product Discount Rate
                                                </label>
                                                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                                                    Off by default. Enable to set custom discount or bulk rates for this item only.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => updateDiscount({ enabled: !isEnabled })}
                                                className={`px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all shrink-0 ${
                                                    isEnabled
                                                        ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                {isEnabled ? '✓ Discount Enabled' : 'No Discount'}
                                            </button>
                                        </div>

                                        {isEnabled && (
                                            <div className="p-4 rounded-2xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/40 space-y-3">
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                                                            Single Unit Discount (%)
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={90}
                                                            step="0.5"
                                                            value={directPct}
                                                            onChange={e => updateDiscount({ directPercent: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })}
                                                            placeholder="0"
                                                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 rounded-xl text-xs font-black"
                                                        />
                                                        {srp > 0 && directPct > 0 && (
                                                            <p className="text-[10px] font-bold text-orange-600">
                                                                → KES {Math.round(srp * (1 - directPct / 100)).toLocaleString()} / unit
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                                                            Bulk Tier 1 (Qty &amp; %)
                                                        </label>
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <input
                                                                type="number"
                                                                min={2}
                                                                value={tier1MinQty}
                                                                onChange={e => updateDiscount({ tier1MinQty: Math.max(2, Number(e.target.value) || 2) })}
                                                                placeholder="Qty"
                                                                title="Minimum units for Tier 1"
                                                                className="w-full px-2.5 py-2.5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 rounded-xl text-xs font-black"
                                                            />
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={90}
                                                                step="0.5"
                                                                value={tier1Pct}
                                                                onChange={e => updateDiscount({ tier1Percent: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })}
                                                                placeholder="%"
                                                                title="Discount % for Tier 1"
                                                                className="w-full px-2.5 py-2.5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 rounded-xl text-xs font-black"
                                                            />
                                                        </div>
                                                        {srp > 0 && tier1Pct > 0 && (
                                                            <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                                                {tier1MinQty}+ units → KES {Math.round(srp * (1 - tier1Pct / 100)).toLocaleString()} (-{tier1Pct}%)
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1">
                                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">
                                                            Bulk Tier 2 (Qty &amp; %)
                                                        </label>
                                                        <div className="grid grid-cols-2 gap-1.5">
                                                            <input
                                                                type="number"
                                                                min={2}
                                                                value={tier2MinQty}
                                                                onChange={e => updateDiscount({ tier2MinQty: Math.max(2, Number(e.target.value) || 2) })}
                                                                placeholder="Qty"
                                                                title="Minimum units for Tier 2"
                                                                className="w-full px-2.5 py-2.5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 rounded-xl text-xs font-black"
                                                            />
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={90}
                                                                step="0.5"
                                                                value={tier2Pct}
                                                                onChange={e => updateDiscount({ tier2Percent: Math.max(0, Math.min(90, Number(e.target.value) || 0)) })}
                                                                placeholder="%"
                                                                title="Discount % for Tier 2"
                                                                className="w-full px-2.5 py-2.5 bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 rounded-xl text-xs font-black"
                                                            />
                                                        </div>
                                                        {srp > 0 && tier2Pct > 0 && (
                                                            <p className="text-[10px] font-bold text-emerald-600">
                                                                {tier2MinQty}+ units → KES {Math.round(srp * (1 - tier2Pct / 100)).toLocaleString()} (-{tier2Pct}%)
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* 📱 Device & Camera Technical Specifications Editor (for Phones / Electronics) */}
                            {!isEducation && (() => {
                                const specs = ((formData as any).metadata?.specs || {}) as Record<string, string>;
                                const hasAnySpec = Object.values(specs).some(v => Boolean(String(v || '').trim()));
                                const isTechCat = /phone|mobile|tablet|laptop|computer|electronic|gadget/i.test(String(formData.category || ''));
                                const updateSpec = (key: string, val: string) => {
                                    setFormData(prev => ({
                                        ...prev,
                                        metadata: {
                                            ...((prev as any).metadata || {}),
                                            specs: {
                                                ...(((prev as any).metadata?.specs) || {}),
                                                [key]: val
                                            }
                                        }
                                    }));
                                };
                                return (
                                    <details open={hasAnySpec || isTechCat} className="pt-4 border-t border-slate-100 dark:border-slate-700 group">
                                        <summary className="cursor-pointer list-none flex items-center justify-between gap-2 select-none">
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                                                    📱 Device &amp; Camera Specifications
                                                </span>
                                                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                                                    Auto-filled from Excel phone sheets and displayed on Marketplace spec cards &amp; AI comparisons.
                                                </p>
                                            </div>
                                            <span className="text-[10px] font-black uppercase text-slate-400 group-open:rotate-180 transition-transform">▼</span>
                                        </summary>
                                        <div className="mt-3 p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Rear Camera System</label>
                                                <input
                                                    type="text"
                                                    value={specs.rearCamera || ''}
                                                    onChange={e => updateSpec('rearCamera', e.target.value)}
                                                    placeholder="e.g. 200MP Main + 50MP UW + 50MP 5x"
                                                    className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Front Camera</label>
                                                <input
                                                    type="text"
                                                    value={specs.frontCamera || ''}
                                                    onChange={e => updateSpec('frontCamera', e.target.value)}
                                                    placeholder="e.g. 32MP Wide / 18MP Center Stage"
                                                    className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Display Size &amp; Panel</label>
                                                <div className="grid grid-cols-3 gap-1.5 mt-1">
                                                    <input
                                                        type="text"
                                                        value={specs.displaySize || ''}
                                                        onChange={e => updateSpec('displaySize', e.target.value)}
                                                        placeholder='6.90"'
                                                        className="col-span-1 px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={specs.displayPanel || ''}
                                                        onChange={e => updateSpec('displayPanel', e.target.value)}
                                                        placeholder="LTPO OLED, 120Hz"
                                                        className="col-span-2 px-2.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Processor / Chipset</label>
                                                <input
                                                    type="text"
                                                    value={specs.processor || ''}
                                                    onChange={e => updateSpec('processor', e.target.value)}
                                                    placeholder="e.g. Snapdragon 8 Elite Gen 5"
                                                    className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">RAM</label>
                                                    <input
                                                        type="text"
                                                        value={specs.ramGb || ''}
                                                        onChange={e => updateSpec('ramGb', e.target.value)}
                                                        placeholder="e.g. 16GB"
                                                        className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Storage</label>
                                                    <input
                                                        type="text"
                                                        value={specs.storageGb || ''}
                                                        onChange={e => updateSpec('storageGb', e.target.value)}
                                                        placeholder="e.g. 512GB / 1TB"
                                                        className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Battery</label>
                                                    <input
                                                        type="text"
                                                        value={specs.batteryMah || ''}
                                                        onChange={e => updateSpec('batteryMah', e.target.value)}
                                                        placeholder="e.g. 5,200 mAh"
                                                        className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Fast Charging</label>
                                                    <input
                                                        type="text"
                                                        value={specs.fastChargingW || ''}
                                                        onChange={e => updateSpec('fastChargingW', e.target.value)}
                                                        placeholder="e.g. 60W"
                                                        className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                    />
                                                </div>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-500">Operating System</label>
                                                <input
                                                    type="text"
                                                    value={specs.os || ''}
                                                    onChange={e => updateSpec('os', e.target.value)}
                                                    placeholder="e.g. Android 16 (One UI 9) / iOS 27"
                                                    className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                                                />
                                            </div>
                                        </div>
                                    </details>
                                );
                            })()}

                            {/* Procurement Account Section */}
                            <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                                <label className="text-[10px] font-black uppercase tracking-widest text-amber-500 flex items-center gap-1.5 mb-3">
                                    💰 Procurement Account
                                    <span className="text-[9px] font-medium text-slate-400 normal-case tracking-normal">(Budget used to fund this item)</span>
                                </label>
                                <select
                                    value={formData.procurementAccountId || ''}
                                    onChange={(e) => {
                                        const selected = voteHeads.find(v => v.id === e.target.value);
                                        setFormData({
                                            ...formData,
                                            procurementAccountId: e.target.value || undefined,
                                            procurementAccountName: selected?.name || undefined
                                        });
                                    }}
                                    className="w-full p-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-bold text-amber-800 dark:text-amber-300 focus:ring-2 focus:ring-amber-400 outline-none"
                                >
                                    <option value="">— No Account / Not Assigned —</option>
                                    {voteHeads.map(vh => (
                                        <option key={vh.id} value={vh.id}>
                                            {vh.name} {vh.allocatedAmount ? `(Allocated: KES ${vh.allocatedAmount.toLocaleString()})` : ''}
                                        </option>
                                    ))}
                                </select>
                                {formData.procurementAccountName && (
                                    <p className="mt-2 text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                        ✔ Linked to <strong>{formData.procurementAccountName}</strong>
                                    </p>
                                )}
                                {voteHeads.length === 0 && (
                                    <p className="mt-2 text-[10px] text-slate-400 italic">No finance accounts configured. Set up Vote Heads in the Finance module first.</p>
                                )}
                            </div>

                            {/* Store / Location Section */}
                            <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                                <label className="text-[10px] font-black uppercase tracking-widest text-indigo-500 flex items-center gap-1.5 mb-3">
                                    🏢 Store / Location
                                    <span className="text-[9px] font-medium text-slate-400 normal-case tracking-normal">(Physical store where this item is kept)</span>
                                </label>
                                <select
                                    value={formData.storeId || ''}
                                    onChange={(e) => {
                                        const selectedStore = effectiveStores.find(s => s.id === e.target.value);
                                        setFormData({
                                            ...formData,
                                            storeId: e.target.value || undefined,
                                            storeName: selectedStore?.name || undefined
                                        });
                                    }}
                                    className="w-full p-3 bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold text-indigo-800 dark:text-indigo-300 focus:ring-2 focus:ring-indigo-450 outline-none"
                                >
                                    <option value="">— No Store / Not Assigned —</option>
                                    {effectiveStores.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.storeType?.replace('_', ' ')?.toUpperCase()})
                                        </option>
                                    ))}
                                </select>
                                {formData.storeName && (
                                    <p className="mt-2 text-[10px] text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                                        ✔ Kept in <strong>{formData.storeName}</strong>
                                    </p>
                                )}
                                {effectiveStores.length === 0 && (
                                    <p className="mt-2 text-[10px] text-slate-400 italic">No stores configured. Set up Stores first.</p>
                                )}
                            </div>

                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all border border-slate-200 dark:border-slate-700"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-[2] py-3 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    Save Item
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isImportModalOpen && (
                <SmartRetailInventoryImporterModal
                    onClose={() => setIsImportModalOpen(false)}
                    onImport={handleBulkImport}
                    institutionId={institutionId}
                />
            )}

            {(isPharmacyAddModalOpen || editingPharmacyDrug) && (
                <AddPharmacyInventoryModal 
                    institutionId={institutionId}
                    item={editingPharmacyDrug || undefined}
                    onClose={() => {
                        setIsPharmacyAddModalOpen(false);
                        setEditingPharmacyDrug(null);
                    }}
                    onAdd={async (drugData) => {
                        if (editingPharmacyDrug) {
                            await handleEditPharmacyDrug({ ...editingPharmacyDrug, ...drugData });
                        } else {
                            await handleAddPharmacyDrug(drugData);
                        }
                    }}
                />
            )}

            {isPharmacyImportModalOpen && (
                <SmartPharmacyInventoryImporterModal 
                    institutionId={institutionId}
                    onClose={() => setIsPharmacyImportModalOpen(false)}
                    onImport={handleImportPharmacyDrugs}
                />
            )}

            {/* Dynamic Interactive PDF Previewer Modal */}
            {isPdfModalOpen && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 md:p-10">
                    <div className="bg-white dark:bg-slate-900 rounded-[3.5rem] w-full max-w-7xl h-[85vh] overflow-hidden shadow-[0_0_120px_rgba(0,0,0,0.5)] border border-white/10 flex flex-col md:flex-row animate-in fade-in zoom-in duration-500">
                        
                        {/* Left Customization Bar */}
                        <div className="w-full md:w-[24rem] bg-slate-50 dark:bg-slate-900/50 p-8 border-r border-slate-100 dark:border-slate-800 flex flex-col justify-between overflow-y-auto">
                            <div className="space-y-8">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h3 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">Report Settings</h3>
                                        <p className="text-indigo-600 dark:text-indigo-400 text-[9px] font-black uppercase tracking-[0.2em] mt-1">Stock Customization 业务</p>
                                    </div>
                                    <button 
                                        onClick={handleClosePdfPreview}
                                        className="md:hidden p-3 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-all"
                                    >
                                        <X className="w-5 h-5 text-slate-400" />
                                    </button>
                                </div>

                                <div className="space-y-6">
                                    {/* Page Orientation */}
                                    <div className="space-y-2.5">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Page Orientation</label>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setPdfOrientation('portrait')}
                                                className={`p-4 rounded-2xl text-[10px] font-black uppercase tracking-wider border-2 transition-all flex flex-col items-center justify-center gap-2 ${pdfOrientation === 'portrait' ? 'bg-indigo-600/10 text-indigo-600 border-indigo-600' : 'bg-white dark:bg-slate-800 text-slate-400 border-transparent'}`}
                                            >
                                                <Layers className="w-4 h-4" />
                                                Portrait
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPdfOrientation('landscape')}
                                                className={`p-4 rounded-2xl text-[10px] font-black uppercase tracking-wider border-2 transition-all flex flex-col items-center justify-center gap-2 ${pdfOrientation === 'landscape' ? 'bg-indigo-600/10 text-indigo-600 border-indigo-600' : 'bg-white dark:bg-slate-800 text-slate-400 border-transparent'}`}
                                            >
                                                <Layers className="w-4 h-4 rotate-90" />
                                                Landscape
                                            </button>
                                        </div>
                                    </div>

                                    {/* Category Filter */}
                                    <div className="space-y-2.5">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Filter Stock Category</label>
                                        <select
                                            value={pdfCategoryFilter}
                                            onChange={(e) => setPdfCategoryFilter(e.target.value)}
                                            className="w-full p-4 bg-white dark:bg-slate-800 border-none rounded-2xl text-xs font-black focus:ring-2 focus:ring-indigo-500 outline-none uppercase tracking-wider shadow-sm"
                                        >
                                            <option value="all">All Categories</option>
                                            {categories.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Feature Toggles */}
                                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400">Column Options</label>
                                        
                                        {/* Cost Price */}
                                        <label className="flex items-center justify-between p-3.5 bg-white dark:bg-slate-800 rounded-2xl shadow-sm cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Include Cost Prices</span>
                                            <input
                                                type="checkbox"
                                                checked={pdfIncludeCostPrice}
                                                onChange={(e) => setPdfIncludeCostPrice(e.target.checked)}
                                                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </label>

                                        {/* SKU Code */}
                                        <label className="flex items-center justify-between p-3.5 bg-white dark:bg-slate-800 rounded-2xl shadow-sm cursor-pointer hover:bg-slate-100/50 dark:hover:bg-slate-800/50 transition-colors">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Include SKU Codes</span>
                                            <input
                                                type="checkbox"
                                                checked={pdfIncludeSku}
                                                onChange={(e) => setPdfIncludeSku(e.target.checked)}
                                                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                            />
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800/80">
                                <a
                                    href={pdfPreviewUrl || '#'}
                                    download={`${(currentInstitution?.name || (isEducation ? 'School_Store' : 'Product_Catalog')).replace(/\s+/g, '_')}_Stock_Report.pdf`}
                                    onClick={(e) => {
                                        if (!pdfPreviewUrl) e.preventDefault();
                                    }}
                                    className="w-full py-4 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:scale-[1.02] hover:bg-indigo-700 active:scale-98 transition-all flex items-center justify-center gap-2.5"
                                >
                                    <Upload className="w-4 h-4 rotate-180" />
                                    Download PDF Report
                                </a>

                                <button
                                    type="button"
                                    onClick={() => {
                                        const iframe = document.getElementById('pdf-preview-iframe') as HTMLIFrameElement;
                                        if (iframe) {
                                            iframe.contentWindow?.print();
                                        } else {
                                            alert('Iframe print handler not loaded yet.');
                                        }
                                    }}
                                    className="w-full py-4 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-98 transition-all flex items-center justify-center gap-2.5"
                                >
                                    <Layers className="w-4 h-4" />
                                    Print Report Sheet
                                </button>

                                <button
                                    type="button"
                                    onClick={handleClosePdfPreview}
                                    className="w-full py-4 bg-transparent text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center"
                                >
                                    Close Preview
                                </button>
                            </div>
                        </div>

                        {/* Right Preview Viewport */}
                        <div className="flex-1 bg-slate-900 p-8 flex flex-col relative">
                            <div className="hidden md:flex justify-between items-center mb-6">
                                <span className="px-4 py-1.5 bg-slate-800/80 text-slate-400 rounded-full text-[9px] font-black uppercase tracking-widest border border-slate-700">
                                    Interactive Live Stage
                                </span>
                                <button 
                                    onClick={handleClosePdfPreview}
                                    className="p-3 bg-slate-800 hover:bg-slate-700 rounded-full transition-all active:scale-90"
                                >
                                    <X className="w-5 h-5 text-white" />
                                </button>
                            </div>

                            <div className="flex-1 bg-slate-950/40 rounded-[2rem] border border-slate-800 overflow-hidden relative shadow-inner">
                                {isGeneratingPdf ? (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center space-y-4 bg-slate-950/80 backdrop-blur-sm z-30">
                                        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                                        <p className="text-[9px] font-black uppercase tracking-[0.4em] text-slate-400 animate-pulse">
                                            Generating Live Valuation Report...
                                        </p>
                                    </div>
                                ) : null}

                                {pdfPreviewUrl ? (
                                    <PdfViewer
                                        id="pdf-preview-iframe"
                                        src={pdfPreviewUrl}
                                        className="w-full h-full border-none"
                                        title="Inventory Valuation Report Live Preview"
                                    />
                                ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
                                        <Package className="w-16 h-16 text-slate-700 mb-4 animate-bounce" />
                                        <p className="text-xs font-black uppercase tracking-widest">Awaiting valuation manifest data...</p>
                                    </div>
                                )}
                            </div>
                        </div>

                    </div>
                </div>
            )}

            {/* ─ PER-ITEM ACTION HISTORY MODAL ─ */}
            {historyModalItem && (
                <ItemActionHistoryModal
                    item={historyModalItem}
                    institutionId={institutionId}
                    onClose={() => setHistoryModalItem(null)}
                    onItemUpdated={fetchInventory}
                />
            )}

            {/* ─ AI MARKETING KIT MODAL ─ */}
            {marketingProduct && (
                <RetailAiMarketingModal
                    product={marketingProduct}
                    storeName={currentInstitution?.name || 'Our Store'}
                    institutionId={institutionId}
                    onClose={() => setMarketingProduct(null)}
                />
            )}
        </div>
    );
}

