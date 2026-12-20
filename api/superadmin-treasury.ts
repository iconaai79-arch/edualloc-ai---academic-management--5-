import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifySessionToken } from './_sessionAuth';

let _pgPool: any = null;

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
        console.warn('[api/superadmin-treasury] PG pool init failed:', err);
        return null;
    }
};

const round2 = (n: number) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

const safeQuery = async (pool: any, sql: string, params: any[] = []): Promise<any[]> => {
    try {
        const r = await pool.query(sql, params);
        return r?.rows || [];
    } catch (err: any) {
        // Ignore missing table/column gracefully so partial deployments still load
        if (err?.code === '42P01' || err?.code === '42703') {
            return [];
        }
        console.warn('[api/superadmin-treasury] query skipped:', err?.message || err);
        return [];
    }
};

const isSuperAdminCaller = async (req: VercelRequest, pool: any): Promise<boolean> => {
    const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (auth) {
        const claims = verifySessionToken(auth);
        if (claims?.role && String(claims.role).toLowerCase() === 'super_admin') {
            return true;
        }
        if (claims?.id) {
            const rows = await safeQuery(pool, `SELECT role FROM public.users WHERE id::text = $1 LIMIT 1`, [String(claims.id)]);
            if (rows[0] && String(rows[0].role || '').toLowerCase() === 'super_admin') return true;
        }
    }
    const fallbackUserId = String(req.query.userId || req.body?.userId || '').trim();
    if (fallbackUserId) {
        const rows = await safeQuery(pool, `SELECT role FROM public.users WHERE id::text = $1 LIMIT 1`, [fallbackUserId]);
        if (rows[0] && String(rows[0].role || '').toLowerCase() === 'super_admin') return true;
    }
    return false;
};

export interface TreasuryTransaction {
    id: string;
    date: string;
    reference: string;
    module: string;
    category: string;
    walletId: string;
    walletType: 'INSTITUTION' | 'TEACHER' | 'PHOTOGRAPHER' | 'PRINT_LAB' | 'SUPER_ADMIN' | 'RETAIL' | 'RESELLER';
    walletOwner: string;
    institutionId: string | null;
    institutionName: string | null;
    flow: 'CREDIT' | 'DEBIT';
    grossAmount: number;
    commissionAmount: number;
    transactionCharge: number;
    netAmount: number;
    paymentMethod: string;
    status: string;
    description: string;
    balanceBefore?: number | null;
    balanceAfter?: number | null;
}

export interface ActiveWalletSummary {
    walletId: string;
    walletType: 'INSTITUTION' | 'TEACHER' | 'PHOTOGRAPHER' | 'PRINT_LAB' | 'SUPER_ADMIN';
    ownerName: string;
    ownerContact: string;
    institutionId: string | null;
    institutionName: string | null;
    currency: string;
    currentBalance: number;
    pendingBalance: number;
    totalInflows: number;
    totalCommissions: number;
    totalCharges: number;
    totalPayouts: number;
    transactionCount: number;
    lastActivity: string | null;
    isLocked: boolean;
    computedNetBalance: number;
    reconciliationDiff: number;
    isReconciled: boolean;
}

const normalizeDateBound = (raw: any, isEnd: boolean): Date | null => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;
    const d = new Date(s.length === 10 ? (isEnd ? `${s}T23:59:59.999Z` : `${s}T00:00:00.000Z`) : s);
    return isNaN(d.getTime()) ? null : d;
};

const loadAllTreasuryData = async (pool: any) => {
    const [
        instWallets,
        teacherWallets,
        superAdminWallets,
        photographers,
        printStudios,
        walletTxns,
        photoOrders,
        photoWithdrawals,
        photoBookingPayments,
        retailCommissions,
        commissionWithdrawals,
    ] = await Promise.all([
        safeQuery(
            pool,
            `SELECT iw.*, i.name AS institution_name, i.email AS institution_email, i.phone AS institution_phone
             FROM public.institution_wallets iw
             LEFT JOIN public.institutions i ON i.id::text = iw.institution_id::text
             ORDER BY iw.updated_at DESC`
        ),
        safeQuery(
            pool,
            `SELECT tw.*, u.name AS teacher_name, u.email AS teacher_email, u.phone AS teacher_phone, i.name AS institution_name
             FROM public.teacher_wallets tw
             LEFT JOIN public.users u ON u.id::text = tw.teacher_id::text
             LEFT JOIN public.institutions i ON i.id::text = tw.institution_id::text
             ORDER BY tw.updated_at DESC`
        ),
        safeQuery(pool, `SELECT * FROM public.super_admin_revenue_wallets ORDER BY created_at ASC`),
        safeQuery(
            pool,
            `SELECT id, user_id, display_name, business_name, phone_number, email, mpesa_phone_number,
                    verification_status, available_balance, pending_balance, total_earned, total_withdrawn,
                    created_at, updated_at
             FROM public.photo_photographers
             ORDER BY updated_at DESC`
        ),
        safeQuery(
            pool,
            `SELECT id, user_id, studio_name, phone_number, email, mpesa_phone_number, status,
                    available_balance, pending_balance, total_earned, total_withdrawn, created_at, updated_at
             FROM public.photo_print_studios
             ORDER BY updated_at DESC`
        ),
        safeQuery(
            pool,
            `SELECT wt.*, i.name AS institution_name, u.name AS teacher_name
             FROM public.wallet_transactions wt
             LEFT JOIN public.institutions i ON i.id::text = wt.institution_id::text
             LEFT JOIN public.users u ON u.id::text = wt.teacher_id::text
             ORDER BY wt.created_at DESC
             LIMIT 3000`
        ),
        safeQuery(
            pool,
            `SELECT po.*, pp.display_name AS photographer_name, pp.business_name AS studio_name, pe.title AS event_title
             FROM public.photo_orders po
             LEFT JOIN public.photo_photographers pp ON pp.id = po.photographer_id
             LEFT JOIN public.photo_events pe ON pe.id = po.event_id
             ORDER BY po.created_at DESC
             LIMIT 2000`
        ),
        safeQuery(
            pool,
            `SELECT pw.*, pp.display_name AS photographer_name, pp.business_name AS studio_name
             FROM public.photo_withdrawals pw
             LEFT JOIN public.photo_photographers pp ON pp.id = pw.photographer_id
             ORDER BY pw.requested_at DESC
             LIMIT 1000`
        ),
        safeQuery(
            pool,
            `SELECT pbp.*, pp.display_name AS photographer_name, pp.business_name AS studio_name, pb.booking_ref
             FROM public.photo_booking_payments pbp
             LEFT JOIN public.photo_bookings pb ON pb.id = pbp.booking_id
             LEFT JOIN public.photo_photographers pp ON pp.id = pb.photographer_id
             ORDER BY pbp.created_at DESC
             LIMIT 1000`
        ),
        safeQuery(
            pool,
            `SELECT rcl.*, i.name AS institution_name, u.name AS agent_name
             FROM public.retail_commission_ledger rcl
             LEFT JOIN public.institutions i ON i.id::text = COALESCE(to_jsonb(rcl)->>'institution_id', to_jsonb(rcl)->>'institutionId')
             LEFT JOIN public.users u ON u.id::text = COALESCE(to_jsonb(rcl)->>'agent_id', to_jsonb(rcl)->>'agentId')
             ORDER BY COALESCE(to_jsonb(rcl)->>'created_at', to_jsonb(rcl)->>'createdAt') DESC NULLS LAST
             LIMIT 1000`
        ),
        safeQuery(
            pool,
            `SELECT cwr.*
             FROM public.commission_withdrawal_requests cwr
             ORDER BY COALESCE(to_jsonb(cwr)->>'created_at', to_jsonb(cwr)->>'createdAt') DESC NULLS LAST
             LIMIT 500`
        ),
    ]);

    const transactions: TreasuryTransaction[] = [];

    // 1. Core double-entry wallet_transactions (Institution, Teacher, Super Admin)
    for (const row of walletTxns) {
        const wType = String(row.wallet_type || 'INSTITUTION').toUpperCase() as TreasuryTransaction['walletType'];
        const category = String(row.transaction_category || 'ADJUSTMENT').toUpperCase();
        const gross = round2(Number(row.amount || 0));
        const convFee = round2(Number(row.convenience_fee || 0));
        const net = round2(Number(row.net_amount ?? Math.max(0, gross - convFee)));
        const meta = row.metadata || {};
        const bankFee = round2(Number(meta.bank_charge || meta.ncba_fee || meta.transfer_fee || 0));
        const commission = category === 'CONVENIENCE_FEE' ? gross : round2(Number(meta.commission || meta.platform_commission || convFee));
        const txCharge = bankFee > 0 ? bankFee : (category === 'TEACHER_WITHDRAWAL' ? convFee : 0);

        const walletId =
            wType === 'INSTITUTION'
                ? String(row.institution_wallet_id || row.institution_id || 'inst_unknown')
                : wType === 'TEACHER'
                    ? String(row.teacher_wallet_id || row.teacher_id || 'teacher_unknown')
                    : 'super_admin_revenue';

        const walletOwner =
            wType === 'INSTITUTION'
                ? row.institution_name || row.institution_id || 'Institution Wallet'
                : wType === 'TEACHER'
                    ? row.teacher_name || row.teacher_id || 'Staff / Teacher'
                    : 'EduAI Platform Revenue';

        transactions.push({
            id: `wt_${row.id}`,
            date: new Date(row.created_at).toISOString(),
            reference: row.external_reference || row.related_payout_id || String(row.id).slice(0, 12).toUpperCase(),
            module: wType === 'TEACHER' ? 'Teacher E-Wallet' : wType === 'SUPER_ADMIN' ? 'Platform Fees' : 'School Float Wallet',
            category,
            walletId,
            walletType: wType,
            walletOwner,
            institutionId: row.institution_id || null,
            institutionName: row.institution_name || null,
            flow: String(row.flow_type || 'CREDIT').toUpperCase() === 'DEBIT' ? 'DEBIT' : 'CREDIT',
            grossAmount: gross,
            commissionAmount: commission,
            transactionCharge: txCharge,
            netAmount: net,
            paymentMethod: String(row.payment_method || 'MPESA').toUpperCase(),
            status: String(row.status || 'COMPLETED').toUpperCase(),
            description: row.notes || `${category.replace(/_/g, ' ')} — ${walletOwner}`,
            balanceBefore: row.balance_before != null ? round2(Number(row.balance_before)) : null,
            balanceAfter: row.balance_after != null ? round2(Number(row.balance_after)) : null,
        });
    }

    // 2. Event Photo Marketplace Orders (soft copies & prints)
    for (const po of photoOrders) {
        const gross = round2(Number(po.gross_amount || 0));
        const commission = round2(Number(po.platform_commission || 0));
        const net = round2(Number(po.photographer_earning || Math.max(0, gross - commission)));
        const owner = po.studio_name || po.photographer_name || 'Photo Studio';
        const kind = String(po.order_kind || 'soft_copy').toLowerCase();
        transactions.push({
            id: `po_${po.id}`,
            date: new Date(po.paid_at || po.created_at).toISOString(),
            reference: po.mpesa_receipt || po.order_ref || String(po.id).slice(0, 12),
            module: kind === 'print' ? 'Event Photos (Prints)' : 'Event Photos',
            category: kind === 'print' ? 'PHOTO_PRINT_SALE' : 'PHOTO_SOFT_COPY_SALE',
            walletId: String(po.photographer_id),
            walletType: 'PHOTOGRAPHER',
            walletOwner: owner,
            institutionId: null,
            institutionName: owner,
            flow: 'CREDIT',
            grossAmount: gross,
            commissionAmount: commission,
            transactionCharge: 0,
            netAmount: net,
            paymentMethod: 'MPESA',
            status: String(po.status || 'pending').toUpperCase() === 'PAID' ? 'COMPLETED' : String(po.status || 'PENDING').toUpperCase(),
            description: `${po.event_title || 'Event Gallery'} (${po.photo_count || 1} items • ${po.commission_pct_applied || 0}% fee)`,
        });
    }

    // 3. Event Photo Studio Booking Deposit Payments (online platform-collected only; exclude offline/manual cash/bank records)
    for (const pbp of photoBookingPayments) {
        const method = String(pbp.payment_method || '').toLowerCase().trim();
        const isOfflineManual =
            ['cash', 'bank', 'manual', 'cheque', 'eft', 'offline'].includes(method) ||
            (Number(pbp.commission_pct_applied || 0) === 0 && !pbp.checkout_request_id);
        // Offline studio deposits are collected directly by the studio outside the platform and never credit the platform wallet
        if (isOfflineManual) continue;

        const gross = round2(Number(pbp.amount || pbp.gross_amount || 0));
        const commission = round2(Number(pbp.platform_commission || 0));
        const net = round2(Number(pbp.photographer_earning ?? Math.max(0, gross - commission)));
        const owner = pbp.studio_name || pbp.photographer_name || 'Photo Studio';
        const rawStatus = String(pbp.status || 'pending').toUpperCase();
        const hasGatewayConfirmation = Boolean(pbp.mpesa_receipt || pbp.checkout_request_id);
        const normalizedStatus =
            rawStatus === 'PAID' && hasGatewayConfirmation
                ? 'COMPLETED'
                : rawStatus === 'PAID'
                    ? 'PENDING'
                    : rawStatus;

        transactions.push({
            id: `pbp_${pbp.id}`,
            date: new Date(pbp.paid_at || pbp.created_at).toISOString(),
            reference: pbp.mpesa_receipt || pbp.booking_ref || String(pbp.id).slice(0, 12),
            module: 'Event Photos (Bookings)',
            category: 'STUDIO_BOOKING_PAYMENT',
            walletId: String(pbp.photographer_id || 'photo_booking'),
            walletType: 'PHOTOGRAPHER',
            walletOwner: owner,
            institutionId: null,
            institutionName: owner,
            flow: 'CREDIT',
            grossAmount: gross,
            commissionAmount: commission,
            transactionCharge: 0,
            netAmount: net,
            paymentMethod: String(pbp.payment_method || 'MPESA').toUpperCase(),
            status: normalizedStatus,
            description: `Studio Booking Payment ${pbp.booking_ref || ''}`.trim(),
        });
    }

    // 4. Photographer Withdrawals (NCBA B2C payouts + transfer fees)
    for (const pw of photoWithdrawals) {
        const gross = round2(Number(pw.gross_amount || 0));
        const fee = round2(Number(pw.transfer_fee || 0));
        const net = round2(Number(pw.net_amount ?? Math.max(0, gross - fee)));
        const owner = pw.studio_name || pw.photographer_name || 'Photo Studio';
        transactions.push({
            id: `pw_${pw.id}`,
            date: new Date(pw.processed_at || pw.requested_at).toISOString(),
            reference: pw.provider_reference || `WD-${String(pw.id).slice(0, 8).toUpperCase()}`,
            module: 'Event Photos',
            category: 'PHOTOGRAPHER_WITHDRAWAL',
            walletId: String(pw.photographer_id),
            walletType: 'PHOTOGRAPHER',
            walletOwner: owner,
            institutionId: null,
            institutionName: owner,
            flow: 'DEBIT',
            grossAmount: gross,
            commissionAmount: 0,
            transactionCharge: fee,
            netAmount: net,
            paymentMethod: 'NCBA_MPESA',
            status: String(pw.status || 'requested').toUpperCase(),
            description: `Photographer NCBA Payout to ${pw.mpesa_phone_number || 'M-Pesa'}`,
        });
    }

    // 5. Retail Agency Commission Ledger
    for (const rc of retailCommissions) {
        const gross = round2(Number(rc.sold_price ?? rc.soldPrice ?? 0));
        const comm = round2(Number(rc.commission_amount ?? rc.commissionAmount ?? 0));
        const instId = rc.institution_id || rc.institutionId || null;
        transactions.push({
            id: `rc_${rc.id}`,
            date: new Date(rc.created_at || rc.createdAt || Date.now()).toISOString(),
            reference: rc.sale_id || rc.saleId || rc.serial_number || String(rc.id).slice(0, 12),
            module: 'Retail Agency',
            category: 'RETAIL_COMMISSION',
            walletId: String(rc.agent_id || rc.agentId || instId || 'retail'),
            walletType: 'RETAIL',
            walletOwner: rc.agent_name || rc.institution_name || 'Retail Agent',
            institutionId: instId,
            institutionName: rc.institution_name || null,
            flow: 'CREDIT',
            grossAmount: gross,
            commissionAmount: comm,
            transactionCharge: 0,
            netAmount: round2(Math.max(0, gross - comm)),
            paymentMethod: 'RETAIL_POS',
            status: (rc.is_paid || rc.isPaid) ? 'COMPLETED' : 'PENDING',
            description: `Retail Commission (Sale ${rc.sale_id || rc.saleId || rc.id})`,
        });
    }

    // 6. Reseller / Agent Commission Withdrawal Requests
    for (const cwr of commissionWithdrawals) {
        const amt = round2(Number(cwr.amount || 0));
        const fee = round2(Number(cwr.transfer_fee || cwr.fee || 0));
        transactions.push({
            id: `cwr_${cwr.id}`,
            date: new Date(cwr.processed_at || cwr.processedAt || cwr.created_at || cwr.createdAt || Date.now()).toISOString(),
            reference: cwr.reference || cwr.mpesa_reference || `CWR-${String(cwr.id).slice(0, 8)}`,
            module: 'Reseller Commissions',
            category: 'COMMISSION_PAYOUT',
            walletId: String(cwr.reseller_id || cwr.resellerId || cwr.user_id || cwr.id),
            walletType: 'RESELLER',
            walletOwner: cwr.reseller_name || cwr.resellerName || 'Reseller Partner',
            institutionId: null,
            institutionName: null,
            flow: 'DEBIT',
            grossAmount: amt,
            commissionAmount: amt,
            transactionCharge: fee,
            netAmount: round2(Math.max(0, amt - fee)),
            paymentMethod: String(cwr.payment_method || cwr.paymentMethod || 'MPESA').toUpperCase(),
            status: String(cwr.status || 'pending').toUpperCase() === 'APPROVED' ? 'COMPLETED' : String(cwr.status || 'PENDING').toUpperCase(),
            description: `Reseller Commission Withdrawal — ${cwr.reseller_name || cwr.resellerName || 'Partner'}`,
        });
    }

    // Sort all transactions newest-first
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Build per-wallet transaction stats map for reconciliation
    const txByWallet = new Map<string, TreasuryTransaction[]>();
    for (const tx of transactions) {
        const key = `${tx.walletType}:${tx.walletId}`;
        if (!txByWallet.has(key)) txByWallet.set(key, []);
        txByWallet.get(key)!.push(tx);
    }

    const summarizeWallet = (
        walletType: ActiveWalletSummary['walletType'],
        walletId: string,
        ownerName: string,
        ownerContact: string,
        institutionId: string | null,
        institutionName: string | null,
        currency: string,
        currentBalance: number,
        pendingBalance: number,
        isLocked: boolean,
        fallbackInflows = 0,
        fallbackPayouts = 0,
        fallbackUpdatedAt: string | null = null
    ): ActiveWalletSummary => {
        const list = txByWallet.get(`${walletType}:${walletId}`) || [];
        let totalInflows = 0;
        let totalCommissions = 0;
        let totalCharges = 0;
        let totalPayouts = 0;
        let computedNet = 0;
        let lastActivity: string | null = fallbackUpdatedAt;

        for (const t of list) {
            if (!lastActivity || new Date(t.date).getTime() > new Date(lastActivity).getTime()) {
                lastActivity = t.date;
            }
            const ok = ['COMPLETED', 'PAID', 'APPROVED'].includes(t.status);
            if (!ok) continue;
            totalCommissions += t.commissionAmount;
            totalCharges += t.transactionCharge;
            if (t.flow === 'CREDIT') {
                const creditAmt = walletType === 'PHOTOGRAPHER' ? t.netAmount : t.grossAmount;
                totalInflows += creditAmt;
                computedNet += creditAmt;
            } else {
                totalPayouts += t.grossAmount;
                computedNet -= t.grossAmount;
            }
        }

        if (list.length === 0) {
            totalInflows = fallbackInflows;
            totalPayouts = fallbackPayouts;
            computedNet = round2(fallbackInflows - fallbackPayouts);
        } else {
            computedNet = round2(computedNet);
        }

        const storedTotal = round2(currentBalance + pendingBalance);
        const diff = list.length > 0 ? round2(storedTotal - computedNet) : 0;

        return {
            walletId,
            walletType,
            ownerName,
            ownerContact,
            institutionId,
            institutionName,
            currency: currency || 'KES',
            currentBalance: round2(currentBalance),
            pendingBalance: round2(pendingBalance),
            totalInflows: round2(totalInflows),
            totalCommissions: round2(totalCommissions),
            totalCharges: round2(totalCharges),
            totalPayouts: round2(totalPayouts),
            transactionCount: list.length,
            lastActivity,
            isLocked: Boolean(isLocked),
            computedNetBalance: computedNet,
            reconciliationDiff: diff,
            isReconciled: Math.abs(diff) <= 1,
        };
    };

    const wallets: ActiveWalletSummary[] = [];

    for (const iw of instWallets) {
        wallets.push(
            summarizeWallet(
                'INSTITUTION',
                String(iw.id),
                iw.institution_name || iw.institution_id,
                iw.institution_phone || iw.institution_email || '—',
                iw.institution_id || null,
                iw.institution_name || null,
                iw.currency || 'KES',
                Number(iw.current_balance || 0),
                Number(iw.reserved_balance || 0),
                Boolean(iw.is_locked),
                0,
                0,
                iw.updated_at ? new Date(iw.updated_at).toISOString() : null
            )
        );
    }

    for (const tw of teacherWallets) {
        wallets.push(
            summarizeWallet(
                'TEACHER',
                String(tw.id),
                tw.teacher_name || tw.teacher_id,
                tw.mpesa_phone_number || tw.teacher_phone || tw.teacher_email || '—',
                tw.institution_id || null,
                tw.institution_name || null,
                tw.currency || 'KES',
                Number(tw.available_balance || 0),
                Number(tw.pending_balance || 0),
                Boolean(tw.is_locked),
                Number(tw.total_earned || 0),
                Number(tw.total_withdrawn || 0),
                tw.updated_at ? new Date(tw.updated_at).toISOString() : null
            )
        );
    }

    for (const pp of photographers) {
        wallets.push(
            summarizeWallet(
                'PHOTOGRAPHER',
                String(pp.id),
                pp.business_name || pp.display_name || 'Photo Studio',
                pp.mpesa_phone_number || pp.phone_number || pp.email || '—',
                null,
                pp.business_name || pp.display_name || null,
                'KES',
                Number(pp.available_balance || 0),
                Number(pp.pending_balance || 0),
                pp.verification_status === 'suspended',
                Number(pp.total_earned || 0),
                Number(pp.total_withdrawn || 0),
                pp.updated_at ? new Date(pp.updated_at).toISOString() : null
            )
        );
    }

    for (const ps of printStudios) {
        wallets.push(
            summarizeWallet(
                'PRINT_LAB',
                String(ps.id),
                ps.studio_name || 'Print Lab Studio',
                ps.mpesa_phone_number || ps.phone_number || ps.email || '—',
                null,
                ps.studio_name || null,
                'KES',
                Number(ps.available_balance || 0),
                Number(ps.pending_balance || 0),
                ps.status === 'suspended',
                Number(ps.total_earned || 0),
                Number(ps.total_withdrawn || 0),
                ps.updated_at ? new Date(ps.updated_at).toISOString() : null
            )
        );
    }

    for (const sa of superAdminWallets) {
        wallets.push(
            summarizeWallet(
                'SUPER_ADMIN',
                'super_admin_revenue',
                'EduAI Platform Revenue Wallet',
                'support@eduai.co.ke',
                null,
                'EduAI Platform',
                sa.currency || 'KES',
                Number(sa.available_balance || 0),
                0,
                false,
                Number(sa.total_fees_collected || 0),
                Number(sa.total_withdrawn || 0),
                sa.updated_at ? new Date(sa.updated_at).toISOString() : null
            )
        );
    }

    return { transactions, wallets, superAdminWallets };
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.status(200).end();

    const pool = await getPgPool();
    if (!pool) {
        return res.status(503).json({ error: 'Database connection unavailable for treasury reporting.' });
    }

    const authorized = await isSuperAdminCaller(req, pool);
    if (!authorized) {
        return res.status(403).json({ error: 'Super Admin authorization required.' });
    }

    const action = String(req.query.action || req.body?.action || 'overview').toLowerCase();

    try {
        const { transactions, wallets, superAdminWallets } = await loadAllTreasuryData(pool);

        // ── ACTION: PER-WALLET STATEMENT ──
        if (action === 'statement') {
            const walletId = String(req.query.walletId || req.body?.walletId || '').trim();
            const walletType = String(req.query.walletType || req.body?.walletType || '').toUpperCase();
            if (!walletId || !walletType) {
                return res.status(400).json({ error: 'walletId and walletType are required.' });
            }

            const wallet = wallets.find(w => w.walletId === walletId && w.walletType === walletType);
            if (!wallet) {
                return res.status(404).json({ error: 'Wallet not found.' });
            }

            const fromDate = normalizeDateBound(req.query.from || req.body?.from, false);
            const toDate = normalizeDateBound(req.query.to || req.body?.to, true);

            // Chronological order (oldest first) for accurate running balance
            const walletAllTx = transactions
                .filter(t => t.walletId === walletId && t.walletType === walletType)
                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

            let openingBalance = 0;
            const periodRows: Array<TreasuryTransaction & { debit: number; credit: number; runningBalance: number }> = [];
            let totalCredits = 0;
            let totalDebits = 0;
            let totalCommissions = 0;
            let totalCharges = 0;
            let grossVolume = 0;

            for (const tx of walletAllTx) {
                const txTime = new Date(tx.date);
                const isSettled = ['COMPLETED', 'PAID', 'APPROVED'].includes(tx.status);
                const creditAmt = tx.flow === 'CREDIT' ? (walletType === 'PHOTOGRAPHER' ? tx.netAmount : tx.grossAmount) : 0;
                const debitAmt = tx.flow === 'DEBIT' ? tx.grossAmount : 0;
                const delta = isSettled ? creditAmt - debitAmt : 0;

                if (fromDate && txTime < fromDate) {
                    openingBalance = round2(openingBalance + delta);
                    continue;
                }
                if (toDate && txTime > toDate) {
                    continue;
                }

                const runningBalance = round2(
                    (periodRows.length > 0 ? periodRows[periodRows.length - 1].runningBalance : openingBalance) + delta
                );

                if (isSettled) {
                    totalCredits = round2(totalCredits + creditAmt);
                    totalDebits = round2(totalDebits + debitAmt);
                    totalCommissions = round2(totalCommissions + tx.commissionAmount);
                    totalCharges = round2(totalCharges + tx.transactionCharge);
                    grossVolume = round2(grossVolume + tx.grossAmount);
                }

                periodRows.push({
                    ...tx,
                    debit: round2(debitAmt),
                    credit: round2(creditAmt),
                    runningBalance,
                });
            }

            const closingBalance =
                periodRows.length > 0 ? periodRows[periodRows.length - 1].runningBalance : openingBalance;

            return res.status(200).json({
                wallet,
                period: {
                    from: fromDate ? fromDate.toISOString() : null,
                    to: toDate ? toDate.toISOString() : null,
                },
                openingBalance,
                closingBalance,
                liveBalance: round2(wallet.currentBalance + wallet.pendingBalance),
                reconciliationDiff: round2(wallet.currentBalance + wallet.pendingBalance - closingBalance),
                totals: {
                    totalCredits,
                    totalDebits,
                    totalCommissions,
                    totalCharges,
                    grossVolume,
                    entryCount: periodRows.length,
                },
                entries: periodRows,
            });
        }

        // ── ACTION: OVERVIEW (TRANSACTION BREAKDOWN + ACTIVE WALLETS) ──
        const fromDate = normalizeDateBound(req.query.from, false);
        const toDate = normalizeDateBound(req.query.to, true);
        const moduleFilter = String(req.query.module || 'ALL');
        const walletTypeFilter = String(req.query.walletType || 'ALL').toUpperCase();
        const statusFilter = String(req.query.status || 'ALL').toUpperCase();
        const search = String(req.query.search || '').trim().toLowerCase();

        const filteredTransactions = transactions.filter(t => {
            const dt = new Date(t.date);
            if (fromDate && dt < fromDate) return false;
            if (toDate && dt > toDate) return false;
            if (moduleFilter !== 'ALL' && t.module !== moduleFilter) return false;
            if (walletTypeFilter !== 'ALL' && t.walletType !== walletTypeFilter) return false;
            if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
            if (search) {
                const hay = `${t.reference} ${t.walletOwner} ${t.institutionName || ''} ${t.description} ${t.module} ${t.category}`.toLowerCase();
                if (!hay.includes(search)) return false;
            }
            return true;
        });

        let grossVolume = 0;
        let totalCommission = 0;
        let totalCharges = 0;
        let totalDisbursed = 0;
        const byModuleMap: Record<string, { module: string; count: number; gross: number; commission: number; charges: number; net: number }> = {};

        for (const t of filteredTransactions) {
            const settled = ['COMPLETED', 'PAID', 'APPROVED'].includes(t.status);
            if (!settled) continue;

            grossVolume += t.grossAmount;
            totalCommission += t.commissionAmount;
            totalCharges += t.transactionCharge;
            if (t.flow === 'DEBIT') totalDisbursed += t.netAmount;

            if (!byModuleMap[t.module]) {
                byModuleMap[t.module] = { module: t.module, count: 0, gross: 0, commission: 0, charges: 0, net: 0 };
            }
            byModuleMap[t.module].count += 1;
            byModuleMap[t.module].gross = round2(byModuleMap[t.module].gross + t.grossAmount);
            byModuleMap[t.module].commission = round2(byModuleMap[t.module].commission + t.commissionAmount);
            byModuleMap[t.module].charges = round2(byModuleMap[t.module].charges + t.transactionCharge);
            byModuleMap[t.module].net = round2(byModuleMap[t.module].net + t.netAmount);
        }

        const totalActiveWalletLiability = round2(
            wallets
                .filter(w => w.walletType !== 'SUPER_ADMIN')
                .reduce((acc, w) => acc + w.currentBalance + w.pendingBalance, 0)
        );
        const superAdminRevenueBalance = round2(
            superAdminWallets.reduce((acc, w) => acc + Number(w.available_balance || 0), 0)
        );

        const activeWallets = wallets.filter(
            w => w.currentBalance > 0 || w.pendingBalance > 0 || w.transactionCount > 0 || w.walletType === 'SUPER_ADMIN'
        );

        return res.status(200).json({
            summary: {
                grossVolume: round2(grossVolume),
                totalCommission: round2(totalCommission),
                totalCharges: round2(totalCharges),
                netPlatformEarnings: round2(totalCommission + totalCharges),
                totalDisbursed: round2(totalDisbursed),
                totalActiveWalletLiability,
                superAdminRevenueBalance,
                transactionCount: filteredTransactions.length,
                activeWalletCount: activeWallets.length,
                totalWalletCount: wallets.length,
                discrepancyWalletCount: activeWallets.filter(w => !w.isReconciled).length,
            },
            byModule: Object.values(byModuleMap).sort((a, b) => b.gross - a.gross),
            modules: Array.from(new Set(transactions.map(t => t.module))).sort(),
            transactions: filteredTransactions.slice(0, 500),
            wallets,
        });
    } catch (err: any) {
        console.error('[api/superadmin-treasury] error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to generate treasury breakdown.' });
    }
}
