import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import {
    ASSIGNABLE_STAFF_ROLES,
    STUDIO_ROLES,
    ensurePhotoTeamTables,
    extractCallerUserId,
    logStudioActivity,
    requireStudioAccess,
    resolveStudioAccess,
    type StudioRole,
} from './_photoTeamAuth';
import { normalizeKePhone, sendViaSmsGateway } from './_photoSmsHelper';

let _pgPool: any = null;
let _teamSchemaChecked = false;

const getPgPool = async () => {
    if (_pgPool) return _pgPool;
    const connectionString =
        process.env.DATABASE_URL ||
        process.env.POSTGRES_URL ||
        process.env.VITE_DATABASE_URL ||
        process.env.SUPABASE_DB_URL;
    if (!connectionString) return null;

    try {
        const pgModule: any = await import('pg');
        const Pool = pgModule.Pool || pgModule.default?.Pool || null;
        if (!Pool) return null;
        const cleanConnString = connectionString.trim();
        const isLocal =
            cleanConnString.includes('localhost') ||
            cleanConnString.includes('127.0.0.1') ||
            cleanConnString.includes('postgres:') ||
            cleanConnString.includes('sslmode=disable');
        _pgPool = new Pool({
            connectionString: cleanConnString,
            ssl: isLocal ? false : { rejectUnauthorized: false },
            max: 6,
            idleTimeoutMillis: 15000,
            connectionTimeoutMillis: 8000,
        });
        return _pgPool;
    } catch (err) {
        console.warn('[api/photo-team] PG pool init failed:', err);
        return null;
    }
};

const getCallerUserId = (req: VercelRequest): string => extractCallerUserId(req) || '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) return res.status(500).json({ error: 'Database connection unavailable' });

    const action = String(req.query.action || req.body?.action || '').trim();

    try {
        if (!_teamSchemaChecked) {
            await ensurePhotoTeamTables(pool);
            _teamSchemaChecked = true;
        }

        // -------------------------------------------------------------------
        // GET: Caller's studio role & permissions
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'my_access') {
            let userId = getCallerUserId(req);
            const requestedUserId = String(req.query?.userId || '').trim();
            if (userId && requestedUserId && requestedUserId !== userId) {
                try {
                    const rawId = userId.replace(/^u_/, '');
                    const r = await pool.query(
                        `SELECT role FROM public.users WHERE id = $1 OR id = $2 LIMIT 1`,
                        [rawId, `u_${rawId}`]
                    );
                    const dbRole = String(r?.rows?.[0]?.role || '').toLowerCase();
                    if (dbRole === 'super_admin' || dbRole === 'superadmin') {
                        userId = requestedUserId;
                    }
                } catch (_) {}
            }
            if (!userId) return res.status(200).json({ staffContext: null });
            const access = await resolveStudioAccess(pool, userId);
            return res.status(200).json({
                staffContext: access?.staffContext || null,
            });
        }

        // -------------------------------------------------------------------
        // GET: Team list & role definitions for a studio
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'overview') {
            const photographerId = String(req.query.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can view the studio team.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows: members } = await pool.query(
                `SELECT id, photographer_id, user_id, full_name, phone_number, email, role, status,
                        invite_token, invite_expires_at, assigned_event_ids, restrict_to_assigned_events,
                        pay_model, pay_rate, mpesa_phone,
                        invited_at, accepted_at, updated_at
                 FROM public.photo_staff_members
                 WHERE photographer_id = $1
                 ORDER BY invited_at DESC`,
                [photographerId]
            );

            return res.status(200).json({
                members,
                roles: ASSIGNABLE_STAFF_ROLES.map(k => STUDIO_ROLES[k]),
            });
        }

        // -------------------------------------------------------------------
        // POST: Invite a staff member (Owner or Studio Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'invite') {
            const {
                photographerId,
                fullName,
                phoneNumber,
                email,
                role = 'shooter',
                originUrl,
                sendSms = true,
                restrictToAssignedEvents = false,
            } = req.body || {};
            const callerId = getCallerUserId(req);

            if (!photographerId || !String(fullName || '').trim() || !String(phoneNumber || '').trim()) {
                return res.status(400).json({ error: 'Name and phone number are required.' });
            }
            const cleanRole = (ASSIGNABLE_STAFF_ROLES.includes(role) ? role : 'shooter') as StudioRole;

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can invite team members.' });
                }
                if (!actorAccess.staffContext.isOwner && cleanRole === 'manager') {
                    return res.status(403).json({ error: 'Only the Studio Owner can appoint another Manager.' });
                }
            }

            const phRes = await pool.query(
                `SELECT id, display_name, business_name FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                [photographerId]
            );
            const ph = phRes.rows[0];
            if (!ph) return res.status(404).json({ error: 'Studio not found.' });

            const inviteToken = `stf_${crypto.randomBytes(12).toString('hex')}`;
            const { rows } = await pool.query(
                `INSERT INTO public.photo_staff_members
                    (photographer_id, full_name, phone_number, email, role, status, invite_token,
                     invite_expires_at, restrict_to_assigned_events, invited_by_user_id)
                 VALUES ($1,$2,$3,$4,$5,'invited',$6, NOW() + INTERVAL '7 days', $7, $8)
                 RETURNING *`,
                [
                    photographerId,
                    String(fullName).trim().slice(0, 150),
                    String(phoneNumber).trim().slice(0, 30),
                    email ? String(email).trim().slice(0, 150) : null,
                    cleanRole,
                    inviteToken,
                    Boolean(restrictToAssignedEvents),
                    callerId || null,
                ]
            );
            const member = rows[0];

            const baseOrigin = String(originUrl || process.env.PUBLIC_PORTAL_URL || 'https://portal.eduai.co.ke').replace(/\/$/, '');
            const inviteUrl = `${baseOrigin}/?staff_invite=${encodeURIComponent(inviteToken)}`;

            let smsSent = false;
            if (sendSms) {
                const mobile = normalizeKePhone(String(phoneNumber));
                if (mobile) {
                    const studioName = ph.business_name || ph.display_name || 'Studio';
                    const roleLabel = STUDIO_ROLES[cleanRole].label;
                    const smsMsg = `Hi ${member.full_name}, you've been invited to join ${studioName} on EduAI Photos as ${roleLabel}. Accept: ${inviteUrl}`;
                    const gw = await sendViaSmsGateway(pool, mobile, smsMsg);
                    smsSent = gw.ok;
                }
            }

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || ph.business_name || ph.display_name || 'Owner',
                actorRole: actorAccess?.staffContext.role || 'owner',
                action: 'staff_invited',
                targetType: 'staff',
                targetId: member.id,
                summary: `Invited ${member.full_name} as ${STUDIO_ROLES[cleanRole].label}${smsSent ? ' (SMS sent)' : ''}`,
                metadata: { role: cleanRole, smsSent, restrictToAssignedEvents: Boolean(restrictToAssignedEvents) },
            });

            return res.status(200).json({ ok: true, member, inviteUrl, smsSent });
        }

        // -------------------------------------------------------------------
        // POST: Resend / Rotate Staff Invite Link (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'resend_invite') {
            const { memberId, photographerId, originUrl, sendSms = true } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!memberId || !photographerId) {
                return res.status(400).json({ error: 'memberId and photographerId are required.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can resend invites.' });
                }
            }

            const phRes = await pool.query(
                `SELECT id, display_name, business_name FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                [photographerId]
            );
            const ph = phRes.rows[0];
            if (!ph) return res.status(404).json({ error: 'Studio not found.' });

            const newToken = `stf_${crypto.randomBytes(12).toString('hex')}`;
            const { rows } = await pool.query(
                `UPDATE public.photo_staff_members
                 SET invite_token = $3,
                     invite_expires_at = NOW() + INTERVAL '7 days',
                     status = CASE WHEN status = 'suspended' THEN status ELSE 'invited' END,
                     updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *`,
                [memberId, photographerId, newToken]
            );
            const member = rows[0];
            if (!member) return res.status(404).json({ error: 'Team member not found.' });

            const baseOrigin = String(originUrl || process.env.PUBLIC_PORTAL_URL || 'https://portal.eduai.co.ke').replace(/\/$/, '');
            const inviteUrl = `${baseOrigin}/?staff_invite=${encodeURIComponent(newToken)}`;

            let smsSent = false;
            if (sendSms && member.phone_number) {
                const mobile = normalizeKePhone(String(member.phone_number));
                if (mobile) {
                    const studioName = ph.business_name || ph.display_name || 'Studio';
                    const roleLabel = STUDIO_ROLES[member.role as StudioRole]?.label || member.role;
                    const smsMsg = `Reminder: Join ${studioName} on EduAI Photos as ${roleLabel}. Accept your new invite link: ${inviteUrl}`;
                    const gw = await sendViaSmsGateway(pool, mobile, smsMsg);
                    smsSent = gw.ok;
                }
            }

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || ph.business_name || ph.display_name || 'Owner',
                actorRole: actorAccess?.staffContext.role || 'owner',
                action: 'staff_invite_resent',
                targetType: 'staff',
                targetId: member.id,
                summary: `Regenerated invite link for ${member.full_name}${smsSent ? ' (SMS sent)' : ''}`,
                metadata: { smsSent },
            });

            return res.status(200).json({ ok: true, member, inviteUrl, smsSent });
        }

        // -------------------------------------------------------------------
        // POST: Accept staff invite token (binds caller's userId)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'accept_invite') {
            const { inviteToken } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!inviteToken || !callerId) {
                return res.status(400).json({ error: 'Invite token and signed-in account are required.' });
            }

            const existingRes = await pool.query(
                `SELECT * FROM public.photo_staff_members WHERE invite_token = $1 LIMIT 1`,
                [String(inviteToken).trim()]
            );
            const member = existingRes.rows[0];
            if (!member) {
                return res.status(404).json({ error: 'Invite link is invalid or has already been removed.' });
            }
            if (member.status === 'suspended') {
                return res.status(403).json({ error: 'This team invite has been suspended by the studio owner.' });
            }
            if (member.invite_expires_at && new Date(member.invite_expires_at).getTime() < Date.now() && member.status === 'invited') {
                return res.status(410).json({ error: 'This invite link has expired. Ask the Studio Owner to resend a fresh link.' });
            }
            if (member.status === 'active' && member.user_id && member.user_id !== callerId) {
                return res.status(409).json({ error: 'This invite link has already been accepted by another account.' });
            }

            const upd = await pool.query(
                `UPDATE public.photo_staff_members
                 SET user_id = $2, status = 'active', accepted_at = COALESCE(accepted_at, NOW()), updated_at = NOW()
                 WHERE id = $1
                 RETURNING *`,
                [member.id, callerId]
            );
            const access = await resolveStudioAccess(pool, callerId);

            await logStudioActivity(pool, {
                photographerId: member.photographer_id,
                actorUserId: callerId,
                actorStaffId: member.id,
                actorName: member.full_name,
                actorRole: member.role,
                action: 'staff_accepted',
                targetType: 'staff',
                targetId: member.id,
                summary: `${member.full_name} accepted invite and joined as ${STUDIO_ROLES[member.role as StudioRole]?.label || member.role}`,
            });

            return res.status(200).json({
                ok: true,
                member: upd.rows[0],
                staffContext: access?.staffContext || null,
            });
        }

        // -------------------------------------------------------------------
        // POST: Update member role / status / event scoping (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'update_member') {
            const {
                memberId,
                photographerId,
                role,
                status,
                restrictToAssignedEvents,
                assignedEventIds,
                payModel,
                payRate,
                mpesaPhone,
            } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!memberId || !photographerId) {
                return res.status(400).json({ error: 'memberId and photographerId are required.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can update team roles.' });
                }
                if (!actorAccess.staffContext.isOwner && role === 'manager') {
                    return res.status(403).json({ error: 'Only the Studio Owner can appoint a Manager.' });
                }
            }

            const validRole = role && ASSIGNABLE_STAFF_ROLES.includes(role) ? role : null;
            const validStatus = status && ['invited', 'active', 'suspended'].includes(status) ? status : null;
            const hasRestrict = typeof restrictToAssignedEvents === 'boolean';
            const hasEventIds = Array.isArray(assignedEventIds);
            const cleanEventIds = hasEventIds
                ? assignedEventIds.filter((id: any) => typeof id === 'string' && /^[0-9a-f-]{32,36}$/i.test(id))
                : null;
            const validPayModel = payModel && ['per_shoot', 'per_photo', 'commission', 'retainer'].includes(String(payModel))
                ? String(payModel)
                : null;
            const hasPayRate = payRate !== undefined && payRate !== null && !isNaN(Number(payRate)) && Number(payRate) >= 0;
            const cleanPayRate = hasPayRate ? Math.round(Number(payRate) * 100) / 100 : null;
            const hasMpesaPhone = typeof mpesaPhone === 'string';
            const cleanMpesaPhone = hasMpesaPhone ? mpesaPhone.trim().slice(0, 30) : null;

            const { rows } = await pool.query(
                `UPDATE public.photo_staff_members
                 SET role = COALESCE($3, role),
                     status = COALESCE($4, status),
                     restrict_to_assigned_events = CASE WHEN $5::boolean IS NOT NULL THEN $5::boolean ELSE restrict_to_assigned_events END,
                     assigned_event_ids = CASE WHEN $6::uuid[] IS NOT NULL THEN $6::uuid[] ELSE assigned_event_ids END,
                     pay_model = COALESCE($7, pay_model),
                     pay_rate = COALESCE($8, pay_rate),
                     mpesa_phone = CASE WHEN $9::text IS NOT NULL THEN NULLIF($9::text, '') ELSE mpesa_phone END,
                     updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *`,
                [
                    memberId,
                    photographerId,
                    validRole,
                    validStatus,
                    hasRestrict ? restrictToAssignedEvents : null,
                    cleanEventIds,
                    validPayModel,
                    cleanPayRate,
                    cleanMpesaPhone,
                ]
            );
            if (!rows[0]) return res.status(404).json({ error: 'Team member not found.' });

            const changedParts: string[] = [];
            if (validRole) changedParts.push(`role → ${STUDIO_ROLES[validRole as StudioRole]?.label || validRole}`);
            if (validStatus) changedParts.push(`status → ${validStatus}`);
            if (hasRestrict) changedParts.push(restrictToAssignedEvents ? 'scoped to assigned events' : 'access to all studio events');
            if (hasEventIds) changedParts.push(`${cleanEventIds?.length || 0} assigned event(s)`);
            if (validPayModel || hasPayRate) changedParts.push(`pay → ${rows[0].pay_model} (${Number(rows[0].pay_rate || 0)})`);

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || 'Owner',
                actorRole: actorAccess?.staffContext.role || 'owner',
                action: 'staff_updated',
                targetType: 'staff',
                targetId: rows[0].id,
                summary: `Updated ${rows[0].full_name}: ${changedParts.join(', ') || 'profile saved'}`,
                metadata: { role: validRole, status: validStatus, restrictToAssignedEvents: hasRestrict ? restrictToAssignedEvents : undefined },
            });

            return res.status(200).json({ ok: true, member: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Remove team member permanently
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'remove_member') {
            const { memberId, photographerId } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!memberId || !photographerId) {
                return res.status(400).json({ error: 'memberId and photographerId are required.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can remove team members.' });
                }
            }

            const del = await pool.query(
                `DELETE FROM public.photo_staff_members WHERE id = $1 AND photographer_id = $2 RETURNING id, full_name, role`,
                [memberId, photographerId]
            );
            if (del.rows[0]) {
                await logStudioActivity(pool, {
                    photographerId,
                    actorUserId: callerId || null,
                    actorStaffId: actorAccess?.staffContext.staffId || null,
                    actorName: actorAccess?.staffContext.fullName || 'Owner',
                    actorRole: actorAccess?.staffContext.role || 'owner',
                    action: 'staff_removed',
                    targetType: 'staff',
                    targetId: del.rows[0].id,
                    summary: `Removed ${del.rows[0].full_name} from the studio team`,
                });
            }
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // GET: Studio Job Assignments List (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'assignments_list') {
            const photographerId = String(req.query.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can view all job assignments.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT a.*, s.full_name AS staff_name, s.phone_number AS staff_phone, s.role AS staff_role,
                        e.title AS event_title, e.event_date AS event_date
                 FROM public.photo_staff_assignments a
                 JOIN public.photo_staff_members s ON s.id = a.staff_id
                 LEFT JOIN public.photo_events e ON e.id = a.event_id
                 WHERE a.photographer_id = $1
                 ORDER BY CASE WHEN a.status IN ('assigned','accepted','checked_in') THEN 0 ELSE 1 END,
                          COALESCE(a.shoot_date, a.created_at) ASC
                 LIMIT 200`,
                [photographerId]
            );
            return res.status(200).json({ assignments: rows });
        }

        // -------------------------------------------------------------------
        // GET: Signed-in Staff Member's Own Assignments
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'my_assignments') {
            const userId = getCallerUserId(req);
            if (!userId) return res.status(200).json({ assignments: [] });
            const access = await resolveStudioAccess(pool, userId);
            if (!access || !access.staffContext.staffId) {
                return res.status(200).json({ assignments: [] });
            }

            const { rows } = await pool.query(
                `SELECT a.*, s.full_name AS staff_name, s.phone_number AS staff_phone, s.role AS staff_role,
                        e.title AS event_title, e.event_date AS event_date
                 FROM public.photo_staff_assignments a
                 JOIN public.photo_staff_members s ON s.id = a.staff_id
                 LEFT JOIN public.photo_events e ON e.id = a.event_id
                 WHERE a.staff_id = $1 AND a.status <> 'cancelled'
                 ORDER BY CASE WHEN a.status IN ('assigned','accepted','checked_in') THEN 0 ELSE 1 END,
                          COALESCE(a.shoot_date, a.created_at) ASC
                 LIMIT 50`,
                [access.staffContext.staffId]
            );
            return res.status(200).json({ assignments: rows });
        }

        // -------------------------------------------------------------------
        // POST: Create Job Assignment + Auto-SMS Dispatch (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'assignment_create') {
            const {
                photographerId,
                staffId,
                eventId,
                title,
                jobRole = 'Lead Shooter',
                shootDate,
                venue,
                notes,
                payAmount,
                sendSms = true,
                grantEventAccess = true,
            } = req.body || {};
            const callerId = getCallerUserId(req);

            if (!photographerId || !staffId || !String(title || '').trim()) {
                return res.status(400).json({ error: 'Staff member and job title are required.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can assign jobs.' });
                }
            }

            const staffRes = await pool.query(
                `SELECT * FROM public.photo_staff_members WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [staffId, photographerId]
            );
            const staffMember = staffRes.rows[0];
            if (!staffMember) return res.status(404).json({ error: 'Staff member not found.' });

            const phRes = await pool.query(
                `SELECT id, display_name, business_name FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                [photographerId]
            );
            const ph = phRes.rows[0];

            const cleanEventId = eventId && /^[0-9a-f-]{32,36}$/i.test(String(eventId)) ? String(eventId) : null;
            const parsedDate = shootDate ? new Date(shootDate) : null;
            const validDateIso = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
            const defaultPay = staffMember.pay_model === 'per_shoot' ? Number(staffMember.pay_rate || 0) : 0;
            const cleanPayAmount = payAmount !== undefined && payAmount !== null && payAmount !== '' && !isNaN(Number(payAmount)) && Number(payAmount) >= 0
                ? Math.round(Number(payAmount) * 100) / 100
                : defaultPay;

            const { rows } = await pool.query(
                `INSERT INTO public.photo_staff_assignments
                    (photographer_id, staff_id, event_id, title, job_role, shoot_date, venue, notes, pay_amount, status, assigned_by_user_id)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'assigned',$10)
                 RETURNING *`,
                [
                    photographerId,
                    staffId,
                    cleanEventId,
                    String(title).trim().slice(0, 175),
                    String(jobRole || 'Lead Shooter').trim().slice(0, 58),
                    validDateIso,
                    venue ? String(venue).trim().slice(0, 175) : null,
                    notes ? String(notes).trim().slice(0, 1000) : null,
                    cleanPayAmount,
                    callerId || null,
                ]
            );
            const assignment = rows[0];

            // Automatically append eventId to member's assigned_event_ids so scoped staff can open it
            if (cleanEventId && grantEventAccess) {
                await pool.query(
                    `UPDATE public.photo_staff_members
                     SET assigned_event_ids = CASE
                         WHEN $2::uuid = ANY(assigned_event_ids) THEN assigned_event_ids
                         ELSE array_append(assigned_event_ids, $2::uuid)
                     END,
                     updated_at = NOW()
                     WHERE id = $1`,
                    [staffId, cleanEventId]
                ).catch(() => {});
            }

            let smsSent = false;
            if (sendSms && staffMember.phone_number) {
                const mobile = normalizeKePhone(String(staffMember.phone_number));
                if (mobile) {
                    const studioName = ph?.business_name || ph?.display_name || 'Studio';
                    const datePart = validDateIso
                        ? ` on ${new Date(validDateIso).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}`
                        : '';
                    const venuePart = venue ? ` @ ${String(venue).trim()}` : '';
                    const smsMsg = `${studioName} Job Dispatch: Hi ${staffMember.full_name}, you are assigned as ${assignment.job_role} for "${assignment.title}"${datePart}${venuePart}. Check your EduAI Photos portal to accept.`;
                    const gw = await sendViaSmsGateway(pool, mobile, smsMsg);
                    smsSent = gw.ok;
                    if (smsSent) {
                        await pool.query(
                            `UPDATE public.photo_staff_assignments SET sms_sent = TRUE WHERE id = $1`,
                            [assignment.id]
                        ).catch(() => {});
                        assignment.sms_sent = true;
                    }
                }
            }

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || ph?.business_name || ph?.display_name || 'Owner',
                actorRole: actorAccess?.staffContext.role || 'owner',
                action: 'assignment_created',
                targetType: 'assignment',
                targetId: assignment.id,
                summary: `Assigned ${staffMember.full_name} as ${assignment.job_role} for "${assignment.title}"${smsSent ? ' (SMS sent)' : ''}`,
                metadata: { staffId, eventId: cleanEventId, jobRole: assignment.job_role, smsSent },
            });

            return res.status(200).json({
                ok: true,
                assignment: {
                    ...assignment,
                    staff_name: staffMember.full_name,
                    staff_phone: staffMember.phone_number,
                    staff_role: staffMember.role,
                },
                smsSent,
            });
        }

        // -------------------------------------------------------------------
        // POST: Update Assignment Status (Owner/Manager OR Assigned Staff)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'assignment_status') {
            const { assignmentId, photographerId, status } = req.body || {};
            const callerId = getCallerUserId(req);
            const allowedStatuses = ['assigned', 'accepted', 'checked_in', 'completed', 'cancelled'];
            if (!assignmentId || !allowedStatuses.includes(String(status))) {
                return res.status(400).json({ error: 'Valid assignmentId and status are required.' });
            }

            const existingRes = await pool.query(
                `SELECT a.*, s.full_name AS staff_name
                 FROM public.photo_staff_assignments a
                 JOIN public.photo_staff_members s ON s.id = a.staff_id
                 WHERE a.id = $1 LIMIT 1`,
                [assignmentId]
            );
            const existing = existingRes.rows[0];
            if (!existing) return res.status(404).json({ error: 'Assignment not found.' });
            if (photographerId && existing.photographer_id !== photographerId) {
                return res.status(403).json({ error: 'Assignment does not belong to this studio.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                const isManagerOrOwner = Boolean(
                    actorAccess && actorAccess.photographer.id === existing.photographer_id && actorAccess.staffContext.canManageTeam
                );
                const isAssignee = Boolean(
                    actorAccess && actorAccess.staffContext.staffId && actorAccess.staffContext.staffId === existing.staff_id
                );
                if (!isManagerOrOwner && !isAssignee) {
                    return res.status(403).json({ error: 'You do not have permission to update this assignment.' });
                }
                if (!isManagerOrOwner && status === 'cancelled') {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can cancel assignments.' });
                }
            }

            const { rows } = await pool.query(
                `UPDATE public.photo_staff_assignments
                 SET status = $2, updated_at = NOW()
                 WHERE id = $1
                 RETURNING *`,
                [assignmentId, status]
            );

            // Auto-accrue pending payout when a paid job is marked completed
            let accruedPayout: any = null;
            const agreedPay = Number(existing.pay_amount || 0);
            if (status === 'completed' && agreedPay > 0) {
                const staffPhoneRes = await pool.query(
                    `SELECT phone_number, mpesa_phone FROM public.photo_staff_members WHERE id = $1 LIMIT 1`,
                    [existing.staff_id]
                );
                const payPhone = staffPhoneRes.rows[0]?.mpesa_phone || staffPhoneRes.rows[0]?.phone_number || null;
                const pIns = await pool.query(
                    `INSERT INTO public.photo_staff_payouts
                        (photographer_id, staff_id, assignment_id, entry_type, description, amount_kes, status, mpesa_phone, created_by_user_id)
                     VALUES ($1,$2,$3,'gig_fee',$4,$5,'pending',$6,$7)
                     ON CONFLICT DO NOTHING
                     RETURNING *`,
                    [
                        existing.photographer_id,
                        existing.staff_id,
                        existing.id,
                        `${existing.job_role}: ${existing.title}`.slice(0, 235),
                        agreedPay,
                        payPhone,
                        callerId || null,
                    ]
                ).catch(() => ({ rows: [] }));
                accruedPayout = pIns.rows[0] || null;
            }

            await logStudioActivity(pool, {
                photographerId: existing.photographer_id,
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || existing.staff_name || 'Studio',
                actorRole: actorAccess?.staffContext.role || 'staff',
                action: 'assignment_status',
                targetType: 'assignment',
                targetId: existing.id,
                summary: `Marked "${existing.title}" (${existing.staff_name}) as ${String(status).replace('_', ' ')}${accruedPayout ? ` (accrued KES ${agreedPay.toLocaleString()})` : ''}`,
                metadata: { previousStatus: existing.status, newStatus: status, accruedPayoutId: accruedPayout?.id || null },
            });

            return res.status(200).json({ ok: true, assignment: rows[0], accruedPayout });
        }

        // -------------------------------------------------------------------
        // POST: Delete Assignment (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'assignment_delete') {
            const { assignmentId, photographerId } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!assignmentId || !photographerId) {
                return res.status(400).json({ error: 'assignmentId and photographerId are required.' });
            }

            let actorAccess: Awaited<ReturnType<typeof resolveStudioAccess>> = null;
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                actorAccess = await resolveStudioAccess(pool, callerId);
                if (!actorAccess || actorAccess.photographer.id !== photographerId || !actorAccess.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can delete assignments.' });
                }
            }

            const del = await pool.query(
                `DELETE FROM public.photo_staff_assignments WHERE id = $1 AND photographer_id = $2 RETURNING id, title`,
                [assignmentId, photographerId]
            );
            if (del.rows[0]) {
                await logStudioActivity(pool, {
                    photographerId,
                    actorUserId: callerId || null,
                    actorStaffId: actorAccess?.staffContext.staffId || null,
                    actorName: actorAccess?.staffContext.fullName || 'Owner',
                    actorRole: actorAccess?.staffContext.role || 'owner',
                    action: 'assignment_deleted',
                    targetType: 'assignment',
                    targetId: del.rows[0].id,
                    summary: `Deleted job assignment "${del.rows[0].title}"`,
                });
            }
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // GET: Studio Activity Audit Log (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'activity_log') {
            const photographerId = String(req.query.photographerId || '').trim();
            const limit = Math.min(200, Math.max(10, Number(req.query.limit || 60)));
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            const callerId = getCallerUserId(req);
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });
            if (callerId) {
                const access = await resolveStudioAccess(pool, callerId);
                if (!access || access.photographer.id !== photographerId || !access.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can view the activity audit log.' });
                }
            }

            const { rows } = await pool.query(
                `SELECT id, photographer_id, actor_user_id, actor_staff_id, actor_name, actor_role,
                        action, target_type, target_id, summary, metadata, created_at
                 FROM public.photo_staff_activity_log
                 WHERE photographer_id = $1
                 ORDER BY created_at DESC
                 LIMIT $2`,
                [photographerId, limit]
            );
            return res.status(200).json({ logs: rows });
        }

        // -------------------------------------------------------------------
        // GET: Studio Staff Payouts Ledger (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'payouts_list') {
            const photographerId = String(req.query.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can view staff payroll.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT p.*, s.full_name AS staff_name, s.role AS staff_role,
                        COALESCE(p.mpesa_phone, s.mpesa_phone, s.phone_number) AS resolved_phone
                 FROM public.photo_staff_payouts p
                 JOIN public.photo_staff_members s ON s.id = p.staff_id
                 WHERE p.photographer_id = $1
                 ORDER BY CASE WHEN p.status = 'pending' THEN 0 WHEN p.status = 'approved' THEN 1 ELSE 2 END,
                          p.created_at DESC
                 LIMIT 250`,
                [photographerId]
            );

            let pendingTotal = 0;
            let approvedTotal = 0;
            let paidTotal = 0;
            for (const r of rows) {
                const amt = Number(r.amount_kes || 0);
                if (r.status === 'pending') pendingTotal += amt;
                else if (r.status === 'approved') approvedTotal += amt;
                else if (r.status === 'paid') paidTotal += amt;
            }

            return res.status(200).json({
                payouts: rows,
                summary: { pendingTotal, approvedTotal, paidTotal },
            });
        }

        // -------------------------------------------------------------------
        // GET: Signed-in Staff Member's Own Earnings (never exposes studio revenue)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'my_payouts') {
            const userId = getCallerUserId(req);
            if (!userId) return res.status(200).json({ payouts: [], summary: { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 } });
            const access = await resolveStudioAccess(pool, userId);
            if (!access || !access.staffContext.staffId) {
                return res.status(200).json({ payouts: [], summary: { pendingTotal: 0, approvedTotal: 0, paidTotal: 0 } });
            }

            const { rows } = await pool.query(
                `SELECT p.*, s.full_name AS staff_name, s.role AS staff_role,
                        COALESCE(p.mpesa_phone, s.mpesa_phone, s.phone_number) AS resolved_phone
                 FROM public.photo_staff_payouts p
                 JOIN public.photo_staff_members s ON s.id = p.staff_id
                 WHERE p.staff_id = $1 AND p.status <> 'cancelled'
                 ORDER BY p.created_at DESC
                 LIMIT 100`,
                [access.staffContext.staffId]
            );

            let pendingTotal = 0;
            let approvedTotal = 0;
            let paidTotal = 0;
            for (const r of rows) {
                const amt = Number(r.amount_kes || 0);
                if (r.status === 'pending') pendingTotal += amt;
                else if (r.status === 'approved') approvedTotal += amt;
                else if (r.status === 'paid') paidTotal += amt;
            }

            return res.status(200).json({
                payouts: rows,
                summary: { pendingTotal, approvedTotal, paidTotal },
            });
        }

        // -------------------------------------------------------------------
        // POST: Log a Staff Earning / Commission / Retainer (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'payout_create') {
            const { photographerId, staffId, entryType = 'gig_fee', description, amountKes, autoApprove = false } = req.body || {};
            const callerId = getCallerUserId(req);
            const gate = await requireStudioAccess(pool, callerId, photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can log staff earnings.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const amt = Math.round(Number(amountKes || 0) * 100) / 100;
            if (!staffId || !String(description || '').trim() || !(amt > 0)) {
                return res.status(400).json({ error: 'Staff member, description, and positive KES amount are required.' });
            }

            const staffRes = await pool.query(
                `SELECT id, full_name, phone_number, mpesa_phone, role FROM public.photo_staff_members WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [staffId, photographerId]
            );
            const staffMember = staffRes.rows[0];
            if (!staffMember) return res.status(404).json({ error: 'Staff member not found.' });

            const validType = ['gig_fee', 'edit_fee', 'commission', 'retainer', 'bonus', 'adjustment'].includes(String(entryType))
                ? String(entryType)
                : 'gig_fee';
            const initialStatus = autoApprove ? 'approved' : 'pending';

            const { rows } = await pool.query(
                `INSERT INTO public.photo_staff_payouts
                    (photographer_id, staff_id, entry_type, description, amount_kes, status, mpesa_phone, created_by_user_id)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                 RETURNING *`,
                [
                    photographerId,
                    staffId,
                    validType,
                    String(description).trim().slice(0, 235),
                    amt,
                    initialStatus,
                    staffMember.mpesa_phone || staffMember.phone_number || null,
                    callerId,
                ]
            );

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId,
                actorStaffId: gate.access.staffContext.staffId,
                actorName: gate.access.staffContext.fullName,
                actorRole: gate.access.staffContext.role,
                action: 'payout_logged',
                targetType: 'payout',
                targetId: rows[0].id,
                summary: `Logged KES ${amt.toLocaleString()} (${validType.replace('_', ' ')}) for ${staffMember.full_name}: ${rows[0].description}`,
                metadata: { staffId, amountKes: amt, entryType: validType },
            });

            return res.status(200).json({
                ok: true,
                payout: {
                    ...rows[0],
                    staff_name: staffMember.full_name,
                    staff_role: staffMember.role,
                    resolved_phone: staffMember.mpesa_phone || staffMember.phone_number || null,
                },
            });
        }

        // -------------------------------------------------------------------
        // POST: Approve, Mark Paid (Owner only), or Cancel Payout Entry
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'payout_status') {
            const { payoutId, photographerId, status, mpesaReference, sendSms = true } = req.body || {};
            const callerId = getCallerUserId(req);
            const allowed = ['pending', 'approved', 'paid', 'cancelled'];
            if (!payoutId || !photographerId || !allowed.includes(String(status))) {
                return res.status(400).json({ error: 'Valid payoutId, photographerId, and status are required.' });
            }

            const gate = await requireStudioAccess(pool, callerId, photographerId, sc => {
                if (status === 'paid' && !sc.isOwner && !sc.canWithdraw) {
                    return 'Only the Studio Owner can mark staff payouts as Paid.';
                }
                if (!sc.canManageTeam) {
                    return 'Only the Studio Owner or Manager can update staff payouts.';
                }
                return null;
            });
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const existingRes = await pool.query(
                `SELECT p.*, s.full_name AS staff_name, COALESCE(p.mpesa_phone, s.mpesa_phone, s.phone_number) AS pay_phone
                 FROM public.photo_staff_payouts p
                 JOIN public.photo_staff_members s ON s.id = p.staff_id
                 WHERE p.id = $1 AND p.photographer_id = $2
                 LIMIT 1`,
                [payoutId, photographerId]
            );
            const existing = existingRes.rows[0];
            if (!existing) return res.status(404).json({ error: 'Payout entry not found.' });

            const cleanRef = mpesaReference ? String(mpesaReference).trim().slice(0, 80) : null;
            const { rows } = await pool.query(
                `UPDATE public.photo_staff_payouts
                 SET status = $3,
                     mpesa_reference = COALESCE($4, mpesa_reference),
                     paid_at = CASE WHEN $3 = 'paid' THEN COALESCE(paid_at, NOW()) ELSE paid_at END,
                     updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *`,
                [payoutId, photographerId, status, cleanRef]
            );

            let smsSent = false;
            if (status === 'paid' && sendSms && existing.pay_phone) {
                const mobile = normalizeKePhone(String(existing.pay_phone));
                if (mobile) {
                    const studioName = gate.access.photographer.business_name || gate.access.photographer.display_name || 'Studio';
                    const refPart = cleanRef ? ` Ref: ${cleanRef}.` : '';
                    const msg = `${studioName} Payout: Hi ${existing.staff_name}, KES ${Number(existing.amount_kes || 0).toLocaleString()} for "${existing.description}" has been paid via M-Pesa.${refPart}`;
                    const gw = await sendViaSmsGateway(pool, mobile, msg);
                    smsSent = gw.ok;
                }
            }

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId,
                actorStaffId: gate.access.staffContext.staffId,
                actorName: gate.access.staffContext.fullName,
                actorRole: gate.access.staffContext.role,
                action: `payout_${status}`,
                targetType: 'payout',
                targetId: existing.id,
                summary: `Marked KES ${Number(existing.amount_kes || 0).toLocaleString()} payout for ${existing.staff_name} as ${status}${cleanRef ? ` (M-Pesa: ${cleanRef})` : ''}`,
                metadata: { status, mpesaReference: cleanRef, smsSent },
            });

            return res.status(200).json({ ok: true, payout: rows[0], smsSent });
        }

        // -------------------------------------------------------------------
        // GET: Production Handoff Queue (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'production_list') {
            const photographerId = String(req.query.photographerId || '').trim();
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can view the full production queue.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT j.*,
                        sh.full_name AS shooter_name,
                        ed.full_name AS editor_name,
                        pr.full_name AS print_name,
                        e.title AS event_title
                 FROM public.photo_production_jobs j
                 LEFT JOIN public.photo_staff_members sh ON sh.id = j.shooter_staff_id
                 LEFT JOIN public.photo_staff_members ed ON ed.id = j.editor_staff_id
                 LEFT JOIN public.photo_staff_members pr ON pr.id = j.print_staff_id
                 LEFT JOIN public.photo_events e ON e.id = j.event_id
                 WHERE j.photographer_id = $1
                 ORDER BY CASE WHEN j.stage = 'delivered' THEN 1 ELSE 0 END,
                          COALESCE(j.due_date, j.created_at) ASC
                 LIMIT 200`,
                [photographerId]
            );
            return res.status(200).json({ jobs: rows });
        }

        // -------------------------------------------------------------------
        // GET: Signed-in Staff Member's Production Queue Tasks
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'my_production') {
            const userId = getCallerUserId(req);
            if (!userId) return res.status(200).json({ jobs: [] });
            const access = await resolveStudioAccess(pool, userId);
            if (!access || !access.staffContext.staffId) return res.status(200).json({ jobs: [] });

            const sid = access.staffContext.staffId;
            const { rows } = await pool.query(
                `SELECT j.*,
                        sh.full_name AS shooter_name,
                        ed.full_name AS editor_name,
                        pr.full_name AS print_name,
                        e.title AS event_title
                 FROM public.photo_production_jobs j
                 LEFT JOIN public.photo_staff_members sh ON sh.id = j.shooter_staff_id
                 LEFT JOIN public.photo_staff_members ed ON ed.id = j.editor_staff_id
                 LEFT JOIN public.photo_staff_members pr ON pr.id = j.print_staff_id
                 LEFT JOIN public.photo_events e ON e.id = j.event_id
                 WHERE j.stage <> 'delivered'
                   AND (j.shooter_staff_id = $1 OR j.editor_staff_id = $1 OR j.print_staff_id = $1)
                 ORDER BY COALESCE(j.due_date, j.created_at) ASC
                 LIMIT 60`,
                [sid]
            );
            return res.status(200).json({ jobs: rows });
        }

        // -------------------------------------------------------------------
        // POST: Create Production Pipeline Job (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'production_create') {
            const {
                photographerId,
                eventId,
                title,
                stage = 'shooting',
                shooterStaffId,
                editorStaffId,
                printStaffId,
                dueDate,
                vaultFolderHint,
                notes,
            } = req.body || {};
            const callerId = getCallerUserId(req);
            const gate = await requireStudioAccess(pool, callerId, photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can create production jobs.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            if (!String(title || '').trim()) return res.status(400).json({ error: 'Job title is required.' });

            const validStages = ['shooting', 'raws_uploaded', 'editing', 'edits_ready', 'printing', 'delivered'];
            const cleanStage = validStages.includes(String(stage)) ? String(stage) : 'shooting';
            const cleanUuid = (v: any) => (v && /^[0-9a-f-]{32,36}$/i.test(String(v)) ? String(v) : null);
            const parsedDue = dueDate ? new Date(dueDate) : null;
            const validDueIso = parsedDue && !isNaN(parsedDue.getTime()) ? parsedDue.toISOString() : null;

            const { rows } = await pool.query(
                `INSERT INTO public.photo_production_jobs
                    (photographer_id, event_id, title, stage, shooter_staff_id, editor_staff_id, print_staff_id,
                     due_date, vault_folder_hint, notes, created_by_user_id)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
                 RETURNING *`,
                [
                    photographerId,
                    cleanUuid(eventId),
                    String(title).trim().slice(0, 175),
                    cleanStage,
                    cleanUuid(shooterStaffId),
                    cleanUuid(editorStaffId),
                    cleanUuid(printStaffId),
                    validDueIso,
                    vaultFolderHint ? String(vaultFolderHint).trim().slice(0, 175) : null,
                    notes ? String(notes).trim().slice(0, 1000) : null,
                    callerId,
                ]
            );

            await logStudioActivity(pool, {
                photographerId,
                actorUserId: callerId,
                actorStaffId: gate.access.staffContext.staffId,
                actorName: gate.access.staffContext.fullName,
                actorRole: gate.access.staffContext.role,
                action: 'production_created',
                targetType: 'production_job',
                targetId: rows[0].id,
                summary: `Created production pipeline job "${rows[0].title}" (stage: ${cleanStage.replace('_', ' ')})`,
            });

            return res.status(200).json({ ok: true, job: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Advance Production Stage + Auto-SMS Handoff Alert
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'production_stage') {
            const { jobId, photographerId, stage, sendHandoffSms = true } = req.body || {};
            const callerId = getCallerUserId(req);
            const validStages = ['shooting', 'raws_uploaded', 'editing', 'edits_ready', 'printing', 'delivered'];
            if (!jobId || !validStages.includes(String(stage))) {
                return res.status(400).json({ error: 'Valid jobId and stage are required.' });
            }
            if (!callerId) return res.status(401).json({ error: 'Please sign in to your studio account to continue.' });

            const existingRes = await pool.query(
                `SELECT j.*,
                        sh.full_name AS shooter_name, sh.phone_number AS shooter_phone,
                        ed.full_name AS editor_name, ed.phone_number AS editor_phone,
                        pr.full_name AS print_name, pr.phone_number AS print_phone
                 FROM public.photo_production_jobs j
                 LEFT JOIN public.photo_staff_members sh ON sh.id = j.shooter_staff_id
                 LEFT JOIN public.photo_staff_members ed ON ed.id = j.editor_staff_id
                 LEFT JOIN public.photo_staff_members pr ON pr.id = j.print_staff_id
                 WHERE j.id = $1 LIMIT 1`,
                [jobId]
            );
            const job = existingRes.rows[0];
            if (!job) return res.status(404).json({ error: 'Production job not found.' });
            if (photographerId && String(job.photographer_id) !== String(photographerId)) {
                return res.status(403).json({ error: 'Job does not belong to this studio.' });
            }

            const access = await resolveStudioAccess(pool, callerId);
            const isMgr = Boolean(access && access.photographer.id === job.photographer_id && access.staffContext.canManageTeam);
            const sid = access?.staffContext.staffId;
            const isAssigned = Boolean(sid && [job.shooter_staff_id, job.editor_staff_id, job.print_staff_id].includes(sid));
            if (!isMgr && !isAssigned) {
                return res.status(403).json({ error: 'You are not assigned to this production job.' });
            }

            const { rows } = await pool.query(
                `UPDATE public.photo_production_jobs
                 SET stage = $2,
                     completed_at = CASE WHEN $2 = 'delivered' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
                     updated_at = NOW()
                 WHERE id = $1
                 RETURNING *`,
                [jobId, stage]
            );

            // Auto-SMS handoff notification to the next person in the pipeline
            let handoffSmsSent = false;
            if (sendHandoffSms) {
                const studioName = access?.photographer?.business_name || access?.photographer?.display_name || 'Studio';
                const folderPart = job.vault_folder_hint ? ` (Folder: ${job.vault_folder_hint})` : '';
                let targetPhone: string | null = null;
                let handoffMsg = '';
                if (stage === 'raws_uploaded' && job.editor_phone) {
                    targetPhone = job.editor_phone;
                    handoffMsg = `${studioName} Handoff: Hi ${job.editor_name}, RAWs are uploaded for "${job.title}"${folderPart}. Ready for editing!`;
                } else if (stage === 'edits_ready' && job.print_phone) {
                    targetPhone = job.print_phone;
                    handoffMsg = `${studioName} Handoff: Hi ${job.print_name}, edits are ready for "${job.title}"${folderPart}. Ready for printing/dispatch!`;
                }
                if (targetPhone && handoffMsg) {
                    const mobile = normalizeKePhone(targetPhone);
                    if (mobile) {
                        const gw = await sendViaSmsGateway(pool, mobile, handoffMsg);
                        handoffSmsSent = gw.ok;
                    }
                }
            }

            await logStudioActivity(pool, {
                photographerId: job.photographer_id,
                actorUserId: callerId,
                actorStaffId: access?.staffContext.staffId || null,
                actorName: access?.staffContext.fullName || 'Studio',
                actorRole: access?.staffContext.role || 'staff',
                action: 'production_stage',
                targetType: 'production_job',
                targetId: job.id,
                summary: `Moved "${job.title}" to ${String(stage).replace('_', ' ')}${handoffSmsSent ? ' (handoff SMS sent)' : ''}`,
                metadata: { fromStage: job.stage, toStage: stage, handoffSmsSent },
            });

            return res.status(200).json({ ok: true, job: rows[0], handoffSmsSent });
        }

        // -------------------------------------------------------------------
        // POST: Delete Production Job (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'production_delete') {
            const { jobId, photographerId } = req.body || {};
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can delete production jobs.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            await pool.query(
                `DELETE FROM public.photo_production_jobs WHERE id = $1 AND photographer_id = $2`,
                [jobId, photographerId]
            );
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // GET: Staff Unavailability / Days Off
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'availability_list') {
            const photographerId = String(req.query.photographerId || '').trim();
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId);
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT u.*, s.full_name AS staff_name, s.role AS staff_role
                 FROM public.photo_staff_unavailability u
                 JOIN public.photo_staff_members s ON s.id = u.staff_id
                 WHERE u.photographer_id = $1 AND u.end_date >= CURRENT_DATE - INTERVAL '7 days'
                 ORDER BY u.start_date ASC
                 LIMIT 200`,
                [photographerId]
            );
            return res.status(200).json({ blocks: rows });
        }

        // -------------------------------------------------------------------
        // POST: Add Staff Unavailability Block (Owner/Manager OR self)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'availability_add') {
            const { photographerId, staffId, startDate, endDate, reason } = req.body || {};
            const callerId = getCallerUserId(req);
            const gate = await requireStudioAccess(pool, callerId, photographerId, sc => {
                if (sc.canManageTeam) return null;
                if (sc.staffId && sc.staffId === staffId) return null;
                return 'You can only update your own availability.';
            });
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            if (!staffId || !startDate) return res.status(400).json({ error: 'staffId and startDate are required.' });

            const cleanEnd = endDate && String(endDate) >= String(startDate) ? String(endDate) : String(startDate);
            const { rows } = await pool.query(
                `INSERT INTO public.photo_staff_unavailability
                    (photographer_id, staff_id, start_date, end_date, reason, created_by_user_id)
                 VALUES ($1,$2,$3::date,$4::date,$5,$6)
                 RETURNING *`,
                [photographerId, staffId, String(startDate).slice(0, 10), cleanEnd.slice(0, 10), reason ? String(reason).trim().slice(0, 155) : null, callerId]
            );
            return res.status(200).json({ ok: true, block: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Delete Staff Unavailability Block
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'availability_delete') {
            const { blockId, photographerId } = req.body || {};
            const callerId = getCallerUserId(req);
            const gate = await requireStudioAccess(pool, callerId, photographerId);
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const bRes = await pool.query(
                `SELECT id, staff_id FROM public.photo_staff_unavailability WHERE id = $1 AND photographer_id = $2 LIMIT 1`,
                [blockId, photographerId]
            );
            if (!bRes.rows[0]) return res.status(404).json({ error: 'Availability entry not found.' });
            if (!gate.access.staffContext.canManageTeam && gate.access.staffContext.staffId !== bRes.rows[0].staff_id) {
                return res.status(403).json({ error: 'You cannot delete another staff member’s availability.' });
            }
            await pool.query(`DELETE FROM public.photo_staff_unavailability WHERE id = $1`, [blockId]);
            return res.status(200).json({ ok: true });
        }

        // -------------------------------------------------------------------
        // GET: Staff Performance KPIs (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'staff_kpis') {
            const photographerId = String(req.query.photographerId || '').trim();
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Manager can view staff KPIs.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT
                    s.id AS staff_id,
                    s.full_name,
                    s.role,
                    s.status,
                    COALESCE(a.total_assignments, 0)::int AS total_assignments,
                    COALESCE(a.completed_assignments, 0)::int AS completed_assignments,
                    COALESCE(a.active_assignments, 0)::int AS active_assignments,
                    COALESCE(j.delivered_jobs, 0)::int AS delivered_jobs,
                    COALESCE(j.overdue_jobs, 0)::int AS overdue_jobs,
                    COALESCE(p.total_earned_kes, 0)::numeric AS total_earned_kes,
                    COALESCE(p.total_paid_kes, 0)::numeric AS total_paid_kes
                 FROM public.photo_staff_members s
                 LEFT JOIN (
                    SELECT staff_id,
                           COUNT(*) FILTER (WHERE status <> 'cancelled') AS total_assignments,
                           COUNT(*) FILTER (WHERE status = 'completed') AS completed_assignments,
                           COUNT(*) FILTER (WHERE status IN ('assigned','accepted','checked_in')) AS active_assignments
                    FROM public.photo_staff_assignments
                    WHERE photographer_id = $1
                    GROUP BY staff_id
                 ) a ON a.staff_id = s.id
                 LEFT JOIN (
                    SELECT staff_id,
                           COUNT(*) FILTER (WHERE stage = 'delivered') AS delivered_jobs,
                           COUNT(*) FILTER (WHERE stage <> 'delivered' AND due_date IS NOT NULL AND due_date < NOW()) AS overdue_jobs
                    FROM (
                        SELECT shooter_staff_id AS staff_id, stage, due_date FROM public.photo_production_jobs WHERE photographer_id = $1 AND shooter_staff_id IS NOT NULL
                        UNION ALL
                        SELECT editor_staff_id AS staff_id, stage, due_date FROM public.photo_production_jobs WHERE photographer_id = $1 AND editor_staff_id IS NOT NULL
                        UNION ALL
                        SELECT print_staff_id AS staff_id, stage, due_date FROM public.photo_production_jobs WHERE photographer_id = $1 AND print_staff_id IS NOT NULL
                    ) sub
                    GROUP BY staff_id
                 ) j ON j.staff_id = s.id
                 LEFT JOIN (
                    SELECT staff_id,
                           COALESCE(SUM(amount_kes) FILTER (WHERE status <> 'cancelled'), 0) AS total_earned_kes,
                           COALESCE(SUM(amount_kes) FILTER (WHERE status = 'paid'), 0) AS total_paid_kes
                    FROM public.photo_staff_payouts
                    WHERE photographer_id = $1
                    GROUP BY staff_id
                 ) p ON p.staff_id = s.id
                 WHERE s.photographer_id = $1
                 ORDER BY completed_assignments DESC, delivered_jobs DESC, s.full_name ASC`,
                [photographerId]
            );
            return res.status(200).json({ kpis: rows });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-team] Error:', err);
        return res.status(500).json({ error: err?.message || 'Team API error' });
    }
}
