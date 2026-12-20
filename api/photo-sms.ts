import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
    DEFAULT_SMS_TEMPLATES as DEFAULT_TEMPLATES,
    countSmsSegments,
    debitAndSendStudioSms as debitAndSendSms,
    getSmsConfig,
    normalizeKePhone,
    renderSmsTemplate as renderTemplate,
} from './_photoSmsHelper';
import { extractCallerUserId, logStudioActivity, requireStudioAccess } from './_photoTeamAuth';

const getCallerUserId = (req: VercelRequest): string => extractCallerUserId(req) || '';

export { countSmsSegments };

let _pgPool: any = null;
let _smsSchemaChecked = false;

const WELCOME_BONUS_SMS = 10;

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
        console.warn('[api/photo-sms] PG pool init failed:', err);
        return null;
    }
};

const ensureSmsTables = async (pool: any) => {
    if (_smsSchemaChecked) return;
    await pool.query(`
        ALTER TABLE public.photo_photographers
            ADD COLUMN IF NOT EXISTS sms_credits INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS sms_welcome_granted BOOLEAN NOT NULL DEFAULT FALSE;

        CREATE TABLE IF NOT EXISTS public.photo_sms_bundles (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code VARCHAR(50) UNIQUE NOT NULL,
            name VARCHAR(120) NOT NULL,
            description TEXT,
            credits INTEGER NOT NULL,
            price_kes NUMERIC(12, 2) NOT NULL,
            wholesale_cost_per_sms_kes NUMERIC(8, 3) NOT NULL DEFAULT 0.45,
            is_popular BOOLEAN NOT NULL DEFAULT FALSE,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.photo_sms_purchases (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            bundle_id UUID REFERENCES public.photo_sms_bundles(id) ON DELETE SET NULL,
            credits INTEGER NOT NULL,
            amount_kes NUMERIC(12, 2) NOT NULL,
            payment_method VARCHAR(30) NOT NULL DEFAULT 'mpesa',
            payment_ref VARCHAR(120),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_photo_sms_purchases_ref
            ON public.photo_sms_purchases (payment_ref)
            WHERE payment_ref IS NOT NULL;

        CREATE TABLE IF NOT EXISTS public.photo_sms_settings (
            photographer_id UUID PRIMARY KEY REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            sender_signature VARCHAR(40),
            auto_gallery_delivery BOOLEAN NOT NULL DEFAULT FALSE,
            auto_booking_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
            auto_booking_reminder BOOLEAN NOT NULL DEFAULT TRUE,
            auto_order_receipt BOOLEAN NOT NULL DEFAULT FALSE,
            auto_print_ready BOOLEAN NOT NULL DEFAULT TRUE,
            tpl_gallery_delivery TEXT,
            tpl_booking_confirmed TEXT,
            tpl_order_receipt TEXT,
            tpl_print_ready TEXT,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS public.photo_sms_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            photographer_id UUID NOT NULL REFERENCES public.photo_photographers(id) ON DELETE CASCADE,
            recipient_phone VARCHAR(30) NOT NULL,
            recipient_name VARCHAR(160),
            trigger_kind VARCHAR(40) NOT NULL DEFAULT 'manual',
            message TEXT NOT NULL,
            encoding VARCHAR(10) NOT NULL DEFAULT 'GSM-7',
            segments INTEGER NOT NULL DEFAULT 1,
            credits_used INTEGER NOT NULL DEFAULT 1,
            status VARCHAR(20) NOT NULL DEFAULT 'sent',
            gateway_ref VARCHAR(160),
            error_message TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_photo_sms_logs_photographer
            ON public.photo_sms_logs (photographer_id, created_at DESC);
    `);

    await pool.query(`
        INSERT INTO public.photo_sms_bundles
            (code, name, description, credits, price_kes, wholesale_cost_per_sms_kes, is_popular, is_active, sort_order)
        VALUES
            ('starter_100', 'Starter (100 SMS)', 'Great for trying client gallery links & booking confirmations.', 100, 150, 0.45, FALSE, TRUE, 1),
            ('studio_500', 'Studio Pack (500 SMS)', 'KES 1.20/SMS — ideal for active wedding & graduation studios.', 500, 600, 0.45, TRUE, TRUE, 2),
            ('pro_1000', 'Pro Pack (1,000 SMS)', 'KES 1.00/SMS — save 33% for high-volume event coverage.', 1000, 1000, 0.45, FALSE, TRUE, 3),
            ('agency_5000', 'Agency Pack (5,000 SMS)', 'KES 0.85/SMS — best rate for agencies & seasonal promos.', 5000, 4250, 0.45, FALSE, TRUE, 4)
        ON CONFLICT (code) DO NOTHING;
    `);

    _smsSchemaChecked = true;
};

const getOrInitSettings = async (pool: any, photographerId: string) => {
    const { rows } = await pool.query(
        `SELECT * FROM public.photo_sms_settings WHERE photographer_id = $1 LIMIT 1`,
        [photographerId]
    );
    const r = rows[0] || {};
    return {
        senderSignature: r.sender_signature || '',
        autoGalleryDelivery: Boolean(r.auto_gallery_delivery),
        autoBookingConfirmed: r.auto_booking_confirmed !== false,
        autoBookingReminder: r.auto_booking_reminder !== false,
        autoOrderReceipt: Boolean(r.auto_order_receipt),
        autoPrintReady: r.auto_print_ready !== false,
        tplGalleryDelivery: r.tpl_gallery_delivery || DEFAULT_TEMPLATES.gallery_delivery,
        tplBookingConfirmed: r.tpl_booking_confirmed || DEFAULT_TEMPLATES.booking_confirmed,
        tplOrderReceipt: r.tpl_order_receipt || DEFAULT_TEMPLATES.order_receipt,
        tplPrintReady: r.tpl_print_ready || DEFAULT_TEMPLATES.print_ready,
    };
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
        await ensureSmsTables(pool);

        // -------------------------------------------------------------------
        // GET: Photographer Studio SMS Overview (auto-grants 10 free SMS once)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'overview') {
            const photographerId = String(req.query.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });

            // One-time welcome bonus so every photographer can test SMS immediately
            const bonusRes = await pool.query(
                `UPDATE public.photo_photographers
                 SET sms_credits = COALESCE(sms_credits, 0) + $1,
                     sms_welcome_granted = TRUE,
                     updated_at = NOW()
                 WHERE id = $2 AND COALESCE(sms_welcome_granted, FALSE) = FALSE
                 RETURNING sms_credits`,
                [WELCOME_BONUS_SMS, photographerId]
            );
            const welcomeBonusGranted = bonusRes.rows.length > 0;

            const [phRes, bundlesRes, settings, logsRes, clientsRes, pastBuyersRes, statsRes, gwCfg] = await Promise.all([
                pool.query(
                    `SELECT id, display_name, business_name, phone_number, COALESCE(sms_credits, 0)::int AS sms_credits, available_balance
                     FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                    [photographerId]
                ),
                pool.query(`SELECT * FROM public.photo_sms_bundles WHERE is_active = TRUE ORDER BY sort_order ASC, credits ASC`),
                getOrInitSettings(pool, photographerId),
                pool.query(
                    `SELECT * FROM public.photo_sms_logs WHERE photographer_id = $1 ORDER BY created_at DESC LIMIT 50`,
                    [photographerId]
                ),
                pool.query(
                    `SELECT id, name, phone_number FROM public.photo_clients WHERE photographer_id = $1 ORDER BY name ASC LIMIT 200`,
                    [photographerId]
                ).catch(() => ({ rows: [] })),
                pool.query(
                    `SELECT COUNT(DISTINCT buyer_phone)::int AS past_buyer_count
                     FROM public.photo_orders WHERE photographer_id = $1 AND status = 'paid' AND COALESCE(buyer_phone, '') <> ''`,
                    [photographerId]
                ).catch(() => ({ rows: [{ past_buyer_count: 0 }] })),
                pool.query(
                    `SELECT
                        COUNT(*) FILTER (WHERE status = 'sent')::int AS total_sent,
                        COUNT(*) FILTER (WHERE status = 'sent' AND created_at >= date_trunc('month', NOW()))::int AS sent_this_month,
                        COALESCE(SUM(credits_used) FILTER (WHERE status = 'sent'), 0)::int AS credits_spent
                     FROM public.photo_sms_logs WHERE photographer_id = $1`,
                    [photographerId]
                ),
                getSmsConfig(pool),
            ]);

            if (!phRes.rows[0]) return res.status(404).json({ error: 'Photographer not found' });

            return res.status(200).json({
                credits: Number(phRes.rows[0].sms_credits || 0),
                welcomeBonusGranted,
                welcomeBonusAmount: WELCOME_BONUS_SMS,
                availableBalance: Number(phRes.rows[0].available_balance || 0),
                gatewayConfigured: Boolean(gwCfg),
                bundles: bundlesRes.rows,
                settings,
                defaultTemplates: DEFAULT_TEMPLATES,
                logs: logsRes.rows,
                clients: clientsRes.rows,
                stats: statsRes.rows[0] || { total_sent: 0, sent_this_month: 0, credits_spent: 0 },
                pastBuyerCount: Number(pastBuyersRes.rows[0]?.past_buyer_count || 0),
            });
        }

        // -------------------------------------------------------------------
        // POST: Buy SMS Credit Bundle (Studio Wallet OR verified M-Pesa STK)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'buy_bundle') {
            const { photographerId, bundleId, paymentMethod = 'wallet', paymentRef } = req.body || {};
            if (!photographerId || !bundleId) {
                return res.status(400).json({ error: 'photographerId and bundleId are required' });
            }
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Studio Manager can purchase SMS bundles.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            if (paymentMethod === 'mpesa' && !String(paymentRef || '').trim()) {
                return res.status(400).json({ error: 'M-Pesa payment reference is required.' });
            }

            const bundleRes = await pool.query(
                `SELECT * FROM public.photo_sms_bundles WHERE id = $1 AND is_active = TRUE LIMIT 1`,
                [bundleId]
            );
            const bundle = bundleRes.rows[0];
            if (!bundle) return res.status(404).json({ error: 'SMS bundle not found or inactive.' });

            const cleanRef = paymentRef ? String(paymentRef).trim().toUpperCase().slice(0, 100) : null;
            const amountKes = Number(bundle.price_kes || 0);
            const credits = Number(bundle.credits || 0);

            const client = await pool.connect();
            try {
                await client.query('BEGIN');

                if (cleanRef) {
                    const dup = await client.query(
                        `SELECT id FROM public.photo_sms_purchases WHERE payment_ref = $1 LIMIT 1`,
                        [cleanRef]
                    );
                    if (dup.rows[0]) {
                        await client.query('ROLLBACK');
                        return res.status(409).json({ error: 'This payment reference has already been credited.' });
                    }
                }

                if (paymentMethod === 'wallet') {
                    const deb = await client.query(
                        `UPDATE public.photo_photographers
                         SET available_balance = available_balance - $1, updated_at = NOW()
                         WHERE id = $2 AND available_balance >= $1
                         RETURNING available_balance`,
                        [amountKes, photographerId]
                    );
                    if (!deb.rows[0]) {
                        await client.query('ROLLBACK');
                        return res.status(402).json({
                            error: `Insufficient Studio Wallet balance for KES ${amountKes.toLocaleString()}. Choose M-Pesa STK instead.`,
                        });
                    }
                }

                const topRes = await client.query(
                    `UPDATE public.photo_photographers
                     SET sms_credits = COALESCE(sms_credits, 0) + $1, updated_at = NOW()
                     WHERE id = $2
                     RETURNING sms_credits, available_balance`,
                    [credits, photographerId]
                );
                if (!topRes.rows[0]) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Photographer not found.' });
                }

                await client.query(
                    `INSERT INTO public.photo_sms_purchases
                        (photographer_id, bundle_id, credits, amount_kes, payment_method, payment_ref)
                     VALUES ($1,$2,$3,$4,$5,$6)`,
                    [photographerId, bundle.id, credits, amountKes, paymentMethod === 'mpesa' ? 'mpesa' : 'wallet', cleanRef]
                );

                await client.query('COMMIT');
                return res.status(200).json({
                    ok: true,
                    creditsAdded: credits,
                    credits: Number(topRes.rows[0].sms_credits),
                    availableBalance: Number(topRes.rows[0].available_balance),
                    bundleName: bundle.name,
                });
            } catch (txErr) {
                await client.query('ROLLBACK');
                throw txErr;
            } finally {
                client.release();
            }
        }

        // -------------------------------------------------------------------
        // POST: Save Studio SMS Settings & Templates
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'save_settings') {
            const b = req.body || {};
            const photographerId = String(b.photographerId || '').trim();
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.canManageTeam ? null : 'Only the Studio Owner or Studio Manager can update SMS settings.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            await pool.query(
                `INSERT INTO public.photo_sms_settings
                    (photographer_id, sender_signature, auto_gallery_delivery, auto_booking_confirmed, auto_booking_reminder,
                     auto_order_receipt, auto_print_ready, tpl_gallery_delivery, tpl_booking_confirmed, tpl_order_receipt, tpl_print_ready, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
                 ON CONFLICT (photographer_id) DO UPDATE SET
                    sender_signature = EXCLUDED.sender_signature,
                    auto_gallery_delivery = EXCLUDED.auto_gallery_delivery,
                    auto_booking_confirmed = EXCLUDED.auto_booking_confirmed,
                    auto_booking_reminder = EXCLUDED.auto_booking_reminder,
                    auto_order_receipt = EXCLUDED.auto_order_receipt,
                    auto_print_ready = EXCLUDED.auto_print_ready,
                    tpl_gallery_delivery = EXCLUDED.tpl_gallery_delivery,
                    tpl_booking_confirmed = EXCLUDED.tpl_booking_confirmed,
                    tpl_order_receipt = EXCLUDED.tpl_order_receipt,
                    tpl_print_ready = EXCLUDED.tpl_print_ready,
                    updated_at = NOW()`,
                [
                    photographerId,
                    String(b.senderSignature || '').trim().slice(0, 40) || null,
                    Boolean(b.autoGalleryDelivery),
                    b.autoBookingConfirmed !== false,
                    b.autoBookingReminder !== false,
                    Boolean(b.autoOrderReceipt),
                    b.autoPrintReady !== false,
                    String(b.tplGalleryDelivery || DEFAULT_TEMPLATES.gallery_delivery).slice(0, 500),
                    String(b.tplBookingConfirmed || DEFAULT_TEMPLATES.booking_confirmed).slice(0, 500),
                    String(b.tplOrderReceipt || DEFAULT_TEMPLATES.order_receipt).slice(0, 500),
                    String(b.tplPrintReady || DEFAULT_TEMPLATES.print_ready).slice(0, 500),
                ]
            );
            const saved = await getOrInitSettings(pool, photographerId);
            return res.status(200).json({ ok: true, settings: saved });
        }

        // -------------------------------------------------------------------
        // POST: Send Manual SMS (with atomic credit debit & auto-refund)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'send_sms') {
            const { photographerId, recipientPhone, recipientName, message, triggerKind = 'manual' } = req.body || {};
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.allowedTabs.includes('sms') ? null : 'Your staff role does not have permission to send SMS.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const result = await debitAndSendSms({
                pool,
                photographerId: String(photographerId),
                recipientPhone: String(recipientPhone || ''),
                recipientName: recipientName ? String(recipientName) : null,
                triggerKind: String(triggerKind || 'manual').slice(0, 40),
                message: String(message || ''),
            });
            return res.status(result.status).json(result.body);
        }

        // -------------------------------------------------------------------
        // POST: 1-Click Send Cloud Vault Client Gallery Link via SMS
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'send_vault_link') {
            const { photographerId, folderId, recipientPhone, customMessage, originUrl } = req.body || {};
            if (!photographerId || !folderId) {
                return res.status(400).json({ error: 'photographerId and folderId are required' });
            }
            const gate = await requireStudioAccess(pool, getCallerUserId(req), photographerId, sc =>
                sc.allowedTabs.includes('vault') || sc.allowedTabs.includes('sms')
                    ? null
                    : 'Your staff role does not have permission to share Vault links.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });

            const { rows } = await pool.query(
                `SELECT f.*, ph.display_name, ph.business_name, ph.phone_number AS studio_phone
                 FROM public.photo_vault_folders f
                 JOIN public.photo_photographers ph ON ph.id = f.photographer_id
                 WHERE f.id = $1 AND f.photographer_id = $2
                 LIMIT 1`,
                [folderId, photographerId]
            );
            const folder = rows[0];
            if (!folder) return res.status(404).json({ error: 'Vault folder not found.' });
            if (!folder.is_shared || !folder.share_slug) {
                return res.status(400).json({ error: 'Enable the client share link on this folder before sending SMS.' });
            }

            const phoneToUse = String(recipientPhone || folder.client_phone || '').trim();
            if (!phoneToUse) {
                return res.status(400).json({ error: 'Enter the client phone number.' });
            }

            let message = String(customMessage || '').trim();
            if (!message) {
                const settings = await getOrInitSettings(pool, String(photographerId));
                const baseOrigin = String(originUrl || process.env.PUBLIC_PORTAL_URL || 'https://portal.eduai.co.ke').replace(/\/$/, '');
                const link = `${baseOrigin}/?vault=${encodeURIComponent(folder.share_slug)}`;
                const pinPart = folder.access_pin ? ` PIN: ${folder.access_pin}` : '';
                const feeNum = Number(folder.unlock_fee_kes || 0);
                const feePart = feeNum > 0 && !folder.is_payment_unlocked ? ` Unlock: KES ${feeNum.toLocaleString()}` : '';
                message = renderTemplate(settings.tplGalleryDelivery, {
                    client: folder.client_name || 'there',
                    studio: folder.business_name || folder.display_name || 'Studio',
                    link,
                    pin: folder.access_pin || '',
                    pin_part: pinPart,
                    fee_part: feePart,
                    amount: feeNum > 0 ? feeNum.toLocaleString() : '0',
                    phone: folder.studio_phone || '',
                });
            }

            // Save client phone onto the folder for next time if it wasn't set
            if (!folder.client_phone && phoneToUse) {
                await pool.query(
                    `UPDATE public.photo_vault_folders SET client_phone = $1, updated_at = NOW() WHERE id = $2`,
                    [phoneToUse.slice(0, 30), folder.id]
                ).catch(() => {});
            }

            const result = await debitAndSendSms({
                pool,
                photographerId: String(photographerId),
                recipientPhone: phoneToUse,
                recipientName: folder.client_name || folder.name,
                triggerKind: 'gallery_delivery',
                message,
            });
            return res.status(result.status).json(result.body);
        }

        // -------------------------------------------------------------------
        // POST: Bulk Client Promo Broadcast (deduplicated, capped at 250/batch)
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'broadcast') {
            const { photographerId, audience = 'all_clients', clientIds = [], message } = req.body || {};
            if (!photographerId) return res.status(400).json({ error: 'photographerId is required' });
            const rawMsg = String(message || '').trim();
            if (!rawMsg) return res.status(400).json({ error: 'Broadcast message is required.' });
            if (rawMsg.length > 500) return res.status(400).json({ error: 'Broadcast message max length is 500 chars.' });

            const callerId = getCallerUserId(req);
            const gate = await requireStudioAccess(pool, callerId, photographerId, sc =>
                sc.canBroadcastSms ? null : 'Only the Studio Owner or Studio Manager can send bulk promo SMS broadcasts.'
            );
            if (!gate.ok) return res.status(gate.status).json({ error: gate.error });
            const actorAccess = gate.access;

            let rows: { name: string | null; phone: string }[] = [];
            if (audience === 'past_buyers') {
                const r = await pool.query(
                    `SELECT MAX(buyer_name) AS name, buyer_phone AS phone
                     FROM public.photo_orders
                     WHERE photographer_id = $1 AND status = 'paid' AND COALESCE(buyer_phone, '') <> ''
                     GROUP BY buyer_phone
                     LIMIT 500`,
                    [photographerId]
                );
                rows = r.rows;
            } else if (audience === 'selected' && Array.isArray(clientIds) && clientIds.length > 0) {
                const r = await pool.query(
                    `SELECT name, phone_number AS phone
                     FROM public.photo_clients
                     WHERE photographer_id = $1 AND id = ANY($2::uuid[])`,
                    [photographerId, clientIds.slice(0, 500)]
                );
                rows = r.rows;
            } else {
                const r = await pool.query(
                    `SELECT name, phone_number AS phone
                     FROM public.photo_clients
                     WHERE photographer_id = $1
                     ORDER BY name ASC
                     LIMIT 500`,
                    [photographerId]
                );
                rows = r.rows;
            }

            // Normalize & deduplicate Kenyan phone numbers
            const seen = new Set<string>();
            const recipients: { phone: string; name: string }[] = [];
            let skippedInvalid = 0;
            for (const row of rows) {
                const norm = normalizeKePhone(row.phone);
                if (!norm) {
                    skippedInvalid++;
                    continue;
                }
                if (seen.has(norm)) continue;
                seen.add(norm);
                recipients.push({ phone: norm, name: String(row.name || '').trim() });
            }

            if (recipients.length === 0) {
                return res.status(400).json({ error: 'No valid Kenyan phone numbers found for this audience.' });
            }
            if (recipients.length > 250) {
                return res.status(400).json({
                    error: `Single broadcast limit is 250 recipients (selected ${recipients.length}). Select fewer clients per batch.`,
                });
            }

            const phMeta = await pool.query(
                `SELECT display_name, business_name, phone_number, COALESCE(sms_credits, 0)::int AS sms_credits
                 FROM public.photo_photographers WHERE id = $1 LIMIT 1`,
                [photographerId]
            );
            const ph = phMeta.rows[0];
            if (!ph) return res.status(404).json({ error: 'Photographer not found.' });
            const studioName = ph.business_name || ph.display_name || 'Studio';
            const studioPhone = ph.phone_number || '';

            const renderedList = recipients.map(r => {
                const msg = renderTemplate(rawMsg, {
                    client: r.name || 'there',
                    studio: studioName,
                    phone: studioPhone,
                });
                const seg = countSmsSegments(msg);
                return { ...r, msg, credits: Math.max(1, seg.segments) };
            });

            const totalCreditsNeeded = renderedList.reduce((sum, x) => sum + x.credits, 0);
            if (Number(ph.sms_credits || 0) < totalCreditsNeeded) {
                return res.status(402).json({
                    error: `Not enough SMS credits for broadcast (need ${totalCreditsNeeded}, you have ${ph.sms_credits}). Top up first.`,
                });
            }

            let sentCount = 0;
            let failedRefundedCount = 0;
            let creditsUsed = 0;
            let lastCredits = Number(ph.sms_credits || 0);

            for (const item of renderedList) {
                const out = await debitAndSendSms({
                    pool,
                    photographerId: String(photographerId),
                    recipientPhone: item.phone,
                    recipientName: item.name || null,
                    triggerKind: 'broadcast',
                    message: item.msg,
                });
                if (out.status === 200) {
                    sentCount++;
                    creditsUsed += Number(out.body.creditsUsed || item.credits);
                    lastCredits = Number(out.body.credits ?? lastCredits);
                } else {
                    failedRefundedCount++;
                    if (out.body?.credits !== undefined) lastCredits = Number(out.body.credits);
                }
            }

            await logStudioActivity(pool, {
                photographerId: String(photographerId),
                actorUserId: callerId || null,
                actorStaffId: actorAccess?.staffContext.staffId || null,
                actorName: actorAccess?.staffContext.fullName || ph.business_name || ph.display_name || 'Owner',
                actorRole: actorAccess?.staffContext.role || 'owner',
                action: 'sms_broadcast',
                targetType: 'sms',
                summary: `Sent promo SMS broadcast to ${sentCount}/${recipients.length} recipients (${creditsUsed} credits)`,
                metadata: { audience, sentCount, failedRefundedCount, creditsUsed },
            });

            return res.status(200).json({
                ok: true,
                totalTargeted: recipients.length,
                sentCount,
                failedRefundedCount,
                skippedInvalid,
                creditsUsed,
                credits: lastCredits,
            });
        }

        // -------------------------------------------------------------------
        // GET: Super Admin SMS Reseller Overview (P&L, bundles, purchases)
        // -------------------------------------------------------------------
        if (req.method === 'GET' && action === 'admin_overview') {
            const [bundlesRes, purchasesRes, balancesRes, usageRes, gwCfg] = await Promise.all([
                pool.query(`SELECT * FROM public.photo_sms_bundles ORDER BY sort_order ASC, credits ASC`),
                pool.query(`
                    SELECT pu.*, ph.display_name, ph.business_name, ph.phone_number, b.name AS bundle_name
                    FROM public.photo_sms_purchases pu
                    JOIN public.photo_photographers ph ON ph.id = pu.photographer_id
                    LEFT JOIN public.photo_sms_bundles b ON b.id = pu.bundle_id
                    ORDER BY pu.created_at DESC
                    LIMIT 40
                `),
                pool.query(`
                    SELECT ph.id, ph.display_name, ph.business_name, ph.phone_number,
                           COALESCE(ph.sms_credits, 0)::int AS sms_credits,
                           COALESCE(u.sent_count, 0)::int AS sent_count,
                           COALESCE(u.credits_spent, 0)::int AS credits_spent
                    FROM public.photo_photographers ph
                    LEFT JOIN (
                        SELECT photographer_id,
                               COUNT(*) FILTER (WHERE status = 'sent') AS sent_count,
                               SUM(credits_used) FILTER (WHERE status = 'sent') AS credits_spent
                        FROM public.photo_sms_logs GROUP BY photographer_id
                    ) u ON u.photographer_id = ph.id
                    ORDER BY ph.sms_credits DESC, u.credits_spent DESC NULLS LAST
                    LIMIT 30
                `),
                pool.query(`
                    SELECT
                        COALESCE((SELECT SUM(amount_kes) FROM public.photo_sms_purchases WHERE payment_method <> 'admin_grant'), 0)::numeric AS revenue_kes,
                        COALESCE((SELECT SUM(credits) FROM public.photo_sms_purchases WHERE payment_method <> 'admin_grant'), 0)::bigint AS credits_sold,
                        COALESCE((SELECT SUM(credits_used) FROM public.photo_sms_logs WHERE status = 'sent'), 0)::bigint AS credits_sent,
                        COALESCE((SELECT COUNT(*) FROM public.photo_sms_logs WHERE status = 'sent'), 0)::bigint AS messages_sent,
                        COALESCE((SELECT AVG(wholesale_cost_per_sms_kes) FROM public.photo_sms_bundles WHERE is_active = TRUE), 0.45)::numeric AS avg_wholesale_cost
                `),
                getSmsConfig(pool),
            ]);

            const u = usageRes.rows[0] || {};
            const totalRevenueKes = Number(u.revenue_kes || 0);
            const totalCreditsSold = Number(u.credits_sold || 0);
            const totalCreditsSent = Number(u.credits_sent || 0);
            const avgWholesale = Number(u.avg_wholesale_cost || 0.45);
            const estimatedWholesaleCostKes = totalCreditsSent * avgWholesale;
            const estimatedGrossProfitKes = Math.max(0, totalRevenueKes - estimatedWholesaleCostKes);
            const grossMarginPct = totalRevenueKes > 0 ? (estimatedGrossProfitKes / totalRevenueKes) * 100 : 0;

            return res.status(200).json({
                bundles: bundlesRes.rows,
                purchases: purchasesRes.rows,
                studios: balancesRes.rows,
                metrics: {
                    totalRevenueKes: Math.round(totalRevenueKes * 100) / 100,
                    totalCreditsSold,
                    totalCreditsSent,
                    totalMessagesSent: Number(u.messages_sent || 0),
                    avgWholesaleCostKes: Math.round(avgWholesale * 100) / 100,
                    estimatedWholesaleCostKes: Math.round(estimatedWholesaleCostKes * 100) / 100,
                    estimatedGrossProfitKes: Math.round(estimatedGrossProfitKes * 100) / 100,
                    grossMarginPct: Math.round(grossMarginPct * 10) / 10,
                    gatewayConfigured: Boolean(gwCfg),
                },
            });
        }

        // -------------------------------------------------------------------
        // POST: Super Admin creates/updates an SMS bundle
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'bundle_save') {
            const b = req.body || {};
            const code = String(b.code || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
            const name = String(b.name || '').trim();
            if (!code || !name) return res.status(400).json({ error: 'Bundle code and name are required.' });

            const { rows } = await pool.query(
                `INSERT INTO public.photo_sms_bundles
                    (code, name, description, credits, price_kes, wholesale_cost_per_sms_kes, is_popular, is_active, sort_order)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                 ON CONFLICT (code) DO UPDATE SET
                    name = EXCLUDED.name,
                    description = EXCLUDED.description,
                    credits = EXCLUDED.credits,
                    price_kes = EXCLUDED.price_kes,
                    wholesale_cost_per_sms_kes = EXCLUDED.wholesale_cost_per_sms_kes,
                    is_popular = EXCLUDED.is_popular,
                    is_active = EXCLUDED.is_active,
                    sort_order = EXCLUDED.sort_order,
                    updated_at = NOW()
                 RETURNING *`,
                [
                    code,
                    name,
                    String(b.description || ''),
                    Math.max(1, Math.round(Number(b.credits || 100))),
                    Math.max(0, Number(b.priceKes ?? b.price_kes ?? 150)),
                    Math.max(0, Number(b.wholesaleCostPerSmsKes ?? b.wholesale_cost_per_sms_kes ?? 0.45)),
                    Boolean(b.isPopular ?? b.is_popular),
                    b.isActive !== false,
                    Number(b.sortOrder ?? b.sort_order ?? 10),
                ]
            );
            return res.status(200).json({ bundle: rows[0] });
        }

        // -------------------------------------------------------------------
        // POST: Super Admin manually grants SMS credits to a studio
        // -------------------------------------------------------------------
        if (req.method === 'POST' && action === 'admin_topup') {
            const { photographerId, credits, note } = req.body || {};
            const amount = Math.round(Number(credits || 0));
            if (!photographerId || amount <= 0) {
                return res.status(400).json({ error: 'photographerId and positive credits amount are required.' });
            }
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const upd = await client.query(
                    `UPDATE public.photo_photographers
                     SET sms_credits = COALESCE(sms_credits, 0) + $1, updated_at = NOW()
                     WHERE id = $2
                     RETURNING sms_credits`,
                    [amount, photographerId]
                );
                if (!upd.rows[0]) {
                    await client.query('ROLLBACK');
                    return res.status(404).json({ error: 'Photographer not found.' });
                }
                const ref = `ADMIN-${Date.now().toString(36).toUpperCase()}${note ? `-${String(note).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}` : ''}`;
                await client.query(
                    `INSERT INTO public.photo_sms_purchases
                        (photographer_id, credits, amount_kes, payment_method, payment_ref)
                     VALUES ($1,$2,0,'admin_grant',$3)`,
                    [photographerId, amount, ref]
                );
                await client.query('COMMIT');
                return res.status(200).json({ ok: true, credits: Number(upd.rows[0].sms_credits) });
            } catch (e) {
                await client.query('ROLLBACK');
                throw e;
            } finally {
                client.release();
            }
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-sms] Error:', err);
        return res.status(500).json({ error: err?.message || 'SMS API error' });
    }
}
