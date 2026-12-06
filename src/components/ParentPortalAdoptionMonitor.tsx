import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Users, CheckCircle2, Clock, AlertCircle, Send, RefreshCw, Search, Loader2, UserPlus, TrendingUp, PhoneOff
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { fetchParentPortalActivity, saveParentPortalActivity } from '../utils/parentCommsStorage';
import type { User, Course, Institution, SmsConfig } from '../types';

interface ParentPortalAdoptionMonitorProps {
    users: User[];
    courses?: Course[];
    studentEnrollments?: any[];
    currentInstitution?: Institution | null;
    smsConfig?: SmsConfig;
    onSendSms?: (recipient: string | string[], message: string, config?: SmsConfig, units?: number, institutionId?: string) => Promise<{ success: boolean; message: string }>;
    onRefreshData?: () => void;
}

type AdoptionStatus = 'active_30d' | 'activated_inactive' | 'pending' | 'missing_contact';

interface StudentAdoptionRow {
    studentId: string;
    studentName: string;
    admissionNumber: string;
    className: string;
    guardianPhone: string;
    parentUser?: User;
    status: AdoptionStatus;
    portalActivatedAt?: string;
    lastLoginAt?: string;
    invitedAt?: string;
    loginCount: number;
}

const normalizePhone9 = (val: any): string => {
    const digits = String(val || '').replace(/\D/g, '');
    return digits.length >= 9 ? digits.slice(-9) : digits;
};

const formatShortDate = (iso?: string): string => {
    if (!iso) return '—';
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) return '—';
    return new Date(ms).toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const ParentPortalAdoptionMonitor: React.FC<ParentPortalAdoptionMonitorProps> = ({
    users,
    courses = [],
    studentEnrollments: enrollmentsProp,
    currentInstitution,
    smsConfig,
    onSendSms,
    onRefreshData,
}) => {
    const [enrollments, setEnrollments] = useState<any[]>(enrollmentsProp || []);
    const [activityRows, setActivityRows] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isSyncing, setIsSyncing] = useState<boolean>(false);
    const [sendingId, setSendingId] = useState<string | null>(null);
    const [isBulkSending, setIsBulkSending] = useState<boolean>(false);
    const [statusFilter, setStatusFilter] = useState<'all' | AdoptionStatus>('all');
    const [classFilter, setClassFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    const instId = currentInstitution?.id || '';

    const loadData = useCallback(async () => {
        if (!instId) {
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        try {
            const [enrData, actData] = await Promise.all([
                enrollmentsProp && enrollmentsProp.length > 0
                    ? Promise.resolve(enrollmentsProp)
                    : apiService.fetchModuleRecords<any>('student_enrollments', instId).catch(() => []),
                fetchParentPortalActivity(instId).catch(() => []),
            ]);
            setEnrollments(Array.isArray(enrData) ? enrData : []);
            setActivityRows(Array.isArray(actData) ? actData : []);
        } catch (err) {
            console.warn('Failed to load parent adoption data:', err);
        } finally {
            setIsLoading(false);
        }
    }, [instId, enrollmentsProp]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const { rows, stats, classBreakdown, classOptions } = useMemo(() => {
        const instStudents = (users || []).filter(u => u && u.role === 'student' && (!instId || u.institutionId === instId));
        const instParents = (users || []).filter(u => u && u.role === 'parent' && (!instId || u.institutionId === instId));

        const parentById = new Map<string, User>();
        const parentByPhone9 = new Map<string, User>();
        const parentByStudentId = new Map<string, User>();

        instParents.forEach(p => {
            parentById.set(String(p.id), p);
            const p9 = normalizePhone9(p.phoneNumber);
            if (p9) parentByPhone9.set(p9, p);
            (p.studentIds || []).forEach(sid => {
                parentByStudentId.set(String(sid).replace(/^u_/, ''), p);
            });
        });

        const activityByParentId = new Map<string, any>();
        const activityByPhone9 = new Map<string, any>();
        (activityRows || []).forEach(act => {
            if (!act) return;
            if (act.parentId) activityByParentId.set(String(act.parentId), act);
            const a9 = normalizePhone9(act.phoneNumber);
            if (a9) activityByPhone9.set(a9, act);
        });

        const enrByStudentId = new Map<string, any>();
        const enrByAdm = new Map<string, any>();
        (enrollments || []).forEach(enr => {
            if (!enr) return;
            const sid = String(enr.studentId || enr.student_id || enr.userId || '').trim();
            if (sid) enrByStudentId.set(sid.replace(/^u_/, ''), enr);
            const adm = String(enr.admissionNumber || enr.admission_number || '').trim().toLowerCase();
            if (adm) enrByAdm.set(adm, enr);
        });

        const courseMap = new Map<string, string>();
        (courses || []).forEach(c => {
            if (c?.id) courseMap.set(String(c.id), c.name);
        });

        const nowMs = Date.now();
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

        const computedRows: StudentAdoptionRow[] = instStudents.map(st => {
            const cleanId = String(st.id || '').replace(/^u_/, '');
            const adm = String(st.admissionNumber || (st as any).admission_number || (st as any).admNo || '').trim();
            const enr = enrByStudentId.get(cleanId) || (adm ? enrByAdm.get(adm.toLowerCase()) : undefined) || {};

            const rawPhone =
                st.parentPhone ||
                (st as any).parent_phone ||
                st.parentPhone2 ||
                enr.parentPhone ||
                enr.parent_phone ||
                (st as any).metadata?.parentPhone ||
                enr.metadata?.parentPhone ||
                '';
            const phone9 = normalizePhone9(rawPhone);

            let matchedParent: User | undefined;
            for (const pid of (st.parentIds || [])) {
                if (parentById.has(String(pid))) {
                    matchedParent = parentById.get(String(pid));
                    break;
                }
            }
            if (!matchedParent) matchedParent = parentByStudentId.get(cleanId) || (adm ? parentByStudentId.get(adm) : undefined);
            if (!matchedParent && phone9) matchedParent = parentByPhone9.get(phone9);

            const guardianPhone = String(rawPhone || matchedParent?.phoneNumber || '').trim();
            const act = (matchedParent ? activityByParentId.get(String(matchedParent.id)) : undefined) || (phone9 ? activityByPhone9.get(phone9) : undefined);

            const lastLoginAt = act?.lastLoginAt || (matchedParent as any)?.lastLoginAt || (matchedParent as any)?.metadata?.lastLoginAt;
            const portalActivatedAt = act?.portalActivatedAt || (matchedParent as any)?.metadata?.portalActivatedAt || lastLoginAt;
            const loginCount = Number(act?.loginCount || 0);

            let status: AdoptionStatus = 'missing_contact';
            if (lastLoginAt && Number.isFinite(Date.parse(lastLoginAt))) {
                status = (nowMs - Date.parse(lastLoginAt)) <= thirtyDaysMs ? 'active_30d' : 'activated_inactive';
            } else if (portalActivatedAt) {
                status = 'activated_inactive';
            } else if (matchedParent || guardianPhone) {
                status = 'pending';
            }

            const courseId = st.courseId || enr.courseId || enr.course_id;
            const className =
                (courseId ? courseMap.get(String(courseId)) : '') ||
                (st as any).className ||
                (st as any).gradeLevel ||
                (st as any).grade ||
                enr.className ||
                enr.gradeLevel ||
                enr.grade ||
                'Unassigned';

            return {
                studentId: String(st.id),
                studentName: st.name || 'Student',
                admissionNumber: adm || enr.admissionNumber || '—',
                className,
                guardianPhone,
                parentUser: matchedParent,
                status,
                portalActivatedAt,
                lastLoginAt,
                invitedAt: act?.invitedAt,
                loginCount,
            };
        });

        const total = computedRows.length;
        const active30d = computedRows.filter(r => r.status === 'active_30d').length;
        const activatedInactive = computedRows.filter(r => r.status === 'activated_inactive').length;
        const activatedTotal = active30d + activatedInactive;
        const pending = computedRows.filter(r => r.status === 'pending').length;
        const missing = computedRows.filter(r => r.status === 'missing_contact').length;

        const classMap = new Map<string, { className: string; total: number; activated: number; active30d: number }>();
        computedRows.forEach(r => {
            const cur = classMap.get(r.className) || { className: r.className, total: 0, activated: 0, active30d: 0 };
            cur.total += 1;
            if (r.status === 'active_30d' || r.status === 'activated_inactive') cur.activated += 1;
            if (r.status === 'active_30d') cur.active30d += 1;
            classMap.set(r.className, cur);
        });

        const breakdown = Array.from(classMap.values()).sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));

        return {
            rows: computedRows,
            stats: {
                total,
                activatedTotal,
                active30d,
                pending,
                missing,
                activationPct: total > 0 ? Math.round((activatedTotal / total) * 100) : 0,
                active30dPct: total > 0 ? Math.round((active30d / total) * 100) : 0,
            },
            classBreakdown: breakdown,
            classOptions: breakdown.map(b => b.className),
        };
    }, [users, courses, enrollments, activityRows, instId]);

    const filteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return rows
            .filter(r => statusFilter === 'all' || r.status === statusFilter)
            .filter(r => classFilter === 'all' || r.className === classFilter)
            .filter(r => {
                if (!q) return true;
                return (
                    r.studentName.toLowerCase().includes(q) ||
                    r.admissionNumber.toLowerCase().includes(q) ||
                    r.guardianPhone.toLowerCase().includes(q) ||
                    (r.parentUser?.name || '').toLowerCase().includes(q)
                );
            });
    }, [rows, statusFilter, classFilter, searchQuery]);

    const portalUrl = typeof window !== 'undefined' ? `${window.location.origin}/?portal=parent` : 'https://portal.eduai.co.ke/?portal=parent';
    const schoolName = currentInstitution?.name || 'School';

    const sendInviteToRow = async (row: StudentAdoptionRow) => {
        if (!onSendSms || !row.guardianPhone) return;
        setSendingId(row.studentId);
        setBanner(null);
        try {
            const msg = `${schoolName}: Welcome to the Parent Portal! Check ${row.studentName}'s fees, statements & updates anytime at ${portalUrl} using your phone ${row.guardianPhone}.`;
            const res = await onSendSms(row.guardianPhone, msg, smsConfig, 1, instId);
            if (res?.success === false) {
                setBanner({ type: 'err', text: res.message || `Could not send SMS to ${row.guardianPhone}.` });
            } else {
                const actId = row.parentUser ? `parent_act_${row.parentUser.id}` : `parent_inv_${normalizePhone9(row.guardianPhone)}`;
                await saveParentPortalActivity(instId, {
                    id: actId,
                    institutionId: instId,
                    parentId: row.parentUser?.id || actId,
                    parentName: row.parentUser?.name || `Guardian (${row.studentName})`,
                    phoneNumber: row.guardianPhone,
                    studentIds: [row.studentId],
                    invitedAt: new Date().toISOString(),
                    portalActivatedAt: row.portalActivatedAt,
                    lastLoginAt: row.lastLoginAt,
                    loginCount: row.loginCount,
                }).catch(() => {});
                setBanner({ type: 'ok', text: `Invite SMS sent to ${row.guardianPhone} (${row.studentName}).` });
                await loadData();
            }
        } catch (err: any) {
            setBanner({ type: 'err', text: err?.message || 'Failed to send invite SMS.' });
        } finally {
            setSendingId(null);
        }
    };

    const handleBulkRemindPending = async () => {
        if (!onSendSms) return;
        const targets = filteredRows.filter(r => r.status === 'pending' && r.guardianPhone);
        if (targets.length === 0) {
            setBanner({ type: 'err', text: 'No pending parents with phone numbers in the current filter.' });
            return;
        }
        const uniquePhones = Array.from(new Set(targets.map(t => t.guardianPhone)));
        if (!window.confirm(`Send Parent Portal activation reminder SMS to ${uniquePhones.length} pending guardian number(s)?`)) {
            return;
        }
        setIsBulkSending(true);
        setBanner(null);
        try {
            const msg = `${schoolName}: Activate your Parent Portal at ${portalUrl} using your registered phone number to view fees, statements, attendance & school updates.`;
            const res = await onSendSms(uniquePhones, msg, smsConfig, uniquePhones.length, instId);
            if (res?.success === false) {
                setBanner({ type: 'err', text: res.message || 'Bulk SMS invite failed.' });
            } else {
                setBanner({ type: 'ok', text: `Activation reminder sent to ${uniquePhones.length} parent(s).` });
            }
        } catch (err: any) {
            setBanner({ type: 'err', text: err?.message || 'Bulk SMS invite failed.' });
        } finally {
            setIsBulkSending(false);
        }
    };

    const handleSyncParentAccounts = async () => {
        if (!instId) return;
        const unlinked = rows.filter(r => !r.parentUser && normalizePhone9(r.guardianPhone).length >= 9);
        if (unlinked.length === 0) {
            setBanner({ type: 'ok', text: 'All students with valid guardian phone numbers already have linked parent accounts.' });
            return;
        }
        setIsSyncing(true);
        setBanner(null);
        try {
            const byPhone9 = new Map<string, StudentAdoptionRow[]>();
            unlinked.forEach(r => {
                const p9 = normalizePhone9(r.guardianPhone);
                const list = byPhone9.get(p9) || [];
                list.push(r);
                byPhone9.set(p9, list);
            });

            let created = 0;
            for (const [p9, group] of byPhone9.entries()) {
                const first = group[0];
                const newParentId = `u_parent_${instId}_${p9}`;
                await apiService.saveUser({
                    id: newParentId,
                    name: `Parent of ${group.map(g => g.studentName.split(' ')[0]).join(' & ')}`,
                    email: `parent.${p9}@eduai.local`,
                    phoneNumber: first.guardianPhone,
                    role: 'parent',
                    institutionId: instId,
                    studentIds: group.map(g => g.studentId),
                    enrolledSubjectIds: [],
                } as any);
                created += 1;
            }
            setBanner({ type: 'ok', text: `Synced ${created} parent account(s) covering ${unlinked.length} student(s).` });
            onRefreshData?.();
            await loadData();
        } catch (err: any) {
            setBanner({ type: 'err', text: err?.message || 'Failed to sync parent accounts.' });
        } finally {
            setIsSyncing(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Top Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h4 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">
                        Parent Portal Enrollment &amp; Adoption
                    </h4>
                    <p className="text-xs text-slate-500">
                        Track parent activation rates, 30-day active usage, and send SMS activation reminders.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleSyncParentAccounts}
                        disabled={isSyncing}
                        className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5"
                    >
                        {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5 text-indigo-600" />}
                        Sync Parents
                    </button>
                    {onSendSms && (
                        <button
                            type="button"
                            onClick={handleBulkRemindPending}
                            disabled={isBulkSending}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
                        >
                            {isBulkSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            Remind Pending ({stats.pending})
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={loadData}
                        disabled={isLoading}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
                    </button>
                </div>
            </div>

            {banner && (
                <div className={`px-4 py-3 rounded-xl text-xs font-bold ${
                    banner.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                }`}>
                    {banner.text}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-black uppercase tracking-widest">Total Students</span>
                        <Users className="w-4 h-4 text-indigo-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</p>
                    <p className="text-[11px] text-slate-500 mt-1">{stats.total - stats.missing} with guardian contact</p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50">
                    <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                        <span className="text-[10px] font-black uppercase tracking-widest">Activated %</span>
                        <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">{stats.activationPct}%</p>
                    <div className="w-full h-1.5 bg-emerald-200/70 dark:bg-emerald-900 rounded-full mt-2 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${stats.activationPct}%` }} />
                    </div>
                    <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400 mt-1">{stats.activatedTotal} / {stats.total} activated</p>
                </div>

                <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/50">
                    <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-300">
                        <span className="text-[10px] font-black uppercase tracking-widest">Active (30d) %</span>
                        <TrendingUp className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-1">{stats.active30dPct}%</p>
                    <div className="w-full h-1.5 bg-indigo-200/70 dark:bg-indigo-900 rounded-full mt-2 overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${stats.active30dPct}%` }} />
                    </div>
                    <p className="text-[11px] text-indigo-700/80 dark:text-indigo-400 mt-1">{stats.active30d} active this month</p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50">
                    <div className="flex items-center justify-between text-amber-700 dark:text-amber-300">
                        <span className="text-[10px] font-black uppercase tracking-widest">Pending / Missing</span>
                        <Clock className="w-4 h-4" />
                    </div>
                    <p className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">{stats.pending + stats.missing}</p>
                    <p className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-1">
                        {stats.pending} pending • {stats.missing} no phone
                    </p>
                </div>
            </div>

            {/* Class Breakdown */}
            {classBreakdown.length > 0 && (
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3">
                    <h5 className="text-xs font-black uppercase tracking-widest text-slate-500">Activation by Class</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {classBreakdown.map(c => {
                            const pct = c.total > 0 ? Math.round((c.activated / c.total) * 100) : 0;
                            return (
                                <div key={c.className} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                        <span className="text-slate-800 dark:text-white truncate">{c.className}</span>
                                        <span className="text-indigo-600 dark:text-indigo-400 font-black">{pct}% ({c.activated}/{c.total})</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Filters & Table */}
            <div className="space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                        {[
                            { id: 'all', label: `All (${stats.total})` },
                            { id: 'active_30d', label: `Active 30d (${stats.active30d})` },
                            { id: 'activated_inactive', label: `Activated >30d (${stats.activatedTotal - stats.active30d})` },
                            { id: 'pending', label: `Pending (${stats.pending})` },
                            { id: 'missing_contact', label: `No Phone (${stats.missing})` },
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id as any)}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${
                                    statusFilter === tab.id
                                        ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <select
                            value={classFilter}
                            onChange={e => setClassFilter(e.target.value)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                            <option value="all">All Classes</option>
                            {classOptions.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                placeholder="Search student, adm, phone..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900/60 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th className="py-3 px-4">Student</th>
                                <th className="py-3 px-4">Class</th>
                                <th className="py-3 px-4">Guardian / Phone</th>
                                <th className="py-3 px-4">Portal Status</th>
                                <th className="py-3 px-4">Last Active</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                            {filteredRows.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-10 text-center text-slate-400 font-semibold">
                                        No matching students found.
                                    </td>
                                </tr>
                            ) : (
                                filteredRows.slice(0, 100).map(r => (
                                    <tr key={r.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                                        <td className="py-3 px-4">
                                            <p className="font-bold text-slate-900 dark:text-white">{r.studentName}</p>
                                            <p className="text-[10px] font-mono text-slate-400">Adm: {r.admissionNumber}</p>
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">{r.className}</td>
                                        <td className="py-3 px-4">
                                            {r.guardianPhone ? (
                                                <>
                                                    <p className="font-mono font-bold text-slate-800 dark:text-slate-200">{r.guardianPhone}</p>
                                                    {r.parentUser && <p className="text-[10px] text-slate-400">{r.parentUser.name}</p>}
                                                </>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-rose-500 font-bold">
                                                    <PhoneOff className="w-3 h-3" /> Missing Phone
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4">
                                            {r.status === 'active_30d' && (
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Active (30d)</span>
                                            )}
                                            {r.status === 'activated_inactive' && (
                                                <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase">Activated</span>
                                            )}
                                            {r.status === 'pending' && (
                                                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black uppercase">Pending</span>
                                            )}
                                            {r.status === 'missing_contact' && (
                                                <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black uppercase">No Contact</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-slate-500">
                                            {r.lastLoginAt ? (
                                                <div>
                                                    <p className="font-semibold text-slate-700 dark:text-slate-300">{formatShortDate(r.lastLoginAt)}</p>
                                                    {r.loginCount > 0 && <p className="text-[10px] text-slate-400">{r.loginCount} login(s)</p>}
                                                </div>
                                            ) : r.invitedAt ? (
                                                <span className="text-[10px] text-amber-600 font-semibold">Invited {formatShortDate(r.invitedAt)}</span>
                                            ) : (
                                                'Never'
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            {r.guardianPhone && onSendSms ? (
                                                <button
                                                    type="button"
                                                    disabled={sendingId === r.studentId}
                                                    onClick={() => sendInviteToRow(r)}
                                                    className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                                                >
                                                    {sendingId === r.studentId ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                                                    {r.status === 'pending' ? 'Send Invite' : 'Remind'}
                                                </button>
                                            ) : (
                                                <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                                    <AlertCircle className="w-3 h-3" /> Add Phone
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
