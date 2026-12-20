// Studio Team & Roles service client (RBAC, Job Assignments, Event Scoping & Audit Log)
import { apiService } from './apiService';

export type StudioRole =
    | 'owner'
    | 'manager'
    | 'shooter'
    | 'editor'
    | 'print_desk'
    | 'front_desk';

export type StudioTabKey =
    | 'events'
    | 'vault'
    | 'sms'
    | 'team'
    | 'prints'
    | 'bookings'
    | 'clients'
    | 'packages'
    | 'branding'
    | 'sales'
    | 'withdrawals';

export interface StudioRoleDef {
    key: StudioRole;
    label: string;
    description: string;
    allowedTabs: StudioTabKey[];
    canWithdraw: boolean;
    canManageTeam: boolean;
    canViewSales: boolean;
    canBroadcastSms: boolean;
    canDeleteEvents: boolean;
}

export type StaffPayModel = 'per_shoot' | 'per_photo' | 'commission' | 'retainer';

export interface StudioStaffMember {
    id: string;
    photographerId: string;
    userId?: string | null;
    fullName: string;
    phoneNumber: string;
    email?: string | null;
    role: StudioRole;
    status: 'invited' | 'active' | 'suspended';
    inviteToken?: string | null;
    inviteExpiresAt?: string | null;
    assignedEventIds: string[];
    restrictToAssignedEvents: boolean;
    payModel: StaffPayModel;
    payRate: number;
    mpesaPhone?: string | null;
    invitedAt: string;
    acceptedAt?: string | null;
}

export type AssignmentStatus = 'assigned' | 'accepted' | 'checked_in' | 'completed' | 'cancelled';

export interface StudioStaffAssignment {
    id: string;
    photographerId: string;
    staffId: string;
    staffName: string;
    staffPhone?: string | null;
    staffRole?: StudioRole;
    eventId?: string | null;
    eventTitle?: string | null;
    title: string;
    jobRole: string;
    shootDate?: string | null;
    venue?: string | null;
    notes?: string | null;
    payAmount: number;
    status: AssignmentStatus;
    smsSent: boolean;
    createdAt: string;
    updatedAt: string;
}

export type PayoutEntryType = 'gig_fee' | 'edit_fee' | 'commission' | 'retainer' | 'bonus' | 'adjustment';
export type PayoutStatus = 'pending' | 'approved' | 'paid' | 'cancelled';

export interface StudioStaffPayout {
    id: string;
    photographerId: string;
    staffId: string;
    staffName: string;
    staffRole?: StudioRole;
    assignmentId?: string | null;
    entryType: PayoutEntryType;
    description: string;
    amountKes: number;
    status: PayoutStatus;
    mpesaPhone?: string | null;
    mpesaReference?: string | null;
    paidAt?: string | null;
    createdAt: string;
}

export interface PayoutSummary {
    pendingTotal: number;
    approvedTotal: number;
    paidTotal: number;
}

export type ProductionStage = 'shooting' | 'raws_uploaded' | 'editing' | 'edits_ready' | 'printing' | 'delivered';

export interface StudioProductionJob {
    id: string;
    photographerId: string;
    eventId?: string | null;
    eventTitle?: string | null;
    title: string;
    stage: ProductionStage;
    shooterStaffId?: string | null;
    shooterName?: string | null;
    editorStaffId?: string | null;
    editorName?: string | null;
    printStaffId?: string | null;
    printName?: string | null;
    dueDate?: string | null;
    vaultFolderHint?: string | null;
    notes?: string | null;
    createdAt: string;
    completedAt?: string | null;
}

export interface StaffUnavailabilityBlock {
    id: string;
    photographerId: string;
    staffId: string;
    staffName: string;
    staffRole?: StudioRole;
    startDate: string;
    endDate: string;
    reason?: string | null;
}

export interface StaffKpiRow {
    staffId: string;
    fullName: string;
    role: StudioRole;
    status: string;
    totalAssignments: number;
    completedAssignments: number;
    activeAssignments: number;
    deliveredJobs: number;
    overdueJobs: number;
    totalEarnedKes: number;
    totalPaidKes: number;
}

export interface StudioActivityLogEntry {
    id: string;
    photographerId: string;
    actorUserId?: string | null;
    actorStaffId?: string | null;
    actorName: string;
    actorRole: string;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    summary: string;
    metadata?: Record<string, any>;
    createdAt: string;
}

export interface StaffContext {
    isOwner: boolean;
    staffId: string | null;
    photographerId: string;
    role: StudioRole;
    roleLabel: string;
    fullName: string;
    allowedTabs: StudioTabKey[];
    canWithdraw: boolean;
    canManageTeam: boolean;
    canViewSales: boolean;
    canBroadcastSms: boolean;
    canDeleteEvents: boolean;
    assignedEventIds: string[];
    restrictToAssignedEvents: boolean;
}

const mapMember = (r: any): StudioStaffMember => ({
    id: r.id,
    photographerId: r.photographer_id,
    userId: r.user_id || null,
    fullName: r.full_name || '',
    phoneNumber: r.phone_number || '',
    email: r.email || null,
    role: r.role || 'shooter',
    status: r.status || 'invited',
    inviteToken: r.invite_token || null,
    inviteExpiresAt: r.invite_expires_at || null,
    assignedEventIds: Array.isArray(r.assigned_event_ids) ? r.assigned_event_ids : [],
    restrictToAssignedEvents: Boolean(r.restrict_to_assigned_events),
    payModel: (r.pay_model || 'per_shoot') as StaffPayModel,
    payRate: Number(r.pay_rate || 0),
    mpesaPhone: r.mpesa_phone || null,
    invitedAt: r.invited_at,
    acceptedAt: r.accepted_at || null,
});

const mapAssignment = (r: any): StudioStaffAssignment => ({
    id: r.id,
    photographerId: r.photographer_id,
    staffId: r.staff_id,
    staffName: r.staff_name || 'Staff',
    staffPhone: r.staff_phone || null,
    staffRole: r.staff_role || undefined,
    eventId: r.event_id || null,
    eventTitle: r.event_title || null,
    title: r.title || '',
    jobRole: r.job_role || 'Lead Shooter',
    shootDate: r.shoot_date || null,
    venue: r.venue || null,
    notes: r.notes || null,
    payAmount: Number(r.pay_amount || 0),
    status: (r.status || 'assigned') as AssignmentStatus,
    smsSent: Boolean(r.sms_sent),
    createdAt: r.created_at,
    updatedAt: r.updated_at || r.created_at,
});

const mapPayout = (r: any): StudioStaffPayout => ({
    id: r.id,
    photographerId: r.photographer_id,
    staffId: r.staff_id,
    staffName: r.staff_name || 'Staff',
    staffRole: r.staff_role || undefined,
    assignmentId: r.assignment_id || null,
    entryType: (r.entry_type || 'gig_fee') as PayoutEntryType,
    description: r.description || '',
    amountKes: Number(r.amount_kes || 0),
    status: (r.status || 'pending') as PayoutStatus,
    mpesaPhone: r.resolved_phone || r.mpesa_phone || null,
    mpesaReference: r.mpesa_reference || null,
    paidAt: r.paid_at || null,
    createdAt: r.created_at,
});

const mapProductionJob = (r: any): StudioProductionJob => ({
    id: r.id,
    photographerId: r.photographer_id,
    eventId: r.event_id || null,
    eventTitle: r.event_title || null,
    title: r.title || '',
    stage: (r.stage || 'shooting') as ProductionStage,
    shooterStaffId: r.shooter_staff_id || null,
    shooterName: r.shooter_name || null,
    editorStaffId: r.editor_staff_id || null,
    editorName: r.editor_name || null,
    printStaffId: r.print_staff_id || null,
    printName: r.print_name || null,
    dueDate: r.due_date || null,
    vaultFolderHint: r.vault_folder_hint || null,
    notes: r.notes || null,
    createdAt: r.created_at,
    completedAt: r.completed_at || null,
});

const mapUnavailBlock = (r: any): StaffUnavailabilityBlock => ({
    id: r.id,
    photographerId: r.photographer_id,
    staffId: r.staff_id,
    staffName: r.staff_name || 'Staff',
    staffRole: r.staff_role || undefined,
    startDate: String(r.start_date || '').slice(0, 10),
    endDate: String(r.end_date || '').slice(0, 10),
    reason: r.reason || null,
});

const mapKpiRow = (r: any): StaffKpiRow => ({
    staffId: r.staff_id,
    fullName: r.full_name || '',
    role: (r.role || 'shooter') as StudioRole,
    status: r.status || 'active',
    totalAssignments: Number(r.total_assignments || 0),
    completedAssignments: Number(r.completed_assignments || 0),
    activeAssignments: Number(r.active_assignments || 0),
    deliveredJobs: Number(r.delivered_jobs || 0),
    overdueJobs: Number(r.overdue_jobs || 0),
    totalEarnedKes: Number(r.total_earned_kes || 0),
    totalPaidKes: Number(r.total_paid_kes || 0),
});

const mapLog = (r: any): StudioActivityLogEntry => ({
    id: r.id,
    photographerId: r.photographer_id,
    actorUserId: r.actor_user_id || null,
    actorStaffId: r.actor_staff_id || null,
    actorName: r.actor_name || 'Studio',
    actorRole: r.actor_role || 'owner',
    action: r.action || '',
    targetType: r.target_type || null,
    targetId: r.target_id || null,
    summary: r.summary || '',
    metadata: r.metadata || {},
    createdAt: r.created_at,
});

async function apiJson(url: string, init?: RequestInit) {
    const token = await apiService.getAuthToken().catch(() => null);
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string> || {}) };
    if (token && !headers['Authorization']) headers['Authorization'] = `Bearer ${token}`;
    const resp = await fetch(url, { ...init, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error || `Request failed (${resp.status})`);
    return data;
}

export const photoTeamService = {
    async getMyAccess(userId: string): Promise<StaffContext | null> {
        const d = await apiJson(`/api/photo-team?action=my_access&userId=${encodeURIComponent(userId)}`);
        return d.staffContext || null;
    },

    async getOverview(photographerId: string): Promise<{ members: StudioStaffMember[]; roles: StudioRoleDef[] }> {
        const d = await apiJson(`/api/photo-team?action=overview&photographerId=${encodeURIComponent(photographerId)}`);
        return {
            members: (d.members || []).map(mapMember),
            roles: d.roles || [],
        };
    },

    async inviteMember(params: {
        photographerId: string;
        userId: string;
        fullName: string;
        phoneNumber: string;
        email?: string;
        role: StudioRole;
        originUrl?: string;
        sendSms?: boolean;
        restrictToAssignedEvents?: boolean;
    }): Promise<{ member: StudioStaffMember; inviteUrl: string; smsSent: boolean }> {
        const d = await apiJson('/api/photo-team?action=invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return {
            member: mapMember(d.member),
            inviteUrl: d.inviteUrl,
            smsSent: Boolean(d.smsSent),
        };
    },

    async resendInvite(params: {
        memberId: string;
        photographerId: string;
        userId: string;
        originUrl?: string;
        sendSms?: boolean;
    }): Promise<{ member: StudioStaffMember; inviteUrl: string; smsSent: boolean }> {
        const d = await apiJson('/api/photo-team?action=resend_invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return {
            member: mapMember(d.member),
            inviteUrl: d.inviteUrl,
            smsSent: Boolean(d.smsSent),
        };
    },

    async acceptInvite(inviteToken: string, userId: string): Promise<{ staffContext: StaffContext | null }> {
        return apiJson('/api/photo-team?action=accept_invite', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ inviteToken, userId }),
        });
    },

    async updateMember(params: {
        memberId: string;
        photographerId: string;
        userId: string;
        role?: StudioRole;
        status?: 'active' | 'suspended';
        restrictToAssignedEvents?: boolean;
        assignedEventIds?: string[];
        payModel?: StaffPayModel;
        payRate?: number;
        mpesaPhone?: string;
    }) {
        const d = await apiJson('/api/photo-team?action=update_member', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return mapMember(d.member);
    },

    async removeMember(params: { memberId: string; photographerId: string; userId: string }) {
        return apiJson('/api/photo-team?action=remove_member', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async listAssignments(photographerId: string): Promise<StudioStaffAssignment[]> {
        const d = await apiJson(`/api/photo-team?action=assignments_list&photographerId=${encodeURIComponent(photographerId)}`);
        return (d.assignments || []).map(mapAssignment);
    },

    async listMyAssignments(userId: string): Promise<StudioStaffAssignment[]> {
        const d = await apiJson(`/api/photo-team?action=my_assignments&userId=${encodeURIComponent(userId)}`);
        return (d.assignments || []).map(mapAssignment);
    },

    async createAssignment(params: {
        photographerId: string;
        userId: string;
        staffId: string;
        eventId?: string | null;
        title: string;
        jobRole: string;
        shootDate?: string | null;
        venue?: string;
        notes?: string;
        payAmount?: number;
        sendSms?: boolean;
        grantEventAccess?: boolean;
    }): Promise<{ assignment: StudioStaffAssignment; smsSent: boolean }> {
        const d = await apiJson('/api/photo-team?action=assignment_create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return {
            assignment: mapAssignment(d.assignment),
            smsSent: Boolean(d.smsSent),
        };
    },

    async updateAssignmentStatus(params: {
        assignmentId: string;
        photographerId?: string;
        userId: string;
        status: AssignmentStatus;
    }) {
        return apiJson('/api/photo-team?action=assignment_status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async deleteAssignment(params: { assignmentId: string; photographerId: string; userId: string }) {
        return apiJson('/api/photo-team?action=assignment_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async getActivityLog(photographerId: string, userId: string, limit = 60): Promise<StudioActivityLogEntry[]> {
        const d = await apiJson(
            `/api/photo-team?action=activity_log&photographerId=${encodeURIComponent(photographerId)}&userId=${encodeURIComponent(userId)}&limit=${limit}`
        );
        return (d.logs || []).map(mapLog);
    },

    async listPayouts(photographerId: string): Promise<{ payouts: StudioStaffPayout[]; summary: PayoutSummary }> {
        const d = await apiJson(`/api/photo-team?action=payouts_list&photographerId=${encodeURIComponent(photographerId)}`);
        return {
            payouts: (d.payouts || []).map(mapPayout),
            summary: d.summary || { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 },
        };
    },

    async listMyPayouts(userId: string): Promise<{ payouts: StudioStaffPayout[]; summary: PayoutSummary }> {
        const d = await apiJson(`/api/photo-team?action=my_payouts&userId=${encodeURIComponent(userId)}`);
        return {
            payouts: (d.payouts || []).map(mapPayout),
            summary: d.summary || { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 },
        };
    },

    async createPayout(params: {
        photographerId: string;
        userId: string;
        staffId: string;
        entryType: PayoutEntryType;
        description: string;
        amountKes: number;
        autoApprove?: boolean;
    }): Promise<StudioStaffPayout> {
        const d = await apiJson('/api/photo-team?action=payout_create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return mapPayout(d.payout);
    },

    async updatePayoutStatus(params: {
        payoutId: string;
        photographerId: string;
        userId: string;
        status: PayoutStatus;
        mpesaReference?: string;
        sendSms?: boolean;
    }): Promise<{ smsSent: boolean }> {
        const d = await apiJson('/api/photo-team?action=payout_status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return { smsSent: Boolean(d.smsSent) };
    },

    async listProductionJobs(photographerId: string): Promise<StudioProductionJob[]> {
        const d = await apiJson(`/api/photo-team?action=production_list&photographerId=${encodeURIComponent(photographerId)}`);
        return (d.jobs || []).map(mapProductionJob);
    },

    async listMyProductionJobs(userId: string): Promise<StudioProductionJob[]> {
        const d = await apiJson(`/api/photo-team?action=my_production&userId=${encodeURIComponent(userId)}`);
        return (d.jobs || []).map(mapProductionJob);
    },

    async createProductionJob(params: {
        photographerId: string;
        userId: string;
        eventId?: string | null;
        title: string;
        stage?: ProductionStage;
        shooterStaffId?: string | null;
        editorStaffId?: string | null;
        printStaffId?: string | null;
        dueDate?: string | null;
        vaultFolderHint?: string;
        notes?: string;
    }) {
        const d = await apiJson('/api/photo-team?action=production_create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return mapProductionJob(d.job);
    },

    async advanceProductionStage(params: {
        jobId: string;
        photographerId?: string;
        userId: string;
        stage: ProductionStage;
        sendHandoffSms?: boolean;
    }): Promise<{ handoffSmsSent: boolean }> {
        const d = await apiJson('/api/photo-team?action=production_stage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
        return { handoffSmsSent: Boolean(d.handoffSmsSent) };
    },

    async deleteProductionJob(params: { jobId: string; photographerId: string; userId: string }) {
        return apiJson('/api/photo-team?action=production_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async listAvailability(photographerId: string): Promise<StaffUnavailabilityBlock[]> {
        const d = await apiJson(`/api/photo-team?action=availability_list&photographerId=${encodeURIComponent(photographerId)}`);
        return (d.blocks || []).map(mapUnavailBlock);
    },

    async addAvailability(params: {
        photographerId: string;
        userId: string;
        staffId: string;
        startDate: string;
        endDate?: string;
        reason?: string;
    }) {
        return apiJson('/api/photo-team?action=availability_add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async deleteAvailability(params: { blockId: string; photographerId: string; userId: string }) {
        return apiJson('/api/photo-team?action=availability_delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(params),
        });
    },

    async getStaffKpis(photographerId: string): Promise<StaffKpiRow[]> {
        const d = await apiJson(`/api/photo-team?action=staff_kpis&photographerId=${encodeURIComponent(photographerId)}`);
        return (d.kpis || []).map(mapKpiRow);
    },
};
