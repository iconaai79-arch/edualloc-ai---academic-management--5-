// Shared Studio Client SMS helper (prefixed with _ so Vercel bundles it instead of exposing as an endpoint)

export const DEFAULT_SMS_TEMPLATES = {
    gallery_delivery:
        'Hi {client}, your photos from {studio} are ready! View/download: {link}{pin_part}{fee_part}',
    booking_confirmed:
        'Confirmed! {studio} booked for {date}. Ref: {ref}. Paid: KES {paid}. Balance: KES {balance}.',
    booking_reminder:
        'Reminder: Your shoot with {studio} is tomorrow ({date}){venue_part}. Ref: {ref}. Call {phone}.',
    order_receipt:
        'Thank you! Payment of KES {amount} received by {studio}. Download your {event} photos: {link}',
    print_ready:
        'Hi {client}, your print order #{ref} from {studio} is ready for collection! Call {phone}.',
};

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
        if (GSM7_BASIC.has(ch)) septets += 1;
        else if (GSM7_EXTENDED.has(ch)) septets += 2;
        else {
            isGsm7 = false;
            break;
        }
    }

    if (isGsm7) {
        if (septets <= 160) return { chars: septets, encoding: 'GSM-7', segments: 1, perSegment: 160 };
        return { chars: septets, encoding: 'GSM-7', segments: Math.ceil(septets / 153), perSegment: 153 };
    }

    const units = str.length;
    if (units <= 70) return { chars: units, encoding: 'UCS-2', segments: 1, perSegment: 70 };
    return { chars: units, encoding: 'UCS-2', segments: Math.ceil(units / 67), perSegment: 67 };
}

export function normalizeKePhone(raw: string | null | undefined): string {
    let mobile = String(raw || '').replace(/[^\d]/g, '');
    if (!mobile) return '';
    if (mobile.startsWith('00')) mobile = mobile.slice(2);
    if (mobile.startsWith('0') && mobile.length === 10) mobile = `254${mobile.slice(1)}`;
    else if (mobile.length === 9 && (mobile.startsWith('7') || mobile.startsWith('1'))) mobile = `254${mobile}`;
    if (mobile.length < 10 || mobile.length > 15) return '';
    return mobile;
}

export function renderSmsTemplate(tpl: string, vars: Record<string, string>): string {
    let out = String(tpl || '');
    for (const [k, v] of Object.entries(vars)) {
        out = out.split(`{${k}}`).join(v);
    }
    return out.replace(/\s{2,}/g, ' ').trim();
}

export async function getSmsConfig(pool: any) {
    const isPh = (v: any) => {
        const s = String(v || '').trim();
        return !s || s.toUpperCase().startsWith('YOUR_') || s.toUpperCase().includes('PLACEHOLDER') || s === '••••••••' || s === '********';
    };

    const extractValid = (raw: any) => {
        if (!raw) return null;
        let cfg = raw;
        if (typeof cfg === 'string') {
            try { cfg = JSON.parse(cfg); } catch { return null; }
        }
        if (!cfg || typeof cfg !== 'object') return null;
        const userid = String(cfg.apiKey || cfg.api_key || cfg.username || cfg.userId || '').trim();
        const password = String(cfg.apiSecret || cfg.api_secret || cfg.password || '').trim();
        if (isPh(userid) || isPh(password)) return null;
        return { ...cfg, apiKey: userid, apiSecret: password };
    };

    try {
        const { rows } = await pool.query(
            `SELECT * FROM public.system_settings ORDER BY updated_at DESC NULLS LAST LIMIT 10`
        );
        for (const row of rows || []) {
            if (String(row?.id || '') === 'ping') continue;
            const data = typeof row?.data === 'string'
                ? (() => { try { return JSON.parse(row.data); } catch { return {}; } })()
                : (row?.data || {});
            const found =
                extractValid(data?.smsConfig) ||
                extractValid(data?.sms_config) ||
                extractValid(row?.sms_config) ||
                extractValid(row?.smsConfig);
            if (found) return found;
        }
    } catch (err) {
        console.warn('[api/_photoSmsHelper] getSmsConfig DB lookup failed:', err);
    }

    // Fallback to environment variables if configured
    const envUser = String(process.env.SMS_API_KEY || process.env.ZETTATEL_USER_ID || '').trim();
    const envPass = String(process.env.SMS_API_SECRET || process.env.ZETTATEL_PASSWORD || '').trim();
    if (!isPh(envUser) && !isPh(envPass)) {
        return {
            provider: process.env.SMS_PROVIDER || 'Zettatel',
            baseUrl: process.env.SMS_BASE_URL || '',
            apiKey: envUser,
            apiSecret: envPass,
            fromNumber: process.env.SMS_SENDER_ID || process.env.ZETTATEL_SENDER_ID || 'EduAI',
        };
    }

    return null;
}

export async function sendViaSmsGateway(
    pool: any,
    mobile: string,
    message: string
): Promise<{ ok: boolean; gatewayRef?: string | null; error?: string | null }> {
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
}

export async function debitAndSendStudioSms(params: {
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

    // Atomic debit BEFORE sending so concurrent sends can never go negative
    const debitRes = await pool.query(
        `UPDATE public.photo_photographers
         SET sms_credits = COALESCE(sms_credits, 0) - $1, updated_at = NOW()
         WHERE id = $2 AND COALESCE(sms_credits, 0) >= $1
         RETURNING sms_credits`,
        [creditsNeeded, photographerId]
    );
    if (!debitRes.rows[0]) {
        const cur = await pool.query(
            `SELECT COALESCE(sms_credits, 0)::int AS sms_credits FROM public.photo_photographers WHERE id = $1`,
            [photographerId]
        ).catch(() => ({ rows: [] }));
        const have = Number(cur.rows[0]?.sms_credits || 0);
        return {
            status: 402,
            body: {
                error: `Not enough SMS credits (need ${creditsNeeded}, you have ${have}). Top up an SMS bundle to send.`,
            },
        };
    }
    let remainingCredits = Number(debitRes.rows[0].sms_credits);

    const gw = await sendViaSmsGateway(pool, mobile, cleanMsg);

    if (!gw.ok) {
        const refundRes = await pool.query(
            `UPDATE public.photo_photographers
             SET sms_credits = COALESCE(sms_credits, 0) + $1, updated_at = NOW()
             WHERE id = $2
             RETURNING sms_credits`,
            [creditsNeeded, photographerId]
        ).catch(() => ({ rows: [] }));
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
    ).catch(() => ({ rows: [] }));

    if (!gw.ok) {
        return {
            status: 502,
            body: {
                error: `SMS failed and ${creditsNeeded} credit(s) were refunded: ${gw.error}`,
                credits: remainingCredits,
                log: logRows[0] || null,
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
            log: logRows[0] || null,
        },
    };
}

export type AutoSmsTrigger =
    | 'booking_confirmed'
    | 'booking_reminder'
    | 'order_receipt'
    | 'print_ready'
    | 'gallery_delivery';

const TRIGGER_CONFIG: Record<AutoSmsTrigger, { toggleCol: string; defaultOn: boolean; tplCol?: string; fallbackTpl: string }> = {
    booking_confirmed: {
        toggleCol: 'auto_booking_confirmed',
        defaultOn: true,
        tplCol: 'tpl_booking_confirmed',
        fallbackTpl: DEFAULT_SMS_TEMPLATES.booking_confirmed,
    },
    booking_reminder: {
        toggleCol: 'auto_booking_reminder',
        defaultOn: true,
        fallbackTpl: DEFAULT_SMS_TEMPLATES.booking_reminder,
    },
    order_receipt: {
        toggleCol: 'auto_order_receipt',
        defaultOn: false,
        tplCol: 'tpl_order_receipt',
        fallbackTpl: DEFAULT_SMS_TEMPLATES.order_receipt,
    },
    print_ready: {
        toggleCol: 'auto_print_ready',
        defaultOn: true,
        tplCol: 'tpl_print_ready',
        fallbackTpl: DEFAULT_SMS_TEMPLATES.print_ready,
    },
    gallery_delivery: {
        toggleCol: 'auto_gallery_delivery',
        defaultOn: false,
        tplCol: 'tpl_gallery_delivery',
        fallbackTpl: DEFAULT_SMS_TEMPLATES.gallery_delivery,
    },
};

/**
 * Non-throwing automated SMS dispatcher for bookings, orders, prints, vault unlocks & cron reminders.
 * Silently skips when disabled by the photographer, out of credits, invalid phone, or SMS tables not yet created.
 */
export async function trySendAutoStudioSms(params: {
    pool: any;
    photographerId: string;
    trigger: AutoSmsTrigger;
    recipientPhone: string | null | undefined;
    recipientName?: string | null;
    vars: Record<string, string>;
}): Promise<{ sent: boolean; skipped?: boolean; reason?: string }> {
    try {
        const { pool, photographerId, trigger, recipientPhone, recipientName, vars } = params;
        if (!photographerId || !recipientPhone) return { sent: false, skipped: true, reason: 'missing_recipient' };

        const cfg = TRIGGER_CONFIG[trigger];
        const settingsRes = await pool.query(
            `SELECT * FROM public.photo_sms_settings WHERE photographer_id = $1 LIMIT 1`,
            [photographerId]
        ).catch(() => ({ rows: [] }));
        const row = settingsRes.rows[0] || {};
        const enabled = row[cfg.toggleCol] !== undefined && row[cfg.toggleCol] !== null
            ? Boolean(row[cfg.toggleCol])
            : cfg.defaultOn;

        if (!enabled) return { sent: false, skipped: true, reason: 'disabled' };

        const rawTpl = (cfg.tplCol && row[cfg.tplCol]) ? String(row[cfg.tplCol]) : cfg.fallbackTpl;
        const message = renderSmsTemplate(rawTpl, vars);

        const res = await debitAndSendStudioSms({
            pool,
            photographerId,
            recipientPhone: String(recipientPhone),
            recipientName,
            triggerKind: trigger,
            message,
        });

        if (res.status === 200) return { sent: true };
        return { sent: false, skipped: res.status === 402 || res.status === 400, reason: res.body?.error || 'failed' };
    } catch (err: any) {
        console.warn('[trySendAutoStudioSms] skipped:', err?.message || err);
        return { sent: false, skipped: true, reason: err?.message || 'error' };
    }
}
