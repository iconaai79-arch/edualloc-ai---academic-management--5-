import { apiService } from './apiService';
import { walletService } from './walletService';
import { faceSearchService } from './faceSearchService';
import type {
    ConvenienceFeeConfig, Photographer, PhotoBooking, PhotoBookingStatus, PhotoClient,
    PhotoEvent, PhotoItem, PhotoLabJob, PhotoLabJobItem, PhotoLabJobStatus,
    PhotoMarketplaceSettings, PhotoOrder, PhotoPricingMode,
    PhotoPrintFulfillmentStatus, PhotoPrintOrderItem, PhotoPrintProduct,
    PhotoPrintStudio, PhotoPrintStudioRate, PhotoPrintStudioWithdrawal,
    PhotoMcProfile, PhotoMcPackage, PhotoMcEarningRow, PhotoMcWithdrawal,
    PhotoServicePackage, PhotoWithdrawal
} from '../types';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const DEFAULT_PHOTO_SETTINGS: PhotoMarketplaceSettings = {
    isEnabled: true,
    commissionPct: 15,
    minWithdrawal: 200,
    payoutHoldHours: 24,
    downloadExpiryHours: 72,
    maxDownloadsPerPhoto: 5,
    watermarkText: 'EduAI Photos',
    requireIdVerification: true,
    storageQuotaGb: 50,
    retentionDays: 7,
    gracePeriodDays: 2,
    defaultPhotographerQuotaGb: 3,
    autoTierStorageEnabled: true,
    lowSalesQuotaGb: 1.5,
    proSalesQuotaGb: 6,
    vipSalesQuotaGb: 10,
    lowSalesThresholdKes: 2000,
    proSalesThresholdKes: 15000,
    vipSalesThresholdKes: 50000,
    smartHdCompression: true,
    bookingCommissionPct: 3,
    printCommissionPct: 5,
    labCommissionPct: 3,
};

export const resolveCommissionPct = (
    settings: Pick<PhotoMarketplaceSettings, 'commissionPct'>,
    photographer?: Pick<Photographer, 'commissionOverridePct'> | null,
    event?: Pick<PhotoEvent, 'commissionOverridePct'> | null
): number => {
    const pick = [event?.commissionOverridePct, photographer?.commissionOverridePct, settings.commissionPct]
        .find(v => typeof v === 'number' && isFinite(v as number) && (v as number) >= 0 && (v as number) <= 100);
    return typeof pick === 'number' ? pick : DEFAULT_PHOTO_SETTINGS.commissionPct;
};

export const splitSale = (grossAmount: number, commissionPct: number) => {
    const gross = round2(Math.max(0, grossAmount));
    const platformCommission = round2(gross * (commissionPct / 100));
    return { grossAmount: gross, platformCommission, photographerEarning: round2(gross - platformCommission) };
};

export const priceCart = (
    event: Pick<PhotoEvent, 'pricePerPhoto' | 'bundleSize' | 'bundlePrice' | 'fullAlbumPrice'>,
    photoCount: number,
    totalPhotosInEvent?: number
): { amount: number; mode: PhotoPricingMode } => {
    const n = Math.max(0, Math.floor(photoCount));
    const perPhoto = n * Number(event.pricePerPhoto || 0);
    let amount = perPhoto;
    let mode: PhotoPricingMode = 'per_photo';

    if (event.bundleSize && event.bundleSize > 1 && event.bundlePrice != null) {
        const blocks = Math.floor(n / event.bundleSize);
        const rest = n - blocks * event.bundleSize;
        const bundled = blocks * Number(event.bundlePrice) + rest * Number(event.pricePerPhoto || 0);
        if (blocks > 0 && bundled < amount) { amount = bundled; mode = 'bundle'; }
    }
    const isWholeAlbum = totalPhotosInEvent != null && totalPhotosInEvent > 0 && n >= totalPhotosInEvent;
    if (event.fullAlbumPrice != null && isWholeAlbum && Number(event.fullAlbumPrice) < amount) {
        amount = Number(event.fullAlbumPrice);
        mode = 'full_album';
    }
    return { amount: round2(amount), mode };
};

const mapSettings = (r: any): PhotoMarketplaceSettings => ({
    isEnabled: r.is_enabled !== false,
    commissionPct: Number(r.commission_pct ?? DEFAULT_PHOTO_SETTINGS.commissionPct),
    minWithdrawal: Number(r.min_withdrawal ?? DEFAULT_PHOTO_SETTINGS.minWithdrawal),
    payoutHoldHours: Number(r.payout_hold_hours ?? DEFAULT_PHOTO_SETTINGS.payoutHoldHours),
    downloadExpiryHours: Number(r.download_expiry_hours ?? DEFAULT_PHOTO_SETTINGS.downloadExpiryHours),
    maxDownloadsPerPhoto: Number(r.max_downloads_per_photo ?? DEFAULT_PHOTO_SETTINGS.maxDownloadsPerPhoto),
    watermarkText: r.watermark_text || DEFAULT_PHOTO_SETTINGS.watermarkText,
    requireIdVerification: r.require_id_verification !== false,
    storageQuotaGb: Number(r.storage_quota_gb ?? 50),
    retentionDays: Number(r.retention_days ?? 7),
    gracePeriodDays: Number(r.grace_period_days ?? 2),
    defaultPhotographerQuotaGb: Number(r.default_photographer_quota_gb ?? 3),
    autoTierStorageEnabled: r.auto_tier_storage_enabled !== false,
    lowSalesQuotaGb: Number(r.low_sales_quota_gb ?? 1.5),
    proSalesQuotaGb: Number(r.pro_sales_quota_gb ?? 6),
    vipSalesQuotaGb: Number(r.vip_sales_quota_gb ?? 10),
    lowSalesThresholdKes: Number(r.low_sales_threshold_kes ?? 2000),
    proSalesThresholdKes: Number(r.pro_sales_threshold_kes ?? 15000),
    vipSalesThresholdKes: Number(r.vip_sales_threshold_kes ?? 50000),
    smartHdCompression: r.smart_hd_compression !== false,
    bookingCommissionPct: Number(r.booking_commission_pct ?? 3),
    printCommissionPct: Number(r.print_commission_pct ?? 5),
    labCommissionPct: Number(r.lab_commission_pct ?? 3),
    updatedAt: r.updated_at,
});

const mapPhotographer = (r: any): Photographer => ({
    id: r.id,
    userId: r.user_id,
    displayName: r.display_name,
    businessName: r.business_name,
    phoneNumber: r.phone_number,
    email: r.email,
    mpesaPhoneNumber: r.mpesa_phone_number,
    idNumber: r.id_number,
    verificationStatus: r.verification_status,
    commissionOverridePct: r.commission_override_pct == null ? null : Number(r.commission_override_pct),
    storageQuotaOverrideGb: r.storage_quota_override_gb == null ? null : Number(r.storage_quota_override_gb),
    usedBytes: r.used_bytes == null ? undefined : Number(r.used_bytes),
    effectiveQuotaGb: r.effective_quota_gb == null ? undefined : Number(r.effective_quota_gb),
    storageTier: r.storage_tier || undefined,
    sales30d: r.sales_30d == null ? undefined : Number(r.sales_30d),
    availableBalance: Number(r.available_balance || 0),
    pendingBalance: Number(r.pending_balance || 0),
    totalEarned: Number(r.total_earned || 0),
    totalWithdrawn: Number(r.total_withdrawn || 0),
    studioSlug: r.studio_slug,
    bio: r.bio,
    location: r.location,
    logoUrl: r.logo_url,
    coverUrl: r.cover_url,
    letterheadUrl: r.letterhead_url,
    footerImageUrl: r.footer_image_url,
    footerNote: r.footer_note,
    accentColor: r.accent_color || '#4f46e5',
    instagramUrl: r.instagram_url,
    portfolioPhotos: Array.isArray(r.portfolio_photos) ? r.portfolio_photos : [],
    printDeliveryFee: Number(r.print_delivery_fee ?? 250),
    includeFreeSoftCopyWithPrint: r.include_free_soft_copy_with_print !== false,
    createdAt: r.created_at,
});

const mapEvent = (r: any): PhotoEvent => ({
    id: r.id,
    photographerId: r.photographer_id,
    title: r.title,
    eventType: r.event_type,
    description: r.description,
    eventDate: r.event_date,
    venue: r.venue,
    slug: r.slug,
    visibility: r.visibility,
    accessCode: r.access_code,
    status: r.status,
    pricePerPhoto: Number(r.price_per_photo || 0),
    bundleSize: r.bundle_size,
    bundlePrice: r.bundle_price == null ? null : Number(r.bundle_price),
    fullAlbumPrice: r.full_album_price == null ? null : Number(r.full_album_price),
    commissionOverridePct: r.commission_override_pct == null ? null : Number(r.commission_override_pct),
    coverPhotoUrl: r.cover_photo_url,
    institutionId: r.institution_id,
    originalsDeleteAfter: r.originals_delete_after || null,
    createdAt: r.created_at,
});

const mapPhoto = (r: any): PhotoItem => ({
    id: r.id,
    eventId: r.event_id,
    photographerId: r.photographer_id,
    album: r.album,
    caption: r.caption,
    previewUrl: r.preview_url,
    thumbUrl: r.thumb_url,
    originalPath: r.original_path,
    width: r.width,
    height: r.height,
    isHidden: !!r.is_hidden,
    createdAt: r.created_at,
});

const mapPrintProduct = (r: any): PhotoPrintProduct => ({
    id: r.id,
    photographerId: r.photographer_id,
    name: r.name,
    category: r.category || 'print',
    sizeLabel: r.size_label,
    price: Number(r.price || 0),
    description: r.description,
    isActive: r.is_active !== false,
    sortOrder: Number(r.sort_order || 0),
    createdAt: r.created_at,
});

const mapPrintOrderItem = (r: any): PhotoPrintOrderItem => ({
    id: r.id,
    orderId: r.order_id,
    photoId: r.photo_id,
    productId: r.product_id,
    productName: r.product_name,
    sizeLabel: r.size_label,
    category: r.category || 'print',
    quantity: Number(r.quantity || 1),
    unitPrice: Number(r.unit_price || 0),
    lineTotal: Number(r.line_total || 0),
    thumbUrl: r.thumb_url,
    previewUrl: r.preview_url,
    caption: r.caption,
    album: r.album,
});

const mapOrder = (r: any): PhotoOrder => ({
    id: r.id,
    orderRef: r.order_ref,
    eventId: r.event_id,
    eventTitle: r.event_title,
    photographerId: r.photographer_id,
    buyerPhone: r.buyer_phone,
    buyerName: r.buyer_name,
    pricingMode: r.pricing_mode,
    photoCount: r.photo_count,
    grossAmount: Number(r.gross_amount || 0),
    commissionPctApplied: Number(r.commission_pct_applied || 0),
    platformCommission: Number(r.platform_commission || 0),
    photographerEarning: Number(r.photographer_earning || 0),
    status: r.status,
    mpesaReceipt: r.mpesa_receipt,
    paidAt: r.paid_at,
    orderKind: r.order_kind || 'soft_copy',
    softCopyAmount: Number(r.soft_copy_amount || 0),
    printAmount: Number(r.print_amount || 0),
    deliveryFee: Number(r.delivery_fee || 0),
    fulfillmentMethod: r.fulfillment_method || 'digital',
    deliveryAddress: r.delivery_address,
    fulfillmentStatus: r.fulfillment_status || 'completed',
    fulfillmentNotes: r.fulfillment_notes,
    printItems: Array.isArray(r.print_items) ? r.print_items.map(mapPrintOrderItem) : undefined,
    createdAt: r.created_at,
});

const mapWithdrawal = (r: any): PhotoWithdrawal => ({
    id: r.id,
    photographerId: r.photographer_id,
    grossAmount: Number(r.gross_amount || 0),
    transferFee: Number(r.transfer_fee || 0),
    netAmount: Number(r.net_amount || 0),
    mpesaPhoneNumber: r.mpesa_phone_number,
    status: r.status,
    providerReference: r.provider_reference,
    failureReason: r.failure_reason,
    requestedAt: r.requested_at,
    processedAt: r.processed_at,
});

const callApi = async <T = any>(action: string, opts?: { method?: 'GET' | 'POST'; query?: Record<string, string>; body?: any }): Promise<T> => {
    const method = opts?.method || (opts?.body ? 'POST' : 'GET');
    const qs = new URLSearchParams({ action, ...(opts?.query || {}) }).toString();
    const token = await apiService.getAuthToken().catch(() => null);
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (method === 'POST') headers['Content-Type'] = 'application/json';
    const resp = await fetch(`/api/photo-marketplace?${qs}`, {
        method,
        headers,
        body: method === 'POST' ? JSON.stringify(opts?.body || {}) : undefined,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error || `Request failed (${resp.status})`);
    return data as T;
};

const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const res = String(reader.result || '');
            resolve(res.includes(',') ? res.split(',')[1] : res);
        };
        reader.onerror = () => reject(new Error('Failed to read photo file.'));
        reader.readAsDataURL(file);
    });

// Cached transparent watermark overlay (rendered once per watermark text, then stamped in <1ms per photo)
const WATERMARK_OVERLAY_SIZE = 1024;
let _wmOverlayCache: { key: string; canvas: HTMLCanvasElement } | null = null;

function getWatermarkOverlay(label: string, fontSize: number): HTMLCanvasElement | null {
    const clean = (label || DEFAULT_PHOTO_SETTINGS.watermarkText).trim();
    const bucketSize = Math.max(18, Math.round(fontSize / 6) * 6);
    const key = `${clean}::${bucketSize}`;
    if (_wmOverlayCache?.key === key) return _wmOverlayCache.canvas;

    const canvas = document.createElement('canvas');
    canvas.width = WATERMARK_OVERLAY_SIZE;
    canvas.height = WATERMARK_OVERLAY_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.translate(WATERMARK_OVERLAY_SIZE / 2, WATERMARK_OVERLAY_SIZE / 2);
    ctx.rotate(-Math.PI / 6);
    ctx.font = `700 ${bucketSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stepX = Math.max(220, bucketSize * (clean.length * 0.72));
    const stepY = Math.max(110, bucketSize * 3.2);
    for (let y = -WATERMARK_OVERLAY_SIZE; y <= WATERMARK_OVERLAY_SIZE; y += stepY) {
        for (let x = -WATERMARK_OVERLAY_SIZE; x <= WATERMARK_OVERLAY_SIZE; x += stepX) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillText(clean, x + 2, y + 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
            ctx.fillText(clean, x, y);
        }
    }
    _wmOverlayCache = { key, canvas };
    return canvas;
}

/** Decode image once via hardware-accelerated createImageBitmap (fallback to HTMLImageElement). */
async function decodeImageSource(file: File): Promise<{
    source: CanvasImageSource;
    width: number;
    height: number;
    cleanup: () => void;
}> {
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file);
            return {
                source: bitmap,
                width: bitmap.width || 1,
                height: bitmap.height || 1,
                cleanup: () => { try { bitmap.close(); } catch (_) {} },
            };
        } catch {
            // Fall through to HTMLImageElement for unsupported formats/devices
        }
    }
    const imgUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Could not read image file.'));
            el.src = imgUrl;
        });
        return {
            source: img,
            width: img.naturalWidth || 1,
            height: img.naturalHeight || 1,
            cleanup: () => URL.revokeObjectURL(imgUrl),
        };
    } catch (err) {
        URL.revokeObjectURL(imgUrl);
        throw err;
    }
}

// Serial background queue for AI face indexing so it never blocks or slows down uploads
let _faceIndexQueue: Promise<void> = Promise.resolve();
function enqueueBackgroundFaceIndex(photoId: string, sourceFile: File, saveFn: (id: string, desc: number[][]) => Promise<void>) {
    _faceIndexQueue = _faceIndexQueue
        .then(async () => {
            const descriptors = await faceSearchService.extractFaceDescriptors(sourceFile).catch(() => []);
            if (descriptors && descriptors.length > 0) {
                await saveFn(photoId, descriptors).catch(() => {});
            }
        })
        .catch(() => {});
}

let _settingsCache: { value: PhotoMarketplaceSettings; ts: number } | null = null;
const SETTINGS_CACHE_TTL_MS = 60_000;

class PhotoMarketplaceService {
    async getSettings(forceRefresh = false): Promise<PhotoMarketplaceSettings> {
        if (!forceRefresh && _settingsCache && Date.now() - _settingsCache.ts < SETTINGS_CACHE_TTL_MS) {
            return _settingsCache.value;
        }
        try {
            const data = await callApi<{ settings: any }>('settings_get');
            if (data?.settings) {
                const mapped = mapSettings(data.settings);
                _settingsCache = { value: mapped, ts: Date.now() };
                return mapped;
            }
        } catch (e) {
            console.warn('[PhotoMarketplace] getSettings fell back to defaults:', e);
        }
        return _settingsCache?.value || { ...DEFAULT_PHOTO_SETTINGS };
    }

    async saveSettings(next: PhotoMarketplaceSettings, updatedBy?: string): Promise<void> {
        await callApi('settings_save', { method: 'POST', body: { settings: next, updatedBy } });
        _settingsCache = { value: next, ts: Date.now() };
    }

    async getStorageUsage(): Promise<{ totalBytes: number; photoCount: number; expiredBytes: number; expiredCount: number }> {
        return callApi('storage_usage');
    }

    async cleanupExpiredOriginals(): Promise<{ removedCount: number; freedBytes: number }> {
        return callApi('cleanup_expired', { method: 'POST', body: {} });
    }

    async getPayoutFeeConfig(): Promise<ConvenienceFeeConfig> {
        let cfg = await walletService.getActiveConvenienceFeeConfig('PHOTOGRAPHER_PAYOUT');
        if (cfg.appliesTo !== 'PHOTOGRAPHER_PAYOUT' && cfg.appliesTo !== 'ALL_PAYOUTS') {
            cfg = await walletService.getActiveConvenienceFeeConfig('TEACHER_WITHDRAWAL');
        }
        return { ...cfg, feeBearer: 'TEACHER' };
    }

    async previewWithdrawal(amount: number): Promise<{ grossAmount: number; transferFee: number; netAmount: number }> {
        const cfg = await this.getPayoutFeeConfig();
        const b = walletService.calculateFeeBreakdown(amount, cfg);
        const fee = round2(b.feeAmount);
        return { grossAmount: round2(amount), transferFee: fee, netAmount: round2(Math.max(0, amount - fee)) };
    }

    async getMyPhotographer(userId: string): Promise<Photographer | null> {
        const data = await callApi<{ photographer: any }>('photographer_me', { query: { userId } });
        return data?.photographer ? mapPhotographer(data.photographer) : null;
    }

    async registerPhotographer(input: {
        userId: string; displayName: string; businessName?: string; phoneNumber: string;
        email?: string; mpesaPhoneNumber?: string; idNumber?: string;
    }): Promise<Photographer> {
        const data = await callApi<{ photographer: any }>('photographer_register', { method: 'POST', body: input });
        return mapPhotographer(data.photographer);
    }

    async listPhotographers(): Promise<Photographer[]> {
        const data = await callApi<{ photographers: any[] }>('photographers_list');
        return (data.photographers || []).map(mapPhotographer);
    }

    async setVerification(photographerId: string, status: Photographer['verificationStatus']): Promise<void> {
        await callApi('photographer_verify', { method: 'POST', body: { photographerId, status } });
    }

    async setCommissionOverride(photographerId: string, pct: number | null): Promise<void> {
        if (pct != null && (!isFinite(pct) || pct < 0 || pct > 100)) throw new Error('Commission must be between 0 and 100%.');
        await callApi('photographer_commission', { method: 'POST', body: { photographerId, pct } });
    }

    async setPhotographerQuota(photographerId: string, quotaGb: number | null): Promise<void> {
        await callApi('photographer_quota', { method: 'POST', body: { photographerId, quotaGb } });
    }

    async getMyStorage(photographerId: string): Promise<{
        usedBytes: number;
        activePhotos: number;
        quotaGb: number;
        quotaBytes: number;
        tier: string;
        sales30d: number;
        retentionDays: number;
        gracePeriodDays: number;
        totalDeleteDays: number;
        nextTierName: string | null;
        nextTierGb: number | null;
        nextTierSalesNeeded: number;
        isOverride: boolean;
    }> {
        const data = await callApi<{ storage: any }>('my_storage', { query: { photographerId } });
        return data.storage;
    }

    async listMyEvents(photographerId: string): Promise<PhotoEvent[]> {
        const data = await callApi<{ events: any[] }>('my_events', { query: { photographerId } });
        return (data.events || []).map(mapEvent);
    }

    async createEvent(photographerId: string, input: {
        title: string; eventType: string; eventDate?: string; venue?: string; description?: string;
        visibility: PhotoEvent['visibility']; pricePerPhoto: number;
        bundleSize?: number | null; bundlePrice?: number | null; fullAlbumPrice?: number | null;
        institutionId?: string | null;
    }): Promise<PhotoEvent> {
        const data = await callApi<{ event: any }>('event_create', { method: 'POST', body: { photographerId, ...input } });
        return mapEvent(data.event);
    }

    async setEventStatus(eventId: string, status: PhotoEvent['status']): Promise<void> {
        await callApi('event_status', { method: 'POST', body: { eventId, status } });
    }

    async listEventPhotos(eventId: string, opts?: { includeHidden?: boolean }): Promise<PhotoItem[]> {
        const data = await callApi<{ photos: any[] }>('event_photos', {
            query: { eventId, includeHidden: opts?.includeHidden ? '1' : '0' },
        });
        return (data.photos || []).map(mapPhoto);
    }

    private stampWatermark(ctx: CanvasRenderingContext2D, w: number, h: number, watermarkText: string) {
        const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.055));
        const overlay = getWatermarkOverlay(watermarkText, fontSize);
        if (overlay && w <= WATERMARK_OVERLAY_SIZE && h <= WATERMARK_OVERLAY_SIZE) {
            const sx = Math.floor((WATERMARK_OVERLAY_SIZE - w) / 2);
            const sy = Math.floor((WATERMARK_OVERLAY_SIZE - h) / 2);
            ctx.drawImage(overlay, sx, sy, w, h, 0, 0, w, h);
            return;
        }
        const label = (watermarkText || DEFAULT_PHOTO_SETTINGS.watermarkText).trim();
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.font = `700 ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const stepX = Math.max(220, fontSize * (label.length * 0.72));
        const stepY = Math.max(110, fontSize * 3.2);
        for (let y = -h; y <= h; y += stepY) {
            for (let x = -w; x <= w; x += stepX) {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
                ctx.fillText(label, x + 2, y + 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
                ctx.fillText(label, x, y);
            }
        }
        ctx.restore();
    }

    /** Decode image once to generate BOTH optional HD-compressed original & watermarked preview. */
    async processPhotoOnce(
        file: File,
        watermarkText: string,
        smartHdCompression: boolean
    ): Promise<{ uploadFile: File; previewBlob: Blob; width: number; height: number }> {
        const decoded = await decodeImageSource(file);
        try {
            const origW = decoded.width;
            const origH = decoded.height;
            const shouldCompress = smartHdCompression && file.size > 1.5 * 1024 * 1024;

            let hdCanvas: HTMLCanvasElement | null = null;
            let hdPromise: Promise<File> = Promise.resolve(file);
            if (shouldCompress) {
                const hdScale = Math.min(1, 3000 / Math.max(origW, origH));
                const hdW = Math.max(1, Math.round(origW * hdScale));
                const hdH = Math.max(1, Math.round(origH * hdScale));
                hdCanvas = document.createElement('canvas');
                hdCanvas.width = hdW;
                hdCanvas.height = hdH;
                const hdCtx = hdCanvas.getContext('2d');
                if (hdCtx) {
                    hdCtx.drawImage(decoded.source, 0, 0, hdW, hdH);
                    const cRef = hdCanvas;
                    hdPromise = new Promise<File>(resolve => {
                        cRef.toBlob(blob => {
                            if (!blob || blob.size >= file.size) return resolve(file);
                            const baseName = file.name.replace(/\.[^.]+$/, '');
                            resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
                        }, 'image/jpeg', 0.9);
                    });
                }
            }

            // Build watermarked preview straight from the already-decoded source/HD canvas (zero re-decode!)
            const previewSource: CanvasImageSource = hdCanvas || decoded.source;
            const pvScale = Math.min(1, 1000 / Math.max(origW, origH));
            const pvW = Math.max(1, Math.round(origW * pvScale));
            const pvH = Math.max(1, Math.round(origH * pvScale));
            const pvCanvas = document.createElement('canvas');
            pvCanvas.width = pvW;
            pvCanvas.height = pvH;
            const pvCtx = pvCanvas.getContext('2d');
            if (!pvCtx) throw new Error('Canvas is not available.');
            pvCtx.drawImage(previewSource, 0, 0, pvW, pvH);
            this.stampWatermark(pvCtx, pvW, pvH, watermarkText);

            const pvPromise = new Promise<Blob>((resolve, reject) => {
                pvCanvas.toBlob(b => (b ? resolve(b) : reject(new Error('Failed to encode preview image.'))), 'image/jpeg', 0.78);
            });

            // Encode HD original and watermarked preview in parallel
            const [uploadFile, previewBlob] = await Promise.all([hdPromise, pvPromise]);
            return { uploadFile, previewBlob, width: origW, height: origH };
        } finally {
            decoded.cleanup();
        }
    }

    async createWatermarkedPreview(file: File, watermarkText: string): Promise<{ blob: Blob; width: number; height: number }> {
        const decoded = await decodeImageSource(file);
        try {
            const maxDim = 1000;
            const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
            const w = Math.max(1, Math.round(decoded.width * scale));
            const h = Math.max(1, Math.round(decoded.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas is not available.');
            ctx.drawImage(decoded.source, 0, 0, w, h);
            this.stampWatermark(ctx, w, h, watermarkText);

            const blob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Failed to encode preview image.'))), 'image/jpeg', 0.78);
            });
            return { blob, width: decoded.width, height: decoded.height };
        } finally {
            decoded.cleanup();
        }
    }

    async compressOriginalToHd(file: File): Promise<File> {
        if (file.size <= 1.5 * 1024 * 1024) return file;
        const decoded = await decodeImageSource(file).catch(() => null);
        if (!decoded) return file;
        try {
            const maxDim = 3000;
            const scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
            const w = Math.max(1, Math.round(decoded.width * scale));
            const h = Math.max(1, Math.round(decoded.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return file;
            ctx.drawImage(decoded.source, 0, 0, w, h);
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
            if (!blob || blob.size >= file.size) return file;
            const baseName = file.name.replace(/\.[^.]+$/, '');
            return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
        } catch {
            return file;
        } finally {
            decoded.cleanup();
        }
    }

    async uploadEventPhoto(
        event: PhotoEvent,
        photographerId: string,
        file: File,
        watermarkText: string,
        opts?: { album?: string; caption?: string; smartHdCompression?: boolean }
    ): Promise<PhotoItem> {
        const smartHd = opts?.smartHdCompression !== undefined
            ? opts.smartHdCompression
            : (await this.getSettings()).smartHdCompression !== false;

        // 1. Single decode -> HD original + cached-overlay watermarked preview
        const { uploadFile, previewBlob, width, height } = await this.processPhotoOnce(file, watermarkText, smartHd);
        const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const previewFile = new File([previewBlob], `${uid}_preview.jpg`, { type: 'image/jpeg' });
        const previewPath = `photo-previews/${photographerId}/${event.id}/${uid}_preview.jpg`;
        const ext = (uploadFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';

        // 2. Request presigned R2/B2 upload URL & upload tiny watermarked preview in parallel
        const [presign, previewUrl] = await Promise.all([
            callApi<{ mode: 'presigned_put' | 'base64'; uploadUrl?: string; originalPath?: string }>('photo_presign', {
                method: 'POST',
                body: {
                    eventId: event.id,
                    photographerId,
                    originalExt: ext,
                    fileSizeBytes: uploadFile.size,
                },
            }),
            apiService.uploadFile('eduai', previewPath, previewFile, 'image/jpeg'),
        ]);
        if (!previewUrl) throw new Error('Preview upload failed.');

        let data: { photo: any };
        if (presign.mode === 'presigned_put' && presign.uploadUrl && presign.originalPath) {
            // 3a. Direct binary PUT to Cloudflare R2 / Backblaze B2 (zero Base64 bloat, zero serverless body cap!)
            const putResp = await fetch(presign.uploadUrl, {
                method: 'PUT',
                body: uploadFile,
            });
            if (!putResp.ok) {
                throw new Error(`Direct cloud upload failed (${putResp.status}). Please retry.`);
            }
            data = await callApi<{ photo: any }>('photo_upload', {
                method: 'POST',
                body: {
                    eventId: event.id,
                    photographerId,
                    album: opts?.album,
                    caption: opts?.caption,
                    previewUrl,
                    originalPath: presign.originalPath,
                    originalContentType: uploadFile.type || 'image/jpeg',
                    originalExt: ext,
                    width,
                    height,
                    fileSizeBytes: uploadFile.size,
                    faceDescriptors: [],
                },
            });
        } else {
            // 3b. Automatic fallback when R2/B2 env vars aren't configured
            const originalBase64 = await fileToBase64(uploadFile);
            data = await callApi<{ photo: any }>('photo_upload', {
                method: 'POST',
                body: {
                    eventId: event.id,
                    photographerId,
                    album: opts?.album,
                    caption: opts?.caption,
                    previewUrl,
                    originalBase64,
                    originalContentType: uploadFile.type || 'image/jpeg',
                    originalExt: ext,
                    width,
                    height,
                    fileSizeBytes: uploadFile.size,
                    faceDescriptors: [],
                },
            });
        }

        const photo = mapPhoto(data.photo);

        // 4. Index faces asynchronously in a serial background queue so uploads finish immediately
        enqueueBackgroundFaceIndex(photo.id, uploadFile, (id, desc) => this.savePhotoFaceDescriptors(id, desc));

        return photo;
    }

    async savePhotoFaceDescriptors(photoId: string, faceDescriptors: number[][]): Promise<void> {
        await callApi('photo_index_faces', { method: 'POST', body: { photoId, faceDescriptors } });
    }

    async setPhotoHidden(photoId: string, isHidden: boolean): Promise<void> {
        await callApi('photo_hide', { method: 'POST', body: { photoId, isHidden } });
    }

    async deletePhoto(photo: PhotoItem): Promise<void> {
        await callApi('photo_delete', { method: 'POST', body: { photoId: photo.id, originalPath: photo.originalPath } });
    }

    async listMyOrders(photographerId: string): Promise<PhotoOrder[]> {
        const data = await callApi<{ orders: any[] }>('my_orders', { query: { photographerId } });
        return (data.orders || []).map(mapOrder);
    }

    async listMyWithdrawals(photographerId: string): Promise<PhotoWithdrawal[]> {
        const data = await callApi<{ withdrawals: any[] }>('my_withdrawals', { query: { photographerId } });
        return (data.withdrawals || []).map(mapWithdrawal);
    }

    async requestWithdrawal(photographerId: string, amount: number): Promise<PhotoWithdrawal> {
        const data = await callApi<{ withdrawal: any }>('withdraw_request', { method: 'POST', body: { photographerId, amount } });
        return mapWithdrawal(data.withdrawal);
    }

    async listPendingWithdrawals(): Promise<Array<PhotoWithdrawal & { photographerName?: string }>> {
        const data = await callApi<{ withdrawals: any[] }>('withdraw_list');
        return (data.withdrawals || []).map((r: any) => ({ ...mapWithdrawal(r), photographerName: r.photographer_name }));
    }

    async completeWithdrawal(withdrawalId: string, providerReference?: string): Promise<void> {
        await callApi('withdraw_complete', { method: 'POST', body: { withdrawalId, providerReference } });
    }

    async rejectWithdrawal(withdrawalId: string, reason?: string, failed = false): Promise<void> {
        await callApi('withdraw_reject', { method: 'POST', body: { withdrawalId, reason, failed } });
    }

    // -------------------------------------- Studio Packages, Clients CRM & Bookings
    async listPackages(photographerId: string, activeOnly = false): Promise<PhotoServicePackage[]> {
        const data = await callApi<{ packages: any[] }>('packages_list', {
            query: { photographerId, activeOnly: activeOnly ? '1' : '0' },
        });
        return (data.packages || []).map((r: any) => ({
            id: r.id,
            photographerId: r.photographer_id,
            title: r.title,
            category: r.category,
            description: r.description,
            price: Number(r.price || 0),
            depositPct: Number(r.deposit_pct ?? 30),
            durationHours: r.duration_hours == null ? null : Number(r.duration_hours),
            deliverables: r.deliverables,
            isActive: r.is_active !== false,
            createdAt: r.created_at,
        }));
    }

    async savePackage(input: Partial<PhotoServicePackage> & { photographerId: string; title: string }): Promise<PhotoServicePackage> {
        const data = await callApi<{ pkg: any }>('package_save', { method: 'POST', body: input });
        const r = data.pkg;
        return {
            id: r.id, photographerId: r.photographer_id, title: r.title, category: r.category,
            description: r.description, price: Number(r.price || 0), depositPct: Number(r.deposit_pct ?? 30),
            durationHours: r.duration_hours == null ? null : Number(r.duration_hours),
            deliverables: r.deliverables, isActive: r.is_active !== false, createdAt: r.created_at,
        };
    }

    async deletePackage(packageId: string): Promise<void> {
        await callApi('package_delete', { method: 'POST', body: { packageId } });
    }

    async listClients(photographerId: string): Promise<PhotoClient[]> {
        const data = await callApi<{ clients: any[] }>('clients_list', { query: { photographerId } });
        return (data.clients || []).map((r: any) => ({
            id: r.id,
            photographerId: r.photographer_id,
            name: r.name,
            phoneNumber: r.phone_number,
            email: r.email,
            notes: r.notes,
            totalBilled: Number(r.total_billed || 0),
            totalPaid: Number(r.total_paid || 0),
            bookingsCount: Number(r.bookings_count || 0),
            createdAt: r.created_at,
        }));
    }

    async saveClient(input: Partial<PhotoClient> & { photographerId: string; name: string; phoneNumber: string }): Promise<void> {
        await callApi('client_save', { method: 'POST', body: input });
    }

    async deleteClient(clientId: string): Promise<void> {
        await callApi('client_delete', { method: 'POST', body: { clientId } });
    }

    async listBookings(photographerId: string): Promise<PhotoBooking[]> {
        const data = await callApi<{ bookings: any[] }>('bookings_list', { query: { photographerId } });
        return (data.bookings || []).map((r: any) => {
            const total = Number(r.total_amount || 0);
            const paid = Number(r.amount_paid || 0);
            return {
                id: r.id,
                bookingRef: r.booking_ref,
                photographerId: r.photographer_id,
                clientId: r.client_id,
                packageId: r.package_id,
                clientName: r.client_name,
                clientPhone: r.client_phone,
                clientEmail: r.client_email,
                eventTitle: r.event_title,
                eventType: r.event_type,
                eventDate: r.event_date,
                venue: r.venue,
                totalAmount: total,
                depositRequired: Number(r.deposit_required || 0),
                amountPaid: paid,
                balanceDue: round2(Math.max(0, total - paid)),
                bookingCommissionPct: Number(r.booking_commission_pct ?? 3),
                status: r.status,
                notes: r.notes,
                createdAt: r.created_at,
            };
        });
    }

    async createBooking(input: {
        photographerId: string; clientId?: string | null; packageId?: string | null;
        clientName: string; clientPhone: string; clientEmail?: string;
        eventTitle: string; eventType?: string; eventDate?: string; venue?: string;
        totalAmount?: number; depositRequired?: number; status?: PhotoBookingStatus; notes?: string;
    }): Promise<PhotoBooking> {
        const data = await callApi<{ booking: any }>('booking_create', { method: 'POST', body: input });
        const r = data.booking;
        const total = Number(r.total_amount || 0);
        const paid = Number(r.amount_paid || 0);
        return {
            id: r.id, bookingRef: r.booking_ref, photographerId: r.photographer_id,
            clientId: r.client_id, packageId: r.package_id,
            clientName: r.client_name, clientPhone: r.client_phone, clientEmail: r.client_email,
            eventTitle: r.event_title, eventType: r.event_type, eventDate: r.event_date, venue: r.venue,
            totalAmount: total, depositRequired: Number(r.deposit_required || 0),
            amountPaid: paid, balanceDue: round2(Math.max(0, total - paid)),
            bookingCommissionPct: Number(r.booking_commission_pct ?? 3),
            status: r.status, notes: r.notes, createdAt: r.created_at,
        };
    }

    async updateBookingStatus(bookingId: string, status: PhotoBookingStatus, notes?: string): Promise<void> {
        await callApi('booking_update_status', { method: 'POST', body: { bookingId, status, notes } });
    }

    async recordBookingPayment(input: {
        bookingId: string; amount: number; paymentType: 'deposit' | 'balance' | 'full';
        paymentMethod?: string; mpesaReceipt?: string; manual?: boolean;
    }): Promise<{ payment: any; bookingRef: string }> {
        return callApi('booking_pay_init', { method: 'POST', body: input });
    }

    async confirmBookingPayment(paymentId: string, checkoutRequestId?: string, mpesaReceipt?: string): Promise<void> {
        await callApi('booking_pay_confirm', { method: 'POST', body: { paymentId, checkoutRequestId, mpesaReceipt } });
    }

    async updateBranding(photographerId: string, branding: {
        businessName?: string;
        studioSlug?: string;
        bio?: string;
        location?: string;
        logoUrl?: string | null;
        coverUrl?: string | null;
        letterheadUrl?: string | null;
        footerImageUrl?: string | null;
        footerNote?: string;
        accentColor?: string;
        instagramUrl?: string;
        portfolioPhotos?: Array<{ url: string; caption?: string; category?: string }>;
    }): Promise<Photographer> {
        const data = await callApi<{ photographer: any }>('photographer_update_branding', {
            method: 'POST',
            body: { photographerId, ...branding },
        });
        return mapPhotographer(data.photographer);
    }

    async uploadBrandingAsset(photographerId: string, kind: 'logo' | 'cover' | 'letterhead' | 'footer' | 'portfolio', file: File): Promise<string> {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const uploadPath = `photo-branding/${photographerId}/${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
        const url = await apiService.uploadFile('eduai', uploadPath, file, file.type || 'image/jpeg');
        if (!url) throw new Error('Asset upload failed.');
        return url;
    }

    async getPublicStudio(slugOrId: string): Promise<{ studio: Photographer; packages: PhotoServicePackage[]; events: any[] }> {
        const data = await callApi<{ studio: any; packages: any[]; events: any[] }>('public_studio', {
            query: { slug: slugOrId },
        });
        return {
            studio: mapPhotographer(data.studio),
            packages: (data.packages || []).map((r: any) => ({
                id: r.id,
                photographerId: r.photographer_id,
                title: r.title,
                category: r.category,
                description: r.description,
                price: Number(r.price || 0),
                depositPct: Number(r.deposit_pct ?? 30),
                durationHours: r.duration_hours == null ? null : Number(r.duration_hours),
                deliverables: r.deliverables,
                isActive: r.is_active !== false,
                createdAt: r.created_at,
            })),
            events: data.events || [],
        };
    }

    // -------------------------------------- Physical Prints, Passports & Frames
    async listPrintProducts(photographerId: string, activeOnly = false): Promise<PhotoPrintProduct[]> {
        const data = await callApi<{ products: any[] }>('print_products_list', {
            query: { photographerId, activeOnly: activeOnly ? '1' : '0' },
        });
        return (data.products || []).map(mapPrintProduct);
    }

    async savePrintProduct(input: Partial<PhotoPrintProduct> & { photographerId: string; name: string; sizeLabel: string }): Promise<PhotoPrintProduct> {
        const data = await callApi<{ product: any }>('print_product_save', { method: 'POST', body: input });
        return mapPrintProduct(data.product);
    }

    async deletePrintProduct(id: string, photographerId: string): Promise<void> {
        await callApi('print_product_delete', { method: 'POST', body: { id, photographerId } });
    }

    async seedDefaultPrintCatalog(photographerId: string): Promise<PhotoPrintProduct[]> {
        const data = await callApi<{ products: any[] }>('print_catalog_seed_defaults', { method: 'POST', body: { photographerId } });
        return (data.products || []).map(mapPrintProduct);
    }

    async savePrintSettings(photographerId: string, printDeliveryFee: number, includeFreeSoftCopyWithPrint: boolean): Promise<Photographer> {
        const data = await callApi<{ photographer: any }>('print_settings_save', {
            method: 'POST',
            body: { photographerId, printDeliveryFee, includeFreeSoftCopyWithPrint },
        });
        return mapPhotographer(data.photographer);
    }

    async listPrintOrders(photographerId: string): Promise<PhotoOrder[]> {
        const data = await callApi<{ orders: any[] }>('print_orders_list', { query: { photographerId } });
        return (data.orders || []).map(mapOrder);
    }

    async updatePrintOrderStatus(orderId: string, photographerId: string, fulfillmentStatus: PhotoPrintFulfillmentStatus, fulfillmentNotes?: string): Promise<void> {
        await callApi('print_order_status', {
            method: 'POST',
            body: { orderId, photographerId, fulfillmentStatus, fulfillmentNotes },
        });
    }

    getLabDownloadUrl(photoId: string, photographerId: string): string {
        return `/api/photo-marketplace?action=photographer_download_original&photoId=${encodeURIComponent(photoId)}&photographerId=${encodeURIComponent(photographerId)}`;
    }

    // -------------------------------------- Print Studio (Photo Lab) Network
    private mapStudioRate(r: any): PhotoPrintStudioRate {
        return {
            id: r.id,
            studioId: r.studio_id,
            name: r.name,
            category: r.category || 'print',
            sizeLabel: r.size_label,
            finish: r.finish || 'glossy',
            wholesalePrice: Number(r.wholesale_price || 0),
            turnaroundHours: Number(r.turnaround_hours || 24),
            isActive: r.is_active !== false,
            sortOrder: Number(r.sort_order || 0),
        };
    }

    private mapPrintStudio(r: any): PhotoPrintStudio {
        return {
            id: r.id,
            userId: r.user_id,
            studioName: r.studio_name,
            ownerName: r.owner_name,
            phoneNumber: r.phone_number,
            mpesaPhoneNumber: r.mpesa_phone_number,
            email: r.email,
            town: r.town || 'Nairobi',
            address: r.address,
            workingHours: r.working_hours,
            expressFee: Number(r.express_fee || 0),
            deliveryFee: Number(r.delivery_fee || 0),
            isVerified: r.is_verified !== false,
            isActive: r.is_active !== false,
            availableBalance: Number(r.available_balance || 0),
            totalEarned: Number(r.total_earned || 0),
            totalWithdrawn: Number(r.total_withdrawn || 0),
            rates: Array.isArray(r.rates) ? r.rates.map((x: any) => this.mapStudioRate(x)) : undefined,
            createdAt: r.created_at,
        };
    }

    private mapLabJobItem(r: any): PhotoLabJobItem {
        return {
            id: r.id,
            jobId: r.job_id,
            photoId: r.photo_id,
            originalPath: r.original_path,
            thumbUrl: r.thumb_url,
            fileName: r.file_name,
            rateId: r.rate_id,
            productName: r.product_name,
            sizeLabel: r.size_label,
            finish: r.finish || 'glossy',
            frameColor: r.frame_color,
            quantity: Number(r.quantity || 1),
            unitPrice: Number(r.unit_price || 0),
            lineTotal: Number(r.line_total || 0),
            notes: r.notes,
        };
    }

    private mapLabJob(r: any): PhotoLabJob {
        return {
            id: r.id,
            jobRef: r.job_ref,
            studioId: r.studio_id,
            studioName: r.studio_name,
            studioTown: r.studio_town,
            studioPhone: r.studio_phone,
            photographerId: r.photographer_id,
            sourceOrderId: r.source_order_id,
            photographerName: r.photographer_name,
            photographerPhone: r.photographer_phone,
            urgency: r.urgency === 'express' ? 'express' : 'standard',
            fulfillmentMethod: r.fulfillment_method === 'delivery' ? 'delivery' : 'pickup',
            deliveryAddress: r.delivery_address,
            notes: r.notes,
            subtotal: Number(r.subtotal || 0),
            expressFee: Number(r.express_fee || 0),
            deliveryFee: Number(r.delivery_fee || 0),
            grossAmount: Number(r.gross_amount || 0),
            labCommissionPct: Number(r.lab_commission_pct || 3),
            platformCommission: Number(r.platform_commission || 0),
            studioEarning: Number(r.studio_earning || 0),
            paymentMethod: r.payment_method || 'pay_on_pickup',
            paymentStatus: r.payment_status === 'paid' ? 'paid' : 'pending',
            status: (r.status || 'submitted') as PhotoLabJobStatus,
            items: Array.isArray(r.items) ? r.items.map((x: any) => this.mapLabJobItem(x)) : [],
            createdAt: r.created_at,
        };
    }

    async getMyPrintStudio(userId: string): Promise<{ studio: PhotoPrintStudio | null; rates: PhotoPrintStudioRate[] }> {
        const data = await callApi<{ studio: any; rates: any[] }>('print_studio_me', { query: { userId } });
        return {
            studio: data.studio ? this.mapPrintStudio(data.studio) : null,
            rates: (data.rates || []).map(r => this.mapStudioRate(r)),
        };
    }

    async registerPrintStudio(input: {
        userId: string;
        studioName: string;
        ownerName?: string;
        phoneNumber: string;
        mpesaPhoneNumber?: string;
        email?: string;
        town: string;
        address?: string;
        workingHours?: string;
        expressFee?: number;
        deliveryFee?: number;
    }): Promise<{ studio: PhotoPrintStudio; rates: PhotoPrintStudioRate[] }> {
        const data = await callApi<{ studio: any; rates: any[] }>('print_studio_register', { method: 'POST', body: input });
        return {
            studio: this.mapPrintStudio(data.studio),
            rates: (data.rates || []).map(r => this.mapStudioRate(r)),
        };
    }

    async listPrintStudios(town?: string): Promise<PhotoPrintStudio[]> {
        const data = await callApi<{ studios: any[] }>('print_studios_list', {
            query: town ? { town } : undefined,
        });
        return (data.studios || []).map(s => this.mapPrintStudio(s));
    }

    async savePrintStudioRate(input: Partial<PhotoPrintStudioRate> & { studioId: string; name: string; sizeLabel: string }): Promise<PhotoPrintStudioRate> {
        const data = await callApi<{ rate: any }>('print_studio_rate_save', { method: 'POST', body: input });
        return this.mapStudioRate(data.rate);
    }

    async deletePrintStudioRate(id: string, studioId: string): Promise<void> {
        await callApi('print_studio_rate_delete', { method: 'POST', body: { id, studioId } });
    }

    async submitLabJob(input: {
        studioId: string;
        photographerId: string;
        sourceOrderId?: string;
        urgency?: 'standard' | 'express';
        fulfillmentMethod?: 'pickup' | 'delivery';
        deliveryAddress?: string;
        paymentMethod?: 'wallet' | 'mpesa' | 'pay_on_pickup';
        notes?: string;
        items: Array<{
            photoId?: string;
            file?: File;
            thumbUrl?: string;
            fileName?: string;
            rateId?: string;
            productName?: string;
            sizeLabel?: string;
            finish?: string;
            frameColor?: string;
            quantity: number;
            unitPrice?: number;
            notes?: string;
        }>;
    }): Promise<PhotoLabJob> {
        const preparedItems = [];
        for (const it of input.items) {
            let originalBase64: string | undefined;
            let originalContentType: string | undefined;
            let originalExt: string | undefined;
            let thumbUrl = it.thumbUrl;
            let fileName = it.fileName;
            if (it.file) {
                originalBase64 = await fileToBase64(it.file);
                originalContentType = it.file.type || 'image/jpeg';
                originalExt = (it.file.name.split('.').pop() || 'jpg').toLowerCase();
                fileName = fileName || it.file.name;
                // Generate tiny client-side thumbnail data URL for the lab queue preview
                thumbUrl = thumbUrl || await new Promise<string | undefined>((resolve) => {
                    const img = new Image();
                    const objUrl = URL.createObjectURL(it.file!);
                    img.onload = () => {
                        try {
                            const max = 240;
                            const scale = Math.min(1, max / Math.max(img.width, img.height));
                            const c = document.createElement('canvas');
                            c.width = Math.max(1, Math.round(img.width * scale));
                            c.height = Math.max(1, Math.round(img.height * scale));
                            c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
                            resolve(c.toDataURL('image/jpeg', 0.72));
                        } catch { resolve(undefined); }
                        finally { URL.revokeObjectURL(objUrl); }
                    };
                    img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(undefined); };
                    img.src = objUrl;
                });
            }
            preparedItems.push({
                photoId: it.photoId,
                originalBase64,
                originalContentType,
                originalExt,
                thumbUrl,
                fileName,
                rateId: it.rateId,
                productName: it.productName,
                sizeLabel: it.sizeLabel,
                finish: it.finish,
                frameColor: it.frameColor,
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                notes: it.notes,
            });
        }
        const data = await callApi<{ job: any }>('lab_job_create', {
            method: 'POST',
            body: { ...input, items: preparedItems },
        });
        return this.mapLabJob(data.job);
    }

    async listLabJobsForStudio(studioId: string): Promise<PhotoLabJob[]> {
        const data = await callApi<{ jobs: any[] }>('lab_jobs_list', { query: { studioId } });
        return (data.jobs || []).map(j => this.mapLabJob(j));
    }

    async listLabJobsForPhotographer(photographerId: string): Promise<PhotoLabJob[]> {
        const data = await callApi<{ jobs: any[] }>('lab_jobs_list', { query: { photographerId } });
        return (data.jobs || []).map(j => this.mapLabJob(j));
    }

    async updateLabJobStatus(jobId: string, studioId: string, status: PhotoLabJobStatus): Promise<void> {
        await callApi('lab_job_status', { method: 'POST', body: { jobId, studioId, status } });
    }

    async markLabJobPaid(jobId: string, studioId: string): Promise<void> {
        await callApi('lab_job_mark_paid', { method: 'POST', body: { jobId, studioId } });
    }

    getLabJobItemDownloadUrl(itemId: string, studioId: string): string {
        return `/api/photo-marketplace?action=lab_item_download&itemId=${encodeURIComponent(itemId)}&studioId=${encodeURIComponent(studioId)}`;
    }

    private mapStudioWithdrawal(r: any): PhotoPrintStudioWithdrawal {
        return {
            id: r.id,
            studioId: r.studio_id,
            studioName: r.studio_name,
            studioTown: r.studio_town,
            grossAmount: Number(r.gross_amount || 0),
            transferFee: Number(r.transfer_fee || 0),
            netAmount: Number(r.net_amount || 0),
            mpesaPhoneNumber: r.mpesa_phone_number,
            status: r.status,
            providerReference: r.provider_reference,
            failureReason: r.failure_reason,
            requestedAt: r.requested_at,
            processedAt: r.processed_at,
        };
    }

    async listAllPrintStudiosAdmin(): Promise<PhotoPrintStudio[]> {
        const data = await callApi<{ studios: any[] }>('print_studio_admin_list');
        return (data.studios || []).map(s => this.mapPrintStudio(s));
    }

    async setPrintStudioAdminStatus(studioId: string, opts: { isVerified?: boolean; isActive?: boolean }): Promise<void> {
        await callApi('print_studio_admin_toggle', { method: 'POST', body: { studioId, ...opts } });
    }

    async requestPrintStudioWithdrawal(studioId: string, amount: number): Promise<PhotoPrintStudioWithdrawal> {
        const data = await callApi<{ withdrawal: any }>('print_studio_withdraw_request', { method: 'POST', body: { studioId, amount } });
        return this.mapStudioWithdrawal(data.withdrawal);
    }

    async listPrintStudioWithdrawals(studioId?: string): Promise<PhotoPrintStudioWithdrawal[]> {
        const data = await callApi<{ withdrawals: any[] }>('print_studio_withdrawals_list', {
            query: studioId ? { studioId } : undefined,
        });
        return (data.withdrawals || []).map(w => this.mapStudioWithdrawal(w));
    }

    // ── Independent MC (Master of Ceremonies) Marketplace Methods ──
    private mapMcPackage(r: any): PhotoMcPackage {
        return {
            id: r.id,
            mcId: r.mc_id,
            title: r.title,
            eventType: r.event_type || 'wedding',
            durationHours: r.duration_hours == null ? null : Number(r.duration_hours),
            price: Number(r.price || 0),
            depositPct: Number(r.deposit_pct ?? 30),
            deliverables: r.deliverables,
            isActive: r.is_active !== false,
            sortOrder: Number(r.sort_order || 0),
        };
    }

    private mapMcProfile(r: any): PhotoMcProfile {
        return {
            id: r.id,
            userId: r.user_id,
            stageName: r.stage_name,
            fullName: r.full_name,
            phoneNumber: r.phone_number,
            mpesaPhoneNumber: r.mpesa_phone_number,
            email: r.email,
            town: r.town || 'Nairobi',
            county: r.county,
            languages: Array.isArray(r.languages) ? r.languages : ['English', 'Swahili'],
            categories: Array.isArray(r.categories) ? r.categories : ['wedding', 'corporate'],
            bio: r.bio,
            reelUrl: r.reel_url,
            avatarUrl: r.avatar_url,
            referralCode: r.referral_code || '',
            isVerified: Boolean(r.is_verified),
            isActive: r.is_active !== false,
            ratingAvg: Number(r.rating_avg || 0),
            ratingCount: Number(r.rating_count || 0),
            availableBalance: Number(r.available_balance || 0),
            totalEarned: Number(r.total_earned || 0),
            totalWithdrawn: Number(r.total_withdrawn || 0),
            packages: Array.isArray(r.packages) ? r.packages.map((p: any) => this.mapMcPackage(p)) : undefined,
            createdAt: r.created_at,
        };
    }

    private mapMcWithdrawal(r: any): PhotoMcWithdrawal {
        return {
            id: r.id,
            mcId: r.mc_id,
            grossAmount: Number(r.gross_amount || 0),
            transferFee: Number(r.transfer_fee || 0),
            netAmount: Number(r.net_amount || 0),
            mpesaPhoneNumber: r.mpesa_phone_number,
            status: r.status,
            providerReference: r.provider_reference,
            failureReason: r.failure_reason,
            requestedAt: r.requested_at,
            processedAt: r.processed_at,
        };
    }

    async getMyMcProfile(userId: string): Promise<{ mc: PhotoMcProfile | null; packages: PhotoMcPackage[] }> {
        const data = await callApi<{ mc: any; packages: any[] }>('mc_me', { query: { userId } });
        return {
            mc: data.mc ? this.mapMcProfile(data.mc) : null,
            packages: (data.packages || []).map(p => this.mapMcPackage(p)),
        };
    }

    async registerMcProfile(input: {
        userId: string;
        stageName: string;
        fullName?: string;
        phoneNumber: string;
        mpesaPhoneNumber?: string;
        email?: string;
        town: string;
        county?: string;
        languages?: string[];
        categories?: string[];
        bio?: string;
        reelUrl?: string;
        avatarUrl?: string;
    }): Promise<{ mc: PhotoMcProfile; packages: PhotoMcPackage[] }> {
        const data = await callApi<{ mc: any; packages: any[] }>('mc_register', { method: 'POST', body: input });
        return {
            mc: this.mapMcProfile(data.mc),
            packages: (data.packages || []).map(p => this.mapMcPackage(p)),
        };
    }

    async listMcs(params?: { town?: string; eventType?: string }): Promise<PhotoMcProfile[]> {
        const data = await callApi<{ mcs: any[] }>('mcs_list', { query: params as any });
        return (data.mcs || []).map(m => this.mapMcProfile(m));
    }

    async saveMcPackage(input: Partial<PhotoMcPackage> & { mcId: string; title: string }): Promise<PhotoMcPackage> {
        const data = await callApi<{ pkg: any }>('mc_package_save', { method: 'POST', body: input });
        return this.mapMcPackage(data.pkg);
    }

    async deleteMcPackage(id: string, mcId: string): Promise<void> {
        await callApi('mc_package_delete', { method: 'POST', body: { id, mcId } });
    }

    async getMcEarnings(mcId: string): Promise<PhotoMcEarningRow[]> {
        const data = await callApi<{ earnings: any[] }>('mc_earnings', { query: { mcId } });
        return (data.earnings || []).map(r => ({
            id: r.id,
            orderRef: r.order_ref,
            eventId: r.event_id,
            eventTitle: r.event_title,
            buyerName: r.buyer_name,
            grossAmount: Number(r.gross_amount || 0),
            mcCommissionAmount: Number(r.mc_commission_amount || 0),
            referralCode: r.referral_code,
            status: r.status,
            paidAt: r.paid_at,
            createdAt: r.created_at,
        }));
    }

    async listMcWithdrawals(mcId: string): Promise<PhotoMcWithdrawal[]> {
        const data = await callApi<{ withdrawals: any[] }>('mc_withdrawals_list', { query: { mcId } });
        return (data.withdrawals || []).map(w => this.mapMcWithdrawal(w));
    }

    async requestMcWithdrawal(mcId: string, amount: number): Promise<PhotoMcWithdrawal> {
        const data = await callApi<{ withdrawal: any }>('mc_withdraw_request', { method: 'POST', body: { mcId, amount } });
        return this.mapMcWithdrawal(data.withdrawal);
    }

    async completePrintStudioWithdrawal(withdrawalId: string, providerReference?: string): Promise<void> {
        await callApi('print_studio_withdraw_complete', { method: 'POST', body: { withdrawalId, providerReference } });
    }

    async rejectPrintStudioWithdrawal(withdrawalId: string, reason?: string): Promise<void> {
        await callApi('print_studio_withdraw_reject', { method: 'POST', body: { withdrawalId, reason } });
    }

    /** Opens a print-ready A4 / WhatsApp-friendly Event QR Poster with the studio's logo, Selfie Face Search callout & M-Pesa badge. */
    printEventQrPoster(event: PhotoEvent, photographer: Photographer) {
        const studio = photographer.businessName || photographer.displayName;
        const accent = photographer.accentColor || '#4f46e5';
        const galleryUrl = `${window.location.origin}/?view=photos&slug=${encodeURIComponent(event.slug)}`;
        const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(galleryUrl)}`;
        const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${event.title} — QR Event Poster</title>
<style>
@page{size:A4 portrait;margin:14mm;}
body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:24px;background:#f8fafc;color:#0f172a;display:flex;justify-content:center;}
.poster{width:100%;max-width:680px;background:#fff;border-radius:28px;overflow:hidden;border:3px solid ${accent};box-shadow:0 20px 50px rgba(15,23,42,.12);}
.hero{background:linear-gradient(135deg,${accent},#0f172a);color:#fff;padding:34px 28px;text-align:center;}
.logo{width:72px;height:72px;border-radius:18px;object-fit:cover;border:3px solid rgba(255,255,255,.35);margin-bottom:12px;background:#fff;}
.pill{display:inline-block;padding:6px 14px;border-radius:99px;background:rgba(255,255,255,.16);font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;}
h1{margin:12px 0 6px;font-size:30px;line-height:1.15;font-weight:900;}
.sub{font-size:14px;opacity:.9;margin:0;}
.body{padding:30px 28px;text-align:center;}
.qr-wrap{display:inline-block;padding:18px;border-radius:24px;border:3px dashed ${accent};background:#fff;margin:8px 0 18px;}
.qr-wrap img{display:block;width:270px;height:270px;}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0 22px;text-align:left;}
.step{background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:12px;}
.step b{display:block;font-size:12px;color:${accent};margin-bottom:4px;text-transform:uppercase;}
.step span{font-size:12px;color:#334155;line-height:1.35;}
.code{display:inline-block;margin:8px 0 16px;padding:10px 20px;border-radius:14px;background:#fef3c7;color:#92400e;font-weight:900;font-size:16px;letter-spacing:.12em;border:1px solid #fcd34d;}
.foot{background:#0f172a;color:#e2e8f0;padding:18px 24px;display:flex;justify-content:space-between;align-items:center;font-size:12px;}
.url{font-family:monospace;font-size:11px;color:#64748b;word-break:break-all;margin-top:8px;}
@media print{body{background:#fff;padding:0;}.poster{box-shadow:none;}}
</style></head><body>
<div class="poster">
  <div class="hero">
    ${photographer.logoUrl ? `<img class="logo" src="${photographer.logoUrl}" alt="${studio}"/>` : ''}
    <div><span class="pill">${studio} · Official Event Gallery</span></div>
    <h1>${event.title}</h1>
    <p class="sub">${[event.venue, event.eventDate].filter(Boolean).join(' · ') || 'Scan to View, Find by Selfie & Order Your Photos'}</p>
  </div>
  <div class="body">
    <p style="font-size:15px;font-weight:800;margin:0 0 6px;">📸 Scan to Find Your Photos Instantly!</p>
    <p style="font-size:12px;color:#475569;margin:0 0 12px;">Use <b>Selfie Face Search</b> on your phone — download clean HD Soft Copies or order <b>5×7 Prints, Passports &amp; Frames</b> via M-Pesa.</p>
    <div class="qr-wrap"><img src="${qrImg}" alt="Event QR Code"/></div>
    ${event.visibility === 'code' && event.accessCode ? `<div><span class="code">ACCESS CODE: ${event.accessCode}</span></div>` : ''}
    <div class="steps">
      <div class="step"><b>1. Scan QR</b><span>Point your phone camera at the code above — no app needed.</span></div>
      <div class="step"><b>2. Snap a Selfie</b><span>Tap "Find My Photos" to filter your shots privately on your phone.</span></div>
      <div class="step"><b>3. Pay via M-Pesa</b><span>Unlock clean HD downloads instantly or order framed prints.</span></div>
    </div>
    <div style="font-size:13px;font-weight:800;color:#059669;">Soft Copies from KES ${Number(event.pricePerPhoto || 0).toLocaleString()} · Prints &amp; Frames Available</div>
    <div class="url">${galleryUrl}</div>
  </div>
  <div class="foot">
    <span><b>${studio}</b>${photographer.location ? ` · ${photographer.location}` : ''}</span>
    <span>Tel: ${photographer.phoneNumber}</span>
  </div>
</div>
<script>window.onload=function(){setTimeout(function(){window.print();},450);}</script>
</body></html>`;
        const w = window.open('', '_blank', 'width=820,height=980');
        if (w) { w.document.write(html); w.document.close(); }
    }

    /** Opens a branded printable / Save-as-PDF Quotation, Invoice, or Receipt with the studio's letterhead, logo & footer. */
    printBookingDocument(booking: PhotoBooking, photographer: Photographer, docType: 'QUOTATION' | 'INVOICE' | 'RECEIPT') {
        const studio = photographer.businessName || photographer.displayName;
        const accent = photographer.accentColor || '#4f46e5';
        const f = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const headerHtml = photographer.letterheadUrl
            ? `<div style="margin-bottom:16px;"><img src="${photographer.letterheadUrl}" alt="${studio} Letterhead" style="width:100%;max-height:140px;object-fit:contain;display:block;"/></div>
               <div class="top"><div><div style="font-size:12px;color:#475569;">${photographer.location ? `${photographer.location} · ` : ''}Tel: ${photographer.phoneNumber}${photographer.email ? ` · ${photographer.email}` : ''}</div></div>
               <div style="text-align:right;"><span class="badge">${docType}</span><div style="font-size:12px;margin-top:6px;font-family:monospace;">Ref: ${booking.bookingRef}</div><div style="font-size:11px;color:#64748b;">Date: ${new Date().toLocaleDateString('en-KE')}</div></div></div>`
            : `<div class="top"><div style="display:flex;align-items:center;gap:14px;">${photographer.logoUrl ? `<img src="${photographer.logoUrl}" alt="${studio} Logo" style="width:60px;height:60px;border-radius:12px;object-fit:cover;border:1px solid #e2e8f0;"/>` : ''}<div><h1>${studio}</h1><div style="font-size:12px;color:#475569;margin-top:4px;">${photographer.location ? `${photographer.location} · ` : ''}Tel: ${photographer.phoneNumber}${photographer.email ? ` · ${photographer.email}` : ''}</div></div></div>
               <div style="text-align:right;"><span class="badge">${docType}</span><div style="font-size:12px;margin-top:8px;font-family:monospace;">Ref: ${booking.bookingRef}</div><div style="font-size:11px;color:#64748b;">Date: ${new Date().toLocaleDateString('en-KE')}</div></div></div>`;
        const footerBannerHtml = photographer.footerImageUrl
            ? `<div style="margin-top:20px;"><img src="${photographer.footerImageUrl}" alt="Footer" style="width:100%;max-height:90px;object-fit:contain;display:block;"/></div>`
            : '';
        const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${docType} ${booking.bookingRef}</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;max-width:760px;margin:28px auto;padding:24px;}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid ${accent};padding-bottom:14px;margin-bottom:20px;}
h1{margin:0;font-size:22px;color:${accent};} .badge{background:${accent}18;color:${accent};padding:6px 12px;border-radius:99px;font-weight:800;font-size:12px;letter-spacing:.08em;}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:20px;font-size:13px;}
table{width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;} th{background:${accent};color:#fff;text-align:left;padding:10px;} td{padding:10px;border-bottom:1px solid #e2e8f0;}
.totals{margin-left:auto;width:300px;font-size:13px;} .totals div{display:flex;justify-content:space-between;padding:6px 0;}
.totals .due{font-weight:900;font-size:16px;border-top:2px solid #0f172a;padding-top:8px;color:${booking.balanceDue > 0 ? '#e11d48' : '#059669'};}
.foot{margin-top:28px;font-size:11px;color:#475569;border-top:1px solid #e2e8f0;padding-top:12px;white-space:pre-line;}
@media print{button{display:none;}}
</style></head><body>
${headerHtml}
<div class="grid">
<div><div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;">Billed To</div><strong>${booking.clientName}</strong><div>${booking.clientPhone}</div>${booking.clientEmail ? `<div>${booking.clientEmail}</div>` : ''}</div>
<div><div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;">Event Details</div><strong>${booking.eventTitle}</strong><div>${booking.eventType.toUpperCase()}${booking.eventDate ? ` · ${booking.eventDate}` : ''}</div>${booking.venue ? `<div>Venue: ${booking.venue}</div>` : ''}</div>
</div>
<table><thead><tr><th>Description</th><th style="text-align:right;">Amount</th></tr></thead>
<tbody><tr><td><strong>${booking.eventTitle}</strong><div style="font-size:11px;color:#64748b;margin-top:3px;">${booking.notes || 'Professional Event Photography Coverage'}</div></td><td style="text-align:right;font-weight:700;">${f(booking.totalAmount)}</td></tr></tbody></table>
<div class="totals">
<div><span>Package Total</span><strong>${f(booking.totalAmount)}</strong></div>
<div><span>Deposit Required</span><strong>${f(booking.depositRequired)}</strong></div>
<div><span>Amount Paid</span><strong style="color:#059669;">${f(booking.amountPaid)}</strong></div>
<div class="due"><span>${booking.balanceDue > 0 ? 'Balance Due' : 'Status'}</span><span>${booking.balanceDue > 0 ? f(booking.balanceDue) : 'FULLY PAID'}</span></div>
</div>
<div class="foot">${photographer.footerNote || `Thank you for booking ${studio}.`}</div>
${footerBannerHtml}
<script>window.onload=function(){window.print();}</script>
</body></html>`;
        const w = window.open('', '_blank', 'width=840,height=920');
        if (w) { w.document.write(html); w.document.close(); }
    }
}

export const photoMarketplaceService = new PhotoMarketplaceService();
