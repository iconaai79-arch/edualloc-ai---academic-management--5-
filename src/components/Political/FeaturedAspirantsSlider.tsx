import React, { useState, useEffect, useMemo } from 'react';
import {
    ChevronLeft, ChevronRight, ShieldCheck, MapPin, Users, FileText,
    Sparkles, ArrowRight, MessageSquare, Share2, X, CheckCircle2, Flag
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import type { CampaignProfile } from '../../types';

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
    const [seatFilter, setSeatFilter] = useState<(typeof SEAT_FILTERS)[number]>('All');
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [manifestoSlide, setManifestoSlide] = useState<AspirantSlide | null>(null);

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
        apiService
            .fetchModuleRecords<CampaignProfile>('campaign_profiles', 'ALL', undefined, { limit: 30 })
            .then(rows => {
                if (cancelled || !Array.isArray(rows)) return;
                const prioritized = [...rows].sort((a, b) => {
                    const score = (x: CampaignProfile) =>
                        (x.brandingStatus === 'active' ? 4 : 0) +
                        (x.campaignPosters?.length ? 3 : 0) +
                        (x.profilePicture ? 2 : 0) +
                        (x.agendas?.length ? 1 : 0);
                    return score(b) - score(a);
                });
                setLiveSlides(prioritized.map(mapProfileToSlide));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const allSlides = useMemo(() => {
        const combined = liveSlides.length >= 3 ? liveSlides : [...liveSlides, ...SHOWCASE_SLIDES];
        const filtered =
            seatFilter === 'All'
                ? combined
                : combined.filter(s => s.position.toLowerCase() === seatFilter.toLowerCase());
        const list = filtered.length > 0 ? filtered : combined;

        if (!voterLocation?.county) return list;
        return [...list].sort((a, b) => {
            const matchScore = (s: AspirantSlide) => {
                let score = 0;
                if (voterLocation.county && s.county.toLowerCase() === voterLocation.county.toLowerCase()) score += 2;
                if (voterLocation.constituency && s.constituency?.toLowerCase() === voterLocation.constituency.toLowerCase()) score += 3;
                if (voterLocation.ward && s.ward?.toLowerCase() === voterLocation.ward.toLowerCase()) score += 4;
                return score;
            };
            return matchScore(b) - matchScore(a);
        });
    }, [liveSlides, seatFilter, voterLocation]);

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
        if (!slide.isShowcase && slide.inviteSlug) {
            window.location.href = `/?join=${encodeURIComponent(slide.inviteSlug)}`;
            return;
        }
        onLaunchRegister();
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
                        {/* Left Graphical Poster / Portrait Column */}
                        <div className="lg:col-span-5 relative min-h-[300px] sm:min-h-[380px] overflow-hidden flex flex-col justify-between p-6">
                            {currentSlide.posterImage || currentSlide.profilePicture ? (
                                <img
                                    src={currentSlide.posterImage || currentSlide.profilePicture}
                                    alt={currentSlide.candidateName}
                                    className="absolute inset-0 w-full h-full object-cover object-top"
                                />
                            ) : (
                                <div className={`absolute inset-0 bg-gradient-to-br ${currentSlide.accentGradient}`} />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/30" />

                            {/* Top Badges */}
                            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                                <span className="px-3 py-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-white/20 text-white text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1.5">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    {currentSlide.position} Spotlight
                                </span>
                                {isInVoterArea ? (
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                                        In Your Area
                                    </span>
                                ) : currentSlide.isShowcase ? (
                                    <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[10px] font-bold uppercase">
                                        Sample Showcase
                                    </span>
                                ) : null}
                            </div>

                            {/* Center Monogram if no photo uploaded yet */}
                            {!currentSlide.posterImage && !currentSlide.profilePicture && (
                                <div className="relative z-10 my-auto flex items-center justify-center py-6">
                                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white/15 backdrop-blur-md border-2 border-white/30 flex items-center justify-center shadow-2xl">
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
                            )}

                            {/* Bottom Poster Caption */}
                            <div className="relative z-10 space-y-2 pt-4">
                                <div className="flex items-center gap-2">
                                    {currentSlide.logoUrl ? (
                                        <img
                                            src={currentSlide.logoUrl}
                                            alt={currentSlide.partyName}
                                            className="w-8 h-8 rounded-lg object-cover border border-white/30 bg-white"
                                        />
                                    ) : (
                                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                                            <Flag className="w-4 h-4" />
                                        </div>
                                    )}
                                    <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                                        {currentSlide.partyName}
                                    </span>
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                                    {currentSlide.candidateName}
                                </h3>
                                <p className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    {[currentSlide.ward, currentSlide.constituency, `${currentSlide.county} County`]
                                        .filter(Boolean)
                                        .join(' • ')}
                                </p>
                            </div>
                        </div>

                        {/* Right Manifesto Pillars & Voter CTAs */}
                        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6 bg-slate-900/95">
                            <div className="space-y-5">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">
                                            Campaign Manifesto Highlights
                                        </p>
                                        <p className="text-lg sm:text-xl font-black text-white leading-snug">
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
                        onClick={onLaunchRegister}
                        className="text-xs font-black text-emerald-400 hover:text-emerald-300 uppercase tracking-wider flex items-center gap-1"
                    >
                        <span>Feature Your Campaign Here</span>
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
        </section>
    );
};
