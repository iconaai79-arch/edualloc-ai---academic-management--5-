import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Bell, MessageSquare, Send, RefreshCw, CheckCheck, Megaphone, Smartphone,
    Loader2, Reply, Plus, X, Clock, User as UserIcon
} from 'lucide-react';
import { apiService } from '../services/apiService';
import type { User } from '../types';

interface ParentCommunicationFeedProps {
    user?: User;
    users?: User[];
    childrenList: User[];
    institutionId?: string;
}

interface FeedItem {
    id: string;
    source: 'school_comm' | 'notification' | 'sms';
    title: string;
    content: string;
    senderName: string;
    senderId?: string;
    createdAt: string;
    timestampMs: number;
    isRead: boolean;
    priority?: string;
    replyToId?: string;
    studentName?: string;
    isFromParent: boolean;
    raw?: any;
}

const normalizePhone9 = (val: any): string => {
    const digits = String(val || '').replace(/\D/g, '');
    return digits.length >= 9 ? digits.slice(-9) : digits;
};

const formatFeedTime = (iso: string): string => {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return 'Just now';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return new Date(ms).toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const ParentCommunicationFeed: React.FC<ParentCommunicationFeedProps> = ({
    user,
    users = [],
    childrenList,
    institutionId,
}) => {
    const [items, setItems] = useState<FeedItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
    const [filterSource, setFilterSource] = useState<'all' | 'school_comm' | 'sms' | 'notification'>('all');
    const [replyingToId, setReplyingToId] = useState<string | null>(null);
    const [replyText, setReplyText] = useState<string>('');
    const [isSendingReply, setIsSendingReply] = useState<boolean>(false);

    const [isComposingNew, setIsComposingNew] = useState<boolean>(false);
    const [newSubject, setNewSubject] = useState<string>('');
    const [newMessage, setNewMessage] = useState<string>('');
    const [selectedChildId, setSelectedChildId] = useState<string>(() => childrenList[0]?.id || '');
    const [isSendingNew, setIsSendingNew] = useState<boolean>(false);
    const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    useEffect(() => {
        if (!selectedChildId && childrenList[0]?.id) {
            setSelectedChildId(childrenList[0].id);
        }
    }, [childrenList, selectedChildId]);

    const instId = institutionId || user?.institutionId || childrenList[0]?.institutionId || '';

    const loadFeed = useCallback(async (silent = false) => {
        if (!user?.id && !instId) {
            setIsLoading(false);
            return;
        }
        if (!silent) setIsLoading(true);
        else setIsRefreshing(true);

        try {
            const [rawComms, rawNotifs, rawSms] = await Promise.all([
                instId ? apiService.fetchModuleRecords<any>('school_communications', instId).catch(() => []) : Promise.resolve([]),
                user?.id ? apiService.fetchNotifications(user.id).catch(() => []) : Promise.resolve([]),
                instId ? apiService.fetchModuleRecords<any>('sms_logs', instId).catch(() => []) : Promise.resolve([]),
            ]);

            const childIdSet = new Set<string>();
            const childAdmSet = new Set<string>();
            const childNameSet = new Set<string>();
            childrenList.forEach(c => {
                const cid = String(c.id || '').trim();
                if (cid) {
                    childIdSet.add(cid);
                    childIdSet.add(cid.replace(/^u_/, ''));
                }
                const adm = String(c.admissionNumber || (c as any).admission_number || '').trim().toLowerCase();
                if (adm) childAdmSet.add(adm);
                const nm = String(c.name || '').trim().toLowerCase();
                if (nm) childNameSet.add(nm);
            });
            const parentPhone9 = normalizePhone9(user?.phoneNumber);

            const normalized: FeedItem[] = [];

            // 1. School Communications (notices, circulars, & replies)
            (rawComms || []).forEach((c: any) => {
                if (!c) return;
                const targetRole = String(c.targetRole || c.target_role || c.targetGroup || '').toLowerCase();
                const targetUserId = String(c.targetUserId || c.target_user_id || c.recipientId || '').trim();
                const senderId = String(c.senderId || c.sender_id || '').trim();
                const recStudentId = String(c.studentId || c.student_id || '').trim();
                const isOwn = Boolean(user?.id && (senderId === user.id || targetUserId === user.id));
                const isChildMatch = Boolean(recStudentId && (childIdSet.has(recStudentId) || childIdSet.has(recStudentId.replace(/^u_/, ''))));
                const isParentTarget =
                    targetRole === 'parent' ||
                    targetRole === 'parents' ||
                    targetRole === 'all' ||
                    targetRole === 'parents_and_students' ||
                    (!targetRole && !targetUserId);

                if (!isOwn && !isChildMatch && !isParentTarget && !c.replyToId && !c.reply_to_id) return;
                // Exclude purely internal admin/staff workflow notices unless addressed to this parent
                if (!isOwn && !isChildMatch && ['headteacher', 'principal', 'staff', 'teachers', 'bursar', 'admin'].includes(targetRole)) {
                    return;
                }

                const createdAt = c.createdAt || c.created_at || new Date().toISOString();
                normalized.push({
                    id: String(c.id),
                    source: 'school_comm',
                    title: c.title || c.subject || (c.replyToId ? 'Reply' : 'School Notice'),
                    content: c.content || c.message || '',
                    senderName: c.senderName || c.sender_name || (isOwn ? (user?.name || 'Parent') : 'School Administration'),
                    senderId,
                    createdAt,
                    timestampMs: Date.parse(createdAt) || 0,
                    isRead: Boolean(c.read || c.isRead || isOwn),
                    priority: c.priority,
                    replyToId: c.replyToId || c.reply_to_id,
                    studentName: c.studentName || c.student_name,
                    isFromParent: Boolean(user?.id && senderId === user.id) || String(c.senderRole || '').toLowerCase() === 'parent',
                    raw: c,
                });
            });

            // 2. App Notifications for this parent
            (rawNotifs || []).forEach((n: any) => {
                if (!n) return;
                const createdAt = n.createdAt || n.created_at || n.timestamp || new Date().toISOString();
                normalized.push({
                    id: `notif_${n.id}`,
                    source: 'notification',
                    title: n.title || 'School Alert',
                    content: n.message || n.content || '',
                    senderName: n.senderName || 'School System',
                    createdAt,
                    timestampMs: Date.parse(createdAt) || 0,
                    isRead: Boolean(n.read || n.isRead),
                    priority: n.type === 'alert' || n.type === 'warning' ? 'high' : 'normal',
                    isFromParent: false,
                    raw: n,
                });
            });

            // 3. SMS Logs sent to parent's phone or linked child
            (rawSms || []).forEach((s: any) => {
                if (!s) return;
                const recPhone9 = normalizePhone9(s.recipient || s.phone || s.phoneNumber || s.to);
                const sid = String(s.studentId || s.student_id || '').trim();
                const adm = String(s.admissionNumber || s.admission_number || '').trim().toLowerCase();
                const rName = String(s.recipientName || s.studentName || '').trim().toLowerCase();
                const matchesParentPhone = Boolean(parentPhone9 && recPhone9 && parentPhone9 === recPhone9);
                const matchesChild =
                    Boolean(sid && (childIdSet.has(sid) || childIdSet.has(sid.replace(/^u_/, '')))) ||
                    Boolean(adm && childAdmSet.has(adm)) ||
                    Boolean(rName && childNameSet.has(rName));
                if (!matchesParentPhone && !matchesChild) return;

                const createdAt = s.sentAt || s.sent_at || s.createdAt || s.created_at || new Date().toISOString();
                normalized.push({
                    id: `sms_${s.id}`,
                    source: 'sms',
                    title: s.category ? `SMS: ${s.category}` : 'School SMS Alert',
                    content: s.message || s.content || '',
                    senderName: s.senderId || 'School SMS',
                    createdAt,
                    timestampMs: Date.parse(createdAt) || 0,
                    isRead: true,
                    studentName: s.studentName || s.recipientName,
                    isFromParent: false,
                    raw: s,
                });
            });

            normalized.sort((a, b) => b.timestampMs - a.timestampMs);
            setItems(normalized);
        } catch (err) {
            console.warn('Failed to load parent communication feed:', err);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [user?.id, user?.name, user?.phoneNumber, instId, childrenList]);

    useEffect(() => {
        loadFeed(false);
        const interval = setInterval(() => loadFeed(true), 30000);
        const onNotifEvent = () => loadFeed(true);
        window.addEventListener('app_notification_created', onNotifEvent);
        return () => {
            clearInterval(interval);
            window.removeEventListener('app_notification_created', onNotifEvent);
        };
    }, [loadFeed]);

    const notifySchoolAdmins = async (title: string, message: string, linkId: string) => {
        const recipients = (users || []).filter(u =>
            u &&
            (!instId || u.institutionId === instId) &&
            ['admin', 'headteacher', 'principal', 'bursar', 'super_admin'].includes(String(u.role || '').toLowerCase())
        );
        await Promise.all(
            recipients.slice(0, 5).map(admin =>
                apiService.createNotification({
                    userId: admin.id,
                    institutionId: instId,
                    title,
                    message,
                    type: 'info',
                    link: `/communications#${linkId}`,
                    metadata: { source: 'parent_reply', parentId: user?.id, parentName: user?.name },
                }).catch(() => {})
            )
        );
    };

    const handleSendReply = async (parentItem: FeedItem) => {
        const text = replyText.trim();
        if (!text || !instId) return;
        setIsSendingReply(true);
        setStatusNotice(null);
        try {
            const replyId = `comm_reply_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const childNames = childrenList.map(c => c.name).filter(Boolean).join(', ');
            const newRecord = {
                id: replyId,
                institutionId: instId,
                type: 'parent_reply',
                title: `Re: ${parentItem.title}`,
                content: text,
                senderId: user?.id || 'parent',
                senderName: user?.name || 'Parent',
                senderRole: 'parent',
                targetRole: 'admin',
                replyToId: parentItem.id,
                studentName: parentItem.studentName || childNames || undefined,
                priority: 'normal',
                status: 'sent',
                createdAt: new Date().toISOString(),
            };
            await apiService.saveModuleRecord('school_communications', newRecord);
            await notifySchoolAdmins(
                `Parent Reply: ${user?.name || 'Parent'}`,
                `${text.slice(0, 120)}${childNames ? ` (${childNames})` : ''}`,
                replyId
            );
            setReplyText('');
            setReplyingToId(null);
            setStatusNotice({ type: 'ok', text: 'Reply sent to the school office.' });
            await loadFeed(true);
        } catch (err: any) {
            setStatusNotice({ type: 'err', text: err?.message || 'Failed to send reply.' });
        } finally {
            setIsSendingReply(false);
        }
    };

    const handleSendNewMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const msg = newMessage.trim();
        if (!msg || !instId) return;
        setIsSendingNew(true);
        setStatusNotice(null);
        try {
            const msgId = `comm_parent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const targetChild = childrenList.find(c => c.id === selectedChildId) || childrenList[0];
            const subj = newSubject.trim() || `Message from ${user?.name || 'Parent'}`;
            await apiService.saveModuleRecord('school_communications', {
                id: msgId,
                institutionId: instId,
                type: 'parent_inquiry',
                title: subj,
                content: msg,
                senderId: user?.id || 'parent',
                senderName: user?.name || 'Parent',
                senderRole: 'parent',
                targetRole: 'admin',
                studentId: targetChild?.id,
                studentName: targetChild?.name,
                priority: 'normal',
                status: 'sent',
                createdAt: new Date().toISOString(),
            });
            await notifySchoolAdmins(
                `New Parent Message: ${subj}`,
                `${user?.name || 'Parent'}: ${msg.slice(0, 120)}${targetChild?.name ? ` (${targetChild.name})` : ''}`,
                msgId
            );
            setNewSubject('');
            setNewMessage('');
            setIsComposingNew(false);
            setStatusNotice({ type: 'ok', text: 'Message sent to school administration.' });
            await loadFeed(true);
        } catch (err: any) {
            setStatusNotice({ type: 'err', text: err?.message || 'Could not send message.' });
        } finally {
            setIsSendingNew(false);
        }
    };

    const handleMarkRead = async (item: FeedItem) => {
        if (item.source !== 'notification' || item.isRead) return;
        const rawId = item.raw?.id || item.id.replace(/^notif_/, '');
        await apiService.markNotificationAsRead(String(rawId)).catch(() => {});
        setItems(prev => prev.map(i => (i.id === item.id ? { ...i, isRead: true } : i)));
    };

    const { topLevelItems, repliesByParentId, unreadCount } = useMemo(() => {
        const replyMap = new Map<string, FeedItem[]>();
        items.forEach(item => {
            if (item.replyToId) {
                const list = replyMap.get(item.replyToId) || [];
                list.push(item);
                replyMap.set(item.replyToId, list);
            }
        });
        replyMap.forEach(list => list.sort((a, b) => a.timestampMs - b.timestampMs));

        const top = items
            .filter(item => !item.replyToId)
            .filter(item => filterSource === 'all' || item.source === filterSource);

        const unread = items.filter(i => !i.isRead && !i.isFromParent).length;
        return { topLevelItems: top, repliesByParentId: replyMap, unreadCount: unread };
    }, [items, filterSource]);

    return (
        <div className="bg-white dark:bg-slate-800 rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-900/30">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 shrink-0">
                        <Megaphone className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                School Communications Live Feed
                            </h3>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Live
                            </span>
                            {unreadCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                                    {unreadCount} new
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Latest notices, SMS alerts, and updates from school — reply directly below.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={() => loadFeed(true)}
                        disabled={isRefreshing}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 flex items-center gap-1.5 transition-all active:scale-95"
                        title="Refresh feed"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
                        <span className="hidden sm:inline">Refresh</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsComposingNew(prev => !prev)}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm shadow-indigo-500/20 transition-all active:scale-95"
                    >
                        {isComposingNew ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{isComposingNew ? 'Cancel' : 'Message School'}</span>
                    </button>
                </div>
            </div>

            {/* Status Banner */}
            {statusNotice && (
                <div className={`mx-5 mt-4 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between ${
                    statusNotice.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                }`}>
                    <span>{statusNotice.text}</span>
                    <button type="button" onClick={() => setStatusNotice(null)} aria-label="Dismiss">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Quick Compose New Message to School */}
            {isComposingNew && (
                <form onSubmit={handleSendNewMessage} className="p-5 border-b border-slate-100 dark:border-slate-700 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                            type="text"
                            placeholder="Subject (e.g. Fee Inquiry, Absence Note)"
                            value={newSubject}
                            onChange={e => setNewSubject(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                        />
                        {childrenList.length > 0 && (
                            <select
                                value={selectedChildId}
                                onChange={e => setSelectedChildId(e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                            >
                                {childrenList.map(c => (
                                    <option key={c.id} value={c.id}>
                                        Regarding: {c.name}{c.admissionNumber ? ` (Adm: ${c.admissionNumber})` : ''}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            required
                            placeholder="Write your message to the school administration..."
                            value={newMessage}
                            onChange={e => setNewMessage(e.target.value)}
                            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white"
                        />
                        <button
                            type="submit"
                            disabled={isSendingNew || !newMessage.trim()}
                            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                        >
                            {isSendingNew ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            Send
                        </button>
                    </div>
                </form>
            )}

            {/* Channel Filter Pills */}
            <div className="px-5 pt-4 pb-2 flex gap-2 overflow-x-auto no-scrollbar">
                {[
                    { id: 'all', label: 'All Updates' },
                    { id: 'school_comm', label: 'School Notices' },
                    { id: 'sms', label: 'SMS Alerts' },
                    { id: 'notification', label: 'Notifications' },
                ].map(tab => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterSource(tab.id as any)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                            filterSource === tab.id
                                ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Feed Stream */}
            <div className="p-5 space-y-3 max-h-[480px] overflow-y-auto">
                {isLoading ? (
                    <div className="py-10 flex flex-col items-center justify-center text-slate-400 gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                        <p className="text-xs font-bold uppercase tracking-wider">Loading school communications...</p>
                    </div>
                ) : topLevelItems.length === 0 ? (
                    <div className="py-10 text-center text-slate-400 space-y-2">
                        <MessageSquare className="w-8 h-8 mx-auto opacity-40" />
                        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No communications yet</p>
                        <p className="text-xs">School notices, SMS alerts, and announcements will appear here in real time.</p>
                    </div>
                ) : (
                    topLevelItems.slice(0, 25).map(item => {
                        const replies = repliesByParentId.get(item.id) || [];
                        const isReplying = replyingToId === item.id;
                        const sourceBadge =
                            item.isFromParent
                                ? { label: 'Your Message', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300', Icon: UserIcon }
                                : item.source === 'sms'
                                ? { label: 'SMS Alert', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300', Icon: Smartphone }
                                : item.source === 'notification'
                                ? { label: 'Alert', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300', Icon: Bell }
                                : { label: 'School Notice', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300', Icon: Megaphone };
                        const BadgeIcon = sourceBadge.Icon;

                        return (
                            <div
                                key={item.id}
                                className={`p-4 rounded-2xl border transition-all ${
                                    !item.isRead && !item.isFromParent
                                        ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/60'
                                        : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-700'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider ${sourceBadge.cls}`}>
                                                <BadgeIcon className="w-3 h-3" />
                                                {sourceBadge.label}
                                            </span>
                                            {item.studentName && (
                                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                                    • {item.studentName}
                                                </span>
                                            )}
                                            {!item.isRead && !item.isFromParent && (
                                                <span className="w-2 h-2 rounded-full bg-indigo-600" title="Unread" />
                                            )}
                                        </div>
                                        <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                                            {item.title}
                                        </h4>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                                            {item.content}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                                                From: {item.senderName}
                                            </span>
                                            <span className="inline-flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {formatFeedTime(item.createdAt)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {item.source === 'notification' && !item.isRead && (
                                            <button
                                                type="button"
                                                onClick={() => handleMarkRead(item)}
                                                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-emerald-600 hover:bg-emerald-50 flex items-center gap-1"
                                                title="Mark as read"
                                            >
                                                <CheckCheck className="w-3 h-3" />
                                                Read
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReplyingToId(isReplying ? null : item.id);
                                                setReplyText('');
                                            }}
                                            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 flex items-center gap-1"
                                        >
                                            <Reply className="w-3 h-3" />
                                            Reply
                                        </button>
                                    </div>
                                </div>

                                {/* Replies Thread */}
                                {replies.length > 0 && (
                                    <div className="mt-3 pl-3 border-l-2 border-indigo-200 dark:border-indigo-800 space-y-2">
                                        {replies.map(r => (
                                            <div key={r.id} className="bg-white dark:bg-slate-800/90 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700 text-xs">
                                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                                    <span className="font-black text-[10px] uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                                        {r.senderName}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400">{formatFeedTime(r.createdAt)}</span>
                                                </div>
                                                <p className="text-slate-700 dark:text-slate-200">{r.content}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Inline Reply Input */}
                                {isReplying && (
                                    <div className="mt-3 flex gap-2">
                                        <input
                                            type="text"
                                            autoFocus
                                            placeholder={`Reply to ${item.senderName}...`}
                                            value={replyText}
                                            onChange={e => setReplyText(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    handleSendReply(item);
                                                }
                                            }}
                                            className="flex-1 px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                                        />
                                        <button
                                            type="button"
                                            disabled={isSendingReply || !replyText.trim()}
                                            onClick={() => handleSendReply(item)}
                                            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1"
                                        >
                                            {isSendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                            Send
                                        </button>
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
