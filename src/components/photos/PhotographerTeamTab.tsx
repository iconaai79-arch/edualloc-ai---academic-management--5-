import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Users, UserPlus, Copy, Check, RefreshCw, ShieldCheck,
    Ban, Trash2, Send, CheckCircle2, Clock, Briefcase,
    Calendar, MapPin, Lock, Unlock, History, RotateCcw, MessageSquare, Banknote,
    Layers, BarChart3, AlertTriangle, ArrowRight
} from 'lucide-react';
import {
    photoTeamService,
    type AssignmentStatus,
    type PayoutEntryType,
    type PayoutStatus,
    type PayoutSummary,
    type ProductionStage,
    type StaffContext,
    type StaffKpiRow,
    type StaffPayModel,
    type StaffUnavailabilityBlock,
    type StudioActivityLogEntry,
    type StudioProductionJob,
    type StudioRole,
    type StudioRoleDef,
    type StudioStaffAssignment,
    type StudioStaffMember,
    type StudioStaffPayout,
} from '../../services/photoTeamService';
import type { PhotoEvent, Photographer } from '../../types';

interface Props {
    photographer: Photographer;
    currentUserId: string;
    staffContext: StaffContext | null;
    events?: PhotoEvent[];
    onFlash: (type: 'ok' | 'err', text: string) => void;
}

const JOB_ROLE_PRESETS = [
    'Lead Shooter',
    'Second Shooter',
    'Editor / Retoucher',
    'Print & Dispatch',
    'Front Desk',
    'Lighting / Assistant',
];

const STATUS_BADGE: Record<AssignmentStatus, string> = {
    assigned: 'bg-amber-100 text-amber-800',
    accepted: 'bg-sky-100 text-sky-800',
    checked_in: 'bg-indigo-100 text-indigo-800',
    completed: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-slate-100 text-slate-500',
};

const PAY_MODEL_LABEL: Record<StaffPayModel, string> = {
    per_shoot: '/ shoot',
    per_photo: '/ photo',
    commission: '% comm.',
    retainer: '/ month',
};

const PAYOUT_STATUS_BADGE: Record<PayoutStatus, string> = {
    pending: 'bg-amber-100 text-amber-800',
    approved: 'bg-sky-100 text-sky-800',
    paid: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-slate-100 text-slate-500',
};

const PROD_STAGES: { key: ProductionStage; label: string; nextLabel?: string; nextStage?: ProductionStage; badge: string }[] = [
    { key: 'shooting', label: 'Shooting', nextLabel: 'RAWs Uploaded', nextStage: 'raws_uploaded', badge: 'bg-amber-100 text-amber-800' },
    { key: 'raws_uploaded', label: 'RAWs Uploaded', nextLabel: 'Start Editing', nextStage: 'editing', badge: 'bg-sky-100 text-sky-800' },
    { key: 'editing', label: 'Editing', nextLabel: 'Edits Ready', nextStage: 'edits_ready', badge: 'bg-indigo-100 text-indigo-800' },
    { key: 'edits_ready', label: 'Edits Ready', nextLabel: 'Send to Print', nextStage: 'printing', badge: 'bg-purple-100 text-purple-800' },
    { key: 'printing', label: 'Printing / Dispatch', nextLabel: 'Mark Delivered', nextStage: 'delivered', badge: 'bg-pink-100 text-pink-800' },
    { key: 'delivered', label: 'Delivered', badge: 'bg-emerald-100 text-emerald-700' },
];

export const PhotographerTeamTab: React.FC<Props> = ({
    photographer,
    currentUserId,
    staffContext,
    events = [],
    onFlash,
}) => {
    const [subTab, setSubTab] = useState<'team' | 'assignments' | 'production' | 'payroll' | 'kpis' | 'audit'>('team');
    const [members, setMembers] = useState<StudioStaffMember[]>([]);
    const [roles, setRoles] = useState<StudioRoleDef[]>([]);
    const [assignments, setAssignments] = useState<StudioStaffAssignment[]>([]);
    const [productionJobs, setProductionJobs] = useState<StudioProductionJob[]>([]);
    const [unavailBlocks, setUnavailBlocks] = useState<StaffUnavailabilityBlock[]>([]);
    const [kpis, setKpis] = useState<StaffKpiRow[]>([]);
    const [payouts, setPayouts] = useState<StudioStaffPayout[]>([]);
    const [payoutSummary, setPayoutSummary] = useState<PayoutSummary>({ pendingTotal: 0, approvedTotal: 0, paidTotal: 0 });
    const [activityLogs, setActivityLogs] = useState<StudioActivityLogEntry[]>([]);
    const [loading, setLoading] = useState(true);

    // Invite state
    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<StudioRole>('shooter');
    const [sendSms, setSendSms] = useState(true);
    const [restrictNewMember, setRestrictNewMember] = useState(false);
    const [inviting, setInviting] = useState(false);
    const [resendingId, setResendingId] = useState<string | null>(null);
    const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    // Event scoping & pay-rate drawers per member
    const [scopingMemberId, setScopingMemberId] = useState<string | null>(null);
    const [savingScopeId, setSavingScopeId] = useState<string | null>(null);
    const [payEditMemberId, setPayEditMemberId] = useState<string | null>(null);
    const [editPayModel, setEditPayModel] = useState<StaffPayModel>('per_shoot');
    const [editPayRate, setEditPayRate] = useState('');
    const [editMpesaPhone, setEditMpesaPhone] = useState('');
    const [savingPayId, setSavingPayId] = useState<string | null>(null);

    // Job Dispatch state
    const [assignStaffId, setAssignStaffId] = useState('');
    const [assignEventId, setAssignEventId] = useState('');
    const [assignTitle, setAssignTitle] = useState('');
    const [assignJobRole, setAssignJobRole] = useState('Second Shooter');
    const [assignDate, setAssignDate] = useState('');
    const [assignVenue, setAssignVenue] = useState('');
    const [assignNotes, setAssignNotes] = useState('');
    const [assignPayAmount, setAssignPayAmount] = useState('');
    const [assignSendSms, setAssignSendSms] = useState(true);
    const [assigning, setAssigning] = useState(false);

    // Payroll form state
    const [payStaffId, setPayStaffId] = useState('');
    const [payEntryType, setPayEntryType] = useState<PayoutEntryType>('gig_fee');
    const [payDesc, setPayDesc] = useState('');
    const [payAmountKes, setPayAmountKes] = useState('');
    const [payAutoApprove, setPayAutoApprove] = useState(false);
    const [loggingPayout, setLoggingPayout] = useState(false);

    // Production Queue form state
    const [prodEventId, setProdEventId] = useState('');
    const [prodTitle, setProdTitle] = useState('');
    const [prodShooterId, setProdShooterId] = useState('');
    const [prodEditorId, setProdEditorId] = useState('');
    const [prodPrintId, setProdPrintId] = useState('');
    const [prodDueDate, setProdDueDate] = useState('');
    const [prodVaultHint, setProdVaultHint] = useState('');
    const [prodNotes, setProdNotes] = useState('');
    const [creatingProd, setCreatingProd] = useState(false);

    // Availability form state
    const [availStaffId, setAvailStaffId] = useState('');
    const [availStart, setAvailStart] = useState('');
    const [availEnd, setAvailEnd] = useState('');
    const [availReason, setAvailReason] = useState('');
    const [addingAvail, setAddingAvail] = useState(false);

    const isOwner = staffContext?.isOwner !== false;

    const onFlashRef = useRef(onFlash);
    onFlashRef.current = onFlash;

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [teamData, assignData, prodData, availData, kpiData, payoutData, logData] = await Promise.all([
                photoTeamService.getOverview(photographer.id),
                photoTeamService.listAssignments(photographer.id).catch(() => []),
                photoTeamService.listProductionJobs(photographer.id).catch(() => []),
                photoTeamService.listAvailability(photographer.id).catch(() => []),
                photoTeamService.getStaffKpis(photographer.id).catch(() => []),
                photoTeamService.listPayouts(photographer.id).catch(() => ({
                    payouts: [],
                    summary: { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 },
                })),
                photoTeamService.getActivityLog(photographer.id, currentUserId, 80).catch(() => []),
            ]);
            setMembers(teamData.members);
            setRoles(teamData.roles);
            setAssignments(assignData);
            setProductionJobs(prodData);
            setUnavailBlocks(availData);
            setKpis(kpiData);
            setPayouts(payoutData.payouts);
            setPayoutSummary(payoutData.summary);
            setActivityLogs(logData);
        } catch (err: any) {
            onFlashRef.current('err', err?.message || 'Failed to load studio team.');
        } finally {
            setLoading(false);
        }
    }, [photographer.id, currentUserId]);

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
                restrictToAssignedEvents: restrictNewMember,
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
            setRestrictNewMember(false);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not invite team member.');
        } finally {
            setInviting(false);
        }
    };

    const handleResendInvite = async (member: StudioStaffMember) => {
        setResendingId(member.id);
        try {
            const res = await photoTeamService.resendInvite({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
                originUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
                sendSms: true,
            });
            setLastInviteUrl(res.inviteUrl);
            onFlash(
                'ok',
                res.smsSent
                    ? `Fresh invite link sent via SMS to ${member.fullName}!`
                    : `Fresh invite link generated for ${member.fullName}.`
            );
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not resend invite.');
        } finally {
            setResendingId(null);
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

    const handleToggleRestrictScope = async (member: StudioStaffMember) => {
        setSavingScopeId(member.id);
        try {
            const nextRestrict = !member.restrictToAssignedEvents;
            await photoTeamService.updateMember({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
                restrictToAssignedEvents: nextRestrict,
            });
            onFlash(
                'ok',
                nextRestrict
                    ? `${member.fullName} can now only view assigned events.`
                    : `${member.fullName} can now view all studio events.`
            );
            if (nextRestrict) setScopingMemberId(member.id);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update event scope.');
        } finally {
            setSavingScopeId(null);
        }
    };

    const handleToggleAssignedEvent = async (member: StudioStaffMember, eventId: string) => {
        setSavingScopeId(member.id);
        try {
            const exists = member.assignedEventIds.includes(eventId);
            const nextIds = exists
                ? member.assignedEventIds.filter(id => id !== eventId)
                : [...member.assignedEventIds, eventId];
            await photoTeamService.updateMember({
                memberId: member.id,
                photographerId: photographer.id,
                userId: currentUserId,
                assignedEventIds: nextIds,
            });
            setMembers(prev => prev.map(m => (m.id === member.id ? { ...m, assignedEventIds: nextIds } : m)));
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update assigned events.');
        } finally {
            setSavingScopeId(null);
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

    const handlePickAssignEvent = (evId: string) => {
        setAssignEventId(evId);
        const ev = events.find(e => e.id === evId);
        if (ev) {
            if (!assignTitle.trim() || events.some(e => e.title === assignTitle.trim())) {
                setAssignTitle(ev.title);
            }
            if (ev.venue) setAssignVenue(ev.venue);
            if (ev.eventDate) {
                const dt = new Date(ev.eventDate);
                if (!isNaN(dt.getTime())) {
                    setAssignDate(dt.toISOString().slice(0, 16));
                }
            }
        }
    };

    const handleCreateAssignment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!assignStaffId || !assignTitle.trim()) return;
        setAssigning(true);
        try {
            const res = await photoTeamService.createAssignment({
                photographerId: photographer.id,
                userId: currentUserId,
                staffId: assignStaffId,
                eventId: assignEventId || null,
                title: assignTitle.trim(),
                jobRole: assignJobRole,
                shootDate: assignDate ? new Date(assignDate).toISOString() : null,
                venue: assignVenue.trim() || undefined,
                notes: assignNotes.trim() || undefined,
                payAmount: assignPayAmount !== '' ? Number(assignPayAmount) : undefined,
                sendSms: assignSendSms,
                grantEventAccess: true,
            });
            onFlash(
                'ok',
                res.smsSent
                    ? `Dispatched ${res.assignment.staffName} via SMS!`
                    : `Assigned ${res.assignment.staffName} to "${res.assignment.title}".`
            );
            setAssignTitle('');
            setAssignEventId('');
            setAssignDate('');
            setAssignVenue('');
            setAssignNotes('');
            setAssignPayAmount('');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not create assignment.');
        } finally {
            setAssigning(false);
        }
    };

    const handleUpdateAssignmentStatus = async (a: StudioStaffAssignment, status: AssignmentStatus) => {
        try {
            await photoTeamService.updateAssignmentStatus({
                assignmentId: a.id,
                photographerId: photographer.id,
                userId: currentUserId,
                status,
            });
            onFlash('ok', `"${a.title}" marked as ${status.replace('_', ' ')}.`);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update status.');
        }
    };

    const handleDeleteAssignment = async (a: StudioStaffAssignment) => {
        if (!window.confirm(`Delete assignment "${a.title}" for ${a.staffName}?`)) return;
        try {
            await photoTeamService.deleteAssignment({
                assignmentId: a.id,
                photographerId: photographer.id,
                userId: currentUserId,
            });
            onFlash('ok', 'Assignment deleted.');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not delete assignment.');
        }
    };

    const handleOpenPayEditor = (m: StudioStaffMember) => {
        if (payEditMemberId === m.id) {
            setPayEditMemberId(null);
            return;
        }
        setPayEditMemberId(m.id);
        setEditPayModel(m.payModel || 'per_shoot');
        setEditPayRate(m.payRate > 0 ? String(m.payRate) : '');
        setEditMpesaPhone(m.mpesaPhone || m.phoneNumber || '');
    };

    const handleSavePayRate = async (m: StudioStaffMember) => {
        setSavingPayId(m.id);
        try {
            await photoTeamService.updateMember({
                memberId: m.id,
                photographerId: photographer.id,
                userId: currentUserId,
                payModel: editPayModel,
                payRate: Number(editPayRate || 0),
                mpesaPhone: editMpesaPhone.trim(),
            });
            onFlash('ok', `Saved pay settings for ${m.fullName}.`);
            setPayEditMemberId(null);
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save pay settings.');
        } finally {
            setSavingPayId(null);
        }
    };

    const handleCreatePayout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!payStaffId || !payDesc.trim() || !(Number(payAmountKes) > 0)) return;
        setLoggingPayout(true);
        try {
            await photoTeamService.createPayout({
                photographerId: photographer.id,
                userId: currentUserId,
                staffId: payStaffId,
                entryType: payEntryType,
                description: payDesc.trim(),
                amountKes: Number(payAmountKes),
                autoApprove: payAutoApprove,
            });
            onFlash('ok', 'Staff earning logged.');
            setPayDesc('');
            setPayAmountKes('');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not log earning.');
        } finally {
            setLoggingPayout(false);
        }
    };

    const handlePayoutStatus = async (p: StudioStaffPayout, nextStatus: PayoutStatus) => {
        let mpesaReference: string | undefined;
        if (nextStatus === 'paid') {
            const entered = window.prompt(
                `Mark KES ${p.amountKes.toLocaleString()} to ${p.staffName} (${p.mpesaPhone || 'no phone'}) as PAID.\nOptional M-Pesa transaction code (e.g. SLK89X21AB):`,
                ''
            );
            if (entered === null) return;
            mpesaReference = entered.trim() || undefined;
        }
        try {
            const res = await photoTeamService.updatePayoutStatus({
                payoutId: p.id,
                photographerId: photographer.id,
                userId: currentUserId,
                status: nextStatus,
                mpesaReference,
                sendSms: nextStatus === 'paid',
            });
            onFlash(
                'ok',
                nextStatus === 'paid'
                    ? `Marked paid${res.smsSent ? ' & SMS receipt sent' : ''}!`
                    : `Payout marked as ${nextStatus}.`
            );
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update payout.');
        }
    };

    const handleCreateProductionJob = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!prodTitle.trim()) return;
        setCreatingProd(true);
        try {
            await photoTeamService.createProductionJob({
                photographerId: photographer.id,
                userId: currentUserId,
                eventId: prodEventId || null,
                title: prodTitle.trim(),
                shooterStaffId: prodShooterId || null,
                editorStaffId: prodEditorId || null,
                printStaffId: prodPrintId || null,
                dueDate: prodDueDate ? new Date(prodDueDate).toISOString() : null,
                vaultFolderHint: prodVaultHint.trim() || undefined,
                notes: prodNotes.trim() || undefined,
            });
            onFlash('ok', `Added "${prodTitle.trim()}" to the production pipeline.`);
            setProdTitle('');
            setProdEventId('');
            setProdDueDate('');
            setProdVaultHint('');
            setProdNotes('');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not create production job.');
        } finally {
            setCreatingProd(false);
        }
    };

    const handleAdvanceStage = async (job: StudioProductionJob, nextStage: ProductionStage) => {
        try {
            const res = await photoTeamService.advanceProductionStage({
                jobId: job.id,
                photographerId: photographer.id,
                userId: currentUserId,
                stage: nextStage,
                sendHandoffSms: true,
            });
            onFlash(
                'ok',
                `"${job.title}" moved to ${nextStage.replace('_', ' ')}${res.handoffSmsSent ? ' — handoff SMS sent!' : '.'}`
            );
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not update stage.');
        }
    };

    const handleDeleteProductionJob = async (job: StudioProductionJob) => {
        if (!window.confirm(`Delete "${job.title}" from the production queue?`)) return;
        try {
            await photoTeamService.deleteProductionJob({
                jobId: job.id,
                photographerId: photographer.id,
                userId: currentUserId,
            });
            onFlash('ok', 'Production job deleted.');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not delete job.');
        }
    };

    const handleAddAvailability = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!availStaffId || !availStart) return;
        setAddingAvail(true);
        try {
            await photoTeamService.addAvailability({
                photographerId: photographer.id,
                userId: currentUserId,
                staffId: availStaffId,
                startDate: availStart,
                endDate: availEnd || availStart,
                reason: availReason.trim() || undefined,
            });
            onFlash('ok', 'Unavailability dates recorded.');
            setAvailStart('');
            setAvailEnd('');
            setAvailReason('');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save unavailability.');
        } finally {
            setAddingAvail(false);
        }
    };

    const handleDeleteAvailability = async (block: StaffUnavailabilityBlock) => {
        try {
            await photoTeamService.deleteAvailability({
                blockId: block.id,
                photographerId: photographer.id,
                userId: currentUserId,
            });
            onFlash('ok', 'Unavailability removed.');
            await load();
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not remove entry.');
        }
    };

    const roleLabel = (key: StudioRole) => roles.find(r => r.key === key)?.label || key;
    const assignableRoles = isOwner ? roles : roles.filter(r => r.key !== 'manager');
    const activeAssignmentsCount = assignments.filter(a => ['assigned', 'accepted', 'checked_in'].includes(a.status)).length;
    const openProdCount = productionJobs.filter(j => j.stage !== 'delivered').length;
    const openPayoutsCount = payouts.filter(p => p.status === 'pending' || p.status === 'approved').length;

    // Check if selected staff member in Job Dispatch has an unavailability conflict on assignDate
    const dispatchDateOnly = assignDate ? assignDate.slice(0, 10) : '';
    const dispatchConflict = assignStaffId && dispatchDateOnly
        ? unavailBlocks.find(b => b.staffId === assignStaffId && dispatchDateOnly >= b.startDate && dispatchDateOnly <= b.endDate)
        : null;

    return (
        <div className="space-y-5">
            {/* Header Banner */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 text-[10px] font-black uppercase">
                        <Users className="w-3.5 h-3.5" /> Studio Team, Dispatch &amp; Audit
                    </span>
                    <h2 className="text-xl font-black">Manage Staff Without Sharing Your Password</h2>
                    <p className="text-xs text-slate-300">
                        Invite staff, scope event access, dispatch shoots via SMS, and track every studio action. Withdrawals stay locked to Owner only.
                    </p>
                </div>
                <button type="button" onClick={load} className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20" title="Refresh">
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            {/* Sub-Tab Switcher */}
            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={() => setSubTab('team')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'team'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Users className="w-3.5 h-3.5" /> Team &amp; Access ({members.length})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('assignments')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'assignments'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Briefcase className="w-3.5 h-3.5" /> Job Dispatch ({activeAssignmentsCount})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('production')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'production'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Layers className="w-3.5 h-3.5" /> Production Queue ({openProdCount})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('payroll')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'payroll'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <Banknote className="w-3.5 h-3.5" /> Payroll &amp; Payouts ({openPayoutsCount})
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('kpis')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'kpis'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <BarChart3 className="w-3.5 h-3.5" /> Availability &amp; KPIs
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('audit')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                        subTab === 'audit'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <History className="w-3.5 h-3.5" /> Activity Audit ({activityLogs.length})
                </button>
            </div>

            {/* SUB-TAB 1: TEAM & ACCESS */}
            {subTab === 'team' && (
                <>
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
                            <div className="flex flex-wrap items-center gap-4">
                                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                    <input type="checkbox" checked={sendSms} onChange={e => setSendSms(e.target.checked)} />
                                    Send SMS invite link automatically
                                </label>
                                {(role === 'shooter' || role === 'editor') && (
                                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                        <input type="checkbox" checked={restrictNewMember} onChange={e => setRestrictNewMember(e.target.checked)} />
                                        Restrict to assigned events only
                                    </label>
                                )}
                            </div>
                            <button type="submit" disabled={inviting}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                                <Send className="w-4 h-4" /> {inviting ? 'Inviting...' : 'Send Invite'}
                            </button>
                        </div>

                        {lastInviteUrl && (
                            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                    <p className="font-black text-emerald-800">Invite link ready (expires in 7 days — share via WhatsApp or SMS):</p>
                                    <p className="font-mono text-[11px] text-emerald-700 truncate">{lastInviteUrl}</p>
                                </div>
                                <button type="button" onClick={() => copyText(lastInviteUrl, 'last')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shrink-0">
                                    {copiedKey === 'last' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy Link
                                </button>
                            </div>
                        )}
                    </form>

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
                                    const isScopingOpen = scopingMemberId === m.id;
                                    const canScopeEvents = m.role === 'shooter' || m.role === 'editor';
                                    return (
                                        <div key={m.id} className="p-4 space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-3">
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
                                                        {canScopeEvents && m.restrictToAssignedEvents && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[9px] font-black uppercase">
                                                                <Lock className="w-2.5 h-2.5" /> Scoped ({m.assignedEventIds.length} event{m.assignedEventIds.length === 1 ? '' : 's'})
                                                            </span>
                                                        )}
                                                        {m.payRate > 0 && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-black uppercase">
                                                                <Banknote className="w-2.5 h-2.5" />
                                                                {m.payModel === 'commission'
                                                                    ? `${m.payRate}% comm.`
                                                                    : `KES ${m.payRate.toLocaleString()} ${PAY_MODEL_LABEL[m.payModel]}`}
                                                            </span>
                                                        )}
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
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenPayEditor(m)}
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase ${
                                                            payEditMemberId === m.id
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                        }`}
                                                        title="Configure Staff Pay Rate & M-Pesa"
                                                    >
                                                        <Banknote className="w-3 h-3" /> Pay
                                                    </button>
                                                    {canScopeEvents && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setScopingMemberId(isScopingOpen ? null : m.id)}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase ${
                                                                m.restrictToAssignedEvents
                                                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                            }`}
                                                            title="Configure Event Scope"
                                                        >
                                                            {m.restrictToAssignedEvents ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                                            Events
                                                        </button>
                                                    )}
                                                    {m.status === 'invited' && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                disabled={resendingId === m.id}
                                                                onClick={() => handleResendInvite(m)}
                                                                title="Resend SMS Invite & Refresh Link"
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[10px] font-black uppercase disabled:opacity-50"
                                                            >
                                                                <RotateCcw className={`w-3 h-3 ${resendingId === m.id ? 'animate-spin' : ''}`} /> Resend
                                                            </button>
                                                            {inviteUrl && (
                                                                <button type="button" onClick={() => copyText(inviteUrl, m.id)}
                                                                    title="Copy Invite Link"
                                                                    className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-indigo-600">
                                                                    {copiedKey === m.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                                                                </button>
                                                            )}
                                                        </>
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

                                            {/* Expandable Pay Rate Editor */}
                                            {payEditMemberId === m.id && (
                                                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                                                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                                                        <label className="block">
                                                            <span className="text-[10px] font-black uppercase text-slate-500">Pay Model</span>
                                                            <select
                                                                className="form-select w-full rounded-xl mt-1 text-xs"
                                                                value={editPayModel}
                                                                onChange={e => setEditPayModel(e.target.value as StaffPayModel)}
                                                            >
                                                                <option value="per_shoot">Per Shoot (KES)</option>
                                                                <option value="per_photo">Per Edited Photo (KES)</option>
                                                                <option value="commission">Sales Commission (%)</option>
                                                                <option value="retainer">Monthly Retainer (KES)</option>
                                                            </select>
                                                        </label>
                                                        <label className="block">
                                                            <span className="text-[10px] font-black uppercase text-slate-500">
                                                                {editPayModel === 'commission' ? 'Commission %' : 'Rate (KES)'}
                                                            </span>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="any"
                                                                placeholder={editPayModel === 'commission' ? '10' : '3500'}
                                                                className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                                                value={editPayRate}
                                                                onChange={e => setEditPayRate(e.target.value)}
                                                            />
                                                        </label>
                                                        <label className="block">
                                                            <span className="text-[10px] font-black uppercase text-slate-500">M-Pesa Payout Phone</span>
                                                            <input
                                                                placeholder="0712 345 678"
                                                                className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                                                value={editMpesaPhone}
                                                                onChange={e => setEditMpesaPhone(e.target.value)}
                                                            />
                                                        </label>
                                                        <button
                                                            type="button"
                                                            disabled={savingPayId === m.id}
                                                            onClick={() => handleSavePayRate(m)}
                                                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50"
                                                        >
                                                            {savingPayId === m.id ? 'Saving...' : 'Save Pay'}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Expandable Event Scope Panel */}
                                            {isScopingOpen && canScopeEvents && (
                                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div>
                                                            <p className="text-xs font-black text-slate-800 dark:text-white">Event Visibility Scope</p>
                                                            <p className="text-[11px] text-slate-500">
                                                                When enabled, {m.fullName} will only see and upload to the checked events below.
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            disabled={savingScopeId === m.id}
                                                            onClick={() => handleToggleRestrictScope(m)}
                                                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase ${
                                                                m.restrictToAssignedEvents
                                                                    ? 'bg-indigo-600 text-white'
                                                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                                            }`}
                                                        >
                                                            {m.restrictToAssignedEvents ? 'Restricted: ON' : 'All Studio Events'}
                                                        </button>
                                                    </div>

                                                    {events.length === 0 ? (
                                                        <p className="text-[11px] text-slate-400">Create an event first to assign specific galleries.</p>
                                                    ) : (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                            {events.map(ev => {
                                                                const checked = m.assignedEventIds.includes(ev.id);
                                                                return (
                                                                    <label
                                                                        key={ev.id}
                                                                        className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer ${
                                                                            checked
                                                                                ? 'bg-indigo-50/70 border-indigo-300 text-indigo-900 dark:bg-indigo-950/40 dark:border-indigo-700 dark:text-indigo-200'
                                                                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                                                                        }`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={checked}
                                                                            disabled={savingScopeId === m.id}
                                                                            onChange={() => handleToggleAssignedEvent(m, ev.id)}
                                                                        />
                                                                        <span className="truncate font-semibold">{ev.title}</span>
                                                                    </label>
                                                                );
                                                            })}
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
                </>
            )}

            {/* SUB-TAB 2: JOB DISPATCH / ASSIGNMENTS */}
            {subTab === 'assignments' && (
                <>
                    <form onSubmit={handleCreateAssignment} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                            <Briefcase className="w-5 h-5 text-indigo-600" /> Assign Shoot or Studio Task
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Staff Member *</span>
                                <select
                                    required
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={assignStaffId}
                                    onChange={e => {
                                        const sid = e.target.value;
                                        setAssignStaffId(sid);
                                        const st = members.find(x => x.id === sid);
                                        if (st && st.payModel === 'per_shoot' && st.payRate > 0) {
                                            setAssignPayAmount(String(st.payRate));
                                        }
                                    }}
                                >
                                    <option value="">Select staff member...</option>
                                    {members.filter(m => m.status !== 'suspended').map(m => (
                                        <option key={m.id} value={m.id}>
                                            {m.fullName} ({roleLabel(m.role)})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Link to Event (Optional)</span>
                                <select
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={assignEventId}
                                    onChange={e => handlePickAssignEvent(e.target.value)}
                                >
                                    <option value="">Custom shoot / task (no event)</option>
                                    {events.map(ev => (
                                        <option key={ev.id} value={ev.id}>{ev.title}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Job Title *</span>
                                <input
                                    required
                                    placeholder="e.g. Alliance Graduation — Main Stage"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={assignTitle}
                                    onChange={e => setAssignTitle(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Role on Job</span>
                                <select
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={assignJobRole}
                                    onChange={e => setAssignJobRole(e.target.value)}
                                >
                                    {JOB_ROLE_PRESETS.map(r => (
                                        <option key={r} value={r}>{r}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Call Time / Deadline</span>
                                <input
                                    type="datetime-local"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={assignDate}
                                    onChange={e => setAssignDate(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Venue / Location</span>
                                <input
                                    placeholder="e.g. Karen Country Club"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={assignVenue}
                                    onChange={e => setAssignVenue(e.target.value)}
                                />
                            </label>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="block sm:col-span-2">
                                <span className="text-[10px] font-black uppercase text-slate-500">Gear / Instructions (Optional)</span>
                                <input
                                    placeholder="e.g. Bring 70-200mm + spare Godox battery; upload selects to Vault by 8 PM"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={assignNotes}
                                    onChange={e => setAssignNotes(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Agreed Job Pay (KES)</span>
                                <input
                                    type="number"
                                    min="0"
                                    placeholder="Auto-accrues on completion"
                                    className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                    value={assignPayAmount}
                                    onChange={e => setAssignPayAmount(e.target.value)}
                                />
                            </label>
                        </div>
                        {dispatchConflict && (
                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>
                                    Schedule conflict: {dispatchConflict.staffName} is marked unavailable from {dispatchConflict.startDate} to {dispatchConflict.endDate}
                                    {dispatchConflict.reason ? ` (${dispatchConflict.reason})` : ''}.
                                </span>
                            </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                <input type="checkbox" checked={assignSendSms} onChange={e => setAssignSendSms(e.target.checked)} />
                                Send Auto-SMS dispatch alert to staff member
                            </label>
                            <button
                                type="submit"
                                disabled={assigning || !members.length}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                            >
                                <Send className="w-4 h-4" /> {assigning ? 'Dispatching...' : 'Assign & Dispatch'}
                            </button>
                        </div>
                    </form>

                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase text-slate-500">Dispatched Jobs ({assignments.length})</h3>
                            <span className="text-[10px] font-bold text-slate-400">Active: {activeAssignmentsCount}</span>
                        </div>
                        {!assignments.length ? (
                            <div className="p-10 text-center text-xs text-slate-400">
                                No jobs dispatched yet. Assign a shoot or editing task above to notify your crew via SMS.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {assignments.map(a => (
                                    <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-black text-slate-900 dark:text-white">{a.title}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${STATUS_BADGE[a.status]}`}>
                                                    {a.status.replace('_', ' ')}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[9px] font-black uppercase">
                                                    {a.jobRole}
                                                </span>
                                                {a.payAmount > 0 && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-black uppercase">
                                                        <Banknote className="w-2.5 h-2.5" /> KES {a.payAmount.toLocaleString()}
                                                    </span>
                                                )}
                                                {a.smsSent && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-black uppercase">
                                                        <MessageSquare className="w-2.5 h-2.5" /> SMS Sent
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                                <span className="font-bold text-slate-700 dark:text-slate-300">{a.staffName}</span>
                                                {a.shootDate && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Calendar className="w-3 h-3" /> {new Date(a.shootDate).toLocaleString()}
                                                    </span>
                                                )}
                                                {a.venue && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <MapPin className="w-3 h-3" /> {a.venue}
                                                    </span>
                                                )}
                                            </div>
                                            {a.notes && <p className="text-[11px] text-slate-500 italic">{a.notes}</p>}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <select
                                                className="form-select rounded-lg text-xs py-1.5"
                                                value={a.status}
                                                onChange={e => handleUpdateAssignmentStatus(a, e.target.value as AssignmentStatus)}
                                            >
                                                <option value="assigned">Assigned</option>
                                                <option value="accepted">Accepted</option>
                                                <option value="checked_in">Checked In</option>
                                                <option value="completed">Completed</option>
                                                <option value="cancelled">Cancelled</option>
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteAssignment(a)}
                                                title="Delete Assignment"
                                                className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* SUB-TAB 3: PRODUCTION HANDOFF QUEUE */}
            {subTab === 'production' && (
                <>
                    <form onSubmit={handleCreateProductionJob} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                            <Layers className="w-5 h-5 text-indigo-600" /> Add Shoot to Production Pipeline (Shooter → Editor → Print Desk)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Event (Optional)</span>
                                <select
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={prodEventId}
                                    onChange={e => {
                                        setProdEventId(e.target.value);
                                        const ev = events.find(x => x.id === e.target.value);
                                        if (ev && !prodTitle.trim()) setProdTitle(ev.title);
                                    }}
                                >
                                    <option value="">Custom job (no event)</option>
                                    {events.map(ev => (
                                        <option key={ev.id} value={ev.id}>{ev.title}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Job Title *</span>
                                <input
                                    required
                                    placeholder="e.g. Wanjiku Wedding — Album & Prints"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={prodTitle}
                                    onChange={e => setProdTitle(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Delivery Deadline</span>
                                <input
                                    type="datetime-local"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={prodDueDate}
                                    onChange={e => setProdDueDate(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Vault Folder / Ref</span>
                                <input
                                    placeholder="e.g. RAWs - Wanjiku Wedding"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={prodVaultHint}
                                    onChange={e => setProdVaultHint(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Shooter</span>
                                <select className="form-select w-full rounded-xl mt-1 text-xs" value={prodShooterId} onChange={e => setProdShooterId(e.target.value)}>
                                    <option value="">Unassigned</option>
                                    {members.map(m => <option key={m.id} value={m.id}>{m.fullName} ({roleLabel(m.role)})</option>)}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Editor / Retoucher</span>
                                <select className="form-select w-full rounded-xl mt-1 text-xs" value={prodEditorId} onChange={e => setProdEditorId(e.target.value)}>
                                    <option value="">Unassigned</option>
                                    {members.map(m => <option key={m.id} value={m.id}>{m.fullName} ({roleLabel(m.role)})</option>)}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Print Desk</span>
                                <select className="form-select w-full rounded-xl mt-1 text-xs" value={prodPrintId} onChange={e => setProdPrintId(e.target.value)}>
                                    <option value="">Unassigned</option>
                                    {members.map(m => <option key={m.id} value={m.id}>{m.fullName} ({roleLabel(m.role)})</option>)}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Notes</span>
                                <input
                                    placeholder="e.g. Color grade warm; 20x30 canvas"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={prodNotes}
                                    onChange={e => setProdNotes(e.target.value)}
                                />
                            </label>
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={creatingProd}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                            >
                                <Layers className="w-4 h-4" /> {creatingProd ? 'Adding...' : 'Add to Pipeline'}
                            </button>
                        </div>
                    </form>

                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase text-slate-500">Production Pipeline ({productionJobs.length})</h3>
                            <span className="text-[10px] font-bold text-slate-400">Auto-SMS notifies next person on handoff</span>
                        </div>
                        {!productionJobs.length ? (
                            <div className="p-10 text-center text-xs text-slate-400">
                                No active production jobs yet. Track shoots from RAW upload → Editing → Print Dispatch above.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {productionJobs.map(job => {
                                    const stageDef = PROD_STAGES.find(s => s.key === job.stage) || PROD_STAGES[0];
                                    const isOverdue = job.stage !== 'delivered' && job.dueDate && new Date(job.dueDate).getTime() < Date.now();
                                    return (
                                        <div key={job.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                                            <div className="space-y-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-black text-slate-900 dark:text-white">{job.title}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${stageDef.badge}`}>
                                                        {stageDef.label}
                                                    </span>
                                                    {isOverdue && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9px] font-black uppercase">
                                                            <AlertTriangle className="w-2.5 h-2.5" /> Overdue
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                                    <span>Shooter: <strong className="text-slate-700 dark:text-slate-300">{job.shooterName || '—'}</strong></span>
                                                    <span>Editor: <strong className="text-slate-700 dark:text-slate-300">{job.editorName || '—'}</strong></span>
                                                    <span>Print: <strong className="text-slate-700 dark:text-slate-300">{job.printName || '—'}</strong></span>
                                                    {job.dueDate && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <Calendar className="w-3 h-3" /> Due {new Date(job.dueDate).toLocaleDateString()}
                                                        </span>
                                                    )}
                                                    {job.vaultFolderHint && <span className="font-mono text-indigo-600">Vault: {job.vaultFolderHint}</span>}
                                                </div>
                                                {job.notes && <p className="text-[11px] text-slate-500 italic">{job.notes}</p>}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                {stageDef.nextStage && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleAdvanceStage(job, stageDef.nextStage!)}
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase"
                                                    >
                                                        {stageDef.nextLabel} <ArrowRight className="w-3 h-3" />
                                                    </button>
                                                )}
                                                <select
                                                    className="form-select rounded-lg text-xs py-1.5"
                                                    value={job.stage}
                                                    onChange={e => handleAdvanceStage(job, e.target.value as ProductionStage)}
                                                >
                                                    {PROD_STAGES.map(s => (
                                                        <option key={s.key} value={s.key}>{s.label}</option>
                                                    ))}
                                                </select>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteProductionJob(job)}
                                                    className="p-2 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                                    title="Delete Production Job"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* SUB-TAB 4: PAYROLL & PAYOUTS */}
            {subTab === 'payroll' && (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Pending Approval</p>
                            <p className="text-xl font-black text-amber-600 mt-1">KES {payoutSummary.pendingTotal.toLocaleString()}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Approved (Ready to Pay)</p>
                            <p className="text-xl font-black text-sky-600 mt-1">KES {payoutSummary.approvedTotal.toLocaleString()}</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Paid Out</p>
                            <p className="text-xl font-black text-emerald-600 mt-1">KES {payoutSummary.paidTotal.toLocaleString()}</p>
                        </div>
                    </div>

                    {/* Log Staff Earning Form */}
                    <form onSubmit={handleCreatePayout} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                            <Banknote className="w-5 h-5 text-emerald-600" /> Log Staff Earning / Commission / Retainer
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Staff Member *</span>
                                <select
                                    required
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={payStaffId}
                                    onChange={e => {
                                        const sid = e.target.value;
                                        setPayStaffId(sid);
                                        const st = members.find(x => x.id === sid);
                                        if (st && st.payRate > 0 && st.payModel !== 'commission') {
                                            setPayAmountKes(String(st.payRate));
                                        }
                                    }}
                                >
                                    <option value="">Select staff member...</option>
                                    {members.map(m => (
                                        <option key={m.id} value={m.id}>
                                            {m.fullName} ({roleLabel(m.role)})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Earning Type</span>
                                <select
                                    className="form-select w-full rounded-xl mt-1 text-xs"
                                    value={payEntryType}
                                    onChange={e => setPayEntryType(e.target.value as PayoutEntryType)}
                                >
                                    <option value="gig_fee">Shoot / Gig Fee</option>
                                    <option value="edit_fee">Editing / Retouching Batch</option>
                                    <option value="commission">Sales Commission</option>
                                    <option value="retainer">Monthly Retainer / Salary</option>
                                    <option value="bonus">Bonus / Allowance</option>
                                    <option value="adjustment">Adjustment</option>
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Amount (KES) *</span>
                                <input
                                    required
                                    type="number"
                                    min="1"
                                    step="any"
                                    placeholder="e.g. 3500"
                                    className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                    value={payAmountKes}
                                    onChange={e => setPayAmountKes(e.target.value)}
                                />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Description *</span>
                                <input
                                    required
                                    placeholder="e.g. Edited 120 graduation photos"
                                    className="form-input w-full rounded-xl mt-1 text-xs"
                                    value={payDesc}
                                    onChange={e => setPayDesc(e.target.value)}
                                />
                            </label>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                <input type="checkbox" checked={payAutoApprove} onChange={e => setPayAutoApprove(e.target.checked)} />
                                Auto-approve immediately (skip pending review)
                            </label>
                            <button
                                type="submit"
                                disabled={loggingPayout || !members.length}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                            >
                                <Banknote className="w-4 h-4" /> {loggingPayout ? 'Logging...' : 'Log Earning'}
                            </button>
                        </div>
                    </form>

                    {/* Payouts Ledger */}
                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase text-slate-500">Staff Payout Ledger ({payouts.length})</h3>
                            <span className="text-[10px] font-bold text-slate-400">
                                {isOwner ? 'Owner can mark Paid & send M-Pesa SMS receipt' : 'Only Studio Owner can mark Paid'}
                            </span>
                        </div>
                        {!payouts.length ? (
                            <div className="p-10 text-center text-xs text-slate-400">
                                No staff earnings yet. Completed jobs with an agreed pay auto-appear here, or log an earning above.
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {payouts.map(p => (
                                    <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-black text-slate-900 dark:text-white">{p.staffName}</span>
                                                <span className="text-sm font-black text-emerald-700 font-mono">
                                                    KES {p.amountKes.toLocaleString()}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${PAYOUT_STATUS_BADGE[p.status]}`}>
                                                    {p.status}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[9px] font-black uppercase">
                                                    {p.entryType.replace('_', ' ')}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-600 dark:text-slate-300">{p.description}</p>
                                            <p className="text-[10px] font-mono text-slate-400">
                                                {p.mpesaPhone ? `M-Pesa: ${p.mpesaPhone}` : ''}
                                                {p.mpesaReference ? ` · Ref: ${p.mpesaReference}` : ''}
                                                {p.paidAt ? ` · Paid ${new Date(p.paidAt).toLocaleDateString()}` : ` · Logged ${new Date(p.createdAt).toLocaleDateString()}`}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {p.status === 'pending' && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePayoutStatus(p, 'approved')}
                                                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black uppercase"
                                                >
                                                    Approve
                                                </button>
                                            )}
                                            {(p.status === 'pending' || p.status === 'approved') && isOwner && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePayoutStatus(p, 'paid')}
                                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase"
                                                >
                                                    Mark Paid
                                                </button>
                                            )}
                                            {(p.status === 'pending' || p.status === 'approved') && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePayoutStatus(p, 'cancelled')}
                                                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[10px] font-black uppercase"
                                                >
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* SUB-TAB 5: AVAILABILITY & KPIs */}
            {subTab === 'kpis' && (
                <>
                    {/* Staff Performance KPIs */}
                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
                                <BarChart3 className="w-3.5 h-3.5 text-indigo-600" /> Staff Performance Snapshot
                            </h3>
                            <span className="text-[10px] font-bold text-slate-400">{kpis.length} team member(s)</span>
                        </div>
                        {!kpis.length ? (
                            <div className="p-10 text-center text-xs text-slate-400">No staff performance data yet.</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-black uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3">Staff Member</th>
                                            <th className="px-4 py-3">Role</th>
                                            <th className="px-4 py-3 text-center">Active Jobs</th>
                                            <th className="px-4 py-3 text-center">Completed</th>
                                            <th className="px-4 py-3 text-center">Delivered</th>
                                            <th className="px-4 py-3 text-center">Overdue</th>
                                            <th className="px-4 py-3 text-right">Earned</th>
                                            <th className="px-4 py-3 text-right">Paid</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {kpis.map(k => (
                                            <tr key={k.staffId}>
                                                <td className="px-4 py-3 font-black text-slate-900 dark:text-white">{k.fullName}</td>
                                                <td className="px-4 py-3 text-slate-500">{roleLabel(k.role)}</td>
                                                <td className="px-4 py-3 text-center font-mono">{k.activeAssignments}</td>
                                                <td className="px-4 py-3 text-center font-mono font-bold text-emerald-700">{k.completedAssignments}/{k.totalAssignments}</td>
                                                <td className="px-4 py-3 text-center font-mono">{k.deliveredJobs}</td>
                                                <td className="px-4 py-3 text-center font-mono">
                                                    <span className={k.overdueJobs > 0 ? 'px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-black' : 'text-slate-400'}>
                                                        {k.overdueJobs}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono font-bold">KES {k.totalEarnedKes.toLocaleString()}</td>
                                                <td className="px-4 py-3 text-right font-mono text-emerald-700 font-bold">KES {k.totalPaidKes.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Staff Unavailability / Days Off */}
                    <form onSubmit={handleAddAvailability} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-amber-600" /> Record Staff Days Off / Unavailable Dates
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Staff Member *</span>
                                <select required className="form-select w-full rounded-xl mt-1 text-xs" value={availStaffId} onChange={e => setAvailStaffId(e.target.value)}>
                                    <option value="">Select staff...</option>
                                    {members.map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}
                                </select>
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">From Date *</span>
                                <input required type="date" className="form-input w-full rounded-xl mt-1 text-xs" value={availStart} onChange={e => setAvailStart(e.target.value)} />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">To Date</span>
                                <input type="date" className="form-input w-full rounded-xl mt-1 text-xs" value={availEnd} onChange={e => setAvailEnd(e.target.value)} />
                            </label>
                            <label className="block">
                                <span className="text-[10px] font-black uppercase text-slate-500">Reason (Optional)</span>
                                <input placeholder="e.g. Off duty / Out of town" className="form-input w-full rounded-xl mt-1 text-xs" value={availReason} onChange={e => setAvailReason(e.target.value)} />
                            </label>
                        </div>
                        <div className="flex justify-end">
                            <button type="submit" disabled={addingAvail || !members.length}
                                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50">
                                {addingAvail ? 'Saving...' : 'Mark Unavailable'}
                            </button>
                        </div>
                    </form>

                    <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="text-xs font-black uppercase text-slate-500">Upcoming Unavailable Dates ({unavailBlocks.length})</h3>
                            <span className="text-[10px] font-bold text-slate-400">Checked automatically in Job Dispatch</span>
                        </div>
                        {!unavailBlocks.length ? (
                            <div className="p-8 text-center text-xs text-slate-400">All team members are currently marked available.</div>
                        ) : (
                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {unavailBlocks.map(b => (
                                    <div key={b.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div>
                                            <span className="font-black text-slate-900 dark:text-white">{b.staffName}</span>
                                            <span className="mx-2 font-mono text-amber-700 font-bold">
                                                {b.startDate}{b.endDate !== b.startDate ? ` → ${b.endDate}` : ''}
                                            </span>
                                            {b.reason && <span className="text-slate-500">· {b.reason}</span>}
                                        </div>
                                        <button type="button" onClick={() => handleDeleteAvailability(b)}
                                            className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100" title="Remove">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* SUB-TAB 6: ACTIVITY AUDIT LOG */}
            {subTab === 'audit' && (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5 text-indigo-600" /> Studio Activity Audit Log
                        </h3>
                        <span className="text-[10px] font-bold text-slate-400">Latest {activityLogs.length} actions</span>
                    </div>
                    {!activityLogs.length ? (
                        <div className="p-10 text-center text-xs text-slate-400">
                            No activity recorded yet. Staff invites, job assignments, event updates, photo deletions, SMS broadcasts, and withdrawals will appear here.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {activityLogs.map(log => (
                                <div key={log.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                                    <div className="space-y-0.5 min-w-0">
                                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{log.summary}</p>
                                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                                            <span className="font-black text-slate-700 dark:text-slate-300">{log.actorName}</span>
                                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 uppercase font-black text-[9px]">
                                                {log.actorRole}
                                            </span>
                                            <span className="font-mono text-slate-400">{log.action}</span>
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                        {new Date(log.createdAt).toLocaleString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default PhotographerTeamTab;
