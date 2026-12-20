// Studio Team & Roles service client (Phase 1 RBAC)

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
    assignedEventIds: string[];
    invitedAt: string;
    acceptedAt?: string | null;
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
    assignedEventIds: Array.isArray(r.assigned_event_ids) ? r.assigned_event_ids : [],
    invitedAt: r.invited_at,
    acceptedAt: r.accepted_at || null,
});

async function apiJson(url: string, init?: RequestInit) {
    const resp = await fetch(url, init);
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
};
