import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
    Inbox, Send, RefreshCw, Loader2, Reply, Search, Paperclip, FileText, X, Clock, User as UserIcon, ThumbsUp, ThumbsDown
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { supabase } from '../lib/supabase';
import {
    fetchSchoolCommunications,
    saveSchoolCommunication,
    fetchCommReactions,
    type CommReactionMap
} from '../utils/parentCommsStorage';
import type { User, Course } from '../types';
import type { CommunicationAttachment } from './ParentCommunicationFeed';

interface StaffParentInboxProps {
    currentUser?: User;
    institutionId?: string;
    users?: User[];
    courses?: Course[];
    studentEnrollments?: any[];
    onCountChange?: (count: number) => void;
}

const ROLE_LABELS: Record<string, string> = {
    admin: 'Administration',
    principal: 'Principal',
    headteacher: 'Principal / Headteacher',
    head_teacher: 'Principal / Headteacher',
    deputy: 'Deputy Principal',
    bursar: 'Bursar / Finance',
    teacher: 'Class Teacher',
    lecturer: 'Class Teacher',
};

const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;
const MAX_ATTACHMENTS = 3;

const formatInboxTime = (iso: string): string => {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return 'Just now';
    return new Date(ms).toLocaleDateString('en-KE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const uploadStaffAttachments = async (files: File[], instId: string): Promise<CommunicationAttachment[]> => {
    const uploaded: CommunicationAttachment[] = [];
    for (const file of files.slice(0, MAX_ATTACHMENTS)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `communications/${instId || 'general'}/${Date.now()}_${safeName}`;
        let url = await apiService.uploadFile(file, 'eduai', path).catch(() => null);
        if (!url && file.size <= 500 * 1024) {
            url = await new Promise<string | null>(resolve => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(file);
            });
        }
        if (url) {
            uploaded.push({
                id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: file.name,
                type: file.type || 'application/octet-stream',
                size: file.size,
                url,
            });
        }
    }
    return uploaded;
};

const InboxAttachments: React.FC<{ attachments?: CommunicationAttachment[] }> = ({ attachments }) => {
    if (!attachments || attachments.length === 0) return null;
    return (
        <div className="mt-2 flex flex-wrap gap-2">
            {attachments.map(att => {
                const isImg = String(att.type || '').startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(att.name);
                if (isImg) {
                    return (
                        <a
                            key={att.id || att.url}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:ring-2 hover:ring-indigo-400 transition-all"
                        >
                            <img src={att.url} alt={att.name} className="w-24 h-16 object-cover" />
                            <p className="px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 truncate max-w-[96px]">{att.name}</p>
                        </a>
                    );
                }
                return (
                    <a
                        key={att.id || att.url}
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50"
                    >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[160px]">{att.name}</span>
                    </a>
                );
            })}
        </div>
    );
};

export const StaffParentInbox: React.FC<StaffParentInboxProps> = ({
    currentUser,
    institutionId,
    users = [],
    courses = [],
    studentEnrollments: enrollmentsProp,
    onCountChange,
}) => {
    const [records, setRecords] = useState<any[]>([]);
    const [enrollments, setEnrollments] = useState<any[]>(enrollmentsProp || []);
    const [reactionsMap, setReactionsMap] = useState<CommReactionMap>({});
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
    const [roleFilter, setRoleFilter] = useState<'all' | 'mine' | 'principal' | 'deputy' | 'bursar' | 'teacher' | 'admin'>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [replyingToId, setReplyingToId] = useState<string | null>(null);
    const [replyText, setReplyText] = useState<string>('');
    const [replyFiles, setReplyFiles] = useState<File[]>([]);
    const [isSendingReply, setIsSendingReply] = useState<boolean>(false);
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const instId = institutionId || currentUser?.institutionId || '';

    const loadInbox = useCallback(async (silent = false) => {
        if (!instId) {
            setIsLoading(false);
            return;
        }
        if (!silent) setIsLoading(true);
        else setIsRefreshing(true);

        try {
            const [raw, rx, enr] = await Promise.all([
                fetchSchoolCommunications(instId).catch(() => []),
                fetchCommReactions(instId).catch(() => ({})),
                enrollmentsProp && enrollmentsProp.length > 0
                    ? Promise.resolve(enrollmentsProp)
                    : apiService.fetchModuleRecords<any>('student_enrollments', instId).catch(() => []),
            ]);
            const list = Array.isArray(raw) ? raw : [];
            setRecords(list);
            setReactionsMap(rx || {});
            setEnrollments(Array.isArray(enr) ? enr : []);

            const parentMsgsCount = list.filter((r: any) =>
                r &&
                !r.replyToId && !r.reply_to_id &&
                (String(r.senderRole || '').toLowerCase() === 'parent' || String(r.type || '').toLowerCase() === 'parent_inquiry')
            ).length;
            onCountChange?.(parentMsgsCount);
        } catch (err) {
            console.warn('Failed to load parent inbox:', err);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [instId, onCountChange]);

    useEffect(() => {
        loadInbox(false);
        const timer = setInterval(() => loadInbox(true), 30000);

        let rtChannel: any = null;
        if (supabase && instId) {
            rtChannel = supabase
                .channel(`staff_inbox_${instId}`)
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'institution_module_states',
                        filter: `institution_id=eq.${instId}`,
                    },
                    () => loadInbox(true)
                )
                .subscribe();
        }

        return () => {
            clearInterval(timer);
            if (rtChannel && supabase) {
                supabase.removeChannel(rtChannel);
            }
        };
    }, [loadInbox, instId]);

    const { threads, repliesByParent, resolveThreadMeta } = useMemo(() => {
        const userById = new Map<string, User>();
        const studentByName = new Map<string, User>();
        (users || []).forEach(u => {
            if (!u) return;
            if (u.id) {
                userById.set(String(u.id), u);
                userById.set(String(u.id).replace(/^u_/, ''), u);
            }
            if (u.role === 'student' && u.name) {
                studentByName.set(u.name.trim().toLowerCase(), u);
            }
        });
        const courseMap = new Map<string, string>();
        (courses || []).forEach(c => {
            if (c?.id) courseMap.set(String(c.id), c.name);
        });
        const enrByStudentId = new Map<string, any>();
        (enrollments || []).forEach(e => {
            const sid = String(e?.studentId || e?.student_id || e?.userId || '').trim();
            if (sid) enrByStudentId.set(sid.replace(/^u_/, ''), e);
        });

        const resolveThreadMeta = (item: any) => {
            const isParentSender = String(item.senderRole || '').toLowerCase() === 'parent' || String(item.type || '').toLowerCase() === 'parent_inquiry';
            const parentUserId = isParentSender ? (item.senderId || item.sender_id) : (item.targetUserId || item.target_user_id);
            const parentUser = parentUserId ? (userById.get(String(parentUserId)) || userById.get(String(parentUserId).replace(/^u_/, ''))) : undefined;
            const parentName = (isParentSender ? item.senderName : undefined) || parentUser?.name || '';

            const rawSid = String(item.studentId || item.student_id || '').trim();
            let studentUser = rawSid ? (userById.get(rawSid) || userById.get(rawSid.replace(/^u_/, ''))) : undefined;
            if (!studentUser && item.studentName) {
                studentUser = studentByName.get(String(item.studentName).trim().toLowerCase());
            }
            if (!studentUser && parentUser?.studentIds?.length) {
                const firstSid = String(parentUser.studentIds[0]);
                studentUser = userById.get(firstSid) || userById.get(firstSid.replace(/^u_/, ''));
            }
            const cleanSid = String(studentUser?.id || rawSid || '').replace(/^u_/, '');
            const enr = cleanSid ? (enrByStudentId.get(cleanSid) || {}) : {};

            const studentName = item.studentName || item.student_name || studentUser?.name || enr.studentName || '';
            const admNo =
                item.admissionNumber ||
                item.admission_number ||
                studentUser?.admissionNumber ||
                (studentUser as any)?.admission_number ||
                (studentUser as any)?.admNumber ||
                enr.admissionNumber ||
                enr.admission_number ||
                '';
            const courseId = studentUser?.courseId || enr.courseId || enr.course_id;
            const rawGrade =
                (courseId ? courseMap.get(String(courseId)) : '') ||
                (studentUser as any)?.className ||
                (studentUser as any)?.gradeLevel ||
                (studentUser as any)?.grade ||
                enr.className ||
                enr.gradeLevel ||
                enr.grade ||
                '';
            const stream = (studentUser as any)?.stream || enr.stream || '';
            const grade = rawGrade && stream && !String(rawGrade).toLowerCase().includes(String(stream).toLowerCase())
                ? `${rawGrade} (${stream})`
                : (rawGrade || stream);

            return { parentName, studentName, admNo, grade };
        };

        const replyMap = new Map<string, any[]>();
        const topList: any[] = [];

        records.forEach(r => {
            if (!r) return;
            const parentId = r.replyToId || r.reply_to_id;
            if (parentId) {
                const arr = replyMap.get(String(parentId)) || [];
                arr.push(r);
                replyMap.set(String(parentId), arr);
            } else {
                const isParentThread =
                    String(r.senderRole || '').toLowerCase() === 'parent' ||
                    String(r.type || '').toLowerCase() === 'parent_inquiry' ||
                    ['parent', 'parents', 'all', 'parents_and_students'].includes(String(r.targetRole || '').toLowerCase());
                if (isParentThread) topList.push(r);
            }
        });

        replyMap.forEach(arr =>
            arr.sort((a, b) => Date.parse(a.createdAt || a.created_at || '') - Date.parse(b.createdAt || b.created_at || ''))
        );

        const q = searchQuery.trim().toLowerCase();
        const filtered = topList
            .filter(r => {
                const tRole = String(r.targetRole || 'admin').toLowerCase();
                if (roleFilter === 'mine') {
                    if (currentUser?.id && r.targetUserId === currentUser.id) return true;
                    const myRole = String(currentUser?.role || '').toLowerCase();
                    return tRole === myRole || (myRole === 'headteacher' && tRole === 'principal');
                }
                if (roleFilter !== 'all') {
                    return tRole === roleFilter;
                }
                return true;
            })
            .filter(r => {
                if (!q) return true;
                const hay = [r.title, r.content, r.message, r.senderName, r.studentName, r.targetUserName]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                return hay.includes(q);
            })
            .sort((a, b) => Date.parse(b.createdAt || b.created_at || '') - Date.parse(a.createdAt || a.created_at || ''));

        return { threads: filtered, repliesByParent: replyMap, resolveThreadMeta };
    }, [records, roleFilter, searchQuery, currentUser?.id, currentUser?.role, users, courses, enrollments]);

    const handleSendReply = async (thread: any) => {
        const text = replyText.trim();
        if ((!text && replyFiles.length === 0) || !instId) return;
        setIsSendingReply(true);
        setNotice(null);
        try {
            const attachments = replyFiles.length > 0 ? await uploadStaffAttachments(replyFiles, instId) : [];
            const replyId = `comm_staff_reply_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const parentUserId = String(thread.senderRole || '').toLowerCase() === 'parent'
                ? (thread.senderId || thread.sender_id)
                : (thread.targetUserId || thread.target_user_id);

            await saveSchoolCommunication(instId, {
                id: replyId,
                institutionId: instId,
                type: 'staff_reply',
                title: `Re: ${thread.title || 'School Communication'}`,
                content: text || (attachments.length > 0 ? 'Sent attachment(s)' : ''),
                senderId: currentUser?.id || 'staff',
                senderName: currentUser?.name || 'School Staff',
                senderRole: currentUser?.role || 'admin',
                targetRole: 'parent',
                targetUserId: parentUserId || undefined,
                replyToId: String(thread.id),
                studentId: thread.studentId || thread.student_id,
                studentName: thread.studentName || thread.student_name,
                attachments,
                priority: 'normal',
                status: 'sent',
                createdAt: new Date().toISOString(),
            });

            if (parentUserId) {
                await apiService.createNotification({
                    userId: String(parentUserId),
                    institutionId: instId,
                    title: `Reply from ${currentUser?.name || 'School Office'}`,
                    message: (text || 'Sent an attachment').slice(0, 140),
                    type: 'info',
                    link: '/parent-portal',
                    metadata: { source: 'staff_reply', replyToId: thread.id },
                }).catch(() => {});
            }

            setReplyText('');
            setReplyFiles([]);
            setReplyingToId(null);
            setNotice({ type: 'ok', text: 'Reply sent to parent.' });
            await loadInbox(true);
        } catch (err: any) {
            setNotice({ type: 'err', text: err?.message || 'Failed to send reply.' });
        } finally {
            setIsSendingReply(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-1.5">
                    {[
                        { id: 'all', label: 'All Messages' },
                        { id: 'mine', label: 'Addressed to Me' },
                        { id: 'principal', label: 'Principal' },
                        { id: 'deputy', label: 'Deputy' },
                        { id: 'bursar', label: 'Bursar' },
                        { id: 'teacher', label: 'Class Teacher' },
                        { id: 'admin', label: 'General Admin' },
                    ].map(f => (
                        <button
                            key={f.id}
                            type="button"
                            onClick={() => setRoleFilter(f.id as any)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                                roleFilter === f.id
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search parent, student, subject..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => loadInbox(true)}
                        disabled={isRefreshing}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {notice && (
                <div className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between ${
                    notice.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                }`}>
                    <span>{notice.text}</span>
                    <button type="button" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
                </div>
            )}

            {/* Threads */}
            {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                    <p className="text-xs font-bold uppercase tracking-wider">Loading parent messages...</p>
                </div>
            ) : threads.length === 0 ? (
                <div className="py-12 text-center bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400 space-y-2">
                    <Inbox className="w-9 h-9 mx-auto opacity-40" />
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No parent messages found</p>
                    <p className="text-xs">Messages and attachments sent by parents from the Parent Portal will appear here.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {threads.map(thread => {
                        const replies = repliesByParent.get(String(thread.id)) || [];
                        const isReplying = replyingToId === String(thread.id);
                        const targetBadge = thread.targetUserName || ROLE_LABELS[String(thread.targetRole || '').toLowerCase()] || 'Administration';
                        const createdAt = thread.createdAt || thread.created_at || '';
                        const meta = resolveThreadMeta(thread);

                        return (
                            <div
                                key={thread.id}
                                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider">
                                                <UserIcon className="w-3 h-3" />
                                                {meta.parentName || thread.senderName || 'Parent'}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                                                To: {targetBadge}
                                            </span>
                                            {meta.studentName && (
                                                <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                                    <span>Student: {meta.studentName}</span>
                                                    {meta.admNo && (
                                                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-mono text-[10px]">
                                                            Adm: {meta.admNo}
                                                        </span>
                                                    )}
                                                    {meta.grade && (
                                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[10px]">
                                                            {meta.grade}
                                                        </span>
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        <h4 className="text-sm font-black text-slate-900 dark:text-white">{thread.title || 'Parent Inquiry'}</h4>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">{thread.content || thread.message}</p>
                                        <InboxAttachments attachments={thread.attachments} />
                                        <p className="text-[11px] text-slate-400 inline-flex items-center gap-3 pt-1">
                                            <span className="inline-flex items-center gap-1">
                                                <Clock className="w-3 h-3" />
                                                {formatInboxTime(createdAt)}
                                            </span>
                                            {(() => {
                                                const rx = reactionsMap[String(thread.id)];
                                                if (!rx || (rx.likes.length === 0 && rx.dislikes.length === 0)) return null;
                                                return (
                                                    <span className="inline-flex items-center gap-2 font-bold">
                                                        {rx.likes.length > 0 && (
                                                            <span className="inline-flex items-center gap-1 text-emerald-600">
                                                                <ThumbsUp className="w-3 h-3" /> {rx.likes.length}
                                                            </span>
                                                        )}
                                                        {rx.dislikes.length > 0 && (
                                                            <span className="inline-flex items-center gap-1 text-rose-600">
                                                                <ThumbsDown className="w-3 h-3" /> {rx.dislikes.length}
                                                            </span>
                                                        )}
                                                    </span>
                                                );
                                            })()}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setReplyingToId(isReplying ? null : String(thread.id));
                                            setReplyText('');
                                            setReplyFiles([]);
                                        }}
                                        className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0"
                                    >
                                        <Reply className="w-3.5 h-3.5" />
                                        Reply
                                    </button>
                                </div>

                                {replies.length > 0 && (
                                    <div className="pl-3 border-l-2 border-indigo-200 dark:border-indigo-800 space-y-2">
                                        {replies.map((r: any) => {
                                            const rMeta = resolveThreadMeta(r);
                                            const rStudent = rMeta.studentName || meta.studentName;
                                            const rAdm = rMeta.admNo || meta.admNo;
                                            const rGrade = rMeta.grade || meta.grade;
                                            const rParent = rMeta.parentName || meta.parentName;
                                            return (
                                                <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700 text-xs">
                                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-black text-[10px] uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                                                {r.senderName || 'Staff'}
                                                            </span>
                                                            {rParent && String(r.senderName || '').trim().toLowerCase() !== rParent.trim().toLowerCase() && (
                                                                <span className="text-[10px] text-slate-500 font-semibold">
                                                                    → Parent: {rParent}
                                                                </span>
                                                            )}
                                                            {rStudent && (
                                                                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                                                    • {rStudent}{rAdm ? ` (Adm: ${rAdm})` : ''}{rGrade ? ` • ${rGrade}` : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-[10px] text-slate-400">{formatInboxTime(r.createdAt || r.created_at || '')}</span>
                                                    </div>
                                                    <p className="text-slate-700 dark:text-slate-200">{r.content || r.message}</p>
                                                    <InboxAttachments attachments={r.attachments} />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {isReplying && (
                                    <div className="space-y-2 pt-1">
                                        {(meta.parentName || meta.studentName || meta.admNo || meta.grade) && (
                                            <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                                                {meta.parentName && <span>Parent: <strong className="text-indigo-700 dark:text-indigo-300">{meta.parentName}</strong></span>}
                                                {meta.studentName && <span>• Student: <strong className="text-emerald-700 dark:text-emerald-400">{meta.studentName}</strong></span>}
                                                {meta.admNo && <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">Adm: {meta.admNo}</span>}
                                                {meta.grade && <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">{meta.grade}</span>}
                                            </div>
                                        )}
                                        <div className="flex flex-wrap gap-2 items-center">
                                            <input
                                                type="text"
                                                autoFocus
                                                placeholder={`Reply to ${thread.senderName || 'Parent'}...`}
                                                value={replyText}
                                                onChange={e => setReplyText(e.target.value)}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        handleSendReply(thread);
                                                    }
                                                }}
                                                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                                            />
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                multiple
                                                accept="image/*,.pdf"
                                                className="hidden"
                                                onChange={e => {
                                                    const incoming = e.target.files;
                                                    if (incoming) {
                                                        const valid = Array.from(incoming).filter(f => f.size <= MAX_ATTACHMENT_BYTES);
                                                        setReplyFiles(prev => [...prev, ...valid].slice(0, MAX_ATTACHMENTS));
                                                    }
                                                    e.target.value = '';
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => fileInputRef.current?.click()}
                                                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                                                title="Attach image or PDF"
                                            >
                                                <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                                                Attach
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isSendingReply || (!replyText.trim() && replyFiles.length === 0)}
                                                onClick={() => handleSendReply(thread)}
                                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                                            >
                                                {isSendingReply ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                                Send Reply
                                            </button>
                                        </div>
                                        {replyFiles.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {replyFiles.map((f, idx) => (
                                                    <span key={`${f.name}_${idx}`} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[10px] font-semibold">
                                                        <Paperclip className="w-3 h-3 text-indigo-500" />
                                                        <span className="truncate max-w-[150px]">{f.name}</span>
                                                        <button type="button" onClick={() => setReplyFiles(prev => prev.filter((_, i) => i !== idx))} className="text-rose-500">
                                                            <X className="w-3 h-3" />
                                                        </button>
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
