import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import {
    ASSIGNABLE_STAFF_ROLES,
    STUDIO_ROLES,
    ensurePhotoTeamTables,
    resolveStudioAccess,
    type StudioRole,
} from './_photoTeamAuth';
import { normalizeKePhone, sendViaSmsGateway } from './_photoSmsHelper';
import { verifySessionToken } from './_sessionAuth';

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

const getCallerUserId = (req: VercelRequest): string => {
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) {
        try {
            const claims: any = verifySessionToken(auth.slice(7).trim());
            if (claims?.userId || claims?.sub) return String(claims.userId || claims.sub);
        } catch {
            // fall through to explicit userId param
        }
    }
    return String(req.query.userId || req.body?.userId || '').trim();
};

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
            const userId = getCallerUserId(req);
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

            const { rows: members } = await pool.query(
                `SELECT id, photographer_id, user_id, full_name, phone_number, email, role, status,
                        invite_token, assigned_event_ids, invited_at, accepted_at, updated_at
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
            } = req.body || {};
            const callerId = getCallerUserId(req);

            if (!photographerId || !String(fullName || '').trim() || !String(phoneNumber || '').trim()) {
                return res.status(400).json({ error: 'Name and phone number are required.' });
            }
            const cleanRole = (ASSIGNABLE_STAFF_ROLES.includes(role) ? role : 'shooter') as StudioRole;

            if (callerId) {
                const access = await resolveStudioAccess(pool, callerId);
                if (!access || access.photographer.id !== photographerId || !access.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can invite team members.' });
                }
                if (!access.staffContext.isOwner && cleanRole === 'manager') {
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
                    (photographer_id, full_name, phone_number, email, role, status, invite_token, invited_by_user_id)
                 VALUES ($1,$2,$3,$4,$5,'invited',$6,$7)
                 RETURNING *`,
                [
                    photographerId,
                    String(fullName).trim().slice(0, 150),
                    String(phoneNumber).trim().slice(0, 30),
                    email ? String(email).trim().slice(0, 150) : null,
                    cleanRole,
                    inviteToken,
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
            return res.status(200).json({
                ok: true,
                member: upd.rows[0],
                staffContext: access?.staffContext || null,
            });
        }

        // -------------------------------------------------------------------
        // POST: Update member role / status (Owner or Manager)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'update_member') {
            const { memberId, photographerId, role, status } = req.body || {};
            const callerId = getCallerUserId(req);
            if (!memberId || !photographerId) {
                return res.status(400).json({ error: 'memberId and photographerId are required.' });
            }

            if (callerId) {
                const access = await resolveStudioAccess(pool, callerId);
                if (!access || access.photographer.id !== photographerId || !access.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can update team roles.' });
                }
                if (!access.staffContext.isOwner && role === 'manager') {
                    return res.status(403).json({ error: 'Only the Studio Owner can appoint a Manager.' });
                }
            }

            const validRole = role && ASSIGNABLE_STAFF_ROLES.includes(role) ? role : null;
            const validStatus = status && ['invited', 'active', 'suspended'].includes(status) ? status : null;

            const { rows } = await pool.query(
                `UPDATE public.photo_staff_members
                 SET role = COALESCE($3, role),
                     status = COALESCE($4, status),
                     updated_at = NOW()
                 WHERE id = $1 AND photographer_id = $2
                 RETURNING *`,
                [memberId, photographerId, validRole, validStatus]
            );
            if (!rows[0]) return res.status(404).json({ error: 'Team member not found.' });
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

            if (callerId) {
                const access = await resolveStudioAccess(pool, callerId);
                if (!access || access.photographer.id !== photographerId || !access.staffContext.canManageTeam) {
                    return res.status(403).json({ error: 'Only the Studio Owner or Manager can remove team members.' });
                }
            }

            await pool.query(
                `DELETE FROM public.photo_staff_members WHERE id = $1 AND photographer_id = $2`,
                [memberId, photographerId]
            );
            return res.status(200).json({ ok: true });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-team] Error:', err);
        return res.status(500).json({ error: err?.message || 'Team API error' });
    }
}
