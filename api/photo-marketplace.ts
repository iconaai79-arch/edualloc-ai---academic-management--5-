import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';

const getSupabase = () => {
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    return createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const normalizePhone = (raw: string): string => {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.startsWith('254') && digits.length === 12) return digits;
    if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
    if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) return `254${digits}`;
    return digits;
};

const priceCartServer = (
    event: { price_per_photo: number; bundle_size?: number | null; bundle_price?: number | null; full_album_price?: number | null },
    photoCount: number,
    totalPhotosInEvent: number
): { amount: number; mode: 'per_photo' | 'bundle' | 'full_album' } => {
    const n = Math.max(0, Math.floor(photoCount));
    const perPhoto = n * Number(event.price_per_photo || 0);
    let amount = perPhoto;
    let mode: 'per_photo' | 'bundle' | 'full_album' = 'per_photo';

    if (event.bundle_size && event.bundle_size > 1 && event.bundle_price != null) {
        const blocks = Math.floor(n / event.bundle_size);
        const rest = n - blocks * event.bundle_size;
        const bundled = blocks * Number(event.bundle_price) + rest * Number(event.price_per_photo || 0);
        if (blocks > 0 && bundled < amount) {
            amount = bundled;
            mode = 'bundle';
        }
    }
    if (event.full_album_price != null && totalPhotosInEvent > 0 && n >= totalPhotosInEvent && Number(event.full_album_price) < amount) {
        amount = Number(event.full_album_price);
        mode = 'full_album';
    }
    return { amount: round2(amount), mode };
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const sb = getSupabase();
    if (!sb) return res.status(500).json({ error: 'Database service not configured.' });

    const action = String(req.query.action || req.body?.action || '').trim();

    try {
        // 1. Public directory of published public events
        if (action === 'events' && req.method === 'GET') {
            const { data, error } = await sb
                .from('photo_events')
                .select('id, title, event_type, description, event_date, venue, slug, visibility, price_per_photo, bundle_size, bundle_price, full_album_price, cover_photo_url, created_at, photo_photographers(display_name, business_name)')
                .eq('status', 'published')
                .eq('visibility', 'public')
                .order('event_date', { ascending: false })
                .limit(60);
            if (error) return res.status(500).json({ error: error.message });
            return res.status(200).json({ events: data || [] });
        }

        // 2. Load a single event + its watermarked preview photos (supports public & code-protected events)
        if (action === 'event' && req.method === 'GET') {
            const slug = String(req.query.slug || '').trim();
            const code = String(req.query.code || '').trim().toUpperCase();
            if (!slug) return res.status(400).json({ error: 'Event slug is required.' });

            const { data: ev, error: evErr } = await sb
                .from('photo_events')
                .select('id, photographer_id, title, event_type, description, event_date, venue, slug, visibility, access_code, status, price_per_photo, bundle_size, bundle_price, full_album_price, cover_photo_url, photo_photographers(display_name, business_name)')
                .eq('slug', slug)
                .maybeSingle();

            if (evErr) return res.status(500).json({ error: evErr.message });
            if (!ev || ev.status !== 'published') return res.status(404).json({ error: 'Event not found or not published.' });

            const safeEvent = { ...ev, access_code: undefined };
            if (ev.visibility === 'code') {
                if (!code || code !== String(ev.access_code || '').trim().toUpperCase()) {
                    return res.status(200).json({
                        requiresCode: true,
                        invalidCode: Boolean(code),
                        event: safeEvent,
                        photos: [],
                    });
                }
            } else if (ev.visibility === 'private') {
                return res.status(403).json({ error: 'This event gallery is private.' });
            }

            const { data: photos, error: phErr } = await sb
                .from('photo_items')
                .select('id, event_id, album, caption, preview_url, thumb_url, width, height, created_at')
                .eq('event_id', ev.id)
                .eq('is_hidden', false)
                .order('created_at', { ascending: true });

            if (phErr) return res.status(500).json({ error: phErr.message });
            return res.status(200).json({ requiresCode: false, event: safeEvent, photos: photos || [] });
        }

        // 3. Create an order (authoritative server-side pricing & commission snapshot)
        if (action === 'checkout' && req.method === 'POST') {
            const { eventId, photoIds, buyerPhone, buyerName, accessCode } = req.body || {};
            const cleanPhone = normalizePhone(buyerPhone);
            if (!eventId || !Array.isArray(photoIds) || photoIds.length === 0) {
                return res.status(400).json({ error: 'Select at least one photo.' });
            }
            if (!cleanPhone || cleanPhone.length < 10) {
                return res.status(400).json({ error: 'Enter a valid M-Pesa phone number.' });
            }

            const { data: settingsRow } = await sb.from('photo_marketplace_settings').select('*').eq('id', 1).maybeSingle();
            if (settingsRow && settingsRow.is_enabled === false) {
                return res.status(403).json({ error: 'Photo marketplace is currently paused.' });
            }

            const { data: ev, error: evErr } = await sb
                .from('photo_events')
                .select('*, photo_photographers(id, commission_override_pct, verification_status)')
                .eq('id', eventId)
                .maybeSingle();
            if (evErr || !ev || ev.status !== 'published') {
                return res.status(404).json({ error: 'Event not available for purchase.' });
            }
            if (ev.visibility === 'code' && String(accessCode || '').trim().toUpperCase() !== String(ev.access_code || '').trim().toUpperCase()) {
                return res.status(403).json({ error: 'Valid event access code is required.' });
            }

            const uniqueIds = Array.from(new Set(photoIds.map(String)));
            const { data: validPhotos, error: phErr } = await sb
                .from('photo_items')
                .select('id')
                .eq('event_id', ev.id)
                .eq('is_hidden', false)
                .in('id', uniqueIds);
            if (phErr) return res.status(500).json({ error: phErr.message });
            if (!validPhotos || validPhotos.length === 0) {
                return res.status(400).json({ error: 'Selected photos are not available.' });
            }

            const { count: totalEventPhotos } = await sb
                .from('photo_items')
                .select('id', { count: 'exact', head: true })
                .eq('event_id', ev.id)
                .eq('is_hidden', false);

            const { amount: grossAmount, mode: pricingMode } = priceCartServer(ev, validPhotos.length, totalEventPhotos || validPhotos.length);

            const phRec = Array.isArray(ev.photo_photographers) ? ev.photo_photographers[0] : ev.photo_photographers;
            const commissionPct = [ev.commission_override_pct, phRec?.commission_override_pct, settingsRow?.commission_pct ?? 15]
                .map(v => (v == null ? null : Number(v)))
                .find(v => v != null && isFinite(v) && v >= 0 && v <= 100) ?? 15;

            const platformCommission = round2(grossAmount * (commissionPct / 100));
            const photographerEarning = round2(grossAmount - platformCommission);
            const orderRef = `PHO-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

            const { data: order, error: ordErr } = await sb
                .from('photo_orders')
                .insert({
                    order_ref: orderRef,
                    event_id: ev.id,
                    photographer_id: ev.photographer_id,
                    buyer_phone: cleanPhone,
                    buyer_name: buyerName ? String(buyerName).trim().slice(0, 120) : null,
                    pricing_mode: pricingMode,
                    photo_count: validPhotos.length,
                    gross_amount: grossAmount,
                    commission_pct_applied: commissionPct,
                    platform_commission: platformCommission,
                    photographer_earning: photographerEarning,
                    status: grossAmount === 0 ? 'paid' : 'pending',
                    paid_at: grossAmount === 0 ? new Date().toISOString() : null,
                })
                .select('*')
                .single();

            if (ordErr) return res.status(500).json({ error: ordErr.message });

            const expiryHours = Number(settingsRow?.download_expiry_hours || 72);
            const expiresAt = grossAmount === 0 ? new Date(Date.now() + expiryHours * 3600 * 1000).toISOString() : null;

            const orderItems = validPhotos.map(p => ({
                order_id: order.id,
                photo_id: p.id,
                download_token: crypto.randomBytes(24).toString('hex'),
                expires_at: expiresAt,
            }));
            const { error: itemsErr } = await sb.from('photo_order_items').insert(orderItems);
            if (itemsErr) return res.status(500).json({ error: itemsErr.message });

            return res.status(200).json({
                orderId: order.id,
                orderRef: order.order_ref,
                grossAmount: Number(order.gross_amount),
                pricingMode: order.pricing_mode,
                photoCount: order.photo_count,
                status: order.status,
                downloads: grossAmount === 0
                    ? orderItems.map(i => ({ photoId: i.photo_id, token: i.download_token, url: `/api/photo-marketplace?action=download&token=${i.download_token}` }))
                    : [],
            });
        }

        // 4. Confirm payment after M-Pesa STK completes, credit photographer wallet & unlock downloads
        if (action === 'confirm_payment' && req.method === 'POST') {
            const { orderId, checkoutRequestId, mpesaReceipt } = req.body || {};
            if (!orderId) return res.status(400).json({ error: 'orderId is required.' });

            const { data: order, error: ordErr } = await sb
                .from('photo_orders')
                .select('*')
                .eq('id', orderId)
                .maybeSingle();
            if (ordErr || !order) return res.status(404).json({ error: 'Order not found.' });

            const { data: settingsRow } = await sb.from('photo_marketplace_settings').select('*').eq('id', 1).maybeSingle();
            const expiryHours = Number(settingsRow?.download_expiry_hours || 72);
            const holdHours = Number(settingsRow?.payout_hold_hours ?? 24);

            if (order.status !== 'paid') {
                const nowIso = new Date().toISOString();
                const expiresAt = new Date(Date.now() + expiryHours * 3600 * 1000).toISOString();
                const releaseImmediate = holdHours <= 0;

                const { error: updErr } = await sb
                    .from('photo_orders')
                    .update({
                        status: 'paid',
                        checkout_request_id: checkoutRequestId || order.checkout_request_id,
                        mpesa_receipt: mpesaReceipt || order.mpesa_receipt,
                        paid_at: nowIso,
                        earning_released_at: releaseImmediate ? nowIso : null,
                        updated_at: nowIso,
                    })
                    .eq('id', order.id)
                    .eq('status', 'pending');

                if (updErr) return res.status(500).json({ error: updErr.message });

                await sb
                    .from('photo_order_items')
                    .update({ expires_at: expiresAt })
                    .eq('order_id', order.id);

                // Credit photographer wallet
                const { data: ph } = await sb
                    .from('photo_photographers')
                    .select('available_balance, pending_balance, total_earned')
                    .eq('id', order.photographer_id)
                    .single();
                if (ph) {
                    const earning = Number(order.photographer_earning || 0);
                    await sb
                        .from('photo_photographers')
                        .update({
                            available_balance: round2(Number(ph.available_balance || 0) + (releaseImmediate ? earning : 0)),
                            pending_balance: round2(Number(ph.pending_balance || 0) + (releaseImmediate ? 0 : earning)),
                            total_earned: round2(Number(ph.total_earned || 0) + earning),
                            updated_at: nowIso,
                        })
                        .eq('id', order.photographer_id);
                }
            }

            const { data: items } = await sb
                .from('photo_order_items')
                .select('photo_id, download_token, expires_at')
                .eq('order_id', order.id);

            return res.status(200).json({
                status: 'paid',
                orderRef: order.order_ref,
                downloads: (items || []).map(i => ({
                    photoId: i.photo_id,
                    token: i.download_token,
                    expiresAt: i.expires_at,
                    url: `/api/photo-marketplace?action=download&token=${i.download_token}`,
                })),
            });
        }

        // 5. Secure clean-original download by token
        if (action === 'download' && req.method === 'GET') {
            const token = String(req.query.token || '').trim();
            if (!token) return res.status(400).json({ error: 'Download token is required.' });

            const { data: item, error: itemErr } = await sb
                .from('photo_order_items')
                .select('id, download_count, expires_at, photo_orders(status), photo_items(original_path, caption)')
                .eq('download_token', token)
                .maybeSingle();

            if (itemErr || !item) return res.status(404).json({ error: 'Invalid download link.' });

            const ord = Array.isArray(item.photo_orders) ? item.photo_orders[0] : item.photo_orders;
            const photo = Array.isArray(item.photo_items) ? item.photo_items[0] : item.photo_items;

            if (!ord || ord.status !== 'paid') return res.status(403).json({ error: 'Payment has not been confirmed for this photo.' });
            if (item.expires_at && new Date(item.expires_at).getTime() < Date.now()) {
                return res.status(410).json({ error: 'This download link has expired.' });
            }

            const { data: settingsRow } = await sb.from('photo_marketplace_settings').select('max_downloads_per_photo').eq('id', 1).maybeSingle();
            const maxDl = Number(settingsRow?.max_downloads_per_photo || 5);
            if (Number(item.download_count || 0) >= maxDl) {
                return res.status(410).json({ error: `Download limit (${maxDl}) reached for this photo.` });
            }

            const originalPath = photo?.original_path;
            if (!originalPath) return res.status(404).json({ error: 'Original file not found.' });

            const { data: signed, error: signErr } = await sb.storage
                .from('photo-originals')
                .createSignedUrl(originalPath, 120, { download: true });
            if (signErr || !signed?.signedUrl) {
                return res.status(500).json({ error: signErr?.message || 'Could not generate download URL.' });
            }

            await sb
                .from('photo_order_items')
                .update({ download_count: Number(item.download_count || 0) + 1 })
                .eq('id', item.id);

            if (req.query.format === 'json') {
                return res.status(200).json({ url: signed.signedUrl });
            }
            return res.redirect(302, signed.signedUrl);
        }

        // 6. Recover paid download links by buyer phone number
        if (action === 'recover_links' && req.method === 'POST') {
            const cleanPhone = normalizePhone(req.body?.buyerPhone);
            if (!cleanPhone || cleanPhone.length < 10) {
                return res.status(400).json({ error: 'Enter a valid phone number.' });
            }
            const { data: orders, error: ordErr } = await sb
                .from('photo_orders')
                .select('id, order_ref, paid_at, photo_count, photo_events(title), photo_order_items(photo_id, download_token, expires_at)')
                .eq('buyer_phone', cleanPhone)
                .eq('status', 'paid')
                .order('paid_at', { ascending: false })
                .limit(20);
            if (ordErr) return res.status(500).json({ error: ordErr.message });

            const results = (orders || []).map((o: any) => ({
                orderRef: o.order_ref,
                eventTitle: (Array.isArray(o.photo_events) ? o.photo_events[0] : o.photo_events)?.title || 'Event',
                paidAt: o.paid_at,
                downloads: (o.photo_order_items || []).map((i: any) => ({
                    photoId: i.photo_id,
                    token: i.download_token,
                    expiresAt: i.expires_at,
                    url: `/api/photo-marketplace?action=download&token=${i.download_token}`,
                })),
            }));
            return res.status(200).json({ orders: results });
        }

        // 7. Report a photo or event
        if (action === 'report' && req.method === 'POST') {
            const { eventId, photoId, reporterPhone, reason, details } = req.body || {};
            if (!eventId && !photoId) return res.status(400).json({ error: 'Specify an event or photo to report.' });
            const { error } = await sb.from('photo_reports').insert({
                event_id: eventId || null,
                photo_id: photoId || null,
                reporter_phone: reporterPhone ? normalizePhone(reporterPhone) : null,
                reason: String(reason || 'privacy').slice(0, 40),
                details: details ? String(details).slice(0, 500) : null,
            });
            if (error) return res.status(500).json({ error: error.message });
            return res.status(200).json({ ok: true });
        }

        return res.status(400).json({ error: `Unknown action: ${action}` });
    } catch (err: any) {
        console.error('[api/photo-marketplace] error:', err);
        return res.status(500).json({ error: err?.message || 'Unexpected server error.' });
    }
}
