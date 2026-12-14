import type { KcbConfig, RetailStore, RetailStoreKcbMode, RetailStoreKcbOverride } from '../types';

export interface ResolvedRetailKcb {
    mode: RetailStoreKcbMode;
    isStoreOverride: boolean;
    effectiveConfig: Partial<KcbConfig>;
    creditAccountIdentifier: string;
    referencePrefix: string;
    displayLabel: string;
    formatOrderRef: (baseRef: string) => string;
}

/**
 * Extracts a store's KCB override from either `store.kcbConfig`, snake_case `kcb_config`,
 * or nested inside `store.mpesaConfig.kcbConfig` (zero-migration JSONB storage).
 */
export function extractStoreKcbOverride(store?: RetailStore | null): RetailStoreKcbOverride | null {
    if (!store) return null;
    const rawMpesa: any = (store as any).mpesa_config || store.mpesaConfig || {};
    const rawKcb: any = store.kcbConfig || (store as any).kcb_config || rawMpesa.kcbConfig || rawMpesa.kcb_config || null;
    if (!rawKcb || typeof rawKcb !== 'object') return null;
    return rawKcb as RetailStoreKcbOverride;
}

const cleanStr = (v: any): string => (typeof v === 'string' ? v.trim() : '');

/**
 * Merges Head Office KCB config with a Retail Store / Branch override:
 * - `inherit`: uses Head Office KCB config untouched
 * - `account_only`: inherits Head Office API credentials (`appKey`, `appSecret`, `baseUrl`, `environment`)
 *    and overrides routing fields (`creditAccountIdentifier`, `tillNumber`, `shortCode`, `organizationShortCode`, `sharedShortCode`)
 * - `dedicated`: uses the branch's own full KCB credentials with Head Office fallback only for empty URLs
 */
export function resolveRetailStoreKcbConfig(
    institutionKcb?: Partial<KcbConfig> | null,
    store?: RetailStore | null,
    fallbackInstitutionId?: string
): ResolvedRetailKcb {
    const base: Partial<KcbConfig> = institutionKcb ? { ...institutionKcb } : {};
    const override = extractStoreKcbOverride(store);
    const mode: RetailStoreKcbMode = override?.mode || 'inherit';

    const storePrefix = cleanStr(override?.referencePrefix)
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 5);

    const formatOrderRef = (baseRef: string) => {
        const cleanBase = String(baseRef || '').replace(/[^a-zA-Z0-9-]/g, '');
        if (!storePrefix) return cleanBase;
        if (cleanBase.toUpperCase().startsWith(`${storePrefix}-`)) return cleanBase;
        return `${storePrefix}-${cleanBase}`.slice(0, 16);
    };

    if (!override || mode === 'inherit') {
        const acct = cleanStr(base.creditAccountIdentifier) || cleanStr(base.tillNumber) || cleanStr(base.shortCode) || fallbackInstitutionId || '';
        return {
            mode: 'inherit',
            isStoreOverride: false,
            effectiveConfig: base,
            creditAccountIdentifier: acct,
            referencePrefix: storePrefix,
            displayLabel: acct ? `Head Office KCB (${acct})` : 'Head Office KCB Account',
            formatOrderRef,
        };
    }

    if (mode === 'account_only') {
        const effectiveConfig: Partial<KcbConfig> = {
            ...base,
            ...(cleanStr(override.creditAccountIdentifier) ? { creditAccountIdentifier: cleanStr(override.creditAccountIdentifier) } : {}),
            ...(cleanStr(override.tillNumber) ? { tillNumber: cleanStr(override.tillNumber) } : {}),
            ...(cleanStr(override.shortCode) ? { shortCode: cleanStr(override.shortCode) } : {}),
            ...(cleanStr(override.organizationShortCode) ? { organizationShortCode: cleanStr(override.organizationShortCode) } : {}),
            ...(override.sharedShortCode !== undefined ? { sharedShortCode: override.sharedShortCode } : {}),
        };
        const acct = cleanStr(override.creditAccountIdentifier)
            || cleanStr(override.tillNumber)
            || cleanStr(override.shortCode)
            || cleanStr(base.creditAccountIdentifier)
            || fallbackInstitutionId
            || '';
        return {
            mode: 'account_only',
            isStoreOverride: true,
            effectiveConfig,
            creditAccountIdentifier: acct,
            referencePrefix: storePrefix,
            displayLabel: `${store?.name || 'Branch'} KCB (${acct || 'Custom Account'})`,
            formatOrderRef,
        };
    }

    // mode === 'dedicated'
    const effectiveConfig: Partial<KcbConfig> = {
        ...base,
        ...Object.fromEntries(
            Object.entries(override).filter(([k, v]) => k !== 'mode' && k !== 'referencePrefix' && v !== '' && v !== undefined && v !== null)
        ),
    };
    const acct = cleanStr(effectiveConfig.creditAccountIdentifier)
        || cleanStr(effectiveConfig.tillNumber)
        || cleanStr(effectiveConfig.shortCode)
        || fallbackInstitutionId
        || '';

    return {
        mode: 'dedicated',
        isStoreOverride: true,
        effectiveConfig,
        creditAccountIdentifier: acct,
        referencePrefix: storePrefix,
        displayLabel: `${store?.name || 'Branch'} Dedicated KCB (${acct || effectiveConfig.shortCode || 'Custom API'})`,
        formatOrderRef,
    };
}
