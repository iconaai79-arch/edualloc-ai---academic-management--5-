import React, { useEffect, useMemo, useState } from 'react';
import { Bus, CheckCircle2, Loader2, MapPin, Save, School, Search, ShieldCheck } from 'lucide-react';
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
    const [dropoffLandmark, setDropoffLandmark] = useState('');
    const [tripPreference, setTripPreference] = useState<IndependentTripPreference>('both');
    const [billingCycle, setBillingCycle] = useState<IndependentBillingCycle>('monthly');

    // Mode toggle: enroll new child vs update existing child's pickup/drop-off
    const [mode, setMode] = useState<'enroll' | 'update_stops'>('enroll');
    const [lookupPhone, setLookupPhone] = useState('');
    const [lookupBusy, setLookupBusy] = useState(false);
    const [lookupSearched, setLookupSearched] = useState(false);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [foundSubs, setFoundSubs] = useState<Array<{
        id: string;
        routeId: string;
        routeName?: string | null;
        studentName: string;
        schoolName: string;
        gradeOrClass?: string | null;
        pickupLandmark?: string | null;
        dropoffLandmark?: string | null;
        tripPreference: IndependentTripPreference;
        status: string;
    }>>([]);
    const [stopDrafts, setStopDrafts] = useState<Record<string, { pickup: string; dropoff: string }>>({});
    const [savingStopId, setSavingStopId] = useState<string | null>(null);
    const [savedStopMsg, setSavedStopMsg] = useState<Record<string, string>>({});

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
                dropoffLandmark: dropoffLandmark.trim() || undefined,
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

    const handleLookupStops = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!lookupPhone.trim()) {
            setLookupError('Please enter the parent phone number used during registration.');
            return;
        }
        setLookupBusy(true);
        setLookupError(null);
        setSavedStopMsg({});
        try {
            const list = await independentTransportService.lookupParentSubscriptions(operatorSlug, lookupPhone.trim());
            setFoundSubs(list);
            setLookupSearched(true);
            const drafts: Record<string, { pickup: string; dropoff: string }> = {};
            list.forEach(s => {
                drafts[s.id] = {
                    pickup: s.pickupLandmark || '',
                    dropoff: s.dropoffLandmark || '',
                };
            });
            setStopDrafts(drafts);
        } catch (err: any) {
            setLookupError(err?.message || 'Could not look up your child records. Please check the phone number.');
            setFoundSubs([]);
            setLookupSearched(true);
        } finally {
            setLookupBusy(false);
        }
    };

    const handleSaveParentStops = async (subId: string) => {
        const draft = stopDrafts[subId];
        if (!draft) return;
        setSavingStopId(subId);
        setLookupError(null);
        setSavedStopMsg(prev => ({ ...prev, [subId]: '' }));
        try {
            const updated = await independentTransportService.updateParentStops({
                operatorSlug,
                subscriptionId: subId,
                parentPhone: lookupPhone.trim(),
                pickupLandmark: draft.pickup.trim(),
                dropoffLandmark: draft.dropoff.trim(),
            });
            setFoundSubs(prev => prev.map(s => (s.id === subId ? updated : s)));
            setStopDrafts(prev => ({
                ...prev,
                [subId]: {
                    pickup: updated.pickupLandmark || '',
                    dropoff: updated.dropoffLandmark || '',
                },
            }));
            setSavedStopMsg(prev => ({ ...prev, [subId]: 'Pickup & drop-off updated!' }));
        } catch (err: any) {
            setLookupError(err?.message || 'Failed to save changes. Please try again.');
        } finally {
            setSavingStopId(null);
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

                {/* Action Switcher */}
                <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-2 gap-1.5">
                    <button
                        type="button"
                        onClick={() => { setMode('enroll'); setError(null); }}
                        className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${mode === 'enroll' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                    >
                        Enroll Child
                    </button>
                    <button
                        type="button"
                        onClick={() => { setMode('update_stops'); setLookupError(null); }}
                        className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${mode === 'update_stops' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}`}
                    >
                        Update Pickup / Drop-off
                    </button>
                </div>

                {mode === 'enroll' && (
                    <>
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
                    <input value={dropoffLandmark} onChange={e => setDropoffLandmark(e.target.value)} placeholder="Drop-off Estate / Gate / Landmark (optional)" className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold" />

                    <button type="submit" disabled={submitting || routes.length === 0} className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60">
                        {submitting ? 'Submitting...' : 'Reserve Seat & Subscribe Student'}
                    </button>
                </form>
                    </>
                )}

                {mode === 'update_stops' && (
                    <div className="space-y-4">
                        <form onSubmit={handleLookupStops} className="bg-white rounded-3xl p-6 shadow-lg border border-slate-200 space-y-3">
                            <div>
                                <h2 className="text-sm font-black text-slate-900">Update Pickup &amp; Drop-off Points</h2>
                                <p className="text-xs text-slate-500 mt-0.5">Enter the parent phone number registered with {operator.businessName} to find your child and update pickup or optional drop-off landmarks.</p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    required
                                    value={lookupPhone}
                                    onChange={e => setLookupPhone(e.target.value)}
                                    placeholder="Registered Parent Phone (e.g. 0712345678)"
                                    className="flex-1 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-indigo-500"
                                />
                                <button
                                    type="submit"
                                    disabled={lookupBusy}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60"
                                >
                                    {lookupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                                    Find Child
                                </button>
                            </div>
                        </form>

                        {lookupError && (
                            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                                {lookupError}
                            </div>
                        )}

                        {lookupSearched && !lookupBusy && foundSubs.length === 0 && !lookupError && (
                            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-1">
                                <Bus className="w-8 h-8 text-slate-300 mx-auto" />
                                <p className="text-sm font-black text-slate-800">No active student found</p>
                                <p className="text-xs text-slate-500">Double-check the phone number or call {operator.phoneNumber} for assistance.</p>
                            </div>
                        )}

                        {foundSubs.map(sub => {
                            const draft = stopDrafts[sub.id] || { pickup: sub.pickupLandmark || '', dropoff: sub.dropoffLandmark || '' };
                            const isSaving = savingStopId === sub.id;
                            return (
                                <div key={sub.id} className="bg-white rounded-3xl p-5 shadow-lg border border-slate-200 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-black text-slate-900">
                                                {sub.studentName}
                                                {sub.gradeOrClass ? <span className="text-xs text-slate-400 font-bold"> ({sub.gradeOrClass})</span> : null}
                                            </h3>
                                            <p className="text-xs text-slate-500">
                                                {sub.schoolName}{sub.routeName ? ` • ${sub.routeName}` : ''}
                                            </p>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${sub.status === 'active' ? 'bg-emerald-50 text-emerald-700' : sub.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                            {sub.status}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pickup Point / Landmark</span>
                                            <input
                                                value={draft.pickup}
                                                onChange={e => setStopDrafts(prev => ({
                                                    ...prev,
                                                    [sub.id]: { ...draft, pickup: e.target.value },
                                                }))}
                                                placeholder="Estate / Gate / Stage"
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-indigo-500"
                                            />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Drop-off Point (Optional)</span>
                                            <input
                                                value={draft.dropoff}
                                                onChange={e => setStopDrafts(prev => ({
                                                    ...prev,
                                                    [sub.id]: { ...draft, dropoff: e.target.value },
                                                }))}
                                                placeholder="Drop-off Estate / Landmark (optional)"
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-indigo-500"
                                            />
                                        </label>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        {savedStopMsg[sub.id] ? (
                                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                                <CheckCircle2 className="w-4 h-4" /> {savedStopMsg[sub.id]}
                                            </span>
                                        ) : <span className="text-[11px] text-slate-400">Leave drop-off blank if same as pickup.</span>}
                                        <button
                                            type="button"
                                            disabled={isSaving}
                                            onClick={() => handleSaveParentStops(sub.id)}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60"
                                        >
                                            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                            Save Stops
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PublicIndependentTransportSignup;
