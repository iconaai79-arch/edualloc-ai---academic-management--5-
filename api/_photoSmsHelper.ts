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

const isPlaceholder = (v: any) => {
    const s = String(v || '').trim();
    return !s || s.toUpperCase().startsWith('YOUR_') || s.toUpperCase().includes('PLACEHOLDER') || s === '••••••••' || s === '********';
};

const hasValidProviderCreds = (cfg: any): boolean => {
    if (!cfg || typeof cfg !== 'object') return false;
    const prov = String(cfg.provider || '').toLowerCase();
    if (prov === 'sematime') {
        const accId = cfg.accountId || cfg.account_id || cfg.apiKey || cfg.userId;
        const token = cfg.authToken || cfg.auth_token || cfg.apiSecret || cfg.password || cfg.token;
        return !isPlaceholder(accId) && !isPlaceholder(token);
    }
    if (prov === 'africastalking' || prov === "africa's talking") {
        const key = cfg.apiKey || cfg.api_key || cfg.apiSecret || cfg.authToken;
        return !isPlaceholder(key);
    }
    if (prov === 'advanta' || prov === 'textsms') {
        const partner = cfg.partnerID || cfg.partnerId || cfg.apiKey || cfg.userId;
        const key = cfg.apikey || cfg.apiSecret || cfg.apiKey || cfg.password;
        return !isPlaceholder(partner) && !isPlaceholder(key);
    }
    const userid = cfg.apiKey || cfg.api_key || cfg.username || cfg.userId || cfg.user_id || cfg.apikey;
    const password = cfg.apiSecret || cfg.api_secret || cfg.password || cfg.apisecret;
    return !isPlaceholder(userid) && !isPlaceholder(password);
};

export async function getSmsCandidates(pool: any): Promise<any[]> {
    const list: any[] = [];
    const seen = new Set<string>();

    const pushCandidate = (raw: any, label: string, forcedProvider?: string) => {
        if (!raw) return;
        let cfg = raw;
        if (typeof cfg === 'string') {
            try { cfg = JSON.parse(cfg); } catch { return; }
        }
        if (!cfg || typeof cfg !== 'object') return;
        const prov = forcedProvider || cfg.provider || 'Zettatel';
        const merged = { ...cfg, provider: prov, _source: label };
        if (!hasValidProviderCreds(merged)) return;
        const hash = `${prov}:${merged.accountId || merged.apiKey || merged.userId || merged.partnerID || ''}:${merged.fromNumber || ''}`;
        if (seen.has(hash)) return;
        seen.add(hash);
        list.push(merged);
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
            const primary = data?.smsConfig || data?.sms_config || row?.sms_config || row?.smsConfig;
            if (primary) {
                pushCandidate(primary, 'System SMS Config');
                if (primary.sematimeConfig) pushCandidate(primary.sematimeConfig, 'System Sematime', 'Sematime');
                if (primary.zettatelConfig) pushCandidate(primary.zettatelConfig, 'System Zettatel', 'Zettatel');
                if (primary.advantaConfig) pushCandidate(primary.advantaConfig, 'System Advanta', 'Advanta');
            }
            if (data?.sematimeConfig) pushCandidate(data.sematimeConfig, 'System Data Sematime', 'Sematime');
            if (data?.zettatelConfig) pushCandidate(data.zettatelConfig, 'System Data Zettatel', 'Zettatel');
            if (data?.advantaConfig) pushCandidate(data.advantaConfig, 'System Data Advanta', 'Advanta');
        }
    } catch (err) {
        console.warn('[api/_photoSmsHelper] getSmsCandidates DB lookup failed:', err);
    }

    // Environment variable fallbacks (matching api/integrations.ts)
    const envZettaUser = String(process.env.ZETTATEL_USERID || process.env.ZETTATEL_USER_ID || '').trim();
    const envZettaPass = String(process.env.ZETTATEL_PASSWORD || '').trim();
    if (!isPlaceholder(envZettaUser) && !isPlaceholder(envZettaPass)) {
        pushCandidate({
            provider: 'Zettatel',
            apiKey: envZettaUser,
            apiSecret: envZettaPass,
            fromNumber: process.env.ZETTATEL_SENDER_ID || process.env.SMS_SENDER_ID || 'ABMIS_SMS',
        }, 'Env Zettatel', 'Zettatel');
    }

    const envSemaAcc = String(process.env.SEMATIME_ACCOUNT_ID || '').trim();
    const envSemaTok = String(process.env.SEMATIME_AUTH_TOKEN || process.env.SEMATIME_API_KEY || '').trim();
    if (!isPlaceholder(envSemaAcc) && !isPlaceholder(envSemaTok)) {
        pushCandidate({
            provider: 'Sematime',
            accountId: envSemaAcc,
            authToken: envSemaTok,
            fromNumber: process.env.SEMATIME_SENDER_ID || process.env.SMS_SENDER_ID || '',
        }, 'Env Sematime', 'Sematime');
    }

    if (!isPlaceholder(process.env.AFRICASTALKING_API_KEY)) {
        pushCandidate({
            provider: 'AfricasTalking',
            username: process.env.AFRICASTALKING_USERNAME || 'sandbox',
            apiKey: process.env.AFRICASTALKING_API_KEY,
            fromNumber: process.env.AFRICASTALKING_SENDER_ID || '',
        }, 'Env AfricasTalking', 'AfricasTalking');
    }

    const envUser = String(process.env.SMS_API_KEY || '').trim();
    const envPass = String(process.env.SMS_API_SECRET || '').trim();
    if (!isPlaceholder(envUser) && !isPlaceholder(envPass)) {
        pushCandidate({
            provider: process.env.SMS_PROVIDER || 'Zettatel',
            baseUrl: process.env.SMS_BASE_URL || '',
            apiKey: envUser,
            apiSecret: envPass,
            fromNumber: process.env.SMS_SENDER_ID || 'ABMIS_SMS',
        }, 'Env Generic SMS');
    }

    return list;
}

export async function getSmsConfig(pool: any) {
    const candidates = await getSmsCandidates(pool);
    return candidates[0] || null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function dispatchSingleCandidate(
    candidate: any,
    mobile: string,
    message: string
): Promise<{ ok: boolean; provider: string; gatewayRef?: string | null; error?: string | null }> {
    const prov = String(candidate.provider || 'Zettatel');
    const provLower = prov.toLowerCase();

    try {
        if (provLower === 'sematime') {
            const accId = String(candidate.accountId || candidate.account_id || candidate.apiKey || candidate.userId || '').trim();
            const authToken = String(candidate.authToken || candidate.auth_token || candidate.apiSecret || candidate.password || candidate.token || '').trim();
            let semaUrl = String(candidate.baseUrl || candidate.api_url || '').trim();
            if (!semaUrl || !semaUrl.includes('/messages/single')) {
                const domain = (semaUrl.includes('api.sematime.com') || semaUrl.includes('apis.sematime.com'))
                    ? semaUrl.replace(/\/+$/, '')
                    : 'https://apis.sematime.com/v1';
                const cleanDomain = domain.includes('/v1') ? domain : `${domain}/v1`;
                semaUrl = `${cleanDomain}/${accId}/messages/single`;
            }

            const payload: any = { text: message, recipients: mobile };
            const customSender = String(candidate.fromNumber || candidate.senderId || candidate.senderid || '').trim();
            if (customSender && !['EDUAI', 'SEMATIME', 'DEFAULT'].includes(customSender.toUpperCase())) {
                payload.senderId = customSender;
            }
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'AuthToken': authToken,
            };

            let resp = await fetchWithTimeout(semaUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
            let raw = await resp.text().catch(() => '');
            let parsed: any = null;
            try { parsed = raw ? JSON.parse(raw) : null; } catch { /* non-JSON */ }

            const isSemaErr = () => !resp.ok || Boolean(parsed && (parsed.response === 'error' || parsed.status === 'error' || parsed.error || parsed.errorMessage));

            if (isSemaErr() && payload.senderId) {
                delete payload.senderId;
                resp = await fetchWithTimeout(semaUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
                raw = await resp.text().catch(() => '');
                try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = null; }
            }

            if (!resp.ok && (resp.status >= 500 || resp.status === 404)) {
                const altUrl = semaUrl.includes('apis.sematime.com')
                    ? semaUrl.replace('apis.sematime.com', 'api.sematime.com')
                    : semaUrl.replace('api.sematime.com', 'apis.sematime.com');
                if (altUrl !== semaUrl) {
                    resp = await fetchWithTimeout(altUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
                    raw = await resp.text().catch(() => '');
                    try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = null; }
                }
            }

            if (isSemaErr()) {
                return {
                    ok: false,
                    provider: 'Sematime',
                    error: parsed?.errorMessage || parsed?.message || parsed?.error || raw.slice(0, 180) || `Sematime HTTP ${resp.status}`,
                };
            }
            const ref = parsed?.id || parsed?.messageId || parsed?.batchId || null;
            return { ok: true, provider: 'Sematime', gatewayRef: ref ? `Sematime:${String(ref).slice(0, 120)}` : 'Sematime' };
        }

        if (provLower === 'africastalking' || provLower === "africa's talking") {
            const username = String(candidate.username || candidate.userId || 'sandbox').trim();
            const apiKey = String(candidate.apiKey || candidate.api_key || candidate.apiSecret || candidate.authToken || '').trim();
            const atUrl = username === 'sandbox'
                ? 'https://api.sandbox.africastalking.com/version1/messaging'
                : 'https://api.africastalking.com/version1/messaging';
            const e164 = mobile.startsWith('+') ? mobile : `+${mobile}`;
            const bodyParams = new URLSearchParams({ username, to: e164, message });
            if (candidate.fromNumber) bodyParams.append('from', String(candidate.fromNumber));

            const resp = await fetchWithTimeout(atUrl, {
                method: 'POST',
                headers: {
                    'apiKey': apiKey,
                    'Accept': 'application/json',
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: bodyParams.toString(),
            });
            const raw = await resp.text().catch(() => '');
            let parsed: any = null;
            try { parsed = raw ? JSON.parse(raw) : null; } catch { /* non-JSON */ }
            const firstRecipient = parsed?.SMSMessageData?.Recipients?.[0];
            const recStatus = String(firstRecipient?.status || '').toLowerCase();
            if (!resp.ok || recStatus.includes('failed') || recStatus.includes('rejected') || recStatus.includes('invalid')) {
                return {
                    ok: false,
                    provider: 'AfricasTalking',
                    error: firstRecipient?.status || parsed?.SMSMessageData?.Message || raw.slice(0, 180) || `AT HTTP ${resp.status}`,
                };
            }
            const ref = firstRecipient?.messageId || null;
            return { ok: true, provider: 'AfricasTalking', gatewayRef: ref ? `AT:${String(ref).slice(0, 120)}` : 'AfricasTalking' };
        }

        if (provLower === 'advanta' || provLower === 'textsms') {
            const partnerID = String(candidate.partnerID || candidate.partnerId || candidate.apiKey || candidate.userId || '').trim();
            const apikey = String(candidate.apikey || candidate.apiSecret || candidate.apiKey || candidate.password || '').trim();
            const shortcode = String(candidate.fromNumber || candidate.senderId || candidate.senderid || 'TextSMS').trim();
            const advUrl = String(candidate.baseUrl || candidate.api_url || 'https://quicksms.advantasms.com/api/services/sendsms/').trim();

            const resp = await fetchWithTimeout(advUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partnerID, apikey, mobile, message, shortcode }),
            });
            const raw = await resp.text().catch(() => '');
            let parsed: any = null;
            try { parsed = raw ? JSON.parse(raw) : null; } catch { /* non-JSON */ }
            const respItem = Array.isArray(parsed?.responses) ? parsed.responses[0] : parsed;
            const code = Number(respItem?.['response-code'] ?? respItem?.responseCode ?? 200);
            const failed = !resp.ok || code >= 400 || (code !== 200 && code !== 0 && !Number.isNaN(code)) || raw.toLowerCase().includes('invalid');
            if (failed) {
                return {
                    ok: false,
                    provider: 'Advanta',
                    error: respItem?.['response-description'] || respItem?.message || raw.slice(0, 180) || `Advanta HTTP ${resp.status}`,
                };
            }
            const ref = respItem?.messageid || respItem?.messageId || null;
            return { ok: true, provider: 'Advanta', gatewayRef: ref ? `Advanta:${String(ref).slice(0, 120)}` : 'Advanta' };
        }

        // Default: Zettatel / ABMIS
        let baseUrl = String(
            candidate.baseUrl ||
            candidate.api_url ||
            (provLower === 'zettatel' ? 'https://sms.zettatel.com/smsapi/send' : 'https://sms.abmis.co.ke/SMSApi/send')
        ).trim();
        if (provLower === 'zettatel' && (!baseUrl || baseUrl.includes('abmis.co.ke') || !baseUrl.startsWith('http'))) {
            baseUrl = 'https://sms.zettatel.com/smsapi/send';
        }

        const rawSender = String(candidate.fromNumber || candidate.senderId || candidate.senderid || '').trim();
        const initialSenderId = (!rawSender || ['EDUAI', 'ZETTATEL', 'ABMIS', 'DEFAULT'].includes(rawSender.toUpperCase()))
            ? 'ABMIS_SMS'
            : rawSender;

        const sendZettaRequest = async (senderIdToUse: string) => {
            const params = new URLSearchParams({
                userid: String(candidate.apiKey || candidate.api_key || candidate.username || candidate.userId || candidate.apikey || '').trim(),
                password: String(candidate.apiSecret || candidate.api_secret || candidate.password || candidate.apisecret || '').trim(),
                mobile,
                msg: message,
                senderid: senderIdToUse,
                msgType: 'text',
                output: 'json',
                sendMethod: 'quick',
                duplicatecheck: 'true',
            });
            const method = String(candidate.method || 'GET').toUpperCase();
            const r = method === 'POST'
                ? await fetchWithTimeout(baseUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: params.toString(),
                })
                : await fetchWithTimeout(`${baseUrl}?${params.toString()}`, { method: 'GET' });
            const t = await r.text().catch(() => '');
            let p: any = null;
            try { p = t ? JSON.parse(t) : null; } catch { /* non-JSON */ }
            const gs = String(p?.status || p?.response?.status || '').toLowerCase();
            const tl = t.toLowerCase();
            const fb =
                gs === 'error' ||
                gs === 'failed' ||
                gs === 'invalid' ||
                (p?.statusCode && Number(p.statusCode) >= 400) ||
                (!p && (tl.includes('error') || tl.includes('invalid') || tl.includes('failed')));
            return { resp: r, text: t, parsed: p, failed: !r.ok || fb };
        };

        let attempt = await sendZettaRequest(initialSenderId);
        // Auto-retry with ABMIS_SMS if configured senderid was rejected by Zettatel
        if (attempt.failed && initialSenderId !== 'ABMIS_SMS' && `${attempt.parsed?.reason || ''} ${attempt.text}`.toLowerCase().includes('senderid')) {
            attempt = await sendZettaRequest('ABMIS_SMS');
        }

        const { resp, text, parsed, failed } = attempt;
        if (failed) {
            return {
                ok: false,
                provider: prov,
                error: parsed?.reason || parsed?.message || parsed?.description || text.slice(0, 180) || `${prov} HTTP ${resp.status}`,
            };
        }

        const ref = parsed?.transactionId || parsed?.messageId || parsed?.id || null;
        return { ok: true, provider: prov, gatewayRef: ref ? `${prov}:${String(ref).slice(0, 120)}` : prov };
    } catch (err: any) {
        return { ok: false, provider: prov, error: err?.message || `${prov} network error` };
    }
}

export async function sendViaSmsGateway(
    pool: any,
    mobile: string,
    message: string
): Promise<{ ok: boolean; provider?: string | null; gatewayRef?: string | null; error?: string | null }> {
    const candidates = await getSmsCandidates(pool);
    if (!candidates.length) {
        return {
            ok: false,
            error: 'Platform SMS gateway is not configured yet. Ask Super Admin to configure SMS settings (Sematime, Zettatel, Advanta, or Africa\'s Talking).',
        };
    }

    const errors: string[] = [];
    for (const candidate of candidates) {
        const res = await dispatchSingleCandidate(candidate, mobile, message);
        if (res.ok) return res;
        errors.push(`${res.provider}: ${res.error || 'failed'}`);
    }

    return {
        ok: false,
        error: errors.join(' | ').slice(0, 300) || 'All configured SMS gateways failed.',
    };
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
