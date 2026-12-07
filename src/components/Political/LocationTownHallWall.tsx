import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    MapPin, Calendar, MessageSquare, ThumbsUp, Send, RefreshCw, Loader2, Search, Tag, Users,
    UserCheck, ShieldCheck, FileText, X, LogOut
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import type { County, Constituency, Ward, CampaignEvent } from '../../types';
import { KENYA_ADMIN_DATA } from '../../utils/kenyaAdminData';

export interface TownHallParticipant {
    id: string;
    fullName: string;
    phone: string;
    email?: string;
    county: string;
    constituency: string;
    ward: string;
    acceptedTerms: boolean;
    acceptedTermsAt: string;
    termsVersion: string;
    registeredAt: string;
}

const PARTICIPANT_STORAGE_KEY = 'eduai_townhall_participant_v1';
const TERMS_VERSION = '2026-v1';

const TERMS_OF_USE_SECTIONS = [
    {
        title: '1. Civic Discourse & Respectful Conduct',
        body: 'Participants must engage constructively on local priorities, governance, and public issues. Hate speech, ethnic or religious incitement, harassment, threats, and defamatory statements (including violations of the NCIC Act and Computer Misuse and Cybercrimes Act) are strictly prohibited.',
    },
    {
        title: '2. Accurate Location & Identity',
        body: 'You agree to provide truthful registration details and select your genuine County, Constituency, and Ward so local discussions, rally updates, and issue prioritization remain relevant to residents of that area.',
    },
    {
        title: '3. Data Protection & Communications (Kenya DPA 2019)',
        body: 'Your name, phone number, email, and administrative location are collected solely to verify participation, customize your Town Hall feed, and deliver local civic or campaign event updates you opt into. We do not sell personal data to third parties, and you may request deletion or opt out at any time.',
    },
    {
        title: '4. Moderation & Account Suspension',
        body: 'Campaign and platform moderators reserve the right to hide, remove, or report posts that contain spam, misinformation, impersonation, or unlawful content, and to suspend accounts that repeatedly breach these Terms.',
    },
];

export interface TownHallPost {
    id: string;
    authorName: string;
    authorRole?: string;
    county?: string;
    constituency?: string;
    ward?: string;
    topic: string;
    linkedEventId?: string;
    linkedEventTitle?: string;
    content: string;
    upvotes: string[];
    comments: Array<{
        id: string;
        authorName: string;
        content: string;
        createdAt: string;
    }>;
    createdAt: string;
}

interface LocationTownHallWallProps {
    institutionId?: string;
    authorName?: string;
    authorId?: string;
    allowGuestPost?: boolean;
    darkTheme?: boolean;
    onRequireSignIn?: () => void;
}

const TOPICS = [
    'All Issues',
    'Roads & Infrastructure',
    'Water & Health',
    'Education & Bursaries',
    'Youth & Jobs',
    'Agriculture',
    'Security & Governance',
];

const formatTime = (iso: string) => {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return 'Just now';
    return new Date(ms).toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const LocationTownHallWall: React.FC<LocationTownHallWallProps> = ({
    institutionId = 'global_campaign_hub',
    authorName,
    authorId,
    allowGuestPost = true,
    darkTheme = true,
    onRequireSignIn,
}) => {
    const scopeId = institutionId || 'global_campaign_hub';
    const imsId = `ims_campaign_townhall_${scopeId}`;

    const [counties, setCounties] = useState<County[]>([]);
    const [constituencies, setConstituencies] = useState<Constituency[]>([]);
    const [wards, setWards] = useState<Ward[]>([]);
    const [events, setEvents] = useState<CampaignEvent[]>([]);
    const [posts, setPosts] = useState<TownHallPost[]>([]);
    const [loading, setLoading] = useState(true);

    // Registered Citizen Participant (for customized County/Constituency/Ward entry + Terms of Use)
    const [participant, setParticipant] = useState<TownHallParticipant | null>(() => {
        try {
            const raw = localStorage.getItem(PARTICIPANT_STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && parsed.acceptedTerms && parsed.county ? parsed : null;
        } catch {
            return null;
        }
    });
    const [showRegisterModal, setShowRegisterModal] = useState(false);
    const [showTermsModal, setShowTermsModal] = useState(false);
    const [regName, setRegName] = useState('');
    const [regPhone, setRegPhone] = useState('');
    const [regEmail, setRegEmail] = useState('');
    const [regCounty, setRegCounty] = useState('');
    const [regConstituency, setRegConstituency] = useState('');
    const [regWard, setRegWard] = useState('');
    const [regAcceptedTerms, setRegAcceptedTerms] = useState(false);
    const [regError, setRegError] = useState('');
    const [regSaving, setRegSaving] = useState(false);

    // Location & Topic Filters (customized from registered participant on entry)
    const [selectedCounty, setSelectedCounty] = useState(() => participant?.county || '');
    const [selectedConstituency, setSelectedConstituency] = useState(() => participant?.constituency || '');
    const [selectedWard, setSelectedWard] = useState(() => participant?.ward || '');
    const [selectedTopic, setSelectedTopic] = useState('All Issues');
    const [searchQuery, setSearchQuery] = useState('');

    // New Post Composer
    const [postTopic, setPostTopic] = useState('Roads & Infrastructure');
    const [postContent, setPostContent] = useState('');
    const [linkedEventId, setLinkedEventId] = useState('');
    const [posting, setPosting] = useState(false);

    // Comments & Upvotes
    const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
    const [commentText, setCommentText] = useState('');
    const [submittingComment, setSubmittingComment] = useState(false);

    const isParticipantReady = Boolean(authorId || participant);
    const activeAuthorName = authorName || participant?.fullName || '';

    const viewerKey = useMemo(() => {
        if (authorId) return authorId;
        if (participant?.id) return participant.id;
        try {
            let k = localStorage.getItem('eduai_townhall_viewer_id');
            if (!k) {
                k = `v_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                localStorage.setItem('eduai_townhall_viewer_id', k);
            }
            return k;
        } catch {
            return 'viewer_anon';
        }
    }, [authorId, participant]);

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [cData, constData, wData, evData, imsRows] = await Promise.all([
                apiService.fetchModuleRecords<County>('counties', undefined, undefined, { limit: 100 }).catch(() => []),
                apiService.fetchModuleRecords<Constituency>('constituencies', undefined, undefined, { limit: 500 }).catch(() => []),
                apiService.fetchModuleRecords<Ward>('wards', undefined, undefined, { limit: 2000 }).catch(() => []),
                apiService.fetchModuleRecords<CampaignEvent>('campaign_events', institutionId === 'global_campaign_hub' ? undefined : institutionId).catch(() => []),
                apiService.fetchModuleRecords<any>('institution_module_states', scopeId).catch(() => []),
            ]);
            setCounties(Array.isArray(cData) ? cData : []);
            setConstituencies(Array.isArray(constData) ? constData : []);
            setWards(Array.isArray(wData) ? wData : []);
            setEvents(Array.isArray(evData) ? evData : []);

            const match = (imsRows || []).find((r: any) => r && (r.id === imsId || r.moduleId === 'campaign_townhall' || r.module_id === 'campaign_townhall'));
            const container = match?.stateData || match?.state_data || match?.data || match?.settings || {};
            setPosts(Array.isArray(container?.records) ? container.records : []);
        } catch (err) {
            console.warn('Failed to load town hall data:', err);
        } finally {
            setLoading(false);
        }
    }, [institutionId, scopeId, imsId]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const persistPosts = async (next: TownHallPost[]) => {
        setPosts(next);
        const payload = { records: next };
        await apiService.saveModuleRecord('institution_module_states', {
            id: imsId,
            institution_id: scopeId,
            institutionId: scopeId,
            module_id: 'campaign_townhall',
            moduleId: 'campaign_townhall',
            moduleName: 'Campaign Location Town Hall',
            status: 'active',
            data: payload,
            settings: payload,
            stateData: payload,
            updated_at: new Date().toISOString(),
        }).catch(() => {});
    };

    // Unified Kenya County -> Constituency -> Ward options (IEBC dataset + any DB additions)
    const countyNames = useMemo(() => {
        const set = new Set<string>(Object.keys(KENYA_ADMIN_DATA));
        counties.forEach(c => { if (c.name) set.add(c.name); });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [counties]);

    const getConstituencyNames = useCallback((countyName: string) => {
        const set = new Set<string>();
        if (countyName && KENYA_ADMIN_DATA[countyName]) {
            KENYA_ADMIN_DATA[countyName].constituencies.forEach(cn => set.add(cn.name));
        } else if (!countyName) {
            Object.values(KENYA_ADMIN_DATA).forEach(unit =>
                unit.constituencies.forEach(cn => set.add(cn.name))
            );
        }
        const cObj = counties.find(c => c.name === countyName);
        constituencies
            .filter(cn => !countyName || (cObj && (cn as any).county_id === cObj.id) || (cn as any).countyName === countyName)
            .forEach(cn => { if (cn.name) set.add(cn.name); });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [counties, constituencies]);

    const getWardNames = useCallback((countyName: string, constituencyName: string) => {
        const set = new Set<string>();
        if (constituencyName) {
            const units = countyName && KENYA_ADMIN_DATA[countyName]
                ? [KENYA_ADMIN_DATA[countyName]]
                : Object.values(KENYA_ADMIN_DATA);
            units.forEach(unit => {
                const match = unit.constituencies.find(cn => cn.name === constituencyName);
                match?.wards.forEach(w => set.add(w));
            });
        }
        const cnObj = constituencies.find(c => c.name === constituencyName);
        wards
            .filter(w => !constituencyName || (cnObj && (w as any).constituency_id === cnObj.id) || (w as any).constituencyName === constituencyName)
            .forEach(w => { if (w.name) set.add(w.name); });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [constituencies, wards]);

    const filteredConstituencies = useMemo(
        () => getConstituencyNames(selectedCounty),
        [getConstituencyNames, selectedCounty]
    );

    const filteredWards = useMemo(
        () => getWardNames(selectedCounty, selectedConstituency),
        [getWardNames, selectedCounty, selectedConstituency]
    );

    const regConstituencies = useMemo(
        () => getConstituencyNames(regCounty),
        [getConstituencyNames, regCounty]
    );

    const regWards = useMemo(
        () => getWardNames(regCounty, regConstituency),
        [getWardNames, regCounty, regConstituency]
    );

    const openRegistrationModal = () => {
        setRegError('');
        setRegCounty(prev => prev || selectedCounty || '');
        setRegConstituency(prev => prev || selectedConstituency || '');
        setRegWard(prev => prev || selectedWard || '');
        setShowRegisterModal(true);
    };

    const handleRegisterParticipant = async (e: React.FormEvent) => {
        e.preventDefault();
        setRegError('');
        if (!regName.trim()) {
            setRegError('Please enter your full name.');
            return;
        }
        if (!regPhone.trim()) {
            setRegError('Please enter your phone number.');
            return;
        }
        if (!regCounty || !regConstituency || !regWard) {
            setRegError('Please select your County, Constituency, and Ward for customized entry.');
            return;
        }
        if (!regAcceptedTerms) {
            setRegError('You must read and agree to the Terms of Use to participate in conversations.');
            return;
        }

        setRegSaving(true);
        const now = new Date().toISOString();
        const newParticipant: TownHallParticipant = {
            id: `thp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            fullName: regName.trim(),
            phone: regPhone.trim(),
            email: regEmail.trim() || undefined,
            county: regCounty,
            constituency: regConstituency,
            ward: regWard,
            acceptedTerms: true,
            acceptedTermsAt: now,
            termsVersion: TERMS_VERSION,
            registeredAt: now,
        };

        try {
            localStorage.setItem(PARTICIPANT_STORAGE_KEY, JSON.stringify(newParticipant));
        } catch {}

        // Persist participant registration to backend (best-effort)
        const participantImsId = `ims_campaign_townhall_participants_${scopeId}`;
        try {
            const existingRows = await apiService.fetchModuleRecords<any>('institution_module_states', scopeId).catch(() => []);
            const existingMatch = (existingRows || []).find((r: any) => r && r.id === participantImsId);
            const existingList: TownHallParticipant[] = existingMatch?.stateData?.records || existingMatch?.data?.records || [];
            const nextList = [newParticipant, ...existingList.filter((p: any) => p.phone !== newParticipant.phone)].slice(0, 500);
            const payload = { records: nextList };
            await apiService.saveModuleRecord('institution_module_states', {
                id: participantImsId,
                institution_id: scopeId,
                institutionId: scopeId,
                module_id: 'campaign_townhall_participants',
                moduleId: 'campaign_townhall_participants',
                moduleName: 'Campaign Town Hall Participants',
                status: 'active',
                data: payload,
                settings: payload,
                stateData: payload,
                updated_at: now,
            }).catch(() => {});
        } catch {}

        setParticipant(newParticipant);
        // Customized entry: immediately scope Town Hall to the user's registered County/Constituency/Ward
        setSelectedCounty(newParticipant.county);
        setSelectedConstituency(newParticipant.constituency);
        setSelectedWard(newParticipant.ward);
        setRegSaving(false);
        setShowRegisterModal(false);
    };

    const handleSignOutParticipant = () => {
        try {
            localStorage.removeItem(PARTICIPANT_STORAGE_KEY);
        } catch {}
        setParticipant(null);
    };

    const matchesLocation = useCallback((item: { county?: string; constituency?: string; ward?: string; location?: string }) => {
        const locStr = [item.county, item.constituency, item.ward, item.location].filter(Boolean).join(' ').toLowerCase();
        if (selectedWard && !locStr.includes(selectedWard.toLowerCase())) return false;
        if (selectedConstituency && !locStr.includes(selectedConstituency.toLowerCase())) return false;
        if (selectedCounty && !locStr.includes(selectedCounty.toLowerCase())) return false;
        return true;
    }, [selectedCounty, selectedConstituency, selectedWard]);

    const matchingEvents = useMemo(() => {
        return events.filter(ev => matchesLocation({
            county: (ev as any).county,
            constituency: (ev as any).constituency,
            ward: (ev as any).ward,
            location: ev.location,
        }));
    }, [events, matchesLocation]);

    const matchingPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return posts
            .filter(p => matchesLocation(p))
            .filter(p => selectedTopic === 'All Issues' || p.topic === selectedTopic)
            .filter(p => !linkedEventId || p.linkedEventId === linkedEventId)
            .filter(p => {
                if (!q) return true;
                return [p.content, p.authorName, p.topic, p.ward, p.constituency, p.county, p.linkedEventTitle]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase()
                    .includes(q);
            })
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }, [posts, matchesLocation, selectedTopic, linkedEventId, searchQuery]);

    const handleCreatePost = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isParticipantReady) {
            if (!allowGuestPost && onRequireSignIn) {
                onRequireSignIn();
            } else {
                openRegistrationModal();
            }
            return;
        }
        const text = postContent.trim();
        if (!text) return;
        setPosting(true);
        const ev = events.find(x => x.id === linkedEventId);
        const newPost: TownHallPost = {
            id: `th_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            authorName: activeAuthorName || 'Registered Citizen',
            authorRole: authorId ? 'Supporter' : 'Registered Citizen',
            county: selectedCounty || participant?.county || undefined,
            constituency: selectedConstituency || participant?.constituency || undefined,
            ward: selectedWard || participant?.ward || undefined,
            topic: postTopic,
            linkedEventId: ev?.id,
            linkedEventTitle: ev?.title,
            content: text,
            upvotes: [],
            comments: [],
            createdAt: new Date().toISOString(),
        };
        await persistPosts([newPost, ...posts]);
        setPostContent('');
        setPosting(false);
    };

    const handleToggleUpvote = async (postId: string) => {
        if (!isParticipantReady) {
            openRegistrationModal();
            return;
        }
        const next = posts.map(p => {
            if (p.id !== postId) return p;
            const has = p.upvotes.includes(viewerKey);
            return {
                ...p,
                upvotes: has ? p.upvotes.filter(id => id !== viewerKey) : [...p.upvotes, viewerKey],
            };
        });
        await persistPosts(next);
    };

    const handleAddComment = async (postId: string) => {
        if (!isParticipantReady) {
            openRegistrationModal();
            return;
        }
        const text = commentText.trim();
        if (!text) return;
        setSubmittingComment(true);
        const next = posts.map(p => {
            if (p.id !== postId) return p;
            return {
                ...p,
                comments: [
                    ...p.comments,
                    {
                        id: `cmt_${Date.now()}`,
                        authorName: activeAuthorName || 'Registered Citizen',
                        content: text,
                        createdAt: new Date().toISOString(),
                    },
                ],
            };
        });
        await persistPosts(next);
        setCommentText('');
        setSubmittingComment(false);
    };

    const cardCls = darkTheme
        ? 'bg-slate-900/90 border-white/10 text-white'
        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white';
    const inputCls = darkTheme
        ? 'bg-slate-950/80 border-white/15 text-white placeholder:text-slate-500'
        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white';

    return (
        <div className="space-y-6">
            {/* Location & Search Filter Bar */}
            <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardCls}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-sm sm:text-base font-black uppercase tracking-tight">
                                Location-Mapped Events &amp; Issue Wall
                            </h3>
                            <p className="text-[11px] text-slate-400">
                                Filter by your County, Constituency, or Ward to see nearby events and citizen discussions.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {participant && !authorId ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedCounty(participant.county);
                                        setSelectedConstituency(participant.constituency);
                                        setSelectedWard(participant.ward);
                                    }}
                                    className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-black flex items-center gap-1.5"
                                    title="Jump back to your registered Ward"
                                >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>{participant.fullName} • {participant.ward}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSignOutParticipant}
                                    className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${inputCls}`}
                                    title="Switch citizen profile"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                </button>
                            </>
                        ) : !authorId ? (
                            <button
                                type="button"
                                onClick={openRegistrationModal}
                                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                            >
                                <UserCheck className="w-3.5 h-3.5" />
                                Register to Participate
                            </button>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => setShowTermsModal(true)}
                            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${inputCls}`}
                        >
                            <FileText className="w-3.5 h-3.5 text-indigo-400" />
                            Terms
                        </button>
                        <button
                            type="button"
                            onClick={loadAll}
                            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${inputCls}`}
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <select
                        value={selectedCounty}
                        onChange={e => {
                            setSelectedCounty(e.target.value);
                            setSelectedConstituency('');
                            setSelectedWard('');
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                    >
                        <option value="">All Counties ({countyNames.length})</option>
                        {countyNames.map(cName => (
                            <option key={cName} value={cName}>{cName}</option>
                        ))}
                    </select>

                    <select
                        value={selectedConstituency}
                        onChange={e => {
                            setSelectedConstituency(e.target.value);
                            setSelectedWard('');
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                    >
                        <option value="">All Constituencies ({filteredConstituencies.length})</option>
                        {filteredConstituencies.map(cnName => (
                            <option key={cnName} value={cnName}>{cnName}</option>
                        ))}
                    </select>

                    <select
                        value={selectedWard}
                        onChange={e => setSelectedWard(e.target.value)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                    >
                        <option value="">All Wards ({filteredWards.length})</option>
                        {filteredWards.map(wName => (
                            <option key={wName} value={wName}>{wName}</option>
                        ))}
                    </select>

                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search events or issues..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className={`w-full min-h-[44px] pl-8 pr-3 py-2 rounded-xl border text-xs font-medium ${inputCls}`}
                        />
                    </div>
                </div>

                {/* Topic Filter Pills */}
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {TOPICS.map(t => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setSelectedTopic(t)}
                            className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                selectedTopic === t
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : darkTheme
                                    ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </div>

            {/* Location-Matched Upcoming Events */}
            {matchingEvents.length > 0 && (
                <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardCls}`}>
                    <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                            <Calendar className="w-4 h-4" />
                            Political Events {selectedWard || selectedConstituency || selectedCounty ? `in ${selectedWard || selectedConstituency || selectedCounty}` : 'Near You'} ({matchingEvents.length})
                        </h4>
                        {linkedEventId && (
                            <button
                                type="button"
                                onClick={() => setLinkedEventId('')}
                                className="text-[10px] font-black uppercase text-indigo-400 hover:underline"
                            >
                                Show All Discussions
                            </button>
                        )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {matchingEvents.slice(0, 6).map(ev => {
                            const isSelected = linkedEventId === ev.id;
                            return (
                                <div
                                    key={ev.id}
                                    className={`p-4 rounded-2xl border transition-all space-y-2 ${
                                        isSelected
                                            ? 'border-indigo-500 bg-indigo-600/15'
                                            : darkTheme
                                            ? 'border-white/10 bg-slate-950/60'
                                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="font-black text-xs leading-snug">{ev.title}</p>
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[9px] font-black uppercase shrink-0">
                                            {(ev as any).type || (ev as any).eventType || 'Rally'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 flex items-center gap-1">
                                        <MapPin className="w-3 h-3 text-indigo-400 shrink-0" />
                                        <span className="truncate">{ev.location || 'Venue TBA'}</span>
                                    </p>
                                    <div className="flex items-center justify-between pt-1">
                                        <span className="text-[10px] font-mono text-slate-400">{(ev as any).date || (ev as any).eventDate || (ev as any).startDate || ''}</span>
                                        <button
                                            type="button"
                                            onClick={() => setLinkedEventId(isSelected ? '' : ev.id)}
                                            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider"
                                        >
                                            {isSelected ? 'Showing Posts' : 'View / Discuss'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Raise an Issue / Post Composer */}
            {!isParticipantReady ? (
                <div className={`p-5 sm:p-6 rounded-3xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${cardCls}`}>
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                            <h4 className="text-sm font-black uppercase tracking-tight">
                                Register to Join Your Local Conversation
                            </h4>
                        </div>
                        <p className="text-xs text-slate-400 max-w-2xl">
                            Select your <strong className="text-white">County, Constituency, and Ward</strong> and accept the{' '}
                            <button
                                type="button"
                                onClick={() => setShowTermsModal(true)}
                                className="text-indigo-400 underline font-bold hover:text-indigo-300"
                            >
                                Terms of Use
                            </button>{' '}
                            for customized local entry to post issues, comment, and endorse priorities.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openRegistrationModal}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shrink-0 shadow-lg"
                    >
                        <UserCheck className="w-4 h-4" />
                        Register &amp; Enter Ward
                    </button>
                </div>
            ) : (
                <form onSubmit={handleCreatePost} className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-indigo-400" />
                            Citizen Issue &amp; Discussion Wall
                            <span className="ml-1 px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[10px] font-bold normal-case">
                                Posting as {activeAuthorName}
                            </span>
                        </h4>
                        {(selectedCounty || selectedConstituency || selectedWard) && (
                            <span className="text-[10px] font-bold text-emerald-400">
                                Tagging: {[selectedCounty, selectedConstituency, selectedWard].filter(Boolean).join(' • ')}
                            </span>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                            value={postTopic}
                            onChange={e => setPostTopic(e.target.value)}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                        >
                            {TOPICS.filter(t => t !== 'All Issues').map(t => (
                                <option key={t} value={t}>{t}</option>
                            ))}
                        </select>
                        {matchingEvents.length > 0 && (
                            <select
                                value={linkedEventId}
                                onChange={e => setLinkedEventId(e.target.value)}
                                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                            >
                                <option value="">General Issue (Optional Event Link)</option>
                                {matchingEvents.map(ev => (
                                    <option key={ev.id} value={ev.id}>Event: {ev.title}</option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            type="text"
                            required
                            placeholder="Share a local priority, ask a candidate question, or comment on an upcoming rally..."
                            value={postContent}
                            onChange={e => setPostContent(e.target.value)}
                            className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium ${inputCls}`}
                        />
                        <button
                            type="submit"
                            disabled={posting || !postContent.trim()}
                            className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0"
                        >
                            {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                            Post Issue
                        </button>
                    </div>
                </form>
            )}

            {/* Posts Feed */}
            <div className="space-y-3">
                {loading ? (
                    <div className={`p-10 rounded-3xl border text-center ${cardCls}`}>
                        <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mx-auto" />
                    </div>
                ) : matchingPosts.length === 0 ? (
                    <div className={`p-10 rounded-3xl border text-center space-y-2 ${cardCls}`}>
                        <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
                        <p className="text-sm font-bold">No discussions in this location yet</p>
                        <p className="text-xs text-slate-400">Be the first to raise a priority or ask a question above.</p>
                    </div>
                ) : (
                    matchingPosts.map(post => {
                        const upvoted = post.upvotes.includes(viewerKey);
                        const isOpen = openCommentsId === post.id;
                        const locBadge = [post.county, post.constituency, post.ward].filter(Boolean).join(' • ');
                        return (
                            <div key={post.id} className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardCls}`}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-black text-xs">{post.authorName}</span>
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                            <Tag className="w-2.5 h-2.5" /> {post.topic}
                                        </span>
                                        {locBadge && (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                                                <MapPin className="w-2.5 h-2.5" /> {locBadge}
                                            </span>
                                        )}
                                        {post.linkedEventTitle && (
                                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                                                Event: {post.linkedEventTitle}
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-[10px] text-slate-400">{formatTime(post.createdAt)}</span>
                                </div>

                                <p className="text-xs sm:text-sm leading-relaxed opacity-90">{post.content}</p>

                                <div className="flex items-center gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => handleToggleUpvote(post.id)}
                                        className={`min-h-[36px] px-3 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 transition-all ${
                                            upvoted
                                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                                : darkTheme
                                                ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                                : 'bg-slate-50 border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <ThumbsUp className="w-3.5 h-3.5" />
                                        <span>Endorse ({post.upvotes.length})</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpenCommentsId(isOpen ? null : post.id);
                                            setCommentText('');
                                        }}
                                        className={`min-h-[36px] px-3 py-1 rounded-xl border text-[11px] font-black flex items-center gap-1.5 ${
                                            darkTheme
                                                ? 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                                : 'bg-slate-50 border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <MessageSquare className="w-3.5 h-3.5" />
                                        <span>Comments ({post.comments.length})</span>
                                    </button>
                                </div>

                                {isOpen && (
                                    <div className="pt-2 pl-3 border-l-2 border-indigo-500/40 space-y-2">
                                        {post.comments.map(c => (
                                            <div key={c.id} className={`p-2.5 rounded-xl text-xs ${darkTheme ? 'bg-slate-950/70' : 'bg-slate-50 dark:bg-slate-800'}`}>
                                                <div className="flex justify-between gap-2 mb-0.5">
                                                    <span className="font-black text-[10px] text-indigo-400 uppercase">{c.authorName}</span>
                                                    <span className="text-[10px] text-slate-400">{formatTime(c.createdAt)}</span>
                                                </div>
                                                <p className="opacity-90">{c.content}</p>
                                            </div>
                                        ))}
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="Add a comment..."
                                                value={commentText}
                                                onChange={e => setCommentText(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleAddComment(post.id);
                                                    }
                                                }}
                                                className={`flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs ${inputCls}`}
                                            />
                                            <button
                                                type="button"
                                                disabled={submittingComment || !commentText.trim()}
                                                onClick={() => handleAddComment(post.id)}
                                                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-[10px] font-black uppercase"
                                            >
                                                Reply
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Citizen Registration & Customized Entry Modal */}
            {showRegisterModal && (
                <div className="fixed inset-0 z-[200] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                    <div className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden my-auto ${cardCls}`}>
                        <div className="p-5 border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center">
                                    <UserCheck className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-tight">Citizen Registration</h3>
                                    <p className="text-[11px] text-slate-400">
                                        Enter your location for customized Ward &amp; Constituency access
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowRegisterModal(false)}
                                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleRegisterParticipant} className="p-5 space-y-4">
                            {regError && (
                                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                                    {regError}
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Amina Wanjiku"
                                        value={regName}
                                        onChange={e => setRegName(e.target.value)}
                                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Phone Number *
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        placeholder="e.g. 0712 345 678"
                                        value={regPhone}
                                        onChange={e => setRegPhone(e.target.value)}
                                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                    Email Address (Optional)
                                </label>
                                <input
                                    type="email"
                                    placeholder="you@example.com"
                                    value={regEmail}
                                    onChange={e => setRegEmail(e.target.value)}
                                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                                />
                            </div>

                            <div className="p-3.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 space-y-3">
                                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5" />
                                    Customized Entry Location *
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <select
                                        required
                                        value={regCounty}
                                        onChange={e => {
                                            setRegCounty(e.target.value);
                                            setRegConstituency('');
                                            setRegWard('');
                                        }}
                                        className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                                    >
                                        <option value="">Select County *</option>
                                        {countyNames.map(cName => (
                                            <option key={cName} value={cName}>{cName}</option>
                                        ))}
                                    </select>

                                    <select
                                        required
                                        disabled={!regCounty}
                                        value={regConstituency}
                                        onChange={e => {
                                            setRegConstituency(e.target.value);
                                            setRegWard('');
                                        }}
                                        className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold disabled:opacity-50 ${inputCls}`}
                                    >
                                        <option value="">Constituency *</option>
                                        {regConstituencies.map(cnName => (
                                            <option key={cnName} value={cnName}>{cnName}</option>
                                        ))}
                                    </select>

                                    <select
                                        required
                                        disabled={!regConstituency}
                                        value={regWard}
                                        onChange={e => setRegWard(e.target.value)}
                                        className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold disabled:opacity-50 ${inputCls}`}
                                    >
                                        <option value="">Select Ward *</option>
                                        {regWards.map(wName => (
                                            <option key={wName} value={wName}>{wName}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Terms of Use Preview & Agreement */}
                            <div className="space-y-2.5">
                                <div className="p-3 rounded-2xl border border-white/10 bg-slate-950/60 max-h-32 overflow-y-auto space-y-2 text-[11px] text-slate-300">
                                    <p className="font-black text-white uppercase tracking-wider text-[10px]">
                                        EduAI Campaign Portal — Terms of Use ({TERMS_VERSION})
                                    </p>
                                    {TERMS_OF_USE_SECTIONS.map(sec => (
                                        <div key={sec.title}>
                                            <p className="font-bold text-indigo-300">{sec.title}</p>
                                            <p className="text-slate-400 leading-relaxed">{sec.body}</p>
                                        </div>
                                    ))}
                                </div>

                                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={regAcceptedTerms}
                                        onChange={e => setRegAcceptedTerms(e.target.checked)}
                                        className="mt-0.5 w-4 h-4 rounded accent-emerald-500 shrink-0"
                                    />
                                    <span className="text-xs text-slate-300 leading-snug">
                                        I have read and agree to the{' '}
                                        <button
                                            type="button"
                                            onClick={() => setShowTermsModal(true)}
                                            className="text-indigo-400 underline font-bold"
                                        >
                                            Terms of Use &amp; Community Guidelines
                                        </button>
                                        .
                                    </span>
                                </label>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowRegisterModal(false)}
                                    className={`px-4 py-2.5 rounded-xl border text-xs font-bold ${inputCls}`}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={regSaving}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    {regSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                                    Agree &amp; Enter Conversation
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Standalone Terms of Use Modal */}
            {showTermsModal && (
                <div className="fixed inset-0 z-[210] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                    <div className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden my-auto ${cardCls}`}>
                        <div className="p-5 border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                                    <FileText className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-tight">
                                        Terms of Use &amp; Community Guidelines
                                    </h3>
                                    <p className="text-[11px] text-slate-400">Version {TERMS_VERSION} • EduAI Campaign Portal</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowTermsModal(false)}
                                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto text-xs leading-relaxed">
                            {TERMS_OF_USE_SECTIONS.map(sec => (
                                <div key={sec.title} className="p-3.5 rounded-2xl border border-white/10 bg-slate-950/60 space-y-1">
                                    <h4 className="font-black text-indigo-300">{sec.title}</h4>
                                    <p className="text-slate-300">{sec.body}</p>
                                </div>
                            ))}
                        </div>

                        <div className="p-4 border-t border-white/10 flex justify-end gap-2">
                            {!isParticipantReady && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowTermsModal(false);
                                        setRegAcceptedTerms(true);
                                        openRegistrationModal();
                                    }}
                                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black uppercase"
                                >
                                    Accept &amp; Register
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowTermsModal(false)}
                                className={`px-4 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
