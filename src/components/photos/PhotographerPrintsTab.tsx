import React, { useCallback, useEffect, useState } from 'react';
import {
    Building2, CheckCircle2, Download, Frame, Image as ImageIcon, MessageSquare, Package,
    Plus, Printer, Send, Sparkles, Trash2, Truck, Upload, X, Zap
} from 'lucide-react';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import { apiService } from '../../services/apiService';
import type {
    Photographer, PhotoLabJob, PhotoOrder, PhotoPrintCategory, PhotoPrintFulfillmentStatus,
    PhotoPrintProduct, PhotoPrintStudio
} from '../../types';

interface Props {
    photographer: Photographer;
    onPhotographerUpdated?: (next: Photographer) => void;
    onOpenPrintStudioPortal?: () => void;
    onFlash: (type: 'ok' | 'err', text: string) => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const CATEGORY_LABELS: Record<PhotoPrintCategory, string> = {
    print: 'Photo Print',
    passport: 'Passport Set',
    frame: 'Framed Print',
    mount: 'Wall Mount',
    canvas: 'Wall Canvas',
    album: 'Photo Book / Album',
};

const STATUS_BADGES: Record<string, string> = {
    pending_payment: 'bg-amber-100 text-amber-800',
    paid: 'bg-blue-100 text-blue-800',
    printing: 'bg-indigo-100 text-indigo-800',
    ready: 'bg-emerald-100 text-emerald-800',
    dispatched: 'bg-cyan-100 text-cyan-800',
    delivered: 'bg-slate-200 text-slate-700',
    completed: 'bg-slate-200 text-slate-700',
};

const STATUS_FLOW: Array<{ key: PhotoPrintFulfillmentStatus; label: string }> = [
    { key: 'paid', label: 'Paid' },
    { key: 'printing', label: 'Printing' },
    { key: 'ready', label: 'Ready' },
    { key: 'dispatched', label: 'Dispatched' },
    { key: 'delivered', label: 'Delivered' },
];

export const PhotographerPrintsTab: React.FC<Props> = ({ photographer, onPhotographerUpdated, onOpenPrintStudioPortal, onFlash }) => {
    const [subTab, setSubTab] = useState<'orders' | 'catalog' | 'lab'>('orders');
    const [products, setProducts] = useState<PhotoPrintProduct[]>([]);
    const [orders, setOrders] = useState<PhotoOrder[]>([]);
    const [printStudios, setPrintStudios] = useState<PhotoPrintStudio[]>([]);
    const [labJobs, setLabJobs] = useState<PhotoLabJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [seeding, setSeeding] = useState(false);

    // Forward-to-Print-Studio & Direct Batch Submission state
    const [forwardOrder, setForwardOrder] = useState<PhotoOrder | null>(null);
    const [selectedStudioId, setSelectedStudioId] = useState<string>('');
    const [labUrgency, setLabUrgency] = useState<'standard' | 'express'>('standard');
    const [labFulfillment, setLabFulfillment] = useState<'pickup' | 'delivery'>('pickup');
    const [labDeliveryAddress, setLabDeliveryAddress] = useState('');
    const [labPaymentMethod, setLabPaymentMethod] = useState<'wallet' | 'pay_on_pickup'>('pay_on_pickup');
    const [labNotes, setLabNotes] = useState('');
    const [submittingLab, setSubmittingLab] = useState(false);
    const [batchFiles, setBatchFiles] = useState<Array<{ file: File; preview: string; rateId: string; quantity: number; finish: string; width?: number; height?: number }>>([]);

    // Delivery & bonus settings
    const [deliveryFee, setDeliveryFee] = useState<number>(photographer.printDeliveryFee ?? 250);
    const [freeSoftCopy, setFreeSoftCopy] = useState<boolean>(photographer.includeFreeSoftCopyWithPrint !== false);
    const [savingSettings, setSavingSettings] = useState(false);

    // Add/Edit product form
    const [showForm, setShowForm] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [category, setCategory] = useState<PhotoPrintCategory>('print');
    const [sizeLabel, setSizeLabel] = useState('');
    const [price, setPrice] = useState(200);
    const [description, setDescription] = useState('');
    const [savingProd, setSavingProd] = useState(false);
    const [sendingSmsId, setSendingSmsId] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [prods, ords, studios, jobs] = await Promise.all([
                photoMarketplaceService.listPrintProducts(photographer.id).catch(() => []),
                photoMarketplaceService.listPrintOrders(photographer.id).catch(() => []),
                photoMarketplaceService.listPrintStudios().catch(() => []),
                photoMarketplaceService.listLabJobsForPhotographer(photographer.id).catch(() => []),
            ]);
            setProducts(prods);
            setOrders(ords);
            setPrintStudios(studios);
            setLabJobs(jobs);
            if (!selectedStudioId && studios.length > 0) setSelectedStudioId(studios[0].id);
            if (ords.length === 0 && prods.length === 0 && jobs.length === 0) setSubTab('catalog');
        } finally {
            setLoading(false);
        }
    }, [photographer.id, selectedStudioId]);

    useEffect(() => { load(); }, [load]);

    const handleSeedDefaults = async () => {
        setSeeding(true);
        try {
            const seeded = await photoMarketplaceService.seedDefaultPrintCatalog(photographer.id);
            setProducts(seeded);
            onFlash('ok', `Loaded ${seeded.length} standard Kenyan print, passport & frame sizes! You can edit any price below.`);
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not load default sizes.');
        } finally {
            setSeeding(false);
        }
    };

    const handleSaveSettings = async () => {
        setSavingSettings(true);
        try {
            const updated = await photoMarketplaceService.savePrintSettings(photographer.id, deliveryFee, freeSoftCopy);
            onPhotographerUpdated?.(updated);
            onFlash('ok', 'Print delivery fee & soft-copy bonus settings saved.');
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to save print settings.');
        } finally {
            setSavingSettings(false);
        }
    };

    const openEdit = (p?: PhotoPrintProduct) => {
        if (p) {
            setEditId(p.id);
            setName(p.name);
            setCategory(p.category);
            setSizeLabel(p.sizeLabel);
            setPrice(p.price);
            setDescription(p.description || '');
        } else {
            setEditId(null);
            setName('');
            setCategory('print');
            setSizeLabel('');
            setPrice(200);
            setDescription('');
        }
        setShowForm(true);
    };

    const handleSaveProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim() || !sizeLabel.trim()) return;
        setSavingProd(true);
        try {
            await photoMarketplaceService.savePrintProduct({
                id: editId || undefined,
                photographerId: photographer.id,
                name: name.trim(),
                category,
                sizeLabel: sizeLabel.trim(),
                price: Number(price) || 0,
                description: description.trim() || null,
                isActive: true,
            });
            setShowForm(false);
            onFlash('ok', editId ? 'Print item updated.' : 'Print item added to your price list.');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save print item.');
        } finally {
            setSavingProd(false);
        }
    };

    const handleToggleActive = async (p: PhotoPrintProduct) => {
        try {
            await photoMarketplaceService.savePrintProduct({ ...p, isActive: !p.isActive });
            setProducts(prev => prev.map(x => x.id === p.id ? { ...x, isActive: !p.isActive } : x));
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to update status.');
        }
    };

    const handleDeleteProduct = async (p: PhotoPrintProduct) => {
        if (!window.confirm(`Remove "${p.name}" from your print price list?`)) return;
        try {
            await photoMarketplaceService.deletePrintProduct(p.id, photographer.id);
            setProducts(prev => prev.filter(x => x.id !== p.id));
            onFlash('ok', 'Print product removed.');
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to delete product.');
        }
    };

    const handleStatusChange = async (order: PhotoOrder, nextStatus: PhotoPrintFulfillmentStatus) => {
        try {
            await photoMarketplaceService.updatePrintOrderStatus(order.id, photographer.id, nextStatus);
            setOrders(prev => prev.map(o => o.id === order.id ? { ...o, fulfillmentStatus: nextStatus } : o));
            onFlash('ok', `Order ${order.orderRef} marked as ${nextStatus.toUpperCase()}.`);
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update order status.');
        }
    };

    const buildReadyMessage = (order: PhotoOrder) => {
        const studio = photographer.businessName || photographer.displayName;
        const summary = (order.printItems || []).map(i => `${i.quantity}x ${i.sizeLabel}`).join(', ') || 'your photo prints';
        const where = order.fulfillmentMethod === 'delivery'
            ? `is ready and being dispatched to ${order.deliveryAddress || 'your location'}`
            : `is ready for pickup at ${studio}${photographer.location ? ` (${photographer.location})` : ''}`;
        return `Hi ${order.buyerName || 'Client'}, your photo print order #${order.orderRef} (${summary}) ${where}. Call ${photographer.phoneNumber} for any help. Thank you!`;
    };

    const handleNotifySms = async (order: PhotoOrder) => {
        setSendingSmsId(order.id);
        try {
            const msg = buildReadyMessage(order);
            await apiService.sendSms(order.buyerPhone, msg);
            onFlash('ok', `Ready notification SMS sent to ${order.buyerPhone}.`);
        } catch (err: any) {
            onFlash('err', err?.message || 'SMS sending failed — use WhatsApp button instead.');
        } finally {
            setSendingSmsId(null);
        }
    };

    const openWhatsApp = (order: PhotoOrder) => {
        const digits = String(order.buyerPhone || '').replace(/\D/g, '');
        const phone = digits.startsWith('254') ? digits : digits.startsWith('0') ? `254${digits.slice(1)}` : digits;
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(buildReadyMessage(order))}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const selectedStudio = printStudios.find(s => s.id === selectedStudioId) || printStudios[0] || null;

    const handleBatchFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files || []);
        e.target.value = '';
        if (!picked.length) return;
        const defaultRate = selectedStudio?.rates?.[0];
        picked.forEach(file => {
            const preview = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                setBatchFiles(prev => [...prev, {
                    file,
                    preview,
                    rateId: defaultRate?.id || '',
                    quantity: 1,
                    finish: defaultRate?.finish || 'glossy',
                    width: img.naturalWidth,
                    height: img.naturalHeight,
                }]);
            };
            img.onerror = () => {
                setBatchFiles(prev => [...prev, {
                    file,
                    preview,
                    rateId: defaultRate?.id || '',
                    quantity: 1,
                    finish: defaultRate?.finish || 'glossy',
                }]);
            };
            img.src = preview;
        });
    };

    const handleSubmitDirectBatch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedStudio) {
            onFlash('err', 'Select a partner Print Studio first.');
            return;
        }
        if (batchFiles.length === 0) {
            onFlash('err', 'Add at least one full-resolution photo to submit.');
            return;
        }
        setSubmittingLab(true);
        try {
            const job = await photoMarketplaceService.submitLabJob({
                studioId: selectedStudio.id,
                photographerId: photographer.id,
                urgency: labUrgency,
                fulfillmentMethod: labFulfillment,
                deliveryAddress: labFulfillment === 'delivery' ? labDeliveryAddress : undefined,
                paymentMethod: labPaymentMethod,
                notes: labNotes,
                items: batchFiles.map(b => {
                    const rate = selectedStudio.rates?.find(r => r.id === b.rateId);
                    return {
                        file: b.file,
                        fileName: b.file.name,
                        rateId: rate?.id,
                        productName: rate?.name || 'Lab Print',
                        sizeLabel: rate?.sizeLabel || '5×7"',
                        finish: b.finish || rate?.finish || 'glossy',
                        quantity: b.quantity,
                        unitPrice: rate?.wholesalePrice || 60,
                    };
                }),
            });
            batchFiles.forEach(b => URL.revokeObjectURL(b.preview));
            setBatchFiles([]);
            setLabNotes('');
            onFlash('ok', `Submitted ${job.jobRef} to ${selectedStudio.studioName} (${fmt(job.grossAmount)}).`);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Failed to submit print batch.');
        } finally {
            setSubmittingLab(false);
        }
    };

    const handleForwardClientOrder = async () => {
        if (!forwardOrder || !selectedStudio) return;
        setSubmittingLab(true);
        try {
            const items = (forwardOrder.printItems || []).map(it => {
                // Best-effort match client sizeLabel to studio wholesale rate
                const match = selectedStudio.rates?.find(r =>
                    r.sizeLabel.toLowerCase().includes(it.sizeLabel.toLowerCase()) ||
                    it.sizeLabel.toLowerCase().includes(r.sizeLabel.toLowerCase()) ||
                    r.category === it.category
                );
                return {
                    photoId: it.photoId,
                    thumbUrl: it.thumbUrl || it.previewUrl || undefined,
                    fileName: it.caption || `order_${forwardOrder.orderRef}.jpg`,
                    rateId: match?.id,
                    productName: match?.name || it.productName,
                    sizeLabel: match?.sizeLabel || it.sizeLabel,
                    finish: match?.finish || 'glossy',
                    quantity: it.quantity,
                    unitPrice: match?.wholesalePrice ?? Math.round(it.unitPrice * 0.4),
                };
            });
            const job = await photoMarketplaceService.submitLabJob({
                studioId: selectedStudio.id,
                photographerId: photographer.id,
                sourceOrderId: forwardOrder.id,
                urgency: labUrgency,
                fulfillmentMethod: labFulfillment,
                deliveryAddress: labFulfillment === 'delivery' ? (labDeliveryAddress || forwardOrder.deliveryAddress || '') : undefined,
                paymentMethod: labPaymentMethod,
                notes: labNotes || `Client order ${forwardOrder.orderRef} (${forwardOrder.buyerName || forwardOrder.buyerPhone})`,
                items,
            });
            setForwardOrder(null);
            setLabNotes('');
            onFlash('ok', `Forwarded ${forwardOrder.orderRef} to ${selectedStudio.studioName} as Lab Job ${job.jobRef}!`);
            setSubTab('lab');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not forward order to Print Studio.');
        } finally {
            setSubmittingLab(false);
        }
    };

    const pendingPrintCount = orders.filter(o => o.status === 'paid' && o.fulfillmentStatus !== 'delivered' && o.fulfillmentStatus !== 'completed').length;

    if (loading) {
        return <div className="p-10 text-center text-sm font-bold text-slate-400">Loading Print Lab &amp; Fulfillment Queue...</div>;
    }

    return (
        <div className="space-y-6">
            {/* Sub-Tab Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2">
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => setSubTab('orders')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition ${
                            subTab === 'orders' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Printer className="w-4 h-4" />
                        Print Orders Queue
                        {pendingPrintCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-400 text-slate-950 font-black">{pendingPrintCount}</span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('catalog')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition ${
                            subTab === 'catalog' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Frame className="w-4 h-4" />
                        Print &amp; Frame Price List ({products.filter(p => p.isActive).length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('lab')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition ${
                            subTab === 'lab' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Building2 className="w-4 h-4" />
                        Submit to Print Studio ({labJobs.length})
                    </button>
                </div>
                {subTab === 'catalog' && (
                    <button
                        type="button"
                        onClick={() => openEdit()}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                    >
                        <Plus className="w-4 h-4" /> Add Print / Frame
                    </button>
                )}
            </div>

            {/* ============================================================== */}
            {/* SUB-TAB 1: PRINT ORDERS FULFILLMENT QUEUE                      */}
            {/* ============================================================== */}
            {subTab === 'orders' && (
                <div className="space-y-4">
                    {orders.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                                <Printer className="w-7 h-7" />
                            </div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white">No Physical Print or Frame Orders Yet</h3>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                Set up your 4×6, 5×7, Passport, and Frame prices in the <b>Print &amp; Frame Price List</b> tab. Clients viewing your event galleries will immediately be able to order prints &amp; frames alongside soft copies!
                            </p>
                            <button
                                type="button"
                                onClick={() => setSubTab('catalog')}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider"
                            >
                                Configure Print Price List →
                            </button>
                        </div>
                    ) : (
                        orders.map(order => (
                            <div key={order.id} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-black text-indigo-600">{order.orderRef}</span>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${STATUS_BADGES[order.fulfillmentStatus || 'paid'] || 'bg-slate-100 text-slate-700'}`}>
                                                {(order.fulfillmentStatus || 'paid').replace('_', ' ')}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                                                {order.fulfillmentMethod === 'delivery' ? '🚚 Delivery' : '🏪 Studio Pickup'}
                                            </span>
                                            {order.orderKind === 'mixed' && (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">Mixed Soft + Print</span>
                                            )}
                                        </div>
                                        <p className="text-sm font-black text-slate-900 dark:text-white mt-1">
                                            {order.buyerName || 'Client'} · <span className="font-mono text-xs text-slate-500">{order.buyerPhone}</span>
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {order.eventTitle ? `Event: ${order.eventTitle}` : ''}
                                            {order.fulfillmentMethod === 'delivery' && order.deliveryAddress ? ` · Deliver to: ${order.deliveryAddress}` : ''}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-lg font-black text-emerald-600">{fmt(order.grossAmount)}</p>
                                        <p className="text-[11px] text-slate-500">
                                            Your net: <b className="text-slate-800 dark:text-slate-200">{fmt(order.photographerEarning)}</b>
                                            {order.deliveryFee ? ` (incl. ${fmt(order.deliveryFee)} delivery)` : ''}
                                        </p>
                                    </div>
                                </div>

                                {/* Ordered Print Line Items with 1-click Lab Download */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {(order.printItems || []).map(item => (
                                        <div key={item.id} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                                            {item.thumbUrl || item.previewUrl ? (
                                                <img
                                                    src={item.thumbUrl || item.previewUrl || ''}
                                                    alt={item.caption || 'Print photo'}
                                                    className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                                />
                                            ) : (
                                                <div className="w-14 h-14 rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                                                    <ImageIcon className="w-5 h-5 text-slate-400" />
                                                </div>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                                                    {item.quantity}× {item.productName}
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    Size: <b>{item.sizeLabel}</b> · {fmt(item.lineTotal)}
                                                </p>
                                                <a
                                                    href={photoMarketplaceService.getLabDownloadUrl(item.photoId, photographer.id)}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-black text-indigo-600 hover:underline"
                                                >
                                                    <Download className="w-3.5 h-3.5" /> Download Clean Full-Res for Lab
                                                </a>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Fulfillment Status Pipeline + Client Notify */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {STATUS_FLOW.map(step => {
                                            const active = order.fulfillmentStatus === step.key;
                                            return (
                                                <button
                                                    key={step.key}
                                                    type="button"
                                                    onClick={() => handleStatusChange(order, step.key)}
                                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition ${
                                                        active
                                                            ? 'bg-indigo-600 text-white shadow-sm'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600'
                                                    }`}
                                                >
                                                    {active && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                                                    {step.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {printStudios.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => { setForwardOrder(order); setLabNotes(''); }}
                                                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black flex items-center gap-1.5"
                                            >
                                                <Building2 className="w-3.5 h-3.5" /> Send to Print Studio
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => openWhatsApp(order)}
                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1.5"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Client
                                        </button>
                                        <button
                                            type="button"
                                            disabled={sendingSmsId === order.id}
                                            onClick={() => handleNotifySms(order)}
                                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            <Send className="w-3.5 h-3.5" /> {sendingSmsId === order.id ? 'Sending...' : 'SMS Ready Alert'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* ============================================================== */}
            {/* SUB-TAB 2: PRINT & FRAME PRICE LIST + DELIVERY SETTINGS        */}
            {/* ============================================================== */}
            {subTab === 'catalog' && (
                <div className="space-y-6">
                    {/* Delivery & Free Soft Copy Settings */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                        <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-indigo-600" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">Delivery &amp; Bonus Settings</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Local Delivery Fee (KES)</span>
                                <input
                                    type="number"
                                    min={0}
                                    value={deliveryFee}
                                    onChange={e => setDeliveryFee(Number(e.target.value))}
                                    className="form-input w-full rounded-xl text-sm"
                                />
                                <span className="block text-[11px] text-slate-400">Charged only when client picks Home/Office Delivery (Pickup is KES 0).</span>
                            </label>
                            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={freeSoftCopy}
                                    onChange={e => setFreeSoftCopy(e.target.checked)}
                                    className="mt-1 rounded text-emerald-600"
                                />
                                <div>
                                    <span className="block text-xs font-black text-emerald-900 dark:text-emerald-200">Include Free HD Soft Copy with Prints</span>
                                    <span className="block text-[11px] text-emerald-700 dark:text-emerald-400">Boosts sales! Clients who order a print or frame automatically unlock the clean soft copy too.</span>
                                </div>
                            </label>
                            <button
                                type="button"
                                disabled={savingSettings}
                                onClick={handleSaveSettings}
                                className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                            >
                                {savingSettings ? 'Saving...' : 'Save Print Settings'}
                            </button>
                        </div>
                    </div>

                    {/* Add/Edit Print Product Form */}
                    {showForm && (
                        <form onSubmit={handleSaveProduct} className="bg-indigo-50/60 dark:bg-indigo-950/30 rounded-3xl border border-indigo-200 dark:border-indigo-900 p-5 space-y-4">
                            <div className="flex items-center justify-between">
                                <h4 className="text-sm font-black text-slate-900 dark:text-white">{editId ? 'Edit Print / Frame Item' : 'New Print / Frame Item'}</h4>
                                <button type="button" onClick={() => setShowForm(false)} className="text-xs font-bold text-slate-500 hover:text-slate-800">Cancel</button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Product Name *</span>
                                    <input type="text" required placeholder="e.g. 5×7&quot; Standard Print" value={name} onChange={e => setName(e.target.value)} className="form-input w-full rounded-xl text-sm" />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Category</span>
                                    <select value={category} onChange={e => setCategory(e.target.value as PhotoPrintCategory)} className="form-select w-full rounded-xl text-sm">
                                        {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                    </select>
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Size Label *</span>
                                    <input type="text" required placeholder="e.g. 5×7&quot;, A4 Frame" value={sizeLabel} onChange={e => setSizeLabel(e.target.value)} className="form-input w-full rounded-xl text-sm" />
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Price (KES) *</span>
                                    <input type="number" min={0} required value={price} onChange={e => setPrice(Number(e.target.value))} className="form-input w-full rounded-xl text-sm" />
                                </label>
                            </div>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Short Description (optional)</span>
                                <input type="text" placeholder="e.g. Printed on glossy photo paper & mounted in glass frame" value={description} onChange={e => setDescription(e.target.value)} className="form-input w-full rounded-xl text-sm" />
                            </label>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
                                <button type="submit" disabled={savingProd} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider">
                                    {savingProd ? 'Saving...' : editId ? 'Update Item' : 'Save Item'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Products Grid */}
                    {products.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-indigo-300 dark:border-indigo-800 p-10 text-center space-y-4">
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                                <Sparkles className="w-7 h-7" />
                            </div>
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Start Selling Prints, Passports &amp; Frames</h3>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                Load our ready-made Kenyan studio price list (4×6&quot;, 5×7&quot;, A4, Passport Set of 4, A4 Frame, A3 Wall Mount, A2 Canvas) in one click, then adjust any price to match your studio.
                            </p>
                            <div className="flex flex-wrap justify-center gap-3">
                                <button
                                    type="button"
                                    disabled={seeding}
                                    onClick={handleSeedDefaults}
                                    className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-500/20 disabled:opacity-50"
                                >
                                    {seeding ? 'Loading Sizes...' : '⚡ Load Standard Kenyan Sizes (1-Click)'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => openEdit()}
                                    className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-black uppercase tracking-wider"
                                >
                                    + Create Custom Item
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {products.map(p => (
                                <div key={p.id} className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 space-y-3 transition ${p.isActive ? 'border-slate-200 dark:border-slate-800' : 'border-dashed border-slate-300 opacity-60'}`}>
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                                                {CATEGORY_LABELS[p.category] || p.category} · {p.sizeLabel}
                                            </span>
                                            <h4 className="text-sm font-black text-slate-900 dark:text-white mt-1">{p.name}</h4>
                                        </div>
                                        <span className="text-base font-black text-emerald-600 shrink-0">{fmt(p.price)}</span>
                                    </div>
                                    {p.description && <p className="text-xs text-slate-500">{p.description}</p>}
                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                                            <input type="checkbox" checked={p.isActive} onChange={() => handleToggleActive(p)} className="rounded text-indigo-600" />
                                            {p.isActive ? 'Visible to buyers' : 'Hidden'}
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <button type="button" onClick={() => openEdit(p)} className="text-xs font-bold text-indigo-600 hover:underline">Edit</button>
                                            <button type="button" onClick={() => handleDeleteProduct(p)} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ============================================================== */}
            {/* SUB-TAB 3: SUBMIT TO PRINT STUDIO (PHOTO LAB) + JOB TRACKER    */}
            {/* ============================================================== */}
            {subTab === 'lab' && (
                <div className="space-y-6">
                    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-900 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-amber-600" /> Partner Print Studios (Photo Labs)
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                Upload uncompressed full-resolution photos directly to a partner lab for 4×6, 5×7, A4, Passports, Frames &amp; Wall Mounts — zero WhatsApp compression.
                            </p>
                        </div>
                        {onOpenPrintStudioPortal && (
                            <button
                                type="button"
                                onClick={onOpenPrintStudioPortal}
                                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-wider"
                            >
                                Own a Print Lab? Open Print Studio Portal →
                            </button>
                        )}
                    </div>

                    {printStudios.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-amber-300 p-10 text-center space-y-3">
                            <Building2 className="w-10 h-10 text-amber-500 mx-auto" />
                            <h4 className="text-sm font-black">No Partner Print Studios Registered Yet</h4>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                                Print Labs &amp; Framing Shops can register their wholesale rate cards in 1 minute and start receiving full-resolution print batches from photographers.
                            </p>
                            {onOpenPrintStudioPortal && (
                                <button type="button" onClick={onOpenPrintStudioPortal} className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase">
                                    Register First Print Studio →
                                </button>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={handleSubmitDirectBatch} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">1. Choose Partner Print Studio *</span>
                                    <select
                                        value={selectedStudio?.id || ''}
                                        onChange={e => setSelectedStudioId(e.target.value)}
                                        className="form-select w-full rounded-xl text-sm font-bold"
                                    >
                                        {printStudios.map(s => (
                                            <option key={s.id} value={s.id}>{s.studioName} — {s.town}{s.address ? ` (${s.address})` : ''}</option>
                                        ))}
                                    </select>
                                </label>
                                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                                    <p className="font-black text-slate-900 dark:text-white">{selectedStudio?.studioName}</p>
                                    <p className="text-slate-500">{selectedStudio?.town} · {selectedStudio?.phoneNumber} · {selectedStudio?.workingHours}</p>
                                    <p className="text-[11px] text-emerald-700 font-bold">
                                        Express Rush: +{fmt(selectedStudio?.expressFee || 0)} · Rider Dispatch: +{fmt(selectedStudio?.deliveryFee || 0)}
                                    </p>
                                </div>
                            </div>

                            {/* Wholesale Rates Preview */}
                            {selectedStudio?.rates && selectedStudio.rates.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {selectedStudio.rates.map(r => (
                                        <span key={r.id} className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                                            {r.sizeLabel} ({r.finish}): <b>{fmt(r.wholesalePrice)}</b>
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Upload Full-Res Photos */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">2. Add Full-Resolution Photos ({batchFiles.length})</span>
                                    <label className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase cursor-pointer inline-flex items-center gap-1.5">
                                        <Upload className="w-3.5 h-3.5" /> Select Photos
                                        <input type="file" multiple accept="image/*" onChange={handleBatchFilePick} className="hidden" />
                                    </label>
                                </div>

                                {batchFiles.length > 0 && (
                                    <div className="space-y-2.5">
                                        {batchFiles.map((bf, idx) => (
                                            <div key={idx} className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                                                <img src={bf.preview} alt={bf.file.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                                                <div className="min-w-[120px] flex-1">
                                                    <p className="text-xs font-black truncate">{bf.file.name}</p>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                        <span className="text-[10px] text-slate-400">
                                                            {(bf.file.size / (1024 * 1024)).toFixed(2)} MB
                                                            {bf.width && bf.height ? ` · ${bf.width}×${bf.height}px` : ''}
                                                        </span>
                                                        {bf.width && bf.height && (() => {
                                                            const rate = selectedStudio?.rates?.find(r => r.id === bf.rateId);
                                                            const label = `${rate?.sizeLabel || ''} ${rate?.category || ''}`.toLowerCase();
                                                            const isLarge = label.includes('a3') || label.includes('a2') || label.includes('canvas') || label.includes('mount');
                                                            const minPx = Math.min(bf.width, bf.height);
                                                            const maxPx = Math.max(bf.width, bf.height);
                                                            const lowRes = isLarge ? (maxPx < 2400 || minPx < 1600) : (maxPx < 1200 || minPx < 800);
                                                            return lowRes ? (
                                                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">
                                                                    ⚠️ Low-Res for {rate?.sizeLabel || 'Large Print'}
                                                                </span>
                                                            ) : (
                                                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black">
                                                                    ✓ Print-Sharp
                                                                </span>
                                                            );
                                                        })()}
                                                    </div>
                                                </div>
                                                <select
                                                    value={bf.rateId}
                                                    onChange={e => setBatchFiles(prev => prev.map((x, i) => i === idx ? { ...x, rateId: e.target.value } : x))}
                                                    className="form-select rounded-xl text-xs"
                                                >
                                                    {(selectedStudio?.rates || []).map(r => (
                                                        <option key={r.id} value={r.id}>{r.sizeLabel} {r.finish} — {fmt(r.wholesalePrice)}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={500}
                                                    value={bf.quantity}
                                                    onChange={e => setBatchFiles(prev => prev.map((x, i) => i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x))}
                                                    className="form-input w-20 rounded-xl text-xs text-center font-black"
                                                    title="Copies"
                                                />
                                                <button type="button" onClick={() => setBatchFiles(prev => prev.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-600">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Urgency, Delivery & Payment */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Turnaround</span>
                                    <select value={labUrgency} onChange={e => setLabUrgency(e.target.value as any)} className="form-select w-full rounded-xl text-xs font-bold">
                                        <option value="standard">Standard Turnaround (KES 0)</option>
                                        <option value="express">⚡ Express Rush (+{fmt(selectedStudio?.expressFee || 0)})</option>
                                    </select>
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Pickup / Dispatch</span>
                                    <select value={labFulfillment} onChange={e => setLabFulfillment(e.target.value as any)} className="form-select w-full rounded-xl text-xs font-bold">
                                        <option value="pickup">🏪 Pickup at Lab (KES 0)</option>
                                        <option value="delivery">🚚 Rider Dispatch (+{fmt(selectedStudio?.deliveryFee || 0)})</option>
                                    </select>
                                </label>
                                <label className="block space-y-1">
                                    <span className="text-[10px] font-black uppercase text-slate-500">Payment Method</span>
                                    <select value={labPaymentMethod} onChange={e => setLabPaymentMethod(e.target.value as any)} className="form-select w-full rounded-xl text-xs font-bold">
                                        <option value="pay_on_pickup">Pay Lab on Pickup / M-Pesa</option>
                                        <option value="wallet">Pay from Studio Wallet ({fmt(photographer.availableBalance)})</option>
                                    </select>
                                </label>
                            </div>

                            {labFulfillment === 'delivery' && (
                                <input
                                    required
                                    className="form-input w-full rounded-xl text-sm"
                                    placeholder="Delivery location / building for rider *"
                                    value={labDeliveryAddress}
                                    onChange={e => setLabDeliveryAddress(e.target.value)}
                                />
                            )}
                            <input
                                className="form-input w-full rounded-xl text-sm"
                                placeholder="Special lab instructions (e.g. Black glass frames, white border, color-correct skin tones)"
                                value={labNotes}
                                onChange={e => setLabNotes(e.target.value)}
                            />

                            <button
                                type="submit"
                                disabled={submittingLab || batchFiles.length === 0}
                                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-widest disabled:opacity-50"
                            >
                                {submittingLab ? 'Uploading Full-Res Batch to Lab...' : `Submit ${batchFiles.reduce((s, b) => s + b.quantity, 0)} Print(s) to ${selectedStudio?.studioName || 'Print Studio'}`}
                            </button>
                        </form>
                    )}

                    {/* Submitted Lab Jobs History */}
                    {labJobs.length > 0 && (
                        <div className="space-y-3">
                            <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">My Submitted Print Lab Jobs ({labJobs.length})</h4>
                            {labJobs.map(j => (
                                <div key={j.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs font-black text-indigo-600">{j.jobRef}</span>
                                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase">{j.status}</span>
                                            {j.urgency === 'express' && <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase"><Zap className="w-3 h-3 inline" /> Express</span>}
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${j.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                                                {j.paymentStatus}
                                            </span>
                                        </div>
                                        <p className="text-xs font-black mt-1">{j.studioName} ({j.studioTown})</p>
                                        <p className="text-[11px] text-slate-500">
                                            {j.items.map(i => `${i.quantity}× ${i.sizeLabel}`).join(', ')}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-black text-emerald-600">{fmt(j.grossAmount)}</p>
                                        <p className="text-[10px] text-slate-400">{j.studioPhone}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* FORWARD CLIENT PRINT ORDER TO PRINT STUDIO MODAL */}
            {forwardOrder && selectedStudio && (
                <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => !submittingLab && setForwardOrder(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">Forward Order {forwardOrder.orderRef} to Lab</h3>
                            <button onClick={() => setForwardOrder(null)}><X className="w-5 h-5" /></button>
                        </div>
                        <p className="text-xs text-slate-500">
                            The clean full-resolution originals for this client order will be sent straight to the selected Print Studio at wholesale lab rates.
                        </p>
                        <label className="block space-y-1">
                            <span className="text-[10px] font-black uppercase text-slate-500">Partner Print Studio</span>
                            <select value={selectedStudioId} onChange={e => setSelectedStudioId(e.target.value)} className="form-select w-full rounded-xl text-sm font-bold">
                                {printStudios.map(s => <option key={s.id} value={s.id}>{s.studioName} ({s.town})</option>)}
                            </select>
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-500">Turnaround</span>
                                <select value={labUrgency} onChange={e => setLabUrgency(e.target.value as any)} className="form-select w-full rounded-xl text-xs font-bold">
                                    <option value="standard">Standard</option>
                                    <option value="express">Express (+{fmt(selectedStudio.expressFee)})</option>
                                </select>
                            </label>
                            <label className="block space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-500">Payment</span>
                                <select value={labPaymentMethod} onChange={e => setLabPaymentMethod(e.target.value as any)} className="form-select w-full rounded-xl text-xs font-bold">
                                    <option value="pay_on_pickup">Pay on Pickup</option>
                                    <option value="wallet">Studio Wallet ({fmt(photographer.availableBalance)})</option>
                                </select>
                            </label>
                        </div>
                        <input
                            className="form-input w-full rounded-xl text-sm"
                            placeholder="Optional frame color / finish notes..."
                            value={labNotes}
                            onChange={e => setLabNotes(e.target.value)}
                        />
                        <button
                            type="button"
                            disabled={submittingLab}
                            onClick={handleForwardClientOrder}
                            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            {submittingLab ? 'Sending to Print Studio...' : `Send to ${selectedStudio.studioName}`}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
