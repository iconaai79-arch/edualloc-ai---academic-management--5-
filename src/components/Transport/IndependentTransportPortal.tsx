import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle, ArrowLeft, Bus, Check, CheckCircle2, Copy, CreditCard, ExternalLink,
    MapPin, MessageCircle, Plus, QrCode, RefreshCw, School, Trash2, Users, X
} from 'lucide-react';
import {
    independentTransportService,
    type IndependentBill,
    type IndependentOperator,
    type IndependentRoute,
    type IndependentSubscription,
    type IndependentTripLog,
    type IndependentVehicle
} from '../../services/independentTransportService';
import { apiService } from '../../services/apiService';
import {
    buildParentSignupUrl,
    calculateRouteFee,
    computeSeatsRemaining,
    formatBoardingSms,
    type IndependentBillingCycle,
    type IndependentTripEvent,
    type IndependentTripPreference
} from '../../utils/independentTransportUtils';
import type { User } from '../../types';

interface Props {
    currentUser: User;
    onBack?: () => void;
    onLogout?: () => void;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const IndependentTransportPortal: React.FC<Props> = ({ currentUser, onBack, onLogout }) => {
    const [operator, setOperator] = useState<IndependentOperator | null>(null);
    const [vehicles, setVehicles] = useState<IndependentVehicle[]>([]);
    const [routes, setRoutes] = useState<IndependentRoute[]>([]);
    const [subscriptions, setSubscriptions] = useState<IndependentSubscription[]>([]);
    const [bills, setBills] = useState<IndependentBill[]>([]);
    const [trips, setTrips] = useState<IndependentTripLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'overview' | 'routes' | 'students' | 'manifest' | 'billing'>('overview');
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [copied, setCopied] = useState(false);

    // Operator onboarding form
    const [opBusinessName, setOpBusinessName] = useState('');
    const [opPhone, setOpPhone] = useState(currentUser.phoneNumber || '');
    const [opMpesa, setOpMpesa] = useState(currentUser.phoneNumber || '');
    const [opTown, setOpTown] = useState('Nairobi');
    const [opCounty, setOpCounty] = useState('Nairobi');
    const [opNtsa, setOpNtsa] = useState('');
    const [savingOp, setSavingOp] = useState(false);

    // Vehicle modal/form
    const [showVehicleForm, setShowVehicleForm] = useState(false);
    const [vPlate, setVPlate] = useState('');
    const [vModel, setVModel] = useState('');
    const [vCap, setVCap] = useState('14');
    const [vDriverName, setVDriverName] = useState('');
    const [vDriverPhone, setVDriverPhone] = useState('');
    const [vMinderName, setVMinderName] = useState('');
    const [vMinderPhone, setVMinderPhone] = useState('');

    // Route form
    const [showRouteForm, setShowRouteForm] = useState(false);
    const [rName, setRName] = useState('');
    const [rVehicleId, setRVehicleId] = useState('');
    const [rZone, setRZone] = useState('');
    const [rSchools, setRSchools] = useState('');
    const [rCap, setRCap] = useState('14');
    const [rMonthly, setRMonthly] = useState('5000');
    const [rTermly, setRTermly] = useState('14000');
    const [rOneWayPct, setROneWayPct] = useState('60');
    const [rMorning, setRMorning] = useState('06:15');
    const [rEvening, setREvening] = useState('15:45');

    // Student subscription form
    const [showSubForm, setShowSubForm] = useState(false);
    const [sRouteId, setSRouteId] = useState('');
    const [sName, setSName] = useState('');
    const [sSchool, setSSchool] = useState('');
    const [sGrade, setSGrade] = useState('');
    const [sParentName, setSParentName] = useState('');
    const [sParentPhone, setSParentPhone] = useState('');
    const [sLandmark, setSLandmark] = useState('');
    const [sPref, setSPref] = useState<IndependentTripPreference>('both');
    const [sCycle, setSCycle] = useState<IndependentBillingCycle>('monthly');
    const [sFilterRoute, setSFilterRoute] = useState('all');

    // Manifest state
    const [manifestRouteId, setManifestRouteId] = useState('');
    const [manifestDirection, setManifestDirection] = useState<'to_school' | 'from_school'>('to_school');
    const [sendParentSms, setSendParentSms] = useState(true);
    const [delayMessage, setDelayMessage] = useState('');
    const [showDelayBox, setShowDelayBox] = useState(false);
    const [busyTripId, setBusyTripId] = useState<string | null>(null);

    // Billing state
    const [billPeriod, setBillPeriod] = useState(() => new Date().toISOString().slice(0, 7));
    const [generatingBills, setGeneratingBills] = useState(false);
    const [payBill, setPayBill] = useState<IndependentBill | null>(null);
    const [payAmt, setPayAmt] = useState('');
    const [payMethod, setPayMethod] = useState('mpesa');
    const [payRef, setPayRef] = useState('');

    const flash = (type: 'ok' | 'err', text: string) => {
        setNotice({ type, text });
        window.setTimeout(() => setNotice(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const data = await independentTransportService.getMyOperatorData(currentUser.id);
            setOperator(data.operator);
            setVehicles(data.vehicles);
            setRoutes(data.routes);
            setSubscriptions(data.subscriptions);
            setBills(data.bills);
            if (data.operator) {
                const todayTrips = await independentTransportService.getTripsToday(data.operator.id).catch(() => []);
                setTrips(todayTrips);
                if (!manifestRouteId && data.routes[0]?.id) setManifestRouteId(data.routes[0].id);
                if (!sRouteId && data.routes[0]?.id) setSRouteId(data.routes[0].id);
            }
        } catch (err: any) {
            flash('err', err?.message || 'Failed to load Independent Transport Portal.');
        } finally {
            setLoading(false);
        }
    }, [currentUser.id]);

    useEffect(() => { loadAll(); }, [loadAll]);

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke';
    const parentSignupUrl = useMemo(() => (operator ? buildParentSignupUrl(origin, operator.slug) : ''), [origin, operator]);
    const qrUrl = useMemo(
        () => (parentSignupUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(parentSignupUrl)}` : ''),
        [parentSignupUrl]
    );

    const uniqueSchoolsCount = useMemo(() => {
        const set = new Set<string>();
        routes.forEach(r => r.schoolsServed.forEach(s => set.add(s.toLowerCase())));
        subscriptions.forEach(s => set.add(s.schoolName.toLowerCase()));
        return set.size;
    }, [routes, subscriptions]);

    const unpaidBalance = useMemo(
        () => bills.filter(b => b.status !== 'paid' && b.status !== 'waived').reduce((sum, b) => sum + Math.max(0, b.amount - b.amountPaid), 0),
        [bills]
    );

    const pendingCount = useMemo(() => subscriptions.filter(s => s.status === 'pending').length, [subscriptions]);

    const handleRegisterOperator = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!opBusinessName.trim() || !opPhone.trim()) return;
        setSavingOp(true);
        try {
            const op = await independentTransportService.registerOperator({
                userId: currentUser.id,
                businessName: opBusinessName.trim(),
                ownerName: currentUser.name,
                phoneNumber: opPhone.trim(),
                mpesaPhoneNumber: opMpesa.trim() || opPhone.trim(),
                email: currentUser.email,
                town: opTown.trim() || 'Nairobi',
                county: opCounty.trim() || undefined,
                ntsaPsvRef: opNtsa.trim() || undefined,
            });
            setOperator(op);
            flash('ok', 'Your independent transport portal is live! Add your vehicles & multi-school routes now.');
            setTab('routes');
        } catch (err: any) {
            flash('err', err?.message || 'Registration failed.');
        } finally {
            setSavingOp(false);
        }
    };

    const handleSaveVehicle = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !vPlate.trim()) return;
        try {
            await independentTransportService.saveVehicle({
                operatorId: operator.id,
                plateNumber: vPlate.trim(),
                model: vModel.trim() || undefined,
                capacity: Number(vCap) || 14,
                driverName: vDriverName.trim() || undefined,
                driverPhone: vDriverPhone.trim() || undefined,
                minderName: vMinderName.trim() || undefined,
                minderPhone: vMinderPhone.trim() || undefined,
            });
            setShowVehicleForm(false);
            setVPlate(''); setVModel(''); setVCap('14'); setVDriverName(''); setVDriverPhone(''); setVMinderName(''); setVMinderPhone('');
            flash('ok', 'Vehicle added to your fleet.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save vehicle.');
        }
    };

    const handleSaveRoute = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !rName.trim()) return;
        try {
            await independentTransportService.saveRoute({
                operatorId: operator.id,
                vehicleId: rVehicleId || undefined,
                routeName: rName.trim(),
                pickupZone: rZone.trim() || undefined,
                schoolsServed: rSchools,
                capacity: Number(rCap) || 14,
                monthlyFee: Number(rMonthly) || 0,
                termlyFee: Number(rTermly) || 0,
                oneWayPct: Number(rOneWayPct) || 60,
                morningDeparture: rMorning || undefined,
                eveningDeparture: rEvening || undefined,
                isOpenForSignup: true,
            });
            setShowRouteForm(false);
            setRName(''); setRZone(''); setRSchools(''); setRCap('14'); setRMonthly('5000'); setRTermly('14000');
            flash('ok', 'Multi-school route created! Parents can subscribe right away.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save route.');
        }
    };

    const handleSaveSubscription = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !sRouteId || !sName.trim() || !sSchool.trim() || !sParentName.trim() || !sParentPhone.trim()) return;
        try {
            const route = routes.find(r => r.id === sRouteId);
            const feeAmount = route ? calculateRouteFee(route, sPref, sCycle) : 0;
            await independentTransportService.saveSubscription({
                operatorId: operator.id,
                routeId: sRouteId,
                studentName: sName.trim(),
                schoolName: sSchool.trim(),
                gradeOrClass: sGrade.trim() || undefined,
                parentName: sParentName.trim(),
                parentPhone: sParentPhone.trim(),
                pickupLandmark: sLandmark.trim() || undefined,
                tripPreference: sPref,
                billingCycle: sCycle,
                feeAmount,
                status: 'active',
                source: 'manual',
            });
            setShowSubForm(false);
            setSName(''); setSSchool(''); setSGrade(''); setSParentName(''); setSParentPhone(''); setSLandmark('');
            flash('ok', 'Student subscribed to route (no school approval needed!).');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to subscribe student.');
        }
    };

    const handleLogTrip = async (sub: IndependentSubscription, eventType: IndependentTripEvent) => {
        if (!operator) return;
        setBusyTripId(sub.id);
        try {
            const route = routes.find(r => r.id === sub.routeId);
            const veh = vehicles.find(v => v.id === route?.vehicleId);
            let smsSent = false;
            if (sendParentSms && sub.parentPhone) {
                const msg = formatBoardingSms({
                    operatorName: operator.businessName,
                    studentName: sub.studentName,
                    schoolName: sub.schoolName,
                    plateNumber: veh?.plateNumber,
                    direction: manifestDirection,
                    eventType,
                });
                try {
                    const res = await apiService.sendSms(sub.parentPhone, msg, undefined, 1, currentUser.institutionId || 'SYSTEM');
                    smsSent = Boolean(res?.success);
                } catch {}
            }
            const logged = await independentTransportService.logTripEvent({
                operatorId: operator.id,
                routeId: sub.routeId,
                subscriptionId: sub.id,
                direction: manifestDirection,
                eventType,
                smsSent,
            });
            setTrips(prev => [logged, ...prev]);
            flash('ok', `${sub.studentName}: marked ${eventType.replace('_', ' ')}${smsSent ? ' & SMS sent to parent' : ''}.`);
        } catch (err: any) {
            flash('err', err?.message || 'Failed to log trip event.');
        } finally {
            setBusyTripId(null);
        }
    };

    const handleBroadcastDelay = async () => {
        if (!operator || !delayMessage.trim()) return;
        const targetSubs = subscriptions.filter(s => s.status === 'active' && (!manifestRouteId || s.routeId === manifestRouteId));
        if (targetSubs.length === 0) return;
        let sent = 0;
        for (const sub of targetSubs) {
            try {
                await apiService.sendSms(sub.parentPhone, `${operator.businessName} ALERT: ${delayMessage.trim()}`, undefined, 1, currentUser.institutionId || 'SYSTEM');
                sent += 1;
            } catch {}
        }
        setShowDelayBox(false);
        setDelayMessage('');
        flash('ok', `Delay / alert sent to ${sent} of ${targetSubs.length} parent(s).`);
    };

    const handleGenerateBills = async () => {
        if (!operator || !billPeriod.trim()) return;
        setGeneratingBills(true);
        try {
            const count = await independentTransportService.generateBills(operator.id, billPeriod.trim());
            flash('ok', `Generated ${count} new bill(s) for ${billPeriod}.`);
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to generate bills.');
        } finally {
            setGeneratingBills(false);
        }
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !payBill) return;
        try {
            await independentTransportService.recordBillPayment({
                id: payBill.id,
                operatorId: operator.id,
                amountPaid: Number(payAmt) || 0,
                paymentMethod: payMethod,
                paymentReference: payRef.trim() || undefined,
            });
            setPayBill(null); setPayAmt(''); setPayRef('');
            flash('ok', 'Payment recorded.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to record payment.');
        }
    };

    const sendFeeReminder = async (bill: IndependentBill) => {
        if (!operator || !bill.parentPhone) return;
        const due = Math.max(0, bill.amount - bill.amountPaid);
        const msg = `${operator.businessName}: Reminder for ${bill.studentName}'s transport fee (${bill.periodLabel}). Balance: ${fmt(due)}. Pay via M-Pesa to ${operator.mpesaPhoneNumber || operator.phoneNumber}.`;
        try {
            await apiService.sendSms(bill.parentPhone, msg, undefined, 1, currentUser.institutionId || 'SYSTEM');
            flash('ok', `Reminder sent to ${bill.parentPhone}.`);
        } catch {
            window.open(`https://wa.me/${bill.parentPhone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
        }
    };

    const copyLink = async () => {
        if (!parentSignupUrl) return;
        try {
            await navigator.clipboard.writeText(parentSignupUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt('Copy parent subscription link:', parentSignupUrl);
        }
    };

    const manifestStudents = useMemo(() => {
        return subscriptions
            .filter(s => s.status === 'active' && (!manifestRouteId || s.routeId === manifestRouteId))
            .filter(s => s.tripPreference === 'both' || s.tripPreference === manifestDirection)
            .sort((a, b) => a.stopOrder - b.stopOrder);
    }, [subscriptions, manifestRouteId, manifestDirection]);

    const getLatestTripStatus = (subId: string) =>
        trips.find(t => t.subscriptionId === subId && t.direction === manifestDirection) || null;

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
                <div className="w-9 h-9 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!operator) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 flex items-center justify-center">
                <div className="max-w-xl w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Bus className="w-7 h-7" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-900 dark:text-white">Independent Student Transport</h1>
                            <p className="text-xs text-slate-500">Register your multi-school routes &amp; subscribe students directly — no school approval needed.</p>
                        </div>
                    </div>
                    <form onSubmit={handleRegisterOperator} className="space-y-4">
                        <input required value={opBusinessName} onChange={e => setOpBusinessName(e.target.value)} placeholder="Shuttle / Transport Business Name *" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-indigo-500" />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input required value={opPhone} onChange={e => setOpPhone(e.target.value)} placeholder="Contact Phone (07XX...) *" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opMpesa} onChange={e => setOpMpesa(e.target.value)} placeholder="M-Pesa Pay Phone" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opTown} onChange={e => setOpTown(e.target.value)} placeholder="Town / Area (e.g. Syokimau)" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opCounty} onChange={e => setOpCounty(e.target.value)} placeholder="County (e.g. Machakos)" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                        </div>
                        <input value={opNtsa} onChange={e => setOpNtsa(e.target.value)} placeholder="NTSA / PSV Badge Ref (Optional)" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                        <button type="submit" disabled={savingOp} className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60">
                            {savingOp ? 'Activating Portal...' : 'Launch Independent Transport Portal'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        {onBack && (
                            <button onClick={onBack} className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                        )}
                        <div className="w-12 h-12 rounded-2xl bg-indigo-500 flex items-center justify-center shrink-0">
                            <Bus className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black tracking-tight">{operator.businessName}</h1>
                            <p className="text-xs text-slate-300">{operator.town}{operator.county ? `, ${operator.county}` : ''} • Independent Multi-School Operator</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button onClick={loadAll} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold">
                            <RefreshCw className="w-3.5 h-3.5" /> Refresh
                        </button>
                        {onLogout && (
                            <button onClick={onLogout} className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold">
                                Logout
                            </button>
                        )}
                    </div>
                </div>

                {notice && (
                    <div className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{notice.text}</span>
                    </div>
                )}

                {/* Tabs */}
                <div className="flex flex-wrap gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 w-fit">
                    {([
                        { id: 'overview', label: 'Overview & Link', icon: QrCode },
                        { id: 'routes', label: `Fleet & Routes (${routes.length})`, icon: MapPin },
                        { id: 'students', label: `Students (${subscriptions.length})${pendingCount ? ` • ${pendingCount} New` : ''}`, icon: Users },
                        { id: 'manifest', label: 'Daily Manifest', icon: Bus },
                        { id: 'billing', label: 'Billing', icon: CreditCard },
                    ] as const).map(t => {
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setTab(t.id)}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${tab === t.id ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                            >
                                <Icon className="w-3.5 h-3.5" /> {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* OVERVIEW */}
                {tab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase text-slate-400">Active Students</p>
                                <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{subscriptions.filter(s => s.status === 'active').length}</p>
                                <p className="text-xs text-amber-600 font-bold mt-1">{pendingCount} pending signup(s)</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase text-slate-400">Schools Served</p>
                                <p className="text-3xl font-black text-indigo-600 mt-1">{uniqueSchoolsCount}</p>
                                <p className="text-xs text-slate-500 mt-1">{routes.length} active route(s)</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase text-slate-400">Trips Logged Today</p>
                                <p className="text-3xl font-black text-emerald-600 mt-1">{trips.length}</p>
                                <p className="text-xs text-slate-500 mt-1">{vehicles.length} vehicle(s) registered</p>
                            </div>
                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                <p className="text-[10px] font-black uppercase text-slate-400">Unpaid Fees</p>
                                <p className="text-2xl font-black text-rose-600 mt-1">{fmt(unpaidBalance)}</p>
                                <p className="text-xs text-slate-500 mt-1">{bills.filter(b => b.status === 'unpaid' || b.status === 'partial').length} open bill(s)</p>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                            <div className="md:col-span-2 space-y-3">
                                <h3 className="text-base font-black text-slate-900 dark:text-white">Shareable Parent Self-Subscribe Link</h3>
                                <p className="text-xs text-slate-500 leading-relaxed">
                                    Send this link on WhatsApp to parents from <strong>any school</strong>. They choose a route, enter their child&apos;s school &amp; pickup landmark, and subscribe directly — zero school approval required.
                                </p>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input readOnly value={parentSignupUrl} className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs" />
                                    <button onClick={copyLink} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black uppercase">
                                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
                                    </button>
                                    <a href={`https://wa.me/?text=${encodeURIComponent(`Subscribe your child to ${operator.businessName} school transport here: ${parentSignupUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase">
                                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                    </a>
                                    <a href={parentSignupUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                </div>
                            </div>
                            {qrUrl && (
                                <div className="flex justify-center">
                                    <img src={qrUrl} alt="Parent Signup QR" className="w-40 h-40 rounded-2xl border-2 border-dashed border-indigo-400 p-2 bg-white shadow" />
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* FLEET & ROUTES */}
                {tab === 'routes' && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap justify-between items-center gap-3">
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Vehicles ({vehicles.length})</h3>
                            <button onClick={() => setShowVehicleForm(v => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase">
                                <Plus className="w-4 h-4" /> Add Vehicle
                            </button>
                        </div>

                        {showVehicleForm && (
                            <form onSubmit={handleSaveVehicle} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <input required value={vPlate} onChange={e => setVPlate(e.target.value)} placeholder="Plate No. (e.g. KCA 123A) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={vModel} onChange={e => setVModel(e.target.value)} placeholder="Model (e.g. Toyota Hiace)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input type="number" min="1" value={vCap} onChange={e => setVCap(e.target.value)} placeholder="Seat Capacity" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={vDriverName} onChange={e => setVDriverName(e.target.value)} placeholder="Driver Name" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={vDriverPhone} onChange={e => setVDriverPhone(e.target.value)} placeholder="Driver Phone" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={vMinderName} onChange={e => setVMinderName(e.target.value)} placeholder="Minder / Matron Name" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <div className="sm:col-span-3 flex justify-end gap-2">
                                    <button type="button" onClick={() => setShowVehicleForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                    <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Vehicle</button>
                                </div>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {vehicles.map(v => (
                                <div key={v.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex justify-between items-start gap-2">
                                    <div>
                                        <p className="font-mono font-black text-sm text-slate-900 dark:text-white">{v.plateNumber}</p>
                                        <p className="text-xs text-slate-500">{v.model || 'Van/Bus'} • {v.capacity} seats</p>
                                        {v.driverName && <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">Driver: {v.driverName} {v.driverPhone ? `(${v.driverPhone})` : ''}</p>}
                                    </div>
                                    <button onClick={() => independentTransportService.deleteVehicle(v.id, operator.id).then(loadAll)} className="text-rose-500 p-1 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                            <h3 className="text-base font-black text-slate-900 dark:text-white">Multi-School Routes ({routes.length})</h3>
                            <button onClick={() => setShowRouteForm(v => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                <Plus className="w-4 h-4" /> Add Route
                            </button>
                        </div>

                        {showRouteForm && (
                            <form onSubmit={handleSaveRoute} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <input required value={rName} onChange={e => setRName(e.target.value)} placeholder="Route Name (e.g. Syokimau → Schools) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={rZone} onChange={e => setRZone(e.target.value)} placeholder="Pickup Zone (e.g. Katani, Mlolongo)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <select value={rVehicleId} onChange={e => setRVehicleId(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="">-- Assign Vehicle (Optional) --</option>
                                    {vehicles.map(v => <option key={v.id} value={v.id}>{v.plateNumber} ({v.capacity} seats)</option>)}
                                </select>
                                <input required value={rSchools} onChange={e => setRSchools(e.target.value)} placeholder="Schools Served (comma-separated) *" className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input type="number" min="1" value={rCap} onChange={e => setRCap(e.target.value)} placeholder="Seat Capacity" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input type="number" min="0" value={rMonthly} onChange={e => setRMonthly(e.target.value)} placeholder="Monthly Fee (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input type="number" min="0" value={rTermly} onChange={e => setRTermly(e.target.value)} placeholder="Termly Fee (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input type="number" min="0" max="100" value={rOneWayPct} onChange={e => setROneWayPct(e.target.value)} placeholder="One-Way % (e.g. 60)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={rMorning} onChange={e => setRMorning(e.target.value)} placeholder="Morning Dep. (06:15)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={rEvening} onChange={e => setREvening(e.target.value)} placeholder="Evening Dep. (15:45)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                                    <button type="button" onClick={() => setShowRouteForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                    <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Route</button>
                                </div>
                            </form>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {routes.map(rt => {
                                const filled = subscriptions.filter(s => s.routeId === rt.id && (s.status === 'active' || s.status === 'pending')).length;
                                const remaining = computeSeatsRemaining(rt.capacity, filled);
                                return (
                                    <div key={rt.id} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                        <div className="flex justify-between items-start gap-2">
                                            <div>
                                                <h4 className="font-black text-base text-slate-900 dark:text-white">{rt.routeName}</h4>
                                                <p className="text-xs text-slate-500">{rt.pickupZone || 'All estates'} • {rt.morningDeparture || '—'} / {rt.eveningDeparture || '—'}</p>
                                            </div>
                                            <button onClick={() => independentTransportService.deleteRoute(rt.id, operator.id).then(loadAll)} className="text-rose-500 p-1 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {rt.schoolsServed.map(sc => (
                                                <span key={sc} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                                    <School className="w-3 h-3" /> {sc}
                                                </span>
                                            ))}
                                        </div>
                                        <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                                            <span className="font-bold text-emerald-600">{fmt(rt.monthlyFee)}/mo • {fmt(rt.termlyFee)}/term</span>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${remaining > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                                                {filled}/{rt.capacity} seats ({remaining} left)
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* STUDENTS / SUBSCRIBERS */}
                {tab === 'students' && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-3">
                            <select value={sFilterRoute} onChange={e => setSFilterRoute(e.target.value)} className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                                <option value="all">All Routes ({subscriptions.length})</option>
                                {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                            </select>
                            <button onClick={() => setShowSubForm(v => !v)} disabled={routes.length === 0} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-50 text-white text-xs font-black uppercase">
                                <Plus className="w-4 h-4" /> Subscribe Student
                            </button>
                        </div>

                        {showSubForm && (
                            <form onSubmit={handleSaveSubscription} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                <select required value={sRouteId} onChange={e => setSRouteId(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="">-- Select Route * --</option>
                                    {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                                </select>
                                <input required value={sName} onChange={e => setSName(e.target.value)} placeholder="Student Full Name *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input required value={sSchool} onChange={e => setSSchool(e.target.value)} placeholder="School Name (any school) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={sGrade} onChange={e => setSGrade(e.target.value)} placeholder="Grade / Class" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input required value={sParentName} onChange={e => setSParentName(e.target.value)} placeholder="Parent Name *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input required value={sParentPhone} onChange={e => setSParentPhone(e.target.value)} placeholder="Parent Phone (07XX...) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <input value={sLandmark} onChange={e => setSLandmark(e.target.value)} placeholder="Pickup Estate / Landmark" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <select value={sPref} onChange={e => setSPref(e.target.value as IndependentTripPreference)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="both">Both Ways (Morning + Evening)</option>
                                    <option value="to_school">Morning Only</option>
                                    <option value="from_school">Evening Only</option>
                                </select>
                                <select value={sCycle} onChange={e => setSCycle(e.target.value as IndependentBillingCycle)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="monthly">Monthly Billing</option>
                                    <option value="termly">Termly Billing</option>
                                </select>
                                <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                                    <button type="button" onClick={() => setShowSubForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                    <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Add Subscriber</button>
                                </div>
                            </form>
                        )}

                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                    <tr>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">School</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Route / Pickup</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Parent</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Fee</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {subscriptions.filter(s => sFilterRoute === 'all' || s.routeId === sFilterRoute).map(sub => {
                                        const rt = routes.find(r => r.id === sub.routeId);
                                        return (
                                            <tr key={sub.id}>
                                                <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">{sub.studentName} {sub.gradeOrClass ? <span className="text-slate-400 font-normal">({sub.gradeOrClass})</span> : null}</td>
                                                <td className="px-5 py-3"><span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">{sub.schoolName}</span></td>
                                                <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{rt?.routeName || '—'}<div className="text-[10px] text-slate-400">{sub.pickupLandmark || ''}</div></td>
                                                <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{sub.parentName}<div className="font-mono text-[10px] text-slate-400">{sub.parentPhone}</div></td>
                                                <td className="px-5 py-3 text-xs text-right font-black">{fmt(sub.feeAmount)}<div className="text-[9px] text-slate-400 uppercase">{sub.billingCycle} • {sub.tripPreference}</div></td>
                                                <td className="px-5 py-3 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${sub.status === 'active' ? 'bg-emerald-50 text-emerald-700' : sub.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{sub.status}</span>
                                                        {sub.status === 'pending' && (
                                                            <button onClick={() => independentTransportService.setSubscriptionStatus(sub.id, operator.id, 'active').then(loadAll)} className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">Activate</button>
                                                        )}
                                                        <button onClick={() => independentTransportService.deleteSubscription(sub.id, operator.id).then(loadAll)} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {subscriptions.length === 0 && (
                                        <tr><td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No students subscribed yet. Add manually or share your Parent Signup link!</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* DAILY MANIFEST */}
                {tab === 'manifest' && (
                    <div className="space-y-4">
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <select value={manifestRouteId} onChange={e => setManifestRouteId(e.target.value)} className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                    <option value="">All Routes</option>
                                    {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                                </select>
                                <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                                    <button onClick={() => setManifestDirection('to_school')} className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase ${manifestDirection === 'to_school' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow' : 'text-slate-500'}`}>Morning (To School)</button>
                                    <button onClick={() => setManifestDirection('from_school')} className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase ${manifestDirection === 'from_school' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow' : 'text-slate-500'}`}>Evening (Home)</button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                                    <input type="checkbox" checked={sendParentSms} onChange={e => setSendParentSms(e.target.checked)} className="rounded text-indigo-600" />
                                    Auto-SMS Parent
                                </label>
                                <button onClick={() => setShowDelayBox(v => !v)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-[10px] font-black uppercase">
                                    <AlertTriangle className="w-3.5 h-3.5" /> Delay Alert
                                </button>
                            </div>
                        </div>

                        {showDelayBox && (
                            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-4 rounded-2xl flex flex-col sm:flex-row gap-2">
                                <input value={delayMessage} onChange={e => setDelayMessage(e.target.value)} placeholder="e.g. Running 15 mins late due to Mombasa Rd traffic." className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold" />
                                <button onClick={handleBroadcastDelay} className="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black uppercase">Send to All Parents</button>
                            </div>
                        )}

                        <div className="space-y-2.5">
                            {manifestStudents.map(sub => {
                                const latest = getLatestTripStatus(sub.id);
                                return (
                                    <div key={sub.id} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-black text-sm text-slate-900 dark:text-white">{sub.studentName}</span>
                                                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">{sub.schoolName}</span>
                                                {latest && (
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${latest.eventType === 'dropped_off' ? 'bg-emerald-100 text-emerald-700' : latest.eventType === 'boarded' ? 'bg-sky-100 text-sky-700' : 'bg-rose-100 text-rose-700'}`}>
                                                        {latest.eventType.replace('_', ' ')} • {new Date(latest.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-0.5">{sub.pickupLandmark || 'Pickup point'} • Parent: {sub.parentName} ({sub.parentPhone})</p>
                                        </div>
                                        <div className="flex gap-1.5 shrink-0">
                                            <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'boarded')} className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black uppercase disabled:opacity-50">Boarded</button>
                                            <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'dropped_off')} className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase disabled:opacity-50">Dropped</button>
                                            <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'absent')} className="px-3 py-2 rounded-xl bg-rose-100 text-rose-700 hover:bg-rose-200 text-[10px] font-black uppercase disabled:opacity-50">Absent</button>
                                        </div>
                                    </div>
                                );
                            })}
                            {manifestStudents.length === 0 && (
                                <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center text-xs font-bold text-slate-400">No active students scheduled for this route &amp; direction.</div>
                            )}
                        </div>
                    </div>
                )}

                {/* BILLING */}
                {tab === 'billing' && (
                    <div className="space-y-4">
                        <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <input value={billPeriod} onChange={e => setBillPeriod(e.target.value)} placeholder="Period (e.g. 2027-01 or Term 1 2027)" className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                <button disabled={generatingBills} onClick={handleGenerateBills} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-50">
                                    {generatingBills ? 'Generating...' : 'Generate Bills'}
                                </button>
                            </div>
                            <span className="text-xs font-black text-rose-600">Outstanding: {fmt(unpaidBalance)}</span>
                        </div>

                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                    <tr>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Period</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Amount</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Paid</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                        <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {bills.map(b => (
                                        <tr key={b.id}>
                                            <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">{b.studentName || 'Student'}<div className="text-[10px] font-normal text-slate-400">{b.schoolName}</div></td>
                                            <td className="px-5 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">{b.periodLabel}</td>
                                            <td className="px-5 py-3 text-xs text-right font-bold">{fmt(b.amount)}</td>
                                            <td className="px-5 py-3 text-xs text-right font-black text-emerald-600">{fmt(b.amountPaid)}</td>
                                            <td className="px-5 py-3 text-center"><span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${b.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : b.status === 'partial' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{b.status}</span></td>
                                            <td className="px-5 py-3 text-right">
                                                {b.status !== 'paid' && (
                                                    <div className="flex justify-end gap-1.5">
                                                        <button onClick={() => { setPayBill(b); setPayAmt(String(Math.max(0, b.amount - b.amountPaid))); }} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[9px] font-black uppercase">Record Pay</button>
                                                        <button onClick={() => sendFeeReminder(b)} className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[9px] font-black uppercase">Remind</button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {bills.length === 0 && (
                                        <tr><td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No bills generated yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {payBill && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPayBill(null)}>
                    <form onSubmit={handleRecordPayment} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-2xl">
                        <div className="flex justify-between items-center">
                            <h3 className="font-black text-base">Record Payment</h3>
                            <button type="button" onClick={() => setPayBill(null)}><X className="w-4 h-4" /></button>
                        </div>
                        <p className="text-xs text-slate-500">{payBill.studentName} • {payBill.periodLabel} • Due: <strong>{fmt(Math.max(0, payBill.amount - payBill.amountPaid))}</strong></p>
                        <input required type="number" min="1" value={payAmt} onChange={e => setPayAmt(e.target.value)} placeholder="Amount Paid (KES)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                        <select value={payMethod} onChange={e => setPayMethod(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                            <option value="mpesa">M-Pesa</option>
                            <option value="cash">Cash</option>
                            <option value="bank">Bank Transfer</option>
                        </select>
                        <input value={payRef} onChange={e => setPayRef(e.target.value)} placeholder="M-Pesa / Receipt Ref" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                        <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase">Save Payment</button>
                    </form>
                </div>
            )}
        </div>
    );
};

export default IndependentTransportPortal;
