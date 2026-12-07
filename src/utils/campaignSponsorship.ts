import { apiService } from '../services/apiService';

export type SponsorshipTier = 'ward' | 'constituency' | 'county' | 'national';
export type SponsorshipDuration = 7 | 14 | 30;
export type SponsorshipStatus = 'pending' | 'approved' | 'paused' | 'rejected';

export interface CampaignSponsorshipConfig {
    wardWeeklyKes: number;
    constituencyWeeklyKes: number;
    countyWeeklyKes: number;
    nationalWeeklyKes: number;
    twoWeekDiscountPct: number;
    monthlyDiscountPct: number;
    requireApproval: boolean;
    sponsoredOnlyInHero: boolean;
    mpesaPaybill: string;
    mpesaAccountPrefix: string;
    updatedAt?: string;
}

export interface SponsoredPosterPlacement {
    id: string;
    campaignId?: string;
    candidateName: string;
    position: string;
    partyName: string;
    county: string;
    constituency?: string;
    ward?: string;
    tagline: string;
    agendas: string[];
    manifestoText?: string;
    posterImage?: string;
    inviteSlug?: string;
    tier: SponsorshipTier;
    durationDays: SponsorshipDuration;
    amountKes: number;
    mpesaCode: string;
    contactPhone: string;
    status: SponsorshipStatus;
    startsAt?: string;
    expiresAt?: string;
    views: number;
    clicks: number;
    createdAt: string;
}

export const DEFAULT_SPONSORSHIP_CONFIG: CampaignSponsorshipConfig = {
    wardWeeklyKes: 2500,
    constituencyWeeklyKes: 5000,
    countyWeeklyKes: 12000,
    nationalWeeklyKes: 25000,
    twoWeekDiscountPct: 10,
    monthlyDiscountPct: 20,
    requireApproval: true,
    sponsoredOnlyInHero: false,
    mpesaPaybill: '522533',
    mpesaAccountPrefix: 'CAMPAIGN',
};

const SCOPE_ID = 'global_campaign_hub';
const CONFIG_IMS_ID = `ims_campaign_sponsorship_config_${SCOPE_ID}`;
const POSTERS_IMS_ID = `ims_campaign_sponsored_posters_${SCOPE_ID}`;

export function calculateSponsorshipPrice(
    config: CampaignSponsorshipConfig,
    tier: SponsorshipTier,
    durationDays: SponsorshipDuration
): number {
    const weeklyBase =
        tier === 'ward'
            ? config.wardWeeklyKes
            : tier === 'constituency'
            ? config.constituencyWeeklyKes
            : tier === 'county'
            ? config.countyWeeklyKes
            : config.nationalWeeklyKes;

    const weeks = durationDays === 7 ? 1 : durationDays === 14 ? 2 : 4;
    const raw = weeklyBase * weeks;
    const discount =
        durationDays === 14
            ? config.twoWeekDiscountPct
            : durationDays === 30
            ? config.monthlyDiscountPct
            : 0;
    return Math.round(raw * (1 - Math.max(0, Math.min(80, discount)) / 100));
}

export function isPlacementActive(p: SponsoredPosterPlacement, nowMs = Date.now()): boolean {
    if (p.status !== 'approved') return false;
    if (!p.expiresAt) return true;
    const exp = Date.parse(p.expiresAt);
    return Number.isFinite(exp) ? exp > nowMs : true;
}

export async function fetchSponsorshipConfig(): Promise<CampaignSponsorshipConfig> {
    try {
        const rows = await apiService.fetchModuleRecords<any>('institution_module_states', SCOPE_ID);
        const match = (rows || []).find(
            (r: any) => r && (r.id === CONFIG_IMS_ID || r.moduleId === 'campaign_sponsorship_config' || r.module_id === 'campaign_sponsorship_config')
        );
        const data = match?.stateData || match?.state_data || match?.data || match?.settings;
        if (data && typeof data === 'object') {
            return { ...DEFAULT_SPONSORSHIP_CONFIG, ...data };
        }
    } catch {}
    return DEFAULT_SPONSORSHIP_CONFIG;
}

export async function saveSponsorshipConfig(config: CampaignSponsorshipConfig): Promise<void> {
    const next = { ...config, updatedAt: new Date().toISOString() };
    await apiService.saveModuleRecord('institution_module_states', {
        id: CONFIG_IMS_ID,
        institution_id: SCOPE_ID,
        institutionId: SCOPE_ID,
        module_id: 'campaign_sponsorship_config',
        moduleId: 'campaign_sponsorship_config',
        moduleName: 'Campaign Sponsorship Pricing & Rules',
        status: 'active',
        data: next,
        settings: next,
        stateData: next,
        updated_at: next.updatedAt,
    });
}

export async function fetchSponsoredPosters(): Promise<SponsoredPosterPlacement[]> {
    try {
        const rows = await apiService.fetchModuleRecords<any>('institution_module_states', SCOPE_ID);
        const match = (rows || []).find(
            (r: any) => r && (r.id === POSTERS_IMS_ID || r.moduleId === 'campaign_sponsored_posters' || r.module_id === 'campaign_sponsored_posters')
        );
        const container = match?.stateData || match?.state_data || match?.data || match?.settings;
        if (Array.isArray(container?.records)) {
            return container.records;
        }
    } catch {}
    return [];
}

export async function saveSponsoredPosters(records: SponsoredPosterPlacement[]): Promise<void> {
    const payload = { records };
    await apiService.saveModuleRecord('institution_module_states', {
        id: POSTERS_IMS_ID,
        institution_id: SCOPE_ID,
        institutionId: SCOPE_ID,
        module_id: 'campaign_sponsored_posters',
        moduleId: 'campaign_sponsored_posters',
        moduleName: 'Campaign Sponsored Posters',
        status: 'active',
        data: payload,
        settings: payload,
        stateData: payload,
        updated_at: new Date().toISOString(),
    });
}
