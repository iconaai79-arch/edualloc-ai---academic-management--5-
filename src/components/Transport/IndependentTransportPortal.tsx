import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle, ArrowLeft, BarChart3, Bus, Check, CheckCircle2, Copy, CreditCard, Crown,
    Download, ExternalLink, FileSpreadsheet, LayoutDashboard, LogOut, MapPin, Menu, MessageCircle,
    Pencil, Plus, Printer, QrCode, Receipt, RefreshCw, School, Settings, Trash2, UserCheck, Users, Wallet, X
} from 'lucide-react';
import { IndependentStudentsImportModal } from './IndependentStudentsImportModal';
import { IndependentBillingPanel } from './IndependentBillingPanel';
import { IndependentBalancesPanel } from './IndependentBalancesPanel';
import { IndependentSubscriptionPanel } from './IndependentSubscriptionPanel';
import { TransportBulkSmsPanel } from '../TransportBulkSmsPanel';
import {
    independentTransportService,
    type IndependentBill,
    type IndependentDriver,
    type IndependentExpense,
    type IndependentExpenseCategory,
    type IndependentOperator,
    type IndependentPayment,
    type IndependentRoute,
    type IndependentSchool,
    type IndependentSmsPricing,
    type IndependentSubscription,
    type IndependentSubscriptionInfo,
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

type PortalTab =
    | 'subscription'
    | 'overview'
    | 'manifest'
    | 'routes'
    | 'schools'
    | 'vehicles'
    | 'drivers'
    | 'students'
    | 'comms'
    | 'billing'
    | 'balances'
    | 'expenses'
    | 'reports'
    | 'settings';

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const EXPENSE_CATEGORIES: { value: IndependentExpenseCategory; label: string; color: string }[] = [
    { value: 'fuel', label: 'Fuel', color: 'bg-amber-500' },
    { value: 'maintenance', label: 'Maintenance / Repairs', color: 'bg-rose-500' },
    { value: 'wages', label: 'Driver & Minder Wages', color: 'bg-indigo-500' },
    { value: 'parking', label: 'Parking / Stage Fees', color: 'bg-sky-500' },
    { value: 'insurance', label: 'Insurance', color: 'bg-violet-500' },
    { value: 'ntsa', label: 'NTSA / Inspection / PSV', color: 'bg-teal-500' },
    { value: 'other', label: 'Other Expenses', color: 'bg-slate-500' },
];

const isExpiringSoon = (dateStr?: string | null) => {
    if (!dateStr) return false;
    const diffDays = (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays <= 30;
};

export const IndependentTransportPortal: React.FC<Props> = ({ currentUser, onBack, onLogout }) => {
    const [operator, setOperator] = useState<IndependentOperator | null>(null);
    const [smsPricing, setSmsPricing] = useState<IndependentSmsPricing | null>(null);
    const [subscriptionInfo, setSubscriptionInfo] = useState<IndependentSubscriptionInfo | null>(null);
    const [vehicles, setVehicles] = useState<IndependentVehicle[]>([]);
    const [drivers, setDrivers] = useState<IndependentDriver[]>([]);
    const [routes, setRoutes] = useState<IndependentRoute[]>([]);
    const [schools, setSchools] = useState<IndependentSchool[]>([]);
    const [subscriptions, setSubscriptions] = useState<IndependentSubscription[]>([]);
    const [bills, setBills] = useState<IndependentBill[]>([]);
    const [payments, setPayments] = useState<IndependentPayment[]>([]);
    const [expenses, setExpenses] = useState<IndependentExpense[]>([]);
    const [trips, setTrips] = useState<IndependentTripLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<PortalTab>('overview');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [copied, setCopied] = useState(false);

    // Operator profile / onboarding form
    const [opBusinessName, setOpBusinessName] = useState('');
    const [opPhone, setOpPhone] = useState(currentUser.phoneNumber || '');
    const [opMpesa, setOpMpesa] = useState(currentUser.phoneNumber || '');
    const [opEmail, setOpEmail] = useState(currentUser.email || '');
    const [opTown, setOpTown] = useState('Nairobi');
    const [opCounty, setOpCounty] = useState('Nairobi');
    const [opNtsa, setOpNtsa] = useState('');
    const [savingOp, setSavingOp] = useState(false);

    // Vehicle form
    const [showVehicleForm, setShowVehicleForm] = useState(false);
    const [editVehicleId, setEditVehicleId] = useState<string | null>(null);
    const [vPlate, setVPlate] = useState('');
    const [vModel, setVModel] = useState('');
    const [vCap, setVCap] = useState('14');
    const [vDriverName, setVDriverName] = useState('');
    const [vDriverPhone, setVDriverPhone] = useState('');
    const [vMinderName, setVMinderName] = useState('');
    const [vMinderPhone, setVMinderPhone] = useState('');
    const [vInsExp, setVInsExp] = useState('');
    const [vNtsaExp, setVNtsaExp] = useState('');
    const [vStatus, setVStatus] = useState<'active' | 'maintenance' | 'inactive'>('active');

    // Driver form
    const [showDriverForm, setShowDriverForm] = useState(false);
    const [editDriverId, setEditDriverId] = useState<string | null>(null);
    const [dName, setDName] = useState('');
    const [dRole, setDRole] = useState<'driver' | 'minder' | 'mechanic'>('driver');
    const [dPhone, setDPhone] = useState('');
    const [dNatId, setDNatId] = useState('');
    const [dLicense, setDLicense] = useState('');
    const [dLicenseExp, setDLicenseExp] = useState('');
    const [dPsv, setDPsv] = useState('');
    const [dVehicleId, setDVehicleId] = useState('');
    const [dSalary, setDSalary] = useState('');
    const [dStatus, setDStatus] = useState<'active' | 'inactive' | 'on_leave'>('active');

    // Route form
    const [showRouteForm, setShowRouteForm] = useState(false);
    const [editRouteId, setEditRouteId] = useState<string | null>(null);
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
    const [editSubId, setEditSubId] = useState<string | null>(null);
    const [showImportModal, setShowImportModal] = useState(false);
    const [sRouteId, setSRouteId] = useState('');
    const [sName, setSName] = useState('');
    const [sSchool, setSSchool] = useState('');
    const [sGrade, setSGrade] = useState('');
    const [sParentName, setSParentName] = useState('');
    const [sParentPhone, setSParentPhone] = useState('');
    const [sParentEmail, setSParentEmail] = useState('');
    const [sLandmark, setSLandmark] = useState('');
    const [sDropoff, setSDropoff] = useState('');
    const [sStopOrder, setSStopOrder] = useState('1');
    const [sPref, setSPref] = useState<IndependentTripPreference>('both');
    const [sCycle, setSCycle] = useState<IndependentBillingCycle>('monthly');
    const [sFeeAmount, setSFeeAmount] = useState('');
    const [sStatus, setSStatus] = useState<IndependentSubscription['status']>('active');
    const [sSchoolInstId, setSSchoolInstId] = useState<string | null>(null);
    const [sSource, setSSource] = useState<string>('manual');
    const [sSaving, setSSaving] = useState(false);
    const [sFilterRoute, setSFilterRoute] = useState('all');
    const [sFilterSchool, setSFilterSchool] = useState('all');

    // Schools directory & merge form
    const [showSchoolForm, setShowSchoolForm] = useState(false);
    const [editSchoolId, setEditSchoolId] = useState<string | null>(null);
    const [schName, setSchName] = useState('');
    const [schTown, setSchTown] = useState('');
    const [schGate, setSchGate] = useState('');
    const [schMorning, setSchMorning] = useState('07:15');
    const [schEvening, setSchEvening] = useState('15:45');
    const [schCoordName, setSchCoordName] = useState('');
    const [schCoordPhone, setSchCoordPhone] = useState('');
    const [schStatus, setSchStatus] = useState<'active' | 'inactive'>('active');
    const [schNotes, setSchNotes] = useState('');
    const [schSaving, setSchSaving] = useState(false);
    const [schSearch, setSchSearch] = useState('');
    const [showMergeSchools, setShowMergeSchools] = useState(false);
    const [mergeSourceNames, setMergeSourceNames] = useState<string[]>([]);
    const [mergeTargetName, setMergeTargetName] = useState('');
    const [schSyncing, setSchSyncing] = useState(false);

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

    // Expense form
    const [showExpForm, setShowExpForm] = useState(false);
    const [eCategory, setECategory] = useState<IndependentExpenseCategory>('fuel');
    const [eDesc, setEDesc] = useState('');
    const [eAmount, setEAmount] = useState('');
    const [eDate, setEDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [eVehicleId, setEVehicleId] = useState('');
    const [ePaidVia, setEPaidVia] = useState('mpesa');
    const [eRef, setERef] = useState('');
    const [eFilterCat, setEFilterCat] = useState('all');

    // Reports filter
    const [reportMonth, setReportMonth] = useState('all');

    const flash = (type: 'ok' | 'err', text: string) => {
        setNotice({ type, text });
        window.setTimeout(() => setNotice(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const data = await independentTransportService.getMyOperatorData(currentUser.id, currentUser.institutionId);
            setOperator(data.operator);
            setSmsPricing(data.smsPricing || null);
            setSubscriptionInfo(data.subscriptionInfo || null);
            setVehicles(data.vehicles);
            setDrivers(data.drivers || []);
            setRoutes(data.routes);
            setSchools(data.schools || []);
            setSubscriptions(data.subscriptions);
            setBills(data.bills);
            setPayments(data.payments || []);
            setExpenses(data.expenses || []);
            if (data.operator) {
                setOpBusinessName(data.operator.businessName);
                setOpPhone(data.operator.phoneNumber);
                setOpMpesa(data.operator.mpesaPhoneNumber || data.operator.phoneNumber);
                setOpEmail(data.operator.email || currentUser.email || '');
                setOpTown(data.operator.town || 'Nairobi');
                setOpCounty(data.operator.county || '');
                setOpNtsa(data.operator.ntsaPsvRef || '');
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
    }, [currentUser.id, currentUser.email]);

    useEffect(() => { loadAll(); }, [loadAll]);

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.eduai.co.ke';
    const parentSignupUrl = useMemo(() => (operator ? buildParentSignupUrl(origin, operator.slug) : ''), [origin, operator]);
    const qrUrl = useMemo(
        () => (parentSignupUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(parentSignupUrl)}` : ''),
        [parentSignupUrl]
    );

    const uniqueSchools = useMemo(() => {
        const map = new Map<string, string>();
        schools.forEach(sc => map.set(sc.schoolName.toLowerCase(), sc.schoolName));
        routes.forEach(r => r.schoolsServed.forEach(s => map.set(s.toLowerCase(), s)));
        subscriptions.forEach(s => map.set(s.schoolName.toLowerCase(), s.schoolName));
        return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
    }, [schools, routes, subscriptions]);

    const totalBilled = useMemo(() => bills.reduce((sum, b) => sum + Number(b.amount || 0), 0), [bills]);
    const totalCollected = useMemo(() => bills.reduce((sum, b) => sum + Number(b.amountPaid || 0), 0), [bills]);
    const unpaidBalance = useMemo(
        () => bills.filter(b => b.status !== 'paid' && b.status !== 'waived').reduce((sum, b) => sum + Math.max(0, b.amount - b.amountPaid), 0),
        [bills]
    );
    const totalExpenses = useMemo(() => expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0), [expenses]);
    const pendingCount = useMemo(() => subscriptions.filter(s => s.status === 'pending').length, [subscriptions]);

    // Reports data
    const reportStats = useMemo(() => {
        const matchPeriod = (dateStr?: string | null) =>
            reportMonth === 'all' || String(dateStr || '').startsWith(reportMonth);

        const rBills = bills.filter(b => matchPeriod(b.periodLabel) || matchPeriod(b.createdAt));
        const rExp = expenses.filter(e => matchPeriod(e.expenseDate));

        const billed = rBills.reduce((s, b) => s + Number(b.amount || 0), 0);
        const collected = rBills.reduce((s, b) => s + Number(b.amountPaid || 0), 0);
        const outstanding = Math.max(0, billed - collected);
        const expTotal = rExp.reduce((s, e) => s + Number(e.amount || 0), 0);
        const netProfit = collected - expTotal;
        const collectionRate = billed > 0 ? (collected / billed) * 100 : 0;

        const byCategory = new Map<string, number>();
        rExp.forEach(e => byCategory.set(e.category, (byCategory.get(e.category) || 0) + Number(e.amount || 0)));

        const byRoute = new Map<string, { name: string; students: number; billed: number; collected: number }>();
        routes.forEach(r => byRoute.set(r.id, { name: r.routeName, students: 0, billed: 0, collected: 0 }));
        subscriptions.forEach(sub => {
            const cur = byRoute.get(sub.routeId);
            if (cur && sub.status === 'active') cur.students += 1;
        });
        rBills.forEach(b => {
            if (!b.routeId) return;
            const cur = byRoute.get(b.routeId);
            if (cur) {
                cur.billed += Number(b.amount || 0);
                cur.collected += Number(b.amountPaid || 0);
            }
        });

        const bySchool = new Map<string, { name: string; students: number; billed: number; collected: number }>();
        subscriptions.forEach(sub => {
            const key = sub.schoolName.toLowerCase();
            const cur = bySchool.get(key) || { name: sub.schoolName, students: 0, billed: 0, collected: 0 };
            if (sub.status === 'active') cur.students += 1;
            bySchool.set(key, cur);
        });
        rBills.forEach(b => {
            const key = String(b.schoolName || 'Other').toLowerCase();
            const cur = bySchool.get(key) || { name: b.schoolName || 'Other', students: 0, billed: 0, collected: 0 };
            cur.billed += Number(b.amount || 0);
            cur.collected += Number(b.amountPaid || 0);
            bySchool.set(key, cur);
        });

        return {
            billed,
            collected,
            outstanding,
            expTotal,
            netProfit,
            collectionRate,
            byCategory: Array.from(byCategory.entries()).map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount),
            byRoute: Array.from(byRoute.values()).sort((a, b) => b.collected - a.collected),
            bySchool: Array.from(bySchool.values()).sort((a, b) => b.students - a.students || b.collected - a.collected),
        };
    }, [bills, expenses, routes, subscriptions, reportMonth]);

    const handleRegisterOrSaveOperator = async (e: React.FormEvent) => {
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
                email: opEmail.trim() || currentUser.email,
                town: opTown.trim() || 'Nairobi',
                county: opCounty.trim() || undefined,
                ntsaPsvRef: opNtsa.trim() || undefined,
            });
            const wasNew = !operator;
            setOperator(op);
            flash('ok', wasNew ? 'Portal launched! Add your fleet, drivers, and multi-school routes.' : 'Profile updated!');
            if (wasNew) setTab('routes');
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save operator profile.');
        } finally {
            setSavingOp(false);
        }
    };

    const handleSaveVehicle = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !vPlate.trim()) return;
        try {
            await independentTransportService.saveVehicle({
                id: editVehicleId || undefined,
                operatorId: operator.id,
                plateNumber: vPlate.trim(),
                model: vModel.trim() || undefined,
                capacity: Number(vCap) || 14,
                driverName: vDriverName.trim() || undefined,
                driverPhone: vDriverPhone.trim() || undefined,
                minderName: vMinderName.trim() || undefined,
                minderPhone: vMinderPhone.trim() || undefined,
                insuranceExpiry: vInsExp || null,
                ntsaExpiry: vNtsaExp || null,
                status: vStatus,
            });
            setShowVehicleForm(false); setEditVehicleId(null);
            setVPlate(''); setVModel(''); setVCap('14'); setVDriverName(''); setVDriverPhone(''); setVMinderName(''); setVMinderPhone(''); setVInsExp(''); setVNtsaExp(''); setVStatus('active');
            flash('ok', editVehicleId ? 'Vehicle updated.' : 'Vehicle added to your fleet.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save vehicle.');
        }
    };

    const handleSaveDriver = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !dName.trim() || !dPhone.trim()) return;
        try {
            await independentTransportService.saveDriver({
                id: editDriverId || undefined,
                operatorId: operator.id,
                fullName: dName.trim(),
                role: dRole,
                phoneNumber: dPhone.trim(),
                nationalId: dNatId.trim() || null,
                licenseNumber: dLicense.trim() || null,
                licenseExpiry: dLicenseExp || null,
                psvBadgeRef: dPsv.trim() || null,
                assignedVehicleId: dVehicleId || null,
                monthlySalary: Number(dSalary) || 0,
                status: dStatus,
            });
            setShowDriverForm(false); setEditDriverId(null);
            setDName(''); setDRole('driver'); setDPhone(''); setDNatId(''); setDLicense(''); setDLicenseExp(''); setDPsv(''); setDVehicleId(''); setDSalary(''); setDStatus('active');
            flash('ok', editDriverId ? 'Staff member updated.' : 'Driver/Minder added.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save driver.');
        }
    };

    const handleSaveRoute = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !rName.trim()) return;
        try {
            await independentTransportService.saveRoute({
                id: editRouteId || undefined,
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
            setShowRouteForm(false); setEditRouteId(null);
            setRName(''); setRVehicleId(''); setRZone(''); setRSchools(''); setRCap('14'); setRMonthly('5000'); setRTermly('14000');
            flash('ok', editRouteId ? 'Route updated.' : 'Multi-school route created!');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save route.');
        }
    };

    const resetSubForm = () => {
        setEditSubId(null);
        setSRouteId(routes[0]?.id || '');
        setSName('');
        setSSchool('');
        setSGrade('');
        setSParentName('');
        setSParentPhone('');
        setSParentEmail('');
        setSLandmark('');
        setSDropoff('');
        setSStopOrder('1');
        setSPref('both');
        setSCycle('monthly');
        setSFeeAmount('');
        setSStatus('active');
        setSSchoolInstId(null);
        setSSource('manual');
    };

    const openEditSubscription = (sub: IndependentSubscription) => {
        setEditSubId(sub.id);
        setSRouteId(sub.routeId);
        setSName(sub.studentName || '');
        setSSchool(sub.schoolName || '');
        setSGrade(sub.gradeOrClass || '');
        setSParentName(sub.parentName || '');
        setSParentPhone(sub.parentPhone || '');
        setSParentEmail(sub.parentEmail || '');
        setSLandmark(sub.pickupLandmark || '');
        setSDropoff(sub.dropoffLandmark || '');
        setSStopOrder(String(sub.stopOrder || 1));
        setSPref(sub.tripPreference || 'both');
        setSCycle(sub.billingCycle || 'monthly');
        setSFeeAmount(sub.feeAmount != null ? String(sub.feeAmount) : '');
        setSStatus(sub.status || 'active');
        setSSchoolInstId(sub.schoolInstitutionId || null);
        setSSource(sub.source || 'manual');
        setShowSubForm(true);
        if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const handleSaveSubscription = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !sRouteId || !sName.trim() || !sSchool.trim() || !sParentName.trim() || !sParentPhone.trim()) return;
        setSSaving(true);
        try {
            const route = routes.find(r => r.id === sRouteId);
            const parsedFee = Number(sFeeAmount);
            const feeAmount = Number.isFinite(parsedFee) && parsedFee > 0
                ? parsedFee
                : (route ? calculateRouteFee(route, sPref, sCycle) : 0);
            const parsedStopOrder = Math.max(1, Number(sStopOrder) || 1);
            await independentTransportService.saveSubscription({
                id: editSubId || undefined,
                operatorId: operator.id,
                routeId: sRouteId,
                studentName: sName.trim(),
                schoolName: sSchool.trim(),
                schoolInstitutionId: sSchoolInstId,
                gradeOrClass: sGrade.trim() || undefined,
                parentName: sParentName.trim(),
                parentPhone: sParentPhone.trim(),
                parentEmail: sParentEmail.trim() || undefined,
                pickupLandmark: sLandmark.trim() || null,
                dropoffLandmark: sDropoff.trim() || null,
                stopOrder: parsedStopOrder,
                tripPreference: sPref,
                billingCycle: sCycle,
                feeAmount,
                status: sStatus,
                source: sSource || 'manual',
            });
            setShowSubForm(false);
            const wasEdit = Boolean(editSubId);
            resetSubForm();
            flash('ok', wasEdit ? 'Student details updated.' : 'Student subscribed to route.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || (editSubId ? 'Failed to update student.' : 'Failed to subscribe student.'));
        } finally {
            setSSaving(false);
        }
    };

    const resetSchoolForm = () => {
        setEditSchoolId(null);
        setSchName('');
        setSchTown('');
        setSchGate('');
        setSchMorning('07:15');
        setSchEvening('15:45');
        setSchCoordName('');
        setSchCoordPhone('');
        setSchStatus('active');
        setSchNotes('');
    };

    const openEditSchool = (sc: IndependentSchool) => {
        setEditSchoolId(sc.id);
        setSchName(sc.schoolName || '');
        setSchTown(sc.town || '');
        setSchGate(sc.gateLandmark || '');
        setSchMorning(sc.morningArrival || '');
        setSchEvening(sc.eveningPickup || '');
        setSchCoordName(sc.coordinatorName || '');
        setSchCoordPhone(sc.coordinatorPhone || '');
        setSchStatus(sc.status || 'active');
        setSchNotes(sc.notes || '');
        setShowSchoolForm(true);
    };

    const handleSaveSchool = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !schName.trim()) return;
        setSchSaving(true);
        try {
            await independentTransportService.saveSchool({
                id: editSchoolId || undefined,
                operatorId: operator.id,
                schoolName: schName.trim(),
                town: schTown.trim() || null,
                gateLandmark: schGate.trim() || null,
                morningArrival: schMorning.trim() || null,
                eveningPickup: schEvening.trim() || null,
                coordinatorName: schCoordName.trim() || null,
                coordinatorPhone: schCoordPhone.trim() || null,
                status: schStatus,
                notes: schNotes.trim() || null,
            });
            setShowSchoolForm(false);
            const wasEdit = Boolean(editSchoolId);
            resetSchoolForm();
            flash('ok', wasEdit ? 'School updated across directory, students & routes.' : 'School added to directory.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to save school.');
        } finally {
            setSchSaving(false);
        }
    };

    const handleSyncSchools = async () => {
        if (!operator) return;
        setSchSyncing(true);
        try {
            const res = await independentTransportService.syncSchoolsFromRecords(operator.id);
            flash('ok', res.addedCount > 0 ? `Imported ${res.addedCount} school(s) from routes & students.` : 'All schools are already in your directory.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to sync schools.');
        } finally {
            setSchSyncing(false);
        }
    };

    const handleMergeSchools = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || mergeSourceNames.length === 0 || !mergeTargetName.trim()) return;
        setSchSaving(true);
        try {
            const res = await independentTransportService.mergeSchools({
                operatorId: operator.id,
                sourceNames: mergeSourceNames,
                targetSchoolName: mergeTargetName.trim(),
            });
            setShowMergeSchools(false);
            setMergeSourceNames([]);
            setMergeTargetName('');
            flash('ok', `Merged schools into "${mergeTargetName.trim()}" (${res.studentsUpdated} student(s), ${res.routesUpdated} route(s) updated).`);
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to merge schools.');
        } finally {
            setSchSaving(false);
        }
    };

    const handleSaveExpense = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!operator || !eDesc.trim() || Number(eAmount) <= 0) return;
        try {
            await independentTransportService.saveExpense({
                operatorId: operator.id,
                vehicleId: eVehicleId || null,
                category: eCategory,
                description: eDesc.trim(),
                amount: Number(eAmount),
                expenseDate: eDate,
                paidVia: ePaidVia,
                receiptRef: eRef.trim() || null,
            });
            setShowExpForm(false);
            setEDesc(''); setEAmount(''); setERef('');
            flash('ok', 'Expense recorded.');
            await loadAll();
        } catch (err: any) {
            flash('err', err?.message || 'Failed to record expense.');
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

    const handleExportReportCsv = () => {
        const rows = [
            ['Section', 'Name', 'Students', 'Billed (KES)', 'Collected (KES)'],
            ...reportStats.byRoute.map(r => ['Route', r.name, String(r.students), r.billed.toFixed(2), r.collected.toFixed(2)]),
            ...reportStats.bySchool.map(s => ['School', s.name, String(s.students), s.billed.toFixed(2), s.collected.toFixed(2)]),
            ['Expense Summary', 'Total Expenses', '', '', reportStats.expTotal.toFixed(2)],
            ...reportStats.byCategory.map(c => ['Expense Category', c.cat, '', '', c.amount.toFixed(2)]),
            ['Summary', 'Net Profit', '', '', reportStats.netProfit.toFixed(2)],
        ];
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Transport_Report_${reportMonth}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handlePrintReport = () => {
        const win = window.open('', '_blank', 'width=900,height=800');
        if (!win) { alert('Please allow popups to print reports.'); return; }
        win.document.write(`<!doctype html><html><head><title>Transport P&L Report</title><style>
            body{font-family:system-ui,sans-serif;padding:28px;color:#0f172a;max-width:900px;margin:0 auto;}
            h1{margin:0;font-size:20px;text-transform:uppercase;} h2{font-size:13px;text-transform:uppercase;margin:20px 0 8px;}
            .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0;}
            .kpi{border:1px solid #cbd5e1;border-radius:10px;padding:10px;background:#f8fafc;}
            .lbl{font-size:9px;font-weight:800;color:#64748b;text-transform:uppercase;} .val{font-size:15px;font-weight:900;}
            table{width:100%;border-collapse:collapse;margin-bottom:16px;} th,td{padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:11px;text-align:left;}
            th{background:#f1f5f9;font-size:9px;text-transform:uppercase;} .r{text-align:right;}
        </style></head><body>
            <h1>${operator?.businessName} — Financial &amp; Operations Report</h1>
            <p style="font-size:11px;color:#64748b;">Period: ${reportMonth === 'all' ? 'All Time' : reportMonth} • Generated ${new Date().toLocaleString()}</p>
            <div class="kpis">
                <div class="kpi"><div class="lbl">Collected Revenue</div><div class="val">${fmt(reportStats.collected)}</div></div>
                <div class="kpi"><div class="lbl">Total Expenses</div><div class="val">${fmt(reportStats.expTotal)}</div></div>
                <div class="kpi"><div class="lbl">Net Profit</div><div class="val">${fmt(reportStats.netProfit)}</div></div>
                <div class="kpi"><div class="lbl">Collection Rate</div><div class="val">${reportStats.collectionRate.toFixed(1)}%</div></div>
            </div>
            <h2>Revenue by Route</h2>
            <table><thead><tr><th>Route</th><th class="r">Students</th><th class="r">Billed</th><th class="r">Collected</th></tr></thead>
            <tbody>${reportStats.byRoute.map(r => `<tr><td>${r.name}</td><td class="r">${r.students}</td><td class="r">${fmt(r.billed)}</td><td class="r"><strong>${fmt(r.collected)}</strong></td></tr>`).join('')}</tbody></table>
            <h2>Students &amp; Revenue by School</h2>
            <table><thead><tr><th>School</th><th class="r">Students</th><th class="r">Billed</th><th class="r">Collected</th></tr></thead>
            <tbody>${reportStats.bySchool.map(s => `<tr><td>${s.name}</td><td class="r">${s.students}</td><td class="r">${fmt(s.billed)}</td><td class="r"><strong>${fmt(s.collected)}</strong></td></tr>`).join('')}</tbody></table>
            <h2>Expenses by Category</h2>
            <table><thead><tr><th>Category</th><th class="r">Amount</th></tr></thead>
            <tbody>${reportStats.byCategory.map(c => `<tr><td>${c.cat.toUpperCase()}</td><td class="r">${fmt(c.amount)}</td></tr>`).join('')}</tbody></table>
            <script>window.onload=function(){window.print();}</script>
        </body></html>`);
        win.document.close();
    };

    const subBadge = useMemo(() => {
        const st = subscriptionInfo?.status;
        const endIso = (st === 'trial' ? subscriptionInfo?.trialEndsAt : subscriptionInfo?.subscriptionEndsAt) || subscriptionInfo?.subscriptionEndsAt || operator?.subscriptionEndsAt;
        if (st === 'suspended' || subscriptionInfo?.isSuspendedForBilling) return 'Paused';
        if (endIso) {
            const days = Math.ceil((new Date(endIso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            if (days <= 0) return 'Expired';
            if (st === 'trial') return `${days}d Trial`;
            if (days <= 7) return `${days}d Left`;
        }
        if (st === 'trial') return 'Trial';
        return undefined;
    }, [subscriptionInfo, operator?.subscriptionEndsAt]);

    const navGroups: Array<{ heading: string; items: Array<{ key: PortalTab; label: string; icon: any; badge?: string | number }> }> = [
        {
            heading: 'Dashboard',
            items: [
                { key: 'subscription', label: 'Subscription', icon: Crown, badge: subBadge },
                { key: 'overview', label: 'Overview & Link', icon: LayoutDashboard },
                { key: 'manifest', label: 'Daily Manifest', icon: Bus, badge: trips.length || undefined },
            ],
        },
        {
            heading: 'Operations',
            items: [
                { key: 'routes', label: 'Routes & Pricing', icon: MapPin, badge: routes.length || undefined },
                { key: 'schools', label: 'Schools', icon: School, badge: uniqueSchools.length || undefined },
                { key: 'vehicles', label: 'Fleet & Vehicles', icon: Bus, badge: vehicles.length || undefined },
                { key: 'drivers', label: 'Drivers & Minders', icon: UserCheck, badge: drivers.length || undefined },
                { key: 'students', label: 'Students', icon: Users, badge: pendingCount > 0 ? `${pendingCount} New` : (subscriptions.length || undefined) },
                { key: 'comms', label: 'Communication Hub', icon: MessageCircle },
            ],
        },
        {
            heading: 'Finance & Analytics',
            items: [
                { key: 'billing', label: 'Billing & Fees', icon: CreditCard, badge: bills.filter(b => b.status === 'unpaid' || b.status === 'partial').length || undefined },
                { key: 'balances', label: 'Balances', icon: Wallet },
                { key: 'expenses', label: 'Expenses', icon: Receipt, badge: expenses.length || undefined },
                { key: 'reports', label: 'Reports & P&L', icon: BarChart3 },
            ],
        },
        {
            heading: 'Account',
            items: [
                { key: 'settings', label: 'Profile & Settings', icon: Settings },
            ],
        },
    ];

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
                            <p className="text-xs text-slate-500">Register your fleet, drivers, multi-school routes &amp; start subscribing students — no school approval needed.</p>
                        </div>
                    </div>
                    <form onSubmit={handleRegisterOrSaveOperator} className="space-y-4">
                        <input required value={opBusinessName} onChange={e => setOpBusinessName(e.target.value)} placeholder="Shuttle / Transport Business Name *" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none focus:border-indigo-500" />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input required value={opPhone} onChange={e => setOpPhone(e.target.value)} placeholder="Contact Phone (07XX...) *" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opMpesa} onChange={e => setOpMpesa(e.target.value)} placeholder="M-Pesa Pay Phone" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opTown} onChange={e => setOpTown(e.target.value)} placeholder="Town / Area (e.g. Syokimau)" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                            <input value={opCounty} onChange={e => setOpCounty(e.target.value)} placeholder="County (e.g. Machakos)" className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                        </div>
                        <input value={opNtsa} onChange={e => setOpNtsa(e.target.value)} placeholder="NTSA / PSV Badge Ref (Optional)" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold outline-none" />
                        <button type="submit" disabled={savingOp} className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60">
                            {savingOp ? 'Activating Portal...' : 'Launch Transport Portal'}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    const renderSidebar = () => (
        <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow">
                    <Bus className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                    <h2 className="text-xs font-black text-slate-900 dark:text-white truncate uppercase tracking-tight">{operator.businessName}</h2>
                    <p className="text-[10px] font-bold text-slate-400 truncate">{operator.town} • Multi-School</p>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
                    <X className="w-4 h-4" />
                </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
                {navGroups.map(group => (
                    <div key={group.heading} className="space-y-1">
                        <p className="px-3 text-[10px] font-black uppercase tracking-widest text-slate-400">{group.heading}</p>
                        {group.items.map(item => {
                            const Icon = item.icon;
                            const active = tab === item.key;
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    onClick={() => { setTab(item.key); setMobileMenuOpen(false); }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                                        active
                                            ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 font-black'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                                    }`}
                                >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                                        <span className="truncate">{item.label}</span>
                                    </span>
                                    {item.badge !== undefined && (
                                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                                            active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                                        }`}>
                                            {item.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                ))}
            </nav>

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                {onBack && (
                    <button onClick={onBack} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <ArrowLeft className="w-4 h-4" /> Back to Portal
                    </button>
                )}
                {onLogout && (
                    <button onClick={onLogout} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                        <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                )}
            </div>
        </div>
    );

    const activeLabel = navGroups.flatMap(g => g.items).find(i => i.key === tab)?.label || 'Overview';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
            {/* Desktop Vertical Sidebar */}
            <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen">
                {renderSidebar()}
            </aside>

            {/* Mobile Sidebar Drawer */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-[700] lg:hidden flex">
                    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
                    <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
                        {renderSidebar()}
                    </aside>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 min-w-0 flex flex-col">
                <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <button type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                            <Menu className="w-4 h-4" />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">{activeLabel}</h1>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 truncate">
                                {operator.businessName} • {uniqueSchools.length} School{uniqueSchools.length === 1 ? '' : 's'} • {routes.length} Route{routes.length === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>
                    <button onClick={loadAll} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                </header>

                <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
                    {notice && (
                        <div className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{notice.text}</span>
                        </div>
                    )}

                    {/* ── PLATFORM / ACCOUNT SUBSCRIPTION ── */}
                    {tab === 'subscription' && (
                        <IndependentSubscriptionPanel
                            operator={operator}
                            subscriptionInfo={subscriptionInfo}
                            smsPricing={smsPricing}
                            activeStudentsCount={subscriptions.filter(s => s.status === 'active').length}
                            vehiclesCount={vehicles.length}
                            routesCount={routes.length}
                            currentUserName={currentUser.name || operator.ownerName || operator.businessName}
                            onReload={loadAll}
                            onFlash={flash}
                            onOpenCommsHub={() => setTab('comms')}
                        />
                    )}

                    {/* ── OVERVIEW & SHARE LINK ── */}
                    {tab === 'overview' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Active Students</p>
                                    <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{subscriptions.filter(s => s.status === 'active').length}</p>
                                    <p className="text-xs text-amber-600 font-bold mt-1">{pendingCount} pending signup(s)</p>
                                </div>
                                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Collected Revenue</p>
                                    <p className="text-2xl font-black text-emerald-600 mt-1">{fmt(totalCollected)}</p>
                                    <p className="text-xs text-slate-500 mt-1">Due: {fmt(unpaidBalance)}</p>
                                </div>
                                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Operating Expenses</p>
                                    <p className="text-2xl font-black text-rose-600 mt-1">{fmt(totalExpenses)}</p>
                                    <p className="text-xs text-slate-500 mt-1">Net: {fmt(totalCollected - totalExpenses)}</p>
                                </div>
                                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Fleet &amp; Crew</p>
                                    <p className="text-3xl font-black text-indigo-600 mt-1">{vehicles.length}</p>
                                    <p className="text-xs text-slate-500 mt-1">{drivers.length} driver/minder(s) • {uniqueSchools.length} school(s)</p>
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                                <div className="md:col-span-2 space-y-3">
                                    <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2"><QrCode className="w-4 h-4 text-indigo-600" /> Shareable Parent Self-Subscribe Link</h3>
                                    <p className="text-xs text-slate-500 leading-relaxed">
                                        Share on WhatsApp with parents from <strong>any school</strong>. They pick a route, enter their child&apos;s school &amp; pickup landmark, and subscribe directly — zero school approval needed.
                                    </p>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <input readOnly value={parentSignupUrl} className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs" />
                                        <button onClick={copyLink} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black uppercase">
                                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy'}
                                        </button>
                                        <a href={`https://wa.me/?text=${encodeURIComponent(`Subscribe your child to ${operator.businessName} school transport here: ${parentSignupUrl}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase">
                                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                                        </a>
                                        <a href={parentSignupUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800">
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

                    {/* ── FLEET & VEHICLES ── */}
                    {tab === 'vehicles' && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <p className="text-xs font-bold text-slate-500">Manage vans/buses, capacities, insurance &amp; NTSA inspection expiry dates.</p>
                                <button onClick={() => { setEditVehicleId(null); setVPlate(''); setVModel(''); setVCap('14'); setVDriverName(''); setVDriverPhone(''); setVMinderName(''); setVMinderPhone(''); setVInsExp(''); setVNtsaExp(''); setVStatus('active'); setShowVehicleForm(v => !v); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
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
                                    <select value={vStatus} onChange={e => setVStatus(e.target.value as any)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="active">Active</option>
                                        <option value="maintenance">Maintenance</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                    <div className="space-y-1"><label className="text-[9px] font-black uppercase text-slate-400">Insurance Expiry</label><input type="date" value={vInsExp} onChange={e => setVInsExp(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" /></div>
                                    <div className="space-y-1"><label className="text-[9px] font-black uppercase text-slate-400">NTSA Inspection Expiry</label><input type="date" value={vNtsaExp} onChange={e => setVNtsaExp(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" /></div>
                                    <input value={vMinderName} onChange={e => setVMinderName(e.target.value)} placeholder="Minder / Matron Name" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold self-end" />
                                    <div className="sm:col-span-3 flex justify-end gap-2">
                                        <button type="button" onClick={() => setShowVehicleForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                        <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Vehicle</button>
                                    </div>
                                </form>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {vehicles.map(v => (
                                    <div key={v.id} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-2">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-mono font-black text-base text-slate-900 dark:text-white">{v.plateNumber}</p>
                                                <p className="text-xs text-slate-500">{v.model || 'Van/Bus'} • {v.capacity} seats</p>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${v.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{v.status}</span>
                                        </div>
                                        {v.driverName && <p className="text-xs text-slate-700 dark:text-slate-300">Driver: <strong>{v.driverName}</strong> {v.driverPhone ? `(${v.driverPhone})` : ''}</p>}
                                        {v.minderName && <p className="text-xs text-slate-500">Minder: {v.minderName}</p>}
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {v.insuranceExpiry && <span className={`px-2 py-0.5 rounded text-[9px] font-black ${isExpiringSoon(v.insuranceExpiry) ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>Ins: {v.insuranceExpiry}</span>}
                                            {v.ntsaExpiry && <span className={`px-2 py-0.5 rounded text-[9px] font-black ${isExpiringSoon(v.ntsaExpiry) ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>NTSA: {v.ntsaExpiry}</span>}
                                        </div>
                                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <button onClick={() => { setEditVehicleId(v.id); setVPlate(v.plateNumber); setVModel(v.model || ''); setVCap(String(v.capacity)); setVDriverName(v.driverName || ''); setVDriverPhone(v.driverPhone || ''); setVMinderName(v.minderName || ''); setVMinderPhone(v.minderPhone || ''); setVInsExp(v.insuranceExpiry || ''); setVNtsaExp(v.ntsaExpiry || ''); setVStatus(v.status); setShowVehicleForm(true); }} className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase">Edit</button>
                                            <button onClick={() => independentTransportService.deleteVehicle(v.id, operator.id).then(loadAll)} className="text-rose-500 p-1 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                                        </div>
                                    </div>
                                ))}
                                {vehicles.length === 0 && <div className="md:col-span-3 bg-white dark:bg-slate-900 rounded-3xl p-12 text-center text-xs font-bold text-slate-400">No vehicles registered yet.</div>}
                            </div>
                        </div>
                    )}

                    {/* ── DRIVERS & MINDERS ── */}
                    {tab === 'drivers' && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <p className="text-xs font-bold text-slate-500">Manage drivers, school bus minders/matrons, PSV badges, licenses &amp; payroll.</p>
                                <button onClick={() => { setEditDriverId(null); setDName(''); setDRole('driver'); setDPhone(''); setDNatId(''); setDLicense(''); setDLicenseExp(''); setDPsv(''); setDVehicleId(''); setDSalary(''); setDStatus('active'); setShowDriverForm(v => !v); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                    <Plus className="w-4 h-4" /> Add Driver / Minder
                                </button>
                            </div>
                            {showDriverForm && (
                                <form onSubmit={handleSaveDriver} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <input required value={dName} onChange={e => setDName(e.target.value)} placeholder="Full Name *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <select value={dRole} onChange={e => setDRole(e.target.value as any)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="driver">Driver</option>
                                        <option value="minder">Minder / Matron</option>
                                        <option value="mechanic">Mechanic / Support</option>
                                    </select>
                                    <input required value={dPhone} onChange={e => setDPhone(e.target.value)} placeholder="Phone Number *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input value={dNatId} onChange={e => setDNatId(e.target.value)} placeholder="National ID No." className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input value={dLicense} onChange={e => setDLicense(e.target.value)} placeholder="Driving License No." className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <div className="space-y-1"><label className="text-[9px] font-black uppercase text-slate-400">License Expiry</label><input type="date" value={dLicenseExp} onChange={e => setDLicenseExp(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" /></div>
                                    <input value={dPsv} onChange={e => setDPsv(e.target.value)} placeholder="PSV Badge Ref" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <select value={dVehicleId} onChange={e => setDVehicleId(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="">-- Assign Vehicle --</option>
                                        {vehicles.map(v => <option key={v.id} value={v.id}>{v.plateNumber}</option>)}
                                    </select>
                                    <input type="number" min="0" value={dSalary} onChange={e => setDSalary(e.target.value)} placeholder="Monthly Pay (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <div className="sm:col-span-3 flex justify-end gap-2">
                                        <button type="button" onClick={() => setShowDriverForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                        <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">Save Crew Member</button>
                                    </div>
                                </form>
                            )}
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                        <tr>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Name &amp; Role</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Phone</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Vehicle</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">License / PSV</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Monthly Pay</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {drivers.map(d => {
                                            const veh = vehicles.find(v => v.id === d.assignedVehicleId);
                                            return (
                                                <tr key={d.id}>
                                                    <td className="px-5 py-3"><p className="text-xs font-black text-slate-900 dark:text-white">{d.fullName}</p><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9px] font-black uppercase">{d.role}</span></td>
                                                    <td className="px-5 py-3 text-xs font-mono text-slate-600 dark:text-slate-300">{d.phoneNumber}</td>
                                                    <td className="px-5 py-3 text-xs font-mono font-bold">{veh?.plateNumber || '—'}</td>
                                                    <td className="px-5 py-3 text-[11px] text-slate-600 dark:text-slate-300">
                                                        {d.licenseNumber || d.psvBadgeRef || '—'}
                                                        {d.licenseExpiry && <div className={`text-[9px] font-black ${isExpiringSoon(d.licenseExpiry) ? 'text-rose-600' : 'text-slate-400'}`}>Exp: {d.licenseExpiry}</div>}
                                                    </td>
                                                    <td className="px-5 py-3 text-xs text-right font-black">{fmt(d.monthlySalary)}</td>
                                                    <td className="px-5 py-3 text-right">
                                                        <div className="flex justify-end gap-1.5">
                                                            <button onClick={() => { setEditDriverId(d.id); setDName(d.fullName); setDRole(d.role); setDPhone(d.phoneNumber); setDNatId(d.nationalId || ''); setDLicense(d.licenseNumber || ''); setDLicenseExp(d.licenseExpiry || ''); setDPsv(d.psvBadgeRef || ''); setDVehicleId(d.assignedVehicleId || ''); setDSalary(String(d.monthlySalary || '')); setDStatus(d.status); setShowDriverForm(true); }} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-black uppercase">Edit</button>
                                                            <button onClick={() => independentTransportService.deleteDriver(d.id, operator.id).then(loadAll)} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {drivers.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No drivers or minders added yet.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ── ROUTES & PRICING ── */}
                    {tab === 'routes' && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <p className="text-xs font-bold text-slate-500">Create multi-school routes — add any school name (comma-separated).</p>
                                <button onClick={() => { setEditRouteId(null); setRName(''); setRVehicleId(''); setRZone(''); setRSchools(''); setRCap('14'); setRMonthly('5000'); setRTermly('14000'); setROneWayPct('60'); setShowRouteForm(v => !v); }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase">
                                    <Plus className="w-4 h-4" /> Add Route
                                </button>
                            </div>
                            {showRouteForm && (
                                <form onSubmit={handleSaveRoute} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    <input required value={rName} onChange={e => setRName(e.target.value)} placeholder="Route Name *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input value={rZone} onChange={e => setRZone(e.target.value)} placeholder="Pickup Zone" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <select value={rVehicleId} onChange={e => setRVehicleId(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="">-- Assign Vehicle --</option>
                                        {vehicles.map(v => <option key={v.id} value={v.id}>{v.plateNumber} ({v.capacity} seats)</option>)}
                                    </select>
                                    <input required value={rSchools} onChange={e => setRSchools(e.target.value)} placeholder="Schools Served (comma-separated) *" className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input type="number" min="1" value={rCap} onChange={e => setRCap(e.target.value)} placeholder="Seat Capacity" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    {uniqueSchools.length > 0 && (
                                        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-1.5">
                                            <span className="text-[10px] font-black uppercase text-slate-400 mr-1">Quick Add School:</span>
                                            {uniqueSchools.map(sc => {
                                                const already = rSchools.split(',').map(x => x.trim().toLowerCase()).includes(sc.toLowerCase());
                                                return (
                                                    <button
                                                        key={sc}
                                                        type="button"
                                                        disabled={already}
                                                        onClick={() => setRSchools(prev => prev.trim() ? `${prev.trim().replace(/,\s*$/, '')}, ${sc}` : sc)}
                                                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${already ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-700'}`}
                                                    >
                                                        {already ? '✓ ' : '+ '}{sc}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                    <input type="number" min="0" value={rMonthly} onChange={e => setRMonthly(e.target.value)} placeholder="Monthly Fee (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input type="number" min="0" value={rTermly} onChange={e => setRTermly(e.target.value)} placeholder="Termly Fee (KES)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input type="number" min="0" max="100" value={rOneWayPct} onChange={e => setROneWayPct(e.target.value)} placeholder="One-Way %" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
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
                                    const veh = vehicles.find(v => v.id === rt.vehicleId);
                                    return (
                                        <div key={rt.id} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                            <div className="flex justify-between items-start gap-2">
                                                <div>
                                                    <h4 className="font-black text-base text-slate-900 dark:text-white">{rt.routeName}</h4>
                                                    <p className="text-xs text-slate-500">{rt.pickupZone || 'All estates'} {veh ? `• ${veh.plateNumber}` : ''} • {rt.morningDeparture || '—'} / {rt.eveningDeparture || '—'}</p>
                                                </div>
                                                <div className="flex gap-1">
                                                    <button onClick={() => { setEditRouteId(rt.id); setRName(rt.routeName); setRVehicleId(rt.vehicleId || ''); setRZone(rt.pickupZone || ''); setRSchools(rt.schoolsServed.join(', ')); setRCap(String(rt.capacity)); setRMonthly(String(rt.monthlyFee)); setRTermly(String(rt.termlyFee)); setROneWayPct(String(rt.oneWayPct)); setRMorning(rt.morningDeparture || ''); setREvening(rt.eveningDeparture || ''); setShowRouteForm(true); }} className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-black uppercase">Edit</button>
                                                    <button onClick={() => independentTransportService.deleteRoute(rt.id, operator.id).then(loadAll)} className="text-rose-500 p-1"><Trash2 className="w-4 h-4" /></button>
                                                </div>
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
                                {routes.length === 0 && <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-3xl p-12 text-center text-xs font-bold text-slate-400">No routes created yet.</div>}
                            </div>
                        </div>
                    )}

                    {/* ── SCHOOLS DIRECTORY ── */}
                    {tab === 'schools' && (() => {
                        const schoolMap = new Map<string, {
                            managed: IndependentSchool | null;
                            name: string;
                            students: number;
                            routes: string[];
                            billed: number;
                            collected: number;
                        }>();

                        schools.forEach(sc => {
                            schoolMap.set(sc.schoolName.toLowerCase(), {
                                managed: sc,
                                name: sc.schoolName,
                                students: 0,
                                routes: [],
                                billed: 0,
                                collected: 0,
                            });
                        });

                        routes.forEach(r => {
                            r.schoolsServed.forEach(scName => {
                                const k = scName.toLowerCase();
                                const entry = schoolMap.get(k) || { managed: null, name: scName, students: 0, routes: [], billed: 0, collected: 0 };
                                if (!entry.routes.includes(r.routeName)) entry.routes.push(r.routeName);
                                schoolMap.set(k, entry);
                            });
                        });

                        subscriptions.forEach(sub => {
                            const k = sub.schoolName.toLowerCase();
                            const entry = schoolMap.get(k) || { managed: null, name: sub.schoolName, students: 0, routes: [], billed: 0, collected: 0 };
                            if (sub.status === 'active' || sub.status === 'pending') entry.students += 1;
                            schoolMap.set(k, entry);
                        });

                        bills.forEach(b => {
                            if (!b.schoolName) return;
                            const k = b.schoolName.toLowerCase();
                            const entry = schoolMap.get(k);
                            if (entry) {
                                entry.billed += Number(b.amount || 0);
                                entry.collected += Number(b.amountPaid || 0);
                            }
                        });

                        const q = schSearch.trim().toLowerCase();
                        const allEntries = Array.from(schoolMap.values())
                            .filter(e => !q || e.name.toLowerCase().includes(q) || (e.managed?.town || '').toLowerCase().includes(q) || (e.managed?.gateLandmark || '').toLowerCase().includes(q))
                            .sort((a, b) => b.students - a.students || a.name.localeCompare(b.name));
                        const unmanagedCount = Array.from(schoolMap.values()).filter(e => !e.managed).length;

                        return (
                            <div className="space-y-4">
                                <div className="flex flex-wrap justify-between items-center gap-3">
                                    <input
                                        value={schSearch}
                                        onChange={e => setSchSearch(e.target.value)}
                                        placeholder="Search schools by name, town, or gate..."
                                        className="px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold w-full sm:w-72"
                                    />
                                    <div className="flex flex-wrap gap-2">
                                        {unmanagedCount > 0 && (
                                            <button
                                                type="button"
                                                disabled={schSyncing}
                                                onClick={handleSyncSchools}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 ${schSyncing ? 'animate-spin' : ''}`} />
                                                Sync {unmanagedCount} From Routes/Students
                                            </button>
                                        )}
                                        {uniqueSchools.length >= 2 && (
                                            <button
                                                type="button"
                                                onClick={() => { setShowMergeSchools(v => !v); setMergeSourceNames([]); setMergeTargetName(''); }}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black uppercase"
                                            >
                                                Merge Duplicates
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (showSchoolForm && !editSchoolId) {
                                                    setShowSchoolForm(false);
                                                } else {
                                                    resetSchoolForm();
                                                    setShowSchoolForm(true);
                                                }
                                            }}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase"
                                        >
                                            <Plus className="w-4 h-4" /> Add School
                                        </button>
                                    </div>
                                </div>

                                {showMergeSchools && (
                                    <form onSubmit={handleMergeSchools} className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-5 rounded-3xl space-y-3">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <h4 className="text-sm font-black uppercase text-slate-900 dark:text-white">Merge Duplicate School Names</h4>
                                                <p className="text-xs text-slate-600 dark:text-slate-300">Select misspelled/duplicate school names below and unify them into one official school name across all students &amp; routes.</p>
                                            </div>
                                            <button type="button" onClick={() => setShowMergeSchools(false)} className="p-1 text-slate-500"><X className="w-4 h-4" /></button>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {uniqueSchools.map(sc => {
                                                const checked = mergeSourceNames.includes(sc);
                                                return (
                                                    <button
                                                        key={sc}
                                                        type="button"
                                                        onClick={() => setMergeSourceNames(prev => checked ? prev.filter(x => x !== sc) : [...prev, sc])}
                                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${checked ? 'bg-amber-600 text-white border-amber-700' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'}`}
                                                    >
                                                        {checked ? '✓ ' : ''}{sc}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <div className="flex flex-col sm:flex-row gap-2">
                                            <input
                                                required
                                                value={mergeTargetName}
                                                onChange={e => setMergeTargetName(e.target.value)}
                                                placeholder="Official Target School Name (e.g. St. Georges Primary)"
                                                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold"
                                            />
                                            <button
                                                type="submit"
                                                disabled={schSaving || mergeSourceNames.length === 0 || !mergeTargetName.trim()}
                                                className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black uppercase disabled:opacity-50"
                                            >
                                                {schSaving ? 'Merging...' : `Merge ${mergeSourceNames.length} Selected`}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {showSchoolForm && (
                                    <form onSubmit={handleSaveSchool} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 dark:border-indigo-700 shadow-sm space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                                    {editSchoolId ? 'Edit School Details' : 'Add School to Directory'}
                                                </h3>
                                                <p className="text-[11px] text-slate-500">Renaming a managed school automatically updates linked students &amp; routes.</p>
                                            </div>
                                            <button type="button" onClick={() => { setShowSchoolForm(false); resetSchoolForm(); }} className="p-1.5 text-slate-400 hover:text-slate-700">
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">School Name *</span>
                                                <input required value={schName} onChange={e => setSchName(e.target.value)} placeholder="e.g. St. Georges Primary" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Town / Estate</span>
                                                <input value={schTown} onChange={e => setSchTown(e.target.value)} placeholder="e.g. Kilimani, Nairobi" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Drop-off Gate / Landmark</span>
                                                <input value={schGate} onChange={e => setSchGate(e.target.value)} placeholder="e.g. Main Gate / Bus Bay" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Morning Arrival</span>
                                                <input value={schMorning} onChange={e => setSchMorning(e.target.value)} placeholder="07:15" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Evening Pickup</span>
                                                <input value={schEvening} onChange={e => setSchEvening(e.target.value)} placeholder="15:45" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Coordinator Name</span>
                                                <input value={schCoordName} onChange={e => setSchCoordName(e.target.value)} placeholder="Transport Teacher / Gate" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Coordinator Phone</span>
                                                <input value={schCoordPhone} onChange={e => setSchCoordPhone(e.target.value)} placeholder="07XX..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Status</span>
                                                <select value={schStatus} onChange={e => setSchStatus(e.target.value as 'active' | 'inactive')} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                                    <option value="active">Active</option>
                                                    <option value="inactive">Inactive</option>
                                                </select>
                                            </label>
                                            <label className="space-y-1">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Notes</span>
                                                <input value={schNotes} onChange={e => setSchNotes(e.target.value)} placeholder="Optional notes" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            </label>
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button type="button" onClick={() => { setShowSchoolForm(false); resetSchoolForm(); }} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                            <button type="submit" disabled={schSaving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-50">
                                                {schSaving ? 'Saving...' : editSchoolId ? 'Update School' : 'Save School'}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {allEntries.map(entry => (
                                        <div key={entry.name} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                            <div className="flex justify-between items-start gap-2">
                                                <div className="flex items-start gap-2.5 min-w-0">
                                                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center shrink-0">
                                                        <School className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">{entry.name}</h4>
                                                        <p className="text-[11px] text-slate-500 truncate">
                                                            {entry.managed?.town || entry.managed?.gateLandmark || (entry.managed ? 'Managed School' : 'Discovered from routes/students')}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${entry.managed ? (entry.managed.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500') : 'bg-amber-50 text-amber-700'}`}>
                                                    {entry.managed ? entry.managed.status : 'Unsaved'}
                                                </span>
                                            </div>

                                            <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                                                {(entry.managed?.morningArrival || entry.managed?.eveningPickup) && (
                                                    <p>Bell Times: <strong>{entry.managed.morningArrival || '—'}</strong> AM • <strong>{entry.managed.eveningPickup || '—'}</strong> PM</p>
                                                )}
                                                {entry.managed?.gateLandmark && (
                                                    <p>Gate: <strong>{entry.managed.gateLandmark}</strong></p>
                                                )}
                                                {(entry.managed?.coordinatorName || entry.managed?.coordinatorPhone) && (
                                                    <p>Contact: {entry.managed.coordinatorName || 'Coordinator'} {entry.managed.coordinatorPhone ? `(${entry.managed.coordinatorPhone})` : ''}</p>
                                                )}
                                                <p>Routes ({entry.routes.length}): <span className="text-slate-400">{entry.routes.join(', ') || 'None'}</span></p>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                                                <div>
                                                    <p className="text-[9px] font-black uppercase text-slate-400">Students</p>
                                                    <p className="text-sm font-black text-slate-900 dark:text-white">{entry.students}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] font-black uppercase text-slate-400">Billed</p>
                                                    <p className="text-xs font-black text-slate-700 dark:text-slate-200">{fmt(entry.billed)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-[9px] font-black uppercase text-slate-400">Collected</p>
                                                    <p className="text-xs font-black text-emerald-600">{fmt(entry.collected)}</p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => { setSFilterSchool(entry.name); setTab('students'); }}
                                                    className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase hover:bg-indigo-100"
                                                >
                                                    View Students
                                                </button>
                                                <div className="flex items-center gap-1">
                                                    {entry.managed ? (
                                                        <>
                                                            <button type="button" onClick={() => openEditSchool(entry.managed!)} className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50" title="Edit school">
                                                                <Pencil className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button type="button" onClick={() => independentTransportService.deleteSchool(entry.managed!.id, operator.id).then(loadAll)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50" title="Delete from directory">
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => { resetSchoolForm(); setSchName(entry.name); setShowSchoolForm(true); }}
                                                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase hover:bg-emerald-100"
                                                        >
                                                            + Save to Directory
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {allEntries.length === 0 && (
                                        <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-slate-900 rounded-3xl p-12 text-center text-xs font-bold text-slate-400">
                                            No schools added yet. Click &ldquo;Add School&rdquo; or create a route to get started.
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}

                    {/* ── STUDENTS / SUBSCRIBERS ── */}
                    {tab === 'students' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap justify-between items-center gap-3">
                                <div className="flex flex-wrap gap-2">
                                    <select value={sFilterRoute} onChange={e => setSFilterRoute(e.target.value)} className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold">
                                        <option value="all">All Routes ({subscriptions.length})</option>
                                        {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                                    </select>
                                    <select value={sFilterSchool} onChange={e => setSFilterSchool(e.target.value)} className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold">
                                        <option value="all">All Schools ({uniqueSchools.length})</option>
                                        {uniqueSchools.map(sc => <option key={sc} value={sc}>{sc}</option>)}
                                    </select>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        onClick={() => setShowImportModal(true)}
                                        disabled={routes.length === 0}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase"
                                    >
                                        <FileSpreadsheet className="w-4 h-4" /> Import Excel
                                    </button>
                                    <button
                                        onClick={() => {
                                            if (showSubForm && !editSubId) {
                                                setShowSubForm(false);
                                            } else {
                                                resetSubForm();
                                                setShowSubForm(true);
                                            }
                                        }}
                                        disabled={routes.length === 0}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-50 text-white text-xs font-black uppercase"
                                    >
                                        <Plus className="w-4 h-4" /> Subscribe Student
                                    </button>
                                </div>
                            </div>
                            {showImportModal && (
                                <IndependentStudentsImportModal
                                    operatorId={operator.id}
                                    routes={routes}
                                    existingSubscriptions={subscriptions}
                                    onClose={() => setShowImportModal(false)}
                                    onImported={async ({ createdCount, skippedCount, failedCount }) => {
                                        setShowImportModal(false);
                                        const parts = [`Imported ${createdCount} student${createdCount === 1 ? '' : 's'}`];
                                        if (skippedCount > 0) parts.push(`${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped`);
                                        if (failedCount > 0) parts.push(`${failedCount} failed`);
                                        flash('ok', `${parts.join(', ')}.`);
                                        await loadAll();
                                    }}
                                />
                            )}
                            {showSubForm && (
                                <form onSubmit={handleSaveSubscription} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-indigo-300 dark:border-indigo-700 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                                {editSubId ? 'Edit Student Subscription' : 'Subscribe Student'}
                                            </h3>
                                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                                {editSubId
                                                    ? 'Update student, school, route, parent contact, pickup, fee, or status.'
                                                    : 'Add a student directly to one of your transport routes.'}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => { setShowSubForm(false); resetSubForm(); }}
                                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                                            title="Close form"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Route *</span>
                                            <select required value={sRouteId} onChange={e => setSRouteId(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                                <option value="">-- Select Route * --</option>
                                                {routes.map(r => <option key={r.id} value={r.id}>{r.routeName}</option>)}
                                            </select>
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Student Full Name *</span>
                                            <input required value={sName} onChange={e => setSName(e.target.value)} placeholder="Student Full Name *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">School Name *</span>
                                            <input required list="independent-managed-schools" value={sSchool} onChange={e => setSSchool(e.target.value)} placeholder="Select or type school name *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                            <datalist id="independent-managed-schools">
                                                {uniqueSchools.map(sc => <option key={sc} value={sc} />)}
                                            </datalist>
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Grade / Class</span>
                                            <input value={sGrade} onChange={e => setSGrade(e.target.value)} placeholder="Grade / Class" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Parent Name *</span>
                                            <input required value={sParentName} onChange={e => setSParentName(e.target.value)} placeholder="Parent Name *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Parent Phone *</span>
                                            <input required value={sParentPhone} onChange={e => setSParentPhone(e.target.value)} placeholder="Parent Phone (07XX...) *" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Parent Email</span>
                                            <input type="email" value={sParentEmail} onChange={e => setSParentEmail(e.target.value)} placeholder="Parent Email (optional)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pickup Estate / Landmark</span>
                                            <input value={sLandmark} onChange={e => setSLandmark(e.target.value)} placeholder="Pickup Estate / Landmark" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Drop-off Point (Optional)</span>
                                            <input value={sDropoff} onChange={e => setSDropoff(e.target.value)} placeholder="Drop-off Estate / Landmark (optional)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Trip Preference</span>
                                            <select value={sPref} onChange={e => setSPref(e.target.value as IndependentTripPreference)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                                <option value="both">Both Ways</option>
                                                <option value="to_school">Morning Only</option>
                                                <option value="from_school">Evening Only</option>
                                            </select>
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Billing Cycle</span>
                                            <select value={sCycle} onChange={e => setSCycle(e.target.value as IndependentBillingCycle)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                                <option value="monthly">Monthly Billing</option>
                                                <option value="termly">Termly Billing</option>
                                            </select>
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Fee Amount (KES)</span>
                                            <input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={sFeeAmount}
                                                onChange={e => setSFeeAmount(e.target.value)}
                                                placeholder={(() => {
                                                    const rt = routes.find(r => r.id === sRouteId);
                                                    return rt ? `Auto: ${calculateRouteFee(rt, sPref, sCycle)}` : 'Leave blank for route fee';
                                                })()}
                                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold"
                                            />
                                        </label>
                                        <label className="space-y-1">
                                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Status</span>
                                            <select value={sStatus} onChange={e => setSStatus(e.target.value as IndependentSubscription['status'])} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                                <option value="active">Active</option>
                                                <option value="pending">Pending</option>
                                                <option value="paused">Paused</option>
                                                <option value="cancelled">Cancelled</option>
                                            </select>
                                        </label>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                        <label className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                            <span>Stop Order:</span>
                                            <input
                                                type="number"
                                                min="1"
                                                value={sStopOrder}
                                                onChange={e => setSStopOrder(e.target.value)}
                                                className="w-16 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border text-xs font-bold text-slate-800 dark:text-white"
                                            />
                                        </label>
                                        <div className="flex justify-end gap-2">
                                            <button type="button" onClick={() => { setShowSubForm(false); resetSubForm(); }} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                            <button type="submit" disabled={sSaving} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black uppercase">
                                                {sSaving ? 'Saving...' : editSubId ? 'Save Changes' : 'Add Subscriber'}
                                            </button>
                                        </div>
                                    </div>
                                </form>
                            )}
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                        <tr>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Student</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">School</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Route / Stops</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Parent</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Fee</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {subscriptions
                                            .filter(s => sFilterRoute === 'all' || s.routeId === sFilterRoute)
                                            .filter(s => sFilterSchool === 'all' || s.schoolName.toLowerCase() === sFilterSchool.toLowerCase())
                                            .map(sub => {
                                                const rt = routes.find(r => r.id === sub.routeId);
                                                return (
                                                    <tr key={sub.id}>
                                                        <td className="px-5 py-3 text-xs font-black text-slate-900 dark:text-white">{sub.studentName} {sub.gradeOrClass ? <span className="text-slate-400 font-normal">({sub.gradeOrClass})</span> : null}</td>
                                                        <td className="px-5 py-3"><span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">{sub.schoolName}</span></td>
                                                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                            {rt?.routeName || '—'}
                                                            {sub.pickupLandmark && <div className="text-[10px] text-slate-400">Pickup: {sub.pickupLandmark}</div>}
                                                            {sub.dropoffLandmark && <div className="text-[10px] text-indigo-500">Drop-off: {sub.dropoffLandmark}</div>}
                                                        </td>
                                                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">{sub.parentName}<div className="font-mono text-[10px] text-slate-400">{sub.parentPhone}</div></td>
                                                        <td className="px-5 py-3 text-xs text-right font-black">{fmt(sub.feeAmount)}<div className="text-[9px] text-slate-400 uppercase">{sub.billingCycle} • {sub.tripPreference}</div></td>
                                                        <td className="px-5 py-3 text-center">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${sub.status === 'active' ? 'bg-emerald-50 text-emerald-700' : sub.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{sub.status}</span>
                                                                {sub.status === 'pending' && <button onClick={() => independentTransportService.setSubscriptionStatus(sub.id, operator.id, 'active').then(loadAll)} className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">Activate</button>}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditSubscription(sub)}
                                                                    title="Edit student"
                                                                    aria-label={`Edit ${sub.studentName}`}
                                                                    className="text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 p-1.5 rounded-lg transition-colors"
                                                                >
                                                                    <Pencil className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => independentTransportService.deleteSubscription(sub.id, operator.id).then(loadAll)}
                                                                    title="Delete student"
                                                                    aria-label={`Delete ${sub.studentName}`}
                                                                    className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1.5 rounded-lg transition-colors"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        {subscriptions.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No students subscribed yet.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ── DAILY MANIFEST ── */}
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
                                    <input value={delayMessage} onChange={e => setDelayMessage(e.target.value)} placeholder="e.g. Running 15 mins late due to traffic." className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold" />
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
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {manifestDirection === 'from_school'
                                                        ? `Drop-off: ${sub.dropoffLandmark || sub.pickupLandmark || 'Not set'}`
                                                        : `Pickup: ${sub.pickupLandmark || sub.dropoffLandmark || 'Not set'}`}
                                                    {manifestDirection === 'to_school' && sub.dropoffLandmark && sub.dropoffLandmark !== sub.pickupLandmark
                                                        ? ` • Drop-off: ${sub.dropoffLandmark}`
                                                        : manifestDirection === 'from_school' && sub.pickupLandmark && sub.dropoffLandmark && sub.dropoffLandmark !== sub.pickupLandmark
                                                            ? ` • Pickup: ${sub.pickupLandmark}`
                                                            : ''}
                                                    {' '}• Parent: {sub.parentName} ({sub.parentPhone})
                                                </p>
                                            </div>
                                            <div className="flex gap-1.5 shrink-0">
                                                <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'boarded')} className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-black uppercase disabled:opacity-50">Boarded</button>
                                                <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'dropped_off')} className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase disabled:opacity-50">Dropped</button>
                                                <button disabled={busyTripId === sub.id} onClick={() => handleLogTrip(sub, 'absent')} className="px-3 py-2 rounded-xl bg-rose-100 text-rose-700 hover:bg-rose-200 text-[10px] font-black uppercase disabled:opacity-50">Absent</button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {manifestStudents.length === 0 && <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center text-xs font-bold text-slate-400">No active students scheduled for this route &amp; direction.</div>}
                            </div>
                        </div>
                    )}

                    {/* ── BILLING & COLLECTIONS ── */}
                    {tab === 'billing' && (
                        <IndependentBillingPanel
                            operator={operator}
                            routes={routes}
                            subscriptions={subscriptions}
                            bills={bills}
                            payments={payments}
                            currentUserName={currentUser.name || operator.ownerName || operator.businessName}
                            smsInstitutionId={smsPricing?.institutionId || currentUser.institutionId || 'SYSTEM'}
                            onReload={loadAll}
                            onFlash={flash}
                            onSendFeeReminder={sendFeeReminder}
                        />
                    )}

                    {/* ── BALANCES & STUDENT STATEMENTS ── */}
                    {tab === 'balances' && (
                        <IndependentBalancesPanel
                            operator={operator}
                            routes={routes}
                            subscriptions={subscriptions}
                            bills={bills}
                            payments={payments}
                            currentUserName={currentUser.name || operator.ownerName || operator.businessName}
                            smsInstitutionId={smsPricing?.institutionId || currentUser.institutionId || 'SYSTEM'}
                            onFlash={flash}
                        />
                    )}

                    {/* ── OPERATING EXPENSES ── */}
                    {tab === 'expenses' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap justify-between items-center gap-3">
                                <div className="flex items-center gap-2">
                                    <select value={eFilterCat} onChange={e => setEFilterCat(e.target.value)} className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border text-xs font-bold">
                                        <option value="all">All Categories</option>
                                        {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                    </select>
                                    <span className="text-xs font-black text-rose-600">Total: {fmt(totalExpenses)}</span>
                                </div>
                                <button onClick={() => setShowExpForm(v => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black uppercase">
                                    <Plus className="w-4 h-4" /> Log Expense
                                </button>
                            </div>
                            {showExpForm && (
                                <form onSubmit={handleSaveExpense} className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-rose-300 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <select value={eCategory} onChange={e => setECategory(e.target.value as IndependentExpenseCategory)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                    </select>
                                    <input required value={eDesc} onChange={e => setEDesc(e.target.value)} placeholder="Description (e.g. Diesel Total Syokimau) *" className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input required type="number" min="1" value={eAmount} onChange={e => setEAmount(e.target.value)} placeholder="Amount (KES) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <input type="date" value={eDate} onChange={e => setEDate(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <select value={eVehicleId} onChange={e => setEVehicleId(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="">-- General / No Vehicle --</option>
                                        {vehicles.map(v => <option key={v.id} value={v.id}>{v.plateNumber}</option>)}
                                    </select>
                                    <select value={ePaidVia} onChange={e => setEPaidVia(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold">
                                        <option value="mpesa">M-Pesa</option>
                                        <option value="cash">Cash</option>
                                        <option value="bank">Bank Transfer</option>
                                    </select>
                                    <input value={eRef} onChange={e => setERef(e.target.value)} placeholder="Receipt / M-Pesa Ref" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    <div className="flex justify-end gap-2">
                                        <button type="button" onClick={() => setShowExpForm(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                                        <button type="submit" className="px-5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black uppercase">Save Expense</button>
                                    </div>
                                </form>
                            )}
                            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800">
                                        <tr>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Date</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Category</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Description</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400">Vehicle</th>
                                            <th className="px-5 py-3 text-[10px] font-black uppercase text-slate-400 text-right">Amount</th>
                                            <th className="px-5 py-3 w-12"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {expenses.filter(ex => eFilterCat === 'all' || ex.category === eFilterCat).map(ex => {
                                            const veh = vehicles.find(v => v.id === ex.vehicleId);
                                            return (
                                                <tr key={ex.id}>
                                                    <td className="px-5 py-3 text-xs text-slate-500">{ex.expenseDate}</td>
                                                    <td className="px-5 py-3"><span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-black uppercase">{ex.category}</span></td>
                                                    <td className="px-5 py-3 text-xs font-bold text-slate-900 dark:text-white">{ex.description}{ex.receiptRef ? <span className="ml-2 text-[10px] font-mono text-slate-400">#{ex.receiptRef}</span> : null}</td>
                                                    <td className="px-5 py-3 text-xs font-mono text-slate-500">{veh?.plateNumber || '—'}</td>
                                                    <td className="px-5 py-3 text-xs text-right font-black text-rose-600">{fmt(ex.amount)}</td>
                                                    <td className="px-5 py-3 text-right"><button onClick={() => independentTransportService.deleteExpense(ex.id, operator.id).then(loadAll)} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button></td>
                                                </tr>
                                            );
                                        })}
                                        {expenses.length === 0 && <tr><td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400">No expenses logged yet.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ── REPORTS & P&L ── */}
                    {tab === 'reports' && (
                        <div className="space-y-6">
                            <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                    <label className="text-[10px] font-black uppercase text-slate-400">Period:</label>
                                    <input type="month" value={reportMonth === 'all' ? '' : reportMonth} onChange={e => setReportMonth(e.target.value || 'all')} className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs font-bold" />
                                    {reportMonth !== 'all' && <button onClick={() => setReportMonth('all')} className="text-[10px] font-black uppercase text-indigo-600 hover:underline">All Time</button>}
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={handleExportReportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-[10px] font-black uppercase"><Download className="w-3.5 h-3.5" /> CSV</button>
                                    <button onClick={handlePrintReport} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase"><Printer className="w-3.5 h-3.5" /> Print P&amp;L</button>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border"><p className="text-[10px] font-black uppercase text-slate-400">Collected Revenue</p><p className="text-2xl font-black text-emerald-600 mt-1">{fmt(reportStats.collected)}</p><p className="text-[10px] text-slate-400">Billed: {fmt(reportStats.billed)}</p></div>
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border"><p className="text-[10px] font-black uppercase text-slate-400">Total Expenses</p><p className="text-2xl font-black text-rose-600 mt-1">{fmt(reportStats.expTotal)}</p></div>
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border"><p className="text-[10px] font-black uppercase text-slate-400">Net Profit / Loss</p><p className={`text-2xl font-black mt-1 ${reportStats.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{fmt(reportStats.netProfit)}</p></div>
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border"><p className="text-[10px] font-black uppercase text-slate-400">Collection Rate</p><p className="text-2xl font-black text-indigo-600 mt-1">{reportStats.collectionRate.toFixed(1)}%</p><p className="text-[10px] text-slate-400">Due: {fmt(reportStats.outstanding)}</p></div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">Revenue by Route</h3>
                                    {reportStats.byRoute.map(r => (
                                        <div key={r.name} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                                            <span className="font-bold">{r.name} <span className="text-slate-400">({r.students} students)</span></span>
                                            <span className="font-black text-emerald-600">{fmt(r.collected)}</span>
                                        </div>
                                    ))}
                                    {reportStats.byRoute.length === 0 && <p className="text-xs text-slate-400">No routes yet.</p>}
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">Expenses by Category</h3>
                                    {reportStats.byCategory.map(c => {
                                        const pct = reportStats.expTotal > 0 ? (c.amount / reportStats.expTotal) * 100 : 0;
                                        const meta = EXPENSE_CATEGORIES.find(x => x.value === c.cat);
                                        return (
                                            <div key={c.cat} className="space-y-1">
                                                <div className="flex justify-between text-xs font-bold"><span className="uppercase">{meta?.label || c.cat}</span><span>{fmt(c.amount)} ({pct.toFixed(0)}%)</span></div>
                                                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${meta?.color || 'bg-slate-500'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                                            </div>
                                        );
                                    })}
                                    {reportStats.byCategory.length === 0 && <p className="text-xs text-slate-400">No expenses logged for this period.</p>}
                                </div>
                            </div>

                            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">Students &amp; Revenue by School</h3>
                                {reportStats.bySchool.map(s => (
                                    <div key={s.name} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                                        <span className="font-bold">{s.name} <span className="text-slate-400">({s.students} active)</span></span>
                                        <span className="font-black text-indigo-600">{fmt(s.collected)} / {fmt(s.billed)}</span>
                                    </div>
                                ))}
                                {reportStats.bySchool.length === 0 && <p className="text-xs text-slate-400">No school data yet.</p>}
                            </div>
                        </div>
                    )}

                    {/* ── COMMUNICATION HUB (BULK SMS) ── */}
                    {tab === 'comms' && (
                        <TransportBulkSmsPanel
                            currentInstitution={{
                                id: smsPricing?.institutionId || currentUser.institutionId || operator.id,
                                name: operator.businessName,
                                institutionCode: smsPricing?.institutionCode || operator.slug || '',
                                smsBalance: smsPricing?.smsBalance ?? operator.smsBalance,
                                customSmsPrice: smsPricing?.customSmsPrice ?? undefined,
                                custom_sms_price: smsPricing?.customSmsPrice ?? undefined,
                                smsUnitPrice: smsPricing?.effectiveSmsUnitPrice ?? undefined,
                                smsConfig: smsPricing?.smsConfig ?? undefined,
                                phoneNumber: operator.phoneNumber,
                                email: operator.email || undefined,
                                location: operator.town,
                            } as any}
                            currentUser={currentUser}
                            smsConfig={smsPricing?.smsConfig ?? undefined}
                            classFilterLabel="School"
                            allClassesLabel="All Schools"
                            students={subscriptions.map(sub => {
                                const rt = routes.find(r => r.id === sub.routeId);
                                return {
                                    id: sub.id,
                                    name: sub.studentName,
                                    admissionNumber: sub.gradeOrClass || undefined,
                                    studentClass: sub.schoolName,
                                    parentPhone: sub.parentPhone,
                                    assignedRouteId: sub.routeId,
                                    assignedVehicleId: rt?.vehicleId || '',
                                    commutePreference:
                                        sub.tripPreference === 'to_school'
                                            ? 'one_way_pickup'
                                            : sub.tripPreference === 'from_school'
                                            ? 'one_way_drop'
                                            : 'round_trip',
                                };
                            })}
                            routes={routes.map(r => ({
                                id: r.id,
                                name: r.routeName,
                                startPoint: r.pickupZone || undefined,
                                bus: r.plateNumber || undefined,
                            }))}
                            vehicles={vehicles.map(v => ({
                                id: v.id,
                                plateNumber: v.plateNumber,
                                model: v.model || undefined,
                                driverName: v.driverName || undefined,
                            }))}
                            smsBalance={smsPricing?.smsBalance ?? operator.smsBalance}
                            onSendSms={(recipient, message, config, units, instId) =>
                                apiService.sendSms(
                                    recipient,
                                    message,
                                    config,
                                    units,
                                    instId || currentUser.institutionId || 'SYSTEM'
                                )
                            }
                        />
                    )}

                    {/* ── PROFILE & SETTINGS ── */}
                    {tab === 'settings' && (
                        <form onSubmit={handleRegisterOrSaveOperator} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-w-2xl">
                            <h3 className="text-sm font-black uppercase tracking-wider">Operator Profile &amp; Payment Settings</h3>
                            <input required value={opBusinessName} onChange={e => setOpBusinessName(e.target.value)} placeholder="Business Name *" className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <input required value={opPhone} onChange={e => setOpPhone(e.target.value)} placeholder="Contact Phone *" className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                                <input value={opMpesa} onChange={e => setOpMpesa(e.target.value)} placeholder="M-Pesa Pay Phone" className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                                <input value={opTown} onChange={e => setOpTown(e.target.value)} placeholder="Town / Area" className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                                <input value={opCounty} onChange={e => setOpCounty(e.target.value)} placeholder="County" className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                            </div>
                            <input value={opNtsa} onChange={e => setOpNtsa(e.target.value)} placeholder="NTSA / PSV Ref" className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border text-sm font-bold" />
                            <button type="submit" disabled={savingOp} className="px-6 py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-60">
                                {savingOp ? 'Saving...' : 'Save Settings'}
                            </button>
                        </form>
                    )}
                </main>
            </div>

            {payBill && (
                <div className="fixed inset-0 z-[800] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPayBill(null)}>
                    <form onSubmit={handleRecordPayment} onClick={e => e.stopPropagation()} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-2xl">
                        <div className="flex justify-between items-center"><h3 className="font-black text-base">Record Payment</h3><button type="button" onClick={() => setPayBill(null)}><X className="w-4 h-4" /></button></div>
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
