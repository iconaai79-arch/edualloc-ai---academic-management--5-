import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Users, UserPlus, Copy, Check, RefreshCw, ShieldCheck,
    Ban, Trash2, Send, CheckCircle2, Clock
} from 'lucide-react';
import {
    photoTeamService,
    type StaffContext,
    type StudioRole,
    type StudioRoleDef,
    type StudioStaffMember,
} from '../../services/photoTeamService';
import type { Photographer } from '../../types';

interface Props {
    photographer: Photographer;
    currentUserId: string;
    staffContext: StaffContext | null;
    onFlash: (type: 'ok' | 'err', text: string) => void;
}

export const PhotographerTeamTab: React.FC<Props> = ({ photographer, currentUserId, staffContext, onFlash }) => {
    const [members, setMembers] = useState<StudioStaffMember[]>([]);
    const [roles, setRoles] = useState<StudioRoleDef[]>([]);
    const [loading, setLoading] = useState(true);

    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<StudioRole>('shooter');
    const [sendSms, setSendSms] = useState(true);
    const [inviting, setInviting] = useState(false);
    const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const isOwner = staffContext?.isOwner !== false;

    const onFlashRef = useRef(onFlash);
    onFlashRef.current = onFlash;

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const data = await photoTeamService.getOverview(photographer.id);
            setMembers(data.members);
            setRoles(data.roles);
        } catch (err: any) {
            onFlashRef.current('err', err?.message || 'Failed to load studio team.');
        } finally {
            setLoading(false);
        }
    }, [photographer.id]);

    useEffect(() => {
        load();
    }, [load]);

    const copyText = (text: string, key: string) => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
        onFlash('ok', 'Invite link copied!');
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullName.trim() || !phoneNumber.trim()) return;
        setInviting(true);
        setLastInviteUrl(null);
        try {
            const res = await photoTeamService.inviteMember({
                photographerId: photographer.id,
                userId: currentUserId,
                fullName: fullName.trim(),
                phoneNumber: phoneNumber.trim(),
                email: email.trim() || undefined,
                role,
                originUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
                sendSms,
            });
            setLastInviteUrl(res.inviteUrl);
            onFlash(
                'ok',
                res.smsSent
                    ? `Invite sent via SMS to ${res.member.fullName}!`
                    : `Invite created for ${res.member.fullName}. Share the invite link below.`
            );
            setFullName('');
            setPhoneNumber('');
            setEmail('');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not invite team member.');
        } finally {
            setInviting(false);
        }
    };

    const handleRoleChange = async (member: StudioStaffMember, newRole: StudioRole) => {
        try {
            await photoTeamService.updateMember({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
                role: newRole,
            });
            onFlash('ok', `${member.fullName}'s role updated.`);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update role.');
        }
    };

    const handleToggleSuspend = async (member: StudioStaffMember) => {
        const nextStatus = member.status === 'suspended' ? 'active' : 'suspended';
        try {
            await photoTeamService.updateMember({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
                status: nextStatus,
            });
            onFlash('ok', `${member.fullName} is now ${nextStatus}.`);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update status.');
        }
    };

    const handleRemove = async (member: StudioStaffMember) => {
        if (!window.confirm(`Remove ${member.fullName} from your studio team? They will lose access immediately.`)) return;
        try {
            await photoTeamService.removeMember({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
            });
            onFlash('ok', `${member.fullName} removed.`);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not remove member.');
        }
    };

    const roleLabel = (key: StudioRole) => roles.find(r => r.key === key)?.label || key;
    const assignableRoles = isOwner ? roles : roles.filter(r => r.key !== 'manager');

    return (
        <div className="space-y-5">
            {/* Header Banner */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-black uppercase">
                        <Users className="w-3.5 h-3.5" /> Studio Team &amp; Roles
                    </span>
                    <h2 className="text-xl font-black">Manage Staff Without Sharing Your Password</h2>
                    <p className="text-xs text-slate-300">
                        Invite second shooters, editors, print desk &amp; front desk staff. Withdrawals stay locked to the Studio Owner only.
                    </p>
                </div>
                <button type="button" onClick={load} className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20" title="Refresh">
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            {/* Invite Staff Form */}
            <form onSubmit={handleInvite} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-indigo-600" /> Invite Team Member
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <label className="block">
                        <span className="text-[10px] font-black uppercase text-slate-500">Full Name *</span>
                        <input required placeholder="e.g. Brian Otieno" className="form-input w-full rounded-xl mt-1 text-xs"
                            value={fullName} onChange={e => setFullName(e.target.value)} />
                    </label>
                    <label className="block">
                        <span className="text-[10px] font-black uppercase text-slate-500">Phone Number *</span>
                        <input required placeholder="0712 345 678" className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                            value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} />
                    </label>
                    <label className="block">
                        <span className="text-[10px] font-black uppercase text-slate-500">Role *</span>
                        <select className="form-select w-full rounded-xl mt-1 text-xs" value={role} onChange={e => setRole(e.target.value as StudioRole)}>
                            {assignableRoles.map(r => (
                                <option key={r.key} value={r.key}>{r.label}</option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="text-[10px] font-black uppercase text-slate-500">Email (Optional)</span>
                        <input type="email" placeholder="staff@studio.co.ke" className="form-input w-full rounded-xl mt-1 text-xs"
                            value={email} onChange={e => setEmail(e.target.value)} />
                    </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <input type="checkbox" checked={sendSms} onChange={e => setSendSms(e.target.checked)} />
                        Send SMS invite link automatically
                    </label>
                    <button type="submit" disabled={inviting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                        <Send className="w-4 h-4" /> {inviting ? 'Inviting...' : 'Send Invite'}
                    </button>
                </div>

                {lastInviteUrl && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                            <p className="font-black text-emerald-800">Invite link ready (share via WhatsApp or SMS):</p>
                            <p className="font-mono text-[11px] text-emerald-700 truncate">{lastInviteUrl}</p>
                        </div>
                        <button type="button" onClick={() => copyText(lastInviteUrl, 'last')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shrink-0">
                            {copiedKey === 'last' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy Link
                        </button>
                    </div>
                )}
            </form>

            {/* Role Cheat Sheet */}
            {roles.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {roles.map(r => (
                        <div key={r.key} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                            <p className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" /> {r.label}
                            </p>
                            <p className="text-[11px] text-slate-500">{r.description}</p>
                            <p className="text-[10px] font-bold text-slate-400 pt-1 uppercase">
                                Tabs: {r.allowedTabs.join(', ')}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            {/* Team Members List */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-slate-500">Team Members ({members.length})</h3>
                    <span className="text-[10px] font-bold text-slate-400">Owner: {photographer.businessName || photographer.displayName}</span>
                </div>
                {!members.length ? (
                    <div className="p-10 text-center text-xs text-slate-400">
                        No staff added yet. Invite your second shooter, editor, or front desk assistant above.
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {members.map(m => {
                            const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke';
                            const inviteUrl = m.inviteToken ? `${origin}/?staff_invite=${encodeURIComponent(m.inviteToken)}` : '';
                            return (
                                <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm font-black text-slate-900 dark:text-white">{m.fullName}</span>
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                m.status === 'active' ? 'bg-emerald-100 text-emerald-700'
                                                : m.status === 'suspended' ? 'bg-rose-100 text-rose-700'
                                                : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {m.status === 'active' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                                {m.status}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-black uppercase">
                                                {roleLabel(m.role)}
                                            </span>
                                        </div>
                                        <p className="text-[11px] font-mono text-slate-500">
                                            {m.phoneNumber} {m.email ? `· ${m.email}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            className="form-select rounded-lg text-xs py-1.5"
                                            value={m.role}
                                            onChange={e => handleRoleChange(m, e.target.value as StudioRole)}
                                        >
                                            {assignableRoles.map(r => (
                                                <option key={r.key} value={r.key}>{r.label}</option>
                                            ))}
                                        </select>
                                        {m.status === 'invited' && inviteUrl && (
                                            <button type="button" onClick={() => copyText(inviteUrl, m.id)}
                                                title="Copy Invite Link"
                                                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-indigo-600">
                                                {copiedKey === m.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                            </button>
                                        )}
                                        <button type="button" onClick={() => handleToggleSuspend(m)}
                                            title={m.status === 'suspended' ? 'Reactivate' : 'Suspend Access'}
                                            className={`p-2 rounded-lg ${m.status === 'suspended' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                            <Ban className="w-4 h-4" />
                                        </button>
                                        <button type="button" onClick={() => handleRemove(m)}
                                            title="Remove Member"
                                            className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PhotographerTeamTab;
