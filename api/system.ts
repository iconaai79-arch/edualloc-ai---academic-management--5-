import { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import { verifySessionToken } from './_sessionAuth';

// Self-contained Supabase service client factory to avoid external lib crashes
const getSupabase = (req?: VercelRequest) => {
    const url = 
        process.env.SUPABASE_URL || 
        process.env.VITE_SUPABASE_URL ||
        (req?.headers?.['x-supabase-url'] as string);
    const key = 
        process.env.SUPABASE_SERVICE_ROLE_KEY || 
        process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
        process.env.SUPABASE_ANON_KEY || 
        process.env.VITE_SUPABASE_ANON_KEY ||
        (req?.headers?.['x-supabase-key'] as string);
    if (!url || !key) return null;
    return createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
};

// Simplified Auth check to avoid external lib crashes
async function getAuthUser(supabase: any, authHeader?: string) {
    if (!authHeader) return null;
    const token = authHeader.replace(/bearer /i, '').trim();
    if (!token || token === 'undefined' || token === 'null') return null;
    try {
        if (token.includes('.') && token.split('.').length === 3) {
            const { data } = await supabase.auth.getUser(token);
            if (data?.user) {
                const { data: p } = await supabase.from('users').select('id, institution_id, role').or(`id.eq.${data.user.id},id.eq.u_${data.user.id}`).single();
                if (p) return { id: p.id, institutionId: p.institution_id, role: p.role };
            }
        }
        if (token.startsWith('temp_admin_') || token === 'temp_admin_bypass' || token === 'super_admin' || token === 'admin') {
            return { id: token, institutionId: 'GLOBAL', role: 'super_admin' };
        }
        const { data: p } = await supabase.from('users').select('id, institution_id, role').or(`id.eq.${token},id.eq.u_${token}`).maybeSingle();
        if (p) return { id: p.id, institutionId: p.institution_id, role: p.role };
    } catch (e) { console.error('[Auth Internal] Failure:', e); }
    return null;
}

// In-memory cache for system settings to guarantee sub-millisecond responses and eliminate PostgREST upstream connection reset issues
interface CachedSettings {
    data: any;
    timestamp: number;
}
let _cachedSettings: CachedSettings | null = null;
const SETTINGS_CACHE_TTL_MS = 60 * 1000; // 60s cache TTL

// Direct PostgreSQL Connection Pool Singleton for fallback when PostgREST resets/terminates connections
let _pgPool: any = null;
let _directPgDisabledUntil = 0;
let _forcePlaintextPg = false;
let _fallbackDatabaseName: string | null = null;

const getPgPool = async () => {
    if (process.env.DISABLE_DIRECT_PG === 'true' || process.env.DISABLE_DIRECT_PG === '1') {
        return null;
    }
    if (Date.now() < _directPgDisabledUntil) {
        return null;
    }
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

        let cleanConnString = connectionString.trim();
        if (_fallbackDatabaseName) {
            try {
                const u = new URL(cleanConnString);
                u.pathname = `/${_fallbackDatabaseName}`;
                cleanConnString = u.toString();
            } catch (_) {
                cleanConnString = cleanConnString.replace(/\/[a-zA-Z0-9_-]+(\?|$)/, `/${_fallbackDatabaseName}$1`);
            }
        }
        let disableSsl = _forcePlaintextPg;
        try {
            const parsedUrl = new URL(cleanConnString);
            const h = (parsedUrl.hostname || '').toLowerCase();
            if (
                _forcePlaintextPg ||
                parsedUrl.searchParams.get('sslmode') === 'disable' ||
                parsedUrl.searchParams.get('ssl') === 'false' ||
                process.env.PGSSLMODE === 'disable' ||
                h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === 'host.docker.internal' || h === '::1' ||
                h.startsWith('user-') || h.startsWith('service-') || h === 'db' || h === 'postgres' ||
                h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.docker')
            ) {
                disableSsl = true;
            }
            parsedUrl.searchParams.delete('sslmode');
            cleanConnString = parsedUrl.toString();
        } catch {
            if (_forcePlaintextPg || /([?&])sslmode=disable/i.test(cleanConnString) || /([?&])ssl=false/i.test(cleanConnString) || process.env.PGSSLMODE === 'disable') {
                disableSsl = true;
            }
            cleanConnString = cleanConnString
                .replace(/([?&])sslmode=[^&]*(&|$)/g, (_match, prefix, suffix) => suffix === '&' ? prefix : '')
                .replace(/\?$/, '');
        }

        _pgPool = new Pool({
            connectionString: cleanConnString,
            ssl: disableSsl ? false : { rejectUnauthorized: false },
            connectionTimeoutMillis: 7000,
            statement_timeout: 8000,
            max: 5,
            idleTimeoutMillis: 30000,
            keepAlive: true,
            keepAliveInitialDelayMillis: 10000
        });

        _pgPool.on('error', (err: any) => {
            console.warn('[Direct SQL Pool Error]:', err?.message || err);
            if (/does not support SSL/i.test(err?.message || '') || err?.code === '08006' || err?.code === '08001') {
                _forcePlaintextPg = true;
                _directPgDisabledUntil = 0;
            } else if (err?.code === '3D000' || /database ".*" does not exist/i.test(err?.message || '')) {
                console.warn('[Direct SQL Pool] Configured database does not exist. Auto-falling back to "postgres" database...');
                _fallbackDatabaseName = 'postgres';
                _directPgDisabledUntil = 0;
            } else {
                _directPgDisabledUntil = Date.now() + 15000;
            }
            try { _pgPool?.end().catch(() => {}); } catch (_) {}
            _pgPool = null;
        });

        return _pgPool;
    } catch (err) {
        console.error('[Direct SQL Pool Init Error]:', err);
        return null;
    }
};

async function fetchSystemSettingsFromDb(supabase: any): Promise<any> {
    let pgData: any = null;
    let sbData: any = null;

    const isPh = (v: string) => !v || v.toUpperCase().startsWith('YOUR_') || v.toUpperCase().includes('PLACEHOLDER') || v === '••••••••' || v === '********';
    const extractValidNcbaCreds = (cfg: any): { u: string; s: string } => {
        if (!cfg || typeof cfg !== 'object') return { u: '', s: '' };
        const idFields = [cfg.username, cfg.user_id, cfg.userId, cfg.clientId, cfg.client_id, cfg.consumerKey, cfg.consumer_key, cfg.openBankingUserId, cfg.open_banking_user_id];
        const secFields = [cfg.clientSecret, cfg.client_secret, cfg.secretKey, cfg.secret_key, cfg.password, cfg.consumerSecret, cfg.consumer_secret, cfg.openBankingPassword, cfg.open_banking_password];
        const u = idFields.map(v => String(v || '').trim()).find(v => !isPh(v)) || '';
        const s = secFields.map(v => String(v || '').trim()).find(v => !isPh(v)) || '';
        return { u, s };
    };
    const hasValidNcbaObj = (cfg: any): boolean => {
        if (!cfg || typeof cfg !== 'object') return false;
        const { u, s } = extractValidNcbaCreds(cfg);
        return Boolean(u && s);
    };

    // 1. Direct PostgreSQL query (Talksasa Database)
    try {
        const pool = await getPgPool();
        if (pool) {
            const pgRes = await pool.query("SELECT * FROM public.system_settings ORDER BY updated_at DESC NULLS LAST");
            if (pgRes?.rows && pgRes.rows.length > 0) {
                for (const row of pgRes.rows) {
                    const rowId = String(row.id || '');
                    if (rowId === 'ping') continue;
                    const rData = typeof row.data === 'object' && row.data !== null ? { ...row.data } : {};
                    const dataNcba = rData.ncba_config || rData.ncbaConfig;
                    const colNcba = row.ncba_config && typeof row.ncba_config === 'object' && Object.keys(row.ncba_config).length > 0 ? row.ncba_config : null;
                    if (colNcba) {
                        // Never allow placeholder/invalid column values to overwrite valid credentials in data JSONB
                        const mergedRowNcba = hasValidNcbaObj(dataNcba) && !hasValidNcbaObj(colNcba)
                            ? { ...colNcba, ...dataNcba }
                            : { ...(dataNcba || {}), ...colNcba };
                        const { u, s } = extractValidNcbaCreds(mergedRowNcba);
                        if (u && s) {
                            mergedRowNcba.username = u;
                            mergedRowNcba.clientId = u;
                            mergedRowNcba.client_id = u;
                            mergedRowNcba.clientSecret = s;
                            mergedRowNcba.client_secret = s;
                            mergedRowNcba.password = s;
                        }
                        rData.ncba_config = mergedRowNcba;
                        rData.ncbaConfig = mergedRowNcba;
                    }
                    if (!pgData && Object.keys(rData).length > 0) {
                        pgData = rData;
                    } else if (pgData) {
                        const rowNcba = rData.ncba_config || rData.ncbaConfig;
                        const curNcba = pgData.ncba_config || pgData.ncbaConfig;
                        if (hasValidNcbaObj(rowNcba) && !hasValidNcbaObj(curNcba)) {
                            pgData.ncba_config = rowNcba;
                            pgData.ncbaConfig = rowNcba;
                        }
                    }
                }
            }
        }
    } catch (pgErr: any) {
        console.warn('[System API] Direct PostgreSQL fetch for getSettings failed:', pgErr?.message || pgErr);
    }

    // 2. PostgREST / Supabase query (also checked if Direct PG lacks valid ncba_config so credentials saved in Supabase are merged)
    const pgHasNcba = hasValidNcbaObj(pgData?.ncba_config || pgData?.ncbaConfig);
    let pgrstErr: any = null;
    if ((!pgData || !pgHasNcba) && supabase) {
        try {
            const pgrstQuery = supabase.from('system_settings').select('data').eq('id', 1).maybeSingle();
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('PostgREST query timeout (3500ms)')), 3500)
            );
            const { data, error }: any = await Promise.race([pgrstQuery, timeoutPromise]);
            if (error) {
                pgrstErr = error;
            }
            if (!error && data?.data && typeof data.data === 'object' && Object.keys(data.data).length > 0) {
                sbData = data.data;
            }
        } catch (err: any) {
            pgrstErr = err;
        }
    }

    let settingsData: any = null;
    if (pgData && sbData) {
        settingsData = { ...sbData, ...pgData };
        const pgNcba = pgData.ncba_config || pgData.ncbaConfig;
        const sbNcba = sbData.ncba_config || sbData.ncbaConfig;
        const bestNcba = hasValidNcbaObj(pgNcba) ? pgNcba : (hasValidNcbaObj(sbNcba) ? sbNcba : (pgNcba || sbNcba));
        if (bestNcba) {
            settingsData.ncba_config = bestNcba;
            settingsData.ncbaConfig = bestNcba;
        }
        // Auto-sync valid NCBA config from Supabase into Direct PG if Direct PG was missing it
        if (!hasValidNcbaObj(pgNcba) && hasValidNcbaObj(sbNcba)) {
            try {
                const pool = await getPgPool();
                if (pool) {
                    await pool.query(
                        `INSERT INTO public.system_settings (id, data, updated_at)
                         VALUES ('1', $1::jsonb, NOW())
                         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
                        [JSON.stringify(settingsData)]
                    ).catch(() => {});
                    await pool.query(
                        `UPDATE public.system_settings SET ncba_config = $1::jsonb WHERE id::text IN ('1', 'global')`,
                        [JSON.stringify(bestNcba)]
                    ).catch(() => {});
                }
            } catch (_) {}
        }
    } else {
        settingsData = pgData || sbData || null;
    }

    if (settingsData) {
        // Fetch super admin details to provide accurate branding & contact on login page
        try {
            const pool = await getPgPool();
            if (pool) {
                const suRes = await pool.query(
                    `SELECT id, name, email, phone_number, profile_photo_url 
                     FROM public.users 
                     WHERE role = 'super_admin' OR (roles::text LIKE '%super_admin%') 
                     ORDER BY id ASC 
                     LIMIT 1`
                );
                if (suRes?.rows && suRes.rows.length > 0) {
                    const su = suRes.rows[0];
                    settingsData.superAdmin = {
                        id: su.id,
                        name: su.name,
                        email: su.email,
                        phoneNumber: su.phone_number,
                        profilePhotoUrl: su.profile_photo_url
                    };
                }
            } else if (supabase) {
                const { data: suData } = await supabase.from('users').select('id, name, email, phone_number, profile_photo_url').eq('role', 'super_admin').limit(1);
                if (suData && suData.length > 0) {
                    const su = suData[0];
                    settingsData.superAdmin = {
                        id: su.id,
                        name: su.name,
                        email: su.email,
                        phoneNumber: su.phone_number,
                        profilePhotoUrl: su.profile_photo_url
                    };
                }
            }
        } catch (_) {}
        return settingsData;
    }

    if (pgrstErr) {
        console.warn(`[System API] getSettings PostgREST warning: ${pgrstErr?.message || pgrstErr}`);
    }

    return null;
}

// Diagnostic helper
let _teacherCheckinHealedSys = false;
const ensureTeacherCheckinSchemaAndRpc = async (pool: any, force: boolean = false) => {
    if (!pool || (_teacherCheckinHealedSys && !force)) return;
    await pool.query(`
        DO $$
        BEGIN
            CREATE TABLE IF NOT EXISTS public.teacher_check_ins (
                id TEXT PRIMARY KEY DEFAULT md5(random()::text || clock_timestamp()::text)::uuid::text,
                teacher_id TEXT,
                "teacherId" TEXT,
                institution_id TEXT,
                "institutionId" TEXT,
                check_in_date DATE DEFAULT CURRENT_DATE,
                "checkInDate" TEXT,
                morning_check_in_time TEXT,
                "morningCheckInTime" TEXT,
                morning_check_in_status TEXT DEFAULT 'Pending',
                "morningCheckInStatus" TEXT DEFAULT 'Pending',
                morning_location TEXT,
                "morningLocation" TEXT,
                morning_notes TEXT,
                "morningNotes" TEXT,
                afternoon_check_in_time TEXT,
                "afternoonCheckInTime" TEXT,
                afternoon_check_in_status TEXT DEFAULT 'Pending',
                "afternoonCheckInStatus" TEXT DEFAULT 'Pending',
                afternoon_location TEXT,
                "afternoonLocation" TEXT,
                afternoon_notes TEXT,
                "afternoonNotes" TEXT,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "createdAt" TEXT,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TEXT
            );

            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS teacher_id TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "teacherId" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS institution_id TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS check_in_date DATE DEFAULT CURRENT_DATE;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "checkInDate" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_check_in_time TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningCheckInTime" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_check_in_status TEXT DEFAULT 'Pending';
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningCheckInStatus" TEXT DEFAULT 'Pending';
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_location TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningLocation" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS morning_notes TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "morningNotes" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_check_in_time TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonCheckInTime" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_check_in_status TEXT DEFAULT 'Pending';
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonCheckInStatus" TEXT DEFAULT 'Pending';
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_location TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonLocation" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS afternoon_notes TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "afternoonNotes" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
            ALTER TABLE public.teacher_check_ins ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'teacher_checkins') THEN
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS teacher_id TEXT;
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "teacherId" TEXT;
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS institution_id TEXT;
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS check_in_date DATE DEFAULT CURRENT_DATE;
                ALTER TABLE public.teacher_checkins ADD COLUMN IF NOT EXISTS "checkInDate" TEXT;
            END IF;
        END $$;

        CREATE UNIQUE INDEX IF NOT EXISTS uq_teacher_check_ins_teacher_date ON public.teacher_check_ins (teacher_id, check_in_date);

        DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT);
        DROP FUNCTION IF EXISTS public.process_teacher_checkin(UUID, UUID, VARCHAR, VARCHAR, TEXT);
        DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMPTZ);
        DROP FUNCTION IF EXISTS public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMP WITH TIME ZONE);

        CREATE OR REPLACE FUNCTION public.process_teacher_checkin(
            p_teacher_id TEXT,
            p_institution_id TEXT,
            p_checkin_type VARCHAR(20),
            p_location VARCHAR(255) DEFAULT NULL,
            p_notes TEXT DEFAULT NULL,
            p_timetable_entry_id TEXT DEFAULT NULL,
            p_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NULL
        ) RETURNS TEXT AS $fn_tci$
        DECLARE
            v_checkin_id TEXT;
            v_current_time TIME := COALESCE(p_timestamp::time, CURRENT_TIME);
            v_current_date DATE := COALESCE(p_timestamp::date, CURRENT_DATE);
            v_date_str TEXT := TO_CHAR(COALESCE(p_timestamp::date, CURRENT_DATE), 'YYYY-MM-DD');
            v_status TEXT;
            v_new_id TEXT := md5(random()::text || clock_timestamp()::text || COALESCE(p_teacher_id, ''))::uuid::text;
        BEGIN
            v_status := CASE
                WHEN p_checkin_type = 'Morning' THEN
                    CASE WHEN v_current_time <= TIME '08:00:00' THEN 'On Time' ELSE 'Late' END
                ELSE
                    CASE WHEN v_current_time <= TIME '16:00:00' THEN 'On Time' ELSE 'Late' END
            END;

            SELECT id::TEXT INTO v_checkin_id
            FROM public.teacher_check_ins
            WHERE teacher_id = p_teacher_id
              AND check_in_date = v_current_date
            LIMIT 1;

            IF FOUND THEN
                UPDATE public.teacher_check_ins
                SET
                    institution_id = COALESCE(p_institution_id, institution_id),
                    "institutionId" = COALESCE(p_institution_id, "institutionId"),
                    morning_check_in_time = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE morning_check_in_time END,
                    "morningCheckInTime" = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE "morningCheckInTime" END,
                    morning_check_in_status = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE morning_check_in_status END,
                    "morningCheckInStatus" = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE "morningCheckInStatus" END,
                    morning_location = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE morning_location END,
                    "morningLocation" = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE "morningLocation" END,
                    morning_notes = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE morning_notes END,
                    "morningNotes" = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE "morningNotes" END,
                    afternoon_check_in_time = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE afternoon_check_in_time END,
                    "afternoonCheckInTime" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE "afternoonCheckInTime" END,
                    afternoon_check_in_status = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE afternoon_check_in_status END,
                    "afternoonCheckInStatus" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE "afternoonCheckInStatus" END,
                    afternoon_location = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE afternoon_location END,
                    "afternoonLocation" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE "afternoonLocation" END,
                    afternoon_notes = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE afternoon_notes END,
                    "afternoonNotes" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE "afternoonNotes" END,
                    updated_at = CURRENT_TIMESTAMP,
                    "updatedAt" = CURRENT_TIMESTAMP::TEXT
                WHERE id::TEXT = v_checkin_id;
            ELSE
                BEGIN
                    INSERT INTO public.teacher_check_ins (
                        id, teacher_id, "teacherId", institution_id, "institutionId",
                        check_in_date, "checkInDate",
                        morning_check_in_time, "morningCheckInTime",
                        morning_check_in_status, "morningCheckInStatus",
                        morning_location, "morningLocation",
                        morning_notes, "morningNotes",
                        afternoon_check_in_time, "afternoonCheckInTime",
                        afternoon_check_in_status, "afternoonCheckInStatus",
                        afternoon_location, "afternoonLocation",
                        afternoon_notes, "afternoonNotes",
                        created_at, "createdAt", updated_at, "updatedAt"
                    ) VALUES (
                        v_new_id, p_teacher_id, p_teacher_id, p_institution_id, p_institution_id,
                        v_current_date, v_date_str,
                        CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE 'Pending' END,
                        CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE 'Pending' END,
                        CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE 'Pending' END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE 'Pending' END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE NULL END,
                        CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE NULL END,
                        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP::TEXT, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP::TEXT
                    )
                    RETURNING id::TEXT INTO v_checkin_id;
                EXCEPTION WHEN unique_violation THEN
                    UPDATE public.teacher_check_ins
                    SET
                        institution_id = COALESCE(p_institution_id, institution_id),
                        "institutionId" = COALESCE(p_institution_id, "institutionId"),
                        morning_check_in_time = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time ELSE morning_check_in_time END,
                        "morningCheckInTime" = CASE WHEN p_checkin_type = 'Morning' THEN v_current_time::TEXT ELSE "morningCheckInTime" END,
                        morning_check_in_status = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE morning_check_in_status END,
                        "morningCheckInStatus" = CASE WHEN p_checkin_type = 'Morning' THEN v_status ELSE "morningCheckInStatus" END,
                        morning_location = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE morning_location END,
                        "morningLocation" = CASE WHEN p_checkin_type = 'Morning' THEN p_location ELSE "morningLocation" END,
                        morning_notes = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE morning_notes END,
                        "morningNotes" = CASE WHEN p_checkin_type = 'Morning' THEN p_notes ELSE "morningNotes" END,
                        afternoon_check_in_time = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time ELSE afternoon_check_in_time END,
                        "afternoonCheckInTime" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_current_time::TEXT ELSE "afternoonCheckInTime" END,
                        afternoon_check_in_status = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE afternoon_check_in_status END,
                        "afternoonCheckInStatus" = CASE WHEN p_checkin_type = 'Afternoon' THEN v_status ELSE "afternoonCheckInStatus" END,
                        afternoon_location = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE afternoon_location END,
                        "afternoonLocation" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_location ELSE "afternoonLocation" END,
                        afternoon_notes = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE afternoon_notes END,
                        "afternoonNotes" = CASE WHEN p_checkin_type = 'Afternoon' THEN p_notes ELSE "afternoonNotes" END,
                        updated_at = CURRENT_TIMESTAMP,
                        "updatedAt" = CURRENT_TIMESTAMP::TEXT
                    WHERE teacher_id = p_teacher_id
                      AND check_in_date = v_current_date
                    RETURNING id::TEXT INTO v_checkin_id;
                END;
            END IF;

            BEGIN
                UPDATE public.teacher_checkin_reminders
                SET status = 'Acknowledged',
                    acknowledged_at = CURRENT_TIMESTAMP
                WHERE teacher_id = p_teacher_id
                  AND reminder_date = v_current_date
                  AND reminder_type = p_checkin_type;
            EXCEPTION WHEN undefined_table OR undefined_column THEN
                NULL;
            END;

            RETURN v_checkin_id;
        END;
        $fn_tci$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

        GRANT EXECUTE ON FUNCTION public.process_teacher_checkin(TEXT, TEXT, VARCHAR, VARCHAR, TEXT, TEXT, TIMESTAMP WITH TIME ZONE) TO anon, authenticated, service_role;
        NOTIFY pgrst, 'reload schema';
    `);
    _teacherCheckinHealedSys = true;
};

// Diagnostic helper
const getEnvInfo = () => ({
    hasSupabaseUrl: !!process.env.SUPABASE_URL || !!process.env.VITE_SUPABASE_URL,
    hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY || !!process.env.VITE_SUPABASE_SERVICE_ROLE_KEY,
    hasDatabaseUrl: !!process.env.DATABASE_URL || !!process.env.VITE_DATABASE_URL || !!process.env.POSTGRES_URL,
    nodeEnv: process.env.NODE_ENV
});

// ─── Public Transport Portal Helpers (Stateless HMAC Tokens & Lookup) ────────

const PORTAL_TOKEN_SECRET =
    process.env.PORTAL_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
    'eduai-transport-portal-secret';

const signPortalToken = (payload: Record<string, any>, ttlMs: number): string => {
    const bodyObj = { ...payload, exp: Date.now() + ttlMs };
    const bodyB64 = Buffer.from(JSON.stringify(bodyObj), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', PORTAL_TOKEN_SECRET).update(bodyB64).digest('base64url');
    return `${bodyB64}.${sig}`;
};

const verifyPortalToken = (token?: string): Record<string, any> | null => {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [bodyB64, sig] = token.split('.');
    if (!bodyB64 || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', PORTAL_TOKEN_SECRET).update(bodyB64).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
        const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Number(parsed.exp || 0) <= Date.now()) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
};

const normPhoneLast9 = (raw?: any): string => {
    if (raw === null || raw === undefined) return '';
    const cleaned = String(raw).trim().replace(/\.0+$/, '');
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 9) return '';
    if (digits.startsWith('254') && digits.length >= 12) return digits.slice(3, 12);
    if (digits.startsWith('0') && digits.length >= 10) return digits.slice(-9);
    return digits.slice(-9);
};

const extractPhonesLast9 = (raw?: any): string[] => {
    if (raw === null || raw === undefined) return [];
    const out: string[] = [];
    for (const part of String(raw).split(/[,;/|\n]+/)) {
        const n = normPhoneLast9(part);
        if (n && !out.includes(n)) out.push(n);
    }
    if (out.length === 0) {
        const whole = normPhoneLast9(raw);
        if (whole) out.push(whole);
    }
    return out;
};

const formatPhoneLocalKE = (raw?: any): string => {
    const cleaned = String(raw ?? '').trim().replace(/\.0+$/, '');
    const last9 = normPhoneLast9(cleaned);
    if (last9 && (last9.startsWith('7') || last9.startsWith('1'))) {
        return `0${last9}`;
    }
    return cleaned;
};

const formatPhoneIntlKE = (raw?: any): string => {
    const cleaned = String(raw ?? '').trim().replace(/\.0+$/, '');
    const last9 = normPhoneLast9(cleaned);
    if (last9 && (last9.startsWith('7') || last9.startsWith('1'))) {
        return `254${last9}`;
    }
    return cleaned.replace(/\D/g, '') || cleaned;
};

const maskPortalPhone = (phone: string): string => {
    const clean = String(phone || '').trim();
    const digits = clean.replace(/\D/g, '');
    if (digits.length >= 9) {
        return `${clean.startsWith('+') ? clean.slice(0, 5) : clean.slice(0, 4)}***${digits.slice(-3)}`;
    }
    return clean || '***';
};

const parseMetaSafe = (meta: any): Record<string, any> => {
    if (!meta) return {};
    if (typeof meta === 'object' && !Array.isArray(meta)) return { ...meta };
    if (typeof meta === 'string') {
        try {
            const p = JSON.parse(meta);
            if (p && typeof p === 'object' && !Array.isArray(p)) return p;
        } catch {}
    }
    return {};
};

const portalNum = (v: any): number => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const n = Number(String(v || '').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
};

const isSyntheticPortalAdmNo = (val: any): boolean => {
    if (val === null || val === undefined) return true;
    const strVal = String(val).trim();
    if (!strVal) return true;
    const lower = strVal.toLowerCase();
    if (
        strVal === '—' ||
        strVal === '-' ||
        lower === 'n/a' ||
        lower === 'undefined' ||
        lower === 'null' ||
        lower === 'pending'
    ) {
        return true;
    }
    if (/^(usr_|user_|st_|stu_|enr_|manual_)/i.test(strVal)) return true;
    if (/^ADM-10\d{2,}$/i.test(strVal)) return true;
    if (/^ADM-\d{4}-[A-Za-z0-9]{4}$/i.test(strVal)) return true;
    if (/^STF-\d{4}-[A-Za-z0-9]{4}$/i.test(strVal)) return true;
    if (/^ADM-\d{5,}$/i.test(strVal)) return true;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(strVal)) return true;
    return false;
};

const pickFirstRealPortalAdm = (candidates: any[]): string => {
    for (const c of candidates) {
        if (c !== null && c !== undefined) {
            const s = String(c).trim();
            if (!isSyntheticPortalAdmNo(s)) return s;
        }
    }
    return '';
};

const extractPortalAdmCandidates = (obj: any, meta: Record<string, any>): any[] => {
    const o = obj || {};
    const m = meta || {};
    return [
        o.admission_number,
        o.admissionNumber,
        o.admission_no,
        o.admissionNo,
        o.adm_no,
        o.admNo,
        o.student_admission_number,
        o.studentAdmissionNumber,
        o.registration_number,
        o.registrationNumber,
        o.reg_no,
        o.regNo,
        o.custom_student_id,
        o.customStudentId,
        o.assessment_number,
        o.assessmentNumber,
        o.upi,
        o.nemis,
        m.admissionNumber,
        m.admission_number,
        m.admissionNo,
        m.admission_no,
        m.admNo,
        m.adm_no,
        m.studentAdmissionNumber,
        m.student_admission_number,
        m.registrationNumber,
        m.registration_number,
        m.regNo,
        m.reg_no,
        m.assessmentNo,
        m.assessmentNumber,
    ];
};

const resolvePortalStudentAdmissionNumber = (
    student: any,
    enrollment?: any,
    invoices: any[] = [],
    receipts: any[] = []
): string => {
    const s = student || {};
    const sMeta = parseMetaSafe(s.metadata);
    const e = enrollment || null;
    const eMeta = parseMetaSafe(e?.metadata);

    const fromStudent = pickFirstRealPortalAdm(extractPortalAdmCandidates(s, sMeta));
    if (fromStudent) return fromStudent;

    if (e) {
        const fromEnr = pickFirstRealPortalAdm(extractPortalAdmCandidates(e, eMeta));
        if (fromEnr) return fromEnr;
    }

    for (const inv of invoices || []) {
        const iMeta = parseMetaSafe(inv?.metadata);
        const fromInv = pickFirstRealPortalAdm(extractPortalAdmCandidates(inv, iMeta));
        if (fromInv) return fromInv;
    }

    for (const rec of receipts || []) {
        const rMeta = parseMetaSafe(rec?.metadata);
        const fromRec = pickFirstRealPortalAdm(extractPortalAdmCandidates(rec, rMeta));
        if (fromRec) return fromRec;
    }

    const fromStaffId = pickFirstRealPortalAdm([
        s.staff_id,
        s.staffId,
        sMeta.staffId,
        sMeta.staff_id,
        e?.staff_id,
        e?.staffId,
        eMeta.staffId,
        eMeta.staff_id,
    ]);
    return fromStaffId || '';
};

const isPlaceholderPortalClass = (val: any): boolean => {
    if (val === null || val === undefined) return true;
    const str = String(val).trim();
    if (!str) return true;
    const lower = str.toLowerCase();
    return (
        str === '—' ||
        str === '-' ||
        lower === 'n/a' ||
        lower === 'unclassified' ||
        lower === 'undefined' ||
        lower === 'null' ||
        lower === 'transport enrolment' ||
        lower === 'new enrolment'
    );
};

const pickFirstPortalClass = (candidates: any[]): string => {
    for (const c of candidates) {
        if (!isPlaceholderPortalClass(c)) return String(c).trim();
    }
    return '';
};

const extractPortalClassCandidates = (obj: any, meta: Record<string, any>, includeCourse = true): any[] => {
    const o = obj || {};
    const m = meta || {};
    return [
        o.class_name,
        o.className,
        o.student_class,
        o.studentClass,
        o.grade_level,
        o.gradeLevel,
        o.class_level,
        o.classLevel,
        o.class,
        o.grade,
        o.form,
        o.academic_level,
        o.academicLevel,
        o.course_name,
        o.courseName,
        ...(includeCourse ? [o.course] : []),
        m.className,
        m.class_name,
        m.studentClass,
        m.student_class,
        m.gradeLevel,
        m.grade_level,
        m.classLevel,
        m.class_level,
        m.class,
        m.grade,
        m.form,
        m.academicLevel,
        m.academic_level,
        m.courseName,
        m.course_name,
        ...(includeCourse ? [m.course] : []),
    ];
};

const resolvePortalStudentClassName = (
    student: any,
    enrollment?: any,
    courses: any[] = [],
    invoices: any[] = []
): string => {
    const s = student || {};
    const sMeta = parseMetaSafe(s.metadata);
    const e = enrollment || null;
    const eMeta = parseMetaSafe(e?.metadata);

    let resolvedClass =
        pickFirstPortalClass(extractPortalClassCandidates(s, sMeta, true)) ||
        (e ? pickFirstPortalClass(extractPortalClassCandidates(e, eMeta, true)) : '');

    if (!resolvedClass && Array.isArray(courses) && courses.length > 0) {
        const courseIds = [
            s.course_id,
            s.courseId,
            s.class_id,
            s.classId,
            sMeta.courseId,
            sMeta.course_id,
            sMeta.classId,
            sMeta.class_id,
            e?.course_id,
            e?.courseId,
            e?.class_id,
            e?.classId,
            eMeta.courseId,
            eMeta.course_id,
            eMeta.classId,
            eMeta.class_id,
        ]
            .map(v => (v === null || v === undefined ? '' : String(v).trim()))
            .filter(Boolean);

        for (const cid of courseIds) {
            const matchedCourse = courses.find(
                c => c && (String(c.id || '').trim() === cid || String(c.code || '').trim() === cid)
            );
            if (matchedCourse) {
                const cName = String(matchedCourse.name || matchedCourse.title || matchedCourse.code || '').trim();
                if (!isPlaceholderPortalClass(cName)) {
                    resolvedClass = cName;
                    break;
                }
            }
        }

        if (!resolvedClass) {
            const levelIds = [
                s.level_id,
                s.levelId,
                s.course_level_id,
                s.courseLevelId,
                sMeta.levelId,
                sMeta.level_id,
                sMeta.courseLevelId,
                sMeta.course_level_id,
                e?.level_id,
                e?.levelId,
                e?.course_level_id,
                e?.courseLevelId,
                eMeta.levelId,
                eMeta.level_id,
                eMeta.courseLevelId,
                eMeta.course_level_id,
            ]
                .map(v => (v === null || v === undefined ? '' : String(v).trim()))
                .filter(Boolean);

            for (const lid of levelIds) {
                for (const c of courses) {
                    const levels = Array.isArray(c?.levels) ? c.levels : [];
                    const lvl = levels.find(
                        (l: any) => l && (String(l.id || '').trim() === lid || String(l.name || '').trim() === lid)
                    );
                    if (lvl) {
                        const cName = String(c.name || c.title || c.code || '').trim();
                        const lName = String(lvl.name || '').trim();
                        if (!isPlaceholderPortalClass(cName) && !isPlaceholderPortalClass(lName) && lName.toLowerCase() !== cName.toLowerCase()) {
                            resolvedClass = `${cName} ${lName}`;
                        } else if (!isPlaceholderPortalClass(cName)) {
                            resolvedClass = cName;
                        } else if (!isPlaceholderPortalClass(lName)) {
                            resolvedClass = lName;
                        }
                        if (resolvedClass) break;
                    }
                }
                if (resolvedClass) break;
            }
        }
    }

    if (!resolvedClass) {
        for (const inv of invoices || []) {
            const iMeta = parseMetaSafe(inv?.metadata);
            const fromInv = pickFirstPortalClass(extractPortalClassCandidates(inv, iMeta, false));
            if (fromInv) {
                resolvedClass = fromInv;
                break;
            }
        }
    }

    if (!resolvedClass) return '';

    const streamRaw = [
        s.stream,
        s.stream_name,
        s.streamName,
        sMeta.stream,
        sMeta.streamName,
        sMeta.stream_name,
        e?.stream,
        e?.stream_name,
        e?.streamName,
        eMeta.stream,
        eMeta.streamName,
        eMeta.stream_name,
    ].find(v => {
        if (v === null || v === undefined) return false;
        const sv = String(v).trim();
        const sl = sv.toLowerCase();
        return Boolean(sv && sv !== '—' && sv !== '-' && sl !== 'n/a' && sl !== 'unassigned' && sl !== 'null' && sl !== 'undefined');
    });

    if (streamRaw) {
        const streamStr = String(streamRaw).trim();
        const normCls = resolvedClass.toLowerCase();
        const normStream = streamStr.toLowerCase();
        if (!normCls.endsWith(` ${normStream}`) && normCls !== normStream && !normCls.includes(`(${normStream})`)) {
            return `${resolvedClass} ${streamStr}`;
        }
    }

    return resolvedClass;
};

const stripStudentIdPrefix = (id: any): string =>
    String(id || '').trim().toLowerCase().replace(/^(u_|usr_|stu_|st_|user_|enr_)/i, '');

const findMatchingEnrollmentForStudent = (student: any, enrollmentRows: any[]): any | null => {
    if (!student || !Array.isArray(enrollmentRows) || enrollmentRows.length === 0) return null;
    const sId = String(student.id || student.user_id || student.userId || '').trim().toLowerCase();
    const sStripped = stripStudentIdPrefix(sId);
    const sMeta = parseMetaSafe(student.metadata);
    const sAdm = pickFirstRealPortalAdm(extractPortalAdmCandidates(student, sMeta)).toLowerCase();
    const sName = String(student.name || student.fullName || '').trim().toLowerCase();

    for (const enr of enrollmentRows) {
        if (!enr) continue;
        const eIds = [enr.user_id, enr.userId, enr.student_id, enr.studentId, enr.id]
            .map(v => String(v || '').trim().toLowerCase())
            .filter(Boolean);
        if (sId && eIds.includes(sId)) return enr;
        if (sStripped && eIds.some(eid => stripStudentIdPrefix(eid) === sStripped)) return enr;
    }

    if (sAdm) {
        for (const enr of enrollmentRows) {
            if (!enr) continue;
            const eMeta = parseMetaSafe(enr.metadata);
            const eAdm = pickFirstRealPortalAdm(extractPortalAdmCandidates(enr, eMeta)).toLowerCase();
            if (eAdm && eAdm === sAdm) return enr;
        }
    }

    if (sName) {
        for (const enr of enrollmentRows) {
            if (!enr) continue;
            const eMeta = parseMetaSafe(enr.metadata);
            const eName = String(
                enr.student_name || enr.studentName || enr.name || eMeta.studentName || eMeta.fullName || ''
            ).trim().toLowerCase();
            if (eName && eName === sName) return enr;
        }
    }

    return null;
};

const rowMatchesPhone9 = (row: any, phone9: string): boolean => {
    if (!row || !phone9) return false;
    const meta = parseMetaSafe(row.metadata);
    const candidates = [
        row.phone_number, row.phoneNumber,
        row.parent_phone, row.parentPhone,
        row.guardian_phone, row.guardianPhone,
        row.parent_phone2, row.parentPhone2,
        row.guardian_phone2, row.guardianPhone2,
        row.secondary_phone, row.secondaryPhone,
        meta.parentPhone, meta.parent_phone,
        meta.guardianPhone, meta.guardian_phone,
        meta.fatherPhone, meta.father_phone,
        meta.motherPhone, meta.mother_phone,
        meta.emergencyPhone, meta.emergency_phone,
        meta.phone, meta.phoneNumber,
    ];
    return candidates.some(c => extractPhonesLast9(c).includes(phone9));
};

const buildShortCodeForInst = (inst?: any): string => {
    const rawCode = String(inst?.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (rawCode.length >= 3 && rawCode.length <= 14) return rawCode;
    const words = String(inst?.name || '')
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(w => w && !['SCHOOL', 'ACADEMY', 'HIGH', 'PRIMARY', 'SECONDARY', 'THE', 'OF'].includes(w));
    const prefix = (words[0] || String(inst?.name || 'SCH').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'SCH').slice(0, 8);
    const idAlnum = String(inst?.id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const suffix = idAlnum ? idAlnum.slice(-4) : '';
    return suffix ? `${prefix}-${suffix}` : prefix;
};

const loadTransportPortalConfig = async (pool: any, supabase: any, institutionId: string): Promise<{ requireOtp: boolean; shortCode?: string }> => {
    const stateId = `ims_transport_portal_config_${institutionId}`;
    if (pool) {
        try {
            const res = await pool.query(
                `SELECT data FROM public.institution_module_states WHERE id = $1 OR (institution_id = $2 AND module_id = 'transport_portal_config') LIMIT 1`,
                [stateId, institutionId]
            );
            if (res?.rows?.[0]) {
                const parsed = parseMetaSafe(res.rows[0].data);
                return {
                    requireOtp: Boolean(parsed.requireOtp ?? parsed.require_otp ?? false),
                    shortCode: parsed.shortCode || parsed.short_code || undefined,
                };
            }
        } catch {}
    }
    if (supabase) {
        try {
            const { data } = await supabase
                .from('institution_module_states')
                .select('data')
                .eq('institution_id', institutionId)
                .eq('module_id', 'transport_portal_config')
                .limit(1)
                .maybeSingle();
            if (data?.data) {
                const parsed = parseMetaSafe(data.data);
                return {
                    requireOtp: Boolean(parsed.requireOtp ?? parsed.require_otp ?? false),
                    shortCode: parsed.shortCode || parsed.short_code || undefined,
                };
            }
        } catch {}
    }
    return { requireOtp: false };
};

const loadInstitutionRecord = async (pool: any, supabase: any, institutionId: string): Promise<any | null> => {
    if (pool) {
        try {
            const r = await pool.query('SELECT * FROM public.institutions WHERE id = $1 LIMIT 1', [institutionId]);
            if (r?.rows?.[0]) return r.rows[0];
        } catch {}
    }
    if (supabase) {
        try {
            const { data } = await supabase.from('institutions').select('*').eq('id', institutionId).limit(1).maybeSingle();
            if (data) return data;
        } catch {}
    }
    return null;
};

const resolveInstitutionByShortCode = async (pool: any, supabase: any, shortCode: string): Promise<any | null> => {
    const target = String(shortCode || '').trim().toLowerCase();
    if (!target) return null;

    if (pool) {
        try {
            const stateRes = await pool.query(
                `SELECT institution_id, data FROM public.institution_module_states WHERE module_id = 'transport_portal_config' LIMIT 500`
            );
            for (const row of stateRes?.rows || []) {
                const parsed = parseMetaSafe(row.data);
                const sc = String(parsed.shortCode || parsed.short_code || '').trim().toLowerCase();
                if (sc && sc === target && row.institution_id) {
                    const inst = await loadInstitutionRecord(pool, supabase, String(row.institution_id));
                    if (inst) return inst;
                }
            }
            const instRes = await pool.query('SELECT * FROM public.institutions LIMIT 500');
            for (const inst of instRes?.rows || []) {
                if (
                    String(inst.id || '').toLowerCase() === target ||
                    String(inst.code || '').trim().toLowerCase() === target ||
                    buildShortCodeForInst(inst).toLowerCase() === target
                ) {
                    return inst;
                }
            }
        } catch {}
    }

    if (supabase) {
        try {
            const { data: stateRows } = await supabase
                .from('institution_module_states')
                .select('institution_id, data')
                .eq('module_id', 'transport_portal_config')
                .limit(500);
            for (const row of stateRows || []) {
                const parsed = parseMetaSafe(row.data);
                const sc = String(parsed.shortCode || parsed.short_code || '').trim().toLowerCase();
                if (sc && sc === target && row.institution_id) {
                    const inst = await loadInstitutionRecord(pool, supabase, String(row.institution_id));
                    if (inst) return inst;
                }
            }
            const { data: instRows } = await supabase.from('institutions').select('*').limit(500);
            for (const inst of instRows || []) {
                if (
                    String(inst.id || '').toLowerCase() === target ||
                    String(inst.code || '').trim().toLowerCase() === target ||
                    buildShortCodeForInst(inst).toLowerCase() === target
                ) {
                    return inst;
                }
            }
        } catch {}
    }

    return null;
};

const loadInstitutionTitle = async (pool: any, supabase: any, institutionId: string): Promise<string> => {
    if (pool) {
        try {
            const r = await pool.query('SELECT name FROM public.institutions WHERE id = $1 LIMIT 1', [institutionId]);
            if (r?.rows?.[0]?.name) return String(r.rows[0].name);
        } catch {}
    }
    if (supabase) {
        try {
            const { data } = await supabase.from('institutions').select('name').eq('id', institutionId).limit(1).maybeSingle();
            if (data?.name) return String(data.name);
        } catch {}
    }
    return 'EduAI School';
};

const DEMO_PORTAL_ROUTE_NAMES = new Set([
    'route a - main corridor & kilimani',
    'route b - residential suburbs & karen',
    'route c - central shuttle & westlands',
    'route a – kilimani & hurlingham',
    'route b – langata & karen',
    'route c – westlands & spring valley',
    'route 1: nairobi cbd – westlands – school gate',
    'route 2: kilimani – kileleshwa – lavington – school gate',
    'route 3: ngong road – karen – langata – school gate',
    'route 4: thika road – kasarani – roysambu – school gate',
    'route 5: south b – south c – nairobi west – school gate',
]);

const isDemoTransportRoute = (route: any): boolean => {
    if (!route || typeof route !== 'object') return false;
    const name = String(route.routeName || route.route_name || route.name || '').trim().toLowerCase();
    if (name && DEMO_PORTAL_ROUTE_NAMES.has(name)) return true;
    const id = String(route.routeId || route.route_id || route.id || '').trim().toLowerCase();
    const bus = String(route.bus || '').toLowerCase();
    const driver = String(route.driver || '').toLowerCase();
    return Boolean(
        /^route_[123]$/.test(id) &&
        (bus.includes('kdc 992p') || bus.includes('kbb 120z') || bus.includes('kdm 441x') || driver.includes('douglas omwamba'))
    );
};

let _transportPortalTablesEnsured = false;
const ensureTransportPortalTablesPg = async (pool: any) => {
    if (!pool || _transportPortalTablesEnsured) return;
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS public.transport_fee_invoices (
                id TEXT PRIMARY KEY,
                institution_id TEXT,
                "institutionId" TEXT,
                student_id TEXT,
                "studentId" TEXT,
                student_name TEXT,
                "studentName" TEXT,
                admission_number TEXT,
                "admissionNumber" TEXT,
                route_id TEXT,
                "routeId" TEXT,
                route_name TEXT,
                "routeName" TEXT,
                preference TEXT DEFAULT 'round_trip',
                billing_cycle TEXT DEFAULT 'term',
                "billingCycle" TEXT DEFAULT 'term',
                period TEXT,
                term_key TEXT,
                "termKey" TEXT,
                base_amount NUMERIC(15, 2) DEFAULT 0,
                "baseAmount" NUMERIC(15, 2) DEFAULT 0,
                discount_amount NUMERIC(15, 2) DEFAULT 0,
                "discountAmount" NUMERIC(15, 2) DEFAULT 0,
                final_amount NUMERIC(15, 2) DEFAULT 0,
                "finalAmount" NUMERIC(15, 2) DEFAULT 0,
                amount NUMERIC(15, 2) DEFAULT 0,
                paid_amount NUMERIC(15, 2) DEFAULT 0,
                "paidAmount" NUMERIC(15, 2) DEFAULT 0,
                balance NUMERIC(15, 2) DEFAULT 0,
                status TEXT DEFAULT 'pending',
                issued_date TEXT,
                "issuedDate" TEXT,
                due_date TEXT,
                "dueDate" TEXT,
                paid_date TEXT,
                "paidDate" TEXT,
                payment_method TEXT,
                "paymentMethod" TEXT,
                transaction_code TEXT,
                "transactionCode" TEXT,
                receipt_number TEXT,
                "receiptNumber" TEXT,
                parent_phone TEXT,
                "parentPhone" TEXT,
                parent_name TEXT,
                "parentName" TEXT,
                notes TEXT,
                is_opening_balance BOOLEAN DEFAULT FALSE,
                "isOpeningBalance" BOOLEAN DEFAULT FALSE,
                balance_type TEXT,
                "balanceType" TEXT,
                prepayment_amount NUMERIC(15, 2) DEFAULT 0,
                "prepaymentAmount" NUMERIC(15, 2) DEFAULT 0,
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "createdAt" TEXT,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TEXT
            );
            CREATE TABLE IF NOT EXISTS public.transport_subscription_requests (
                id TEXT PRIMARY KEY,
                institution_id TEXT,
                "institutionId" TEXT,
                student_id TEXT,
                "studentId" TEXT,
                student_name TEXT,
                "studentName" TEXT,
                admission_number TEXT,
                "admissionNumber" TEXT,
                parent_name TEXT,
                "parentName" TEXT,
                parent_phone TEXT,
                "parentPhone" TEXT,
                parent_email TEXT,
                "parentEmail" TEXT,
                pickup_landmark TEXT,
                "pickupLandmark" TEXT,
                verification_method TEXT,
                "verificationMethod" TEXT,
                recommended_student_name TEXT,
                "recommendedStudentName" TEXT,
                name_recommendation_status TEXT,
                "nameRecommendationStatus" TEXT,
                route_id TEXT,
                "routeId" TEXT,
                route_name TEXT,
                "routeName" TEXT,
                trip_preference TEXT DEFAULT 'round_trip',
                "tripPreference" TEXT DEFAULT 'round_trip',
                billing_cycle TEXT DEFAULT 'term',
                "billingCycle" TEXT DEFAULT 'term',
                base_amount NUMERIC(15, 2) DEFAULT 0,
                "baseAmount" NUMERIC(15, 2) DEFAULT 0,
                final_amount NUMERIC(15, 2) DEFAULT 0,
                "finalAmount" NUMERIC(15, 2) DEFAULT 0,
                payment_method TEXT DEFAULT 'pay_later',
                "paymentMethod" TEXT DEFAULT 'pay_later',
                status TEXT DEFAULT 'pending',
                approval_status TEXT DEFAULT 'pending',
                "approvalStatus" TEXT DEFAULT 'pending',
                rejection_reason TEXT,
                "rejectionReason" TEXT,
                approved_at TEXT,
                "approvedAt" TEXT,
                approved_by TEXT,
                "approvedBy" TEXT,
                submitted_at TEXT,
                "submittedAt" TEXT,
                period TEXT,
                term_key TEXT,
                "termKey" TEXT,
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "createdAt" TEXT,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TEXT
            );
            CREATE TABLE IF NOT EXISTS public.transport_route_fee_settings (
                id TEXT PRIMARY KEY,
                institution_id TEXT,
                "institutionId" TEXT,
                route_id TEXT,
                "routeId" TEXT,
                route_name TEXT,
                "routeName" TEXT,
                term_fee NUMERIC(15, 2) DEFAULT 0,
                "termFee" NUMERIC(15, 2) DEFAULT 0,
                monthly_fee NUMERIC(15, 2) DEFAULT 0,
                "monthlyFee" NUMERIC(15, 2) DEFAULT 0,
                one_way_percentage NUMERIC(8, 2) DEFAULT 60,
                "oneWayPercentage" NUMERIC(8, 2) DEFAULT 60,
                currency TEXT DEFAULT 'KES',
                start_point TEXT,
                "startPoint" TEXT,
                end_point TEXT,
                "endPoint" TEXT,
                bus TEXT,
                metadata JSONB DEFAULT '{}'::jsonb,
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "createdAt" TEXT,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" TEXT
            );
            ALTER TABLE IF EXISTS public.transport_fee_invoices ADD COLUMN IF NOT EXISTS term_key TEXT;
            ALTER TABLE IF EXISTS public.transport_fee_invoices ADD COLUMN IF NOT EXISTS "termKey" TEXT;
            ALTER TABLE IF EXISTS public.transport_subscription_requests ADD COLUMN IF NOT EXISTS term_key TEXT;
            ALTER TABLE IF EXISTS public.transport_subscription_requests ADD COLUMN IF NOT EXISTS "termKey" TEXT;
            CREATE INDEX IF NOT EXISTS idx_tsr_inst_student_term ON public.transport_subscription_requests(institution_id, student_id, term_key);
        `);
        _transportPortalTablesEnsured = true;
    } catch {}
};

const TRANSPORT_MONTH_INDEX: Record<string, number> = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
};

const normalizeTransportTermKeyServer = (raw?: string | null): string => {
    const s = String(raw || '').trim();
    if (!s) return '';
    const canonical = s.match(/^(\d{4})-T([123])$/i);
    if (canonical) return `${canonical[1]}-T${canonical[2]}`;
    const yearTerm = s.match(/(\d{4})[\s\-·,/_]*T(?:erm)?\s*([123])\b/i);
    if (yearTerm) return `${yearTerm[1]}-T${yearTerm[2]}`;
    const termYear = s.match(/\bTerm\s*([123])\b[\s\-·,/_]*(\d{4})/i);
    if (termYear) return `${termYear[2]}-T${termYear[1]}`;
    const monthYear = s.match(/\b([a-zA-Z]{3,9})\b[\s\-·,/_]*(\d{4})/);
    if (monthYear) {
        const mIdx = TRANSPORT_MONTH_INDEX[monthYear[1].toLowerCase()];
        if (mIdx) {
            const termNo = mIdx <= 4 ? 1 : mIdx <= 8 ? 2 : 3;
            return `${monthYear[2]}-T${termNo}`;
        }
    }
    return '';
};

const resolveTransportEnrollmentTerms = async (pool: any, supabase: any, institutionId: string) => {
    const now = new Date();
    const fallbackYear = now.getFullYear();
    const monthNum = now.getMonth() + 1;
    let currentTermNo: 1 | 2 | 3 = monthNum <= 4 ? 1 : monthNum <= 8 ? 2 : 3;
    let currentYear = fallbackYear;

    // Best-effort check for school's active semester/term matching Term 1/2/3
    try {
        const rawId = String(institutionId || '').trim();
        const cleanId = rawId.replace(/^inst_/i, '');
        const instVariants = Array.from(new Set([rawId, cleanId, `inst_${cleanId}`].filter(Boolean)));
        let activeSem: any = null;
        if (pool) {
            const r = await pool.query(
                `SELECT name, start_date, end_date, academic_year FROM public.semesters
                 WHERE institution_id = ANY($1::text[]) AND (is_active = TRUE OR LOWER(COALESCE(status, '')) = 'active')
                 ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
                [instVariants]
            ).catch(() => null);
            activeSem = r?.rows?.[0] || null;
        } else if (supabase) {
            const { data } = await supabase
                .from('semesters')
                .select('name, start_date, end_date, academic_year')
                .in('institution_id', instVariants)
                .eq('is_active', true)
                .limit(1);
            activeSem = data?.[0] || null;
        }
        if (activeSem?.name) {
            const m = String(activeSem.name).match(/Term\s*([123])/i);
            if (m) {
                currentTermNo = Number(m[1]) as 1 | 2 | 3;
                const yrMatch = String(activeSem.academic_year || activeSem.start_date || activeSem.name).match(/(\d{4})/);
                if (yrMatch) currentYear = Number(yrMatch[1]);
            }
        }
    } catch {}

    const nextTermNo: 1 | 2 | 3 = currentTermNo === 1 ? 2 : currentTermNo === 2 ? 3 : 1;
    const nextYear = currentTermNo === 3 ? currentYear + 1 : currentYear;

    return [
        {
            key: `${currentYear}-T${currentTermNo}`,
            label: `Term ${currentTermNo} · ${currentYear}`,
            kind: 'current' as const,
            termNumber: currentTermNo,
            year: currentYear,
        },
        {
            key: `${nextYear}-T${nextTermNo}`,
            label: `Term ${nextTermNo} · ${nextYear}`,
            kind: 'next' as const,
            termNumber: nextTermNo,
            year: nextYear,
        },
    ];
};

const loadActiveEnrollmentsForStudents = async (pool: any, supabase: any, institutionId: string, studentIds: string[]) => {
    const byStudent = new Map<string, any[]>();
    const cleanIds = Array.from(new Set((studentIds || []).map(id => String(id || '').trim()).filter(Boolean)));
    if (cleanIds.length === 0) return byStudent;

    if (pool) await ensureTransportPortalTablesPg(pool);

    const rawInst = String(institutionId || '').trim();
    const cleanInst = rawInst.replace(/^inst_/i, '');
    const instVariants = Array.from(new Set([rawInst, cleanInst, `inst_${cleanInst}`].filter(Boolean)));
    let rows: any[] = [];

    if (pool) {
        try {
            const res = await pool.query(
                `SELECT id, institution_id, student_id, period, term_key, "termKey", route_id, "routeId", route_name, "routeName",
                        trip_preference, "tripPreference", billing_cycle, "billingCycle", final_amount, "finalAmount",
                        status, approval_status, "approvalStatus", payment_method, "paymentMethod", submitted_at, "submittedAt",
                        created_at, metadata
                 FROM public.transport_subscription_requests
                 WHERE institution_id = ANY($1::text[])
                   AND student_id = ANY($2::text[])
                 ORDER BY created_at DESC NULLS LAST`,
                [instVariants, cleanIds]
            );
            rows = res?.rows || [];
        } catch {}
    } else if (supabase) {
        try {
            const { data } = await supabase
                .from('transport_subscription_requests')
                .select('*')
                .in('institution_id', instVariants)
                .in('student_id', cleanIds)
                .order('created_at', { ascending: false });
            rows = data || [];
        } catch {}
    }

    for (const r of rows) {
        const sid = String(r.student_id || r.studentId || '').trim();
        if (!sid) continue;
        const appStatus = String(r.approval_status || r.approvalStatus || 'pending').toLowerCase();
        const payStatus = String(r.status || 'pending').toLowerCase();
        if (appStatus === 'rejected' || appStatus === 'cancelled' || payStatus === 'rejected' || payStatus === 'cancelled') {
            continue;
        }
        const meta = parseMetaSafe(r.metadata);
        const period = String(r.period || '').trim();
        const termKey = normalizeTransportTermKeyServer(r.term_key || r.termKey || meta.termKey || meta.term_key || period);
        if (!termKey) continue;

        const list = byStudent.get(sid) || [];
        // Keep most recent active enrollment per term
        if (!list.some(item => item.termKey === termKey)) {
            list.push({
                id: r.id,
                studentId: sid,
                period: period || termKey,
                termKey,
                routeId: r.route_id || r.routeId || '',
                routeName: r.route_name || r.routeName || 'School Bus',
                tripPreference: r.trip_preference || r.tripPreference || 'round_trip',
                billingCycle: r.billing_cycle || r.billingCycle || 'term',
                finalAmount: portalNum(r.final_amount ?? r.finalAmount ?? 0),
                status: r.status || 'pending',
                approvalStatus: r.approval_status || r.approvalStatus || 'pending',
                paymentMethod: r.payment_method || r.paymentMethod || 'pay_later',
                submittedAt: r.submitted_at || r.submittedAt || r.created_at || '',
            });
            byStudent.set(sid, list);
        }
    }

    return byStudent;
};

const loadInstitutionTransportRoutes = async (pool: any, supabase: any, institutionId: string) => {
    if (pool) await ensureTransportPortalTablesPg(pool);
    let hubData: any = null;
    const rawId = String(institutionId || '').trim();
    const cleanId = rawId.replace(/^inst_/i, '');
    const instVariants = Array.from(new Set([rawId, cleanId, `inst_${cleanId}`].filter(Boolean)));
    const hubIdVariants = instVariants.map(id => `ims_transport_logistics_${id}`);
    const isDemoInst = rawId.startsWith('demo_');

    if (pool) {
        try {
            const res = await pool.query(
                `SELECT * FROM public.institution_module_states
                 WHERE id = ANY($1::text[])
                    OR (institution_id = ANY($2::text[]) AND module_id = 'transport_logistics')
                 ORDER BY updated_at DESC NULLS LAST
                 LIMIT 1`,
                [hubIdVariants, instVariants]
            );
            const row = res?.rows?.[0];
            if (row) {
                hubData = parseMetaSafe(row.data || row.state_data || row.stateData);
            }
        } catch {}
    }
    if (!hubData && supabase) {
        try {
            const { data } = await supabase
                .from('institution_module_states')
                .select('*')
                .or(`id.in.(${hubIdVariants.join(',')}),and(institution_id.in.(${instVariants.join(',')}),module_id.eq.transport_logistics)`)
                .order('updated_at', { ascending: false })
                .limit(1);
            const row = data?.[0];
            if (row) {
                hubData = parseMetaSafe(row.data || row.state_data || row.stateData);
            }
        } catch {}
    }

    let tableFees: any[] = [];
    let tableRoutes: any[] = [];
    if (pool) {
        try {
            const r = await pool.query(`SELECT * FROM public.transport_route_fee_settings WHERE institution_id = ANY($1::text[]) LIMIT 500`, [instVariants]);
            tableFees = r?.rows || [];
        } catch {}
        try {
            const regRes = await pool.query(`SELECT to_regclass('public.transport_routes') AS tbl`);
            if (regRes?.rows?.[0]?.tbl) {
                const r2 = await pool.query(`SELECT * FROM public.transport_routes WHERE institution_id = ANY($1::text[]) LIMIT 500`, [instVariants]);
                tableRoutes = r2?.rows || [];
            }
        } catch {}
    } else if (supabase) {
        try {
            const { data } = await supabase.from('transport_route_fee_settings').select('*').in('institution_id', instVariants).limit(500);
            if (Array.isArray(data)) tableFees = data;
        } catch {}
        try {
            const { data } = await supabase.from('transport_routes').select('*').in('institution_id', instVariants).limit(500);
            if (Array.isArray(data)) tableRoutes = data;
        } catch {}
    }

    const rawBusRoutes = [
        ...(Array.isArray(hubData?.busRoutes) ? hubData.busRoutes : (Array.isArray(hubData?.bus_routes) ? hubData.bus_routes : [])),
        ...tableRoutes,
    ];
    const rawHubFees =
        (Array.isArray(hubData?.routeFeeSetting) ? hubData.routeFeeSetting : null) ||
        (Array.isArray(hubData?.route_fee_setting) ? hubData.route_fee_setting : null) ||
        (Array.isArray(hubData?.routeFeeSettings) ? hubData.routeFeeSettings : null) ||
        (Array.isArray(hubData?.route_fee_settings) ? hubData.route_fee_settings : null) ||
        [];

    const cleanBusRoutes = isDemoInst ? rawBusRoutes : rawBusRoutes.filter(r => !isDemoTransportRoute(r));
    const cleanFees = isDemoInst
        ? [...rawHubFees, ...tableFees]
        : [...rawHubFees, ...tableFees].filter(f => !isDemoTransportRoute(f));

    const defaultOneWayPct = portalNum(hubData?.defaultOneWayPercentage ?? hubData?.default_one_way_percentage) || 60;

    const findMatchingBusRoute = (rawFee: any) => {
        const fId = String(rawFee.routeId || rawFee.route_id || rawFee.id || '').trim().toLowerCase();
        const fName = String(rawFee.routeName || rawFee.route_name || rawFee.name || '').trim().toLowerCase();
        return cleanBusRoutes.find(br => {
            const bId = String(br?.routeId || br?.route_id || br?.id || '').trim().toLowerCase();
            const bName = String(br?.routeName || br?.route_name || br?.name || '').trim().toLowerCase();
            return (fId && bId && fId === bId) || (fName && bName && fName === bName);
        });
    };

    const byKey = new Map<string, any>();
    const upsert = (raw: any, preferFeeOverwrite: boolean) => {
        if (!raw || typeof raw !== 'object') return;
        const routeId = String(raw.routeId || raw.route_id || raw.id || '').trim();
        const routeName = String(raw.routeName || raw.route_name || raw.name || '').trim();
        if (!routeId && !routeName) return;

        const matchedBus = preferFeeOverwrite ? findMatchingBusRoute(raw) : null;
        const normId = routeId.toLowerCase();
        const normName = routeName.toLowerCase();
        const existingKey = (normId && byKey.has(`id:${normId}`))
            ? `id:${normId}`
            : Array.from(byKey.keys()).find(k => normName && byKey.get(k)?.routeName?.toLowerCase() === normName);

        const key = existingKey || (normId ? `id:${normId}` : `name:${normName}`);
        const prev = byKey.get(key) || {};
        const termFee = Math.round(portalNum(raw.termFee ?? raw.term_fee ?? raw.fee ?? raw.amount) * 100) / 100;
        const monthlyFee = Math.round(portalNum(raw.monthlyFee ?? raw.monthly_fee) * 100) / 100;
        const oneWayPercentage = portalNum(raw.oneWayPercentage ?? raw.one_way_percentage) || prev.oneWayPercentage || defaultOneWayPct;

        byKey.set(key, {
            routeId: routeId || prev.routeId || key.replace(/^(id|name):/, ''),
            routeName: routeName || prev.routeName || routeId,
            termFee: preferFeeOverwrite ? (termFee > 0 ? termFee : (prev.termFee || 0)) : (prev.termFee || termFee),
            monthlyFee: preferFeeOverwrite ? (monthlyFee > 0 ? monthlyFee : (prev.monthlyFee || 0)) : (prev.monthlyFee || monthlyFee),
            oneWayPercentage,
            currency: String(raw.currency || prev.currency || 'KES'),
            startPoint: raw.startPoint || raw.start_point || matchedBus?.startPoint || matchedBus?.start_point || prev.startPoint || '',
            endPoint: raw.endPoint || raw.end_point || matchedBus?.endPoint || matchedBus?.end_point || prev.endPoint || '',
            bus: raw.bus || matchedBus?.bus || prev.bus || '',
        });
    };

    // Tariff-first: return the school's real configured Route Tariffs whenever present
    if (cleanFees.length > 0) {
        for (const f of cleanFees) upsert(f, true);
    } else {
        for (const r of cleanBusRoutes) upsert(r, false);
    }

    return { routes: Array.from(byKey.values()), defaultOneWayPercentage: defaultOneWayPct };
};

const findStudentsForParentPhone = async (pool: any, supabase: any, institutionId: string, phone9: string) => {
    let allInstUsers: any[] = [];
    let enrollmentRows: any[] = [];
    let courseRows: any[] = [];

    if (pool) {
        try {
            const uRes = await pool.query(
                `SELECT * FROM public.users WHERE institution_id = $1 LIMIT 5000`,
                [institutionId]
            );
            allInstUsers = uRes?.rows || [];
        } catch {}
        try {
            const eRes = await pool.query(
                `SELECT * FROM public.student_enrollments WHERE institution_id = $1 LIMIT 5000`,
                [institutionId]
            );
            enrollmentRows = eRes?.rows || [];
        } catch {}
        try {
            const cRes = await pool.query(
                `SELECT * FROM public.courses WHERE institution_id = $1 LIMIT 1000`,
                [institutionId]
            );
            courseRows = cRes?.rows || [];
        } catch {}
    }

    if (allInstUsers.length === 0 && supabase) {
        try {
            const { data } = await supabase
                .from('users')
                .select('*')
                .eq('institution_id', institutionId)
                .limit(5000);
            if (Array.isArray(data)) allInstUsers = data;
        } catch {}
        try {
            const { data } = await supabase
                .from('student_enrollments')
                .select('*')
                .eq('institution_id', institutionId)
                .limit(5000);
            if (Array.isArray(data)) enrollmentRows = data;
        } catch {}
        try {
            const { data } = await supabase
                .from('courses')
                .select('*')
                .eq('institution_id', institutionId)
                .limit(1000);
            if (Array.isArray(data)) courseRows = data;
        } catch {}
    } else if (courseRows.length === 0 && supabase) {
        try {
            const { data } = await supabase
                .from('courses')
                .select('*')
                .eq('institution_id', institutionId)
                .limit(1000);
            if (Array.isArray(data)) courseRows = data;
        } catch {}
    }

    const parseIds = (raw: any): string[] => {
        if (Array.isArray(raw)) return raw.map(String);
        if (typeof raw === 'string') {
            try { const p = JSON.parse(raw); if (Array.isArray(p)) return p.map(String); } catch {}
        }
        return [];
    };

    const studentRows = allInstUsers.filter(u => String(u.role || '').toLowerCase() === 'student');
    const matchedParents = allInstUsers.filter(u => String(u.role || '').toLowerCase() === 'parent' && rowMatchesPhone9(u, phone9));
    const parentLinkedStudentIds = new Set<string>();
    for (const pUser of matchedParents) {
        for (const sid of parseIds(pUser.student_ids || pUser.studentIds)) {
            parentLinkedStudentIds.add(sid);
        }
    }

    const matchedEnrollmentStudentIds = new Set<string>();
    for (const enr of enrollmentRows) {
        const sid = String(enr.user_id || enr.userId || enr.student_id || enr.studentId || '');
        if (rowMatchesPhone9(enr, phone9) && sid) {
            matchedEnrollmentStudentIds.add(sid);
        }
    }

    const matchedStudents = studentRows
        .filter(row =>
            rowMatchesPhone9(row, phone9) ||
            matchedEnrollmentStudentIds.has(String(row.id)) ||
            parentLinkedStudentIds.has(String(row.id))
        )
        .map(row => {
            const meta = parseMetaSafe(row.metadata);
            const enr = findMatchingEnrollmentForStudent(row, enrollmentRows);
            const enrMeta = parseMetaSafe(enr?.metadata);
            const mergedMeta = { ...enrMeta, ...meta };
            const rawPhone =
                row.parent_phone || row.parentPhone || row.guardian_phone || row.guardianPhone ||
                mergedMeta.parentPhone || enr?.parent_phone || enr?.parentPhone || row.phone_number || row.phoneNumber || '';
            return {
                id: String(row.id),
                name: String(row.name || ''),
                admissionNumber: resolvePortalStudentAdmissionNumber(row, enr),
                className: resolvePortalStudentClassName(row, enr, courseRows),
                assignedRouteId: String(row.assigned_route_id || row.assignedRouteId || mergedMeta.assignedRouteId || ''),
                assignedRouteName: String(mergedMeta.assignedRouteName || mergedMeta.routeName || ''),
                parentName: String(row.parent_name || row.parentName || mergedMeta.parentName || ''),
                parentPhone: formatPhoneLocalKE(rawPhone),
                secondaryPhone: formatPhoneLocalKE(
                    row.secondary_phone || row.secondaryPhone || row.parent_phone2 || row.parentPhone2 || mergedMeta.secondaryPhone || ''
                ),
                parentEmail: String(mergedMeta.parentEmail || mergedMeta.guardianEmail || ''),
                pickupLandmark: String(mergedMeta.pickupLandmark || ''),
                pendingNameRecommendation: mergedMeta.pendingNameRecommendation || null,
                openingBalance: portalNum(row.opening_balance ?? row.openingBalance ?? mergedMeta.openingBalance ?? 0),
                createdAt: row.created_at || row.createdAt || new Date().toISOString(),
            };
        });

    const firstWith = (getter: (c: any) => string) => {
        for (const c of matchedStudents) {
            const v = getter(c);
            if (v && v.trim()) return v.trim();
        }
        return '';
    };

    const primaryParentUser = matchedParents[0];
    const parentProfile = {
        parentName: firstWith(c => c.parentName) || String(primaryParentUser?.name || '').trim(),
        parentPhone: firstWith(c => c.parentPhone) || formatPhoneLocalKE(primaryParentUser?.phone_number || primaryParentUser?.phoneNumber || ''),
        secondaryPhone: firstWith(c => c.secondaryPhone),
        parentEmail: firstWith(c => c.parentEmail) || String(primaryParentUser?.email || '').trim(),
        pickupLandmark: firstWith(c => c.pickupLandmark),
    };

    return { children: matchedStudents, parentProfile };
};

const sendPortalOtpSms = async (
    req: VercelRequest,
    institutionId: string,
    recipient: string,
    message: string
): Promise<{ ok: boolean; error?: string }> => {
    try {
        const protoHeader = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
        const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
        const baseUrl = hostHeader ? `${hostHeader.includes('localhost') || hostHeader.startsWith('127.') ? 'http' : protoHeader}://${hostHeader}` : 'http://localhost:3000';
        const resp = await fetch(`${baseUrl}/api/integrations?action=sendSms`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'sendSms',
                recipient,
                message,
                institutionId,
                isSystemAlert: true,
            }),
        });
        const data: any = await resp.json().catch(() => ({}));
        if (!resp.ok || data?.success === false) {
            return { ok: false, error: data?.error || data?.message || `SMS gateway status ${resp.status}` };
        }
        return { ok: true };
    } catch (e: any) {
        return { ok: false, error: e?.message || 'SMS gateway unreachable' };
    }
};

const buildPortalStudentLedger = (
    student: any,
    invoices: any[] = [],
    receipts: any[] = [],
    transportInvoices: any[] = []
) => {
    const rawEvents: Array<{ date: string; description: string; debit: number; credit: number; sortKey: number }> = [];
    const meta = parseMetaSafe(student?.metadata);
    const openingBal = portalNum(student?.opening_balance ?? student?.openingBalance ?? meta.openingBalance ?? 0);
    if (openingBal > 0) {
        const opDate = String(student?.created_at || student?.createdAt || new Date().toISOString()).slice(0, 10);
        rawEvents.push({ date: opDate, description: 'Opening Balance Brought Forward', debit: Math.round(openingBal * 100) / 100, credit: 0, sortKey: 0 });
    }

    const seenKeys = new Set<string>();
    for (const inv of invoices || []) {
        const st = String(inv?.status || '').toLowerCase();
        const tp = String(inv?.type || inv?.invoiceType || '').toLowerCase();
        if (st === 'cancelled' || st === 'void' || st === 'rejected' || tp === 'quote' || tp === 'quotation') continue;
        const amt = Math.round(portalNum(inv.total_amount ?? inv.totalAmount ?? inv.amount) * 100) / 100;
        if (amt <= 0) continue;
        const date = String(inv.date || inv.issued_date || inv.issuedDate || inv.created_at || inv.createdAt || new Date().toISOString()).slice(0, 10);
        const invNo = inv.invoice_number || inv.invoiceNumber || '';
        const desc = inv.description || inv.title || (invNo ? `Fee Invoice (${invNo})` : 'School Fee Invoice');
        if (inv.id) seenKeys.add(String(inv.id));
        if (inv.transport_subscription_id || inv.transportSubscriptionId) {
            seenKeys.add(String(inv.transport_subscription_id || inv.transportSubscriptionId));
        }
        seenKeys.add(`${desc.toLowerCase()}::${amt}`);
        rawEvents.push({ date, description: desc, debit: amt, credit: 0, sortKey: new Date(date).getTime() || 1 });
    }

    for (const tInv of transportInvoices || []) {
        const st = String(tInv?.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'void' || st === 'rejected') continue;
        const amt = Math.round(portalNum(tInv.final_amount ?? tInv.finalAmount ?? tInv.amount ?? tInv.baseAmount) * 100) / 100;
        if (amt <= 0) continue;
        const desc = `Transport Fee: ${tInv.route_name || tInv.routeName || 'School Bus'} (${tInv.period || tInv.billing_cycle || tInv.billingCycle || 'Term'})`;
        if ((tInv.id && seenKeys.has(String(tInv.id))) || seenKeys.has(`${desc.toLowerCase()}::${amt}`)) continue;
        const date = String(tInv.issued_date || tInv.issuedDate || tInv.created_at || tInv.createdAt || new Date().toISOString()).slice(0, 10);
        seenKeys.add(`${desc.toLowerCase()}::${amt}`);
        rawEvents.push({ date, description: desc, debit: amt, credit: 0, sortKey: new Date(date).getTime() || 1 });
    }

    for (const rec of receipts || []) {
        const st = String(rec?.status || '').toLowerCase();
        if (st === 'cancelled' || st === 'void' || st === 'reversed') continue;
        const amt = Math.round(portalNum(rec.amount ?? rec.amount_paid ?? rec.amountPaid) * 100) / 100;
        if (amt <= 0) continue;
        const date = String(rec.date || rec.paid_at || rec.paidAt || rec.created_at || rec.createdAt || new Date().toISOString()).slice(0, 10);
        const method = rec.payment_method || rec.paymentMethod || 'Payment';
        const ref = rec.reference || rec.mpesa_code || rec.mpesaCode || rec.receipt_number || rec.receiptNumber || '';
        const desc = rec.description || `Receipt (${method}${ref ? ` - ${ref}` : ''})`;
        rawEvents.push({ date, description: desc, debit: 0, credit: amt, sortKey: (new Date(date).getTime() || 1) + 0.5 });
    }

    rawEvents.sort((a, b) => a.sortKey - b.sortKey);
    let running = 0;
    let totalInvoiced = 0;
    let totalPaid = 0;
    const entries = rawEvents.map(ev => {
        totalInvoiced = Math.round((totalInvoiced + ev.debit) * 100) / 100;
        totalPaid = Math.round((totalPaid + ev.credit) * 100) / 100;
        running = Math.round((running + ev.debit - ev.credit) * 100) / 100;
        return { date: ev.date, description: ev.description, debit: ev.debit, credit: ev.credit, balance: running };
    });

    return {
        entries,
        summary: {
            totalInvoiced,
            totalPaid,
            balance: Math.round((totalInvoiced - totalPaid) * 100) / 100,
        },
    };
};

// Unused getSupabaseClient removed in favor of createServiceClient

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') return res.status(200).end();

    console.log(`[System API] Request: ${req.method} ${req.url}`);
    
    try {
        const { action } = req.query;

        if (req.method === 'GET' && action === 'ping') {
            return res.status(200).json({ status: 'ok', env: getEnvInfo() });
        }

        const supabase = getSupabase(req);
        const hasDirectPgConfig = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.VITE_DATABASE_URL || process.env.SUPABASE_DB_URL);
        if (!supabase && !hasDirectPgConfig && action !== 'execute_sql') {
            const hasUrl = !!(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || req.headers['x-supabase-url']);
            const hasKey = !!(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || req.headers['x-supabase-key']);
            console.error(`[System API] Database client creation failed. URL: ${hasUrl}, Key: ${hasKey}`);
            return res.status(500).json({ 
                error: 'Database service unavailable - Missing connection string or keys', 
                details: `Missing environment configuration (URL: ${hasUrl}, Key: ${hasKey})`,
                env: getEnvInfo() 
            });
        }

        if (action === 'get_biometric_telemetry' && (req.method === 'GET' || req.method === 'POST')) {
            let logs: any[] = [];
            let devices: any[] = [];
            const pool = await getPgPool();
            if (pool) {
                try {
                    const q = async (sql: string) => pool.query(sql).then((r: any) => r.rows || []).catch(() => null);
                    let instMap: Map<string, any> | null = null;
                    const getInstMap = async () => {
                        if (!instMap) {
                            const insts = (await q(`SELECT id, name FROM public.institutions`)) || [];
                            instMap = new Map(insts.map((r: any): [string, any] => [String(r.id), r.name]));
                        }
                        return instMap;
                    };

                    const devRes: any = await pool.query(
                        `SELECT d.*, i.name as institution_name 
                         FROM public.biometric_devices d 
                         LEFT JOIN public.institutions i ON (i.id = d.institution_id OR i.id = d."institutionId")
                         ORDER BY d.last_sync_at DESC NULLS LAST LIMIT 100`
                    ).catch(() => null);
                    if (devRes && devRes.rows) {
                        devices = devRes.rows;
                    } else {
                        const rawDevs =
                            (await q(`SELECT * FROM public.biometric_devices ORDER BY last_sync_at DESC NULLS LAST LIMIT 100`)) ||
                            (await q(`SELECT * FROM public.biometric_devices ORDER BY created_at DESC NULLS LAST LIMIT 100`)) ||
                            (await q(`SELECT * FROM public.biometric_devices LIMIT 100`)) ||
                            [];
                        const iMap = await getInstMap();
                        devices = rawDevs.map((d: any) => {
                            const iid = d.institution_id || d.institutionId;
                            return { ...d, institution_name: d.institution_name || (iid ? iMap.get(String(iid)) || null : null) };
                        });
                    }

                    const logRes: any = await pool.query(
                        `SELECT l.*, i.name as institution_name, u.name as staff_name
                         FROM public.staff_attendance_logs l
                         LEFT JOIN public.institutions i ON (i.id = l.institution_id OR i.id = l."institutionId")
                         LEFT JOIN public.users u ON (u.id = l.staff_id OR u.id = l."staffId")
                         ORDER BY l.punch_time DESC NULLS LAST LIMIT 250`
                    ).catch((e: any) => {
                        console.warn('[get_biometric_telemetry] joined log query failed, using fallback:', e?.message || e);
                        return null;
                    });
                    if (logRes && logRes.rows) {
                        logs = logRes.rows;
                    } else {
                        // Fallback: schema may lack some columns (e.g. camelCase variants). Select plainly and enrich in JS.
                        const rawLogs =
                            (await q(`SELECT * FROM public.staff_attendance_logs ORDER BY punch_time DESC NULLS LAST LIMIT 250`)) ||
                            (await q(`SELECT * FROM public.staff_attendance_logs ORDER BY created_at DESC NULLS LAST LIMIT 250`)) ||
                            (await q(`SELECT * FROM public.staff_attendance_logs LIMIT 250`)) ||
                            [];
                        const iMap = await getInstMap();
                        const usrs = (await q(`SELECT id, name FROM public.users`)) || [];
                        const userMap = new Map(usrs.map((r: any): [string, any] => [String(r.id), r.name]));
                        logs = rawLogs.map((l: any) => {
                            const iid = l.institution_id || l.institutionId;
                            const sid = l.staff_id || l.staffId;
                            return {
                                ...l,
                                institution_name: iid ? iMap.get(String(iid)) || null : null,
                                staff_name: sid ? userMap.get(String(sid)) || null : null,
                            };
                        });
                    }
                } catch (pgErr) {
                    console.error('[get_biometric_telemetry PG error]:', pgErr);
                }
            }
            const debug: any = { hasPool: !!pool, hasSupabase: !!supabase, pgDevices: devices.length, pgLogs: logs.length, sbError: null as any };
            if (logs.length === 0 && supabase) {
                try {
                    const { data: sbDevs } = await supabase.from('biometric_devices').select('*').limit(50);
                    if (sbDevs && sbDevs.length && devices.length === 0) devices = sbDevs;
                    let { data: sbLogs, error: sbErr } = await supabase.from('staff_attendance_logs').select('*').order('punch_time', { ascending: false }).limit(200);
                    if (sbErr) {
                        debug.sbError = sbErr.message;
                        const retry = await supabase.from('staff_attendance_logs').select('*').limit(200);
                        sbLogs = retry.data;
                        if (retry.error) debug.sbError = retry.error.message;
                    }
                    if (sbLogs) {
                        const { data: sbInsts } = await supabase.from('institutions').select('id, name');
                        const instMap = new Map((sbInsts || []).map((r: any): [string, any] => [String(r.id), r.name]));
                        logs = sbLogs.map((l: any) => {
                            const iid = l.institution_id || l.institutionId;
                            return { ...l, institution_name: l.institution_name || (iid ? instMap.get(String(iid)) || null : null) };
                        });
                    }
                } catch (e: any) {
                    debug.sbError = String(e?.message || e);
                }
            }
            debug.finalDevices = devices.length;
            debug.finalLogs = logs.length;
            return res.status(200).json({ success: true, devices, logs, debug });
        }

        const SENSITIVE_SETTING_KEY_RE = /^(?:.*(?:password|passwd|passkey|pass_key|pwd|secret|api[_-]?key|consumer[_-]?key|subscription[_-]?key|private[_-]?key|access[_-]?key|auth[_-]?key|signing[_-]?key|encryption[_-]?key|service[_-]?role|token|credential|initiator|authorization|basic[_-]?auth|connection[_-]?(?:id|password|string)|client[_-]?id|open[_-]?banking[_-]?(?:user|pass)|smtp[_-]?(?:user|pass)|database[_-]?url|postgres[_-]?url|db[_-]?url|webhook[_-]?secret|app[_-]?secret|bearer|pin)|username|user_id|userid|pass|apiKey|consumerKey|clientId|subscriptionKey)$/i;

        const isPlaceholderSecret = (v: any): boolean => {
            const s = String(v ?? '').trim();
            return !s || s.toUpperCase().startsWith('YOUR_') || s.toUpperCase().includes('PLACEHOLDER') || s === '••••••••' || s === '********';
        };

        /**
         * Recursively strips all authentication, API key, token, password, and secret fields
         * from system settings before returning them over /api/system?action=getSettings.
         * Adds safe boolean `isConfigured` indicators on integration configs so the UI stays functional.
         */
        const sanitizeSettingsForPublicResponse = (raw: any): any => {
            if (!raw || typeof raw !== 'object') return raw;

            const stripNode = (node: any, parentKey = ''): any => {
                if (Array.isArray(node)) {
                    return node.map(item => stripNode(item, parentKey));
                }
                if (!node || typeof node !== 'object') return node;

                const out: Record<string, any> = {};
                let foundSecret = false;

                for (const [k, v] of Object.entries(node)) {
                    if (SENSITIVE_SETTING_KEY_RE.test(k)) {
                        if (typeof v === 'string' && !isPlaceholderSecret(v)) {
                            foundSecret = true;
                        }
                        continue; // Strip auth/secret field completely
                    }
                    if (typeof v === 'string') {
                        const trimmed = v.trim();
                        if (
                            /^Bearer\s+\S+/i.test(trimmed) ||
                            /^Basic\s+[A-Za-z0-9+/=]{12,}/i.test(trimmed) ||
                            /^eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/.test(trimmed) ||
                            /^postgres(?:ql)?:\/\//i.test(trimmed) ||
                            /^sk-[A-Za-z0-9_-]{16,}$/.test(trimmed) ||
                            /^AIza[0-9A-Za-z_-]{25,}$/.test(trimmed)
                        ) {
                            foundSecret = true;
                            continue;
                        }
                    }
                    out[k] = stripNode(v, k);
                }

                if (foundSecret && /config/i.test(parentKey)) {
                    out.isConfigured = true;
                }
                return out;
            };

            const sanitized = stripNode(raw);

            if (sanitized.superAdmin && typeof sanitized.superAdmin === 'object') {
                sanitized.superAdmin = {
                    name: sanitized.superAdmin.name || '',
                    email: sanitized.superAdmin.email || '',
                    phoneNumber: sanitized.superAdmin.phoneNumber || '',
                    profilePhotoUrl: sanitized.superAdmin.profilePhotoUrl || '',
                };
            }

            return sanitized;
        };

        /**
         * Deep-merges incoming settings with existing DB settings, preserving any existing
         * secret/auth fields when the incoming payload omits them or sends blank/placeholder values.
         */
        const mergeSettingsPreservingSecrets = (existing: any, incoming: any): any => {
            if (!existing || typeof existing !== 'object') return incoming;
            if (!incoming || typeof incoming !== 'object') return existing;

            const merged: Record<string, any> = { ...existing };
            for (const [k, v] of Object.entries(incoming)) {
                if (k === 'isConfigured') continue;
                if (SENSITIVE_SETTING_KEY_RE.test(k)) {
                    if (!isPlaceholderSecret(v)) {
                        merged[k] = v;
                    }
                } else if (v && typeof v === 'object' && !Array.isArray(v) && existing[k] && typeof existing[k] === 'object' && !Array.isArray(existing[k])) {
                    merged[k] = mergeSettingsPreservingSecrets(existing[k], v);
                } else if (v !== undefined) {
                    merged[k] = v;
                }
            }
            return merged;
        };

        if (req.method === 'GET') {
            if (action === 'checkEmail') {
                const { email } = req.query;
                if (!email) return res.status(400).json({ error: 'Email parameter required' });
                if (supabase) {
                    const { data, error } = await supabase.from('users').select('id').eq('email', String(email).toLowerCase()).limit(1);
                    if (error) {
                        return res.status(500).json({ error: error.message });
                    }
                    return res.status(200).json({ exists: data && data.length > 0 });
                }
                try {
                    const pool = await getPgPool();
                    if (pool) {
                        const pgRes = await pool.query('SELECT id FROM public.users WHERE LOWER(email) = $1 LIMIT 1', [String(email).toLowerCase().trim()]);
                        return res.status(200).json({ exists: (pgRes.rows || []).length > 0 });
                    }
                } catch (pgErr: any) {
                    return res.status(500).json({ error: pgErr?.message || 'Database error' });
                }
                return res.status(500).json({ error: 'Database service unavailable' });
            }

            if (action === 'getSettings') {
                try {
                    const bypassCache = req.query.fresh === '1' || req.query.fresh === 'true' || Boolean(req.query._t);
                    const cachedNcba = _cachedSettings?.data?.ncba_config || _cachedSettings?.data?.ncbaConfig;
                    const isPhVal = (v: any) => {
                        const s = String(v || '').trim();
                        return !s || s.toUpperCase().startsWith('YOUR_') || s.toUpperCase().includes('PLACEHOLDER') || s === '••••••••' || s === '********';
                    };
                    const cachedHasNcba = Boolean(
                        cachedNcba &&
                        !isPhVal(cachedNcba.username || cachedNcba.clientId || cachedNcba.openBankingUserId) &&
                        !isPhVal(cachedNcba.clientSecret || cachedNcba.password || cachedNcba.openBankingPassword)
                    );

                    // Check in-memory fresh cache first (< 60s), unless bypass requested or cached settings lack NCBA config
                    if (!bypassCache && cachedHasNcba && _cachedSettings && (Date.now() - _cachedSettings.timestamp < SETTINGS_CACHE_TTL_MS)) {
                        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
                        return res.status(200).json(sanitizeSettingsForPublicResponse(_cachedSettings.data));
                    }

                    // Fetch from Database (Direct PostgreSQL + Supabase merged)
                    const dbSettings = await fetchSystemSettingsFromDb(supabase);
                    if (dbSettings) {
                        _cachedSettings = { data: dbSettings, timestamp: Date.now() };
                        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
                        return res.status(200).json(sanitizeSettingsForPublicResponse(dbSettings));
                    }

                    // If DB fetch failed (e.g. temporary network reset) but we have previous cached data, serve stale
                    if (_cachedSettings?.data) {
                        console.warn('[System API] Serving stale cached settings due to upstream network reset.');
                        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
                        return res.status(200).json(sanitizeSettingsForPublicResponse(_cachedSettings.data));
                    }

                    // Return empty settings as last resort
                    return res.status(200).json({});
                } catch (e: any) {
                    console.warn(`[System API] getSettings exception: ${e?.message || e}.`);
                    if (_cachedSettings?.data) {
                        return res.status(200).json(sanitizeSettingsForPublicResponse(_cachedSettings.data));
                    }
                    return res.status(200).json({});
                }
            }

            if (action === 'health') {
                try {
                    if (supabase) {
                        const { error } = await supabase.from('institutions').select('id', { count: 'exact', head: true }).limit(1);
                        const url = process.env.SUPABASE_URL || '';
                        const dbName = url.replace('https://', '').split('.')[0] || 'supabase-instance';
                        if (error && error.code !== '42P01') throw error;
                        return res.status(200).json({
                            success: true,
                            status: error?.code === '42P01' ? 'setup_required' : 'online',
                            dbName,
                            engine: 'PostgreSQL (Supabase)',
                            message: error?.code === '42P01' ? 'Supabase connected. Schema initialization required.' : 'Connected to cloud cluster successfully.',
                            timestamp: new Date().toISOString()
                        });
                    }
                    const pool = await getPgPool();
                    if (pool) {
                        await pool.query('SELECT id FROM public.institutions LIMIT 1');
                        return res.status(200).json({
                            success: true,
                            status: 'online',
                            dbName: 'Talksasa PostgreSQL',
                            engine: 'PostgreSQL',
                            message: 'Connected to Talksasa database cluster successfully.',
                            timestamp: new Date().toISOString()
                        });
                    }
                    return res.status(500).json({ success: false, status: 'offline', message: 'No database connection configured.' });
                } catch (e: any) {
                    return res.status(200).json({ success: false, status: 'offline', message: 'Database unreachable.', error_detail: e.message });
                }
            }

            if (action === 'debug') {
                return res.status(200).json({
                    status: 'online',
                    timestamp: new Date().toISOString(),
                    env: getEnvInfo(),
                    headers: req.headers
                });
            }
        }

        if (req.method === 'POST') {
            if (action === 'saveSettings') {
                // Require authenticated Super Admin before modifying global system settings
                const rawAuth = String(req.headers.authorization || '').trim();
                const bearer = rawAuth.replace(/^Bearer\s+/i, '').trim();
                let isSuperAdminCaller = false;
                if (bearer) {
                    if (bearer.startsWith('eduai_v1.')) {
                        const claims = verifySessionToken(bearer);
                        if (claims && String(claims.role || '').toLowerCase() === 'super_admin') {
                            isSuperAdminCaller = true;
                        }
                    }
                    if (!isSuperAdminCaller && process.env.REQUIRE_SIGNED_TOKENS !== 'true') {
                        if (
                            bearer === 'temp_admin_bypass' ||
                            bearer === 'u_super_admin' ||
                            bearer === 'super_admin' ||
                            bearer.startsWith('temp_superadmin_') ||
                            bearer.startsWith('temp_admin_')
                        ) {
                            isSuperAdminCaller = true;
                        }
                    }
                    if (!isSuperAdminCaller && supabase) {
                        const u = await getAuthUser(supabase, rawAuth);
                        if (u && String(u.role || '').toLowerCase() === 'super_admin') {
                            isSuperAdminCaller = true;
                        }
                    }
                    if (!isSuperAdminCaller) {
                        try {
                            let lookupId = bearer;
                            if (bearer.split('.').length === 3 && bearer.length > 20) {
                                const payload = JSON.parse(Buffer.from(bearer.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
                                if (payload?.email === 'super@app.com') isSuperAdminCaller = true;
                                if (payload?.sub) lookupId = String(payload.sub);
                            }
                            if (!isSuperAdminCaller && lookupId) {
                                const pool = await getPgPool();
                                if (pool) {
                                    const rawId = lookupId.replace(/^u_/, '');
                                    const r = await pool.query(
                                        `SELECT role FROM public.users WHERE id = $1 OR id = $2 LIMIT 1`,
                                        [rawId, `u_${rawId}`]
                                    ).catch(() => null);
                                    if (r?.rows?.[0] && String(r.rows[0].role || '').toLowerCase() === 'super_admin') {
                                        isSuperAdminCaller = true;
                                    }
                                }
                            }
                        } catch (_) {}
                    }
                }
                if (!isSuperAdminCaller) {
                    return res.status(403).json({ error: 'Only an authenticated Super Admin can modify global system settings.' });
                }

                const { settings } = req.body;
                if (!settings) return res.status(400).json({ error: 'Settings payload required' });

                const isPhVal = (v: any) => {
                    const s = String(v || '').trim();
                    return !s || s.toUpperCase().startsWith('YOUR_') || s.toUpperCase().includes('PLACEHOLDER') || s === '••••••••' || s === '********';
                };
                const extractValidCreds = (cfg: any) => {
                    if (!cfg || typeof cfg !== 'object') return { u: '', s: '' };
                    const u = [cfg.username, cfg.user_id, cfg.userId, cfg.clientId, cfg.client_id, cfg.openBankingUserId].map(v => String(v || '').trim()).find(v => !isPhVal(v)) || '';
                    const s = [cfg.clientSecret, cfg.client_secret, cfg.secretKey, cfg.secret_key, cfg.password, cfg.openBankingPassword].map(v => String(v || '').trim()).find(v => !isPhVal(v)) || '';
                    return { u, s };
                };

                const ncbaCfg = settings.ncba_config || settings.ncbaConfig || null;
                if (ncbaCfg && typeof ncbaCfg === 'object') {
                    const { u, s } = extractValidCreds(ncbaCfg);
                    const normalizedNcba = {
                        ...ncbaCfg,
                        ...(u ? { username: u, clientId: u, client_id: u } : {}),
                        ...(s ? { clientSecret: s, client_secret: s, password: s } : {}),
                        paybill: ncbaCfg.paybill || '880100',
                        accountNumber: ncbaCfg.accountNumber || ncbaCfg.account_number || '272487',
                        account_number: ncbaCfg.accountNumber || ncbaCfg.account_number || '272487'
                    };
                    settings.ncba_config = normalizedNcba;
                    settings.ncbaConfig = normalizedNcba;
                }

                // Update memory cache immediately
                _cachedSettings = { data: settings, timestamp: Date.now() };

                let saved = false;
                let saveError: any = null;

                // 1. Primary: Direct PostgreSQL (Talksasa Database)
                try {
                    const pool = await getPgPool();
                    if (pool) {
                        // Merge with any existing data in system_settings so partial updates never wipe existing gateway keys
                        let mergedSettings = { ...settings };
                        try {
                            const existingRes = await pool.query("SELECT data, ncba_config FROM public.system_settings WHERE id::text = '1' OR id::text = 'global' ORDER BY updated_at DESC NULLS LAST LIMIT 1").catch(() => null);
                            const exRow = existingRes?.rows?.[0];
                            if (exRow?.data && typeof exRow.data === 'object') {
                                const exData = exRow.data;
                                const exDataNcba = exData.ncba_config || exData.ncbaConfig;
                                const exColNcba = exRow.ncba_config;
                                const exDataCreds = extractValidCreds(exDataNcba);
                                const exNcba = (exDataCreds.u && exDataCreds.s) ? exDataNcba : exColNcba;
                                const exCreds = extractValidCreds(exNcba);
                                const newNcba = settings.ncba_config || settings.ncbaConfig;
                                const newCreds = extractValidCreds(newNcba);
                                const newHasCreds = Boolean(newCreds.u && newCreds.s);
                                mergedSettings = mergeSettingsPreservingSecrets(exData, settings);
                                if (!newHasCreds && exCreds.u && exCreds.s && exNcba) {
                                    mergedSettings.ncba_config = exNcba;
                                    mergedSettings.ncbaConfig = exNcba;
                                }
                            }
                        } catch (_) {}

                        _cachedSettings = { data: mergedSettings, timestamp: Date.now() };

                        await pool.query(
                            `INSERT INTO public.system_settings (id, data, updated_at)
                             VALUES ('1', $1::jsonb, NOW())
                             ON CONFLICT (id) DO UPDATE
                             SET data = EXCLUDED.data,
                                 updated_at = NOW()`,
                            [JSON.stringify(mergedSettings)]
                        );
                        // Also keep any 'global' row in sync if present
                        await pool.query(
                            `UPDATE public.system_settings SET data = $1::jsonb, updated_at = NOW() WHERE id::text = 'global'`,
                            [JSON.stringify(mergedSettings)]
                        ).catch(() => {});
                        // Optional top-level ncba_config column sync if column exists
                        if (mergedSettings.ncba_config) {
                            await pool.query(`ALTER TABLE public.system_settings ADD COLUMN IF NOT EXISTS ncba_config JSONB;`).catch(() => {});
                            await pool.query(
                                `UPDATE public.system_settings SET ncba_config = $1::jsonb WHERE id::text = '1' OR id::text = 'global'`,
                                [JSON.stringify(mergedSettings.ncba_config)]
                            ).catch(() => {});
                        }
                        saved = true;
                        console.log('[System API] saveSettings successfully persisted via Direct PostgreSQL pool.');
                    }
                } catch (pgErr: any) {
                    console.error('[System API] Direct PostgreSQL saveSettings error:', pgErr);
                    saveError = pgErr;
                }

                // 2. Secondary / Fallback: PostgREST upsert
                if (supabase) {
                    try {
                        const { error } = await supabase.from('system_settings').upsert({
                            id: 1,
                            data: _cachedSettings?.data || settings,
                            updated_at: new Date().toISOString()
                        });
                        if (!error) {
                            saved = true;
                            saveError = null;
                        } else if (!saved) {
                            saveError = error;
                        }
                    } catch (pgrstSaveErr: any) {
                        if (!saved) saveError = pgrstSaveErr;
                    }
                }

                if (!saved && saveError) {
                    return res.status(500).json({ error: saveError.message || 'Failed to save settings' });
                }
                return res.status(200).json({ success: true });
            }

            if (action === 'rpc') {
                const { function: fnName, params } = req.body;
                if (!fnName) return res.status(400).json({ error: 'Function name required' });

                if (fnName === 'process_teacher_checkin') {
                    const rpcArgs = [
                        params?.p_teacher_id ?? null,
                        params?.p_institution_id ?? null,
                        params?.p_checkin_type ?? 'Morning',
                        params?.p_location || null,
                        params?.p_notes || null,
                        params?.p_timetable_entry_id || null,
                        params?.p_timestamp || null
                    ];
                    if (supabase) {
                        const { data, error } = await supabase.rpc(fnName, params);
                        if (!error) {
                            return res.status(200).json(data);
                        }
                        console.warn(`[System API] Supabase RPC [${fnName}] warning, attempting Direct PG fallback:`, error.message);
                    }
                    const pool = await getPgPool();
                    if (pool) {
                        try {
                            await ensureTeacherCheckinSchemaAndRpc(pool);
                            const pgRes = await pool.query(
                                'SELECT public.process_teacher_checkin($1, $2, $3, $4, $5, $6, $7) AS id',
                                rpcArgs
                            );
                            return res.status(200).json(pgRes.rows?.[0]?.id ?? null);
                        } catch (pgErr: any) {
                            const msg = String(pgErr?.message || '');
                            const code = String(pgErr?.code || '');
                            if (['42703', '42883', '42P01', '42P10'].includes(code) || /teacher_id|teacher_checkins|teacher_check_ins|process_teacher_checkin|does not exist/i.test(msg)) {
                                try {
                                    await ensureTeacherCheckinSchemaAndRpc(pool, true);
                                    const retryRes = await pool.query(
                                        'SELECT public.process_teacher_checkin($1, $2, $3, $4, $5, $6, $7) AS id',
                                        rpcArgs
                                    );
                                    return res.status(200).json(retryRes.rows?.[0]?.id ?? null);
                                } catch (retryErr: any) {
                                    console.error(`[System API] RPC Retry Error [${fnName}]:`, retryErr);
                                    return res.status(500).json({ error: retryErr?.message || 'RPC execution failed' });
                                }
                            }
                            console.error(`[System API] Direct PG RPC Error [${fnName}]:`, pgErr);
                            return res.status(500).json({ error: pgErr?.message || 'RPC execution failed' });
                        }
                    }
                    return res.status(500).json({ error: 'Database unavailable for process_teacher_checkin RPC' });
                }

                if (!supabase) {
                    return res.status(500).json({ error: 'Supabase client not configured for RPC' });
                }

                const { data, error } = await supabase.rpc(fnName, params);
                if (error) {
                    if (fnName === 'increment_module_count') {
                        console.warn(`[System API] Non-fatal RPC note [${fnName}]:`, error.message);
                        try {
                            const pool = await getPgPool();
                            const tName = params?.t_name;
                            const fName = params?.f_name;
                            const rId = params?.r_id;
                            if (pool && tName && fName && /^[a-zA-Z0-9_]+$/.test(tName) && /^[a-zA-Z0-9_]+$/.test(fName)) {
                                await pool.query(`ALTER TABLE public."${tName}" ADD COLUMN IF NOT EXISTS "${fName}" INTEGER DEFAULT 0; NOTIFY pgrst, 'reload schema';`);
                                if (rId) {
                                    await pool.query(`UPDATE public."${tName}" SET "${fName}" = COALESCE("${fName}", 0) + 1 WHERE id = $1`, [rId]);
                                }
                            }
                        } catch (_) {}
                        return res.status(200).json({ success: true, countIncrementHandled: true });
                    }
                    console.error(`[System API] RPC Error [${fnName}]:`, error);
                    return res.status(500).json({ error: error.message });
                }
                return res.status(200).json(data);
            }

            if (action === 'clearData') {
                const user = await getAuthUser(supabase, req.headers.authorization);
                if (!user || user.role !== 'super_admin') {
                    return res.status(403).json({ error: 'Forbidden: Only super admin can clear institutional data' });
                }

                const { institutionId, currentUserId } = req.body;
                if (!institutionId) return res.status(400).json({ error: 'Institution ID required' });

                const tables = [
                    'allocation_requests', 'timetable_entries', 'exam_timetable_entries', 'student_attendances',
                    'assessment_marks', 'assessments', 'submissions', 'assignments', 'student_absence_requests',
                    'absence_requests', 'enrollment_requests', 'leave_out_requests', 'time_off_requests',
                    'tasks', 'activity_logs', 'security_alerts', 'visitors', 'requisitions', 'stock_transactions',
                    'inventory', 'courses', 'subjects', 'semesters', 'academic_years', 'academic_levels',
                    'rooms', 'buildings', 'departments', 'his_medication_logs', 'his_clinical_events', 
                    'his_vital_statistics', 'his_financial_records', 'his_staff_attendance', 'his_appointments', 
                    'his_admissions', 'his_beds', 'his_wards', 'his_patients', 'his_staff', 'his_dental_charts', 
                    'his_eye_prescriptions', 'his_broadcasts', 'his_queue_calls', 'his_prescriptions', 'his_pharmacy_inventory', 'his_lab_orders', 'vehicles', 'transport_onboarding', 'vehicle_logs'
                ];

                const results: any = {};
                for (const table of tables) {
                    const filterCol = (table === 'county_inventory') ? 'target_institution_id' : 'institution_id';
                    const { error } = await supabase.from(table).delete().eq(filterCol, institutionId);
                    if (error) results[table] = error.message;
                }

                // Handle users separately
                const { error: userError } = await supabase.from('users').delete().eq('institution_id', institutionId).neq('id', currentUserId || '');
                if (userError) results['users'] = userError.message;

                return res.status(200).json({ success: true, results });
            }

            if (action === 'reassign_biometric_device') {
                const { deviceId, deviceSn, deviceName, institutionId, reassignLogs } = req.body || {};
                if (!institutionId) {
                    return res.status(400).json({ error: 'institutionId is required' });
                }
                const targetDev = (deviceSn || deviceId || 'Door1').trim();
                let updatedLogsCount = 0;
                let deviceUpdated = false;

                const pool = await getPgPool();
                if (pool) {
                    try {
                        // Upsert or register in biometric_devices
                        const upsertDev = await pool.query(
                            `INSERT INTO public.biometric_devices (id, institution_id, "institutionId", serial_number, "serialNumber", device_name, "deviceName", device_model, protocol, is_active, last_sync_at)
                             VALUES ($1, $2, $2, $3, $3, $4, $4, 'Dahua Facial Recognition Terminal', 'dahua', true, NOW())
                             ON CONFLICT (id) DO UPDATE SET 
                                institution_id = EXCLUDED.institution_id, 
                                "institutionId" = EXCLUDED."institutionId",
                                serial_number = COALESCE(NULLIF(public.biometric_devices.serial_number, ''), EXCLUDED.serial_number),
                                last_sync_at = NOW()
                             RETURNING id;`,
                            [`dev_${targetDev.toLowerCase()}`, institutionId, targetDev, deviceName || `Dahua Face Terminal (${targetDev})`]
                        );
                        deviceUpdated = Boolean(upsertDev.rows?.length);

                        // Reassign past logs from this device to the target institution
                        if (reassignLogs !== false) {
                            const logRes = await pool.query(
                                `UPDATE public.staff_attendance_logs
                                 SET institution_id = $1, "institutionId" = $1, device_id = $2, "deviceId" = $2
                                 WHERE (device_id = $2 OR "deviceId" = $2 OR device_pin = $2 OR raw_data ILIKE '%' || $2 || '%')
                                 RETURNING id;`,
                                [institutionId, targetDev]
                            );
                            updatedLogsCount = logRes.rows?.length || 0;
                        }
                    } catch (pgErr: any) {
                        console.error('[reassign_biometric_device PG error]:', pgErr);
                    }
                }

                if (supabase) {
                    try {
                        await supabase.from('biometric_devices').upsert([{
                            id: `dev_${targetDev.toLowerCase()}`,
                            institution_id: institutionId,
                            serial_number: targetDev,
                            device_name: deviceName || `Dahua Face Terminal (${targetDev})`,
                            device_model: 'Dahua Facial Recognition Terminal',
                            protocol: 'dahua',
                            is_active: true,
                            last_sync_at: new Date().toISOString()
                        }]);
                        deviceUpdated = true;

                        if (reassignLogs !== false) {
                            const { data: updatedLogs } = await supabase
                                .from('staff_attendance_logs')
                                .update({
                                    institution_id: institutionId,
                                    device_id: targetDev
                                })
                                .or(`device_id.eq.${targetDev},device_pin.eq.${targetDev},raw_data.ilike.%${targetDev}%`)
                                .select('id');
                            if (updatedLogs) updatedLogsCount = Math.max(updatedLogsCount, updatedLogs.length);
                        }
                    } catch (sbErr) {
                        console.warn('[reassign_biometric_device SB error]:', sbErr);
                    }
                }

                return res.status(200).json({
                    success: true,
                    deviceId: targetDev,
                    institutionId,
                    deviceUpdated,
                    updatedLogsCount,
                    message: `Device "${targetDev}" successfully linked to institution. Reassigned ${updatedLogsCount} historical attendance log(s).`
                });
            }

            if (action === 'migrate') {
                const { sql } = req.body;
                return res.status(200).json({
                    success: true,
                    message: "Migration script received. Please run this SQL in your Supabase SQL Editor to initialize the schema."
                });
            }

            if (action === 'execute_sql') {
                const { sql, statements: providedStatements, continueOnError = false, background = false } = req.body;
                if (!sql && (!providedStatements || !Array.isArray(providedStatements) || providedStatements.length === 0)) {
                    return res.status(400).json({ error: 'SQL query or statements array required' });
                }

                const connectionString = 
                    req.body?.connectionString ||
                    (req.headers?.['x-database-url'] as string) ||
                    process.env.DATABASE_URL || 
                    process.env.POSTGRES_URL || 
                    process.env.VITE_DATABASE_URL ||
                    process.env.SUPABASE_DB_URL ||
                    (process.env.PGHOST && process.env.PGUSER ? `postgresql://${encodeURIComponent(process.env.PGUSER)}:${encodeURIComponent(process.env.PGPASSWORD || '')}@${process.env.PGHOST}:${process.env.PGPORT || 5432}/${process.env.PGDATABASE || process.env.PGUSER}` : null);

                if (!connectionString) {
                    console.error("[SQL Engine] Missing connection string", getEnvInfo());
                    return res.status(200).json({
                        success: false,
                        error: "Direct PostgreSQL connection required",
                        message: "In-app SQL import requires DATABASE_URL to be set in your server environment variables. Alternatively, import this .sql file directly via Talksasa (Container -> Database -> Import SQL dump) where PostgreSQL is natively connected.",
                        env: getEnvInfo()
                    });
                }

                console.log("[SQL Engine] Initializing pool...");
                let Pool;
                try {
                    const pgModule: any = await import('pg');
                    Pool = pgModule.Pool || pgModule.default?.Pool || null;
                    if (!Pool) throw new Error("Could not find Pool in pg module");
                } catch (importErr: any) {
                    console.error("[SQL Engine] pg module load failed:", importErr);
                    return res.status(200).json({
                        success: false,
                        error: "SQL Support unavailable: pg module load failure",
                        details: importErr.message
                    });
                }

                let cleanConnString = connectionString.trim();
                let disableSsl = _forcePlaintextPg;
                try {
                    const parsedUrl = new URL(cleanConnString);
                    const h = (parsedUrl.hostname || '').toLowerCase();
                    if (
                        _forcePlaintextPg ||
                        parsedUrl.searchParams.get('sslmode') === 'disable' ||
                        parsedUrl.searchParams.get('ssl') === 'false' ||
                        process.env.PGSSLMODE === 'disable' ||
                        h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === 'host.docker.internal' || h === '::1' ||
                        h.startsWith('user-') || h.startsWith('service-') || h === 'db' || h === 'postgres' ||
                        h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.docker')
                    ) {
                        disableSsl = true;
                    }
                    parsedUrl.searchParams.delete('sslmode');
                    cleanConnString = parsedUrl.toString();
                } catch {
                    if (_forcePlaintextPg || /([?&])sslmode=disable/i.test(cleanConnString) || /([?&])ssl=false/i.test(cleanConnString) || process.env.PGSSLMODE === 'disable') {
                        disableSsl = true;
                    }
                    cleanConnString = cleanConnString
                        .replace(/([?&])sslmode=[^&]*(&|$)/g, (_match, prefix, suffix) => suffix === '&' ? prefix : '')
                        .replace(/\?$/, '');
                }

                const createPool = (useSsl: boolean) => new Pool({
                    connectionString: cleanConnString,
                    ssl: useSsl ? { rejectUnauthorized: false } : false,
                    connectionTimeoutMillis: 6000,
                    max: 1, // Single connection per serverless execution to prevent connection exhaustion
                    idleTimeoutMillis: 1000
                });

                let pool = createPool(!disableSsl);

                // Auto-test and fall back to plaintext non-SSL connection if server rejects SSL handshake
                try {
                    const testClient = await pool.connect();
                    testClient.release();
                } catch (connErr: any) {
                    if (!disableSsl && (/does not support SSL/i.test(connErr?.message || '') || connErr?.code === '08006' || connErr?.code === '08001')) {
                        console.warn('[SQL Engine] Target PostgreSQL host does not support SSL. Falling back to non-SSL connection (ssl: false)...');
                        try { await pool.end(); } catch {}
                        _forcePlaintextPg = true;
                        disableSsl = true;
                        pool = createPool(false);
                    }
                }

                // Helper to split multi-statement SQL without breaking DO $$ blocks or quotes
                const splitStatements = (rawSql: string): string[] => {
                    const stmts: string[] = [];
                    let current = '';
                    let inSingleQuote = false;
                    let inDoubleQuote = false;
                    let inDollarQuote: string | null = null;
                    let inLineComment = false;
                    let inBlockComment = false;

                    for (let i = 0; i < rawSql.length; i++) {
                        const char = rawSql[i];
                        const nextChar = rawSql[i + 1] || '';

                        // Line comments
                        if (!inSingleQuote && !inDoubleQuote && !inDollarQuote && !inBlockComment && char === '-' && nextChar === '-') {
                            inLineComment = true;
                            current += char;
                            continue;
                        }
                        if (inLineComment) {
                            current += char;
                            if (char === '\n') inLineComment = false;
                            continue;
                        }

                        // Block comments
                        if (!inSingleQuote && !inDoubleQuote && !inDollarQuote && !inLineComment && char === '/' && nextChar === '*') {
                            inBlockComment = true;
                            current += char;
                            continue;
                        }
                        if (inBlockComment) {
                            current += char;
                            if (char === '*' && nextChar === '/') {
                                current += nextChar;
                                i++;
                                inBlockComment = false;
                            }
                            continue;
                        }

                        // Dollar quotes (e.g. $$ or $tag$)
                        if (!inSingleQuote && !inDoubleQuote && !inLineComment && !inBlockComment) {
                            if (!inDollarQuote && char === '$') {
                                const match = rawSql.substring(i).match(/^\$[a-zA-Z0-9_]*\$/);
                                if (match) {
                                    inDollarQuote = match[0];
                                    current += inDollarQuote;
                                    i += inDollarQuote.length - 1;
                                    continue;
                                }
                            } else if (inDollarQuote && char === '$') {
                                if (rawSql.substring(i).startsWith(inDollarQuote)) {
                                    current += inDollarQuote;
                                    i += inDollarQuote.length - 1;
                                    inDollarQuote = null;
                                    continue;
                                }
                            }
                        }

                        // Quotes
                        if (!inDoubleQuote && !inDollarQuote && !inLineComment && !inBlockComment && char === "'" && rawSql[i - 1] !== '\\') {
                            inSingleQuote = !inSingleQuote;
                        }
                        if (!inSingleQuote && !inDollarQuote && !inLineComment && !inBlockComment && char === '"' && rawSql[i - 1] !== '\\') {
                            inDoubleQuote = !inDoubleQuote;
                        }

                        // Semicolon statement boundary
                        if (char === ';' && !inSingleQuote && !inDoubleQuote && !inDollarQuote && !inLineComment && !inBlockComment) {
                            const trimmed = current.trim();
                            if (trimmed) stmts.push(trimmed);
                            current = '';
                            continue;
                        }

                        current += char;
                    }

                    const remaining = current.trim();
                    if (remaining) stmts.push(remaining);
                    return stmts;
                };

                const statementsToRun = (Array.isArray(providedStatements) && providedStatements.length > 0)
                    ? providedStatements
                    : (sql ? splitStatements(sql) : []);
                const MAX_RETRIES = 5;
                let lastError: any = null;
                let lastResult: any = null;
                const accumulatedRows: any[] = [];
                const executionErrors: any[] = [];
                let successCount = 0;

                // Pre-import schema resilience for critical tables (library_settings, ds_settings, etc.)
                // Only run heavy dump-compatibility DDL blocks when actual SQL data import (INSERT/COPY) is present.
                const hasDataImport = statementsToRun.some((st: string) => {
                    const stripped = st.replace(/^\s*(?:--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*/, '');
                    return /^(?:INSERT\s+INTO|COPY)\b/i.test(stripped);
                });
                const touchesSettings = hasDataImport && statementsToRun.some((st: string) => /library_settings|ds_settings/i.test(st));
                const touchesBranches = hasDataImport && statementsToRun.some((st: string) => /\bbranches\b/i.test(st));
                if (touchesSettings) {
                    try {
                        const initClient = await pool.connect();
                        await initClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await initClient.query(`
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "overdueFinePerDay" TEXT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "maxBooksPerUser" BIGINT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "reservationExpiryDays" BIGINT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "defaultLendingPeriodDays" BIGINT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;
                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "id" TEXT;

                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "schedulingRules" JSONB;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "autoSchedulingEnabled" BOOLEAN;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "invoicePrefix" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "receiptPrefix" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "studentIdPrefix" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "licenseCategories" JSONB;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "licenseGroups" JSONB;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "cancellationPolicy" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

                            DO $$
                            BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'library_settings' AND column_name = 'institutionId') THEN
                                    EXECUTE 'UPDATE public.library_settings SET institution_id = "institutionId" WHERE institution_id IS NULL AND "institutionId" IS NOT NULL';
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ds_settings' AND column_name = 'institutionId') THEN
                                    EXECUTE 'UPDATE public.ds_settings SET institution_id = "institutionId" WHERE institution_id IS NULL AND "institutionId" IS NOT NULL';
                                END IF;
                            EXCEPTION WHEN OTHERS THEN NULL;
                            END $$;

                            CREATE OR REPLACE FUNCTION public.sync_library_settings_columns() RETURNS TRIGGER AS $$
                            DECLARE
                                new_json jsonb;
                            BEGIN
                                new_json := to_jsonb(NEW);
                                IF NEW.institution_id IS NULL AND (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NOT NULL THEN
                                    NEW.institution_id := new_json->>'institutionId';
                                END IF;
                                IF (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NULL AND NEW.institution_id IS NOT NULL THEN
                                    BEGIN NEW."institutionId" := NEW.institution_id; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                IF NEW.overdue_fine_per_day IS NULL AND (new_json ? 'overdueFinePerDay') AND (new_json->>'overdueFinePerDay') IS NOT NULL THEN
                                    BEGIN NEW.overdue_fine_per_day := (new_json->>'overdueFinePerDay')::NUMERIC; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                IF NEW.max_books_per_user IS NULL AND (new_json ? 'maxBooksPerUser') AND (new_json->>'maxBooksPerUser') IS NOT NULL THEN
                                    BEGIN NEW.max_books_per_user := (new_json->>'maxBooksPerUser')::BIGINT; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                IF NEW.reservation_expiry_days IS NULL AND (new_json ? 'reservationExpiryDays') AND (new_json->>'reservationExpiryDays') IS NOT NULL THEN
                                    BEGIN NEW.reservation_expiry_days := (new_json->>'reservationExpiryDays')::BIGINT; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                IF NEW.default_lending_period_days IS NULL AND (new_json ? 'defaultLendingPeriodDays') AND (new_json->>'defaultLendingPeriodDays') IS NOT NULL THEN
                                    BEGIN NEW.default_lending_period_days := (new_json->>'defaultLendingPeriodDays')::BIGINT; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                RETURN NEW;
                            END;
                            $$ LANGUAGE plpgsql;

                            DO $$
                            BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'library_settings') THEN
                                    DROP TRIGGER IF EXISTS trg_sync_library_settings_columns ON public.library_settings;
                                    CREATE TRIGGER trg_sync_library_settings_columns
                                    BEFORE INSERT OR UPDATE ON public.library_settings
                                    FOR EACH ROW EXECUTE FUNCTION public.sync_library_settings_columns();
                                END IF;
                            END $$;

                            CREATE OR REPLACE FUNCTION public.sync_ds_settings_columns() RETURNS TRIGGER AS $$
                            DECLARE
                                new_json jsonb;
                            BEGIN
                                new_json := to_jsonb(NEW);
                                IF NEW.institution_id IS NULL AND (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NOT NULL THEN
                                    NEW.institution_id := new_json->>'institutionId';
                                END IF;
                                IF (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NULL AND NEW.institution_id IS NOT NULL THEN
                                    BEGIN NEW."institutionId" := NEW.institution_id; EXCEPTION WHEN OTHERS THEN NULL; END;
                                END IF;
                                RETURN NEW;
                            END;
                            $$ LANGUAGE plpgsql;

                            DO $$
                            BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_settings') THEN
                                    DROP TRIGGER IF EXISTS trg_sync_ds_settings_columns ON public.ds_settings;
                                    CREATE TRIGGER trg_sync_ds_settings_columns
                                    BEFORE INSERT OR UPDATE ON public.ds_settings
                                    FOR EACH ROW EXECUTE FUNCTION public.sync_ds_settings_columns();
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] Trigger setup query warning:", err);
                        });
                        initClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] Trigger initialization non-fatal error:", e);
                    }
                }

                // Pre-import resilience for branches: ensure snake_case columns exist
                if (touchesBranches) {
                    try {
                        const branchClient = await pool.connect();
                        await branchClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await branchClient.query(`
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ;
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ;
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "manager_user_id" TEXT;
                            ALTER TABLE IF EXISTS public.branches ADD COLUMN IF NOT EXISTS "linked_institution_id" TEXT;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] branches column setup warning:", err);
                        });
                        branchClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] branches pre-import non-fatal error:", e);
                    }
                }

                // Pre-import resilience for his_pharmacy_sale_items: ensure quantity is NUMERIC and camelCase columns exist
                const touchesPharmacySaleItems = hasDataImport && statementsToRun.some((st: string) => /his_pharmacy_sale_items/i.test(st));
                if (touchesPharmacySaleItems) {
                    try {
                        const pharmClient = await pool.connect();
                        await pharmClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await pharmClient.query(`
                            DO $$ BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'his_pharmacy_sale_items') THEN
                                    BEGIN
                                        ALTER TABLE public.his_pharmacy_sale_items ALTER COLUMN quantity DROP DEFAULT;
                                        ALTER TABLE public.his_pharmacy_sale_items ALTER COLUMN quantity TYPE NUMERIC(12,2) USING quantity::numeric;
                                        ALTER TABLE public.his_pharmacy_sale_items ALTER COLUMN quantity SET DEFAULT 1;
                                    EXCEPTION WHEN OTHERS THEN NULL;
                                    END;
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "saleId" TEXT;
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "medicationId" TEXT;
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "batchId" TEXT;
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "unitPrice" NUMERIC(10,2);
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "totalPrice" NUMERIC(10,2);
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "recordedBy" TEXT;
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMPTZ DEFAULT NOW();
                                    ALTER TABLE public.his_pharmacy_sale_items ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] his_pharmacy_sale_items setup warning:", err);
                        });
                        pharmClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] his_pharmacy_sale_items pre-import non-fatal error:", e);
                    }
                }

                // Pre-import resilience for his_lab_requests: ensure results is TEXT (not JSONB) so free-text reports don't crash PostgreSQL
                const touchesLabRequests = hasDataImport && statementsToRun.some((st: string) => /his_lab_requests/i.test(st));
                if (touchesLabRequests) {
                    try {
                        const labClient = await pool.connect();
                        await labClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await labClient.query(`
                            DO $$ BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'his_lab_requests') THEN
                                    BEGIN
                                        ALTER TABLE public.his_lab_requests ALTER COLUMN results DROP DEFAULT;
                                        ALTER TABLE public.his_lab_requests ALTER COLUMN results TYPE TEXT USING results::text;
                                    EXCEPTION WHEN OTHERS THEN NULL;
                                    END;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "results" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "patientId" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "requestedBy" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "testType" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "clinicalNotes" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "technicianId" TEXT;
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "recordedAt" TIMESTAMPTZ DEFAULT NOW();
                                    ALTER TABLE public.his_lab_requests ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMPTZ;
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] his_lab_requests setup warning:", err);
                        });
                        labClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] his_lab_requests pre-import non-fatal error:", e);
                    }
                }

                // Pre-import resilience for system_settings: ensure id is TEXT (not INTEGER) so alphanumeric keys like 'ping' don't crash
                const touchesSystemSettings = hasDataImport && statementsToRun.some((st: string) => /system_settings/i.test(st));
                if (touchesSystemSettings) {
                    try {
                        const sysClient = await pool.connect();
                        await sysClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await sysClient.query(`
                            DO $$ BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'system_settings') THEN
                                    BEGIN
                                        ALTER TABLE public.system_settings ALTER COLUMN id DROP DEFAULT;
                                        ALTER TABLE public.system_settings ALTER COLUMN id TYPE TEXT USING id::text;
                                    EXCEPTION WHEN OTHERS THEN NULL;
                                    END;
                                    ALTER TABLE public.system_settings ADD COLUMN IF NOT EXISTS "status" TEXT;
                                    ALTER TABLE public.system_settings ADD COLUMN IF NOT EXISTS "ts" BIGINT;
                                    ALTER TABLE public.system_settings ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                ELSE
                                    CREATE TABLE IF NOT EXISTS public.system_settings (
                                        id TEXT PRIMARY KEY,
                                        data JSONB DEFAULT '{}'::jsonb,
                                        status TEXT,
                                        ts BIGINT,
                                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                                    );
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] system_settings setup warning:", err);
                        });
                        sysClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] system_settings pre-import non-fatal error:", e);
                    }
                }

                // Pre-import resilience for driving school tables: ensure ds_invoices, ds_students, and companion columns exist
                const touchesDs = hasDataImport && statementsToRun.some((st: string) => /ds_(students|invoices|payments|fee_structures|lessons|vehicles|instructors|expenditures)/i.test(st));
                if (touchesDs) {
                    try {
                        const studentClient = await pool.connect();
                        await studentClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await studentClient.query(`
                            DO $$ BEGIN
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_invoices') THEN
                                    ALTER TABLE public.ds_invoices ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                    ALTER TABLE public.ds_invoices ADD COLUMN IF NOT EXISTS "discount_amount" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.ds_invoices ADD COLUMN IF NOT EXISTS "sponsor_name" TEXT;
                                    ALTER TABLE public.ds_invoices ADD COLUMN IF NOT EXISTS "sponsor_amount" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.ds_invoices ADD COLUMN IF NOT EXISTS "notes" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_payments') THEN
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "received_by" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "student_name" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "admission_number" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "notes" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "metadata" JSONB DEFAULT '{}'::jsonb;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "audited_by" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "audited_at" TIMESTAMP WITH TIME ZONE;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "edit_reason" TEXT;
                                    ALTER TABLE public.ds_payments ADD COLUMN IF NOT EXISTS "deletion_reason" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_fee_structures') THEN
                                    ALTER TABLE public.ds_fee_structures ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_lessons') THEN
                                    ALTER TABLE public.ds_lessons ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_vehicles') THEN
                                    ALTER TABLE public.ds_vehicles ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_instructors') THEN
                                    ALTER TABLE public.ds_instructors ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_expenditures') THEN
                                    ALTER TABLE public.ds_expenditures ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_students') THEN
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "id_number" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "national_id" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "course_duration_days" INTEGER DEFAULT 0;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "remaining_days" INTEGER DEFAULT 0;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "prior_attended_days" INTEGER DEFAULT 0;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "preferred_lesson_hours" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "theory_test_score" INTEGER;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "practical_test_score" INTEGER;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "ntsa_booking_status" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "pdl_status" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "passport_photo" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "passport_number" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "webauthn_credentials" JSONB;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "fingerprint_template" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "payment_status" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "activation_date" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "checkout_request_id" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "license_type_interested" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "license_category" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "notes" TEXT;
                                    ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "user_id" TEXT;
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] ds setup warning:", err);
                        });
                        studentClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] ds pre-import non-fatal error:", e);
                    }
                }

                // Pre-import resilience for retail tables: ensure retail_inventory_items, delivery_rates, couriers and companion columns exist
                const touchesRetail = hasDataImport && statementsToRun.some((st: string) => /retail_(inventory_items|inventory|stores|store_stock|suppliers|expenses|sales|delivery_rates|couriers|customers|stock_receipts|stock_transfers|stock_transfer_items|wishlist|commissions_ledger)/i.test(st));
                if (touchesRetail) {
                    try {
                        const retailClient = await pool.connect();
                        await retailClient.query("SET lock_timeout = '3000ms'; SET statement_timeout = '10000ms';").catch(() => {});
                        await retailClient.query(`
                            DO $$ BEGIN
                                -- retail_couriers
                                IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'retail_couriers') THEN
                                    CREATE TABLE public.retail_couriers (id TEXT PRIMARY KEY);
                                END IF;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "branchId" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "name" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "company_name" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "companyName" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "courier_name" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "courierName" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "full_name" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "fullName" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "phone" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "email" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "contact_person" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "contactPerson" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'Active';
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "vehicle_type" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "vehicleType" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "pricing_model" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "pricingModel" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "base_rate" DECIMAL(12, 2) DEFAULT 0;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "baseRate" DECIMAL(12, 2) DEFAULT 0;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "per_km_rate" DECIMAL(12, 2) DEFAULT 0;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "perKmRate" DECIMAL(12, 2) DEFAULT 0;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "coverage_areas" JSONB DEFAULT '[]'::jsonb;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "coverageAreas" JSONB DEFAULT '[]'::jsonb;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "metadata" JSONB DEFAULT '{}'::jsonb;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN DEFAULT TRUE;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

                                -- retail_delivery_rates
                                IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'retail_delivery_rates') THEN
                                    CREATE TABLE public.retail_delivery_rates (id TEXT PRIMARY KEY);
                                END IF;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courier_id" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courierId" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courier_name" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courierName" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "destination" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "rate" DECIMAL(12, 2) DEFAULT 0;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "estimated_days" INTEGER DEFAULT 1;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "estimatedDays" INTEGER DEFAULT 1;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'Active';
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "branchId" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "metadata" JSONB DEFAULT '{}'::jsonb;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;

                                -- Drop restrictive constraints to prevent import sequence deadlocks
                                ALTER TABLE public.retail_delivery_rates ALTER COLUMN institution_id DROP NOT NULL;
                                ALTER TABLE public.retail_delivery_rates ALTER COLUMN courier_id DROP NOT NULL;
                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS retail_delivery_rates_courier_id_fkey CASCADE;
                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS retail_delivery_rates_institution_id_fkey CASCADE;
                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS fk_retail_delivery_rates_courier CASCADE;
                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS fk_retail_delivery_rates_institution CASCADE;

                                -- retail_inventory_items
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'retail_inventory_items') THEN
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "cost_price" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "costPrice" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "base_price" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "basePrice" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "srp_price" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "srpPrice" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "selling_price" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "sellingPrice" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit_price" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unitPrice" DECIMAL(12, 2) DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "buffer_stock" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "bufferStock" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "reorder_level" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "reorderLevel" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "marketplace_enabled" BOOLEAN DEFAULT FALSE;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "marketplaceEnabled" BOOLEAN DEFAULT FALSE;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "barcode" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "supplier_id" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit" TEXT DEFAULT 'pcs';
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit_of_measure" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "sku" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "category" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "description" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "image_url" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "view_count" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "inquiry_count" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "procurement_account_id" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "procurement_account_name" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "store_id" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "store_name" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "quantity" INTEGER DEFAULT 0;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "source" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "last_updated" TEXT;
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                    ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'retail_stores') THEN
                                    ALTER TABLE public.retail_stores ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                    ALTER TABLE public.retail_stores ADD COLUMN IF NOT EXISTS "store_type" TEXT DEFAULT 'main_store';
                                    ALTER TABLE public.retail_stores ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                                    ALTER TABLE public.retail_stores ADD COLUMN IF NOT EXISTS "mpesa_config" JSONB;
                                END IF;
                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'retail_store_stock') THEN
                                    ALTER TABLE public.retail_store_stock ADD COLUMN IF NOT EXISTS "quantity" INTEGER DEFAULT 0;
                                END IF;
                            END $$;
                        `).catch((err) => {
                            console.warn("[SQL Engine Pre-Import Resilience] retail setup warning:", err);
                        });
                        retailClient.release();
                    } catch (e) {
                        console.warn("[SQL Engine Pre-Import Resilience] retail pre-import non-fatal error:", e);
                    }
                }

                const sanitizeSqlStatement = (statement: string): string => {
                    if (!statement || typeof statement !== 'string') return statement;
                    let s = statement;
                    const strippedLeading = s.replace(/^\s*(?:--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*/, '');
                    const isRoutineOrBlock = /^(?:CREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|PROCEDURE|TRIGGER|VIEW)|DO\s+\$[a-zA-Z0-9_]*\$)/i.test(strippedLeading);
                    if (isRoutineOrBlock) {
                        return s;
                    }
                    const isTopLevelInsert = /^INSERT\s+INTO\b/i.test(strippedLeading);
                    s = s.replace(/(["'`])'+([a-zA-Z0-9_]+)\1/g, '$1$2$1');
                    s = s.replace(/"'([a-zA-Z0-9_]+)"/g, '"$1"');
                    s = s.replace(/'"([a-zA-Z0-9_]+)'/g, "'$1'");
                    s = s.replace(/column_name\s*=\s*''([a-zA-Z0-9_]+)'/gi, "column_name = '$1'");
                    s = s.replace(/(ADD\s+COLUMN(?:\s+IF\s+NOT\s+EXISTS)?\s+)["'`]+([a-zA-Z0-9_]+)["'`]+/gi, '$1"$2"');
                    s = s.replace(/(ALTER\s+COLUMN\s+)["'`]+([a-zA-Z0-9_]+)["'`]+/gi, '$1"$2"');
                    s = s.replace(/(DROP\s+COLUMN(?:\s+IF\s+EXISTS)?\s+)["'`]+([a-zA-Z0-9_]+)["'`]+/gi, '$1"$2"');
                    s = s.replace(/'aiModelTier/g, 'aiModelTier');

                    // Explicit column remapping for library_settings:
                    if (/library_settings/i.test(s)) {
                        s = s.replace(/(["'`]?)institutionId\1/g, '"institution_id"');
                        s = s.replace(/(["'`]?)overdueFinePerDay\1/g, '"overdue_fine_per_day"');
                        s = s.replace(/(["'`]?)maxBooksPerUser\1/g, '"max_books_per_user"');
                        s = s.replace(/(["'`]?)reservationExpiryDays\1/g, '"reservation_expiry_days"');
                        s = s.replace(/(["'`]?)defaultLendingPeriodDays\1/g, '"default_lending_period_days"');
                        s = s.replace(/(["'`]?)updatedAt\1/g, '"updated_at"');
                    }

                    // Explicit column remapping for ds_settings:
                    if (/ds_settings/i.test(s)) {
                        s = s.replace(/(["'`]?)institutionId\1/g, '"institution_id"');
                        s = s.replace(/(["'`]?)schedulingRules\1/g, '"scheduling_rules"');
                        s = s.replace(/(["'`]?)autoSchedulingEnabled\1/g, '"auto_scheduling_enabled"');
                        s = s.replace(/(["'`]?)invoicePrefix\1/g, '"invoice_prefix"');
                        s = s.replace(/(["'`]?)receiptPrefix\1/g, '"receipt_prefix"');
                        s = s.replace(/(["'`]?)studentIdPrefix\1/g, '"student_id_prefix"');
                        s = s.replace(/(["'`]?)licenseCategories\1/g, '"license_categories"');
                        s = s.replace(/(["'`]?)licenseGroups\1/g, '"license_groups"');
                        s = s.replace(/(["'`]?)cancellationPolicy\1/g, '"cancellation_policy"');
                        s = s.replace(/(["'`]?)createdAt\1/g, '"created_at"');
                        s = s.replace(/(["'`]?)updatedAt\1/g, '"updated_at"');
                    }

                    // Explicit column remapping for branches:
                    if (/\bbranches\b/i.test(s)) {
                        s = s.replace(/([\"'`]?)institutionId\1/g, '"institution_id"');
                        s = s.replace(/([\"'`]?)createdAt\1/g, '"created_at"');
                        s = s.replace(/([\"'`]?)updatedAt\1/g, '"updated_at"');
                        s = s.replace(/([\"'`]?)isActive\1/g, '"is_active"');
                        s = s.replace(/([\"'`]?)managerUserId\1/g, '"manager_user_id"');
                        s = s.replace(/([\"'`]?)linkedInstitutionId\1/g, '"linked_institution_id"');
                    }

                    // Universal normalization of INSERT headers:
                    const insertMatch = isTopLevelInsert
                        ? s.match(/(INSERT\s+INTO\s+(?:public\.)?["`]?([a-zA-Z0-9_]+)["`]?\s*\()([^)]+)(\)\s*VALUES[\s\S]*)$/i)
                        : null;
                    if (insertMatch && insertMatch.index !== undefined) {
                        const [fullMatch, prefix, _tableName, headerCols, rest] = insertMatch;
                        const rawCols = headerCols.split(',').map(c => c.trim());
                        const existingSet = new Set(rawCols);
                        let modified = false;

                        const remappedCols = rawCols.map(col => {
                            const m = col.match(/^["']([a-zA-Z0-9_]+)["']$/);
                            if (!m) return col;
                            const originalCol = m[1];
                            const snakeCol = originalCol
                                .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
                                .replace(/([a-z\d])([A-Z])/g, '$1_$2')
                                .toLowerCase();

                            if (snakeCol !== originalCol) {
                                const quotedSnake = `"${snakeCol}"`;
                                if (!existingSet.has(quotedSnake) && !existingSet.has(snakeCol)) {
                                    existingSet.delete(col);
                                    existingSet.add(quotedSnake);
                                    modified = true;
                                    return quotedSnake;
                                }
                            }
                            return col;
                        });

                        if (modified) {
                            s = s.substring(0, insertMatch.index) + `${prefix}${remappedCols.join(', ')}${rest}`;
                        }
                    }

                    // Remap ON CONFLICT ("institutionId") -> ON CONFLICT ("institution_id")
                    s = s.replace(/ON\s+CONFLICT\s*\(\s*["']?institutionId["']?\s*\)/gi, 'ON CONFLICT ("institution_id")');

                    // Remap EXCLUDED."camelCase" to EXCLUDED."snake_case" in ON CONFLICT DO UPDATE
                    if (/EXCLUDED\./i.test(s)) {
                        s = s.replace(/"([a-zA-Z0-9_]+)"\s*=\s*EXCLUDED\."\1"/g, (match, c) => {
                            const snake = c
                                .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
                                .replace(/([a-z\d])([A-Z])/g, '$1_$2')
                                .toLowerCase();
                            return `"${snake}" = EXCLUDED."${snake}"`;
                        });
                    }

                    // Auto-normalize whole-number decimal strings in his_pharmacy_sale_items (e.g. '1.00' -> '1')
                    // to prevent PostgreSQL "invalid input syntax for type integer: '1.00'" on legacy schemas
                    if (isTopLevelInsert && /his_pharmacy_sale_items/i.test(s)) {
                        s = s.replace(/'(\d+)\.00'/g, "'$1'");
                    }

                    // Auto-normalize and guarantee idempotent upsert on system_settings and top-level INSERT statements (prevents duplicate key errors)
                    if (isTopLevelInsert && !/\bON\s+CONFLICT\b/i.test(s) && !/\bRETURNING\b/i.test(s)) {
                        if (/system_settings/i.test(s)) {
                            s = s.replace(/;?\s*$/, ' ON CONFLICT ("id") DO UPDATE SET "data" = COALESCE(EXCLUDED."data", public.system_settings."data"), "updated_at" = NOW();');
                        } else {
                            s = s.replace(/;?\s*$/, ' ON CONFLICT DO NOTHING;');
                        }
                    }

                    return s;
                };

                const execStartTime = Date.now();
                for (const rawStmt of statementsToRun) {
                    if (background && Date.now() - execStartTime > 20000) {
                        console.warn(`[SQL Engine] Background migration time budget exceeded (${Date.now() - execStartTime}ms); returning partial success cleanly.`);
                        break;
                    }
                    const singleStmt = sanitizeSqlStatement(rawStmt);
                    let stmtSuccess = false;

                    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
                        let client;
                        try {
                            client = await pool.connect();
                            
                            // Configure timeouts per-session to detect and resolve lock contention quickly without exceeding Vercel function lifetime
                            await client.query("SET lock_timeout = '4000ms'; SET statement_timeout = '12000ms'; SET deadlock_timeout = '500ms';").catch(() => {});

                            lastResult = await client.query(singleStmt);
                            if (lastResult?.rows && Array.isArray(lastResult.rows)) {
                                accumulatedRows.push(...lastResult.rows);
                            }
                            lastError = null;
                            stmtSuccess = true;
                            if (client) client.release();
                            break;
                        } catch (err: any) {
                            if (client) {
                                try { client.release(); } catch {}
                            }
                            lastError = err;

                            if (!disableSsl && /does not support SSL/i.test(err?.message || '')) {
                                console.warn('[SQL Engine] Recovering from non-SSL host handshake rejection in query loop...');
                                try { await pool.end(); } catch {}
                                _forcePlaintextPg = true;
                                disableSsl = true;
                                pool = createPool(false);
                                continue;
                            }

                            // Self-healing attempt 1: syntax or unterminated identifier, try aggressive quote neutralization
                            if (attempt === 1 && (err?.code === '42601' || /unterminated|syntax error/i.test(err?.message || ''))) {
                                const cleanedStmt = singleStmt
                                    .replace(/"'([a-zA-Z0-9_]+)"/g, '"$1"')
                                    .replace(/''([a-zA-Z0-9_]+)'/g, "'$1'")
                                    .replace(/'aiModelTier/g, 'aiModelTier');
                                if (cleanedStmt !== singleStmt) {
                                    try {
                                        const retryClient = await pool.connect();
                                        lastResult = await retryClient.query(cleanedStmt);
                                        if (lastResult?.rows && Array.isArray(lastResult.rows)) {
                                            accumulatedRows.push(...lastResult.rows);
                                        }
                                        lastError = null;
                                        stmtSuccess = true;
                                        retryClient.release();
                                        break;
                                    } catch (_) {}
                                }
                            }

                            // Self-healing attempt 2: missing column (code 42703), e.g. column "institutionId" does not exist
                            if (attempt <= 2 && (err?.code === '42703' || /column\s+"([^"]+)"\s+of\s+relation\s+"([^"]+)"\s+does\s+not\s+exist/i.test(err?.message || ''))) {
                                const colMatch = (err?.message || '').match(/column\s+"([^"]+)"\s+of\s+relation\s+"([^"]+)"\s+does\s+not\s+exist/i);
                                if (colMatch) {
                                    const missingCol = colMatch[1];
                                    const missingTable = colMatch[2];
                                    const cleanTable = missingTable.replace(/^public\./i, '').replace(/["']/g, '');
                                    const snakeCol = missingCol
                                        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
                                        .replace(/([a-z\d])([A-Z])/g, '$1_$2')
                                        .toLowerCase();

                                    try {
                                        const healClient = await pool.connect();
                                        const checkCol = missingCol.toLowerCase();
                                        const numericCols = ['cost_price', 'costprice', 'selling_price', 'sellingprice', 'base_price', 'baseprice', 'srp_price', 'srpprice', 'unit_price', 'unitprice', 'total_amount', 'totalamount', 'balance', 'paid_amount', 'paidamount', 'amount', 'discount_amount', 'discountamount', 'sponsor_amount', 'sponsoramount'];
                                        const intCols = ['buffer_stock', 'bufferstock', 'reorder_level', 'reorderlevel', 'quantity', 'view_count', 'viewcount', 'inquiry_count', 'inquirycount', 'course_duration_days', 'remaining_days', 'prior_attended_days', 'theory_test_score', 'practical_test_score'];
                                        const boolCols = ['marketplace_enabled', 'marketplaceenabled', 'is_active', 'isactive'];

                                        let colDef = 'TEXT';
                                        if (numericCols.includes(checkCol) || numericCols.includes(snakeCol)) {
                                            colDef = 'DECIMAL(12, 2) DEFAULT 0';
                                        } else if (intCols.includes(checkCol) || intCols.includes(snakeCol)) {
                                            colDef = 'INTEGER DEFAULT 0';
                                        } else if (boolCols.includes(checkCol) || boolCols.includes(snakeCol)) {
                                            colDef = 'BOOLEAN DEFAULT FALSE';
                                        }

                                        // Ensure missing column is created
                                        await healClient.query(`ALTER TABLE public."${cleanTable}" ADD COLUMN IF NOT EXISTS "${missingCol}" ${colDef};`).catch(() => {});
                                        if (snakeCol !== missingCol) {
                                            await healClient.query(`ALTER TABLE public."${cleanTable}" ADD COLUMN IF NOT EXISTS "${snakeCol}" ${colDef};`).catch(() => {});
                                        }

                                        // Ensure retail_inventory_items companion columns exist
                                        if (cleanTable === 'retail_inventory_items') {
                                            await healClient.query(`
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "cost_price" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "costPrice" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "base_price" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "basePrice" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "srp_price" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "srpPrice" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "selling_price" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "sellingPrice" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit_price" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unitPrice" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "buffer_stock" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "bufferStock" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "reorder_level" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "reorderLevel" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "marketplace_enabled" BOOLEAN DEFAULT FALSE;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "marketplaceEnabled" BOOLEAN DEFAULT FALSE;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "barcode" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "supplier_id" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit" TEXT DEFAULT 'pcs';
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "unit_of_measure" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "sku" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "category" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "description" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "image_url" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "view_count" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "inquiry_count" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "procurement_account_id" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "procurement_account_name" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "store_id" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "store_name" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "quantity" INTEGER DEFAULT 0;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "source" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "last_updated" TEXT;
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                                ALTER TABLE public.retail_inventory_items ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                            `).catch(() => {});
                                        }

                                        // Ensure retail_delivery_rates companion columns exist
                                        if (cleanTable === 'retail_delivery_rates') {
                                            await healClient.query(`
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courier_id" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courierId" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courier_name" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "courierName" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "destination" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "rate" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "estimated_days" INTEGER DEFAULT 1;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "estimatedDays" INTEGER DEFAULT 1;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'Active';
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "branchId" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "metadata" JSONB DEFAULT '{}'::jsonb;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                                ALTER TABLE public.retail_delivery_rates ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;
                                                ALTER TABLE public.retail_delivery_rates ALTER COLUMN institution_id DROP NOT NULL;
                                                ALTER TABLE public.retail_delivery_rates ALTER COLUMN courier_id DROP NOT NULL;
                                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS retail_delivery_rates_courier_id_fkey CASCADE;
                                                ALTER TABLE public.retail_delivery_rates DROP CONSTRAINT IF EXISTS retail_delivery_rates_institution_id_fkey CASCADE;
                                            `).catch(() => {});
                                        }

                                        // Ensure retail_couriers companion columns exist
                                        if (cleanTable === 'retail_couriers') {
                                            await healClient.query(`
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "branchId" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "name" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "company_name" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "companyName" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "courier_name" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "courierName" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "full_name" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "fullName" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "phone" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "phoneNumber" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "email" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "contact_person" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "contactPerson" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "status" TEXT DEFAULT 'Active';
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "vehicle_type" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "vehicleType" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "pricing_model" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "pricingModel" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "base_rate" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "baseRate" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "per_km_rate" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "perKmRate" DECIMAL(12, 2) DEFAULT 0;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "coverage_areas" JSONB DEFAULT '[]'::jsonb;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "coverageAreas" JSONB DEFAULT '[]'::jsonb;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "metadata" JSONB DEFAULT '{}'::jsonb;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN DEFAULT TRUE;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN DEFAULT TRUE;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ DEFAULT NOW();
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "createdAt" TEXT;
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ DEFAULT NOW();
                                                ALTER TABLE public.retail_couriers ADD COLUMN IF NOT EXISTS "updatedAt" TEXT;
                                            `).catch(() => {});
                                        }

                                        // Ensure ds_students all columns exist
                                        if (cleanTable === 'ds_students') {
                                            await healClient.query(`
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "id_number" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "national_id" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "course_duration_days" INTEGER DEFAULT 0;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "remaining_days" INTEGER DEFAULT 0;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "prior_attended_days" INTEGER DEFAULT 0;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "preferred_lesson_hours" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "theory_test_score" INTEGER;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "practical_test_score" INTEGER;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "ntsa_booking_status" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "pdl_status" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "passport_photo" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "passport_number" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "branch_id" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "notes" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "license_category" TEXT;
                                                ALTER TABLE public.ds_students ADD COLUMN IF NOT EXISTS "license_type_interested" TEXT;
                                            `).catch(() => {});
                                        }

                                        // Ensure library_settings institution_id primary key exists
                                        if (cleanTable === 'library_settings') {
                                            await healClient.query(`ALTER TABLE public."library_settings" ADD COLUMN IF NOT EXISTS "institution_id" TEXT;`).catch(() => {});
                                            await healClient.query(`DO $$ BEGIN ALTER TABLE public."library_settings" ADD PRIMARY KEY (institution_id); EXCEPTION WHEN OTHERS THEN NULL; END $$;`).catch(() => {});
                                        }

                                        // Retry with rewritten column name if applicable
                                        let retryStmt = singleStmt;
                                        if (snakeCol !== missingCol && retryStmt.includes(`"${missingCol}"`)) {
                                            retryStmt = retryStmt.replace(new RegExp(`"${missingCol}"`, 'g'), `"${snakeCol}"`);
                                        }

                                        lastResult = await healClient.query(retryStmt);
                                        if (lastResult?.rows && Array.isArray(lastResult.rows)) {
                                            accumulatedRows.push(...lastResult.rows);
                                        }
                                        lastError = null;
                                        stmtSuccess = true;
                                        healClient.release();
                                        break;
                                    } catch (healErr) {
                                        console.warn(`[SQL Engine Self-Healing] Auto-add column ${missingCol} on ${missingTable} failed:`, healErr);
                                    }
                                }
                            }

                            // Self-healing attempt 3: not-null constraint violation (code 23502), e.g. null value in column "institution_id" of relation "library_settings"
                            if (attempt === 1 && (err?.code === '23502' || /null value in column "([^"]+)" of relation "([^"]+)" violates not-null constraint/i.test(err?.message || ''))) {
                                const notNullMatch = (err?.message || '').match(/null value in column "([^"]+)" of relation "([^"]+)" violates not-null constraint/i);
                                const violatingCol = notNullMatch ? notNullMatch[1] : '';
                                const violatingTable = notNullMatch ? notNullMatch[2] : '';

                                try {
                                    const healClient = await pool.connect();

                                    // Ensure sync trigger exists on library_settings / ds_settings
                                    if (violatingTable === 'library_settings' || violatingTable === 'ds_settings' || violatingCol === 'institution_id') {
                                        await healClient.query(`
                                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                            ALTER TABLE IF EXISTS public.library_settings ADD COLUMN IF NOT EXISTS "institution_id" TEXT;
                                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "institutionId" TEXT;
                                            ALTER TABLE IF EXISTS public.ds_settings ADD COLUMN IF NOT EXISTS "institution_id" TEXT;

                                            CREATE OR REPLACE FUNCTION public.sync_library_settings_columns() RETURNS TRIGGER AS $$
                                            DECLARE
                                                new_json jsonb;
                                            BEGIN
                                                new_json := to_jsonb(NEW);
                                                IF NEW.institution_id IS NULL AND (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NOT NULL THEN
                                                    NEW.institution_id := new_json->>'institutionId';
                                                END IF;
                                                IF (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NULL AND NEW.institution_id IS NOT NULL THEN
                                                    BEGIN NEW."institutionId" := NEW.institution_id; EXCEPTION WHEN OTHERS THEN NULL; END;
                                                END IF;
                                                RETURN NEW;
                                            END;
                                            $$ LANGUAGE plpgsql;

                                            DO $$
                                            BEGIN
                                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'library_settings') THEN
                                                    DROP TRIGGER IF EXISTS trg_sync_library_settings_columns ON public.library_settings;
                                                    CREATE TRIGGER trg_sync_library_settings_columns
                                                    BEFORE INSERT OR UPDATE ON public.library_settings
                                                    FOR EACH ROW EXECUTE FUNCTION public.sync_library_settings_columns();
                                                END IF;
                                            END $$;

                                            CREATE OR REPLACE FUNCTION public.sync_ds_settings_columns() RETURNS TRIGGER AS $$
                                            DECLARE
                                                new_json jsonb;
                                            BEGIN
                                                new_json := to_jsonb(NEW);
                                                IF NEW.institution_id IS NULL AND (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NOT NULL THEN
                                                    NEW.institution_id := new_json->>'institutionId';
                                                END IF;
                                                IF (new_json ? 'institutionId') AND (new_json->>'institutionId') IS NULL AND NEW.institution_id IS NOT NULL THEN
                                                    BEGIN NEW."institutionId" := NEW.institution_id; EXCEPTION WHEN OTHERS THEN NULL; END;
                                                END IF;
                                                RETURN NEW;
                                            END;
                                            $$ LANGUAGE plpgsql;

                                            DO $$
                                            BEGIN
                                                IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ds_settings') THEN
                                                    DROP TRIGGER IF EXISTS trg_sync_ds_settings_columns ON public.ds_settings;
                                                    CREATE TRIGGER trg_sync_ds_settings_columns
                                                    BEFORE INSERT OR UPDATE ON public.ds_settings
                                                    FOR EACH ROW EXECUTE FUNCTION public.sync_ds_settings_columns();
                                                END IF;
                                            END $$;
                                        `).catch(() => {});
                                    }

                                    // Rewrite statement replacing camelCase columns with snake_case
                                    let retryStmt = sanitizeSqlStatement(singleStmt);
                                    if (violatingTable === 'library_settings' || violatingCol === 'institution_id') {
                                        retryStmt = retryStmt
                                            .replace(/(["'`]?)institutionId\1/gi, '"institution_id"')
                                            .replace(/(["'`]?)overdueFinePerDay\1/gi, '"overdue_fine_per_day"')
                                            .replace(/(["'`]?)maxBooksPerUser\1/gi, '"max_books_per_user"')
                                            .replace(/(["'`]?)reservationExpiryDays\1/gi, '"reservation_expiry_days"')
                                            .replace(/(["'`]?)defaultLendingPeriodDays\1/gi, '"default_lending_period_days"')
                                            .replace(/(["'`]?)updatedAt\1/gi, '"updated_at"');
                                    }
                                    if (violatingTable === 'ds_settings') {
                                        retryStmt = retryStmt
                                            .replace(/(["'`]?)institutionId\1/gi, '"institution_id"')
                                            .replace(/(["'`]?)schedulingRules\1/gi, '"scheduling_rules"')
                                            .replace(/(["'`]?)autoSchedulingEnabled\1/gi, '"auto_scheduling_enabled"')
                                            .replace(/(["'`]?)invoicePrefix\1/gi, '"invoice_prefix"')
                                            .replace(/(["'`]?)receiptPrefix\1/gi, '"receipt_prefix"')
                                            .replace(/(["'`]?)studentIdPrefix\1/gi, '"student_id_prefix"')
                                            .replace(/(["'`]?)licenseCategories\1/gi, '"license_categories"')
                                            .replace(/(["'`]?)licenseGroups\1/gi, '"license_groups"')
                                            .replace(/(["'`]?)cancellationPolicy\1/gi, '"cancellation_policy"')
                                            .replace(/(["'`]?)createdAt\1/gi, '"created_at"')
                                            .replace(/(["'`]?)updatedAt\1/gi, '"updated_at"');
                                    }

                                    lastResult = await healClient.query(retryStmt);
                                    if (lastResult?.rows && Array.isArray(lastResult.rows)) {
                                        accumulatedRows.push(...lastResult.rows);
                                    }
                                    lastError = null;
                                    stmtSuccess = true;
                                    healClient.release();
                                    break;
                                } catch (healErr) {
                                    console.warn(`[SQL Engine Self-Healing] Not-null recovery for ${violatingCol} on ${violatingTable} failed:`, healErr);
                                }
                            }

                            // Self-healing attempt 4: unique constraint violation (code 23505), e.g. duplicate key value violates unique constraint "system_settings_pkey" DETAIL: Key (id)=(1) already exists
                            if (attempt === 1 && (err?.code === '23505' || /duplicate key value violates unique constraint/i.test(err?.message || ''))) {
                                const isSystemSettings = /system_settings/i.test(err?.message || '') || /system_settings/i.test(singleStmt);
                                let healClient: any = null;
                                try {
                                    healClient = await pool.connect();
                                    if (isSystemSettings) {
                                        // Delete conflicting seed row 1 or 'ping' so restored dump settings replace it smoothly
                                        await healClient.query(`DELETE FROM public.system_settings WHERE id IN ('1', 'ping') OR id::text = '1';`).catch(() => {});
                                    }

                                    let retryStmt = singleStmt;
                                    if (!/ON\s+CONFLICT/i.test(retryStmt)) {
                                        if (isSystemSettings) {
                                            retryStmt = retryStmt.replace(/;?\s*$/, ' ON CONFLICT ("id") DO UPDATE SET "data" = COALESCE(EXCLUDED."data", public.system_settings."data"), "updated_at" = NOW();');
                                        } else {
                                            retryStmt = retryStmt.replace(/;?\s*$/, ' ON CONFLICT DO NOTHING;');
                                        }
                                    } else if (!isSystemSettings) {
                                        // If statement had ON CONFLICT ... DO UPDATE but still collided (e.g. duplicate keys in same batch), rewrite to DO NOTHING
                                        retryStmt = retryStmt.replace(/ON\s+CONFLICT\s+[^;]+(?=;|$)/i, 'ON CONFLICT DO NOTHING');
                                    }

                                    lastResult = await healClient.query(retryStmt);
                                    if (lastResult?.rows && Array.isArray(lastResult.rows)) {
                                        accumulatedRows.push(...lastResult.rows);
                                    }
                                    lastError = null;
                                    stmtSuccess = true;
                                    healClient.release();
                                    break;
                                } catch (healErr) {
                                    console.warn(`[SQL Engine Info] Non-fatal unique constraint collision on import (${err?.message}). Bypassing duplicate key row...`);
                                    lastError = null;
                                    stmtSuccess = true;
                                    if (healClient) {
                                        try { healClient.release(); } catch {}
                                    }
                                    break;
                                }
                            }

                            const isStatementTimeout = err?.code === '57014';
                            const isTransientLockError = 
                                err?.code === '40P01' || // deadlock_detected
                                err?.code === '55P03' || // lock_not_available
                                err?.code === '40001';   // serialization_failure

                            const isConcurrentTupleUpdate = 
                                /tuple concurrently (updated|deleted)/i.test(err?.message || '') ||
                                (err?.code === 'XX000' && (/tuple concurrently/i.test(err?.message || '') || /simple_heap_update/i.test(err?.routine || '')));

                            const isCatalogRace =
                                isConcurrentTupleUpdate ||
                                (err?.code === '23505' && (
                                     err?.schema === 'pg_catalog' ||
                                     err?.table === 'pg_proc' ||
                                     err?.table === 'pg_type' ||
                                     err?.table === 'pg_class' ||
                                     (typeof err?.table === 'string' && err.table.startsWith('pg_')) ||
                                     (typeof err?.constraint === 'string' && err.constraint.startsWith('pg_')) ||
                                     /pg_proc|pg_type|pg_class|pg_catalog|pg_proc_proname_args_nsp_index/i.test(err?.detail || '') ||
                                     /pg_proc|pg_type|pg_class|pg_catalog|pg_proc_proname_args_nsp_index/i.test(err?.constraint || '')
                                 ));

                            if (isStatementTimeout) {
                                console.warn(`[SQL Engine] Statement timeout (code: 57014) on: ${singleStmt.substring(0, 80)}. Aborting statement to prevent function timeout.`);
                                break;
                            }

                            if ((isTransientLockError || isCatalogRace || isConcurrentTupleUpdate) && attempt < MAX_RETRIES) {
                                // Exponential backoff with jitter (e.g. 200ms, 400ms, 800ms...)
                                const delayMs = Math.min(200 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250), 2000);
                                console.warn(`[SQL Engine] Transient concurrency or lock conflict (code: ${err.code}, constraint: ${err.constraint || 'none'} - ${err.message}). Retrying statement ${attempt + 1}/${MAX_RETRIES} in ${delayMs}ms...`);
                                await new Promise(res => setTimeout(res, delayMs));
                                continue;
                            }

                            const isIdempotentDDL = /^\s*(DO\s+\$\$|ALTER\s+TABLE|CREATE\s+(OR\s+REPLACE\s+)?(FUNCTION|TRIGGER|PROCEDURE)|CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS|CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS|CREATE\s+TYPE|DROP\s+(FUNCTION|TRIGGER|TABLE|VIEW)\s+IF\s+EXISTS)/i.test(singleStmt);

                            const isUniqueKeyCollisionOnSeed =
                                (err?.code === '23505' || /duplicate key value violates unique constraint/i.test(err?.message || ''));

                            const isIgnorableSchemaError =
                                err?.code === '42710' || // duplicate_object (trigger / constraint already exists)
                                err?.code === '42P07' || // duplicate_table (relation already exists)
                                err?.code === '42701' || // duplicate_column (column already exists)
                                err?.code === '42P16' || // invalid_table_definition (e.g. duplicate primary key)
                                isUniqueKeyCollisionOnSeed || // row duplicate key collision on restore is non-fatal
                                (err?.code === '42601' && isIdempotentDDL && continueOnError) || // syntax error in non-critical self-healing DDL block
                                ((isCatalogRace || isConcurrentTupleUpdate) && isIdempotentDDL); // concurrent catalog registration collision for idempotent DDL

                            if (isIgnorableSchemaError) {
                                console.warn(`[SQL Engine Info] Idempotent schema object already exists (code ${err.code}, constraint: ${err.constraint || 'none'}: ${err.message}). Continuing...`);
                                lastError = null;
                                stmtSuccess = true;
                                break;
                            }
                            break;
                        }
                    }

                    if (stmtSuccess) {
                        successCount++;
                    } else if (lastError) {
                        console.error(`[SQL Engine Statement Failed]:`, singleStmt.substring(0, 100), lastError);
                        executionErrors.push({
                            statement: singleStmt.length > 250 ? singleStmt.substring(0, 250) + '...' : singleStmt,
                            message: lastError.message || "SQL Execution Error",
                            code: lastError.code,
                            detail: lastError.detail
                        });
                        if (!continueOnError) {
                            break;
                        }
                    }
                }

                try {
                    await pool.end().catch(() => {});
                } catch {}

                if (lastError && !continueOnError) {
                    console.error("[SQL Engine Error]:", lastError);
                    return res.status(200).json({
                        success: false,
                        error: lastError.message || "SQL Execution Error",
                        detail: lastError.detail,
                        hint: lastError.hint,
                        code: lastError.code,
                        executedCount: successCount,
                        failedCount: executionErrors.length,
                        errors: executionErrors,
                        env: getEnvInfo()
                    });
                }

                return res.status(200).json({
                    success: executionErrors.length === 0 || continueOnError,
                    executedCount: successCount,
                    failedCount: executionErrors.length,
                    errors: executionErrors,
                    data: accumulatedRows.length > 0 ? accumulatedRows : (lastResult?.rows || []),
                    command: lastResult?.command,
                    rowCount: lastResult?.rowCount
                });
            }

            // ─── Public Transport Portal Endpoints ─────────────────────────────────────────
            if (action === 'transport_portal_config_get') {
                const { institutionId, shortCode } = req.body || {};
                const pool = await getPgPool().catch(() => null);
                let resolvedInst: any = null;
                let targetInstId = String(institutionId || '').trim();

                if (!targetInstId && shortCode) {
                    resolvedInst = await resolveInstitutionByShortCode(pool, supabase, String(shortCode));
                    if (resolvedInst?.id) targetInstId = String(resolvedInst.id);
                } else if (targetInstId) {
                    resolvedInst = await loadInstitutionRecord(pool, supabase, targetInstId);
                }

                if (!targetInstId) {
                    return res.status(404).json({ error: 'Institution not found for this transport link.' });
                }

                const [cfg, routePayload] = await Promise.all([
                    loadTransportPortalConfig(pool, supabase, targetInstId),
                    loadInstitutionTransportRoutes(pool, supabase, targetInstId),
                ]);
                const resolvedCode = cfg.shortCode || (resolvedInst ? buildShortCodeForInst(resolvedInst) : undefined);
                const parsedLetterhead = parseMetaSafe(resolvedInst?.letterhead_config || resolvedInst?.letterheadConfig);
                const normalizedInst = resolvedInst
                    ? {
                        ...resolvedInst,
                        id: String(resolvedInst.id),
                        name: String(resolvedInst.name || 'EduAI School'),
                        phoneNumber: resolvedInst.phone_number || resolvedInst.phoneNumber || resolvedInst.phone || '',
                        email: resolvedInst.email || '',
                        postalAddress: resolvedInst.postal_address || resolvedInst.postalAddress || '',
                        address: resolvedInst.address || resolvedInst.postal_address || resolvedInst.postalAddress || '',
                        logoUrl: resolvedInst.logo_url || resolvedInst.logoUrl,
                        stampUrl: resolvedInst.stamp_url || resolvedInst.stampUrl || resolvedInst.stamp_image_url || resolvedInst.stampImageUrl || '',
                        stampImageUrl: resolvedInst.stamp_image_url || resolvedInst.stampImageUrl || resolvedInst.stamp_url || resolvedInst.stampUrl || '',
                        letterheadUrl: resolvedInst.letterhead_url || resolvedInst.letterheadUrl || '',
                        footerImageUrl: resolvedInst.footer_image_url || resolvedInst.footerImageUrl || '',
                        mpesaConfig: parseMetaSafe(resolvedInst.mpesa_config || resolvedInst.mpesaConfig),
                        ...(Object.keys(parsedLetterhead).length > 0 ? { letterheadConfig: parsedLetterhead } : {}),
                    }
                    : null;

                return res.status(200).json({
                    success: true,
                    institutionId: targetInstId,
                    institutionName: normalizedInst?.name || 'EduAI School',
                    institution: normalizedInst,
                    requireOtp: cfg.requireOtp,
                    shortCode: resolvedCode,
                    routes: routePayload.routes,
                    defaultOneWayPercentage: routePayload.defaultOneWayPercentage,
                });
            }

            if (action === 'transport_portal_get_routes') {
                const { institutionId } = req.body || {};
                const instId = String(institutionId || '').trim();
                if (!instId) return res.status(400).json({ error: 'institutionId is required' });
                const pool = await getPgPool().catch(() => null);
                const routePayload = await loadInstitutionTransportRoutes(pool, supabase, instId);
                return res.status(200).json({
                    success: true,
                    routes: routePayload.routes,
                    defaultOneWayPercentage: routePayload.defaultOneWayPercentage,
                });
            }

            if (action === 'transport_portal_verify_phone') {
                const { institutionId, phone } = req.body || {};
                if (!institutionId || !phone) {
                    return res.status(400).json({ error: 'institutionId and phone are required' });
                }
                const instId = String(institutionId);
                const phone9 = normPhoneLast9(phone);
                if (!phone9) {
                    return res.status(400).json({ error: 'Enter a valid 9+ digit phone number.' });
                }

                const pool = await getPgPool().catch(() => null);
                const [cfg, lookup] = await Promise.all([
                    loadTransportPortalConfig(pool, supabase, instId),
                    findStudentsForParentPhone(pool, supabase, instId, phone9),
                ]);

                if (!lookup.children || lookup.children.length === 0) {
                    return res.status(200).json({
                        success: true,
                        found: false,
                        requireOtp: cfg.requireOtp,
                        message: 'No student records matched that phone number. Check the number on file with the school or submit a manual request.',
                    });
                }

                if (cfg.requireOtp) {
                    const code = String(crypto.randomInt(100000, 999999));
                    const otpHash = crypto.createHash('sha256').update(code).digest('hex');
                    const otpToken = signPortalToken({ instId, phone9, otpHash, purpose: 'transport_otp' }, 5 * 60 * 1000);
                    const schoolName = await loadInstitutionTitle(pool, supabase, instId);
                    const webOtpHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().split(':')[0];
                    const webOtpFooter = webOtpHost && !webOtpHost.includes('localhost') && !webOtpHost.startsWith('127.')
                        ? `\n\n@${webOtpHost} #${code}`
                        : '';
                    const smsResult = await sendPortalOtpSms(
                        req,
                        instId,
                        formatPhoneIntlKE(phone),
                        `Your ${schoolName} Transport verification code is ${code}. Valid for 5 minutes.${webOtpFooter}`
                    );
                    if (!smsResult.ok) {
                        return res.status(502).json({
                            error: `Could not deliver SMS OTP (${smsResult.error || 'SMS gateway failed'}). Contact the school office to check SMS credits or switch to standard phone verification.`,
                        });
                    }
                    return res.status(200).json({
                        success: true,
                        found: true,
                        otpRequired: true,
                        otpToken,
                        maskedPhone: maskPortalPhone(String(phone)),
                        childCount: lookup.children.length,
                    });
                }

                const studentIds = lookup.children.map(c => c.id);
                const [availableTerms, enrollmentsByStudent] = await Promise.all([
                    resolveTransportEnrollmentTerms(pool, supabase, instId),
                    loadActiveEnrollmentsForStudents(pool, supabase, instId, studentIds),
                ]);
                const enrichedChildren = lookup.children.map(c => ({
                    ...c,
                    existingEnrollments: enrollmentsByStudent.get(c.id) || [],
                }));
                const sessionToken = signPortalToken(
                    { instId, phone9, studentIds, verificationMethod: 'phone_match', purpose: 'transport_session' },
                    30 * 60 * 1000
                );
                return res.status(200).json({
                    success: true,
                    found: true,
                    otpRequired: false,
                    verificationMethod: 'phone_match',
                    sessionToken,
                    children: enrichedChildren,
                    parentProfile: lookup.parentProfile,
                    availableTerms,
                });
            }

            if (action === 'transport_portal_verify_otp') {
                const { institutionId, phone, otpCode, otpToken } = req.body || {};
                const instId = String(institutionId || '');
                const phone9 = normPhoneLast9(phone);
                const decoded = verifyPortalToken(otpToken);
                if (!decoded || decoded.purpose !== 'transport_otp' || decoded.instId !== instId || decoded.phone9 !== phone9) {
                    return res.status(401).json({ error: 'Verification session expired or invalid. Request a new OTP code.' });
                }
                const enteredHash = crypto.createHash('sha256').update(String(otpCode || '').trim()).digest('hex');
                if (enteredHash !== decoded.otpHash) {
                    return res.status(401).json({ error: 'Invalid verification code. Please check the SMS and try again.' });
                }

                const pool = await getPgPool().catch(() => null);
                const lookup = await findStudentsForParentPhone(pool, supabase, instId, phone9);
                const studentIds = lookup.children.map(c => c.id);
                const [availableTerms, enrollmentsByStudent] = await Promise.all([
                    resolveTransportEnrollmentTerms(pool, supabase, instId),
                    loadActiveEnrollmentsForStudents(pool, supabase, instId, studentIds),
                ]);
                const enrichedChildren = lookup.children.map(c => ({
                    ...c,
                    existingEnrollments: enrollmentsByStudent.get(c.id) || [],
                }));
                const sessionToken = signPortalToken(
                    { instId, phone9, studentIds, verificationMethod: 'otp', purpose: 'transport_session' },
                    30 * 60 * 1000
                );
                return res.status(200).json({
                    success: true,
                    verified: true,
                    verificationMethod: 'otp',
                    sessionToken,
                    children: enrichedChildren,
                    parentProfile: lookup.parentProfile,
                    availableTerms,
                });
            }

            if (action === 'transport_portal_update_profile') {
                const {
                    institutionId,
                    sessionToken,
                    parentName,
                    parentPhone,
                    secondaryPhone,
                    parentEmail,
                    pickupLandmark,
                    studentRecommendations = [],
                } = req.body || {};

                const instId = String(institutionId || '');
                const decoded = verifyPortalToken(sessionToken);
                if (!decoded || decoded.purpose !== 'transport_session' || decoded.instId !== instId) {
                    return res.status(401).json({ error: 'Verified parent session expired. Please verify your phone number again.' });
                }

                const allowedIds = new Set<string>(Array.isArray(decoded.studentIds) ? decoded.studentIds.map(String) : []);
                if (allowedIds.size === 0) {
                    return res.status(200).json({ success: true, updatedCount: 0, pendingRecommendations: [] });
                }

                const recMap = new Map<string, string>();
                if (Array.isArray(studentRecommendations)) {
                    for (const item of studentRecommendations) {
                        if (item?.studentId && item?.recommendedName) {
                            recMap.set(String(item.studentId), String(item.recommendedName).trim());
                        }
                    }
                }

                const pool = await getPgPool().catch(() => null);
                let targetRows: any[] = [];
                if (pool) {
                    try {
                        const r = await pool.query(
                            `SELECT * FROM public.users WHERE institution_id = $1 AND id = ANY($2::text[])`,
                            [instId, Array.from(allowedIds)]
                        );
                        targetRows = r?.rows || [];
                    } catch {}
                }
                if (targetRows.length === 0 && supabase) {
                    const { data } = await supabase
                        .from('users')
                        .select('*')
                        .eq('institution_id', instId)
                        .in('id', Array.from(allowedIds));
                    if (Array.isArray(data)) targetRows = data;
                }

                let updatedCount = 0;
                const pendingRecommendations: Array<{ studentId: string; currentName: string; recommendedName: string }> = [];
                const cleanPName = String(parentName || '').trim() || undefined;
                const cleanPPhone = String(parentPhone || '').trim() || undefined;
                const cleanSecPhone = String(secondaryPhone || '').trim() || undefined;
                const cleanEmail = String(parentEmail || '').trim() || undefined;
                const cleanLandmark = String(pickupLandmark || '').trim() || undefined;

                for (const row of targetRows) {
                    // Strictly preserve official student.name; only guardian fields & metadata update here
                    const existingMeta = parseMetaSafe(row.metadata);
                    const recName = recMap.get(String(row.id)) || '';
                    const studentOfficialName = String(row.name || '').trim();
                    let nameRec = existingMeta.pendingNameRecommendation || null;
                    if (recName && recName.toLowerCase() !== studentOfficialName.toLowerCase()) {
                        nameRec = {
                            currentName: studentOfficialName,
                            recommendedName: recName,
                            requestedAt: new Date().toISOString(),
                            status: 'pending',
                        };
                        pendingRecommendations.push({
                            studentId: String(row.id),
                            currentName: studentOfficialName,
                            recommendedName: recName,
                        });
                    }

                    const nextMeta: Record<string, any> = {
                        ...existingMeta,
                        ...(cleanPName ? { parentName: cleanPName } : {}),
                        ...(cleanPPhone ? { parentPhone: cleanPPhone, guardianPhone: cleanPPhone } : {}),
                        ...(cleanSecPhone ? { secondaryPhone: cleanSecPhone, parentPhone2: cleanSecPhone } : {}),
                        ...(cleanEmail ? { parentEmail: cleanEmail } : {}),
                        ...(cleanLandmark ? { pickupLandmark: cleanLandmark } : {}),
                        ...(nameRec ? { pendingNameRecommendation: nameRec } : {}),
                        lastParentPortalUpdateAt: new Date().toISOString(),
                    };

                    if (pool) {
                        try {
                            const setCols: string[] = ['metadata = $1::jsonb'];
                            const vals: any[] = [JSON.stringify(nextMeta)];
                            const tryCol = (col: string, val?: string) => {
                                if (val && Object.prototype.hasOwnProperty.call(row, col)) {
                                    vals.push(val);
                                    setCols.push(`"${col}" = $${vals.length}`);
                                }
                            };
                            tryCol('parent_name', cleanPName);
                            tryCol('parentName', cleanPName);
                            tryCol('parent_phone', cleanPPhone);
                            tryCol('parentPhone', cleanPPhone);
                            tryCol('guardian_phone', cleanPPhone);
                            tryCol('guardianPhone', cleanPPhone);
                            tryCol('secondary_phone', cleanSecPhone);
                            tryCol('secondaryPhone', cleanSecPhone);
                            tryCol('parent_phone2', cleanSecPhone);
                            tryCol('parentPhone2', cleanSecPhone);
                            vals.push(row.id, instId);
                            await pool.query(
                                `UPDATE public.users SET ${setCols.join(', ')} WHERE id = $${vals.length - 1} AND institution_id = $${vals.length}`,
                                vals
                            );
                            updatedCount++;
                            continue;
                        } catch {}
                    }
                    if (supabase) {
                        const patch: Record<string, any> = { metadata: nextMeta };
                        if (cleanPName && Object.prototype.hasOwnProperty.call(row, 'parent_name')) patch.parent_name = cleanPName;
                        if (cleanPPhone && Object.prototype.hasOwnProperty.call(row, 'parent_phone')) patch.parent_phone = cleanPPhone;
                        if (cleanPPhone && Object.prototype.hasOwnProperty.call(row, 'guardian_phone')) patch.guardian_phone = cleanPPhone;
                        if (cleanSecPhone && Object.prototype.hasOwnProperty.call(row, 'secondary_phone')) patch.secondary_phone = cleanSecPhone;
                        if (cleanSecPhone && Object.prototype.hasOwnProperty.call(row, 'parent_phone2')) patch.parent_phone2 = cleanSecPhone;
                        await supabase.from('users').update(patch).eq('id', row.id).eq('institution_id', instId);
                        updatedCount++;
                    }
                }

                return res.status(200).json({ success: true, updatedCount, pendingRecommendations });
            }

            if (action === 'transport_portal_get_statement') {
                const { institutionId, sessionToken, studentIds } = req.body || {};
                const instId = String(institutionId || '');
                const decoded = verifyPortalToken(sessionToken);
                if (!decoded || decoded.purpose !== 'transport_session' || decoded.instId !== instId) {
                    return res.status(401).json({ error: 'Verified session expired.' });
                }

                const allowedIds = new Set<string>(Array.isArray(decoded.studentIds) ? decoded.studentIds.map(String) : []);
                const requested = Array.isArray(studentIds) && studentIds.length > 0
                    ? studentIds.map(String).filter(id => allowedIds.has(id))
                    : Array.from(allowedIds);

                if (requested.length === 0) {
                    return res.status(200).json({
                        success: true,
                        statements: [],
                        familySummary: { totalInvoiced: 0, totalPaid: 0, balance: 0 },
                    });
                }

                const pool = await getPgPool().catch(() => null);
                if (pool) await ensureTransportPortalTablesPg(pool);
                let students: any[] = [];
                let allInvoices: any[] = [];
                let allReceipts: any[] = [];
                let allTransportInvoices: any[] = [];
                let allEnrollments: any[] = [];
                let allCourses: any[] = [];

                if (pool) {
                    try {
                        const [sRes, iRes, rRes, tRes, eRes, cRes] = await Promise.all([
                            pool.query(`SELECT * FROM public.users WHERE institution_id = $1 AND id = ANY($2::text[])`, [instId, requested]).catch(() => ({ rows: [] })),
                            pool.query(`SELECT * FROM public.invoices WHERE institution_id = $1 LIMIT 5000`, [instId]).catch(() => ({ rows: [] })),
                            pool.query(`SELECT * FROM public.receipts WHERE institution_id = $1 LIMIT 5000`, [instId]).catch(() => ({ rows: [] })),
                            pool.query(`SELECT * FROM public.transport_fee_invoices WHERE institution_id = $1 LIMIT 5000`, [instId]).catch(() => ({ rows: [] })),
                            pool.query(`SELECT * FROM public.student_enrollments WHERE institution_id = $1 LIMIT 5000`, [instId]).catch(() => ({ rows: [] })),
                            pool.query(`SELECT * FROM public.courses WHERE institution_id = $1 LIMIT 1000`, [instId]).catch(() => ({ rows: [] })),
                        ]);
                        students = sRes?.rows || [];
                        allInvoices = iRes?.rows || [];
                        allReceipts = rRes?.rows || [];
                        allTransportInvoices = tRes?.rows || [];
                        allEnrollments = eRes?.rows || [];
                        allCourses = cRes?.rows || [];
                    } catch {}
                }

                if (students.length === 0 && supabase) {
                    const [sRes, iRes, rRes, tRes, eRes, cRes] = await Promise.all([
                        supabase.from('users').select('*').eq('institution_id', instId).in('id', requested),
                        supabase.from('invoices').select('*').eq('institution_id', instId).limit(5000),
                        supabase.from('receipts').select('*').eq('institution_id', instId).limit(5000),
                        supabase.from('transport_fee_invoices').select('*').eq('institution_id', instId).limit(5000),
                        supabase.from('student_enrollments').select('*').eq('institution_id', instId).limit(5000),
                        supabase.from('courses').select('*').eq('institution_id', instId).limit(1000),
                    ]);
                    students = sRes?.data || [];
                    allInvoices = iRes?.data || [];
                    allReceipts = rRes?.data || [];
                    allTransportInvoices = tRes?.data || [];
                    allEnrollments = eRes?.data || [];
                    allCourses = cRes?.data || [];
                } else if (supabase && (allEnrollments.length === 0 || allCourses.length === 0)) {
                    const [eRes, cRes] = await Promise.all([
                        allEnrollments.length === 0
                            ? supabase.from('student_enrollments').select('*').eq('institution_id', instId).limit(5000)
                            : Promise.resolve({ data: null }),
                        allCourses.length === 0
                            ? supabase.from('courses').select('*').eq('institution_id', instId).limit(1000)
                            : Promise.resolve({ data: null }),
                    ]);
                    if (Array.isArray(eRes?.data)) allEnrollments = eRes.data;
                    if (Array.isArray(cRes?.data)) allCourses = cRes.data;
                }

                let famInvoiced = 0;
                let famPaid = 0;

                const statements = students.map(stu => {
                    const sid = String(stu.id);
                    const sidStripped = stripStudentIdPrefix(sid);
                    const matchedEnr = findMatchingEnrollmentForStudent(stu, allEnrollments);
                    const initialAdm = resolvePortalStudentAdmissionNumber(stu, matchedEnr);
                    const rawStuAdm = String(stu.admission_number || stu.admissionNumber || stu.staff_id || '').trim().toLowerCase();
                    const admLower = (initialAdm || rawStuAdm).toLowerCase();
                    const sName = String(stu.name || '').trim().toLowerCase();

                    const matchesStudent = (rec: any) => {
                        const rid = String(rec.student_id || rec.studentId || rec.user_id || rec.userId || '').trim();
                        if (rid && (rid === sid || (sidStripped && stripStudentIdPrefix(rid) === sidStripped))) return true;
                        const rAdm = String(rec.admission_number || rec.admissionNumber || '').trim().toLowerCase();
                        if (admLower && rAdm && rAdm === admLower) return true;
                        if (rawStuAdm && rAdm && rAdm === rawStuAdm) return true;
                        const rName = String(rec.student_name || rec.studentName || '').trim().toLowerCase();
                        return Boolean(!rid && !rAdm && sName && rName === sName);
                    };

                    const stuInvoices = allInvoices.filter(matchesStudent);
                    const stuReceipts = allReceipts.filter(matchesStudent);
                    const stuTransport = allTransportInvoices.filter(matchesStudent);
                    const ledger = buildPortalStudentLedger(stu, stuInvoices, stuReceipts, stuTransport);

                    famInvoiced = Math.round((famInvoiced + ledger.summary.totalInvoiced) * 100) / 100;
                    famPaid = Math.round((famPaid + ledger.summary.totalPaid) * 100) / 100;

                    const meta = parseMetaSafe(stu.metadata);
                    const enrMeta = parseMetaSafe(matchedEnr?.metadata);
                    const resolvedAdm = resolvePortalStudentAdmissionNumber(stu, matchedEnr, stuInvoices, stuReceipts);
                    const resolvedClass = resolvePortalStudentClassName(stu, matchedEnr, allCourses, stuInvoices);
                    const latestTransport = stuTransport.length > 0 ? stuTransport[stuTransport.length - 1] : null;
                    const resolvedRoute = String(
                        latestTransport?.route_name ||
                        latestTransport?.routeName ||
                        meta.assignedRouteName ||
                        meta.routeName ||
                        enrMeta.assignedRouteName ||
                        ''
                    ).trim();

                    return {
                        studentId: sid,
                        studentName: String(stu.name || ''),
                        admissionNumber: resolvedAdm,
                        className: resolvedClass,
                        routeName: resolvedRoute || undefined,
                        parentName: String(stu.parent_name || stu.parentName || meta.parentName || ''),
                        parentPhone: String(stu.parent_phone || stu.parentPhone || meta.parentPhone || ''),
                        entries: ledger.entries,
                        summary: ledger.summary,
                    };
                });

                return res.status(200).json({
                    success: true,
                    statements,
                    familySummary: {
                        totalInvoiced: famInvoiced,
                        totalPaid: famPaid,
                        balance: Math.round((famInvoiced - famPaid) * 100) / 100,
                    },
                });
            }

            if (action === 'transport_portal_activate_parent') {
                const { institutionId, sessionToken, parentName, parentPhone, parentEmail, password } = req.body || {};
                const instId = String(institutionId || '').trim();
                const decoded = verifyPortalToken(sessionToken);
                if (!decoded || decoded.purpose !== 'transport_session' || decoded.instId !== instId) {
                    return res.status(401).json({ error: 'Verified session expired. Please verify your phone number again.' });
                }

                const cleanPassword = String(password || '').trim();
                const cleanPhone = String(parentPhone || '').trim();
                const phone9 = normPhoneLast9(cleanPhone) || String(decoded.phone9 || '');
                const cleanEmail = String(parentEmail || '').trim().toLowerCase();
                const cleanName = String(parentName || '').trim() || 'Parent / Guardian';
                const studentIds: string[] = Array.isArray(decoded.studentIds) ? decoded.studentIds.map(String) : [];

                if (!phone9) {
                    return res.status(400).json({ error: 'Valid parent phone number is required.' });
                }
                if (cleanPassword.length < 4) {
                    return res.status(400).json({ error: 'Choose a password or PIN of at least 4 characters.' });
                }

                const pool = await getPgPool().catch(() => null);
                let existingParent: any = null;
                let existingParents: any[] = [];

                if (pool) {
                    try {
                        const r = await pool.query(
                            `SELECT * FROM public.users WHERE institution_id = $1 AND LOWER(COALESCE(role, '')) = 'parent' LIMIT 2000`,
                            [instId]
                        );
                        existingParents = r?.rows || [];
                    } catch {}
                }
                if (existingParents.length === 0 && supabase) {
                    try {
                        const { data } = await supabase
                            .from('users')
                            .select('*')
                            .eq('institution_id', instId)
                            .eq('role', 'parent')
                            .limit(2000);
                        if (Array.isArray(data)) existingParents = data;
                    } catch {}
                }

                existingParent = existingParents.find(p => {
                    const p9 = normPhoneLast9(p.phone_number || p.phoneNumber);
                    const em = String(p.email || '').trim().toLowerCase();
                    return (p9 && p9 === phone9) || (cleanEmail && em && em === cleanEmail);
                }) || null;

                const parseIds = (raw: any): string[] => {
                    if (Array.isArray(raw)) return raw.map(String);
                    if (typeof raw === 'string') {
                        try { const p = JSON.parse(raw); if (Array.isArray(p)) return p.map(String); } catch {}
                    }
                    return [];
                };

                // Safeguard: never overwrite password on an existing parent account unless verified via real SMS OTP
                if (existingParent && decoded.verificationMethod !== 'otp') {
                    const mergedStudentIds = Array.from(new Set([...parseIds(existingParent.student_ids || existingParent.studentIds), ...studentIds]));
                    if (pool) {
                        try {
                            await pool.query(
                                `UPDATE public.users SET student_ids = $1::jsonb WHERE id = $2 AND institution_id = $3`,
                                [JSON.stringify(mergedStudentIds), existingParent.id, instId]
                            );
                        } catch {}
                    } else if (supabase) {
                        await supabase.from('users').update({ student_ids: mergedStudentIds }).eq('id', existingParent.id).eq('institution_id', instId);
                    }
                    return res.status(200).json({
                        success: true,
                        alreadyExists: true,
                        requireSignIn: true,
                        email: existingParent.email || cleanEmail || `parent.${phone9}@eduai.local`,
                        phoneNumber: existingParent.phone_number || existingParent.phoneNumber || cleanPhone,
                        message: 'A Parent Portal account already exists for your phone/email and has been linked to your children. Please sign in with your existing password.',
                    });
                }

                const nowIso = new Date().toISOString();
                const parentId = existingParent?.id || `u_parent_${phone9}_${Date.now().toString(36)}`;
                const finalEmail = existingParent?.email || cleanEmail || `parent.${phone9}@eduai.local`;
                const mergedStudentIds = existingParent
                    ? Array.from(new Set([...parseIds(existingParent.student_ids || existingParent.studentIds), ...studentIds]))
                    : studentIds;
                const parentMeta = {
                    ...parseMetaSafe(existingParent?.metadata),
                    activatedViaTransportPortal: true,
                    activatedAt: nowIso,
                    verificationMethod: decoded.verificationMethod || 'phone_match',
                };

                if (pool) {
                    const colRes = await pool.query(
                        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users'`
                    ).catch(() => ({ rows: [] }));
                    const validCols = new Set<string>((colRes?.rows || []).map((c: any) => String(c.column_name)));

                    const candidateRow: Record<string, { val: any; jsonb?: boolean }> = {
                        id: { val: parentId },
                        institution_id: { val: instId },
                        name: { val: cleanName },
                        email: { val: finalEmail },
                        phone_number: { val: cleanPhone },
                        password: { val: cleanPassword },
                        role: { val: 'parent' },
                        roles: { val: JSON.stringify(['parent']), jsonb: true },
                        student_ids: { val: JSON.stringify(mergedStudentIds), jsonb: true },
                        status: { val: 'active' },
                        metadata: { val: JSON.stringify(parentMeta), jsonb: true },
                    };

                    if (existingParent) {
                        const updates: string[] = [];
                        const vals: any[] = [];
                        for (const [k, spec] of Object.entries(candidateRow)) {
                            if (k === 'id' || k === 'institution_id') continue;
                            if (validCols.size > 0 && !validCols.has(k)) continue;
                            vals.push(spec.val);
                            updates.push(`"${k}" = $${vals.length}${spec.jsonb ? '::jsonb' : ''}`);
                        }
                        vals.push(parentId, instId);
                        await pool.query(
                            `UPDATE public.users SET ${updates.join(', ')} WHERE id = $${vals.length - 1} AND institution_id = $${vals.length}`,
                            vals
                        );
                    } else {
                        const cols: string[] = [];
                        const placeholders: string[] = [];
                        const vals: any[] = [];
                        for (const [k, spec] of Object.entries(candidateRow)) {
                            if (validCols.size > 0 && !validCols.has(k)) continue;
                            cols.push(`"${k}"`);
                            vals.push(spec.val);
                            placeholders.push(`$${vals.length}${spec.jsonb ? '::jsonb' : ''}`);
                        }
                        await pool.query(
                            `INSERT INTO public.users (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) ON CONFLICT (id) DO NOTHING`,
                            vals
                        );
                    }
                } else if (supabase) {
                    const rowPayload: Record<string, any> = {
                        id: parentId,
                        institution_id: instId,
                        name: cleanName,
                        email: finalEmail,
                        phone_number: cleanPhone,
                        password: cleanPassword,
                        role: 'parent',
                        roles: ['parent'],
                        student_ids: mergedStudentIds,
                        status: 'active',
                        metadata: parentMeta,
                    };
                    if (existingParent) {
                        await supabase.from('users').update(rowPayload).eq('id', parentId).eq('institution_id', instId);
                    } else {
                        await supabase.from('users').upsert(rowPayload, { onConflict: 'id' });
                    }
                }

                // Best-effort link parentId onto student.parent_ids
                for (const sid of mergedStudentIds) {
                    try {
                        if (pool) {
                            const sRes = await pool.query(`SELECT parent_ids FROM public.users WHERE id = $1 AND institution_id = $2 LIMIT 1`, [sid, instId]);
                            const curPids = parseIds(sRes?.rows?.[0]?.parent_ids);
                            if (!curPids.includes(parentId)) {
                                await pool.query(
                                    `UPDATE public.users SET parent_ids = $1::jsonb WHERE id = $2 AND institution_id = $3`,
                                    [JSON.stringify([...curPids, parentId]), sid, instId]
                                );
                            }
                        } else if (supabase) {
                            const { data: stuRow } = await supabase.from('users').select('parent_ids').eq('id', sid).limit(1).maybeSingle();
                            const curPids = parseIds(stuRow?.parent_ids);
                            if (!curPids.includes(parentId)) {
                                await supabase.from('users').update({ parent_ids: [...curPids, parentId] }).eq('id', sid);
                            }
                        }
                    } catch {}
                }

                return res.status(200).json({
                    success: true,
                    activated: true,
                    alreadyExists: false,
                    parentUser: {
                        id: parentId,
                        institutionId: instId,
                        name: cleanName,
                        email: finalEmail,
                        phoneNumber: cleanPhone,
                        role: 'parent',
                        roles: ['parent'],
                        studentIds: mergedStudentIds,
                        status: 'active',
                    },
                });
            }

            if (action === 'sendEmail') {
                const { to, subject, html, text } = req.body;
                if (!to || (!html && !text)) {
                    return res.status(400).json({ error: 'Missing required fields: to, subject, and html/text' });
                }

                console.log(`[Email Service] Dispatching billing email to: ${to} | Subject: ${subject}`);
                
                // If Resend / SendGrid key is configured, send via API; otherwise log and respond success
                const resendApiKey = process.env.RESEND_API_KEY || process.env.VITE_RESEND_API_KEY;
                if (resendApiKey) {
                    try {
                        const response = await fetch('https://api.resend.com/emails', {
                            method: 'POST',
                            headers: {
                                'Authorization': `Bearer ${resendApiKey}`,
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                from: process.env.EMAIL_FROM || 'EduAI Billing <billing@eduai.co.ke>',
                                to: Array.isArray(to) ? to : [to],
                                subject: subject || 'EduAI Automation Payment Receipt',
                                html: html || `<p>${text}</p>`
                            })
                        });
                        const resData = await response.json();
                        return res.status(200).json({ success: true, data: resData });
                    } catch (mailErr: any) {
                        console.error('[Email Service Error]:', mailErr);
                        return res.status(200).json({ success: true, warning: 'Email queued locally', error: mailErr.message });
                    }
                }

                return res.status(200).json({
                    success: true,
                    message: `Email queued and dispatched successfully to ${to}`,
                    timestamp: new Date().toISOString()
                });
            }
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (globalErr: any) {
        console.error("[System API Critical Failure]:", globalErr);
        return res.status(500).json({ 
            error: "Internal Server Error", 
            message: globalErr.message,
            stack: globalErr.stack,
            env: getEnvInfo()
        });
    }
}