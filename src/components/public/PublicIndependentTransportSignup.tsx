import React, { useEffect, useMemo, useState } from 'react';
import { Bus, CheckCircle2, MapPin, School, ShieldCheck } from 'lucide-react';
import {
    independentTransportService,
    type IndependentOperator,
    type IndependentRoute
} from '../../services/independentTransportService';
import {
    calculateRouteFee,
    computeSeatsRemaining,
    type IndependentBillingCycle,
    type IndependentTripPreference
} from '../../utils/independentTransportUtils';

interface Props {
    operatorSlug: string;
    initialRouteId?: string;
}

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export const PublicIndependentTransportSignup: React.FC<Props> = ({ operatorSlug, initialRouteId }) => {
    const [operator, setOperator] = useState<IndependentOperator | null>(null);
    const [routes, setRoutes] = useState<IndependentRoute[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState<{ studentName: string; amount: number; routeName: string; status: string } | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const [routeId, setRouteId] = useState(initialRouteId || '');
    const [schoolChoice, setSchoolChoice] = useState('');
    const [customSchool, setCustomSchool] = useState('');
    const [studentName, setStudentName] = useState('');
    const [gradeOrClass, setGradeOrClass] = useState('');
    const [parentName, setParentName] = useState('');
    const [parentPhone, setParentPhone] = useState('');
    const [pickupLandmark, setPickupLandmark] = useState('');
    const [tripPreference, setTripPreference] = useState<IndependentTripPreference>('both');
    const [billingCycle, setBillingCycle] = useState<IndependentBillingCycle>('monthly');

    useEffect(() => {
        setLoading(true);
        independentTransportService.getPublicOperator(operatorSlug)
            .then(({ operator: op, routes: rts }) => {
                setOperator(op);
                setRoutes(rts);
                if (!routeId && rts[0]?.id) setRouteId(rts[0].id);
            })
            .catch(err => setError(err?.message || 'Could not load transporter details.'))
            .finally(() => setLoading(false));
    }, [operatorSlug]);

    const selectedRoute = useMemo(() => routes.find(r => r.id === routeId) || null, [routes, routeId]);
    const estimatedFee = useMemo(
        () => (selectedRoute ? calculateRouteFee(selectedRoute, tripPreference, billingCycle) : 0),
        [selectedRoute, tripPreference, billingCycle]
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const finalSchool = schoolChoice === '__other__' ? customSchool.trim() : (schoolChoice || customSchool.trim());
        if (!routeId || !finalSchool || !studentName.trim() || !parentName.trim() || !parentPhone.trim()) {
            setError('Please fill in all required fields including school name.');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const res = await independentTransportService.publicSubscribe({
                operatorSlug,
                routeId,
                studentName: studentName.trim(),
                schoolName: finalSchool,
                gradeOrClass: gradeOrClass.trim() || undefined,
                parentName: parentName.trim(),
                parentPhone: parentPhone.trim(),
                pickupLandmark: pickupLandmark.trim() || undefined,
                tripPreference,
                billingCycle,
                paymentMode: 'pay_later',
            });
            setSubmitted({
                studentName: res.subscription.studentName,
                amount: res.bill.amount,
                routeName: selectedRoute?.routeName || 'Selected Route',
                status: res.subscription.status,
            });
        } catch (err: any) {
            setError(err?.message || 'Subscription failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!operator) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
                <div className="bg-white rounded-3xl p-8 shadow max-w-md text-center space-y-2">
                    <Bus className="w-10 h-10 text-slate-300 mx-auto" />
                    <h2 className="text-lg font-black text-slate-900">Transporter Not Found</h2>
                    <p className="text-xs text-slate-500">{error || 'Please check the link shared by your transporter.'}</p>
                </div>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
                <div className="bg-white rounded-3xl p-8 shadow-xl max-w-md w-full text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <h2 className="text-xl font-black text-slate-900">Seat Reserved!</h2>
                    <p className="text-sm text-slate-600">
                        <strong>{submitted.studentName}</strong> is booked on <strong>{submitted.routeName}</strong> with <strong>{operator.businessName}</strong>.
                    </p>
                    <div className="p-4 rounded-2xl bg-slate-50 text-xs space-y-1">
                        <div className="flex justify-between"><span>Fee Amount</span><strong>{fmt(submitted.amount)}</strong></div>
                        <div className="flex justify-between"><span>M-Pesa / Contact</span><strong>{operator.phoneNumber}</strong></div>
                        <div className="flex justify-between"><span>Status</span><strong className="uppercase text-amber-600">{submitted.status}</strong></div>
                    </div>
                    <p className="text-xs text-slate-400">The transporter will confirm pickup time &amp; activate your child&apos;s boarding SMS alerts shortly.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 py-8 px-4">
            <div className="max-w-xl mx-auto space-y-6">
                <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 shadow-xl space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-wider">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Direct Parent Enrollment
                    </div>
                    <h1 className="text-2xl font-black">{operator.businessName}</h1>
                    <p className="text-xs text-slate-300 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" /> {operator.town}{operator.county ? `, ${operator.county}` : ''} • Call: {operator.phoneNumber}
                    </p>
                </div>

                {error && <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{error}</div>}

                <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 shadow-lg border border-slate-200 space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Choose Route *</label>
                        <select required value={routeId} onChange={e => { setRouteId(e.target.value); setSchoolChoice(''); }} className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-indigo-500">
                            <option value="">-- Select a Route --</option>
                            {routes.map(r => {
                                const left = computeSeatsRemaining(r.capacity, r.filledSeats || 0);
                                return <option key={r.id} value={r.id} disabled={left === 0}>{r.routeName} — {left > 0 ? `${left} seat(s) left` : 'FULL'}</option>;
                            })}
                        </select>
                        {selectedRoute?.schoolsServed?.length ? (
                            <div className="flex flex-wrap gap-1 pt-1">
                                {selectedRoute.schoolsServed.map(sc => (
                                    <span key={sc} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                        <School className="w-3 h-3" /> {sc}
                                    </span>
                                ))}
                            </div>
                        ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Trip Option</label>
                            <select value={tripPreference} onChange={e => setTripPreference(e.target.value as IndependentTripPreference)} className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border text-xs font-bold">
                                <option value="both">Both Ways</option>
                                <option value="to_school">Morning Only</option>
                                <option value="from_school">Evening Only</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Billing Cycle</label>
                            <select value={billingCycle} onChange={e => setBillingCycle(e.target.value as IndependentBillingCycle)} className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border text-xs font-bold">
                                <option value="monthly">Monthly</option>
                                <option value="termly">Termly</option>
                            </select>
                        </div>
                    </div>

                    {selectedRoute && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-800">Transport Fee ({billingCycle})</span>
                            <span className="text-lg font-black text-emerald-700">{fmt(estimatedFee)}</span>
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-400">Child&apos;s School *</label>
                        {selectedRoute?.schoolsServed?.length ? (
                            <select required value={schoolChoice} onChange={e => setSchoolChoice(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold">
                                <option value="">-- Select School --</option>
                                {selectedRoute.schoolsServed.map(sc => <option key={sc} value={sc}>{sc}</option>)}
                                <option value="__other__">Other School (type name)</option>
                            </select>
                        ) : null}
                        {(!selectedRoute?.schoolsServed?.length || schoolChoice === '__other__') && (
                            <input required value={customSchool} onChange={e => setCustomSchool(e.target.value)} placeholder="Type school name *" className="w-full mt-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input required value={studentName} onChange={e => setStudentName(e.target.value)} placeholder="Student Full Name *" className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />
                        <input value={gradeOrClass} onChange={e => setGradeOrClass(e.target.value)} placeholder="Grade / Class" className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />
                        <input required value={parentName} onChange={e => setParentName(e.target.value)} placeholder="Parent / Guardian Name *" className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />
                        <input required value={parentPhone} onChange={e => setParentPhone(e.target.value)} placeholder="Parent Phone (07XX...) *" className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />
                    </div>
                    <input value={pickupLandmark} onChange={e => setPickupLandmark(e.target.value)} placeholder="Pickup Estate / Gate / Landmark" className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />

                    <button type="submit" disabled={submitting || routes.length === 0} className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60">
                        {submitting ? 'Submitting...' : 'Reserve Seat & Subscribe Student'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default PublicIndependentTransportSignup;
