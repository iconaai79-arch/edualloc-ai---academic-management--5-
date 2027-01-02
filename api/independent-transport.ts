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
            max: 6,
            idleTimeoutMillis: 15000,
            connectionTimeoutMillis: 8000,
        });
        return _pgPool;
    } catch (err) {
        console.warn('[api/independent-transport] PG pool init failed:', err);
        return null;
    }
};

const ensureTables = async (pool: any) => {
    if (_schemaChecked) return;
    await pool.query(`
        CREATE TABLE IF NOT EXISTS public.independent_transport_operators (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            owner_user_id VARCHAR(120) NOT NULL UNIQUE,
            slug VARCHAR(80) NOT NULL UNIQUE,
            business_name VARCHAR(160) NOT NULL,
            owner_name VARCHAR(160),
            phone_number VARCHAR(30) NOT NULL,
            mpesa_phone_number VARCHAR(30),
            email VARCHAR(160),
            town VARCHAR(120) NOT NULL DEFAULT 'Nairobi',
            county VARCHAR(120),
            ntsa_psv_ref VARCHAR(80),
            is_verified BOOLEAN NOT NULL DEFAULT FALSE,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            sms_balance INTEGER NOT NULL DEFAULT 0,
            subscription_ends_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_vehicles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            plate_number VARCHAR(30) NOT NULL,
            model VARCHAR(100),
            capacity INTEGER NOT NULL DEFAULT 14,
            driver_name VARCHAR(120),
            driver_phone VARCHAR(30),
            minder_name VARCHAR(120),
            minder_phone VARCHAR(30),
            insurance_expiry DATE,
            ntsa_expiry DATE,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_routes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            vehicle_id UUID REFERENCES public.independent_transport_vehicles(id) ON DELETE SET NULL,
            route_name VARCHAR(160) NOT NULL,
            pickup_zone VARCHAR(200),
            schools_served TEXT[] NOT NULL DEFAULT '{}',
            capacity INTEGER NOT NULL DEFAULT 14,
            monthly_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
            termly_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
            one_way_pct NUMERIC(5, 2) NOT NULL DEFAULT 60,
            morning_departure VARCHAR(20),
            evening_departure VARCHAR(20),
            is_open_for_signup BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_subscriptions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            route_id UUID NOT NULL REFERENCES public.independent_transport_routes(id) ON DELETE CASCADE,
            student_name VARCHAR(160) NOT NULL,
            school_name VARCHAR(160) NOT NULL,
            school_institution_id TEXT,
            grade_or_class VARCHAR(60),
            parent_name VARCHAR(160) NOT NULL,
            parent_phone VARCHAR(30) NOT NULL,
            parent_email VARCHAR(160),
            pickup_landmark VARCHAR(200),
            dropoff_landmark VARCHAR(200),
            stop_order INTEGER NOT NULL DEFAULT 1,
            trip_preference VARCHAR(20) NOT NULL DEFAULT 'both',
            billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly',
            fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
            status VARCHAR(25) NOT NULL DEFAULT 'active',
            source VARCHAR(20) NOT NULL DEFAULT 'manual',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE public.independent_transport_subscriptions ADD COLUMN IF NOT EXISTS dropoff_landmark VARCHAR(200);

        CREATE TABLE IF NOT EXISTS public.independent_transport_bills (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            subscription_id UUID NOT NULL REFERENCES public.independent_transport_subscriptions(id) ON DELETE CASCADE,
            period_label VARCHAR(60) NOT NULL,
            amount NUMERIC(12, 2) NOT NULL,
            amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
            status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
            payment_method VARCHAR(25),
            payment_reference VARCHAR(120),
            notes TEXT,
            paid_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE public.independent_transport_bills ADD COLUMN IF NOT EXISTS notes TEXT;

        CREATE TABLE IF NOT EXISTS public.independent_transport_payments (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            subscription_id UUID NOT NULL REFERENCES public.independent_transport_subscriptions(id) ON DELETE CASCADE,
            bill_id UUID REFERENCES public.independent_transport_bills(id) ON DELETE SET NULL,
            receipt_number VARCHAR(40) NOT NULL,
            amount NUMERIC(12, 2) NOT NULL,
            payment_method VARCHAR(25) NOT NULL DEFAULT 'mpesa',
            payment_reference VARCHAR(120),
            notes TEXT,
            paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            posted_by VARCHAR(160),
            status VARCHAR(20) NOT NULL DEFAULT 'posted',
            reversal_reason TEXT,
            reversed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_trips (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            route_id UUID NOT NULL REFERENCES public.independent_transport_routes(id) ON DELETE CASCADE,
            subscription_id UUID NOT NULL REFERENCES public.independent_transport_subscriptions(id) ON DELETE CASCADE,
            trip_date DATE NOT NULL DEFAULT CURRENT_DATE,
            direction VARCHAR(20) NOT NULL,
            event_type VARCHAR(20) NOT NULL,
            location_lat NUMERIC(10, 7),
            location_lng NUMERIC(10, 7),
            sms_sent BOOLEAN NOT NULL DEFAULT FALSE,
            recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_drivers (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            full_name VARCHAR(160) NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'driver',
            phone_number VARCHAR(30) NOT NULL,
            national_id VARCHAR(40),
            license_number VARCHAR(60),
            license_expiry DATE,
            psv_badge_ref VARCHAR(60),
            assigned_vehicle_id UUID REFERENCES public.independent_transport_vehicles(id) ON DELETE SET NULL,
            monthly_salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_expenses (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            vehicle_id UUID REFERENCES public.independent_transport_vehicles(id) ON DELETE SET NULL,
            category VARCHAR(30) NOT NULL DEFAULT 'fuel',
            description VARCHAR(240) NOT NULL,
            amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
            expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
            paid_via VARCHAR(25) NOT NULL DEFAULT 'mpesa',
            receipt_ref VARCHAR(80),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.independent_transport_schools (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            operator_id UUID NOT NULL REFERENCES public.independent_transport_operators(id) ON DELETE CASCADE,
            school_name VARCHAR(160) NOT NULL,
            town VARCHAR(120),
            gate_landmark VARCHAR(200),
            morning_arrival VARCHAR(20),
            evening_pickup VARCHAR(20),
            coordinator_name VARCHAR(160),
            coordinator_phone VARCHAR(30),
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            notes TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    _schemaChecked = true;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const normalizePhone = (raw: string): string => {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('254') && digits.length === 12) return digits;
    if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
    if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
    return digits;
};

const makeSlug = (name: string): string => {
    const base = String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36) || 'transporter';
    return `${base}-${crypto.randomBytes(2).toString('hex')}`;
};

const calcFeeServer = (
    route: { monthly_fee: any; termly_fee: any; one_way_pct: any },
    tripPreference: string,
    billingCycle: string
): number => {
    const full = billingCycle === 'termly'
        ? Math.max(0, Number(route.termly_fee || 0) || Number(route.monthly_fee || 0) * 3)
        : Math.max(0, Number(route.monthly_fee || 0));
    if (tripPreference === 'both') return round2(full);
    const pct = Math.max(0, Math.min(100, Number(route.one_way_pct ?? 60)));
    return round2(full * (pct / 100));
};

const parseSchools = (raw: any): string[] => {
    const list = Array.isArray(raw) ? raw : String(raw || '').split(/[\r\n,;]+/);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of list) {
        const clean = String(item || '').trim();
        if (!clean) continue;
        const k = clean.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(clean);
    }
    return out;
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

        // ── Operator Profile ──
        if (action === 'operator_me') {
            const userId = String(req.query.userId || '').trim();
            const queryInstId = String(req.query.institutionId || '').trim();
            if (!userId) return res.status(400).json({ error: 'userId is required.' });
            const opRes = await pool.query(`SELECT * FROM public.independent_transport_operators WHERE owner_user_id = $1 LIMIT 1`, [userId]);
            const operator = opRes.rows[0] || null;

            // Resolve authoritative SMS pricing (institution custom_sms_price -> sms_config -> global system_settings -> 2)
            let smsPricing: {
                institutionId: string | null;
                institutionCode: string | null;
                customSmsPrice: number | null;
                defaultSmsUnitPrice: number;
                effectiveSmsUnitPrice: number;
                smsBalance: number | null;
                smsConfig: any | null;
            } = {
                institutionId: queryInstId || null,
                institutionCode: null,
                customSmsPrice: null,
                defaultSmsUnitPrice: 2,
                effectiveSmsUnitPrice: 2,
                smsBalance: null,
                smsConfig: null,
            };

            const parsePositiveNum = (val: any): number | null => {
                if (val === null || val === undefined || val === '') return null;
                const n = Number(val);
                return Number.isFinite(n) && n > 0 ? n : null;
            };

            // Resolve authoritative platform subscription status & pricing alongside SMS pricing
            let subscriptionInfo: {
                institutionId: string | null;
                institutionCode: string | null;
                status: 'active' | 'trial' | 'suspended' | 'inactive';
                subscriptionEndsAt: string | null;
                trialEndsAt: string | null;
                isSuspendedForBilling: boolean;
                monthlyPrice: number;
                quarterlyPrice: number;
                yearlyPrice: number;
                hasCustomMonthly: boolean;
                hasCustomQuarterly: boolean;
                hasCustomYearly: boolean;
            } = {
                institutionId: queryInstId || null,
                institutionCode: null,
                status: operator?.is_active === false ? 'inactive' : 'active',
                subscriptionEndsAt: operator?.subscription_ends_at ? String(operator.subscription_ends_at) : null,
                trialEndsAt: null,
                isSuspendedForBilling: false,
                monthlyPrice: 10000,
                quarterlyPrice: 30000,
                yearlyPrice: 100000,
                hasCustomMonthly: false,
                hasCustomQuarterly: false,
                hasCustomYearly: false,
            };

            try {
                const sysRes = await pool.query(`SELECT data FROM public.system_settings WHERE id = 1 LIMIT 1`).catch(() => null);
                const rawSys = sysRes?.rows?.[0]?.data;
                const sysData = rawSys ? (typeof rawSys === 'string' ? JSON.parse(rawSys) : rawSys) : null;
                const sysPrice = parsePositiveNum(sysData?.smsUnitPrice ?? sysData?.sms_unit_price ?? sysData?.smsConfig?.smsUnitPrice ?? sysData?.smsConfig?.sms_unit_price);
                if (sysPrice !== null) {
                    smsPricing.defaultSmsUnitPrice = sysPrice;
                    smsPricing.effectiveSmsUnitPrice = sysPrice;
                }
                const subCfg = sysData?.subscriptionConfig || sysData?.subscription_config || {};
                const defMonthly = parsePositiveNum(subCfg.defaultMonthlyPrice ?? subCfg.default_monthly_price ?? subCfg.monthly);
                const defQuarterly = parsePositiveNum(subCfg.defaultQuarterlyPrice ?? subCfg.default_quarterly_price ?? subCfg.quarterly);
                const defYearly = parsePositiveNum(subCfg.defaultYearlyPrice ?? subCfg.default_yearly_price ?? subCfg.yearly);
                if (defMonthly !== null) {
                    subscriptionInfo.monthlyPrice = defMonthly;
                    subscriptionInfo.quarterlyPrice = defQuarterly ?? defMonthly * 3;
                }
                if (defQuarterly !== null) {
                    subscriptionInfo.quarterlyPrice = defQuarterly;
                }
                if (defYearly !== null) {
                    subscriptionInfo.yearlyPrice = defYearly;
                } else if (defMonthly !== null) {
                    subscriptionInfo.yearlyPrice = defMonthly * 10;
                }
            } catch (_) {}

            try {
                let targetInstId = queryInstId;
                if (!targetInstId) {
                    const uRes = await pool.query(`SELECT institution_id FROM public.users WHERE id = $1 LIMIT 1`, [userId]).catch(() => null);
                    const uInst = uRes?.rows?.[0]?.institution_id;
                    if (uInst) targetInstId = String(uInst).trim();
                }
                if (targetInstId && targetInstId !== 'SYSTEM' && targetInstId !== 'GLOBAL') {
                    const instRes = await pool.query(`SELECT * FROM public.institutions WHERE id = $1 LIMIT 1`, [targetInstId]).catch(() => null);
                    const inst = instRes?.rows?.[0];
                    if (inst) {
                        const rawMeta = inst.metadata ? (typeof inst.metadata === 'string' ? JSON.parse(inst.metadata) : inst.metadata) : {};
                        const rawSmsCfg = inst.sms_config || inst.smsConfig || rawMeta?.smsConfig || null;
                        const smsCfg = rawSmsCfg ? (typeof rawSmsCfg === 'string' ? JSON.parse(rawSmsCfg) : rawSmsCfg) : null;
                        const customPrice = parsePositiveNum(
                            inst.custom_sms_price ??
                            inst.customSmsPrice ??
                            rawMeta?.customSmsPrice ??
                            rawMeta?.custom_sms_price ??
                            smsCfg?.smsUnitPrice ??
                            smsCfg?.sms_unit_price
                        );
                        smsPricing.institutionId = String(inst.id);
                        smsPricing.institutionCode = inst.institution_code || inst.institutionCode || null;
                        smsPricing.customSmsPrice = customPrice;
                        smsPricing.effectiveSmsUnitPrice = customPrice ?? smsPricing.defaultSmsUnitPrice;
                        const balNum = Number(inst.sms_balance ?? inst.smsBalance);
                        if (Number.isFinite(balNum)) smsPricing.smsBalance = balNum;
                        if (smsCfg) {
                            smsPricing.smsConfig = {
                                smsUnitPrice: parsePositiveNum(smsCfg.smsUnitPrice ?? smsCfg.sms_unit_price) ?? undefined,
                                senderId: smsCfg.senderId || smsCfg.sender_id || undefined,
                            };
                        }

                        const rawCustomSub = inst.custom_subscription_price || inst.customSubscriptionPrice || rawMeta?.customSubscriptionPrice || rawMeta?.custom_subscription_price || null;
                        const customSub = rawCustomSub ? (typeof rawCustomSub === 'string' ? JSON.parse(rawCustomSub) : rawCustomSub) : null;
                        const cMonthly = parsePositiveNum(customSub?.monthly);
                        const cQuarterly = parsePositiveNum(customSub?.quarterly);
                        const cYearly = parsePositiveNum(customSub?.yearly);

                        subscriptionInfo.institutionId = String(inst.id);
                        subscriptionInfo.institutionCode = inst.institution_code || inst.institutionCode || null;
                        subscriptionInfo.status = (inst.status || (inst.is_active === false ? 'inactive' : 'active')) as any;
                        subscriptionInfo.subscriptionEndsAt = inst.subscription_ends_at || inst.subscriptionEndsAt || subscriptionInfo.subscriptionEndsAt;
                        subscriptionInfo.trialEndsAt = inst.trial_ends_at || inst.trialEndsAt || null;
                        subscriptionInfo.isSuspendedForBilling = Boolean(inst.is_suspended_for_billing ?? inst.isSuspendedForBilling ?? inst.status === 'suspended');
                        if (cMonthly !== null) {
                            subscriptionInfo.monthlyPrice = cMonthly;
                            subscriptionInfo.hasCustomMonthly = true;
                        }
                        if (cQuarterly !== null) {
                            subscriptionInfo.quarterlyPrice = cQuarterly;
                            subscriptionInfo.hasCustomQuarterly = true;
                        }
                        if (cYearly !== null) {
                            subscriptionInfo.yearlyPrice = cYearly;
                            subscriptionInfo.hasCustomYearly = true;
                        }
                    }
                }
            } catch (_) {}

            if (!operator) return res.status(200).json({ operator: null, smsPricing, subscriptionInfo, vehicles: [], routes: [], subscriptions: [], bills: [], payments: [], drivers: [], expenses: [], schools: [] });

            const [vehRes, rtRes, subRes, billRes, payRes, drvRes, expRes, schRes] = await Promise.all([
                pool.query(`SELECT * FROM public.independent_transport_vehicles WHERE operator_id = $1 ORDER BY created_at DESC`, [operator.id]),
                pool.query(`SELECT * FROM public.independent_transport_routes WHERE operator_id = $1 ORDER BY created_at DESC`, [operator.id]),
                pool.query(`SELECT * FROM public.independent_transport_subscriptions WHERE operator_id = $1 ORDER BY route_id, stop_order ASC, student_name ASC`, [operator.id]),
                pool.query(`
                    SELECT b.*, s.student_name, s.school_name, s.parent_name, s.parent_phone, s.grade_or_class, s.route_id
                      FROM public.independent_transport_bills b
                      JOIN public.independent_transport_subscriptions s ON s.id = b.subscription_id
                     WHERE b.operator_id = $1
                     ORDER BY b.created_at DESC
                     LIMIT 600
                `, [operator.id]),
                pool.query(`
                    SELECT p.*, s.student_name, s.school_name, s.parent_name, s.parent_phone, s.grade_or_class, s.route_id, b.period_label
                      FROM public.independent_transport_payments p
                      JOIN public.independent_transport_subscriptions s ON s.id = p.subscription_id
                      LEFT JOIN public.independent_transport_bills b ON b.id = p.bill_id
                     WHERE p.operator_id = $1
                     ORDER BY p.paid_at DESC, p.created_at DESC
                     LIMIT 400
                `, [operator.id]),
                pool.query(`SELECT * FROM public.independent_transport_drivers WHERE operator_id = $1 ORDER BY created_at DESC`, [operator.id]),
                pool.query(`SELECT * FROM public.independent_transport_expenses WHERE operator_id = $1 ORDER BY expense_date DESC, created_at DESC LIMIT 400`, [operator.id]),
                pool.query(`SELECT * FROM public.independent_transport_schools WHERE operator_id = $1 ORDER BY school_name ASC`, [operator.id]),
            ]);

            return res.status(200).json({
                operator,
                smsPricing,
                subscriptionInfo,
                vehicles: vehRes.rows,
                routes: rtRes.rows,
                subscriptions: subRes.rows,
                bills: billRes.rows,
                payments: payRes.rows,
                drivers: drvRes.rows,
                expenses: expRes.rows,
                schools: schRes.rows,
            });
        }

        if (action === 'operator_register' && req.method === 'POST') {
            const { userId, businessName, ownerName, phoneNumber, mpesaPhoneNumber, email, town, county, ntsaPsvRef } = req.body || {};
            if (!userId || !businessName || !phoneNumber) {
                return res.status(400).json({ error: 'userId, businessName, and phoneNumber are required.' });
            }
            const cleanPhone = normalizePhone(phoneNumber);
            const cleanMpesa = mpesaPhoneNumber ? normalizePhone(mpesaPhoneNumber) : cleanPhone;
            const slug = makeSlug(businessName);

            const r = await pool.query(`
                INSERT INTO public.independent_transport_operators (
                    owner_user_id, slug, business_name, owner_name, phone_number,
                    mpesa_phone_number, email, town, county, ntsa_psv_ref
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                ON CONFLICT (owner_user_id) DO UPDATE SET
                    business_name = EXCLUDED.business_name,
                    owner_name = EXCLUDED.owner_name,
                    phone_number = EXCLUDED.phone_number,
                    mpesa_phone_number = EXCLUDED.mpesa_phone_number,
                    email = EXCLUDED.email,
                    town = EXCLUDED.town,
                    county = EXCLUDED.county,
                    ntsa_psv_ref = EXCLUDED.ntsa_psv_ref,
                    updated_at = NOW()
                RETURNING *
            `, [
                String(userId), slug, String(businessName).trim().slice(0, 160),
                ownerName ? String(ownerName).trim().slice(0, 160) : null,
                cleanPhone, cleanMpesa, email || null,
                String(town || 'Nairobi').trim().slice(0, 120),
                county ? String(county).trim().slice(0, 120) : null,
                ntsaPsvRef ? String(ntsaPsvRef).trim().slice(0, 80) : null
            ]);
            return res.status(200).json({ operator: r.rows[0] });
        }

        // ── Vehicles ──
        if (action === 'vehicle_save' && req.method === 'POST') {
            const { id, operatorId, plateNumber, model, capacity, driverName, driverPhone, minderName, minderPhone, insuranceExpiry, ntsaExpiry, status } = req.body || {};
            if (!operatorId || !plateNumber) return res.status(400).json({ error: 'operatorId and plateNumber are required.' });
            const cleanPlate = String(plateNumber).trim().toUpperCase().slice(0, 30);
            const cap = Math.max(1, Number(capacity || 14));
            if (id) {
                const r = await pool.query(`
                    UPDATE public.independent_transport_vehicles
                       SET plate_number=$2, model=$3, capacity=$4, driver_name=$5, driver_phone=$6,
                           minder_name=$7, minder_phone=$8, insurance_expiry=$9, ntsa_expiry=$10, status=$11
                     WHERE id=$1 AND operator_id=$12
                     RETURNING *
                `, [id, cleanPlate, model || null, cap, driverName || null, driverPhone ? normalizePhone(driverPhone) : null, minderName || null, minderPhone ? normalizePhone(minderPhone) : null, insuranceExpiry || null, ntsaExpiry || null, status || 'active', operatorId]);
                return res.status(200).json({ vehicle: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.independent_transport_vehicles (
                    operator_id, plate_number, model, capacity, driver_name, driver_phone,
                    minder_name, minder_phone, insurance_expiry, ntsa_expiry, status
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
                RETURNING *
            `, [operatorId, cleanPlate, model || null, cap, driverName || null, driverPhone ? normalizePhone(driverPhone) : null, minderName || null, minderPhone ? normalizePhone(minderPhone) : null, insuranceExpiry || null, ntsaExpiry || null, status || 'active']);
            return res.status(200).json({ vehicle: r.rows[0] });
        }

        if (action === 'vehicle_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_vehicles WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        // ── Routes (Multi-School) ──
        if (action === 'route_save' && req.method === 'POST') {
            const { id, operatorId, vehicleId, routeName, pickupZone, schoolsServed, capacity, monthlyFee, termlyFee, oneWayPct, morningDeparture, eveningDeparture, isOpenForSignup } = req.body || {};
            if (!operatorId || !routeName) return res.status(400).json({ error: 'operatorId and routeName are required.' });
            const schools = parseSchools(schoolsServed);
            const cap = Math.max(1, Number(capacity || 14));
            const mFee = round2(Math.max(0, Number(monthlyFee || 0)));
            const tFee = round2(Math.max(0, Number(termlyFee || 0)));
            const owPct = Math.max(0, Math.min(100, Number(oneWayPct ?? 60)));

            if (id) {
                const r = await pool.query(`
                    UPDATE public.independent_transport_routes
                       SET vehicle_id=$2, route_name=$3, pickup_zone=$4, schools_served=$5, capacity=$6,
                           monthly_fee=$7, termly_fee=$8, one_way_pct=$9, morning_departure=$10,
                           evening_departure=$11, is_open_for_signup=$12, updated_at=NOW()
                     WHERE id=$1 AND operator_id=$13
                     RETURNING *
                `, [id, vehicleId || null, String(routeName).trim().slice(0, 160), pickupZone || null, schools, cap, mFee, tFee, owPct, morningDeparture || null, eveningDeparture || null, isOpenForSignup !== false, operatorId]);
                return res.status(200).json({ route: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.independent_transport_routes (
                    operator_id, vehicle_id, route_name, pickup_zone, schools_served, capacity,
                    monthly_fee, termly_fee, one_way_pct, morning_departure, evening_departure, is_open_for_signup
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
                RETURNING *
            `, [operatorId, vehicleId || null, String(routeName).trim().slice(0, 160), pickupZone || null, schools, cap, mFee, tFee, owPct, morningDeparture || null, eveningDeparture || null, isOpenForSignup !== false]);
            return res.status(200).json({ route: r.rows[0] });
        }

        if (action === 'route_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_routes WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        // ── Schools Directory & Consolidation ──
        if (action === 'school_save' && req.method === 'POST') {
            const {
                id, operatorId, schoolName, town, gateLandmark,
                morningArrival, eveningPickup, coordinatorName, coordinatorPhone,
                status = 'active', notes
            } = req.body || {};
            const cleanName = String(schoolName || '').trim().slice(0, 160);
            if (!operatorId || !cleanName) {
                return res.status(400).json({ error: 'operatorId and schoolName are required.' });
            }
            const cleanPhone = coordinatorPhone ? normalizePhone(coordinatorPhone) : null;

            if (id) {
                const prevRes = await pool.query(
                    `SELECT school_name FROM public.independent_transport_schools WHERE id=$1 AND operator_id=$2 LIMIT 1`,
                    [id, operatorId]
                );
                const oldName = String(prevRes.rows[0]?.school_name || '').trim();
                const upd = await pool.query(`
                    UPDATE public.independent_transport_schools
                       SET school_name=$2, town=$3, gate_landmark=$4, morning_arrival=$5,
                           evening_pickup=$6, coordinator_name=$7, coordinator_phone=$8,
                           status=$9, notes=$10, updated_at=NOW()
                     WHERE id=$1 AND operator_id=$11
                     RETURNING *
                `, [
                    id, cleanName, town ? String(town).trim().slice(0, 120) : null,
                    gateLandmark ? String(gateLandmark).trim().slice(0, 200) : null,
                    morningArrival ? String(morningArrival).trim().slice(0, 20) : null,
                    eveningPickup ? String(eveningPickup).trim().slice(0, 20) : null,
                    coordinatorName ? String(coordinatorName).trim().slice(0, 160) : null,
                    cleanPhone || null,
                    ['active', 'inactive'].includes(status) ? status : 'active',
                    notes ? String(notes).trim() : null,
                    operatorId
                ]);

                if (oldName && oldName !== cleanName) {
                    await pool.query(
                        `UPDATE public.independent_transport_subscriptions
                            SET school_name=$3, updated_at=NOW()
                          WHERE operator_id=$1 AND LOWER(school_name)=LOWER($2)`,
                        [operatorId, oldName, cleanName]
                    );
                    const rtRows = await pool.query(
                        `SELECT id, schools_served FROM public.independent_transport_routes WHERE operator_id=$1`,
                        [operatorId]
                    );
                    for (const rt of rtRows.rows) {
                        const arr = Array.isArray(rt.schools_served) ? rt.schools_served : [];
                        if (arr.some((s: string) => String(s).trim().toLowerCase() === oldName.toLowerCase())) {
                            const nextArr = parseSchools(arr.map((s: string) =>
                                String(s).trim().toLowerCase() === oldName.toLowerCase() ? cleanName : s
                            ));
                            await pool.query(
                                `UPDATE public.independent_transport_routes SET schools_served=$2 WHERE id=$1`,
                                [rt.id, nextArr]
                            );
                        }
                    }
                }
                return res.status(200).json({ school: upd.rows[0] });
            }

            const existingRes = await pool.query(
                `SELECT * FROM public.independent_transport_schools WHERE operator_id=$1 AND LOWER(school_name)=LOWER($2) LIMIT 1`,
                [operatorId, cleanName]
            );
            if (existingRes.rows[0]) {
                const upd = await pool.query(`
                    UPDATE public.independent_transport_schools
                       SET school_name=$2, town=$3, gate_landmark=$4, morning_arrival=$5,
                           evening_pickup=$6, coordinator_name=$7, coordinator_phone=$8,
                           status=$9, notes=$10, updated_at=NOW()
                     WHERE id=$1 AND operator_id=$11
                     RETURNING *
                `, [
                    existingRes.rows[0].id, cleanName, town ? String(town).trim().slice(0, 120) : null,
                    gateLandmark ? String(gateLandmark).trim().slice(0, 200) : null,
                    morningArrival ? String(morningArrival).trim().slice(0, 20) : null,
                    eveningPickup ? String(eveningPickup).trim().slice(0, 20) : null,
                    coordinatorName ? String(coordinatorName).trim().slice(0, 160) : null,
                    cleanPhone || null,
                    ['active', 'inactive'].includes(status) ? status : 'active',
                    notes ? String(notes).trim() : null,
                    operatorId
                ]);
                return res.status(200).json({ school: upd.rows[0] });
            }

            const ins = await pool.query(`
                INSERT INTO public.independent_transport_schools (
                    operator_id, school_name, town, gate_landmark, morning_arrival,
                    evening_pickup, coordinator_name, coordinator_phone, status, notes
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
                RETURNING *
            `, [
                operatorId, cleanName, town ? String(town).trim().slice(0, 120) : null,
                gateLandmark ? String(gateLandmark).trim().slice(0, 200) : null,
                morningArrival ? String(morningArrival).trim().slice(0, 20) : null,
                eveningPickup ? String(eveningPickup).trim().slice(0, 20) : null,
                coordinatorName ? String(coordinatorName).trim().slice(0, 160) : null,
                cleanPhone || null,
                ['active', 'inactive'].includes(status) ? status : 'active',
                notes ? String(notes).trim() : null
            ]);
            return res.status(200).json({ school: ins.rows[0] });
        }

        if (action === 'school_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_schools WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        if (action === 'school_merge' && req.method === 'POST') {
            const { operatorId, sourceNames, targetSchoolName } = req.body || {};
            const target = String(targetSchoolName || '').trim().slice(0, 160);
            const sources = Array.isArray(sourceNames)
                ? sourceNames.map((s: any) => String(s || '').trim()).filter(Boolean)
                : [];
            if (!operatorId || !target || sources.length === 0) {
                return res.status(400).json({ error: 'operatorId, sourceNames, and targetSchoolName are required.' });
            }
            const sourceLowers = Array.from(new Set(sources.map(s => s.toLowerCase())));

            // Ensure canonical target exists in schools table
            const existingTarget = await pool.query(
                `SELECT id FROM public.independent_transport_schools WHERE operator_id=$1 AND LOWER(school_name)=LOWER($2) LIMIT 1`,
                [operatorId, target]
            );
            if (!existingTarget.rows[0]) {
                await pool.query(
                    `INSERT INTO public.independent_transport_schools (operator_id, school_name, status) VALUES ($1, $2, 'active')`,
                    [operatorId, target]
                );
            }

            // Update subscriptions
            const subUpd = await pool.query(
                `UPDATE public.independent_transport_subscriptions
                    SET school_name=$3, updated_at=NOW()
                  WHERE operator_id=$1 AND LOWER(school_name) = ANY($2::text[])`,
                [operatorId, sourceLowers, target]
            );

            // Update routes schools_served arrays
            const rtRows = await pool.query(
                `SELECT id, schools_served FROM public.independent_transport_routes WHERE operator_id=$1`,
                [operatorId]
            );
            let routesUpdated = 0;
            for (const rt of rtRows.rows) {
                const arr = Array.isArray(rt.schools_served) ? rt.schools_served : [];
                if (arr.some((s: string) => sourceLowers.includes(String(s).trim().toLowerCase()))) {
                    const nextArr = parseSchools(arr.map((s: string) =>
                        sourceLowers.includes(String(s).trim().toLowerCase()) ? target : s
                    ));
                    await pool.query(
                        `UPDATE public.independent_transport_routes SET schools_served=$2 WHERE id=$1`,
                        [rt.id, nextArr]
                    );
                    routesUpdated += 1;
                }
            }

            // Remove redundant school directory entries whose lowercase name was merged into target
            const toDelete = sourceLowers.filter(s => s !== target.toLowerCase());
            if (toDelete.length > 0) {
                await pool.query(
                    `DELETE FROM public.independent_transport_schools WHERE operator_id=$1 AND LOWER(school_name) = ANY($2::text[])`,
                    [operatorId, toDelete]
                );
            }

            return res.status(200).json({
                ok: true,
                studentsUpdated: Number(subUpd.rowCount || 0),
                routesUpdated,
            });
        }

        if (action === 'schools_sync_from_records' && req.method === 'POST') {
            const { operatorId } = req.body || {};
            if (!operatorId) return res.status(400).json({ error: 'operatorId is required.' });
            const [rtRes, subRes, exRes] = await Promise.all([
                pool.query(`SELECT schools_served FROM public.independent_transport_routes WHERE operator_id=$1`, [operatorId]),
                pool.query(`SELECT DISTINCT school_name FROM public.independent_transport_subscriptions WHERE operator_id=$1`, [operatorId]),
                pool.query(`SELECT school_name FROM public.independent_transport_schools WHERE operator_id=$1`, [operatorId]),
            ]);
            const existing = new Set<string>(exRes.rows.map((r: any) => String(r.school_name || '').trim().toLowerCase()));
            const discovered = new Map<string, string>();
            rtRes.rows.forEach((r: any) => {
                (Array.isArray(r.schools_served) ? r.schools_served : []).forEach((s: string) => {
                    const clean = String(s || '').trim().slice(0, 160);
                    if (clean && !existing.has(clean.toLowerCase()) && !discovered.has(clean.toLowerCase())) {
                        discovered.set(clean.toLowerCase(), clean);
                    }
                });
            });
            subRes.rows.forEach((r: any) => {
                const clean = String(r.school_name || '').trim().slice(0, 160);
                if (clean && !existing.has(clean.toLowerCase()) && !discovered.has(clean.toLowerCase())) {
                    discovered.set(clean.toLowerCase(), clean);
                }
            });
            let addedCount = 0;
            for (const name of discovered.values()) {
                await pool.query(
                    `INSERT INTO public.independent_transport_schools (operator_id, school_name, status) VALUES ($1, $2, 'active')`,
                    [operatorId, name]
                );
                addedCount += 1;
            }
            const allRes = await pool.query(
                `SELECT * FROM public.independent_transport_schools WHERE operator_id = $1 ORDER BY school_name ASC`,
                [operatorId]
            );
            return res.status(200).json({ addedCount, schools: allRes.rows });
        }

        // ── Student Subscriptions (No School Approval Required) ──
        if (action === 'subscription_save' && req.method === 'POST') {
            const {
                id, operatorId, routeId, studentName, schoolName, schoolInstitutionId,
                gradeOrClass, parentName, parentPhone, parentEmail, pickupLandmark, dropoffLandmark,
                stopOrder, tripPreference = 'both', billingCycle = 'monthly',
                feeAmount, status = 'active', source = 'manual'
            } = req.body || {};
            if (!operatorId || !routeId || !studentName || !schoolName || !parentName || !parentPhone) {
                return res.status(400).json({ error: 'Missing required student or parent fields.' });
            }
            const rtRes = await pool.query(`SELECT * FROM public.independent_transport_routes WHERE id=$1 AND operator_id=$2 LIMIT 1`, [routeId, operatorId]);
            const route = rtRes.rows[0];
            if (!route) return res.status(404).json({ error: 'Route not found.' });

            const resolvedFee = feeAmount != null && Number(feeAmount) > 0
                ? round2(Number(feeAmount))
                : calcFeeServer(route, tripPreference, billingCycle);
            const cleanParentPhone = normalizePhone(parentPhone);
            const cleanPickup = pickupLandmark ? String(pickupLandmark).trim().slice(0, 200) || null : null;
            const cleanDropoff = dropoffLandmark ? String(dropoffLandmark).trim().slice(0, 200) || null : null;

            if (id) {
                const r = await pool.query(`
                    UPDATE public.independent_transport_subscriptions
                       SET route_id=$2, student_name=$3, school_name=$4, school_institution_id=$5,
                           grade_or_class=$6, parent_name=$7, parent_phone=$8, parent_email=$9,
                           pickup_landmark=$10, dropoff_landmark=$11, stop_order=$12, trip_preference=$13, billing_cycle=$14,
                           fee_amount=$15, status=$16, updated_at=NOW()
                     WHERE id=$1 AND operator_id=$17
                     RETURNING *
                `, [id, routeId, String(studentName).trim(), String(schoolName).trim(), schoolInstitutionId || null, gradeOrClass || null, String(parentName).trim(), cleanParentPhone, parentEmail || null, cleanPickup, cleanDropoff, Math.max(1, Number(stopOrder || 1)), tripPreference, billingCycle, resolvedFee, status, operatorId]);
                return res.status(200).json({ subscription: r.rows[0] });
            }

            const r = await pool.query(`
                INSERT INTO public.independent_transport_subscriptions (
                    operator_id, route_id, student_name, school_name, school_institution_id,
                    grade_or_class, parent_name, parent_phone, parent_email, pickup_landmark, dropoff_landmark,
                    stop_order, trip_preference, billing_cycle, fee_amount, status, source
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
                RETURNING *
            `, [operatorId, routeId, String(studentName).trim(), String(schoolName).trim(), schoolInstitutionId || null, gradeOrClass || null, String(parentName).trim(), cleanParentPhone, parentEmail || null, cleanPickup, cleanDropoff, Math.max(1, Number(stopOrder || 1)), tripPreference, billingCycle, resolvedFee, status, source]);
            return res.status(200).json({ subscription: r.rows[0] });
        }

        if (action === 'subscriptions_bulk_import' && req.method === 'POST') {
            const { operatorId, rows, skipDuplicates = true } = req.body || {};
            if (!operatorId || !Array.isArray(rows) || rows.length === 0) {
                return res.status(400).json({ error: 'operatorId and a non-empty rows array are required.' });
            }
            if (rows.length > 500) {
                return res.status(400).json({ error: 'Please import at most 500 students per file.' });
            }

            const [rtRes, exRes] = await Promise.all([
                pool.query(`SELECT * FROM public.independent_transport_routes WHERE operator_id=$1`, [operatorId]),
                pool.query(`SELECT route_id, student_name, parent_phone FROM public.independent_transport_subscriptions WHERE operator_id=$1`, [operatorId]),
            ]);
            const routeById = new Map<string, any>();
            for (const rt of rtRes.rows) routeById.set(String(rt.id), rt);

            const makeDupKey = (rId: string, sName: string, phone: string) =>
                `${rId}|${String(sName || '').toLowerCase().replace(/\s+/g, ' ').trim()}|${normalizePhone(phone)}`;
            const existingKeys = new Set<string>(
                exRes.rows.map((r: any) => makeDupKey(r.route_id, r.student_name, r.parent_phone))
            );

            const created: any[] = [];
            let skippedCount = 0;
            const failedRows: { index: number; studentName?: string; reason: string }[] = [];

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                for (let i = 0; i < rows.length; i++) {
                    const item = rows[i] || {};
                    const routeId = String(item.routeId || '').trim();
                    const studentName = String(item.studentName || '').trim().slice(0, 160);
                    const schoolName = String(item.schoolName || '').trim().slice(0, 160);
                    const parentName = String(item.parentName || '').trim().slice(0, 160);
                    const parentPhone = normalizePhone(item.parentPhone);
                    const route = routeById.get(routeId);

                    if (!route) {
                        failedRows.push({ index: i + 1, studentName, reason: 'Route not found.' });
                        continue;
                    }
                    if (!studentName || !schoolName || !parentName || !parentPhone || parentPhone.length < 9) {
                        failedRows.push({ index: i + 1, studentName, reason: 'Missing required student, school, or parent details.' });
                        continue;
                    }

                    const dupKey = makeDupKey(routeId, studentName, parentPhone);
                    if (skipDuplicates && existingKeys.has(dupKey)) {
                        skippedCount += 1;
                        continue;
                    }

                    const tripPreference = ['to_school', 'from_school', 'both'].includes(item.tripPreference)
                        ? item.tripPreference
                        : 'both';
                    const billingCycle = ['monthly', 'termly'].includes(item.billingCycle)
                        ? item.billingCycle
                        : 'monthly';
                    const status = ['active', 'pending', 'paused'].includes(item.status)
                        ? item.status
                        : 'active';
                    const resolvedFee = item.feeAmount != null && Number(item.feeAmount) > 0
                        ? round2(Number(item.feeAmount))
                        : calcFeeServer(route, tripPreference, billingCycle);

                    const ins = await client.query(`
                        INSERT INTO public.independent_transport_subscriptions (
                            operator_id, route_id, student_name, school_name, school_institution_id,
                            grade_or_class, parent_name, parent_phone, parent_email, pickup_landmark, dropoff_landmark,
                            stop_order, trip_preference, billing_cycle, fee_amount, status, source
                        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
                        RETURNING *
                    `, [
                        operatorId,
                        routeId,
                        studentName,
                        schoolName,
                        item.schoolInstitutionId || null,
                        item.gradeOrClass ? String(item.gradeOrClass).trim().slice(0, 80) : null,
                        parentName,
                        parentPhone,
                        item.parentEmail ? String(item.parentEmail).trim().slice(0, 160) : null,
                        item.pickupLandmark ? String(item.pickupLandmark).trim().slice(0, 200) : null,
                        item.dropoffLandmark ? String(item.dropoffLandmark).trim().slice(0, 200) : null,
                        Math.max(1, Number(item.stopOrder || 1)),
                        tripPreference,
                        billingCycle,
                        resolvedFee,
                        status,
                        'excel_import'
                    ]);
                    created.push(ins.rows[0]);
                    existingKeys.add(dupKey);
                }
                await client.query('COMMIT');
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }

            return res.status(200).json({
                createdCount: created.length,
                skippedCount,
                failedRows,
                subscriptions: created,
            });
        }

        if (action === 'subscription_status' && req.method === 'POST') {
            const { id, operatorId, status } = req.body || {};
            if (!id || !operatorId || !status) return res.status(400).json({ error: 'id, operatorId, and status are required.' });
            const r = await pool.query(
                `UPDATE public.independent_transport_subscriptions SET status=$3, updated_at=NOW() WHERE id=$1 AND operator_id=$2 RETURNING *`,
                [id, operatorId, status]
            );
            return res.status(200).json({ subscription: r.rows[0] });
        }

        if (action === 'subscription_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_subscriptions WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        // ── Public Parent Self-Subscribe (Zero Login, Zero School Approval) ──
        if (action === 'public_operator') {
            const slug = String(req.query.slug || '').trim().toLowerCase();
            if (!slug) return res.status(400).json({ error: 'Operator slug is required.' });
            const opRes = await pool.query(
                `SELECT id, slug, business_name, owner_name, phone_number, town, county, ntsa_psv_ref, is_verified, is_active FROM public.independent_transport_operators WHERE LOWER(slug) = $1 AND is_active = TRUE LIMIT 1`,
                [slug]
            );
            const operator = opRes.rows[0];
            if (!operator) return res.status(404).json({ error: 'Transporter not found.' });

            const rtRes = await pool.query(`
                SELECT r.*,
                       v.plate_number, v.model,
                       (SELECT COUNT(*)::int FROM public.independent_transport_subscriptions s WHERE s.route_id = r.id AND s.status IN ('active','pending')) AS filled_seats
                  FROM public.independent_transport_routes r
                  LEFT JOIN public.independent_transport_vehicles v ON v.id = r.vehicle_id
                 WHERE r.operator_id = $1 AND r.is_open_for_signup = TRUE
                 ORDER BY r.route_name ASC
            `, [operator.id]);
            return res.status(200).json({ operator, routes: rtRes.rows });
        }

        if (action === 'public_subscribe' && req.method === 'POST') {
            const {
                operatorSlug, routeId, studentName, schoolName, gradeOrClass,
                parentName, parentPhone, parentEmail, pickupLandmark, dropoffLandmark,
                tripPreference = 'both', billingCycle = 'monthly',
                paymentMode = 'pay_later', paymentReference
            } = req.body || {};
            if (!operatorSlug || !routeId || !studentName || !schoolName || !parentName || !parentPhone) {
                return res.status(400).json({ error: 'Please complete all required fields.' });
            }
            const opRes = await pool.query(
                `SELECT * FROM public.independent_transport_operators WHERE LOWER(slug) = $1 AND is_active = TRUE LIMIT 1`,
                [String(operatorSlug).trim().toLowerCase()]
            );
            const operator = opRes.rows[0];
            if (!operator) return res.status(404).json({ error: 'Transporter not found.' });

            const rtRes = await pool.query(
                `SELECT * FROM public.independent_transport_routes WHERE id = $1 AND operator_id = $2 AND is_open_for_signup = TRUE LIMIT 1`,
                [routeId, operator.id]
            );
            const route = rtRes.rows[0];
            if (!route) return res.status(404).json({ error: 'Route is no longer open for signup.' });

            const cntRes = await pool.query(
                `SELECT COUNT(*)::int AS cnt FROM public.independent_transport_subscriptions WHERE route_id = $1 AND status IN ('active','pending')`,
                [route.id]
            );
            if (Number(cntRes.rows[0]?.cnt || 0) >= Number(route.capacity || 0)) {
                return res.status(400).json({ error: 'This route is currently full. Contact the transporter for waitlist options.' });
            }

            const feeAmount = calcFeeServer(route, tripPreference, billingCycle);
            const isPaidNow = paymentMode === 'paid_now' && Boolean(paymentReference);
            const subStatus = isPaidNow ? 'active' : 'pending';
            const cleanPhone = normalizePhone(parentPhone);
            const cleanPickup = pickupLandmark ? String(pickupLandmark).trim().slice(0, 200) || null : null;
            const cleanDropoff = dropoffLandmark ? String(dropoffLandmark).trim().slice(0, 200) || null : null;

            const subRes = await pool.query(`
                INSERT INTO public.independent_transport_subscriptions (
                    operator_id, route_id, student_name, school_name, grade_or_class,
                    parent_name, parent_phone, parent_email, pickup_landmark, dropoff_landmark,
                    stop_order, trip_preference, billing_cycle, fee_amount, status, source
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'parent_link')
                RETURNING *
            `, [
                operator.id, route.id, String(studentName).trim(), String(schoolName).trim(),
                gradeOrClass || null, String(parentName).trim(), cleanPhone, parentEmail || null,
                cleanPickup, cleanDropoff, Number(cntRes.rows[0]?.cnt || 0) + 1,
                tripPreference, billingCycle, feeAmount, subStatus
            ]);
            const subscription = subRes.rows[0];

            const periodLabel = billingCycle === 'termly'
                ? `Term (${new Date().toISOString().slice(0, 7)})`
                : new Date().toISOString().slice(0, 7);
            const billRes = await pool.query(`
                INSERT INTO public.independent_transport_bills (
                    operator_id, subscription_id, period_label, amount, amount_paid, status, payment_method, payment_reference, paid_at
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                RETURNING *
            `, [
                operator.id, subscription.id, periodLabel, feeAmount,
                isPaidNow ? feeAmount : 0, isPaidNow ? 'paid' : 'unpaid',
                isPaidNow ? 'mpesa' : null, paymentReference || null, isPaidNow ? new Date().toISOString() : null
            ]);

            return res.status(200).json({ subscription, bill: billRes.rows[0], operatorName: operator.business_name });
        }

        // ── Public Parent Self-Service: Lookup & Update Pickup / Drop-off Stops ──
        if (action === 'public_parent_subscriptions') {
            const operatorSlug = String(req.query.operatorSlug || req.body?.operatorSlug || '').trim().toLowerCase();
            const rawPhone = String(req.query.parentPhone || req.body?.parentPhone || '').trim();
            const cleanPhone = normalizePhone(rawPhone);
            if (!operatorSlug || cleanPhone.length < 9) {
                return res.status(400).json({ error: 'Transporter slug and valid registered parent phone number are required.' });
            }
            const opRes = await pool.query(
                `SELECT id, business_name FROM public.independent_transport_operators WHERE LOWER(slug) = $1 AND is_active = TRUE LIMIT 1`,
                [operatorSlug]
            );
            const operator = opRes.rows[0];
            if (!operator) return res.status(404).json({ error: 'Transporter not found.' });

            const phoneSuffix = cleanPhone.slice(-9);
            const subRes = await pool.query(`
                SELECT s.id, s.route_id, r.route_name, s.student_name, s.school_name,
                       s.grade_or_class, s.pickup_landmark, s.dropoff_landmark,
                       s.trip_preference, s.status
                  FROM public.independent_transport_subscriptions s
                  LEFT JOIN public.independent_transport_routes r ON r.id = s.route_id
                 WHERE s.operator_id = $1
                   AND s.status <> 'cancelled'
                   AND (
                       s.parent_phone = $2
                       OR RIGHT(regexp_replace(COALESCE(s.parent_phone, ''), '\\D', '', 'g'), 9) = $3
                   )
                 ORDER BY s.student_name ASC
            `, [operator.id, cleanPhone, phoneSuffix]);

            return res.status(200).json({ subscriptions: subRes.rows, operatorName: operator.business_name });
        }

        if (action === 'public_parent_update_stops' && req.method === 'POST') {
            const { operatorSlug, subscriptionId, parentPhone, pickupLandmark, dropoffLandmark } = req.body || {};
            const cleanSlug = String(operatorSlug || '').trim().toLowerCase();
            const cleanPhone = normalizePhone(String(parentPhone || ''));
            if (!cleanSlug || !subscriptionId || cleanPhone.length < 9) {
                return res.status(400).json({ error: 'Transporter, student record, and registered phone number are required.' });
            }
            const opRes = await pool.query(
                `SELECT id FROM public.independent_transport_operators WHERE LOWER(slug) = $1 AND is_active = TRUE LIMIT 1`,
                [cleanSlug]
            );
            const operator = opRes.rows[0];
            if (!operator) return res.status(404).json({ error: 'Transporter not found.' });

            const phoneSuffix = cleanPhone.slice(-9);
            const existingRes = await pool.query(`
                SELECT id, pickup_landmark, dropoff_landmark
                  FROM public.independent_transport_subscriptions
                 WHERE id = $1
                   AND operator_id = $2
                   AND status <> 'cancelled'
                   AND (
                       parent_phone = $3
                       OR RIGHT(regexp_replace(COALESCE(parent_phone, ''), '\\D', '', 'g'), 9) = $4
                   )
                 LIMIT 1
            `, [subscriptionId, operator.id, cleanPhone, phoneSuffix]);
            const existing = existingRes.rows[0];
            if (!existing) {
                return res.status(404).json({ error: 'Matching student subscription not found for this phone number.' });
            }

            const nextPickup = pickupLandmark !== undefined
                ? (String(pickupLandmark || '').trim().slice(0, 200) || null)
                : existing.pickup_landmark;
            const nextDropoff = dropoffLandmark !== undefined
                ? (String(dropoffLandmark || '').trim().slice(0, 200) || null)
                : existing.dropoff_landmark;

            const updRes = await pool.query(`
                UPDATE public.independent_transport_subscriptions
                   SET pickup_landmark = $2,
                       dropoff_landmark = $3,
                       updated_at = NOW()
                 WHERE id = $1
                   AND operator_id = $4
                 RETURNING id, route_id, student_name, school_name, grade_or_class,
                           pickup_landmark, dropoff_landmark, trip_preference, status
            `, [subscriptionId, nextPickup, nextDropoff, operator.id]);

            const rtRes = await pool.query(
                `SELECT route_name FROM public.independent_transport_routes WHERE id = $1 LIMIT 1`,
                [updRes.rows[0].route_id]
            );

            return res.status(200).json({
                subscription: {
                    ...updRes.rows[0],
                    route_name: rtRes.rows[0]?.route_name || null,
                }
            });
        }

        // ── Billing ──
        if (action === 'bills_generate' && req.method === 'POST') {
            const { operatorId, periodLabel } = req.body || {};
            if (!operatorId || !periodLabel) return res.status(400).json({ error: 'operatorId and periodLabel are required.' });
            const subs = await pool.query(
                `SELECT * FROM public.independent_transport_subscriptions WHERE operator_id=$1 AND status='active'`,
                [operatorId]
            );
            let createdCount = 0;
            for (const sub of subs.rows) {
                const exists = await pool.query(
                    `SELECT 1 FROM public.independent_transport_bills WHERE subscription_id=$1 AND period_label=$2 LIMIT 1`,
                    [sub.id, periodLabel]
                );
                if (exists.rows.length > 0) continue;
                await pool.query(
                    `INSERT INTO public.independent_transport_bills (operator_id, subscription_id, period_label, amount, amount_paid, status)
                     VALUES ($1,$2,$3,$4,0,'unpaid')`,
                    [operatorId, sub.id, String(periodLabel).trim(), Number(sub.fee_amount || 0)]
                );
                createdCount += 1;
            }
            return res.status(200).json({ createdCount });
        }

        if (action === 'bill_save' && req.method === 'POST') {
            const { id, operatorId, subscriptionId, periodLabel, amount, notes, status } = req.body || {};
            if (!operatorId || !subscriptionId || !periodLabel || Number(amount) <= 0) {
                return res.status(400).json({ error: 'operatorId, student, periodLabel, and positive amount are required.' });
            }
            const cleanAmt = round2(Math.max(0, Number(amount)));
            const cleanPeriod = String(periodLabel).trim().slice(0, 60);
            const cleanNotes = notes != null && String(notes).trim() ? String(notes).trim().slice(0, 500) : null;

            const subCheck = await pool.query(
                `SELECT id FROM public.independent_transport_subscriptions WHERE id=$1 AND operator_id=$2 LIMIT 1`,
                [subscriptionId, operatorId]
            );
            if (subCheck.rows.length === 0) return res.status(404).json({ error: 'Student subscription not found.' });

            if (id) {
                const curRes = await pool.query(
                    `SELECT * FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2 LIMIT 1`,
                    [id, operatorId]
                );
                const existing = curRes.rows[0];
                if (!existing) return res.status(404).json({ error: 'Invoice not found.' });
                const paid = round2(Math.max(0, Number(existing.amount_paid || 0)));
                let nextStatus = status === 'waived'
                    ? 'waived'
                    : paid >= cleanAmt
                    ? 'paid'
                    : paid > 0
                    ? 'partial'
                    : 'unpaid';
                const r = await pool.query(`
                    UPDATE public.independent_transport_bills
                       SET subscription_id=$2, period_label=$3, amount=$4, notes=$5, status=$6
                     WHERE id=$1 AND operator_id=$7
                     RETURNING *
                `, [id, subscriptionId, cleanPeriod, cleanAmt, cleanNotes, nextStatus, operatorId]);
                return res.status(200).json({ bill: r.rows[0] });
            }

            const r = await pool.query(`
                INSERT INTO public.independent_transport_bills (
                    operator_id, subscription_id, period_label, amount, amount_paid, status, notes
                ) VALUES ($1,$2,$3,$4,0,$5,$6)
                RETURNING *
            `, [operatorId, subscriptionId, cleanPeriod, cleanAmt, status === 'waived' ? 'waived' : 'unpaid', cleanNotes]);
            return res.status(200).json({ bill: r.rows[0] });
        }

        if (action === 'bill_status' && req.method === 'POST') {
            const { id, operatorId, status } = req.body || {};
            if (!id || !operatorId || !status) return res.status(400).json({ error: 'id, operatorId, and status are required.' });
            const curRes = await pool.query(
                `SELECT * FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2 LIMIT 1`,
                [id, operatorId]
            );
            const existing = curRes.rows[0];
            if (!existing) return res.status(404).json({ error: 'Invoice not found.' });

            const paid = round2(Number(existing.amount_paid || 0));
            const total = round2(Number(existing.amount || 0));
            const nextStatus = status === 'waived'
                ? 'waived'
                : paid >= total
                ? 'paid'
                : paid > 0
                ? 'partial'
                : 'unpaid';

            const r = await pool.query(
                `UPDATE public.independent_transport_bills SET status=$2 WHERE id=$1 AND operator_id=$3 RETURNING *`,
                [id, nextStatus, operatorId]
            );
            return res.status(200).json({ bill: r.rows[0] });
        }

        if (action === 'bill_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            const curRes = await pool.query(
                `SELECT amount_paid FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2 LIMIT 1`,
                [id, operatorId]
            );
            if (curRes.rows.length === 0) return res.status(404).json({ error: 'Invoice not found.' });
            if (Number(curRes.rows[0].amount_paid || 0) > 0) {
                return res.status(400).json({ error: 'Cannot delete an invoice that has posted payments. Reverse the payment first or waive the invoice.' });
            }
            await pool.query(`DELETE FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        const makeReceiptNo = () => {
            const d = new Date();
            const yy = String(d.getFullYear()).slice(-2);
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
            return `TR-${yy}${mm}${dd}-${rand}`;
        };

        if (action === 'bill_record_payment' && req.method === 'POST') {
            const { id, operatorId, amountPaid, paymentMethod = 'mpesa', paymentReference, notes, paidAt, postedBy } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            const payAmt = round2(Math.max(0, Number(amountPaid || 0)));
            if (payAmt <= 0) return res.status(400).json({ error: 'Payment amount must be greater than zero.' });

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const cur = await client.query(`SELECT * FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2 FOR UPDATE`, [id, operatorId]);
                const bill = cur.rows[0];
                if (!bill) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Bill not found.' });
                }
                const newPaid = round2(Math.min(Number(bill.amount), Number(bill.amount_paid || 0) + payAmt));
                const newStatus = newPaid >= Number(bill.amount) ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';
                const parsedPaidDate = paidAt ? new Date(paidAt) : new Date();
                const paidTimestamp = Number.isFinite(parsedPaidDate.getTime()) ? parsedPaidDate.toISOString() : new Date().toISOString();
                const nextBillPaidAt = newStatus === 'paid' ? paidTimestamp : (bill.paid_at ? new Date(bill.paid_at).toISOString() : null);
                const cleanRef = paymentReference ? String(paymentReference).trim().slice(0, 120) : null;
                const cleanNotes = notes ? String(notes).trim().slice(0, 500) : null;

                const r = await client.query(`
                    UPDATE public.independent_transport_bills
                       SET amount_paid=$2::numeric, status=$3::varchar, payment_method=$4::varchar, payment_reference=$5::varchar, paid_at=$7::timestamptz
                     WHERE id=$1::uuid AND operator_id=$6::uuid
                     RETURNING *
                `, [id, newPaid, newStatus, paymentMethod, cleanRef, operatorId, nextBillPaidAt]);

                const payRes = await client.query(`
                    INSERT INTO public.independent_transport_payments (
                        operator_id, subscription_id, bill_id, receipt_number, amount,
                        payment_method, payment_reference, notes, paid_at, posted_by, status
                    ) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::varchar,$5::numeric,$6::varchar,$7::varchar,$8::text,$9::timestamptz,$10::varchar,'posted')
                    RETURNING *
                `, [
                    operatorId, bill.subscription_id, bill.id, makeReceiptNo(), payAmt,
                    paymentMethod, cleanRef, cleanNotes, paidTimestamp, postedBy ? String(postedBy).trim().slice(0, 160) : null
                ]);

                // Auto-activate subscription when bill is settled
                if (newStatus === 'paid') {
                    await client.query(
                        `UPDATE public.independent_transport_subscriptions SET status='active', updated_at=NOW() WHERE id=$1 AND status='pending'`,
                        [bill.subscription_id]
                    );
                }
                await client.query('COMMIT');
                return res.status(200).json({ bill: r.rows[0], payment: payRes.rows[0] });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        if (action === 'payment_post' && req.method === 'POST') {
            const { operatorId, subscriptionId, billId, amount, paymentMethod = 'mpesa', paymentReference, notes, paidAt, postedBy } = req.body || {};
            if (!operatorId || !subscriptionId || Number(amount) <= 0) {
                return res.status(400).json({ error: 'operatorId, student, and positive payment amount are required.' });
            }
            const cleanTotal = round2(Math.max(0, Number(amount)));
            const parsedPaidDate = paidAt ? new Date(paidAt) : new Date();
            const paidTimestamp = Number.isFinite(parsedPaidDate.getTime()) ? parsedPaidDate.toISOString() : new Date().toISOString();
            const cleanRef = paymentReference ? String(paymentReference).trim().slice(0, 120) : null;
            const cleanNotes = notes ? String(notes).trim().slice(0, 500) : null;
            const cleanPostedBy = postedBy ? String(postedBy).trim().slice(0, 160) : null;

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const subRes = await client.query(
                    `SELECT id, student_name, parent_name, parent_phone FROM public.independent_transport_subscriptions WHERE id=$1::uuid AND operator_id=$2::uuid LIMIT 1`,
                    [subscriptionId, operatorId]
                );
                if (subRes.rows.length === 0) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Student subscription not found.' });
                }

                const receiptNo = makeReceiptNo();
                const createdPayments: any[] = [];
                let remaining = cleanTotal;

                // Determine target bills: explicit billId first, else oldest unpaid/partial bills
                let candidateBills: any[] = [];
                if (billId) {
                    const br = await client.query(
                        `SELECT * FROM public.independent_transport_bills WHERE id=$1::uuid AND operator_id=$2::uuid AND subscription_id=$3::uuid FOR UPDATE`,
                        [billId, operatorId, subscriptionId]
                    );
                    candidateBills = br.rows;
                } else {
                    const br = await client.query(
                        `SELECT * FROM public.independent_transport_bills
                          WHERE operator_id=$1::uuid AND subscription_id=$2::uuid AND status IN ('unpaid','partial')
                          ORDER BY created_at ASC
                          FOR UPDATE`,
                        [operatorId, subscriptionId]
                    );
                    candidateBills = br.rows;
                }

                let anyBillSettled = false;
                for (const b of candidateBills) {
                    if (remaining <= 0) break;
                    const due = round2(Math.max(0, Number(b.amount || 0) - Number(b.amount_paid || 0)));
                    if (due <= 0) continue;
                    const alloc = round2(Math.min(remaining, due));
                    const newPaid = round2(Number(b.amount_paid || 0) + alloc);
                    const newStatus = newPaid >= Number(b.amount || 0) ? 'paid' : 'partial';
                    const nextBillPaidAt = newStatus === 'paid' ? paidTimestamp : (b.paid_at ? new Date(b.paid_at).toISOString() : null);
                    if (newStatus === 'paid') anyBillSettled = true;

                    await client.query(`
                        UPDATE public.independent_transport_bills
                           SET amount_paid=$2::numeric, status=$3::varchar, payment_method=$4::varchar, payment_reference=$5::varchar, paid_at=$7::timestamptz
                         WHERE id=$1::uuid AND operator_id=$6::uuid
                    `, [b.id, newPaid, newStatus, paymentMethod, cleanRef, operatorId, nextBillPaidAt]);

                    const pRes = await client.query(`
                        INSERT INTO public.independent_transport_payments (
                            operator_id, subscription_id, bill_id, receipt_number, amount,
                            payment_method, payment_reference, notes, paid_at, posted_by, status
                        ) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::varchar,$5::numeric,$6::varchar,$7::varchar,$8::text,$9::timestamptz,$10::varchar,'posted')
                        RETURNING *
                    `, [operatorId, subscriptionId, b.id, receiptNo, alloc, paymentMethod, cleanRef, cleanNotes, paidTimestamp, cleanPostedBy]);
                    createdPayments.push(pRes.rows[0]);
                    remaining = round2(remaining - alloc);
                }

                // Record any unallocated / advance amount so payments are never dropped
                if (remaining > 0) {
                    const advanceNote = cleanNotes ? `${cleanNotes} (Advance / Unallocated)` : 'Advance / Unallocated payment';
                    const pRes = await client.query(`
                        INSERT INTO public.independent_transport_payments (
                            operator_id, subscription_id, bill_id, receipt_number, amount,
                            payment_method, payment_reference, notes, paid_at, posted_by, status
                        ) VALUES ($1::uuid,$2::uuid,NULL,$3::varchar,$4::numeric,$5::varchar,$6::varchar,$7::text,$8::timestamptz,$9::varchar,'posted')
                        RETURNING *
                    `, [operatorId, subscriptionId, receiptNo, remaining, paymentMethod, cleanRef, advanceNote, paidTimestamp, cleanPostedBy]);
                    createdPayments.push(pRes.rows[0]);
                }

                if (anyBillSettled) {
                    await client.query(
                        `UPDATE public.independent_transport_subscriptions SET status='active', updated_at=NOW() WHERE id=$1::uuid AND status='pending'`,
                        [subscriptionId]
                    );
                }

                // Compute updated student balance for accurate SMS receipt
                const balRes = await client.query(
                    `SELECT
                        COALESCE(SUM(CASE WHEN status <> 'waived' THEN amount ELSE 0 END), 0) AS total_billed,
                        COALESCE(SUM(CASE WHEN status <> 'waived' THEN amount_paid ELSE 0 END), 0) AS total_bill_paid
                       FROM public.independent_transport_bills
                      WHERE operator_id=$1::uuid AND subscription_id=$2::uuid`,
                    [operatorId, subscriptionId]
                );
                const advRes = await client.query(
                    `SELECT COALESCE(SUM(amount), 0) AS total_advance
                       FROM public.independent_transport_payments
                      WHERE operator_id=$1::uuid AND subscription_id=$2::uuid AND status='posted' AND bill_id IS NULL`,
                    [operatorId, subscriptionId]
                );
                const updatedBalance = round2(
                    Math.max(0, Number(balRes.rows[0]?.total_billed || 0) - Number(balRes.rows[0]?.total_bill_paid || 0) - Number(advRes.rows[0]?.total_advance || 0))
                );

                await client.query('COMMIT');
                return res.status(200).json({ receiptNumber: receiptNo, payments: createdPayments, updatedBalance });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        if (action === 'payment_reverse' && req.method === 'POST') {
            const { id, operatorId, reason } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            const cleanReason = String(reason || 'Reversed by operator').trim().slice(0, 300);

            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const pRes = await client.query(
                    `SELECT * FROM public.independent_transport_payments WHERE id=$1 AND operator_id=$2 FOR UPDATE`,
                    [id, operatorId]
                );
                const payment = pRes.rows[0];
                if (!payment) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Payment not found.' });
                }
                if (payment.status === 'reversed') {
                    await client.query('ROLLBACK');
                    return res.status(400).json({ error: 'Payment is already reversed.' });
                }

                const revRes = await client.query(`
                    UPDATE public.independent_transport_payments
                       SET status='reversed', reversal_reason=$2, reversed_at=NOW()
                     WHERE id=$1 AND operator_id=$3
                     RETURNING *
                `, [id, cleanReason, operatorId]);

                if (payment.bill_id) {
                    const bRes = await client.query(
                        `SELECT * FROM public.independent_transport_bills WHERE id=$1 AND operator_id=$2 FOR UPDATE`,
                        [payment.bill_id, operatorId]
                    );
                    const bill = bRes.rows[0];
                    if (bill && bill.status !== 'waived') {
                        const newPaid = round2(Math.max(0, Number(bill.amount_paid || 0) - Number(payment.amount || 0)));
                        const newStatus = newPaid >= Number(bill.amount || 0) ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';
                        const nextBillPaidAt = newStatus === 'paid' ? (bill.paid_at ? new Date(bill.paid_at).toISOString() : null) : null;
                        await client.query(
                            `UPDATE public.independent_transport_bills SET amount_paid=$2::numeric, status=$3::varchar, paid_at=$5::timestamptz WHERE id=$1::uuid AND operator_id=$4::uuid`,
                            [bill.id, newPaid, newStatus, operatorId, nextBillPaidAt]
                        );
                    }
                }

                await client.query('COMMIT');
                return res.status(200).json({ payment: revRes.rows[0] });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        // ── Daily Boarding / Drop-off Trips ──
        if (action === 'trips_today') {
            const operatorId = String(req.query.operatorId || '').trim();
            const routeId = String(req.query.routeId || '').trim();
            const tripDate = String(req.query.tripDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
            if (!operatorId) return res.status(400).json({ error: 'operatorId is required.' });
            const r = routeId
                ? await pool.query(
                    `SELECT * FROM public.independent_transport_trips WHERE operator_id=$1 AND route_id=$2 AND trip_date=$3 ORDER BY recorded_at DESC`,
                    [operatorId, routeId, tripDate]
                )
                : await pool.query(
                    `SELECT * FROM public.independent_transport_trips WHERE operator_id=$1 AND trip_date=$2 ORDER BY recorded_at DESC`,
                    [operatorId, tripDate]
                );
            return res.status(200).json({ trips: r.rows });
        }

        if (action === 'trip_log' && req.method === 'POST') {
            const { operatorId, routeId, subscriptionId, direction, eventType, lat, lng, smsSent } = req.body || {};
            if (!operatorId || !routeId || !subscriptionId || !direction || !eventType) {
                return res.status(400).json({ error: 'Missing required trip log fields.' });
            }
            const r = await pool.query(`
                INSERT INTO public.independent_transport_trips (
                    operator_id, route_id, subscription_id, direction, event_type, location_lat, location_lng, sms_sent
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                RETURNING *
            `, [operatorId, routeId, subscriptionId, direction, eventType, lat ?? null, lng ?? null, Boolean(smsSent)]);
            return res.status(200).json({ trip: r.rows[0] });
        }

        // ── Drivers & Minders ──
        if (action === 'driver_save' && req.method === 'POST') {
            const { id, operatorId, fullName, role = 'driver', phoneNumber, nationalId, licenseNumber, licenseExpiry, psvBadgeRef, assignedVehicleId, monthlySalary, status = 'active' } = req.body || {};
            if (!operatorId || !fullName || !phoneNumber) {
                return res.status(400).json({ error: 'operatorId, fullName, and phoneNumber are required.' });
            }
            const cleanPhone = normalizePhone(phoneNumber);
            const salary = round2(Math.max(0, Number(monthlySalary || 0)));
            if (id) {
                const r = await pool.query(`
                    UPDATE public.independent_transport_drivers
                       SET full_name=$2, role=$3, phone_number=$4, national_id=$5, license_number=$6,
                           license_expiry=$7, psv_badge_ref=$8, assigned_vehicle_id=$9, monthly_salary=$10, status=$11
                     WHERE id=$1 AND operator_id=$12
                     RETURNING *
                `, [id, String(fullName).trim().slice(0, 160), role, cleanPhone, nationalId || null, licenseNumber || null, licenseExpiry || null, psvBadgeRef || null, assignedVehicleId || null, salary, status, operatorId]);
                return res.status(200).json({ driver: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.independent_transport_drivers (
                    operator_id, full_name, role, phone_number, national_id, license_number,
                    license_expiry, psv_badge_ref, assigned_vehicle_id, monthly_salary, status
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
                RETURNING *
            `, [operatorId, String(fullName).trim().slice(0, 160), role, cleanPhone, nationalId || null, licenseNumber || null, licenseExpiry || null, psvBadgeRef || null, assignedVehicleId || null, salary, status]);
            return res.status(200).json({ driver: r.rows[0] });
        }

        if (action === 'driver_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_drivers WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        // ── Operating Expenses ──
        if (action === 'expense_save' && req.method === 'POST') {
            const { id, operatorId, vehicleId, category = 'fuel', description, amount, expenseDate, paidVia = 'mpesa', receiptRef } = req.body || {};
            if (!operatorId || !description || Number(amount) <= 0) {
                return res.status(400).json({ error: 'operatorId, description, and positive amount are required.' });
            }
            const cleanAmt = round2(Math.max(0, Number(amount || 0)));
            const dateVal = expenseDate ? String(expenseDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
            if (id) {
                const r = await pool.query(`
                    UPDATE public.independent_transport_expenses
                       SET vehicle_id=$2, category=$3, description=$4, amount=$5, expense_date=$6, paid_via=$7, receipt_ref=$8
                     WHERE id=$1 AND operator_id=$9
                     RETURNING *
                `, [id, vehicleId || null, String(category).trim(), String(description).trim().slice(0, 240), cleanAmt, dateVal, paidVia, receiptRef || null, operatorId]);
                return res.status(200).json({ expense: r.rows[0] });
            }
            const r = await pool.query(`
                INSERT INTO public.independent_transport_expenses (
                    operator_id, vehicle_id, category, description, amount, expense_date, paid_via, receipt_ref
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                RETURNING *
            `, [operatorId, vehicleId || null, String(category).trim(), String(description).trim().slice(0, 240), cleanAmt, dateVal, paidVia, receiptRef || null]);
            return res.status(200).json({ expense: r.rows[0] });
        }

        if (action === 'expense_delete' && req.method === 'POST') {
            const { id, operatorId } = req.body || {};
            if (!id || !operatorId) return res.status(400).json({ error: 'id and operatorId are required.' });
            await pool.query(`DELETE FROM public.independent_transport_expenses WHERE id=$1 AND operator_id=$2`, [id, operatorId]);
            return res.status(200).json({ ok: true });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/independent-transport] error:', err);
        return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
    }
}
