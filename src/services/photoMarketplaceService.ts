import { supabase } from '../lib/supabase';
import { apiService } from './apiService';
import { walletService } from './walletService';
import type {
    ConvenienceFeeConfig, Photographer, PhotoEvent, PhotoItem, PhotoMarketplaceSettings,
    PhotoOrder, PhotoPricingMode, PhotoWithdrawal
} from '../types';

// ----------------------------------------------------------------------------
// Pure money helpers (no I/O) - shared by UI previews and unit tests.
// All amounts are KES. Rounding is to 2 decimals; photographer earning is the remainder so the
// commission + earning always add up exactly to the gross amount.
// ----------------------------------------------------------------------------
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
    retentionDays: 90,
    smartHdCompression: true,
};

/** Most specific rate wins: event override > photographer override > platform setting. */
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

/** Price a cart. Bundles apply in blocks (e.g. 5 for KES 200); leftovers are per-photo. Never costs more than the full album. */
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

export const makeEventSlug = (title: string): string => {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'event';
    return `${base}-${Math.random().toString(36).slice(2, 7)}`;
};

// ----------------------------------------------------------------------------
// Row mappers
// ----------------------------------------------------------------------------
const mapSettings = (r: any): PhotoMarketplaceSettings => ({
    isEnabled: r.is_enabled !== false,
    commissionPct: Number(r.commission_pct ?? DEFAULT_PHOTO_SETTINGS.commissionPct),
    minWithdrawal: Number(r.min_withdrawal ?? DEFAULT_PHOTO_SETTINGS.minWithdrawal),
    payoutHoldHours: Number(r.payout_hold_hours ?? DEFAULT_PHOTO_SETTINGS.payoutHoldHours),
    downloadExpiryHours: Number(r.download_expiry_hours ?? DEFAULT_PHOTO_SETTINGS.downloadExpiryHours),
    maxDownloadsPerPhoto: Number(r.max_downloads_per_photo ?? DEFAULT_PHOTO_SETTINGS.maxDownloadsPerPhoto),
    watermarkText: r.watermark_text || DEFAULT_PHOTO_SETTINGS.watermarkText,
    requireIdVerification: r.require_id_verification !== false,
    storageQuotaGb: Number(r.storage_quota_gb ?? DEFAULT_PHOTO_SETTINGS.storageQuotaGb ?? 50),
    retentionDays: Number(r.retention_days ?? DEFAULT_PHOTO_SETTINGS.retentionDays ?? 90),
    smartHdCompression: r.smart_hd_compression !== false,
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
    availableBalance: Number(r.available_balance || 0),
    pendingBalance: Number(r.pending_balance || 0),
    totalEarned: Number(r.total_earned || 0),
    totalWithdrawn: Number(r.total_withdrawn || 0),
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

const mapOrder = (r: any): PhotoOrder => ({
    id: r.id,
    orderRef: r.order_ref,
    eventId: r.event_id,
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

const requireDb = () => {
    if (!supabase) throw new Error('Database connection is not available.');
    return supabase;
};

class PhotoMarketplaceService {
    // ---------------------------------------------------------------- settings
    async getSettings(): Promise<PhotoMarketplaceSettings> {
        try {
            const db = requireDb();
            const { data, error } = await db.from('photo_marketplace_settings').select('*').eq('id', 1).maybeSingle();
            if (!error && data) return mapSettings(data);
        } catch (e) {
            console.warn('[PhotoMarketplace] getSettings fell back to defaults:', e);
        }
        return { ...DEFAULT_PHOTO_SETTINGS };
    }

    /** Super Admin only (enforced by RLS). */
    async saveSettings(next: PhotoMarketplaceSettings, updatedBy?: string): Promise<void> {
        const pct = Number(next.commissionPct);
        if (!isFinite(pct) || pct < 0 || pct > 100) throw new Error('Commission must be between 0 and 100%.');
        const db = requireDb();
        const { error } = await db.from('photo_marketplace_settings').upsert({
            id: 1,
            is_enabled: next.isEnabled,
            commission_pct: pct,
            min_withdrawal: Math.max(0, Number(next.minWithdrawal) || 0),
            payout_hold_hours: Math.max(0, Math.floor(Number(next.payoutHoldHours) || 0)),
            download_expiry_hours: Math.max(1, Math.floor(Number(next.downloadExpiryHours) || 72)),
            max_downloads_per_photo: Math.max(1, Math.floor(Number(next.maxDownloadsPerPhoto) || 5)),
            watermark_text: (next.watermarkText || DEFAULT_PHOTO_SETTINGS.watermarkText).slice(0, 80),
            require_id_verification: next.requireIdVerification,
            storage_quota_gb: Math.max(1, Number(next.storageQuotaGb ?? 50) || 50),
            retention_days: Math.max(7, Math.floor(Number(next.retentionDays ?? 90) || 90)),
            smart_hd_compression: next.smartHdCompression !== false,
            updated_by: updatedBy || null,
            updated_at: new Date().toISOString(),
        });
        if (error) throw new Error(error.message);
    }

    /** Returns live storage usage (bytes, photo count, and reclaimable expired originals). */
    async getStorageUsage(): Promise<{ totalBytes: number; photoCount: number; expiredBytes: number; expiredCount: number }> {
        const db = requireDb();
        try {
            const { data, error } = await db.rpc('photo_get_storage_usage');
            if (!error && data) {
                const row = Array.isArray(data) ? data[0] : data;
                if (row) {
                    return {
                        totalBytes: Number(row.total_bytes || 0),
                        photoCount: Number(row.photo_count || 0),
                        expiredBytes: Number(row.expired_bytes || 0),
                        expiredCount: Number(row.expired_count || 0),
                    };
                }
            }
        } catch {
            // fallback if migration 567 RPC is not yet imported
        }
        const { data } = await db.from('photo_items').select('file_size_bytes, original_path');
        const rows = data || [];
        const totalBytes = rows.reduce((sum: number, r: any) => sum + Number(r.file_size_bytes || 0), 0);
        const photoCount = rows.filter((r: any) => Boolean(r.original_path)).length;
        return { totalBytes, photoCount, expiredBytes: 0, expiredCount: 0 };
    }

    /** Removes original files for expired events while preserving sales/order history. */
    async cleanupExpiredOriginals(): Promise<{ removedCount: number; freedBytes: number }> {
        const db = requireDb();
        const nowIso = new Date().toISOString();
        const { data: expiredEvents, error: evErr } = await db
            .from('photo_events')
            .select('id')
            .not('originals_delete_after', 'is', null)
            .lt('originals_delete_after', nowIso);
        if (evErr) throw new Error(evErr.message);
        const eventIds = (expiredEvents || []).map((e: any) => e.id);
        if (eventIds.length === 0) return { removedCount: 0, freedBytes: 0 };

        const { data: items, error: itErr } = await db
            .from('photo_items')
            .select('id, original_path, file_size_bytes')
            .in('event_id', eventIds)
            .neq('original_path', '');
        if (itErr) throw new Error(itErr.message);
        const toClean = (items || []).filter((i: any) => Boolean(i.original_path));
        if (toClean.length === 0) return { removedCount: 0, freedBytes: 0 };

        const paths = toClean.map((i: any) => i.original_path);
        for (let idx = 0; idx < paths.length; idx += 100) {
            await db.storage.from('photo-originals').remove(paths.slice(idx, idx + 100)).catch(() => {});
        }
        const ids = toClean.map((i: any) => i.id);
        await db.from('photo_items').update({ original_path: '', file_size_bytes: 0 }).in('id', ids);
        const freedBytes = toClean.reduce((sum: number, i: any) => sum + Number(i.file_size_bytes || 0), 0);
        return { removedCount: toClean.length, freedBytes };
    }

    // ---------------------------------------------------------- payout tariff
    /**
     * Payouts share the Super Admin "Teachers' withdrawal" tariff (NCBA transfer charges) unless a dedicated
     * PHOTOGRAPHER_PAYOUT rule exists. The photographer always bears the fee.
     */
    async getPayoutFeeConfig(): Promise<ConvenienceFeeConfig> {
        let cfg = await walletService.getActiveConvenienceFeeConfig('PHOTOGRAPHER_PAYOUT');
        if (cfg.appliesTo !== 'PHOTOGRAPHER_PAYOUT' && cfg.appliesTo !== 'ALL_PAYOUTS') {
            cfg = await walletService.getActiveConvenienceFeeConfig('TEACHER_WITHDRAWAL');
        }
        return { ...cfg, feeBearer: 'TEACHER' };
    }

    /** What the photographer sees before confirming: gross, NCBA/platform transfer charge, and net to M-Pesa. */
    async previewWithdrawal(amount: number): Promise<{ grossAmount: number; transferFee: number; netAmount: number }> {
        const cfg = await this.getPayoutFeeConfig();
        const b = walletService.calculateFeeBreakdown(amount, cfg);
        const fee = round2(b.feeAmount);
        return { grossAmount: round2(amount), transferFee: fee, netAmount: round2(Math.max(0, amount - fee)) };
    }

    // ------------------------------------------------------------ photographers
    async getMyPhotographer(userId: string): Promise<Photographer | null> {
        const db = requireDb();
        const { data, error } = await db.from('photo_photographers').select('*').eq('user_id', userId).maybeSingle();
        if (error) throw new Error(error.message);
        return data ? mapPhotographer(data) : null;
    }

    async registerPhotographer(input: {
        userId: string; displayName: string; businessName?: string; phoneNumber: string;
        email?: string; mpesaPhoneNumber?: string; idNumber?: string;
    }): Promise<Photographer> {
        if (!input.displayName.trim()) throw new Error('Display name is required.');
        if (!input.phoneNumber.trim()) throw new Error('Phone number is required.');
        const db = requireDb();
        const { data, error } = await db.from('photo_photographers').insert({
            user_id: input.userId,
            display_name: input.displayName.trim(),
            business_name: input.businessName?.trim() || null,
            phone_number: input.phoneNumber.trim(),
            email: input.email?.trim() || null,
            mpesa_phone_number: (input.mpesaPhoneNumber || input.phoneNumber).trim(),
            id_number: input.idNumber?.trim() || null,
        }).select('*').single();
        if (error) throw new Error(error.message);
        return mapPhotographer(data);
    }

    /** Super Admin: list all photographers for verification / suspension. */
    async listPhotographers(): Promise<Photographer[]> {
        const db = requireDb();
        const { data, error } = await db.from('photo_photographers').select('*').order('created_at', { ascending: false });
        if (error) throw new Error(error.message);
        return (data || []).map(mapPhotographer);
    }

    async setVerification(photographerId: string, status: Photographer['verificationStatus']): Promise<void> {
        const db = requireDb();
        const { error } = await db.from('photo_photographers')
            .update({ verification_status: status, updated_at: new Date().toISOString() })
            .eq('id', photographerId);
        if (error) throw new Error(error.message);
    }

    async setCommissionOverride(photographerId: string, pct: number | null): Promise<void> {
        if (pct != null && (!isFinite(pct) || pct < 0 || pct > 100)) throw new Error('Commission must be between 0 and 100%.');
        const db = requireDb();
        const { error } = await db.from('photo_photographers')
            .update({ commission_override_pct: pct, updated_at: new Date().toISOString() })
            .eq('id', photographerId);
        if (error) throw new Error(error.message);
    }

    // ------------------------------------------------------------------- events
    async listMyEvents(photographerId: string): Promise<PhotoEvent[]> {
        const db = requireDb();
        const { data, error } = await db.from('photo_events').select('*')
            .eq('photographer_id', photographerId).order('created_at', { ascending: false });
        if (error) throw new Error(error.message);
        return (data || []).map(mapEvent);
    }

    async createEvent(photographerId: string, input: {
        title: string; eventType: string; eventDate?: string; venue?: string; description?: string;
        visibility: PhotoEvent['visibility']; pricePerPhoto: number;
        bundleSize?: number | null; bundlePrice?: number | null; fullAlbumPrice?: number | null;
        institutionId?: string | null;
    }): Promise<PhotoEvent> {
        if (!input.title.trim()) throw new Error('Event title is required.');
        if (!(input.pricePerPhoto >= 0)) throw new Error('Price per photo must be zero or more.');
        const accessCode = input.visibility === 'code'
            ? Math.random().toString(36).slice(2, 8).toUpperCase()
            : null;
        const settings = await this.getSettings();
        const retentionDays = Math.max(7, Number(settings.retentionDays ?? 90));
        const baseDate = input.eventDate ? new Date(input.eventDate) : new Date();
        const deleteAfter = new Date((isNaN(baseDate.getTime()) ? Date.now() : baseDate.getTime()) + retentionDays * 86400 * 1000).toISOString();
        const db = requireDb();
        const { data, error } = await db.from('photo_events').insert({
            photographer_id: photographerId,
            title: input.title.trim(),
            event_type: input.eventType || 'other',
            description: input.description?.trim() || null,
            event_date: input.eventDate || null,
            venue: input.venue?.trim() || null,
            slug: makeEventSlug(input.title),
            visibility: input.visibility,
            access_code: accessCode,
            price_per_photo: input.pricePerPhoto,
            bundle_size: input.bundleSize || null,
            bundle_price: input.bundlePrice ?? null,
            full_album_price: input.fullAlbumPrice ?? null,
            institution_id: input.institutionId || null,
            originals_delete_after: deleteAfter,
        }).select('*').single();
        if (error) throw new Error(error.message);
        return mapEvent(data);
    }

    async setEventStatus(eventId: string, status: PhotoEvent['status']): Promise<void> {
        const db = requireDb();
        const { error } = await db.from('photo_events')
            .update({ status, updated_at: new Date().toISOString() }).eq('id', eventId);
        if (error) throw new Error(error.message);
    }

    async getPublicEventBySlug(slug: string): Promise<PhotoEvent | null> {
        const db = requireDb();
        const { data, error } = await db.from('photo_events').select('*')
            .eq('slug', slug).eq('status', 'published').eq('visibility', 'public').maybeSingle();
        if (error) throw new Error(error.message);
        return data ? mapEvent(data) : null;
    }

    // ------------------------------------------------------------------- photos
    async listEventPhotos(eventId: string, opts?: { includeHidden?: boolean }): Promise<PhotoItem[]> {
        const db = requireDb();
        let q = db.from('photo_items').select('*').eq('event_id', eventId).order('created_at', { ascending: true });
        if (!opts?.includeHidden) q = q.eq('is_hidden', false);
        const { data, error } = await q;
        if (error) throw new Error(error.message);
        return (data || []).map(mapPhoto);
    }

    /** Creates a downscaled watermarked JPEG preview blob from an uploaded photo file. */
    async createWatermarkedPreview(file: File, watermarkText: string): Promise<{ blob: Blob; width: number; height: number }> {
        const imgUrl = URL.createObjectURL(file);
        try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('Could not read image file.'));
                el.src = imgUrl;
            });
            const maxDim = 1000;
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas is not available.');
            ctx.drawImage(img, 0, 0, w, h);

            // Diagonal tiled watermark so screenshots cannot easily crop it out
            const label = (watermarkText || DEFAULT_PHOTO_SETTINGS.watermarkText).trim();
            ctx.save();
            ctx.translate(w / 2, h / 2);
            ctx.rotate(-Math.PI / 6);
            const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.055));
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

            const blob = await new Promise<Blob>((resolve, reject) => {
                canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Failed to encode preview image.'))), 'image/jpeg', 0.78);
            });
            return { blob, width: img.naturalWidth, height: img.naturalHeight };
        } finally {
            URL.revokeObjectURL(imgUrl);
        }
    }

    /** Smart HD compression: caps oversized camera files at 3000px JPEG (~1.5-2 MB) to stretch the 50 GB quota. */
    async compressOriginalToHd(file: File): Promise<File> {
        if (file.size <= 1.5 * 1024 * 1024) return file;
        const imgUrl = URL.createObjectURL(file);
        try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('Could not read image file.'));
                el.src = imgUrl;
            });
            const maxDim = 3000;
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return file;
            ctx.drawImage(img, 0, 0, w, h);
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
            if (!blob || blob.size >= file.size) return file;
            const baseName = file.name.replace(/\.[^.]+$/, '');
            return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
        } catch {
            return file;
        } finally {
            URL.revokeObjectURL(imgUrl);
        }
    }

    /** Uploads clean original to private `photo-originals` bucket and watermarked preview to public storage. */
    async uploadEventPhoto(
        event: PhotoEvent,
        photographerId: string,
        file: File,
        watermarkText: string,
        opts?: { album?: string; caption?: string }
    ): Promise<PhotoItem> {
        const db = requireDb();
        const settings = await this.getSettings();
        const uploadFile = settings.smartHdCompression !== false ? await this.compressOriginalToHd(file) : file;

        // Enforce dedicated Photo Marketplace storage quota (default 50 GB)
        const quotaBytes = Math.max(1, Number(settings.storageQuotaGb ?? 50)) * 1024 * 1024 * 1024;
        const usage = await this.getStorageUsage();
        if (usage.totalBytes + uploadFile.size > quotaBytes) {
            throw new Error(`Photo Marketplace storage quota (${settings.storageQuotaGb ?? 50} GB) reached. Ask Super Admin to clean expired originals or increase the quota.`);
        }

        const ext = (uploadFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
        const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const originalPath = `${photographerId}/${event.id}/${uid}.${ext}`;

        const { blob: previewBlob, width, height } = await this.createWatermarkedPreview(uploadFile, watermarkText);
        const previewFile = new File([previewBlob], `${uid}_preview.jpg`, { type: 'image/jpeg' });
        const previewPath = `photo-previews/${photographerId}/${event.id}/${uid}_preview.jpg`;

        const { error: origErr } = await db.storage
            .from('photo-originals')
            .upload(originalPath, uploadFile, { contentType: uploadFile.type || 'image/jpeg', upsert: false });
        if (origErr) throw new Error(`Original upload failed: ${origErr.message}`);

        const previewUrl = await apiService.uploadFile('eduai', previewPath, previewFile, 'image/jpeg');
        if (!previewUrl) throw new Error('Preview upload failed.');

        const { data, error } = await db.from('photo_items').insert({
            event_id: event.id,
            photographer_id: photographerId,
            album: opts?.album?.trim() || null,
            caption: opts?.caption?.trim() || null,
            preview_url: previewUrl,
            thumb_url: previewUrl,
            original_path: originalPath,
            width,
            height,
            file_size_bytes: uploadFile.size,
        }).select('*').single();
        if (error) throw new Error(error.message);

        if (!event.coverPhotoUrl) {
            await db.from('photo_events').update({ cover_photo_url: previewUrl }).eq('id', event.id);
        }
        return mapPhoto(data);
    }

    async setPhotoHidden(photoId: string, isHidden: boolean): Promise<void> {
        const db = requireDb();
        const { error } = await db.from('photo_items').update({ is_hidden: isHidden }).eq('id', photoId);
        if (error) throw new Error(error.message);
    }

    async deletePhoto(photo: PhotoItem): Promise<void> {
        const db = requireDb();
        const { error } = await db.from('photo_items').delete().eq('id', photo.id);
        if (error) throw new Error(error.message);
        if (photo.originalPath) {
            await db.storage.from('photo-originals').remove([photo.originalPath]).catch(() => {});
        }
    }

    // ------------------------------------------------------------ orders / wallet
    async listMyOrders(photographerId: string): Promise<PhotoOrder[]> {
        const db = requireDb();
        const { data, error } = await db.from('photo_orders').select('*')
            .eq('photographer_id', photographerId).order('created_at', { ascending: false }).limit(200);
        if (error) throw new Error(error.message);
        return (data || []).map(mapOrder);
    }

    async listMyWithdrawals(photographerId: string): Promise<PhotoWithdrawal[]> {
        const db = requireDb();
        const { data, error } = await db.from('photo_withdrawals').select('*')
            .eq('photographer_id', photographerId).order('requested_at', { ascending: false }).limit(100);
        if (error) throw new Error(error.message);
        return (data || []).map(mapWithdrawal);
    }

    /**
     * Photographer asks to cash out. The database function re-checks verification, minimum, balance and
     * computes the transfer fee itself (the client preview is informational only), reserving the amount atomically.
     */
    async requestWithdrawal(amount: number): Promise<PhotoWithdrawal> {
        if (!(amount > 0)) throw new Error('Enter an amount to withdraw.');
        const db = requireDb();
        const { data, error } = await db.rpc('photo_request_withdrawal', { p_amount: amount });
        if (error) throw new Error(error.message);
        return mapWithdrawal(Array.isArray(data) ? data[0] : data);
    }

    /** Super Admin: withdrawals waiting to be paid out. */
    async listPendingWithdrawals(): Promise<Array<PhotoWithdrawal & { photographerName?: string }>> {
        const db = requireDb();
        const { data, error } = await db.from('photo_withdrawals')
            .select('*, photo_photographers(display_name)')
            .in('status', ['requested', 'approved', 'processing'])
            .order('requested_at', { ascending: true });
        if (error) throw new Error(error.message);
        return (data || []).map((r: any) => ({ ...mapWithdrawal(r), photographerName: r.photo_photographers?.display_name }));
    }

    async completeWithdrawal(withdrawalId: string, providerReference?: string): Promise<void> {
        const db = requireDb();
        const { error } = await db.rpc('photo_complete_withdrawal', { p_withdrawal_id: withdrawalId, p_provider_reference: providerReference || null });
        if (error) throw new Error(error.message);
    }

    async rejectWithdrawal(withdrawalId: string, reason?: string, failed = false): Promise<void> {
        const db = requireDb();
        const { error } = await db.rpc('photo_reject_withdrawal', { p_withdrawal_id: withdrawalId, p_reason: reason || null, p_failed: failed });
        if (error) throw new Error(error.message);
    }
}

export const photoMarketplaceService = new PhotoMarketplaceService();
