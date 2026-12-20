// Studio Client SMS service (resellable SMS credit wallet for photographers)
import { apiService } from './apiService';

export interface PhotoSmsBundle {
    id: string;
    code: string;
    name: string;
    description: string;
    credits: number;
    priceKes: number;
    wholesaleCostPerSmsKes: number;
    isPopular: boolean;
    isActive: boolean;
    sortOrder: number;
}

export interface PhotoSmsSettings {
    senderSignature: string;
    autoGalleryDelivery: boolean;
    autoBookingConfirmed: boolean;
    autoBookingReminder: boolean;
    autoOrderReceipt: boolean;
    autoPrintReady: boolean;
    tplGalleryDelivery: string;
    tplBookingConfirmed: string;
    tplOrderReceipt: string;
    tplPrintReady: string;
}

export interface PhotoSmsLog {
    id: string;
    recipientPhone: string;
    recipientName?: string | null;
    triggerKind: string;
    message: string;
    encoding: 'GSM-7' | 'UCS-2' | string;
    segments: number;
    creditsUsed: number;
    status: 'sent' | 'refunded' | 'failed' | string;
    gatewayRef?: string | null;
    errorMessage?: string | null;
    createdAt: string;
}

export interface PhotoSmsClientOption {
    id: string;
    name: string;
    phoneNumber: string;
}

export interface PhotoSmsOverview {
    credits: number;
    welcomeBonusGranted: boolean;
    welcomeBonusAmount: number;
    availableBalance: number;
    gatewayConfigured: boolean;
    bundles: PhotoSmsBundle[];
    settings: PhotoSmsSettings;
    defaultTemplates: {
        gallery_delivery: string;
        booking_confirmed: string;
        order_receipt: string;
        print_ready: string;
    };
    logs: PhotoSmsLog[];
    clients: PhotoSmsClientOption[];
    stats: {
        totalSent: number;
        sentThisMonth: number;
        creditsSpent: number;
    };
    pastBuyerCount: number;
}

export interface PhotoSmsAdminOverview {
    bundles: PhotoSmsBundle[];
    purchases: {
        id: string;
        photographerId: string;
        studioName: string;
        bundleName: string;
        credits: number;
        amountKes: number;
        paymentMethod: string;
        paymentRef?: string | null;
        createdAt: string;
    }[];
    studios: {
        id: string;
        studioName: string;
        phoneNumber: string;
        smsCredits: number;
        sentCount: number;
        creditsSpent: number;
    }[];
    metrics: {
        totalRevenueKes: number;
        totalCreditsSold: number;
        totalCreditsSent: number;
        totalMessagesSent: number;
        avgWholesaleCostKes: number;
        estimatedWholesaleCostKes: number;
        estimatedGrossProfitKes: number;
        grossMarginPct: number;
        gatewayConfigured: boolean;
    };
}

const GSM7_BASIC = new Set(
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
);
const GSM7_EXTENDED = new Set('^{}\\[~]|€\f');

/** Exact mirror of server segment billing so the UI preview always matches charges. */
export function countSmsSegments(text: string): {
    chars: number;
    encoding: 'GSM-7' | 'UCS-2';
    segments: number;
    perSegment: number;
} {
    const str = String(text || '');
    if (!str.length) return { chars: 0, encoding: 'GSM-7', segments: 0, perSegment: 160 };

    let isGsm7 = true;
    let septets = 0;
    for (const ch of str) {
        if (GSM7_BASIC.has(ch)) septets += 1;
        else if (GSM7_EXTENDED.has(ch)) septets += 2;
        else {
            isGsm7 = false;
            break;
        }
    }

    if (isGsm7) {
        if (septets <= 160) return { chars: septets, encoding: 'GSM-7', segments: 1, perSegment: 160 };
        return { chars: septets, encoding: 'GSM-7', segments: Math.ceil(septets / 153), perSegment: 153 };
    }
    const units = str.length;
    if (units <= 70) return { chars: units, encoding: 'UCS-2', segments: 1, perSegment: 70 };
    return { chars: units, encoding: 'UCS-2', segments: Math.ceil(units / 67), perSegment: 67 };
}

const mapBundle = (r: any): PhotoSmsBundle => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description || '',
    credits: Number(r.credits || 0),
    priceKes: Number(r.price_kes || 0),
    wholesaleCostPerSmsKes: Number(r.wholesale_cost_per_sms_kes || 0.45),
    isPopular: Boolean(r.is_popular),
    isActive: r.is_active !== false,
    sortOrder: Number(r.sort_order || 0),
});

const mapLog = (r: any): PhotoSmsLog => ({
    id: r.id,
    recipientPhone: r.recipient_phone,
    recipientName: r.recipient_name || null,
    triggerKind: r.trigger_kind || 'manual',
    message: r.message || '',
    encoding: r.encoding || 'GSM-7',
    segments: Number(r.segments || 1),
    creditsUsed: Number(r.credits_used || 0),
    status: r.status || 'sent',
    gatewayRef: r.gateway_ref || null,
    errorMessage: r.error_message || null,
    createdAt: r.created_at,
});

async function apiJson(url: string, init?: RequestInit) {
    const token = await apiService.getAuthToken().catch(() => null);
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string> || {}) };
    if (token && !headers['Authorization']) headers['Authorization'] = `Bearer ${token}`;
    const resp = await fetch(url, { ...init, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error || `Request failed (${resp.status})`);
    return data;
}

export const photoSmsService = {
    async getOverview(photographerId: string): Promise<PhotoSmsOverview> {
        const d = await apiJson(`/api/photo-sms?action=overview&photographerId=${encodeURIComponent(photographerId)}`);
        return {
            credits: Number(d.credits || 0),
            welcomeBonusGranted: Boolean(d.welcomeBonusGranted),
            welcomeBonusAmount: Number(d.welcomeBonusAmount || 10),
            availableBalance: Number(d.availableBalance || 0),
            gatewayConfigured: Boolean(d.gatewayConfigured),
            bundles: (d.bundles || []).map(mapBundle),
            settings: d.settings,
            defaultTemplates: d.defaultTemplates,
            logs: (d.logs || []).map(mapLog),
            clients: (d.clients || []).map((c: any) => ({
                id: c.id,
                name: c.name,
                phoneNumber: c.phone_number,
            })),
            stats: {
                totalSent: Number(d.stats?.total_sent || 0),
                sentThisMonth: Number(d.stats?.sent_this_month || 0),
                creditsSpent: Number(d.stats?.credits_spent || 0),
            },
            pastBuyerCount: Number(d.pastBuyerCount || 0),
        };
    },

    async buyBundle(params: {
        photographerId: string;
        bundleId: string;
        paymentMethod: 'wallet' | 'mpesa';
        paymentRef?: string;
    }) {
        return apiJson('/api/photo-sms?action=buy_bundle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async saveSettings(photographerId: string, settings: PhotoSmsSettings) {
        return apiJson('/api/photo-sms?action=save_settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photographerId, ...settings }),
        });
    },

    async sendSms(params: {
        photographerId: string;
        recipientPhone: string;
        recipientName?: string;
        message: string;
        triggerKind?: string;
    }) {
        return apiJson('/api/photo-sms?action=send_sms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async sendVaultLink(params: {
        photographerId: string;
        folderId: string;
        recipientPhone: string;
        customMessage?: string;
        originUrl?: string;
    }) {
        return apiJson('/api/photo-sms?action=send_vault_link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async sendBroadcast(params: {
        photographerId: string;
        audience: 'all_clients' | 'selected' | 'past_buyers';
        clientIds?: string[];
        message: string;
    }) {
        return apiJson('/api/photo-sms?action=broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async getAdminOverview(): Promise<PhotoSmsAdminOverview> {
        const d = await apiJson('/api/photo-sms?action=admin_overview');
        return {
            bundles: (d.bundles || []).map(mapBundle),
            purchases: (d.purchases || []).map((p: any) => ({
                id: p.id,
                photographerId: p.photographer_id,
                studioName: p.business_name || p.display_name || 'Studio',
                bundleName: p.bundle_name || (p.payment_method === 'admin_grant' ? 'Admin Grant' : 'Custom Pack'),
                credits: Number(p.credits || 0),
                amountKes: Number(p.amount_kes || 0),
                paymentMethod: p.payment_method || 'mpesa',
                paymentRef: p.payment_ref || null,
                createdAt: p.created_at,
            })),
            studios: (d.studios || []).map((s: any) => ({
                id: s.id,
                studioName: s.business_name || s.display_name || 'Studio',
                phoneNumber: s.phone_number || '',
                smsCredits: Number(s.sms_credits || 0),
                sentCount: Number(s.sent_count || 0),
                creditsSpent: Number(s.credits_spent || 0),
            })),
            metrics: d.metrics,
        };
    },

    async saveBundle(bundle: Partial<PhotoSmsBundle> & { code: string; name: string }) {
        return apiJson('/api/photo-sms?action=bundle_save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bundle),
        });
    },

    async adminTopup(photographerId: string, credits: number, note?: string) {
        return apiJson('/api/photo-sms?action=admin_topup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photographerId, credits, note }),
        });
    },
};
