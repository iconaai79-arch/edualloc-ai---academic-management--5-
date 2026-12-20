// Shared Studio Team & RBAC helper (prefixed with _ so Vercel bundles it cleanly)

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

export interface RoleDefinition {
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

export const STUDIO_ROLES: Record<StudioRole, RoleDefinition> = {
    owner: {
        key: 'owner',
        label: 'Owner',
        description: 'Full control of studio, M-Pesa withdrawals, team, plans & branding.',
        allowedTabs: ['events', 'vault', 'sms', 'team', 'prints', 'bookings', 'clients', 'packages', 'branding', 'sales', 'withdrawals'],
        canWithdraw: true,
        canManageTeam: true,
        canViewSales: true,
        canBroadcastSms: true,
        canDeleteEvents: true,
    },
    manager: {
        key: 'manager',
        label: 'Studio Manager',
        description: 'Runs events, bookings, clients, Vault, SMS, prints & views sales totals. No withdrawals.',
        allowedTabs: ['events', 'vault', 'sms', 'team', 'prints', 'bookings', 'clients', 'packages', 'branding', 'sales'],
        canWithdraw: false,
        canManageTeam: true,
        canViewSales: true,
        canBroadcastSms: true,
        canDeleteEvents: true,
    },
    shooter: {
        key: 'shooter',
        label: 'Field Photographer',
        description: 'Uploads photos to events & RAW backup folders in Cloud Vault. No revenue or CRM access.',
        allowedTabs: ['events', 'vault', 'bookings'],
        canWithdraw: false,
        canManageTeam: false,
        canViewSales: false,
        canBroadcastSms: false,
        canDeleteEvents: false,
    },
    editor: {
        key: 'editor',
        label: 'Editor / Retoucher',
        description: 'Downloads RAWs, uploads edited photos & views client favourites in Cloud Vault.',
        allowedTabs: ['events', 'vault'],
        canWithdraw: false,
        canManageTeam: false,
        canViewSales: false,
        canBroadcastSms: false,
        canDeleteEvents: false,
    },
    print_desk: {
        key: 'print_desk',
        label: 'Print & Dispatch',
        description: 'Manages print orders, fulfillment status & pickup notifications.',
        allowedTabs: ['prints', 'clients'],
        canWithdraw: false,
        canManageTeam: false,
        canViewSales: false,
        canBroadcastSms: false,
        canDeleteEvents: false,
    },
    front_desk: {
        key: 'front_desk',
        label: 'Front Desk / Bookings',
        description: 'Handles inquiries, bookings, clients CRM, Quick SMS & sharing gallery links.',
        allowedTabs: ['bookings', 'clients', 'packages', 'vault', 'sms', 'prints'],
        canWithdraw: false,
        canManageTeam: false,
        canViewSales: false,
        canBroadcastSms: false,
        canDeleteEvents: false,
    },
};

export const ASSIGNABLE_STAFF_ROLES: StudioRole[] = [
    'manager',
    'shooter',
    'editor',
    'print_desk',
    'front_desk',
];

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

export async function ensurePhotoTeamTables(pool: any) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.photo_staff_members (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            user_id TEXT,
            full_name VARCHAR(160) NOT NULL,
            phone_number VARCHAR(30) NOT NULL,
            email VARCHAR(160),
            role VARCHAR(30) NOT NULL DEFAULT 'shooter',
            status VARCHAR(20) NOT NULL DEFAULT 'invited',
            invite_token VARCHAR(80) UNIQUE,
            assigned_event_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
            invited_by_user_id TEXT,
            invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            accepted_at TIMESTAMPTZ,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_photo_staff_photographer
            ON public.photo_staff_members (photographer_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_photo_staff_user
            ON public.photo_staff_members (user_id)
            WHERE user_id IS NOT NULL;
    `).catch(() => {
        // Fallback if created_at missing on legacy attempt
        return pool.query(`
            CREATE TABLE IF NOT EXISTS public.photo_staff_members (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
                user_id TEXT,
                full_name VARCHAR(160) NOT NULL,
                phone_number VARCHAR(30) NOT NULL,
                email VARCHAR(160),
                role VARCHAR(30) NOT NULL DEFAULT 'shooter',
                status VARCHAR(20) NOT NULL DEFAULT 'invited',
                invite_token VARCHAR(80) UNIQUE,
                assigned_event_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
                invited_by_user_id TEXT,
                invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                accepted_at TIMESTAMPTZ,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        `);
    });
}

export function buildStaffContext(params: {
    photographerId: string;
    isOwner: boolean;
    role: StudioRole;
    staffId?: string | null;
    fullName?: string;
    assignedEventIds?: string[];
}): StaffContext {
    const safeRole: StudioRole = params.isOwner ? 'owner' : (STUDIO_ROLES[params.role] ? params.role : 'shooter');
    const def = STUDIO_ROLES[safeRole];
    return {
        isOwner: params.isOwner,
        staffId: params.staffId || null,
        photographerId: params.photographerId,
        role: safeRole,
        roleLabel: def.label,
        fullName: params.fullName || def.label,
        allowedTabs: def.allowedTabs,
        canWithdraw: def.canWithdraw,
        canManageTeam: def.canManageTeam,
        canViewSales: def.canViewSales,
        canBroadcastSms: def.canBroadcastSms,
        canDeleteEvents: def.canDeleteEvents,
        assignedEventIds: Array.isArray(params.assignedEventIds) ? params.assignedEventIds : [],
    };
}

/**
 * Resolves a signed-in userId to either a Studio Owner or an active Studio Staff member.
 * Returns null if the user has no studio access.
 */
export async function resolveStudioAccess(pool: any, userId: string): Promise<{
    photographer: any;
    staffContext: StaffContext;
} | null> {
    if (!userId) return null;

    // 1. Check Studio Owner first
    const ownerRes = await pool.query(
        `SELECT * FROM public.photo_photographers WHERE user_id = $1 LIMIT 1`,
        [userId]
    );
    if (ownerRes.rows[0]) {
        const ph = ownerRes.rows[0];
        return {
            photographer: ph,
            staffContext: buildStaffContext({
                photographerId: ph.id,
                isOwner: true,
                role: 'owner',
                fullName: ph.display_name || ph.business_name || 'Owner',
            }),
        };
    }

    // 2. Check active Staff membership
    await ensurePhotoTeamTables(pool);
    const staffRes = await pool.query(
        `SELECT s.*, ph.id AS ph_id
         FROM public.photo_staff_members s
         JOIN public.photo_photographers ph ON ph.id = s.photographer_id
         WHERE s.user_id = $1 AND s.status = 'active'
         ORDER BY s.accepted_at DESC NULLS LAST, s.invited_at DESC
         LIMIT 1`,
        [userId]
    ).catch(() => ({ rows: [] }));

    const member = staffRes.rows[0];
    if (!member) return null;

    const phRes = await pool.query(
        `SELECT * FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
        [member.photographer_id]
    );
    const ph = phRes.rows[0];
    if (!ph) return null;

    return {
        photographer: ph,
        staffContext: buildStaffContext({
            photographerId: ph.id,
            isOwner: false,
            role: (member.role as StudioRole) || 'shooter',
            staffId: member.id,
            fullName: member.full_name,
            assignedEventIds: member.assigned_event_ids || [],
        }),
    };
}
