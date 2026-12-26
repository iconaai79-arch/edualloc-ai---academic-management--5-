export type ReferralCommissionMode = 'percent_sale' | 'percent_margin' | 'flat_per_unit';

export interface ReferralProgramConfig {
    enabled: boolean;
    mode: ReferralCommissionMode;
    ratePercent: number;
    flatAmount: number;
    attributionDays: number;
}

export const DEFAULT_REFERRAL_CONFIG: ReferralProgramConfig = {
    enabled: true,
    mode: 'percent_sale',
    ratePercent: 3,
    flatAmount: 200,
    attributionDays: 30
};

export interface StoredReferral {
    code: string;
    clickedAt: number;
    expiresAt: number;
}

const REF_STORAGE_KEY = 'eduai_marketplace_ref';

/**
 * Generates a deterministic, share-friendly uppercase referral code for a staff user
 * (e.g. "MARY4F2A"). If the user already has a saved code in metadata, callers should prefer it.
 */
export function generateStaffReferralCode(user: {
    id?: string;
    name?: string;
    email?: string;
    metadata?: Record<string, any>;
}): string {
    const saved = String(user?.metadata?.referralCode || user?.metadata?.referral_code || '').trim().toUpperCase();
    if (/^[A-Z0-9_-]{4,20}$/.test(saved)) return saved;

    const baseName = String(user?.name || user?.email?.split('@')[0] || 'STAFF')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5) || 'STAFF';

    const seed = String(user?.id || user?.email || user?.name || '0');
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
        hash ^= seed.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const suffix = (hash >>> 0).toString(36).toUpperCase().slice(-4).padStart(4, '0');
    return `${baseName}${suffix}`;
}

export function buildStaffReferralUrl(
    origin: string,
    code: string,
    options: { storeSlug?: string; productId?: string } = {}
): string {
    const cleanOrigin = String(origin || '').replace(/\/+$/, '');
    const cleanCode = String(code || '').trim().toUpperCase();
    const params = new URLSearchParams();
    if (options.storeSlug) {
        params.set('store', options.storeSlug);
    } else {
        params.set('view', 'marketplace');
    }
    if (options.productId) {
        params.set('product', options.productId);
    }
    if (cleanCode) {
        params.set('ref', cleanCode);
    }
    return `${cleanOrigin}/?${params.toString()}`;
}

export function buildWhatsAppShareUrl(message: string): string {
    return `https://wa.me/?text=${encodeURIComponent(String(message || '').trim())}`;
}

export function normalizeReferralConfig(raw?: Partial<ReferralProgramConfig> | null): ReferralProgramConfig {
    const r = raw || {};
    const mode: ReferralCommissionMode =
        r.mode === 'percent_margin' || r.mode === 'flat_per_unit' || r.mode === 'percent_sale'
            ? r.mode
            : DEFAULT_REFERRAL_CONFIG.mode;
    return {
        enabled: r.enabled !== undefined ? Boolean(r.enabled) : DEFAULT_REFERRAL_CONFIG.enabled,
        mode,
        ratePercent: Math.max(0, Math.min(100, Number.isFinite(Number(r.ratePercent)) ? Number(r.ratePercent) : DEFAULT_REFERRAL_CONFIG.ratePercent)),
        flatAmount: Math.max(0, Number.isFinite(Number(r.flatAmount)) ? Number(r.flatAmount) : DEFAULT_REFERRAL_CONFIG.flatAmount),
        attributionDays: Math.max(1, Math.min(180, Number.isFinite(Number(r.attributionDays)) ? Number(r.attributionDays) : DEFAULT_REFERRAL_CONFIG.attributionDays))
    };
}

/**
 * Calculates commission earned on a referred sale/order.
 */
export function calculateReferralCommission(
    config: Partial<ReferralProgramConfig> | null | undefined,
    sale: { basePrice: number; soldPrice: number; quantity: number }
): number {
    const cfg = normalizeReferralConfig(config);
    if (!cfg.enabled) return 0;

    const qty = Math.max(0, Number(sale.quantity || 0));
    const base = Math.max(0, Number(sale.basePrice || 0));
    const sold = Math.max(0, Number(sale.soldPrice || 0));
    if (qty <= 0 || sold <= 0) return 0;

    let amount = 0;
    if (cfg.mode === 'percent_sale') {
        amount = sold * qty * (cfg.ratePercent / 100);
    } else if (cfg.mode === 'percent_margin') {
        const margin = Math.max(0, (sold - base) * qty);
        amount = margin * (cfg.ratePercent / 100);
    } else if (cfg.mode === 'flat_per_unit') {
        amount = qty * cfg.flatAmount;
    }

    return Math.round(amount * 100) / 100;
}

/**
 * Guards against staff earning commission by buying through their own referral link.
 */
export function isSelfReferral(
    agent: { phoneNumber?: string; phone_number?: string; email?: string } | null | undefined,
    buyerPhone?: string,
    buyerEmail?: string
): boolean {
    if (!agent) return false;
    const agentEmail = String(agent.email || '').trim().toLowerCase();
    const cleanBuyerEmail = String(buyerEmail || '').trim().toLowerCase();
    if (agentEmail && cleanBuyerEmail && agentEmail === cleanBuyerEmail) return true;

    const agentDigits = String(agent.phoneNumber || agent.phone_number || '').replace(/\D/g, '');
    const buyerDigits = String(buyerPhone || '').replace(/\D/g, '');
    if (agentDigits.length >= 9 && buyerDigits.length >= 9) {
        return agentDigits.slice(-9) === buyerDigits.slice(-9);
    }
    return false;
}

/**
 * Captures `?ref=CODE` from the browser URL into localStorage (last-click wins).
 */
export function captureReferralFromUrl(attributionDays = 30): StoredReferral | null {
    if (typeof window === 'undefined') return null;
    try {
        const params = new URLSearchParams(window.location.search);
        const rawCode = String(params.get('ref') || '').trim().toUpperCase();
        if (rawCode && /^[A-Z0-9_-]{3,24}$/.test(rawCode)) {
            const now = Date.now();
            const days = Math.max(1, Math.min(180, Number(attributionDays) || 30));
            const record: StoredReferral = {
                code: rawCode,
                clickedAt: now,
                expiresAt: now + days * 24 * 60 * 60 * 1000
            };
            localStorage.setItem(REF_STORAGE_KEY, JSON.stringify(record));
            return record;
        }
    } catch {
        // Ignore storage restrictions
    }
    return getStoredReferral();
}

export function getStoredReferral(): StoredReferral | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(REF_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as StoredReferral;
        if (!parsed?.code || !parsed?.expiresAt || Date.now() > Number(parsed.expiresAt)) {
            localStorage.removeItem(REF_STORAGE_KEY);
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}
