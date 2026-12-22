// Standalone Studio Cloud Vault service (resellable storage, separate from temporary Event Sales Storage)

/**
 * Sends an M-Pesa STK Push using the platform's existing payment gateway and polls until
 * the payer confirms (returns the M-Pesa receipt / checkout id) or fails / times out.
 */
export async function payWithMpesaStk(params: {
    phoneNumber: string;
    amount: number;
    reference: string;
    description: string;
    payerName?: string;
    metadata?: Record<string, any>;
    onStatus?: (msg: string) => void;
}): Promise<string> {
    const { apiService } = await import('./apiService');
    const stk: any = await apiService.initiateMpesaStkPush({
        phoneNumber: params.phoneNumber,
        amount: Math.ceil(params.amount),
        accountReference: params.reference.slice(0, 12),
        transactionDesc: params.description.slice(0, 60),
        payerName: params.payerName,
        metadata: { type: 'photo_vault', reference: params.reference, ...(params.metadata || {}) },
    });
    const reqId = stk?.CheckoutRequestID || stk?.checkoutRequestId || stk?.requestId || stk?.MerchantRequestID;
    if (!reqId) throw new Error(stk?.message || stk?.error || 'Could not send the M-Pesa prompt. Check the phone number and try again.');
    const rawProvider = String(stk?.provider || 'mpesa').toLowerCase();
    const provider: 'kcb' | 'mpesa' | 'ncba' =
        rawProvider === 'ncba' ? 'ncba' : rawProvider === 'kcb' ? 'kcb' : 'mpesa';
    params.onStatus?.('M-Pesa prompt sent — enter your PIN on your phone to confirm...');

    const started = Date.now();
    while (Date.now() - started < 90_000) {
        await new Promise(r => setTimeout(r, 3500));
        try {
            const st: any = await apiService.checkMpesaStkStatus(reqId, undefined, undefined, provider);
            const code = st?.ResultCode ?? st?.resultCode;
            const s = String(st?.status || '').toLowerCase();
            if (code === 0 || code === '0' || code === '00' || s === 'completed' || s === 'paid' || s === 'success' || s === 'successful') {
                return String(
                    st?.mpesaReceiptNumber ||
                    st?.MpesaReceiptNumber ||
                    st?.externalData?.MpesaReceiptNumber ||
                    st?.externalData?.ReceiptNumber ||
                    st?.transactionId ||
                    reqId
                );
            }
            if (s === 'failed' || s === 'cancelled' || (code != null && String(code) !== '' && String(code) !== '0' && String(code) !== '00' && s !== 'pending')) {
                throw new Error(st?.ResultDesc || st?.resultDesc || st?.message || 'M-Pesa payment was cancelled or failed.');
            }
        } catch (err: any) {
            if (err?.message && !/network|fetch|timeout/i.test(err.message)) throw err;
        }
    }
    throw new Error('M-Pesa confirmation timed out. If you were charged, contact support with your M-Pesa message.');
}

export interface PhotoVaultPlan {
    id: string;
    code: string;
    name: string;
    description: string;
    quotaGb: number;
    monthlyPriceKes: number;
    annualPriceKes: number;
    storageClass: 'r2_standard' | 'b2_archive' | string;
    wholesaleCostPerGbKes: number;
    maxFileSizeMb: number;
    allowRawFiles: boolean;
    allowClientGalleries: boolean;
    isPopular: boolean;
    isActive: boolean;
    sortOrder: number;
}

export interface PhotoVaultSubscription {
    id: string;
    photographerId: string;
    planId: string;
    planCode?: string;
    planName?: string;
    storageClass?: string;
    billingCycle: 'monthly' | 'annual';
    amountKes: number;
    quotaGb: number;
    status: 'active' | 'grace' | 'suspended' | 'cancelled';
    autoRenewFromWallet: boolean;
    paymentMethod: string;
    paymentRef?: string | null;
    startsAt: string;
    expiresAt: string;
    graceUntil?: string | null;
    // Admin enriched fields
    photographerName?: string;
    businessName?: string;
    phoneNumber?: string;
    usedBytes?: number;
    fileCount?: number;
}

export interface PhotoVaultFolder {
    id: string;
    photographerId: string;
    name: string;
    clientName?: string | null;
    clientPhone?: string | null;
    folderType: 'client_delivery' | 'raw_backup' | 'event_archive' | string;
    shareSlug: string;
    accessPin?: string | null;
    isShared: boolean;
    sourceEventId?: string | null;
    unlockFeeKes?: number;
    isPaymentUnlocked?: boolean;
    paymentRef?: string | null;
    selectionMode?: boolean;
    selectionLimit?: number;
    extraPhotoPriceKes?: number;
    selectionDeadline?: string | null;
    selectionSubmittedAt?: string | null;
    selectionPaymentRef?: string | null;
    selectionExtraPaidKes?: number;
    favoriteCount?: number;
    fileCount: number;
    totalBytes: number;
    createdAt: string;
}

export interface PhotoVaultFile {
    id: string;
    folderId: string;
    photographerId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storageProvider: string;
    storageKey: string;
    publicUrl?: string | null;
    previewUrl?: string | null;
    downloadUrl: string;
    isRaw: boolean;
    isClientFavorite?: boolean;
    clientNote?: string | null;
    createdAt: string;
}

export interface PhotoVaultNotification {
    id: string;
    kind: string;
    message: string;
    isRead: boolean;
    createdAt: string;
}

export interface PhotoVaultOverview {
    subscription: PhotoVaultSubscription | null;
    usedBytes: number;
    quotaGb: number;
    quotaBytes: number;
    fileCount: number;
    folders: PhotoVaultFolder[];
    plans: PhotoVaultPlan[];
    notifications: PhotoVaultNotification[];
    storageMode: string;
    providerLabel: string;
}

export interface PhotoVaultAdminOverview {
    plans: PhotoVaultPlan[];
    subscriptions: PhotoVaultSubscription[];
    metrics: {
        activeSubscribers: number;
        mrrKes: number;
        totalQuotaSoldGb: number;
        totalUsedGb: number;
        totalFiles: number;
        utilizationPct: number;
        estimatedWholesaleCostKes: number;
        estimatedGrossProfitKes: number;
        grossMarginPct: number;
        providerConfigured: boolean;
        providerName: string;
    };
}

const mapPlan = (r: any): PhotoVaultPlan => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description || '',
    quotaGb: Number(r.quota_gb || 0),
    monthlyPriceKes: Number(r.monthly_price_kes || 0),
    annualPriceKes: Number(r.annual_price_kes || 0),
    storageClass: r.storage_class || 'r2_standard',
    wholesaleCostPerGbKes: Number(r.wholesale_cost_per_gb_kes || 1.95),
    maxFileSizeMb: Number(r.max_file_size_mb || 250),
    allowRawFiles: r.allow_raw_files !== false,
    allowClientGalleries: r.allow_client_galleries !== false,
    isPopular: Boolean(r.is_popular),
    isActive: r.is_active !== false,
    sortOrder: Number(r.sort_order || 0),
});

const mapSub = (r: any): PhotoVaultSubscription => ({
    id: r.id,
    photographerId: r.photographer_id,
    planId: r.plan_id,
    planCode: r.plan_code,
    planName: r.plan_name,
    storageClass: r.storage_class,
    billingCycle: r.billing_cycle === 'annual' ? 'annual' : 'monthly',
    amountKes: Number(r.amount_kes || 0),
    quotaGb: Number(r.quota_gb || 0),
    status: r.status || 'active',
    autoRenewFromWallet: r.auto_renew_from_wallet !== false,
    paymentMethod: r.payment_method || 'wallet',
    paymentRef: r.payment_ref || null,
    startsAt: r.starts_at,
    expiresAt: r.expires_at,
    graceUntil: r.grace_until || null,
    photographerName: r.display_name,
    businessName: r.business_name,
    phoneNumber: r.phone_number,
    usedBytes: r.used_bytes != null ? Number(r.used_bytes) : undefined,
    fileCount: r.file_count != null ? Number(r.file_count) : undefined,
});

const mapFolder = (r: any): PhotoVaultFolder => ({
    id: r.id,
    photographerId: r.photographer_id,
    name: r.name,
    clientName: r.client_name || null,
    clientPhone: r.client_phone || null,
    folderType: r.folder_type || 'client_delivery',
    shareSlug: r.share_slug || '',
    accessPin: r.access_pin || null,
    isShared: Boolean(r.is_shared),
    sourceEventId: r.source_event_id || null,
    unlockFeeKes: Number(r.unlock_fee_kes || 0),
    isPaymentUnlocked: r.is_payment_unlocked !== false,
    paymentRef: r.payment_ref || null,
    selectionMode: Boolean(r.selection_mode),
    selectionLimit: Number(r.selection_limit || 0),
    extraPhotoPriceKes: Number(r.extra_photo_price_kes || 0),
    selectionDeadline: r.selection_deadline || null,
    selectionSubmittedAt: r.selection_submitted_at || null,
    selectionPaymentRef: r.selection_payment_ref || null,
    selectionExtraPaidKes: Number(r.selection_extra_paid_kes || 0),
    favoriteCount: Number(r.favorite_count || 0),
    fileCount: Number(r.file_count || 0),
    totalBytes: Number(r.total_bytes || 0),
    createdAt: r.created_at,
});

const mapFile = (r: any): PhotoVaultFile => ({
    id: r.id,
    folderId: r.folder_id,
    photographerId: r.photographer_id,
    fileName: r.file_name,
    contentType: r.content_type || 'application/octet-stream',
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: r.storage_provider || 'local_db',
    storageKey: r.storage_key,
    publicUrl: r.public_url || null,
    previewUrl: r.preview_url || null,
    downloadUrl: r.download_url || `/api/photo-vault?action=file_download&fileId=${encodeURIComponent(r.id)}`,
    isRaw: Boolean(r.is_raw),
    isClientFavorite: Boolean(r.is_client_favorite),
    clientNote: r.client_note || null,
    createdAt: r.created_at,
});

async function vaultGet<T = any>(action: string, params: Record<string, string | undefined> = {}): Promise<T> {
    const qs = new URLSearchParams({ action });
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') qs.set(k, v);
    });
    const res = await fetch(`/api/photo-vault?${qs.toString()}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Vault request failed (${res.status})`);
    return data as T;
}

async function vaultPost<T = any>(action: string, body: Record<string, any>): Promise<T> {
    const res = await fetch('/api/photo-vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Vault request failed (${res.status})`);
    return data as T;
}

const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
    });

export const photoVaultService = {
    async getMyVault(photographerId: string): Promise<PhotoVaultOverview> {
        const data = await vaultGet<any>('my_vault', { photographerId });
        return {
            subscription: data.subscription ? mapSub(data.subscription) : null,
            usedBytes: Number(data.usedBytes || 0),
            quotaGb: Number(data.quotaGb || 0),
            quotaBytes: Number(data.quotaBytes || 0),
            fileCount: Number(data.fileCount || 0),
            folders: (data.folders || []).map(mapFolder),
            plans: (data.plans || []).map(mapPlan),
            notifications: (data.notifications || []).map((n: any) => ({
                id: n.id,
                kind: n.kind,
                message: n.message,
                isRead: Boolean(n.is_read),
                createdAt: n.created_at,
            })),
            storageMode: data.storageMode || 'local_db',
            providerLabel: data.providerLabel || 'Local Vault Storage',
        };
    },

    async getAdminOverview(): Promise<PhotoVaultAdminOverview> {
        const data = await vaultGet<any>('admin_overview');
        return {
            plans: (data.plans || []).map(mapPlan),
            subscriptions: (data.subscriptions || []).map(mapSub),
            metrics: data.metrics,
        };
    },

    async savePlan(plan: Partial<PhotoVaultPlan> & { code: string; name: string }): Promise<PhotoVaultPlan> {
        const data = await vaultPost<any>('plan_save', plan);
        return mapPlan(data.plan);
    },

    async subscribe(params: {
        photographerId: string;
        planId: string;
        billingCycle: 'monthly' | 'annual';
        paymentMethod: 'wallet' | 'mpesa' | 'admin_grant';
        paymentRef?: string;
        autoRenewFromWallet?: boolean;
    }): Promise<PhotoVaultSubscription> {
        const data = await vaultPost<any>('subscribe', params);
        return mapSub(data.subscription);
    },

    async createFolder(params: {
        photographerId: string;
        name: string;
        clientName?: string;
        clientPhone?: string;
        folderType?: 'client_delivery' | 'print_selection' | 'raw_backup' | 'event_archive';
        accessPin?: string;
        isShared?: boolean;
        unlockFeeKes?: number;
        selectionMode?: boolean;
        selectionLimit?: number;
        extraPhotoPriceKes?: number;
        selectionDeadline?: string | null;
    }): Promise<PhotoVaultFolder> {
        const data = await vaultPost<any>('folder_create', params);
        return mapFolder(data.folder);
    },

    async updateFolder(params: {
        folderId: string;
        photographerId: string;
        name?: string;
        clientName?: string;
        accessPin?: string | null;
        isShared?: boolean;
        selectionMode?: boolean;
        selectionLimit?: number;
        extraPhotoPriceKes?: number;
        selectionDeadline?: string | null;
    }): Promise<PhotoVaultFolder> {
        const data = await vaultPost<any>('folder_update', params);
        return mapFolder(data.folder);
    },

    async deleteFolder(folderId: string, photographerId: string): Promise<void> {
        await vaultPost('folder_delete', { folderId, photographerId });
    },

    async listFolderFiles(folderId: string, photographerId: string): Promise<PhotoVaultFile[]> {
        const data = await vaultGet<any>('folder_files', { folderId, photographerId });
        return (data.files || []).map(mapFile);
    },

    async uploadVaultFile(photographerId: string, folderId: string, file: File): Promise<PhotoVaultFile> {
        const presign = await vaultPost<any>('file_presign', {
            photographerId,
            folderId,
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
        });

        if (presign.mode === 'presigned' && presign.uploadUrl) {
            const putRes = await fetch(presign.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': file.type || 'application/octet-stream' },
                body: file,
            });
            if (!putRes.ok) {
                throw new Error(`Direct cloud upload failed (${putRes.status}). Check R2/S3 CORS settings.`);
            }
            const committed = await vaultPost<any>('file_commit', {
                photographerId,
                folderId,
                fileName: file.name,
                contentType: file.type || 'application/octet-stream',
                sizeBytes: file.size,
                storageProvider: presign.storageProvider,
                storageKey: presign.storageKey,
                publicUrl: presign.publicUrl || null,
            });
            return mapFile(committed.file);
        }

        // Local fallback mode
        const dataBase64 = await fileToBase64(file);
        const committed = await vaultPost<any>('file_commit', {
            photographerId,
            folderId,
            fileName: file.name,
            contentType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            storageProvider: 'local_db',
            storageKey: presign.storageKey,
            dataBase64,
        });
        return mapFile(committed.file);
    },

    async deleteFile(fileId: string, photographerId: string): Promise<void> {
        await vaultPost('file_delete', { fileId, photographerId });
    },

    async archiveEventToVault(photographerId: string, eventId: string): Promise<{ folder: PhotoVaultFolder; archivedCount: number; archivedBytes: number }> {
        const data = await vaultPost<any>('archive_event', { photographerId, eventId });
        return {
            folder: mapFolder(data.folder),
            archivedCount: Number(data.archivedCount || 0),
            archivedBytes: Number(data.archivedBytes || 0),
        };
    },

    async getPublicGallery(slug: string, pin?: string): Promise<any> {
        if (!pin && typeof window !== 'undefined') {
            const pref = (window as any).__vaultGalleryPrefetch;
            if (pref && pref.slug === slug && pref.promise) {
                delete (window as any).__vaultGalleryPrefetch;
                try {
                    const data = await pref.promise;
                    if (data) return data;
                } catch {
                    // Fall through to normal fetch on prefetch error
                }
            }
        }
        return vaultGet<any>('public_gallery', { slug, pin });
    },

    async unlockPublicGallery(slug: string, paymentRef: string, clientPhone?: string): Promise<any> {
        return vaultPost<any>('unlock_gallery', { slug, paymentRef, clientPhone });
    },

    async toggleFavorite(slug: string, fileId: string, isFavorite?: boolean, clientNote?: string): Promise<{ id: string; is_client_favorite: boolean; client_note?: string | null }> {
        const data = await vaultPost<any>('toggle_favorite', { slug, fileId, isFavorite, clientNote });
        return data.file;
    },

    async submitSelection(slug: string, paymentRef?: string, clientPhone?: string): Promise<{ ok: boolean; selectedCount: number; extraCount: number; extraFeeKes: number; submittedAt: string }> {
        return vaultPost<any>('submit_selection', { slug, paymentRef, clientPhone });
    },

    async reopenSelection(folderId: string, photographerId: string): Promise<PhotoVaultFolder> {
        const data = await vaultPost<any>('reopen_selection', { folderId, photographerId });
        return mapFolder(data.folder);
    },

    async activatePersonalVault(params: {
        clientPhone: string;
        clientName?: string;
        accessPin?: string;
        billingCycle?: 'monthly' | 'annual';
        planCode?: 'personal_40gb' | 'starter_100gb';
        paymentRef: string;
        sourceSlug?: string;
        orderRef?: string;
        originUrl?: string;
    }): Promise<{
        ok: boolean;
        personalSlug: string;
        personalUrl: string;
        quotaGb: number;
        amountKes: number;
        copiedCount: number;
        expiresAt: string;
    }> {
        return vaultPost<any>('activate_personal_vault', params);
    },

    async uploadPersonalVaultFile(slug: string, pin: string, file: File): Promise<{ duplicate?: boolean; file?: any }> {
        const presign = await vaultPost<any>('personal_upload_presign', {
            slug,
            pin,
            fileName: file.name,
            contentType: file.type || 'image/jpeg',
            sizeBytes: file.size,
        });
        if (presign.duplicate) return { duplicate: true };

        if (presign.mode === 'presigned_put' && presign.uploadUrl) {
            const putResp = await fetch(presign.uploadUrl, {
                method: 'PUT',
                body: file,
            });
            if (!putResp.ok) {
                throw new Error(`Cloud upload failed (${putResp.status}). Please retry.`);
            }
            const committed = await vaultPost<any>('personal_upload_commit', {
                slug,
                pin,
                fileName: file.name,
                contentType: file.type || 'image/jpeg',
                sizeBytes: file.size,
                storageProvider: presign.storageProvider,
                storageKey: presign.storageKey,
                publicUrl: presign.publicUrl || null,
            });
            return { file: committed.file };
        }

        const dataBase64 = await fileToBase64(file);
        const committed = await vaultPost<any>('personal_upload_commit', {
            slug,
            pin,
            fileName: file.name,
            contentType: file.type || 'image/jpeg',
            sizeBytes: file.size,
            storageProvider: 'local_db',
            storageKey: presign.storageKey,
            dataBase64,
        });
        return { file: committed.file };
    },

    async deletePersonalVaultFile(slug: string, pin: string, fileId: string): Promise<void> {
        await vaultPost('personal_file_delete', { slug, pin, fileId });
    },

    async renewPersonalVault(params: {
        slug: string;
        pin?: string;
        planCode: 'personal_40gb' | 'starter_100gb';
        billingCycle: 'monthly' | 'annual';
        paymentRef: string;
    }): Promise<{ ok: boolean; quotaGb: number; expiresAt: string }> {
        return vaultPost<any>('personal_renew', params);
    },

    async createPersonalAlbum(slug: string, pin: string, albumName: string): Promise<{
        album: { id: string; name: string; share_slug: string; file_count: number; created_at: string };
    }> {
        return vaultPost<any>('personal_create_album', { slug, pin, albumName });
    },

    async lookupPersonalVault(phone: string, pin?: string): Promise<{
        requiresPin: boolean;
        ownerName?: string;
        albumCount?: number;
        albums: Array<{ id: string; name: string; share_slug: string; file_count: number; created_at: string }>;
    }> {
        return vaultPost<any>('personal_vault_lookup', { phone, pin: pin || '' });
    },

    async updatePersonalVaultSettings(params: {
        slug: string;
        pin?: string;
        albumName?: string;
        newPin?: string;
    }): Promise<{ ok: boolean; albumName: string; hasPin: boolean }> {
        return vaultPost<any>('personal_update_settings', params);
    },

    async bulkPersonalVaultAction(params: {
        slug: string;
        pin?: string;
        fileIds: string[];
        operation: 'delete' | 'move';
        targetFolderId?: string;
    }): Promise<{ ok: boolean; affectedCount: number }> {
        return vaultPost<any>('personal_bulk_action', params);
    },

    async testStorage(): Promise<{
        ok: boolean;
        hint?: string;
        results: Array<{
            provider: string;
            mode: string;
            bucket: string;
            endpoint: string;
            region: string;
            accessKeyLength: number;
            secretKeyLength: number;
            putStatus: number | null;
            getStatus: number | null;
            deleteStatus: number | null;
            corsOriginHeader: string | null;
            errorCode: string | null;
            errorMessage: string | null;
            hint: string | null;
            ok: boolean;
        }>;
    }> {
        return vaultPost('test_storage', {});
    },
};
