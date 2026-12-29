import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';

let _pgPool: any = null;
let _schemaChecked = false;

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
            max: 4,
            idleTimeoutMillis: 15000,
            connectionTimeoutMillis: 8000,
        });
        return _pgPool;
    } catch (err) {
        console.warn('[api/tv-display] PG pool init failed:', err);
        return null;
    }
};

const ensureTables = async (pool: any) => {
    if (_schemaChecked) return;
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.tv_display_devices (
            device_id VARCHAR(120) PRIMARY KEY,
            pairing_code VARCHAR(16),
            pairing_expires_at TIMESTAMPTZ,
            device_token VARCHAR(120),
            institution_id VARCHAR(120),
            device_name VARCHAR(160) NOT NULL DEFAULT 'EduAI Smart TV',
            playlist JSONB NOT NULL DEFAULT '["overview","timetable","attendance","transport","notices","photos"]'::jsonb,
            dwell_seconds INTEGER NOT NULL DEFAULT 15,
            ticker_text TEXT,
            is_paired BOOLEAN NOT NULL DEFAULT FALSE,
            last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_tv_devices_code ON public.tv_display_devices (pairing_code);
        CREATE INDEX IF NOT EXISTS idx_tv_devices_inst ON public.tv_display_devices (institution_id);

        CREATE TABLE IF NOT EXISTS public.tv_display_alerts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            institution_id VARCHAR(120) NOT NULL,
            title VARCHAR(180) NOT NULL,
            message TEXT NOT NULL,
            severity VARCHAR(20) NOT NULL DEFAULT 'warning',
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            cleared_at TIMESTAMPTZ
        );
        CREATE INDEX IF NOT EXISTS idx_tv_alerts_inst ON public.tv_display_alerts (institution_id, is_active);
    `);
    _schemaChecked = true;
};

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = (len = 6) => {
    let out = '';
    for (let i = 0; i < len; i++) {
        out += PAIRING_ALPHABET[crypto.randomInt(0, PAIRING_ALPHABET.length)];
    }
    return out;
};

const DEFAULT_PLAYLIST = ['overview', 'timetable', 'attendance', 'transport', 'notices', 'photos'];

const safeQuery = async (pool: any, sql: string, params: any[] = []) => {
    try {
        const res = await pool.query(sql, params);
        return res.rows || [];
    } catch {
        return [];
    }
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) return res.status(503).json({ error: 'Database unavailable.' });

    try {
        await ensureTables(pool);
        const action = String(req.query.action || req.body?.action || '').trim();

        // ── TV requests a 6-character pairing code ──
        if (action === 'pair_request' && req.method === 'POST') {
            const deviceId = String(req.body?.deviceId || `tv_${crypto.randomBytes(8).toString('hex')}`).slice(0, 120);
            const deviceName = String(req.body?.deviceName || 'EduAI Smart TV').slice(0, 160);
            const code = makeCode(6);
            const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

            await pool.query(
                `INSERT INTO public.tv_display_devices (device_id, device_name, pairing_code, pairing_expires_at, is_paired, updated_at)
                 VALUES ($1, $2, $3, $4, FALSE, NOW())
                 ON CONFLICT (device_id) DO UPDATE SET
                    device_name = EXCLUDED.device_name,
                    pairing_code = EXCLUDED.pairing_code,
                    pairing_expires_at = EXCLUDED.pairing_expires_at,
                    is_paired = FALSE,
                    device_token = NULL,
                    updated_at = NOW()`,
                [deviceId, deviceName, code, expiresAt]
            );

            return res.status(200).json({ deviceId, code, expiresAt });
        }

        // ── TV polls pairing status ──
        if (action === 'pair_status') {
            const deviceId = String(req.query.deviceId || '').trim();
            if (!deviceId) return res.status(400).json({ error: 'deviceId is required.' });

            const rows = await safeQuery(
                pool,
                `SELECT d.*, i.name AS inst_name, i.logo_url AS inst_logo_url, i.theme_color AS inst_theme_color
                   FROM public.tv_display_devices d
                   LEFT JOIN public.institutions i ON i.id = d.institution_id
                  WHERE d.device_id = $1
                  LIMIT 1`,
                [deviceId]
            );
            const dev = rows[0];
            if (!dev || !dev.is_paired || !dev.institution_id) {
                return res.status(200).json({ paired: false });
            }

            await pool.query(`UPDATE public.tv_display_devices SET last_seen_at = NOW() WHERE device_id = $1`, [deviceId]).catch(() => {});

            return res.status(200).json({
                paired: true,
                token: dev.device_token,
                device: {
                    deviceId: dev.device_id,
                    institutionId: dev.institution_id,
                    institutionName: dev.inst_name || 'EduAI Workspace',
                    logoUrl: dev.inst_logo_url || null,
                    themeColor: dev.inst_theme_color || '#4f46e5',
                    deviceName: dev.device_name,
                    playlist: Array.isArray(dev.playlist) ? dev.playlist : DEFAULT_PLAYLIST,
                    dwellSeconds: Number(dev.dwell_seconds || 15),
                    tickerText: dev.ticker_text || null,
                    pairedAt: dev.updated_at,
                },
            });
        }

        // ── Admin approves a TV pairing code ──
        if (action === 'pair_approve' && req.method === 'POST') {
            const code = String(req.body?.code || '').trim().toUpperCase();
            const institutionId = String(req.body?.institutionId || '').trim();
            const deviceName = req.body?.deviceName ? String(req.body.deviceName).trim().slice(0, 160) : null;
            const playlist = Array.isArray(req.body?.playlist) && req.body.playlist.length > 0 ? req.body.playlist : DEFAULT_PLAYLIST;
            const dwellSeconds = Math.max(5, Math.min(120, Math.round(Number(req.body?.dwellSeconds || 15))));
            const tickerText = req.body?.tickerText ? String(req.body.tickerText).trim().slice(0, 500) : null;

            if (!code || !institutionId) {
                return res.status(400).json({ error: 'code and institutionId are required.' });
            }

            const existing = await safeQuery(
                pool,
                `SELECT * FROM public.tv_display_devices WHERE UPPER(pairing_code) = $1 LIMIT 1`,
                [code]
            );
            const dev = existing[0];
            if (!dev) return res.status(404).json({ error: 'Pairing code not found.' });
            if (dev.pairing_expires_at && new Date(dev.pairing_expires_at).getTime() < Date.now()) {
                return res.status(410).json({ error: 'Pairing code expired. Press Refresh on the TV.' });
            }

            const token = `tvt_${crypto.randomBytes(16).toString('hex')}`;
            await pool.query(
                `UPDATE public.tv_display_devices
                    SET institution_id = $2,
                        device_name = COALESCE($3, device_name),
                        playlist = $4::jsonb,
                        dwell_seconds = $5,
                        ticker_text = $6,
                        device_token = $7,
                        is_paired = TRUE,
                        pairing_code = NULL,
                        updated_at = NOW()
                  WHERE device_id = $1`,
                [dev.device_id, institutionId, deviceName, JSON.stringify(playlist), dwellSeconds, tickerText, token]
            );

            return res.status(200).json({ ok: true, deviceId: dev.device_id });
        }

        // ── Live Feed for a Paired TV ──
        if (action === 'feed') {
            const deviceId = String(req.query.deviceId || '').trim();
            const token = String(req.query.token || '').trim();
            if (!deviceId) return res.status(400).json({ error: 'deviceId is required.' });

            const devRows = await safeQuery(
                pool,
                `SELECT d.*, i.name AS inst_name, i.logo_url AS inst_logo_url, i.theme_color AS inst_theme_color
                   FROM public.tv_display_devices d
                   LEFT JOIN public.institutions i ON i.id = d.institution_id
                  WHERE d.device_id = $1 AND d.is_paired = TRUE
                  LIMIT 1`,
                [deviceId]
            );
            const dev = devRows[0];
            if (!dev || !dev.institution_id) return res.status(404).json({ error: 'Device not paired.' });
            if (dev.device_token && token && dev.device_token !== token) {
                return res.status(401).json({ error: 'Invalid device token.' });
            }

            await pool.query(`UPDATE public.tv_display_devices SET last_seen_at = NOW() WHERE device_id = $1`, [deviceId]).catch(() => {});

            const instId = String(dev.institution_id);
            const todayIso = new Date().toISOString().slice(0, 10);
            const dayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

            const [studentRows, attRows, staffRows, routeRows, noticeRows, alertRows, timetableRows, photoRows] = await Promise.all([
                safeQuery(pool, `SELECT COUNT(*)::int AS cnt FROM public.users WHERE institution_id = $1 AND role = 'student'`, [instId]),
                safeQuery(
                    pool,
                    `SELECT id, student_name, user_name, status, check_in_time, created_at
                       FROM public.student_attendances
                      WHERE institution_id = $1 AND (attendance_date::text LIKE $2 OR created_at::text LIKE $2)
                      ORDER BY created_at DESC
                      LIMIT 12`,
                    [instId, `${todayIso}%`]
                ),
                safeQuery(
                    pool,
                    `SELECT id, staff_name, user_name, check_in_time, check_out_time, status, created_at
                       FROM public.teacher_check_ins
                      WHERE institution_id = $1 AND created_at::text LIKE $2
                      ORDER BY created_at DESC
                      LIMIT 12`,
                    [instId, `${todayIso}%`]
                ),
                safeQuery(
                    pool,
                    `SELECT id, name, route_name, plate_number, vehicle_plate, status, departure_time
                       FROM public.vehicles
                      WHERE institution_id = $1
                      ORDER BY name ASC NULLS LAST
                      LIMIT 10`,
                    [instId]
                ),
                safeQuery(
                    pool,
                    `SELECT id, title, content, body, category, created_at
                       FROM public.bulletin_items
                      WHERE institution_id = $1
                      ORDER BY created_at DESC
                      LIMIT 6`,
                    [instId]
                ),
                safeQuery(
                    pool,
                    `SELECT id, title, message, severity, created_at
                       FROM public.tv_display_alerts
                      WHERE institution_id = $1 AND is_active = TRUE
                      ORDER BY created_at DESC
                      LIMIT 1`,
                    [instId]
                ),
                safeQuery(
                    pool,
                    `SELECT id, class_name, subject_name, teacher_name, room_name, start_time, end_time, day
                       FROM public.timetable_entries
                      WHERE institution_id = $1 AND LOWER(COALESCE(day, '')) = LOWER($2)
                      ORDER BY start_time ASC NULLS LAST
                      LIMIT 18`,
                    [instId, dayName]
                ),
                safeQuery(
                    pool,
                    `SELECT p.id, p.preview_url, p.thumbnail_url, p.caption, e.title AS event_title
                       FROM public.photo_marketplace_photos p
                       LEFT JOIN public.photo_marketplace_events e ON e.id = p.event_id
                      WHERE e.institution_id = $1 AND p.preview_url IS NOT NULL
                      ORDER BY p.created_at DESC
                      LIMIT 12`,
                    [instId]
                ),
            ]);

            const attendanceItems = [
                ...staffRows.map((r: any) => ({
                    id: `st_${r.id}`,
                    personName: r.staff_name || r.user_name || 'Staff Member',
                    role: 'Staff Check-In',
                    status: r.check_out_time ? 'out' : String(r.status || '').toLowerCase().includes('late') ? 'late' : 'in',
                    timeLabel: r.check_in_time || new Date(r.created_at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' }),
                })),
                ...attRows.map((r: any) => ({
                    id: `sa_${r.id}`,
                    personName: r.student_name || r.user_name || 'Student',
                    role: 'Student Gate',
                    status: String(r.status || '').toLowerCase().includes('late') ? 'late' : 'in',
                    timeLabel: r.check_in_time || new Date(r.created_at).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' }),
                })),
            ].slice(0, 10);

            const notices = noticeRows.map((n: any) => ({
                id: String(n.id),
                title: String(n.title || 'Announcement'),
                body: String(n.content || n.body || ''),
                category: n.category || 'Notice',
                dateLabel: n.created_at ? new Date(n.created_at).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' }) : '',
            }));

            const activeAlert = alertRows[0]
                ? {
                    id: String(alertRows[0].id),
                    title: String(alertRows[0].title),
                    message: String(alertRows[0].message),
                    severity: alertRows[0].severity || 'warning',
                    createdAt: alertRows[0].created_at,
                }
                : null;

            return res.status(200).json({
                institutionName: dev.inst_name || 'EduAI Workspace',
                logoUrl: dev.inst_logo_url || null,
                themeColor: dev.inst_theme_color || '#4f46e5',
                tickerText:
                    dev.ticker_text ||
                    (notices.length > 0 ? notices.map((n: any) => n.title).join('  •  ') : `Welcome to ${dev.inst_name || 'EduAI Smart TV'}`),
                updatedAt: new Date().toISOString(),
                playlist: Array.isArray(dev.playlist) ? dev.playlist : DEFAULT_PLAYLIST,
                dwellSeconds: Number(dev.dwell_seconds || 15),
                stats: {
                    activeStudents: Number(studentRows[0]?.cnt || 0),
                    presentToday: attRows.length,
                    staffCheckedIn: staffRows.length,
                    activeRoutes: routeRows.length,
                },
                timetable: timetableRows.map((t: any) => ({
                    id: String(t.id),
                    className: String(t.class_name || 'Class'),
                    subject: String(t.subject_name || 'Lesson'),
                    teacher: t.teacher_name || undefined,
                    room: t.room_name || undefined,
                    startTime: String(t.start_time || '').slice(0, 5),
                    endTime: String(t.end_time || '').slice(0, 5),
                })),
                attendance: attendanceItems,
                transport: routeRows.map((v: any) => ({
                    id: String(v.id),
                    routeName: String(v.route_name || v.name || 'School Route'),
                    vehicle: v.plate_number || v.vehicle_plate || undefined,
                    departure: v.departure_time || undefined,
                    status: String(v.status || '').toLowerCase().includes('maint') ? 'delayed' : 'on_time',
                })),
                notices,
                photos: photoRows.map((p: any) => ({
                    id: String(p.id),
                    url: p.preview_url || p.thumbnail_url,
                    caption: p.caption || undefined,
                    eventName: p.event_title || undefined,
                })),
                alert: activeAlert,
            });
        }

        // ── Push / Clear Emergency Alert ──
        if (action === 'alert_broadcast' && req.method === 'POST') {
            const { institutionId, title, message, severity = 'critical' } = req.body || {};
            if (!institutionId || !title || !message) {
                return res.status(400).json({ error: 'institutionId, title, and message are required.' });
            }
            await pool.query(`UPDATE public.tv_display_alerts SET is_active = FALSE, cleared_at = NOW() WHERE institution_id = $1 AND is_active = TRUE`, [institutionId]);
            const r = await pool.query(
                `INSERT INTO public.tv_display_alerts (institution_id, title, message, severity, is_active)
                 VALUES ($1, $2, $3, $4, TRUE)
                 RETURNING *`,
                [institutionId, String(title).slice(0, 180), String(message), ['info', 'warning', 'critical'].includes(severity) ? severity : 'critical']
            );
            return res.status(200).json({ alert: r.rows[0] });
        }

        if (action === 'alert_clear' && req.method === 'POST') {
            const { institutionId } = req.body || {};
            if (!institutionId) return res.status(400).json({ error: 'institutionId is required.' });
            await pool.query(`UPDATE public.tv_display_alerts SET is_active = FALSE, cleared_at = NOW() WHERE institution_id = $1 AND is_active = TRUE`, [institutionId]);
            return res.status(200).json({ ok: true });
        }

        // ── Manage Paired TVs ──
        if (action === 'devices') {
            const institutionId = String(req.query.institutionId || '').trim();
            if (!institutionId) return res.status(400).json({ error: 'institutionId is required.' });
            const rows = await safeQuery(
                pool,
                `SELECT device_id, device_name, playlist, dwell_seconds, ticker_text, last_seen_at, created_at
                   FROM public.tv_display_devices
                  WHERE institution_id = $1 AND is_paired = TRUE
                  ORDER BY last_seen_at DESC`,
                [institutionId]
            );
            return res.status(200).json({ devices: rows });
        }

        if (action === 'device_update' && req.method === 'POST') {
            const { deviceId, institutionId, deviceName, playlist, dwellSeconds, tickerText } = req.body || {};
            if (!deviceId || !institutionId) return res.status(400).json({ error: 'deviceId and institutionId are required.' });
            await pool.query(
                `UPDATE public.tv_display_devices
                    SET device_name = COALESCE($3, device_name),
                        playlist = COALESCE($4::jsonb, playlist),
                        dwell_seconds = COALESCE($5, dwell_seconds),
                        ticker_text = COALESCE($6, ticker_text),
                        updated_at = NOW()
                  WHERE device_id = $1 AND institution_id = $2`,
                [
                    deviceId,
                    institutionId,
                    deviceName ? String(deviceName).slice(0, 160) : null,
                    Array.isArray(playlist) ? JSON.stringify(playlist) : null,
                    dwellSeconds != null ? Math.max(5, Math.min(120, Math.round(Number(dwellSeconds)))) : null,
                    tickerText !== undefined ? String(tickerText || '').slice(0, 500) : null,
                ]
            );
            return res.status(200).json({ ok: true });
        }

        if (action === 'device_delete' && req.method === 'POST') {
            const { deviceId, institutionId } = req.body || {};
            if (!deviceId || !institutionId) return res.status(400).json({ error: 'deviceId and institutionId are required.' });
            await pool.query(`DELETE FROM public.tv_display_devices WHERE device_id = $1 AND institution_id = $2`, [deviceId, institutionId]);
            return res.status(200).json({ ok: true });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/tv-display] error:', err);
        return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
    }
}
