import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    MapPin, Calendar, MessageSquare, ThumbsUp, Send, RefreshCw, Loader2, Search, Tag, Users
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import type { County, Constituency, Ward, CampaignEvent } from '../../types';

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

    // Location & Topic Filters
    const [selectedCounty, setSelectedCounty] = useState('');
    const [selectedConstituency, setSelectedConstituency] = useState('');
    const [selectedWard, setSelectedWard] = useState('');
    const [selectedTopic, setSelectedTopic] = useState('All Issues');
    const [searchQuery, setSearchQuery] = useState('');

    // New Post Composer
    const [guestName, setGuestName] = useState(authorName || '');
    const [postTopic, setPostTopic] = useState('Roads & Infrastructure');
    const [postContent, setPostContent] = useState('');
    const [linkedEventId, setLinkedEventId] = useState('');
    const [posting, setPosting] = useState(false);

    // Comments & Upvotes
    const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
    const [commentText, setCommentText] = useState('');
    const [submittingComment, setSubmittingComment] = useState(false);

    const viewerKey = useMemo(() => {
        if (authorId) return authorId;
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
    }, [authorId]);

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

    const filteredConstituencies = useMemo(() => {
        if (!selectedCounty) return constituencies;
        const cObj = counties.find(c => c.name === selectedCounty);
        return constituencies.filter(cn => (cObj && (cn as any).county_id === cObj.id) || (cn as any).countyName === selectedCounty);
    }, [counties, constituencies, selectedCounty]);

    const filteredWards = useMemo(() => {
        if (!selectedConstituency) return wards;
        const cnObj = constituencies.find(c => c.name === selectedConstituency);
        return wards.filter(w => (cnObj && (w as any).constituency_id === cnObj.id) || (w as any).constituencyName === selectedConstituency);
    }, [constituencies, wards, selectedConstituency]);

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
        if (!allowGuestPost && !authorId) {
            onRequireSignIn?.();
            return;
        }
        const text = postContent.trim();
        if (!text) return;
        setPosting(true);
        const ev = events.find(x => x.id === linkedEventId);
        const newPost: TownHallPost = {
            id: `th_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            authorName: authorName || guestName.trim() || 'Concerned Citizen',
            authorRole: authorId ? 'Supporter' : 'Citizen',
            county: selectedCounty || undefined,
            constituency: selectedConstituency || undefined,
            ward: selectedWard || undefined,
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
                        authorName: authorName || guestName.trim() || 'Citizen',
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
                    <button
                        type="button"
                        onClick={loadAll}
                        className={`self-start sm:self-auto px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${inputCls}`}
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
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
                        <option value="">All Counties ({counties.length || 47})</option>
                        {counties.map(c => (
                            <option key={c.id} value={c.name}>{c.name}</option>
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
                        <option value="">All Constituencies</option>
                        {filteredConstituencies.map(cn => (
                            <option key={cn.id} value={cn.name}>{cn.name}</option>
                        ))}
                    </select>

                    <select
                        value={selectedWard}
                        onChange={e => setSelectedWard(e.target.value)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold ${inputCls}`}
                    >
                        <option value="">All Wards</option>
                        {filteredWards.map(w => (
                            <option key={w.id} value={w.name}>{w.name}</option>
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
            <form onSubmit={handleCreatePost} className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-widest flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-indigo-400" />
                        Citizen Issue &amp; Discussion Wall
                    </h4>
                    {(selectedCounty || selectedConstituency || selectedWard) && (
                        <span className="text-[10px] font-bold text-emerald-400">
                            Tagging: {[selectedCounty, selectedConstituency, selectedWard].filter(Boolean).join(' • ')}
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {!authorName && (
                        <input
                            type="text"
                            placeholder="Your Name (or Citizen)"
                            value={guestName}
                            onChange={e => setGuestName(e.target.value)}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                        />
                    )}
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
        </div>
    );
};
