import React, { useState, useEffect, useMemo } from 'react';
import {
    ChevronLeft, ChevronRight, ShieldCheck, MapPin, Users, FileText,
    Sparkles, ArrowRight, MessageSquare, Share2, X, CheckCircle2, Flag, Megaphone, Upload, Loader2
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import type { CampaignProfile } from '../../types';
import { KENYA_ADMIN_DATA } from '../../utils/kenyaAdminData';
import {
    DEFAULT_SPONSORSHIP_CONFIG,
    calculateSponsorshipPrice,
    fetchSponsoredPosters,
    fetchSponsorshipConfig,
    isPlacementActive,
    saveSponsoredPosters,
    type CampaignSponsorshipConfig,
    type SponsoredPosterPlacement,
    type SponsorshipDuration,
    type SponsorshipTier,
} from '../../utils/campaignSponsorship';

interface FeaturedAspirantsSliderProps {
    onLaunchRegister: () => void;
    onDiscussInArea?: (location: { county?: string; constituency?: string; ward?: string }) => void;
}

interface AspirantSlide {
    id: string;
    candidateName: string;
    position: string;
    partyName: string;
    county: string;
    constituency?: string;
    ward?: string;
    tagline: string;
    agendas: string[];
    manifestoText: string;
    profilePicture?: string;
    posterImage?: string;
    logoUrl?: string;
    inviteSlug?: string;
    targetVoterCount?: number;
    accentGradient: string;
    isShowcase?: boolean;
    isSponsored?: boolean;
    sponsorshipTier?: SponsorshipTier;
}

const SEAT_FILTERS = ['All', 'Governor', 'Senator', 'Women Rep', 'MP', 'MCA'] as const;

const ACCENT_GRADIENTS = [
    'from-indigo-600 via-blue-700 to-emerald-600',
    'from-emerald-600 via-teal-700 to-cyan-700',
    'from-amber-600 via-orange-700 to-rose-700',
    'from-violet-600 via-purple-700 to-indigo-700',
];

const SHOWCASE_SLIDES: AspirantSlide[] = [
    {
        id: 'showcase_kiprop',
        candidateName: 'Hon. David Kiprop',
        position: 'MP',
        partyName: 'People’s Progress Coalition',
        county: 'Uasin Gishu',
        constituency: 'Ainabkoi',
        tagline: 'Connected Wards, Transparent Bursaries & Youth Enterprise.',
        agendas: [
            'All-weather murram & tarmac upgrades across all 3 wards',
            'Digitized NG-CDF bursary tracking with zero ghost allocations',
            'Ward-level Agribusiness & ICT youth hubs for 4,500+ youths',
            'Solar-powered boreholes & maternal health wing upgrades',
        ],
        manifestoText:
            'Our Ainabkoi 5-Year Transformation Plan puts ward residents at the centre of every NG-CDF shilling. By publishing live project scorecards, expanding dairy & maize value-addition co-ops, and guaranteeing fair bursary disbursements for every deserving student, we will deliver measurable development across Kapsoya, Kaptagat, and Ainabkoi/Olare.',
        targetVoterCount: 48500,
        accentGradient: ACCENT_GRADIENTS[0],
        isShowcase: true,
    },
    {
        id: 'showcase_wanjiku',
        candidateName: 'Dr. Amina Wanjiku',
        position: 'Governor',
        partyName: 'Civic Renewal Alliance',
        county: 'Kiambu',
        tagline: 'Healthcare That Works, Clean Water & Zero-Leakage County Revenue.',
        agendas: [
            'Stocked Level 3 & 4 dispensaries with 24/7 maternity & lab care',
            'Last-mile clean water piping to every sub-county market & school',
            'Automated market cess & SME single-permit relief for traders',
            'ECDE feeding program & modern vocational training centers',
        ],
        manifestoText:
            'Kiambu deserves a county government that delivers reliably from Thika to Limuru and Kikuyu. Our administration will ring-fence health facility budgets, digitize county revenue to eliminate leakages, and partner with local farmers and jua kali artisans to create 25,000 sustainable jobs.',
        targetVoterCount: 380000,
        accentGradient: ACCENT_GRADIENTS[1],
        isShowcase: true,
    },
    {
        id: 'showcase_otieno',
        candidateName: 'Brian Otieno',
        position: 'MCA',
        partyName: 'Grassroots Action Movement',
        county: 'Kisumu',
        constituency: 'Kisumu Central',
        ward: 'Market Milimani',
        tagline: 'Safer Streets, Modern Market Stalls & Clean Drainage.',
        agendas: [
            'Solar street lighting across all estates, lanes & bodaboda stages',
            'Upgraded shaded market stalls with clean water & sanitation',
            'Stormwater drainage desilting before every rainy season',
            'Ward sports & talent fund for youth clubs and women chamas',
        ],
        manifestoText:
            'A Ward Representative must be accessible every single week—not just on election year. Through monthly Ward Town Halls and transparent Ward Development Fund tracking, we will fix lighting, drainage, and market infrastructure starting in the first 100 days.',
        targetVoterCount: 16200,
        accentGradient: ACCENT_GRADIENTS[2],
        isShowcase: true,
    },
];

const mapProfileToSlide = (p: CampaignProfile, idx: number): AspirantSlide => ({
    id: p.id,
    candidateName: p.candidateName,
    position: p.position || 'Aspirant',
    partyName: p.partyName || 'Independent / Coalition',
    county: p.county || 'Kenya',
    constituency: p.constituency || p.constituencyWard,
    ward: p.ward,
    tagline: p.tagline || `Accountable leadership & measurable delivery for ${p.ward || p.constituency || p.county || 'the people'}.`,
    agendas:
        Array.isArray(p.agendas) && p.agendas.length > 0
            ? p.agendas.slice(0, 4)
            : [
                  'Transparent public resource tracking & community scorecards',
                  'Roads, clean water & reliable local health clinics',
                  'Youth employment, skills & equitable bursary access',
              ],
    manifestoText:
        p.manifestoAiDraft ||
        `${p.candidateName} is contesting for ${p.position}${p.county ? ` in ${p.county}` : ''} with a clear, people-first development agenda focused on accountability, infrastructure, and economic opportunity.`,
    profilePicture: p.profilePicture,
    posterImage: Array.isArray(p.campaignPosters) && p.campaignPosters.length > 0 ? p.campaignPosters[0] : undefined,
    logoUrl: p.logoUrl,
    inviteSlug: p.inviteSlug || p.id,
    targetVoterCount: p.targetVoterCount,
    accentGradient: ACCENT_GRADIENTS[idx % ACCENT_GRADIENTS.length],
    isShowcase: false,
});

export const FeaturedAspirantsSlider: React.FC<FeaturedAspirantsSliderProps> = ({
    onLaunchRegister,
    onDiscussInArea,
}) => {
    const [liveSlides, setLiveSlides] = useState<AspirantSlide[]>([]);
    const [sponsoredPosters, setSponsoredPosters] = useState<SponsoredPosterPlacement[]>([]);
    const [sponsorshipConfig, setSponsorshipConfig] = useState<CampaignSponsorshipConfig>(DEFAULT_SPONSORSHIP_CONFIG);
    const [seatFilter, setSeatFilter] = useState<(typeof SEAT_FILTERS)[number]>('All');
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [manifestoSlide, setManifestoSlide] = useState<AspirantSlide | null>(null);

    // Sponsor Poster Modal State
    const [showSponsorModal, setShowSponsorModal] = useState(false);
    const [spName, setSpName] = useState('');
    const [spPosition, setSpPosition] = useState('MP');
    const [spParty, setSpParty] = useState('');
    const [spCounty, setSpCounty] = useState('');
    const [spConstituency, setSpConstituency] = useState('');
    const [spWard, setSpWard] = useState('');
    const [spTagline, setSpTagline] = useState('');
    const [spAgendasText, setSpAgendasText] = useState('');
    const [spPosterUrl, setSpPosterUrl] = useState('');
    const [spTier, setSpTier] = useState<SponsorshipTier>('constituency');
    const [spDuration, setSpDuration] = useState<SponsorshipDuration>(7);
    const [spPhone, setSpPhone] = useState('');
    const [spMpesaCode, setSpMpesaCode] = useState('');
    const [spSubmitting, setSpSubmitting] = useState(false);
    const [spSuccessMsg, setSpSuccessMsg] = useState('');
    const [spErrorMsg, setSpErrorMsg] = useState('');

    const voterLocation = useMemo(() => {
        try {
            const raw = localStorage.getItem('eduai_townhall_participant_v1');
            if (!raw) return null;
            return JSON.parse(raw) as { county?: string; constituency?: string; ward?: string };
        } catch {
            return null;
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            apiService.fetchModuleRecords<CampaignProfile>('campaign_profiles', 'ALL', undefined, { limit: 30 }).catch(() => []),
            fetchSponsorshipConfig(),
            fetchSponsoredPosters(),
        ]).then(([rows, cfg, posters]) => {
            if (cancelled) return;
            setSponsorshipConfig(cfg);
            setSponsoredPosters(posters);
            if (Array.isArray(rows)) {
                const prioritized = [...rows].sort((a, b) => {
                    const score = (x: CampaignProfile) =>
                        (x.brandingStatus === 'active' ? 4 : 0) +
                        (x.campaignPosters?.length ? 3 : 0) +
                        (x.profilePicture ? 2 : 0) +
                        (x.agendas?.length ? 1 : 0);
                    return score(b) - score(a);
                });
                setLiveSlides(prioritized.map(mapProfileToSlide));
            }
        });
        return () => {
            cancelled = true;
        };
    }, []);

    const activeSponsoredSlides: AspirantSlide[] = useMemo(() => {
        const tierRank: Record<SponsorshipTier, number> = { national: 4, county: 3, constituency: 2, ward: 1 };
        return sponsoredPosters
            .filter(p => isPlacementActive(p))
            .sort((a, b) => tierRank[b.tier] - tierRank[a.tier])
            .map((p, idx) => ({
                id: p.id,
                candidateName: p.candidateName,
                position: p.position || 'Aspirant',
                partyName: p.partyName || 'Sponsored Campaign',
                county: p.county || 'Kenya',
                constituency: p.constituency,
                ward: p.ward,
                tagline: p.tagline,
                agendas: Array.isArray(p.agendas) && p.agendas.length > 0 ? p.agendas.slice(0, 4) : ['Community Development & Accountability'],
                manifestoText: p.manifestoText || p.tagline,
                posterImage: p.posterImage,
                inviteSlug: p.inviteSlug,
                accentGradient: ACCENT_GRADIENTS[idx % ACCENT_GRADIENTS.length],
                isShowcase: false,
                isSponsored: true,
                sponsorshipTier: p.tier,
            }));
    }, [sponsoredPosters]);

    const allSlides = useMemo(() => {
        const organicPool = liveSlides.length >= 3 ? liveSlides : [...liveSlides, ...SHOWCASE_SLIDES];
        const combined =
            sponsorshipConfig.sponsoredOnlyInHero && activeSponsoredSlides.length > 0
                ? activeSponsoredSlides
                : [...activeSponsoredSlides, ...organicPool];

        const filtered =
            seatFilter === 'All'
                ? combined
                : combined.filter(s => s.position.toLowerCase() === seatFilter.toLowerCase());
        const list = filtered.length > 0 ? filtered : combined;

        if (!voterLocation?.county) return list;
        return [...list].sort((a, b) => {
            const matchScore = (s: AspirantSlide) => {
                let score = s.isSponsored ? 10 : 0;
                if (voterLocation.county && s.county.toLowerCase() === voterLocation.county.toLowerCase()) score += 2;
                if (voterLocation.constituency && s.constituency?.toLowerCase() === voterLocation.constituency.toLowerCase()) score += 3;
                if (voterLocation.ward && s.ward?.toLowerCase() === voterLocation.ward.toLowerCase()) score += 4;
                return score;
            };
            return matchScore(b) - matchScore(a);
        });
    }, [activeSponsoredSlides, liveSlides, sponsorshipConfig.sponsoredOnlyInHero, seatFilter, voterLocation]);

    useEffect(() => {
        setActiveIndex(0);
    }, [seatFilter, allSlides.length]);

    useEffect(() => {
        if (isPaused || manifestoSlide || allSlides.length <= 1) return;
        const timer = setInterval(() => {
            setActiveIndex(prev => (prev + 1) % allSlides.length);
        }, 6500);
        return () => clearInterval(timer);
    }, [isPaused, manifestoSlide, allSlides.length]);

    const currentSlide = allSlides[activeIndex] || allSlides[0];
    if (!currentSlide) return null;

    const isInVoterArea = Boolean(
        voterLocation?.county &&
            currentSlide.county.toLowerCase() === voterLocation.county.toLowerCase()
    );

    const handleJoinClick = (slide: AspirantSlide) => {
        if (slide.isSponsored) {
            const updated = sponsoredPosters.map(p => (p.id === slide.id ? { ...p, clicks: (p.clicks || 0) + 1 } : p));
            setSponsoredPosters(updated);
            saveSponsoredPosters(updated).catch(() => {});
        }
        if (!slide.isShowcase && slide.inviteSlug) {
            window.location.href = `/?join=${encodeURIComponent(slide.inviteSlug)}`;
            return;
        }
        onLaunchRegister();
    };

    const spPriceKes = calculateSponsorshipPrice(sponsorshipConfig, spTier, spDuration);
    const spCountyList = useMemo(() => Object.keys(KENYA_ADMIN_DATA).sort(), []);
    const spConstituencyList = useMemo(
        () => (spCounty && KENYA_ADMIN_DATA[spCounty] ? KENYA_ADMIN_DATA[spCounty].constituencies.map(c => c.name).sort() : []),
        [spCounty]
    );
    const spWardList = useMemo(() => {
        if (!spCounty || !spConstituency || !KENYA_ADMIN_DATA[spCounty]) return [];
        return KENYA_ADMIN_DATA[spCounty].constituencies.find(c => c.name === spConstituency)?.wards || [];
    }, [spCounty, spConstituency]);

    const handlePosterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') setSpPosterUrl(reader.result);
        };
        reader.readAsDataURL(file);
    };

    const handleSubmitSponsorRequest = async (e: React.FormEvent) => {
        e.preventDefault();
        setSpErrorMsg('');
        setSpSuccessMsg('');
        if (!spName.trim() || !spCounty || !spTagline.trim() || !spPhone.trim() || !spMpesaCode.trim()) {
            setSpErrorMsg('Please fill Candidate Name, County, Tagline, Phone, and M-Pesa Reference Code.');
            return;
        }
        setSpSubmitting(true);
        const now = new Date();
        const expires = new Date(now.getTime() + spDuration * 86400000);
        const autoApprove = !sponsorshipConfig.requireApproval;
        const agendas = spAgendasText
            .split('\n')
            .map(s => s.trim())
            .filter(Boolean)
            .slice(0, 4);

        const newPlacement: SponsoredPosterPlacement = {
            id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            candidateName: spName.trim(),
            position: spPosition,
            partyName: spParty.trim() || 'Independent',
            county: spCounty,
            constituency: spConstituency || undefined,
            ward: spWard || undefined,
            tagline: spTagline.trim(),
            agendas: agendas.length > 0 ? agendas : ['Transparent Ward Development & Accountability'],
            posterImage: spPosterUrl.trim() || undefined,
            tier: spTier,
            durationDays: spDuration,
            amountKes: spPriceKes,
            mpesaCode: spMpesaCode.trim().toUpperCase(),
            contactPhone: spPhone.trim(),
            status: autoApprove ? 'approved' : 'pending',
            startsAt: autoApprove ? now.toISOString() : undefined,
            expiresAt: autoApprove ? expires.toISOString() : undefined,
            views: 0,
            clicks: 0,
            createdAt: now.toISOString(),
        };

        try {
            const latest = await fetchSponsoredPosters();
            const next = [newPlacement, ...latest];
            await saveSponsoredPosters(next);
            setSponsoredPosters(next);
            setSpSuccessMsg(
                autoApprove
                    ? 'Your sponsored poster is now LIVE in the featured spotlight!'
                    : 'Submitted! SuperAdmin will verify your M-Pesa payment and activate your sponsored poster shortly.'
            );
            setSpMpesaCode('');
        } catch {
            setSpErrorMsg('Could not submit sponsorship request right now. Please try again.');
        } finally {
            setSpSubmitting(false);
        }
    };

    const handleShareWhatsApp = (slide: AspirantSlide) => {
        const area = [slide.ward, slide.constituency, slide.county].filter(Boolean).join(', ');
        const url =
            !slide.isShowcase && slide.inviteSlug
                ? `https://campaign.eduai.co.ke/?join=${encodeURIComponent(slide.inviteSlug)}`
                : 'https://campaign.eduai.co.ke';
        const text = `Check out ${slide.candidateName} (${slide.position} - ${area}): "${slide.tagline}"\n\nRead manifesto & join the conversation: ${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    return (
        <section
            id="featured-aspirants"
            className="py-10 sm:py-14 border-t border-white/10 bg-gradient-to-b from-slate-950 via-slate-900/80 to-slate-950"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                {/* Section Header + Seat Filter Pills */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                            <Sparkles className="w-3.5 h-3.5" />
                            Featured Aspirants &amp; Manifestos
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                            Explore Verified Candidates &amp; Their Promises
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400">
                            Compare manifestos by seat or location, join a campaign team, or discuss priorities in your Ward.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {SEAT_FILTERS.map(seat => (
                            <button
                                key={seat}
                                type="button"
                                onClick={() => setSeatFilter(seat)}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                                    seatFilter === seat
                                        ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                                        : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                                }`}
                            >
                                {seat}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main Graphical Poster Slide */}
                <div className="relative rounded-[2rem] border border-white/15 bg-slate-900/95 overflow-hidden shadow-2xl shadow-indigo-950/60">
                    <div className="grid grid-cols-1 lg:grid-cols-12">
                        {/* Left Graphical Poster / Portrait Column — portrait-friendly on phone, full uncropped in landscape & desktop */}
                        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[540px] bg-slate-950 overflow-hidden flex flex-col justify-between p-3 sm:p-5 lg:p-6">
                            {currentSlide.posterImage || currentSlide.profilePicture ? (
                                <>
                                    {/* Ambient blurred backdrop so any aspect ratio looks studio-framed */}
                                    <img
                                        src={currentSlide.posterImage || currentSlide.profilePicture}
                                        alt=""
                                        aria-hidden="true"
                                        className="absolute inset-0 w-full h-full object-cover opacity-30 blur-2xl scale-110 pointer-events-none"
                                    />
                                    {/* Full uncropped poster / portrait */}
                                    <div className="relative z-10 flex-1 flex items-center justify-center pt-11 pb-2 lg:py-10">
                                        <img
                                            src={currentSlide.posterImage || currentSlide.profilePicture}
                                            alt={currentSlide.candidateName}
                                            className="w-full aspect-[3/4] lg:aspect-auto max-h-[72vh] lg:max-h-[480px] object-contain rounded-2xl shadow-2xl"
                                        />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className={`absolute inset-0 bg-gradient-to-br ${currentSlide.accentGradient}`} />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/30" />
                                    <div className="relative z-10 my-auto flex items-center justify-center py-6">
                                        <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl bg-white/15 backdrop-blur-md border-2 border-white/30 flex items-center justify-center shadow-2xl">
                                            <span className="text-4xl sm:text-5xl font-black text-white">
                                                {currentSlide.candidateName
                                                    .split(' ')
                                                    .filter(Boolean)
                                                    .slice(0, 2)
                                                    .map(w => w[0])
                                                    .join('')}
                                            </span>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Top Badges */}
                            <div className="absolute top-4 inset-x-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                                <span className="px-3 py-1 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/20 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    {currentSlide.position} Spotlight
                                </span>
                                <div className="flex items-center gap-1.5">
                                    {currentSlide.isSponsored && (
                                        <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 shadow">
                                            <Megaphone className="w-3 h-3" />
                                            Sponsored
                                        </span>
                                    )}
                                    {isInVoterArea ? (
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                                            In Your Area
                                        </span>
                                    ) : currentSlide.isShowcase ? (
                                        <span className="px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-[10px] font-bold uppercase">
                                            Sample Showcase
                                        </span>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        {/* Right Manifesto Pillars & Voter CTAs */}
                        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6 bg-slate-900/95">
                            <div className="space-y-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            {currentSlide.logoUrl ? (
                                                <img
                                                    src={currentSlide.logoUrl}
                                                    alt={currentSlide.partyName}
                                                    className="w-7 h-7 rounded-lg object-cover border border-white/30 bg-white"
                                                />
                                            ) : (
                                                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                                                    <Flag className="w-3.5 h-3.5" />
                                                </div>
                                            )}
                                            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                                                {currentSlide.partyName}
                                            </span>
                                        </div>
                                        <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                                            {currentSlide.candidateName}
                                        </h3>
                                        <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                            {[currentSlide.ward, currentSlide.constituency, `${currentSlide.county} County`]
                                                .filter(Boolean)
                                                .join(' • ')}
                                        </p>
                                        <p className="text-base sm:text-lg font-bold text-indigo-200 leading-snug pt-1">
                                            “{currentSlide.tagline}”
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setActiveIndex(prev => (prev - 1 + allSlides.length) % allSlides.length)
                                            }
                                            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white"
                                            aria-label="Previous aspirant"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setActiveIndex(prev => (prev + 1) % allSlides.length)}
                                            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white"
                                            aria-label="Next aspirant"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Manifesto Pillars Grid */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {currentSlide.agendas.map((agenda, idx) => (
                                        <div
                                            key={idx}
                                            className="p-3.5 rounded-2xl bg-slate-950/80 border border-white/10 flex items-start gap-2.5"
                                        >
                                            <span className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-black flex items-center justify-center shrink-0">
                                                0{idx + 1}
                                            </span>
                                            <p className="text-xs text-slate-200 font-semibold leading-snug">{agenda}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3">
                                <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => handleJoinClick(currentSlide)}
                                        className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg"
                                    >
                                        <Users className="w-4 h-4" />
                                        <span>{currentSlide.isShowcase ? 'Launch Your Campaign' : 'Join Campaign Team'}</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setManifestoSlide(currentSlide)}
                                        className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
                                    >
                                        <FileText className="w-4 h-4 text-indigo-300" />
                                        <span>Read Manifesto</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            onDiscussInArea?.({
                                                county: currentSlide.county,
                                                constituency: currentSlide.constituency,
                                                ward: currentSlide.ward,
                                            });
                                            document.getElementById('townhall')?.scrollIntoView({ behavior: 'smooth' });
                                        }}
                                        className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
                                    >
                                        <MessageSquare className="w-4 h-4" />
                                        <span>Discuss in Area</span>
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => handleShareWhatsApp(currentSlide)}
                                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] font-bold flex items-center justify-center gap-1.5"
                                >
                                    <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Share</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Slide Thumbnails Strip */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {allSlides.map((slide, idx) => (
                            <button
                                key={slide.id}
                                type="button"
                                onClick={() => setActiveIndex(idx)}
                                className={`px-3.5 py-2 rounded-2xl border text-left transition-all flex items-center gap-2.5 shrink-0 ${
                                    idx === activeIndex
                                        ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-md'
                                        : 'bg-slate-900/70 border-white/10 text-slate-400 hover:text-white hover:bg-slate-800/80'
                                }`}
                            >
                                <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-[10px] font-black text-emerald-300 shrink-0">
                                    {slide.position}
                                </span>
                                <div>
                                    <p className="text-xs font-black leading-none">{slide.candidateName}</p>
                                    <p className="text-[10px] text-slate-400 mt-0.5">{slide.county}</p>
                                </div>
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setSpErrorMsg('');
                            setSpSuccessMsg('');
                            setShowSponsorModal(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                    >
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>Sponsor Your Poster</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Full Manifesto Drawer / Modal */}
            {manifestoSlide && (
                <div className="fixed inset-0 z-[210] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                    <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-slate-900 text-white shadow-2xl overflow-hidden my-auto">
                        <div className="p-5 sm:p-6 border-b border-white/10 flex items-start justify-between gap-4">
                            <div>
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-black uppercase">
                                    {manifestoSlide.position} • {manifestoSlide.partyName}
                                </span>
                                <h3 className="text-xl font-black mt-1.5">{manifestoSlide.candidateName} — Manifesto</h3>
                                <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                                    {[manifestoSlide.ward, manifestoSlide.constituency, `${manifestoSlide.county} County`]
                                        .filter(Boolean)
                                        .join(' • ')}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setManifestoSlide(null)}
                                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 sm:p-6 space-y-5 max-h-[65vh] overflow-y-auto">
                            <p className="text-sm font-bold text-indigo-300 italic">“{manifestoSlide.tagline}”</p>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                                {manifestoSlide.manifestoText}
                            </p>
                            <div className="space-y-2">
                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                                    Key Commitments
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {manifestoSlide.agendas.map((item, i) => (
                                        <div
                                            key={i}
                                            className="p-3 rounded-2xl bg-slate-950/70 border border-white/10 flex items-start gap-2 text-xs text-slate-200"
                                        >
                                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                            <span>{item}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="p-4 sm:p-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
                            <button
                                type="button"
                                onClick={() => handleShareWhatsApp(manifestoSlide)}
                                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1.5"
                            >
                                <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                                Share on WhatsApp
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const target = manifestoSlide;
                                    setManifestoSlide(null);
                                    handleJoinClick(target);
                                }}
                                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                            >
                                <Users className="w-4 h-4" />
                                {manifestoSlide.isShowcase ? 'Create Your Campaign' : 'Join This Campaign'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Sponsor Your Poster Checkout / Submission Modal */}
            {showSponsorModal && (
                <div className="fixed inset-0 z-[220] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                    <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-slate-900 text-white shadow-2xl overflow-hidden my-auto">
                        <div className="p-5 border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center">
                                    <Megaphone className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-tight">Sponsor Your Campaign Poster</h3>
                                    <p className="text-[11px] text-slate-400">
                                        Get pinned at the top of the featured voter carousel
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSponsorModal(false)}
                                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitSponsorRequest} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            {spErrorMsg && (
                                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                                    {spErrorMsg}
                                </div>
                            )}
                            {spSuccessMsg && (
                                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                                    {spSuccessMsg}
                                </div>
                            )}

                            {/* Placement Tier & Duration */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Placement Scope *</label>
                                    <select
                                        value={spTier}
                                        onChange={e => setSpTier(e.target.value as SponsorshipTier)}
                                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                                    >
                                        <option value="ward">Ward Spotlight (KES {sponsorshipConfig.wardWeeklyKes.toLocaleString()}/wk)</option>
                                        <option value="constituency">Constituency Spotlight (KES {sponsorshipConfig.constituencyWeeklyKes.toLocaleString()}/wk)</option>
                                        <option value="county">County Spotlight (KES {sponsorshipConfig.countyWeeklyKes.toLocaleString()}/wk)</option>
                                        <option value="national">National Hero Takeover (KES {sponsorshipConfig.nationalWeeklyKes.toLocaleString()}/wk)</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Duration *</label>
                                    <select
                                        value={spDuration}
                                        onChange={e => setSpDuration(Number(e.target.value) as SponsorshipDuration)}
                                        className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                                    >
                                        <option value={7}>7 Days (1 Week)</option>
                                        <option value={14}>14 Days ({sponsorshipConfig.twoWeekDiscountPct}% Off)</option>
                                        <option value={30}>30 Days ({sponsorshipConfig.monthlyDiscountPct}% Off)</option>
                                    </select>
                                </div>
                            </div>

                            {/* Live M-Pesa Payment Box */}
                            <div className="p-3.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">M-Pesa Paybill Payment</p>
                                    <p className="text-xs text-slate-200 mt-0.5">
                                        Paybill: <strong>{sponsorshipConfig.mpesaPaybill}</strong> • Account: <strong>{sponsorshipConfig.mpesaAccountPrefix}-{spName.trim().split(' ')[0]?.toUpperCase() || 'POSTER'}</strong>
                                    </p>
                                </div>
                                <div className="text-left sm:text-right">
                                    <p className="text-[10px] uppercase text-slate-400 font-bold">Total Due</p>
                                    <p className="text-lg font-black text-amber-300">KES {spPriceKes.toLocaleString()}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <input
                                    type="text"
                                    required
                                    placeholder="Candidate Name *"
                                    value={spName}
                                    onChange={e => setSpName(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-white"
                                />
                                <select
                                    value={spPosition}
                                    onChange={e => setSpPosition(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                                >
                                    {['MCA', 'MP', 'Women Rep', 'Senator', 'Governor', 'President'].map(pos => (
                                        <option key={pos} value={pos}>{pos}</option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    placeholder="Party / Coalition"
                                    value={spParty}
                                    onChange={e => setSpParty(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-white"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <select
                                    required
                                    value={spCounty}
                                    onChange={e => {
                                        setSpCounty(e.target.value);
                                        setSpConstituency('');
                                        setSpWard('');
                                    }}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                                >
                                    <option value="">Select County *</option>
                                    {spCountyList.map(c => (
                                        <option key={c} value={c}>{c}</option>
                                    ))}
                                </select>
                                <select
                                    disabled={!spCounty}
                                    value={spConstituency}
                                    onChange={e => {
                                        setSpConstituency(e.target.value);
                                        setSpWard('');
                                    }}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white disabled:opacity-50"
                                >
                                    <option value="">Constituency</option>
                                    {spConstituencyList.map(cn => (
                                        <option key={cn} value={cn}>{cn}</option>
                                    ))}
                                </select>
                                <select
                                    disabled={!spConstituency}
                                    value={spWard}
                                    onChange={e => setSpWard(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white disabled:opacity-50"
                                >
                                    <option value="">Ward</option>
                                    {spWardList.map(w => (
                                        <option key={w} value={w}>{w}</option>
                                    ))}
                                </select>
                            </div>

                            <input
                                type="text"
                                required
                                placeholder="Campaign Tagline / Slogan *"
                                value={spTagline}
                                onChange={e => setSpTagline(e.target.value)}
                                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-white"
                            />

                            <textarea
                                rows={3}
                                placeholder="Key Manifesto Points (one per line, up to 4)"
                                value={spAgendasText}
                                onChange={e => setSpAgendasText(e.target.value)}
                                className="w-full p-3 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                                <label className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-dashed border-white/25 text-xs font-bold text-slate-300 flex items-center gap-2 cursor-pointer hover:border-emerald-400">
                                    <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
                                    <span className="truncate">{spPosterUrl ? 'Poster Image Selected' : 'Upload Poster Image (JPG/PNG)'}</span>
                                    <input type="file" accept="image/*" onChange={handlePosterFileChange} className="hidden" />
                                </label>
                                <input
                                    type="url"
                                    placeholder="Or paste Poster Image URL"
                                    value={spPosterUrl.startsWith('data:') ? '' : spPosterUrl}
                                    onChange={e => setSpPosterUrl(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input
                                    type="tel"
                                    required
                                    placeholder="Contact Phone (e.g. 0712 345 678) *"
                                    value={spPhone}
                                    onChange={e => setSpPhone(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-semibold text-white"
                                />
                                <input
                                    type="text"
                                    required
                                    placeholder="M-Pesa Confirmation Code (e.g. TKL84X9P2A) *"
                                    value={spMpesaCode}
                                    onChange={e => setSpMpesaCode(e.target.value)}
                                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-mono uppercase text-white"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowSponsorModal(false)}
                                    className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-bold text-slate-300"
                                >
                                    Close
                                </button>
                                <button
                                    type="submit"
                                    disabled={spSubmitting}
                                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    {spSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4" />}
                                    Submit Sponsored Poster
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
};
