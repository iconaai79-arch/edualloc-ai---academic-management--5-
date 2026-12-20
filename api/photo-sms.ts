import type { VercelRequest, VercelResponse } from '@vercel/node';

let _pgPool: any = null;
let _smsSchemaChecked = false;

const WELCOME_BONUS_SMS = 10;

const DEFAULT_TEMPLATES = {
    gallery_delivery:
        'Hi {client}, your photos from {studio} are ready! View/download: {link}{pin_part}{fee_part}',
    booking_confirmed:
        'Confirmed! {studio} booked for {date}. Ref: {ref}. Paid: KES {paid}. Balance: KES {balance}.',
    order_receipt:
        'Thank you! Payment of KES {amount} received by {studio}. Download your {event} photos: {link}',
    print_ready:
        'Hi {client}, your print order #{ref} from {studio} is ready for collection! Call {phone}.',
};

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

// GSM-7 basic & extended character sets for accurate SMS billing
const GSM7_BASIC = new Set(
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
);
const GSM7_EXTENDED = new Set('^{}\\[~]|€\f');

export function countSmsSegments(text: string): {
    chars: number;
    encoding: 'GSM-7' | 'UCS-2';
    segments: number;
    perSegment: number;
} {
    const str = String(text || '');
    if (!str.length) return { chars: 0, encoding: 'GSM-7', segments: 0, perSegment: 160 };

    let isGsm7 = true;
    let septets = 0;
    for (const ch of str) {
        if (GSM7_BASIC.has(ch)) {
            septets += 1;
        } else if (GSM7_EXTENDED.has(ch)) {
            septets += 2;
        } else {
            isGsm7 = false;
            break;
        }
    }

    if (isGsm7) {
        if (septets <= 160) return { chars: septets, encoding: 'GSM-7', segments: 1, perSegment: 160 };
        return { chars: septets, encoding: 'GSM-7', segments: Math.ceil(septets / 153), perSegment: 153 };
    }

    const units = str.length; // JS string length matches UTF-16 code units (what UCS-2 SMS uses)
    if (units <= 70) return { chars: units, encoding: 'UCS-2', segments: 1, perSegment: 70 };
    return { chars: units, encoding: 'UCS-2', segments: Math.ceil(units / 67), perSegment: 67 };
}

const normalizeKePhone = (raw: string | null | undefined): string => {
    let mobile = String(raw || '').replace(/[^\d]/g, '');
    if (!mobile) return '';
    if (mobile.startsWith('00')) mobile = mobile.slice(2);
    if (mobile.startsWith('0') && mobile.length === 10) mobile = `254${mobile.slice(1)}`;
    else if (mobile.length === 9 && (mobile.startsWith('7') || mobile.startsWith('1'))) mobile = `254${mobile}`;
    if (mobile.length < 10 || mobile.length > 15) return '';
    return mobile;
};

const getSmsConfig = async (pool: any) => {
    const { rows } = await pool.query(`SELECT sms_config FROM public.system_settings LIMIT 1`).catch(() => ({ rows: [] }));
    const cfg = rows[0]?.sms_config;
    if (!cfg) return null;
    const userid = cfg.apiKey || cfg.api_key || cfg.username || cfg.userId || '';
    const password = cfg.apiSecret || cfg.api_secret || cfg.password || '';
    if (!userid || !password) return null;
    return cfg;
};

const sendViaGateway = async (
    pool: any,
    mobile: string,
    message: string
): Promise<{ ok: boolean; gatewayRef?: string | null; error?: string | null }> => {
    try {
        const smsConfig = await getSmsConfig(pool);
        if (!smsConfig) {
            return { ok: false, error: 'Platform SMS gateway is not configured yet. Ask Super Admin to configure SMS settings.' };
        }

        const provider = smsConfig.provider || 'Zettatel';
        const baseUrl =
            smsConfig.baseUrl ||
            smsConfig.api_url ||
            (provider === 'Zettatel' ? 'https://sms.zettatel.com/smsapi/send' : 'https://sms.abmis.co.ke/SMSApi/send');

        const params = new URLSearchParams({
            userid: smsConfig.apiKey || smsConfig.api_key || smsConfig.username || smsConfig.userId || '',
            password: smsConfig.apiSecret || smsConfig.api_secret || smsConfig.password || '',
            mobile,
            msg: message,
            senderid: smsConfig.fromNumber || provider,
            msgType: 'text',
            output: 'json',
            sendMethod: 'quick',
            duplicatecheck: 'true',
        });

        const resp = await fetch(`${baseUrl}?${params.toString()}`);
        const text = await resp.text().catch(() => '');
        let parsed: any = null;
        try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }

        const gatewayStatus = String(parsed?.status || '').toLowerCase();
        const failedBody = gatewayStatus === 'error' || gatewayStatus === 'failed' || (parsed?.statusCode && Number(parsed.statusCode) >= 400);

        if (!resp.ok || failedBody) {
            return {
                ok: false,
                error: parsed?.reason || parsed?.message || parsed?.description || text.slice(0, 180) || `Gateway HTTP ${resp.status}`,
            };
        }

        const ref = parsed?.transactionId || parsed?.messageId || parsed?.id || null;
        return { ok: true, gatewayRef: ref ? String(ref).slice(0, 150) : null };
    } catch (err: any) {
        return { ok: false, error: err?.message || 'SMS gateway network error' };
    }
};

const renderTemplate = (tpl: string, vars: Record<string, string>) => {
    let out = tpl;
    for (const [k, v] of Object.entries(vars)) {
        out = out.split(`{${k}}`).join(v);
    }
    return out.replace(/\s{2,}/g, ' ').trim();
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

async function debitAndSendSms(params: {
    pool: any;
    photographerId: string;
    recipientPhone: string;
    recipientName?: string | null;
    triggerKind: string;
    message: string;
}) {
    const { pool, photographerId, recipientName, triggerKind } = params;
    const mobile = normalizeKePhone(params.recipientPhone);
    if (!mobile) {
        return { status: 400, body: { error: 'Enter a valid Kenyan phone number (e.g. 0712 345 678).' } };
    }
    const cleanMsg = String(params.message || '').trim();
    if (!cleanMsg) {
        return { status: 400, body: { error: 'Message text cannot be empty.' } };
    }
    if (cleanMsg.length > 900) {
        return { status: 400, body: { error: 'Message is too long (max 900 characters).' } };
    }

    const seg = countSmsSegments(cleanMsg);
    const creditsNeeded = Math.max(1, seg.segments);

    // Atomic debit BEFORE sending so concurrent clicks can never go negative
    const debitRes = await pool.query(
        `UPDATE public.photo_photographers
         SET sms_credits = COALESCE(sms_credits, 0) - $1, updated_at = NOW()
         WHERE id = $2 AND COALESCE(sms_credits, 0) >= $1
         RETURNING sms_credits`,
        [creditsNeeded, photographerId]
    );
    if (!debitRes.rows[0]) {
        const cur = await pool.query(`SELECT COALESCE(sms_credits, 0)::int AS sms_credits FROM public.photo_photographers WHERE id = $1`, [photographerId]);
        const have = Number(cur.rows[0]?.sms_credits || 0);
        return {
            status: 402,
            body: {
                error: `Not enough SMS credits (need ${creditsNeeded}, you have ${have}). Top up an SMS bundle to send.`,
            },
        };
    }
    let remainingCredits = Number(debitRes.rows[0].sms_credits);

    const gw = await sendViaGateway(pool, mobile, cleanMsg);

    if (!gw.ok) {
        // Auto-refund credits if the gateway rejected/failed the message
        const refundRes = await pool.query(
            `UPDATE public.photo_photographers
             SET sms_credits = COALESCE(sms_credits, 0) + $1, updated_at = NOW()
             WHERE id = $2
             RETURNING sms_credits`,
            [creditsNeeded, photographerId]
        );
        remainingCredits = Number(refundRes.rows[0]?.sms_credits ?? remainingCredits);
    }

    const logStatus = gw.ok ? 'sent' : 'refunded';
    const { rows: logRows } = await pool.query(
        `INSERT INTO public.photo_sms_logs
            (photographer_id, recipient_phone, recipient_name, trigger_kind, message, encoding, segments, credits_used, status, gateway_ref, error_message)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
            photographerId,
            mobile,
            recipientName ? String(recipientName).slice(0, 150) : null,
            triggerKind,
            cleanMsg,
            seg.encoding,
            seg.segments,
            gw.ok ? creditsNeeded : 0,
            logStatus,
            gw.gatewayRef || null,
            gw.error || null,
        ]
    );

    if (!gw.ok) {
        return {
            status: 502,
            body: {
                error: `SMS failed and ${creditsNeeded} credit(s) were refunded: ${gw.error}`,
                credits: remainingCredits,
                log: logRows[0],
            },
        };
    }

    return {
        status: 200,
        body: {
            ok: true,
            credits: remainingCredits,
            creditsUsed: creditsNeeded,
            segments: seg.segments,
            encoding: seg.encoding,
            log: logRows[0],
        },
    };
}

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

            const [phRes, bundlesRes, settings, logsRes, clientsRes, statsRes, gwCfg] = await Promise.all([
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

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-sms] Error:', err);
        return res.status(500).json({ error: err?.message || 'SMS API error' });
    }
}
