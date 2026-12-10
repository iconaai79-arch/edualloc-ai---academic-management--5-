import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Bus, User, Phone, MapPin, ArrowRight, ArrowLeft,
    CheckCircle, Clock, Banknote, Loader2,
    AlertTriangle, Info, Building2, Lock, ShieldCheck,
    FileText, Download, Printer, Users, Edit3, Mail, Check,
    Smartphone, KeyRound, ExternalLink
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { generateStudentStatementPdfDataUri } from '../../services/pdfService';
import { KenyanOfficialStamp } from '../common/KenyanOfficialStamp';
import {
    parseTransportShortPath,
    formatKenyanPhoneLocal,
    formatKenyanPhoneIntl,
    mergeTransportRoutesAndFees,
    TransportEnrollmentTerm,
    getDefaultTransportTerms,
    normalizeTransportTermKey,
    formatPeriodForTerm,
    isSyntheticPortalAdmNo,
} from '../../utils/transportPortalUtils';
import type { CompanyDetails, Institution, OfficialStampConfig } from '../../types';
import type {
    RouteFeeSetting, TripPreference, BillingCycle, BillStatus
} from '../TransportBillingManager';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SubscriptionRequest {
    id?: string;
    institutionId: string;
    studentId?: string;
    studentName: string;
    admissionNumber: string;
    parentName?: string;
    parentPhone: string;
    parentEmail?: string;
    pickupLandmark?: string;
    verificationMethod?: 'otp' | 'phone_match' | 'manual';
    recommendedStudentName?: string;
    nameRecommendationStatus?: 'pending' | 'approved' | 'dismissed';
    routeId: string;
    routeName: string;
    tripPreference: TripPreference;
    billingCycle: BillingCycle;
    baseAmount: number;
    finalAmount: number;
    paymentMethod: 'mpesa_now' | 'pay_later';
    status: BillStatus;
    approvalStatus?: 'pending' | 'approved' | 'rejected';
    rejectionReason?: string;
    approvedAt?: string;
    approvedBy?: string;
    submittedAt: string;
    period: string;
    termKey?: string;
}

interface ExistingTermEnrollment {
    id?: string;
    studentId: string;
    period: string;
    termKey: string;
    routeId: string;
    routeName: string;
    tripPreference: TripPreference;
    billingCycle: BillingCycle;
    finalAmount: number;
    status: BillStatus;
    approvalStatus: string;
    paymentMethod: 'mpesa_now' | 'pay_later';
    submittedAt: string;
}

interface VerifiedChild {
    id: string;
    name: string;
    admissionNumber: string;
    className: string;
    assignedRouteId?: string;
    assignedRouteName?: string;
    existingEnrollments?: ExistingTermEnrollment[];
    pendingNameRecommendation?: {
        currentName: string;
        recommendedName: string;
        requestedAt: string;
        status: string;
    } | null;
}

interface ChildRouteChoice {
    routeId: string;
    tripPref: TripPreference;
    billingCycle: BillingCycle;
}

interface ChildStatementData {
    studentId: string;
    studentName: string;
    admissionNumber: string;
    className: string;
    routeName?: string;
    parentName: string;
    parentPhone: string;
    entries: Array<{ date: string; description: string; debit: number; credit: number; balance: number }>;
    summary: { totalInvoiced: number; totalPaid: number; balance: number };
}

interface PublicTransportSubscriptionViewProps {
    companyDetails?: CompanyDetails;
    institutions?: Institution[];
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PREFERENCE_INFO: Record<TripPreference, { label: string; desc: string; multiplier: number; icon: string }> = {
    round_trip:     { label: 'Round Trip',   desc: 'Morning pickup + Evening drop-off', multiplier: 1.0, icon: '🔄' },
    one_way_pickup: { label: 'Morning Only', desc: 'Morning pickup to school only',     multiplier: 0.6, icon: '🌅' },
    one_way_drop:   { label: 'Evening Only', desc: 'Evening drop-off from school only', multiplier: 0.6, icon: '🌆' },
    none:           { label: 'None',         desc: 'No transport required',             multiplier: 0.0, icon: '❌' },
};

const STEPS = ['Verify', 'Children & Details', 'Routes', 'Review & Pay', 'Statement'];

function formatKES(amount: number): string {
    return `KES ${(Number(amount) || 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const StepDot: React.FC<{ label: string; active: boolean; done: boolean; index: number }> = ({ label, active, done, index }) => (
    <div className="flex flex-col items-center gap-1">
        <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${
                done ? 'bg-emerald-500 text-white' : active ? 'bg-sky-600 text-white ring-4 ring-sky-100' : 'bg-slate-200 text-slate-500'
            }`}
        >
            {done ? <CheckCircle className="w-5 h-5" /> : index + 1}
        </div>
        <span className={`text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${active ? 'text-sky-700' : done ? 'text-emerald-600' : 'text-slate-400'}`}>
            {label}
        </span>
    </div>
);

export const PublicTransportSubscriptionView: React.FC<PublicTransportSubscriptionViewProps> = ({
    companyDetails,
    institutions = [],
}) => {
    const params = new URLSearchParams(window.location.search);
    const queryInstId = params.get('inst') || params.get('institutionId') || '';
    const shortCodeFromPath = parseTransportShortPath(window.location.pathname) || params.get('code') || '';

    const [resolvedInstId, setResolvedInstId] = useState<string>(queryInstId);
    const [resolvedInstitution, setResolvedInstitution] = useState<Institution | null>(null);
    const instId = resolvedInstId || queryInstId;

    const institution = useMemo(() => {
        const cleanInst = (val: string) => String(val || '').trim().toLowerCase().replace(/^inst_/, '');
        const targetClean = cleanInst(instId);
        const fromList = instId
            ? institutions.find(i => i.id === instId || (targetClean && cleanInst(i.id) === targetClean))
            : undefined;
        if (fromList && resolvedInstitution) {
            return { ...fromList, ...resolvedInstitution } as Institution;
        }
        return resolvedInstitution || fromList || undefined;
    }, [institutions, instId, resolvedInstitution]);

    const [loadingConfig, setLoadingConfig] = useState<boolean>(true);
    const hasInstBrandingPending = loadingConfig && !institution;
    const businessName = institution?.name || (hasInstBrandingPending ? 'Transport Portal' : (companyDetails?.companyName || 'EduAI School'));
    const schoolLogoUrl = String(
        (institution as any)?.logoUrl ||
        (institution as any)?.logo_url ||
        (institution as any)?.letterheadConfig?.logoUrl ||
        (institution as any)?.letterhead_config?.logoUrl ||
        (institution as any)?.letterheadUrl ||
        (institution as any)?.letterhead_url ||
        (!institution && !loadingConfig ? (companyDetails?.logoUrl || '') : '')
    ).trim();
    const [logoLoadFailed, setLogoLoadFailed] = useState<boolean>(false);
    useEffect(() => {
        setLogoLoadFailed(false);
    }, [schoolLogoUrl]);
    const showSchoolLogo = Boolean(schoolLogoUrl && !logoLoadFailed);
    const rawMpesaConfig = (institution as any)?.mpesaConfig || (institution as any)?.mpesa_config || (companyDetails as any)?.mpesaConfig || (companyDetails as any)?.mpesa_config || null;
    const mpesaConfig = rawMpesaConfig && (rawMpesaConfig.consumerKey || rawMpesaConfig.consumer_key) ? rawMpesaConfig : undefined;

    // Wizard navigation
    const [step, setStep] = useState<number>(0);

    // Step 0: Verification state
    const [portalRequireOtp, setPortalRequireOtp] = useState<boolean>(false);
    const [lookupPhone, setLookupPhone] = useState<string>('');
    const [otpToken, setOtpToken] = useState<string>('');
    const [otpCode, setOtpCode] = useState<string>('');
    const [otpSentTo, setOtpSentTo] = useState<string>('');
    const [isVerifying, setIsVerifying] = useState<boolean>(false);
    const [verifyError, setVerifyError] = useState<string>('');
    const [notFoundPrompt, setNotFoundPrompt] = useState<boolean>(false);

    // Verified Session & Children
    const [sessionToken, setSessionToken] = useState<string>('');
    const [verificationMethod, setVerificationMethod] = useState<'otp' | 'phone_match' | 'manual'>('phone_match');
    const [linkedChildren, setLinkedChildren] = useState<VerifiedChild[]>([]);
    const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);
    const [availableTerms, setAvailableTerms] = useState<TransportEnrollmentTerm[]>(() => getDefaultTransportTerms());
    const [selectedTermKey, setSelectedTermKey] = useState<string>(() => getDefaultTransportTerms()[0].key);
    const [nameRecommendations, setNameRecommendations] = useState<Record<string, string>>({});
    const [openRecInputId, setOpenRecInputId] = useState<string | null>(null);

    // Manual fallback fields (when unlisted phone)
    const [manualStudentName, setManualStudentName] = useState<string>('');
    const [manualAdmissionNo, setManualAdmissionNo] = useState<string>('');
    const [manualClassName, setManualClassName] = useState<string>('');

    // Editable Parent / Guardian Contact Details
    const [parentName, setParentName] = useState<string>('');
    const [parentPhone, setParentPhone] = useState<string>('');
    const [secondaryPhone, setSecondaryPhone] = useState<string>('');
    const [parentEmail, setParentEmail] = useState<string>('');
    const [pickupLandmark, setPickupLandmark] = useState<string>('');
    const [interestedInTransport, setInterestedInTransport] = useState<boolean>(true);
    const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
    const [profileError, setProfileError] = useState<string>('');

    // Step 2: Routes & Per-Child Selection
    const [routes, setRoutes] = useState<RouteFeeSetting[]>([]);
    const [loadingRoutes, setLoadingRoutes] = useState<boolean>(false);
    const [routeError, setRouteError] = useState<string>('');
    const [sameRouteForAll, setSameRouteForAll] = useState<boolean>(true);
    const [sharedRouteId, setSharedRouteId] = useState<string>('');
    const [sharedTripPref, setSharedTripPref] = useState<TripPreference>('round_trip');
    const [sharedBillingCycle, setSharedBillingCycle] = useState<BillingCycle>('term');
    const [perChildChoices, setPerChildChoices] = useState<Record<string, ChildRouteChoice>>({});

    // Step 3: Payment state
    const [payMethod, setPayMethod] = useState<'mpesa_now' | 'pay_later' | null>(null);
    const [mpesaPhone, setMpesaPhone] = useState<string>('');
    const [customPayAmount, setCustomPayAmount] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [stkStatus, setStkStatus] = useState<'idle' | 'sent' | 'polling' | 'paid' | 'failed'>('idle');
    const [stkProvider, setStkProvider] = useState<'kcb' | 'mpesa'>('kcb');
    const [stkMessage, setStkMessage] = useState<string>('');
    const [checkoutId, setCheckoutId] = useState<string>('');
    const [countdown, setCountdown] = useState<number>(60);
    const [submitError, setSubmitError] = useState<string>('');
    const [submittedSubscriptions, setSubmittedSubscriptions] = useState<SubscriptionRequest[]>([]);

    // Step 4: Statement, Parent Portal Activation & PWA App Install state
    const [statements, setStatements] = useState<ChildStatementData[]>([]);
    const [familySummary, setFamilySummary] = useState<{ totalInvoiced: number; totalPaid: number; balance: number }>({
        totalInvoiced: 0, totalPaid: 0, balance: 0,
    });
    const [loadingStatement, setLoadingStatement] = useState<boolean>(false);
    const [activeStmtIdx, setActiveStmtIdx] = useState<number>(0);
    const [stmtPdfUri, setStmtPdfUri] = useState<string | null>(null);
    const [autoDownloaded, setAutoDownloaded] = useState<boolean>(false);

    // Parent Portal Activation state
    const [portalPassword, setPortalPassword] = useState<string>('');
    const [portalPasswordConfirm, setPortalPasswordConfirm] = useState<string>('');
    const [activatingPortal, setActivatingPortal] = useState<boolean>(false);
    const [activationError, setActivationError] = useState<string>('');
    const [activationStatus, setActivationStatus] = useState<'idle' | 'activated' | 'existing'>('idle');
    const [activatedCredentials, setActivatedCredentials] = useState<{ email?: string; phoneNumber?: string }>({});

    // PWA Install Prompt state
    const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
    const [appInstalled, setAppInstalled] = useState<boolean>(() => {
        try {
            return (
                window.matchMedia('(display-mode: standalone)').matches ||
                Boolean((window.navigator as any).standalone)
            );
        } catch {
            return false;
        }
    });
    const isIosDevice = useMemo(() => {
        try {
            return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
        } catch {
            return false;
        }
    }, []);

    useEffect(() => {
        const handleBeforeInstall = (e: any) => {
            e.preventDefault();
            setDeferredInstallPrompt(e);
        };
        const handleAppInstalled = () => {
            setDeferredInstallPrompt(null);
            setAppInstalled(true);
        };
        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('appinstalled', handleAppInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    // Resolve school by ?inst=... OR branded short path (/t/<code> or /bus/<code>) & load OTP policy
    useEffect(() => {
        if (!queryInstId && !shortCodeFromPath) {
            setLoadingConfig(false);
            return;
        }
        setLoadingConfig(true);
        fetch('/api/system?action=transport_portal_config_get', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...(queryInstId ? { institutionId: queryInstId } : {}),
                ...(shortCodeFromPath ? { shortCode: shortCodeFromPath } : {}),
            }),
        })
            .then(r => r.json())
            .then(data => {
                if (data?.institutionId) setResolvedInstId(String(data.institutionId));
                if (data?.institution) setResolvedInstitution(data.institution);
                setPortalRequireOtp(Boolean(data?.requireOtp));
                if (Array.isArray(data?.routes) && data.routes.length > 0) {
                    setRoutes(data.routes);
                    setSharedRouteId(prev => prev || data.routes[0].routeId);
                }
            })
            .catch(() => setPortalRequireOtp(false))
            .finally(() => setLoadingConfig(false));
    }, [queryInstId, shortCodeFromPath]);

    // Load routes when entering Step 2 (supports Logistics Hub state, DB tables, and local cache)
    useEffect(() => {
        if (step !== 2 || !instId || routes.length > 0) return;
        let cancelled = false;
        setLoadingRoutes(true);
        setRouteError('');

        const loadRoutes = async () => {
            try {
                const resp = await fetch('/api/system?action=transport_portal_get_routes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ institutionId: instId }),
                });
                const payload = await resp.json().catch(() => ({}));
                if (!cancelled && Array.isArray(payload?.routes) && payload.routes.length > 0) {
                    setRoutes(payload.routes);
                    if (!sharedRouteId) setSharedRouteId(payload.routes[0].routeId);
                    setLoadingRoutes(false);
                    return;
                }
            } catch {}

            try {
                const tableData = await apiService.fetchModuleRecords('transport_route_fee_settings', instId).catch(() => []);
                let localBusRoutes: any[] = [];
                let localFees: any[] = [];
                try {
                    const br = localStorage.getItem(`eduai_transport_bus_routes_${instId}`);
                    if (br) localBusRoutes = JSON.parse(br);
                } catch {}
                try {
                    const lf = localStorage.getItem(`eduai_transport_route_fee_settings_${instId}`);
                    if (lf) localFees = JSON.parse(lf);
                } catch {}

                const merged = mergeTransportRoutesAndFees(
                    localBusRoutes,
                    [...(Array.isArray(tableData) ? tableData : []), ...localFees]
                ) as RouteFeeSetting[];

                if (!cancelled) {
                    if (merged.length > 0) {
                        setRoutes(merged);
                        if (!sharedRouteId) setSharedRouteId(merged[0].routeId);
                    } else {
                        setRouteError('No routes configured yet. Contact the school administrator.');
                    }
                }
            } catch {
                if (!cancelled) setRouteError('Could not load routes. Please try again.');
            } finally {
                if (!cancelled) setLoadingRoutes(false);
            }
        };

        loadRoutes();
        return () => { cancelled = true; };
    }, [step, instId, routes.length, sharedRouteId]);

    // Active enrolled students list (verified or single manual)
    const activeStudents = useMemo<VerifiedChild[]>(() => {
        if (verificationMethod === 'manual') {
            return [
                {
                    id: 'manual_student',
                    name: manualStudentName.trim() || 'Student',
                    admissionNumber: manualAdmissionNo.trim() || '',
                    className: manualClassName.trim() || '',
                },
            ];
        }
        return linkedChildren.filter(c => selectedChildIds.includes(c.id));
    }, [verificationMethod, manualStudentName, manualAdmissionNo, manualClassName, linkedChildren, selectedChildIds]);

    const selectedTerm = useMemo<TransportEnrollmentTerm>(() => {
        return availableTerms.find(t => t.key === selectedTermKey) || availableTerms[0] || getDefaultTransportTerms()[0];
    }, [availableTerms, selectedTermKey]);

    const otherTerm = useMemo<TransportEnrollmentTerm | null>(() => {
        return availableTerms.find(t => t.key !== selectedTerm.key) || null;
    }, [availableTerms, selectedTerm]);

    const getChildEnrollmentForTerm = useCallback((child: VerifiedChild, termKey: string): ExistingTermEnrollment | undefined => {
        const target = normalizeTransportTermKey(termKey) || termKey;
        return (child.existingEnrollments || []).find(e => {
            const ek = normalizeTransportTermKey(e.termKey || e.period) || e.termKey;
            return ek === target;
        });
    }, []);

    const eligibleChildrenForSelectedTerm = useMemo(() => {
        return linkedChildren.filter(c => !getChildEnrollmentForTerm(c, selectedTerm.key));
    }, [linkedChildren, selectedTerm.key, getChildEnrollmentForTerm]);

    const allChildrenEnrolledForSelectedTerm = useMemo(() => {
        return verificationMethod !== 'manual' && linkedChildren.length > 0 && eligibleChildrenForSelectedTerm.length === 0;
    }, [verificationMethod, linkedChildren.length, eligibleChildrenForSelectedTerm.length]);

    const computeFareForConfig = useCallback(
        (routeId: string, tripPref: TripPreference, cycle: BillingCycle) => {
            const route = routes.find(r => r.routeId === routeId);
            if (!route || tripPref === 'none') return { route: null, baseAmount: 0, finalAmount: 0 };
            const baseAmount = cycle === 'term' ? route.termFee : route.monthlyFee;
            const oneWayPct = route.oneWayPercentage ?? 60;
            const multiplier =
                tripPref === 'one_way_pickup' || tripPref === 'one_way_drop'
                    ? oneWayPct / 100
                    : PREFERENCE_INFO[tripPref]?.multiplier ?? 1.0;
            return {
                route,
                baseAmount: Math.round(baseAmount),
                finalAmount: Math.round(baseAmount * multiplier),
            };
        },
        [routes]
    );

    const enrolledAllocations = useMemo(() => {
        return activeStudents.map(child => {
            const custom = perChildChoices[child.id];
            const routeId = !sameRouteForAll && custom?.routeId ? custom.routeId : sharedRouteId;
            const tripPref = !sameRouteForAll && custom?.tripPref ? custom.tripPref : sharedTripPref;
            const billingCycle = !sameRouteForAll && custom?.billingCycle ? custom.billingCycle : sharedBillingCycle;
            const fare = computeFareForConfig(routeId, tripPref, billingCycle);
            return {
                child,
                routeId,
                routeName: fare.route?.routeName || '',
                tripPref,
                billingCycle,
                baseAmount: fare.baseAmount,
                finalAmount: fare.finalAmount,
            };
        });
    }, [activeStudents, perChildChoices, sameRouteForAll, sharedRouteId, sharedTripPref, sharedBillingCycle, computeFareForConfig]);

    const grandTotalAmount = useMemo(
        () => enrolledAllocations.reduce((s, a) => s + a.finalAmount, 0),
        [enrolledAllocations]
    );

    const effectivePayAmount = useMemo(() => {
        const trimmed = customPayAmount.trim();
        if (trimmed !== '') {
            const parsed = Number(trimmed);
            return Number.isFinite(parsed) ? Math.round(parsed) : 0;
        }
        return grandTotalAmount;
    }, [customPayAmount, grandTotalAmount]);

    // STK Push timer & polling
    useEffect(() => {
        if (stkStatus !== 'sent' && stkStatus !== 'polling') return;
        if (countdown <= 0) {
            setStkStatus('failed');
            setStkMessage('Payment timed out. Please retry or choose Skip & Pay Later.');
            return;
        }
        const t = setTimeout(() => setCountdown(c => c - 1), 1000);
        return () => clearTimeout(t);
    }, [stkStatus, countdown]);

    useEffect(() => {
        if (stkStatus !== 'polling' || !checkoutId) return;
        const interval = setInterval(async () => {
            try {
                const result = await apiService.checkMpesaStkStatus(checkoutId, mpesaConfig, instId, stkProvider);
                const resCode = result?.ResultCode ?? result?.data?.ResultCode;
                if (result?.status === 'completed' || String(resCode) === '0') {
                    clearInterval(interval);
                    setStkStatus('paid');
                    setStkMessage('Payment confirmed!');
                    setStep(4);
                } else if (result?.status === 'failed' || (resCode !== undefined && resCode !== null && String(resCode) !== '0')) {
                    clearInterval(interval);
                    setStkStatus('failed');
                    setStkMessage(result?.ResultDesc || 'Payment failed or cancelled.');
                }
            } catch {}
        }, 3000);
        return () => clearInterval(interval);
    }, [stkStatus, checkoutId, mpesaConfig, instId, stkProvider]);

    // Step 4: Load Statement & Auto-Generate PDF
    const triggerPdfDownload = useCallback((uri: string, studentName: string) => {
        try {
            const link = document.createElement('a');
            link.href = uri;
            const safeName = (studentName || 'Parent').replace(/[^a-zA-Z0-9_-]+/g, '_');
            link.download = `Parent_Statement_${safeName}_${new Date().toISOString().split('T')[0]}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.warn('Auto-download skipped by browser:', err);
        }
    }, []);

    const effectiveInstitution = useMemo<Institution>(() => {
        if (institution) return institution;
        return {
            id: instId || 'inst',
            name: businessName,
            logoUrl: schoolLogoUrl || undefined,
            letterheadConfig: companyDetails?.letterheadConfig,
        } as Institution;
    }, [institution, instId, businessName, schoolLogoUrl, companyDetails]);

    useEffect(() => {
        if (step !== 4) return;
        let cancelled = false;

        const buildAndDownloadPdf = async (stmtList: ChildStatementData[]) => {
            const first = stmtList[activeStmtIdx] || stmtList[0];
            if (!first) return;
            try {
                const uri = await generateStudentStatementPdfDataUri(
                    {
                        id: first.studentId,
                        name: first.studentName,
                        admissionNumber: first.admissionNumber,
                        className: first.className,
                        routeName: first.routeName,
                        parentName: first.parentName || parentName,
                        parentPhone: first.parentPhone || parentPhone,
                    },
                    first.entries,
                    first.summary,
                    effectiveInstitution,
                    companyDetails,
                    effectiveInstitution.logoUrl || companyDetails?.logoUrl,
                    'Self-Service Parent Portal'
                );
                if (!cancelled && uri) {
                    setStmtPdfUri(uri);
                    if (!autoDownloaded) {
                        setAutoDownloaded(true);
                        triggerPdfDownload(uri, first.studentName);
                    }
                }
            } catch (e) {
                console.warn('[TransportPortal] PDF generation failed:', e);
            }
        };

        const enrichStmt = (st: ChildStatementData): ChildStatementData => {
            const matchedChild = linkedChildren.find(c =>
                (st.studentId && c.id === st.studentId) ||
                (!isSyntheticPortalAdmNo(st.admissionNumber) && c.admissionNumber && c.admissionNumber.toLowerCase() === st.admissionNumber.toLowerCase()) ||
                (st.studentName && c.name.trim().toLowerCase() === st.studentName.trim().toLowerCase())
            );
            const matchedSub = submittedSubscriptions.find(sub =>
                (st.studentId && sub.studentId === st.studentId) ||
                (st.studentName && sub.studentName.trim().toLowerCase() === st.studentName.trim().toLowerCase())
            );
            const matchedAlloc = enrolledAllocations.find(a =>
                (st.studentId && a.child.id === st.studentId) ||
                (st.studentName && a.child.name.trim().toLowerCase() === st.studentName.trim().toLowerCase())
            );
            const realAdm = !isSyntheticPortalAdmNo(st.admissionNumber)
                ? st.admissionNumber
                : (matchedChild?.admissionNumber && !isSyntheticPortalAdmNo(matchedChild.admissionNumber)
                    ? matchedChild.admissionNumber
                    : (matchedSub?.admissionNumber && !isSyntheticPortalAdmNo(matchedSub.admissionNumber) ? matchedSub.admissionNumber : ''));
            const realClass = (st.className && st.className !== 'Transport Enrolment' && st.className !== 'New Enrolment')
                ? st.className
                : (matchedChild?.className || manualClassName.trim() || '');
            const realRoute = st.routeName || matchedSub?.routeName || matchedAlloc?.routeName || matchedChild?.assignedRouteName || undefined;
            return {
                ...st,
                admissionNumber: realAdm,
                className: realClass,
                routeName: realRoute,
            };
        };

        const loadStatements = async () => {
            if (sessionToken && verificationMethod !== 'manual') {
                setLoadingStatement(true);
                try {
                    const resp = await fetch('/api/system?action=transport_portal_get_statement', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            institutionId: instId,
                            sessionToken,
                            studentIds: selectedChildIds,
                        }),
                    });
                    const data = await resp.json();
                    if (!cancelled && data?.success && Array.isArray(data.statements) && data.statements.length > 0) {
                        const enriched = data.statements.map(enrichStmt);
                        setStatements(enriched);
                        setFamilySummary(data.familySummary || { totalInvoiced: 0, totalPaid: 0, balance: 0 });
                        await buildAndDownloadPdf(enriched);
                        setLoadingStatement(false);
                        return;
                    }
                } catch (e) {
                    console.warn('[TransportPortal] Statement fetch fallback:', e);
                }
                if (!cancelled) setLoadingStatement(false);
            }

            // Fallback statement constructed from submitted subscriptions (e.g. manual flow)
            const localStmts: ChildStatementData[] = submittedSubscriptions.map((sub, idx) => {
                const isPaid = sub.status === 'paid' || stkStatus === 'paid';
                const matchedChild = linkedChildren.find(c =>
                    (sub.studentId && c.id === sub.studentId) ||
                    (sub.admissionNumber && !isSyntheticPortalAdmNo(sub.admissionNumber) && c.admissionNumber.toLowerCase() === sub.admissionNumber.toLowerCase()) ||
                    (sub.studentName && c.name.trim().toLowerCase() === sub.studentName.trim().toLowerCase())
                );
                const resolvedAdm = !isSyntheticPortalAdmNo(sub.admissionNumber)
                    ? sub.admissionNumber
                    : (matchedChild?.admissionNumber && !isSyntheticPortalAdmNo(matchedChild.admissionNumber) ? matchedChild.admissionNumber : '');
                const resolvedClass = matchedChild?.className || manualClassName.trim() || '';
                const entries = [
                    {
                        date: sub.submittedAt.slice(0, 10),
                        description: `Transport Fee: ${sub.routeName} (${sub.period})`,
                        debit: sub.finalAmount,
                        credit: 0,
                        balance: sub.finalAmount,
                    },
                    ...(isPaid
                        ? [{
                            date: sub.submittedAt.slice(0, 10),
                            description: 'M-Pesa Payment Confirmed',
                            debit: 0,
                            credit: sub.finalAmount,
                            balance: 0,
                        }]
                        : []),
                ];
                const paid = isPaid ? sub.finalAmount : 0;
                return enrichStmt({
                    studentId: sub.studentId || matchedChild?.id || `manual_${idx}`,
                    studentName: sub.studentName,
                    admissionNumber: resolvedAdm,
                    className: resolvedClass,
                    routeName: sub.routeName,
                    parentName: sub.parentName || parentName,
                    parentPhone: sub.parentPhone,
                    entries,
                    summary: { totalInvoiced: sub.finalAmount, totalPaid: paid, balance: Math.max(0, sub.finalAmount - paid) },
                });
            });
            if (!cancelled) {
                setStatements(localStmts);
                const totInv = localStmts.reduce((s, st) => s + st.summary.totalInvoiced, 0);
                const totPd = localStmts.reduce((s, st) => s + st.summary.totalPaid, 0);
                setFamilySummary({ totalInvoiced: totInv, totalPaid: totPd, balance: Math.max(0, totInv - totPd) });
                await buildAndDownloadPdf(localStmts);
            }
        };

        loadStatements();
        return () => { cancelled = true; };
    }, [step, sessionToken, verificationMethod, instId, selectedChildIds, submittedSubscriptions, stkStatus, activeStmtIdx, effectiveInstitution, companyDetails, parentName, parentPhone, autoDownloaded, triggerPdfDownload, linkedChildren, enrolledAllocations, manualClassName]);

    // ── Handlers ───────────────────────────────────────────────────────────────

    const applyVerifiedPayload = (data: any, fallbackPhone: string) => {
        const kids: VerifiedChild[] = Array.isArray(data.children) ? data.children : [];
        const prof = data.parentProfile || {};
        const terms: TransportEnrollmentTerm[] =
            Array.isArray(data.availableTerms) && data.availableTerms.length > 0
                ? data.availableTerms
                : getDefaultTransportTerms();
        const curTerm = terms[0];
        const nxtTerm = terms[1];
        const hasForTerm = (kid: VerifiedChild, tKey: string) =>
            (kid.existingEnrollments || []).some(e => (normalizeTransportTermKey(e.termKey || e.period) || e.termKey) === tKey);

        const allInCurrent = kids.length > 0 && kids.every(k => hasForTerm(k, curTerm.key));
        const anyOpenInNext = nxtTerm ? kids.some(k => !hasForTerm(k, nxtTerm.key)) : false;
        const chosenTermKey = allInCurrent && anyOpenInNext && nxtTerm ? nxtTerm.key : curTerm.key;

        setAvailableTerms(terms);
        setSelectedTermKey(chosenTermKey);
        setSessionToken(data.sessionToken || '');
        setVerificationMethod(data.verificationMethod || 'phone_match');
        setLinkedChildren(kids);
        setSelectedChildIds(kids.filter(k => !hasForTerm(k, chosenTermKey)).map(k => k.id));
        setParentName(prof.parentName || '');
        setParentPhone(prof.parentPhone || formatKenyanPhoneLocal(fallbackPhone));
        setSecondaryPhone(prof.secondaryPhone || '');
        setParentEmail(prof.parentEmail || '');
        setPickupLandmark(prof.pickupLandmark || '');
        setNotFoundPrompt(false);
        setVerifyError('');
        setStep(1);
    };

    const handleSelectTerm = (termKey: string) => {
        setSelectedTermKey(termKey);
        setProfileError('');
        if (verificationMethod !== 'manual') {
            setSelectedChildIds(
                linkedChildren
                    .filter(c => !getChildEnrollmentForTerm(c, termKey))
                    .map(c => c.id)
            );
        }
    };

    const handleViewExistingStatement = (termKey: string) => {
        const enrolledKids = linkedChildren.filter(c => Boolean(getChildEnrollmentForTerm(c, termKey)));
        const targetKids = enrolledKids.length > 0 ? enrolledKids : linkedChildren;
        const subs: SubscriptionRequest[] = targetKids
            .map(kid => {
                const enr = getChildEnrollmentForTerm(kid, termKey);
                if (!enr) return null;
                return {
                    id: enr.id,
                    institutionId: instId,
                    studentId: kid.id,
                    studentName: kid.name,
                    admissionNumber: kid.admissionNumber,
                    parentName: parentName.trim() || undefined,
                    parentPhone: parentPhone.trim(),
                    parentEmail: parentEmail.trim() || undefined,
                    pickupLandmark: pickupLandmark.trim() || undefined,
                    verificationMethod,
                    routeId: enr.routeId,
                    routeName: enr.routeName,
                    tripPreference: enr.tripPreference || 'round_trip',
                    billingCycle: enr.billingCycle || 'term',
                    baseAmount: enr.finalAmount,
                    finalAmount: enr.finalAmount,
                    paymentMethod: enr.paymentMethod || 'pay_later',
                    status: enr.status || 'pending',
                    approvalStatus: (enr.approvalStatus as any) || 'pending',
                    submittedAt: enr.submittedAt || new Date().toISOString(),
                    period: enr.period,
                    termKey: enr.termKey,
                } as SubscriptionRequest;
            })
            .filter(Boolean) as SubscriptionRequest[];
        if (targetKids.length > 0) {
            setSelectedChildIds(targetKids.map(k => k.id));
        }
        setSubmittedSubscriptions(subs);
        setAutoDownloaded(false);
        setStep(4);
    };

    const handlePhoneLookup = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        if (!instId) {
            setVerifyError('Missing institution link (?inst=...). Contact your school.');
            return;
        }
        const cleanPhone = lookupPhone.trim();
        if (cleanPhone.replace(/\D/g, '').length < 9) {
            setVerifyError('Please enter a valid 9+ digit parent phone number.');
            return;
        }

        setIsVerifying(true);
        setVerifyError('');
        setNotFoundPrompt(false);

        try {
            const resp = await fetch('/api/system?action=transport_portal_verify_phone', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ institutionId: instId, phone: cleanPhone }),
            });
            const data = await resp.json();
            if (!resp.ok) {
                throw new Error(data?.error || 'Verification failed.');
            }
            if (!data.found) {
                setNotFoundPrompt(true);
                setVerifyError(data.message || 'No student records matched that phone number.');
                return;
            }
            if (data.otpRequired) {
                setOtpToken(data.otpToken || '');
                setOtpSentTo(data.maskedPhone || cleanPhone);
                setOtpCode('');
            } else {
                applyVerifiedPayload(data, cleanPhone);
            }
        } catch (err: any) {
            setVerifyError(err?.message || 'Unable to verify phone right now.');
        } finally {
            setIsVerifying(false);
        }
    };

    const verifyOtpCode = useCallback(async (rawCode: string) => {
        const cleanCode = String(rawCode || '').trim();
        if (cleanCode.length < 4) {
            setVerifyError('Enter the 6-digit SMS code sent to your phone.');
            return;
        }
        setIsVerifying(true);
        setVerifyError('');
        try {
            const resp = await fetch('/api/system?action=transport_portal_verify_otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    institutionId: instId,
                    phone: lookupPhone.trim(),
                    otpCode: cleanCode,
                    otpToken,
                }),
            });
            const data = await resp.json();
            if (!resp.ok || !data.verified) {
                throw new Error(data?.error || 'Invalid OTP code.');
            }
            applyVerifiedPayload(data, lookupPhone.trim());
        } catch (err: any) {
            setVerifyError(err?.message || 'OTP verification failed.');
        } finally {
            setIsVerifying(false);
        }
    }, [instId, lookupPhone, otpToken, applyVerifiedPayload]);

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isVerifying) return;
        await verifyOtpCode(otpCode);
    };

    const extractOtpDigits = useCallback((raw: string): string => {
        const sixDigitMatch = String(raw || '').match(/\b(\d{6})\b/);
        if (sixDigitMatch?.[1]) return sixDigitMatch[1];
        return String(raw || '').replace(/\D/g, '').slice(0, 6);
    }, []);

    // WebOTP API: automatically read SMS OTP on supported mobile browsers (e.g. Android Chrome)
    useEffect(() => {
        if (step !== 0 || !otpToken || typeof window === 'undefined') return;
        if (!('OTPCredential' in window) || !navigator.credentials?.get) return;
        const ac = new AbortController();
        (navigator.credentials as any)
            .get({ otp: { transport: ['sms'] }, signal: ac.signal })
            .then((otp: any) => {
                const code = extractOtpDigits(otp?.code || '');
                if (code) {
                    setOtpCode(code);
                    if (code.length === 6) {
                        verifyOtpCode(code);
                    }
                }
            })
            .catch(() => {});
        return () => ac.abort();
    }, [step, otpToken, extractOtpDigits, verifyOtpCode]);

    const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const pasted = e.clipboardData?.getData('text') || '';
        const extracted = extractOtpDigits(pasted);
        if (!extracted) return;
        e.preventDefault();
        setOtpCode(extracted);
        if (extracted.length === 6 && !isVerifying) {
            verifyOtpCode(extracted);
        }
    };

    const handleClipboardPasteOtp = async () => {
        setVerifyError('');
        try {
            if (!navigator.clipboard?.readText) {
                setVerifyError('Tap the code box and use Paste from your keyboard.');
                return;
            }
            const text = await navigator.clipboard.readText();
            const extracted = extractOtpDigits(text);
            if (!extracted) {
                setVerifyError('No verification digits found in clipboard.');
                return;
            }
            setOtpCode(extracted);
            if (extracted.length === 6 && !isVerifying) {
                verifyOtpCode(extracted);
            }
        } catch {
            setVerifyError('Clipboard access blocked — long-press the code box and tap Paste.');
        }
    };

    const handleStartManualFallback = () => {
        setVerificationMethod('manual');
        setSessionToken('');
        setParentPhone(lookupPhone.trim());
        setVerifyError('');
        setNotFoundPrompt(false);
        setStep(1);
    };

    const handleConfirmProfileAndNext = async (skipTransport: boolean = false) => {
        setProfileError('');
        if (verificationMethod === 'manual') {
            if (manualStudentName.trim().length < 2 || manualAdmissionNo.trim().length < 2 || parentPhone.trim().length < 9) {
                setProfileError('Enter student name, admission number, and parent phone number.');
                return;
            }
            if (skipTransport) {
                setSubmittedSubscriptions([]);
                setAutoDownloaded(false);
                setStep(4);
                return;
            }
            setStep(2);
            return;
        }

        if (selectedChildIds.length === 0) {
            setProfileError('Select at least one child to continue.');
            return;
        }
        if (parentPhone.trim().replace(/\D/g, '').length < 9) {
            setProfileError('Parent primary phone number must be valid.');
            return;
        }

        setIsSavingProfile(true);
        try {
            const studentRecommendations = selectedChildIds
                .filter(id => (nameRecommendations[id] || '').trim().length >= 2)
                .map(id => ({ studentId: id, recommendedName: nameRecommendations[id].trim() }));

            const resp = await fetch('/api/system?action=transport_portal_update_profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    institutionId: instId,
                    sessionToken,
                    parentName: parentName.trim(),
                    parentPhone: parentPhone.trim(),
                    secondaryPhone: secondaryPhone.trim(),
                    parentEmail: parentEmail.trim(),
                    ...(skipTransport ? {} : { pickupLandmark: pickupLandmark.trim() }),
                    studentRecommendations,
                }),
            });
            const data = await resp.json();
            if (!resp.ok) {
                throw new Error(data?.error || 'Could not save updated parent details.');
            }
            if (skipTransport) {
                setSubmittedSubscriptions([]);
                setAutoDownloaded(false);
                setStep(4);
            } else {
                setStep(2);
            }
        } catch (err: any) {
            setProfileError(err?.message || 'Failed to update contact details.');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const saveSubscriptions = useCallback(async (method: 'mpesa_now' | 'pay_later', invoiceStatus: BillStatus) => {
        const nowIso = new Date().toISOString();
        const savedList: SubscriptionRequest[] = [];

        for (const alloc of enrolledAllocations) {
            const period = formatPeriodForTerm(selectedTerm, alloc.billingCycle);
            const termKey = selectedTerm.key;
            const subId = `SUB-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
            const recName = (nameRecommendations[alloc.child.id] || alloc.child.pendingNameRecommendation?.recommendedName || '').trim();
            const hasRec = Boolean(recName && recName.toLowerCase() !== alloc.child.name.toLowerCase());

            const payload: any = {
                id: subId,
                institutionId: instId,
                studentId: alloc.child.id !== 'manual_student' ? alloc.child.id : undefined,
                studentName: alloc.child.name,
                admissionNumber: alloc.child.admissionNumber,
                parentName: parentName.trim() || undefined,
                parentPhone: parentPhone.trim(),
                parentEmail: parentEmail.trim() || undefined,
                pickupLandmark: pickupLandmark.trim() || undefined,
                verificationMethod,
                recommendedStudentName: hasRec ? recName : undefined,
                nameRecommendationStatus: hasRec ? 'pending' : undefined,
                routeId: alloc.routeId,
                routeName: alloc.routeName,
                tripPreference: alloc.tripPref,
                billingCycle: alloc.billingCycle,
                baseAmount: alloc.baseAmount,
                finalAmount: alloc.finalAmount,
                paymentMethod: method,
                status: invoiceStatus,
                approvalStatus: 'pending',
                submittedAt: nowIso,
                period,
                termKey,
                term_key: termKey,
                metadata: { termKey },
            };

            try {
                await apiService.saveModuleRecord('transport_subscription_requests', payload);
            } catch (e: any) {
                const msg = String(e?.message || e || '');
                if (/already enrolled|ALREADY_ENROLLED_FOR_TERM|409/i.test(msg)) {
                    throw new Error(msg);
                }
                console.warn('Subscription save non-fatal:', e);
            }

            savedList.push(payload);

            try {
                await apiService.saveModuleRecord('transport_fee_invoices', {
                    studentId: payload.studentId,
                    studentName: payload.studentName,
                    admissionNumber: payload.admissionNumber,
                    routeId: payload.routeId,
                    routeName: payload.routeName,
                    preference: payload.tripPreference,
                    billingCycle: payload.billingCycle,
                    period,
                    termKey,
                    term_key: termKey,
                    baseAmount: payload.baseAmount,
                    discountAmount: 0,
                    finalAmount: payload.finalAmount,
                    status: invoiceStatus,
                    issuedDate: nowIso.split('T')[0],
                    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                    parentPhone: payload.parentPhone,
                    institutionId: instId,
                    metadata: { termKey, subscriptionId: subId },
                });
            } catch (e) {
                console.warn('Transport invoice save non-fatal:', e);
            }
        }

        setSubmittedSubscriptions(savedList);
        setLinkedChildren(prev =>
            prev.map(child => {
                const matchSub = savedList.find(s => s.studentId === child.id);
                if (!matchSub) return child;
                const nextEnr: ExistingTermEnrollment = {
                    id: matchSub.id,
                    studentId: child.id,
                    period: matchSub.period,
                    termKey: selectedTerm.key,
                    routeId: matchSub.routeId,
                    routeName: matchSub.routeName,
                    tripPreference: matchSub.tripPreference,
                    billingCycle: matchSub.billingCycle,
                    finalAmount: matchSub.finalAmount,
                    status: matchSub.status,
                    approvalStatus: matchSub.approvalStatus || 'pending',
                    paymentMethod: matchSub.paymentMethod,
                    submittedAt: matchSub.submittedAt,
                };
                const existing = child.existingEnrollments || [];
                if (existing.some(e => e.termKey === selectedTerm.key)) return child;
                return { ...child, existingEnrollments: [nextEnr, ...existing] };
            })
        );

        try {
            const childNames = enrolledAllocations.map(a => a.child.name).join(', ');
            const initiatedAmt = method === 'mpesa_now' && effectivePayAmount > 0 ? effectivePayAmount : grandTotalAmount;
            const smsText = method === 'pay_later'
                ? `Dear ${parentName || 'Parent'}, transport enrolment for ${childNames} (${selectedTerm.label}, ${formatKES(grandTotalAmount)}) has been added to the school fee statement. - ${businessName}`
                : `Dear ${parentName || 'Parent'}, transport payment request of ${formatKES(initiatedAmt)} for ${childNames} (${selectedTerm.label}) initiated. Download your statement on the portal. - ${businessName}`;
            await apiService.sendSms(formatKenyanPhoneIntl(parentPhone), smsText, undefined, 1, instId);
        } catch {}
    }, [enrolledAllocations, selectedTerm, nameRecommendations, instId, parentName, parentPhone, parentEmail, pickupLandmark, verificationMethod, grandTotalAmount, effectivePayAmount, businessName]);

    const handlePayLater = async () => {
        setIsSubmitting(true);
        setSubmitError('');
        try {
            await saveSubscriptions('pay_later', 'pending');
            setStep(4);
        } catch (e: any) {
            setSubmitError(e?.message || 'Submission failed. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleStkPush = async () => {
        const phone = (mpesaPhone || parentPhone).trim();
        if (!phone) {
            setStkMessage('Enter your M-Pesa phone number.');
            return;
        }
        if (!Number.isFinite(effectivePayAmount) || effectivePayAmount < 1) {
            setStkStatus('failed');
            setStkMessage('Please enter a valid payment amount (at least KES 1).');
            return;
        }
        setIsSubmitting(true);
        setStkStatus('sent');
        setStkMessage(`STK Push for ${formatKES(effectivePayAmount)} sent to your phone. Enter your M-Pesa PIN...`);
        setCountdown(60);
        setSubmitError('');
        try {
            const firstAdm = enrolledAllocations[0]?.child.admissionNumber || 'TRANSPORT';
            const res = await apiService.initiateMpesaStkPush({
                phoneNumber: formatKenyanPhoneIntl(phone),
                amount: Math.max(1, effectivePayAmount),
                accountReference: `TRANSPORT-${firstAdm}`,
                transactionDesc: `School Transport (${enrolledAllocations.length} student${enrolledAllocations.length > 1 ? 's' : ''})`,
                institutionId: instId,
                payerName: parentName || 'Parent',
                preferKcb: true,
                config: mpesaConfig,
                metadata: {
                    type: 'transport_fee',
                    studentIds: enrolledAllocations.map(a => a.child.id),
                    desiredAmount: effectivePayAmount,
                },
            });
            const reqCheckoutId = res?.CheckoutRequestID || res?.checkoutRequestId || res?.data?.CheckoutRequestID || res?.data?.checkoutRequestId;
            if (res?.success !== false && reqCheckoutId) {
                const usedProvider: 'kcb' | 'mpesa' = res?.provider === 'mpesa' ? 'mpesa' : 'kcb';
                setStkProvider(usedProvider);
                setStkMessage(res?.message || (usedProvider === 'kcb'
                    ? 'KCB M-Pesa STK Push sent to your phone. Enter your M-Pesa PIN...'
                    : 'STK Push sent to your phone. Enter your M-Pesa PIN...'));
                setCheckoutId(reqCheckoutId);
                setStkStatus('polling');
                await saveSubscriptions('mpesa_now', 'pending');
            } else {
                throw new Error(res?.CustomerMessage || res?.message || res?.error || 'STK Push failed');
            }
        } catch (e: any) {
            setStkStatus('failed');
            setStkMessage(e?.message || 'M-Pesa request failed.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const canProceedRoutes = useMemo(() => {
        if (enrolledAllocations.length === 0) return false;
        return enrolledAllocations.every(a => Boolean(a.routeId && a.tripPref !== 'none'));
    }, [enrolledAllocations]);

    // ── Render Steps ───────────────────────────────────────────────────────────

    const renderStep0 = () => (
        <div className="space-y-6">
            <div className="text-center space-y-2">
                {showSchoolLogo ? (
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-white border border-slate-200 shadow-sm p-2 flex items-center justify-center overflow-hidden">
                        <img
                            src={schoolLogoUrl}
                            alt={`${businessName} Logo`}
                            onError={() => setLogoLoadFailed(true)}
                            className="w-full h-full object-contain"
                        />
                    </div>
                ) : (
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-sky-100 flex items-center justify-center">
                        <Building2 className="w-8 h-8 text-sky-600" />
                    </div>
                )}
                <h2 className="text-xl font-black uppercase tracking-widest text-slate-800">{businessName}</h2>
                <p className="text-xs text-slate-500 font-medium">
                    Enter the parent phone number on file with the school to retrieve your linked children.
                </p>
                {!loadingConfig && (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        portalRequireOtp
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {portalRequireOtp ? 'SMS OTP Verification Required' : 'Direct Phone Lookup Active'}
                    </span>
                )}
            </div>

            {!instId && !loadingConfig && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800 text-xs flex gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>Invalid link — missing or unrecognized school code. Please request a valid link from your school.</span>
                </div>
            )}

            {!otpToken ? (
                <form onSubmit={handlePhoneLookup} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-widest text-slate-600 mb-1.5">
                            Parent / Guardian Phone Number *
                        </label>
                        <div className="relative">
                            <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="tel"
                                required
                                value={lookupPhone}
                                onChange={e => setLookupPhone(e.target.value)}
                                placeholder="e.g. 0725272487, 725272487, or +254725272487"
                                className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-800 font-semibold"
                            />
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            Works with any format: <strong>07...</strong>, <strong>7...</strong> (9 digits), or <strong>+254...</strong>.
                        </p>
                    </div>

                    {verifyError && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-amber-900 text-xs space-y-2">
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
                                <span>{verifyError}</span>
                            </div>
                            {notFoundPrompt && (
                                <button
                                    type="button"
                                    onClick={handleStartManualFallback}
                                    className="w-full py-2 px-3 bg-white border border-amber-300 text-amber-900 rounded-lg font-bold hover:bg-amber-100 transition-all text-xs"
                                >
                                    Number Not Listed? Continue with Manual Request →
                                </button>
                            )}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={!instId || isVerifying || loadingConfig}
                        className="w-full py-3.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white font-black rounded-xl text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-sky-600/20"
                    >
                        {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                        {portalRequireOtp ? 'Send SMS Verification Code' : 'Verify Phone & Find Children'}
                    </button>
                </form>
            ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 text-sky-900 text-xs flex items-center gap-2">
                        <Info className="w-4 h-4 flex-shrink-0 text-sky-600" />
                        <span>Enter the 6-digit SMS code sent to <strong>{otpSentTo}</strong>.</span>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold uppercase tracking-widest text-slate-600">
                                Verification Code (OTP) *
                            </label>
                            <button
                                type="button"
                                onClick={handleClipboardPasteOtp}
                                className="text-[11px] font-black uppercase tracking-wider text-sky-600 hover:text-sky-700 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors"
                            >
                                Paste Code
                            </button>
                        </div>
                        <input
                            type="text"
                            name="otp"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            pattern="[0-9]*"
                            autoFocus
                            maxLength={6}
                            value={otpCode}
                            onPaste={handleOtpPaste}
                            onChange={e => {
                                const cleaned = extractOtpDigits(e.target.value);
                                setOtpCode(cleaned);
                                if (cleaned.length === 6 && !isVerifying) {
                                    verifyOtpCode(cleaned);
                                }
                            }}
                            placeholder="123456"
                            className="w-full py-3 px-4 border border-slate-200 rounded-xl text-center text-2xl font-black tracking-[0.4em] text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                    </div>

                    {verifyError && (
                        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 text-xs flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                            <span>{verifyError}</span>
                        </div>
                    )}

                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => { setOtpToken(''); setOtpCode(''); setVerifyError(''); }}
                            className="px-4 py-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                            Change Phone
                        </button>
                        <button
                            type="submit"
                            disabled={isVerifying || otpCode.length < 4}
                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                        >
                            {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                            Verify Code
                        </button>
                    </div>
                </form>
            )}
        </div>
    );

    const renderStep1 = () => (
        <div className="space-y-6">
            <div>
                <h2 className="text-lg font-black uppercase tracking-widest text-slate-800">
                    {verificationMethod === 'manual' ? 'Manual Student Enrolment' : 'Confirm Students & Update Your Details'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                    {verificationMethod === 'manual'
                        ? 'Choose the enrollment term and provide student and parent contact information below.'
                        : 'Select the enrollment term and children to enroll (each student can enroll once per term).'}
                </p>
            </div>

            {/* Enrollment Term Selector: Current Term vs Following Term */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                        Enrollment Term (One Enrolment Per Student Per Term)
                    </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {availableTerms.map(term => {
                        const active = selectedTerm.key === term.key;
                        const totalKids = linkedChildren.length;
                        const enrolledInTerm = verificationMethod === 'manual'
                            ? 0
                            : linkedChildren.filter(k => Boolean(getChildEnrollmentForTerm(k, term.key))).length;
                        const allDone = verificationMethod !== 'manual' && totalKids > 0 && enrolledInTerm === totalKids;
                        return (
                            <button
                                key={term.key}
                                type="button"
                                onClick={() => handleSelectTerm(term.key)}
                                className={`text-left p-3.5 rounded-2xl border-2 transition-all ${
                                    active
                                        ? 'border-sky-500 bg-sky-50/70 shadow-sm'
                                        : 'border-slate-200 bg-white hover:border-sky-200'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-700">
                                        {term.kind === 'current' ? 'Current Term' : 'Following Term'}
                                    </span>
                                    {verificationMethod !== 'manual' && totalKids > 0 && (
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                            allDone
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : enrolledInTerm > 0
                                                    ? 'bg-amber-100 text-amber-800'
                                                    : 'bg-slate-100 text-slate-600'
                                        }`}>
                                            {allDone ? 'All Enrolled' : enrolledInTerm > 0 ? `${enrolledInTerm}/${totalKids} Enrolled` : 'Open'}
                                        </span>
                                    )}
                                </div>
                                <p className="font-black text-sm text-slate-900 mt-1">{term.label}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            {allChildrenEnrolledForSelectedTerm && (
                <div className="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50 space-y-3">
                    <div className="flex items-start gap-2.5 text-emerald-900 text-xs">
                        <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-black text-sm">
                                Already Enrolled for {selectedTerm.label}
                            </p>
                            <p className="text-emerald-800 mt-0.5">
                                Each student can only enroll once per term. Duplicate enrollments for the same term are blocked.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {otherTerm && linkedChildren.some(k => !getChildEnrollmentForTerm(k, otherTerm.key)) && (
                            <button
                                type="button"
                                onClick={() => handleSelectTerm(otherTerm.key)}
                                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black uppercase tracking-wider"
                            >
                                Enroll for {otherTerm.kind === 'next' ? 'Following Term' : 'Current Term'} ({otherTerm.label})
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => handleViewExistingStatement(selectedTerm.key)}
                            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider"
                        >
                            View Statement &amp; Parent Portal
                        </button>
                    </div>
                </div>
            )}

            {verificationMethod === 'manual' ? (
                <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Student Full Name *</label>
                        <input
                            type="text"
                            value={manualStudentName}
                            onChange={e => setManualStudentName(e.target.value)}
                            placeholder="e.g. John Kamau Mwangi"
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 bg-white"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Admission Number *</label>
                        <input
                            type="text"
                            value={manualAdmissionNo}
                            onChange={e => setManualAdmissionNo(e.target.value)}
                            placeholder="e.g. ADM/2025/001"
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 bg-white"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">Class / Grade (Optional)</label>
                        <input
                            type="text"
                            value={manualClassName}
                            onChange={e => setManualClassName(e.target.value)}
                            placeholder="e.g. Grade 5 East"
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-800 bg-white"
                        />
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-sky-600" />
                            Associated Students ({linkedChildren.length})
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Official names protected by school admin
                        </span>
                    </div>

                    {linkedChildren.map(child => {
                        const existingForSelected = getChildEnrollmentForTerm(child, selectedTerm.key);
                        const existingForOther = otherTerm ? getChildEnrollmentForTerm(child, otherTerm.key) : undefined;
                        const isLockedForTerm = Boolean(existingForSelected);
                        const checked = !isLockedForTerm && selectedChildIds.includes(child.id);
                        const recOpen = openRecInputId === child.id;
                        const recVal = nameRecommendations[child.id] || '';
                        return (
                            <div
                                key={child.id}
                                className={`p-4 rounded-2xl border-2 transition-all ${
                                    isLockedForTerm
                                        ? 'border-emerald-200 bg-emerald-50/50'
                                        : checked
                                            ? 'border-sky-500 bg-sky-50/50'
                                            : 'border-slate-200 bg-white'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <label className={`flex items-start gap-3 flex-1 ${isLockedForTerm ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={isLockedForTerm}
                                            onChange={() => {
                                                if (isLockedForTerm) return;
                                                setSelectedChildIds(prev =>
                                                    prev.includes(child.id) ? prev.filter(id => id !== child.id) : [...prev, child.id]
                                                );
                                            }}
                                            className="mt-1 w-4 h-4 rounded text-sky-600 disabled:opacity-40"
                                        />
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="font-black text-sm text-slate-900">{child.name}</p>
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                                                    <Lock className="w-2.5 h-2.5" /> Read-Only
                                                </span>
                                                {existingForSelected && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                                        <CheckCircle className="w-3 h-3" /> Enrolled ({selectedTerm.label})
                                                    </span>
                                                )}
                                                {!existingForSelected && existingForOther && otherTerm && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">
                                                        Enrolled in {otherTerm.label}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Adm: <strong className="font-mono text-slate-700">{child.admissionNumber || '—'}</strong>
                                                {child.className && <span> · {child.className}</span>}
                                                {existingForSelected ? (
                                                    <span className="ml-2 text-emerald-700 font-bold">
                                                        · {existingForSelected.routeName} ({existingForSelected.approvalStatus})
                                                    </span>
                                                ) : child.assignedRouteName ? (
                                                    <span className="ml-2 text-sky-700 font-semibold">· Current: {child.assignedRouteName}</span>
                                                ) : null}
                                            </p>
                                        </div>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setOpenRecInputId(recOpen ? null : child.id)}
                                        className="text-[11px] font-bold text-amber-700 hover:underline flex items-center gap-1 shrink-0"
                                    >
                                        <Edit3 className="w-3 h-3" />
                                        {recOpen ? 'Close' : 'Suggest Name Fix'}
                                    </button>
                                </div>

                                {(recOpen || recVal || child.pendingNameRecommendation) && (
                                    <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5">
                                        <label className="block text-[11px] font-bold text-amber-800">
                                            Recommend Student Name Correction for Administration Review
                                        </label>
                                        <input
                                            type="text"
                                            value={recVal}
                                            onChange={e =>
                                                setNameRecommendations(prev => ({ ...prev, [child.id]: e.target.value }))
                                            }
                                            placeholder={child.pendingNameRecommendation?.recommendedName || `Current: ${child.name}`}
                                            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-800"
                                        />
                                        <p className="text-[10px] text-slate-500">
                                            Note: Parents cannot directly rename students. Submitting this sends a correction request to school administration.
                                        </p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Parent / Guardian Editable Details */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-sky-600" />
                    Parent / Guardian Details (Editable)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Parent / Guardian Name</label>
                        <input
                            type="text"
                            value={parentName}
                            onChange={e => setParentName(e.target.value)}
                            placeholder="e.g. Mary Wanjiku Kamau"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Primary Phone *</label>
                        <input
                            type="tel"
                            value={parentPhone}
                            onChange={e => setParentPhone(e.target.value)}
                            placeholder="0712345678"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Alternate Phone</label>
                        <input
                            type="tel"
                            value={secondaryPhone}
                            onChange={e => setSecondaryPhone(e.target.value)}
                            placeholder="Optional backup phone"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Email (Optional)</label>
                        <div className="relative">
                            <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="email"
                                value={parentEmail}
                                onChange={e => setParentEmail(e.target.value)}
                                placeholder="parent@email.com"
                                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                <p className="text-xs font-black uppercase tracking-wider text-sky-900">
                    Are you interested in school transport?
                </p>
                <p className="text-[11px] text-slate-600">
                    Choose <strong>Yes</strong> to select bus routes &amp; pickup stage on the next step, or <strong>No</strong> to save your verified details and go straight to your fee statement.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                        type="button"
                        onClick={() => setInterestedInTransport(true)}
                        className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                            interestedInTransport
                                ? 'border-sky-600 bg-white text-sky-900 shadow-sm'
                                : 'border-slate-200 bg-white/60 text-slate-600 hover:border-sky-200'
                        }`}
                    >
                        <Bus className={`w-4 h-4 shrink-0 ${interestedInTransport ? 'text-sky-600' : 'text-slate-400'}`} />
                        <div>
                            <p className="text-xs font-black">Yes, Interested in Transport</p>
                            <p className="text-[10px] text-slate-500">Proceed to Stage 3 (Route &amp; Pickup)</p>
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={() => setInterestedInTransport(false)}
                        className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                            !interestedInTransport
                                ? 'border-emerald-600 bg-white text-emerald-900 shadow-sm'
                                : 'border-slate-200 bg-white/60 text-slate-600 hover:border-emerald-200'
                        }`}
                    >
                        <CheckCircle className={`w-4 h-4 shrink-0 ${!interestedInTransport ? 'text-emerald-600' : 'text-slate-400'}`} />
                        <div>
                            <p className="text-xs font-black">No, Just Verify &amp; View Statement</p>
                            <p className="text-[10px] text-slate-500">Save details &amp; go directly to Statement</p>
                        </div>
                    </button>
                </div>
            </div>

            {profileError && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{profileError}</span>
                </div>
            )}
        </div>
    );

    const renderStep2 = () => (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-lg font-black uppercase tracking-widest text-slate-800">Select Transport Routes</h2>
                    <p className="text-xs text-slate-500">
                        Choose bus routes, billing cycle, and trip preferences for <strong>{selectedTerm.label}</strong> ({selectedTerm.kind === 'next' ? 'Following Term' : 'Current Term'}).
                    </p>
                </div>
                {activeStudents.length > 1 && (
                    <button
                        type="button"
                        onClick={() => setSameRouteForAll(prev => !prev)}
                        className="px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 text-[11px] font-black"
                    >
                        {sameRouteForAll ? 'Customize Per Child' : 'Use Same Route for All'}
                    </button>
                )}
            </div>

            {loadingRoutes && (
                <div className="flex items-center justify-center py-8 gap-2 text-sky-600">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-xs font-bold">Loading school routes...</span>
                </div>
            )}

            {routeError && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-amber-800 text-xs flex gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{routeError}</span>
                </div>
            )}

            {routes.length > 0 && sameRouteForAll && (
                <div className="space-y-4">
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {routes.map(route => (
                            <button
                                key={route.routeId}
                                type="button"
                                onClick={() => setSharedRouteId(route.routeId)}
                                className={`w-full text-left rounded-xl border-2 p-3.5 transition-all ${
                                    sharedRouteId === route.routeId
                                        ? 'border-sky-500 bg-sky-50 shadow-sm'
                                        : 'border-slate-200 bg-white hover:border-sky-200'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <p className="font-bold text-sm text-slate-800">{route.routeName}</p>
                                        {(route as any).startPoint || (route as any).endPoint ? (
                                            <p className="text-[11px] text-slate-500">
                                                {(route as any).startPoint || 'Origin'} → {(route as any).endPoint || 'School'}
                                            </p>
                                        ) : null}
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {route.termFee > 0 || route.monthlyFee > 0 ? (
                                                <>Term: <strong>{formatKES(route.termFee)}</strong> · Monthly: <strong>{formatKES(route.monthlyFee)}</strong></>
                                            ) : (
                                                <span className="text-amber-700 font-semibold">Fee to be confirmed by school office</span>
                                            )}
                                        </p>
                                    </div>
                                    {sharedRouteId === route.routeId && <CheckCircle className="w-5 h-5 text-sky-600 shrink-0" />}
                                </div>
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        {(['term', 'monthly'] as BillingCycle[]).map(cycle => (
                            <button
                                key={cycle}
                                type="button"
                                onClick={() => setSharedBillingCycle(cycle)}
                                className={`py-2.5 rounded-xl border-2 font-bold text-xs ${
                                    sharedBillingCycle === cycle
                                        ? 'border-sky-500 bg-sky-600 text-white'
                                        : 'border-slate-200 text-slate-600'
                                }`}
                            >
                                {cycle === 'term' ? 'Per Term' : 'Monthly'}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        {(Object.entries(PREFERENCE_INFO) as [TripPreference, typeof PREFERENCE_INFO[TripPreference]][])
                            .filter(([k]) => k !== 'none')
                            .map(([k, info]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setSharedTripPref(k)}
                                    className={`p-2.5 rounded-xl border-2 text-center transition-all ${
                                        sharedTripPref === k
                                            ? 'border-sky-500 bg-sky-50 text-sky-900'
                                            : 'border-slate-200 text-slate-600'
                                    }`}
                                >
                                    <div className="text-lg">{info.icon}</div>
                                    <div className="text-[11px] font-black">{info.label}</div>
                                </button>
                            ))}
                    </div>
                </div>
            )}

            {routes.length > 0 && !sameRouteForAll && (
                <div className="space-y-4">
                    {activeStudents.map(child => {
                        const cfg = perChildChoices[child.id] || {
                            routeId: sharedRouteId || routes[0]?.routeId || '',
                            tripPref: sharedTripPref,
                            billingCycle: sharedBillingCycle,
                        };
                        const setCfg = (patch: Partial<ChildRouteChoice>) =>
                            setPerChildChoices(prev => ({ ...prev, [child.id]: { ...cfg, ...patch } }));
                        return (
                            <div key={child.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                                <p className="font-black text-xs text-slate-800">{child.name} ({child.admissionNumber})</p>
                                <select
                                    value={cfg.routeId}
                                    onChange={e => setCfg({ routeId: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                                >
                                    {routes.map(r => (
                                        <option key={r.routeId} value={r.routeId}>
                                            {r.routeName} — {formatKES(cfg.billingCycle === 'term' ? r.termFee : r.monthlyFee)}
                                        </option>
                                    ))}
                                </select>
                                <div className="grid grid-cols-2 gap-2">
                                    <select
                                        value={cfg.billingCycle}
                                        onChange={e => setCfg({ billingCycle: e.target.value as BillingCycle })}
                                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                                    >
                                        <option value="term">Per Term</option>
                                        <option value="monthly">Monthly</option>
                                    </select>
                                    <select
                                        value={cfg.tripPref}
                                        onChange={e => setCfg({ tripPref: e.target.value as TripPreference })}
                                        className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                                    >
                                        <option value="round_trip">Round Trip</option>
                                        <option value="one_way_pickup">Morning Only</option>
                                        <option value="one_way_drop">Evening Only</option>
                                    </select>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Pickup Stage / Home Estate Landmark</label>
                <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={pickupLandmark}
                        onChange={e => setPickupLandmark(e.target.value)}
                        placeholder="e.g. Naivas Stage, Gate 2, Ruaka"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
                    />
                </div>
            </div>

            {canProceedRoutes && (
                <div className="p-4 rounded-2xl bg-sky-900 text-white flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-sky-300">
                            Combined Total ({enrolledAllocations.length} student{enrolledAllocations.length > 1 ? 's' : ''})
                        </p>
                        <p className="text-xl font-black">{formatKES(grandTotalAmount)}</p>
                    </div>
                    <Bus className="w-7 h-7 text-sky-300" />
                </div>
            )}
        </div>
    );

    const renderStep3 = () => (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-black uppercase tracking-widest text-slate-800">Summary &amp; Payment</h2>
                <p className="text-xs text-slate-500">
                    Review selections for <strong>{selectedTerm.label}</strong> ({selectedTerm.kind === 'next' ? 'Following Term' : 'Current Term'}) and settle now via M-Pesa or add to fee statement.
                </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
                {enrolledAllocations.map(a => (
                    <div key={a.child.id} className="flex items-center justify-between py-1.5 border-b border-slate-200 last:border-0">
                        <div>
                            <p className="font-black text-slate-800">{a.child.name}</p>
                            <p className="text-slate-500">
                                {a.routeName} · {PREFERENCE_INFO[a.tripPref].label} ({a.billingCycle})
                            </p>
                            {nameRecommendations[a.child.id] && (
                                <p className="text-[10px] text-amber-700 font-bold">
                                    Name correction note submitted for admin: &ldquo;{nameRecommendations[a.child.id]}&rdquo;
                                </p>
                            )}
                        </div>
                        <span className="font-black text-slate-900">{formatKES(a.finalAmount)}</span>
                    </div>
                ))}
                {pickupLandmark && (
                    <p className="text-[11px] text-slate-600 pt-1">
                        <strong>Pickup Landmark:</strong> {pickupLandmark}
                    </p>
                )}
                <div className="pt-2 border-t border-slate-300 flex justify-between text-sm font-black text-sky-700">
                    <span>Total Transport Fee</span>
                    <span>{grandTotalAmount > 0 ? formatKES(grandTotalAmount) : 'To be confirmed by school'}</span>
                </div>
            </div>

            <div className="space-y-3">
                {grandTotalAmount > 0 && (
                    <button
                        type="button"
                        onClick={() => setPayMethod('mpesa_now')}
                        className={`w-full text-left rounded-xl border-2 p-4 transition-all ${
                            payMethod === 'mpesa_now' ? 'border-green-500 bg-green-50' : 'border-slate-200 bg-white'
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Banknote className="w-5 h-5 text-green-600" />
                                <div>
                                    <p className="font-black text-sm text-slate-800">Pay Now via M-Pesa</p>
                                    <p className="text-xs text-slate-500">Instant KCB M-Pesa STK Push ({formatKES(effectivePayAmount > 0 ? effectivePayAmount : grandTotalAmount)})</p>
                                </div>
                            </div>
                            {payMethod === 'mpesa_now' && <CheckCircle className="w-5 h-5 text-green-600" />}
                        </div>

                        {payMethod === 'mpesa_now' && (
                            <div className="mt-4 space-y-3" onClick={e => e.stopPropagation()}>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                                        Amount to Pay (KES)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={customPayAmount !== '' ? customPayAmount : String(grandTotalAmount)}
                                        onChange={e => setCustomPayAmount(e.target.value)}
                                        placeholder={`e.g. ${grandTotalAmount}`}
                                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-white text-sm font-bold text-slate-800"
                                    />
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        Full fee is {formatKES(grandTotalAmount)}. You may pay the full amount or enter any partial/desired amount.
                                    </p>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                                        M-Pesa Phone Number
                                    </label>
                                    <input
                                        type="tel"
                                        value={mpesaPhone || parentPhone}
                                        onChange={e => setMpesaPhone(e.target.value)}
                                        placeholder="M-Pesa Phone e.g. 0725272487"
                                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-white text-sm font-semibold text-slate-800"
                                    />
                                </div>
                                {(stkStatus === 'sent' || stkStatus === 'polling') && (
                                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2 text-xs text-amber-800 font-semibold">
                                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                        <span>{stkMessage} ({countdown}s)</span>
                                    </div>
                                )}
                                {stkStatus === 'failed' && (
                                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 font-semibold">
                                        {stkMessage}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={handleStkPush}
                                    disabled={isSubmitting || stkStatus === 'sent' || stkStatus === 'polling' || effectivePayAmount < 1}
                                    className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white font-black rounded-xl text-xs uppercase tracking-wider"
                                >
                                    {isSubmitting
                                        ? 'Sending STK Push...'
                                        : stkStatus === 'polling'
                                            ? 'Waiting for Payment...'
                                            : `Send M-Pesa STK Push (${formatKES(effectivePayAmount)})`}
                                </button>
                            </div>
                        )}
                    </button>
                )}

                <button
                    type="button"
                    onClick={() => setPayMethod('pay_later')}
                    className={`w-full text-left rounded-xl border-2 p-4 transition-all ${
                        payMethod === 'pay_later' || grandTotalAmount <= 0 ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                    }`}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Clock className="w-5 h-5 text-blue-600" />
                            <div>
                                <p className="font-black text-sm text-slate-800">
                                    {grandTotalAmount > 0 ? 'Add to Fee Statement (Pay Later)' : 'Confirm & Register Route'}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {grandTotalAmount > 0
                                        ? 'Register now and preview/download updated Parent Statement immediately.'
                                        : 'Route fee will be confirmed and billed by the school office.'}
                                </p>
                            </div>
                        </div>
                        {payMethod === 'pay_later' && <CheckCircle className="w-5 h-5 text-blue-600" />}
                    </div>

                    {(payMethod === 'pay_later' || grandTotalAmount <= 0) && (
                        <div className="mt-4 space-y-2" onClick={e => e.stopPropagation()}>
                            {submitError && (
                                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700">{submitError}</div>
                            )}
                            <button
                                type="button"
                                onClick={handlePayLater}
                                disabled={isSubmitting}
                                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-black rounded-xl text-xs uppercase tracking-wider"
                            >
                                {isSubmitting ? 'Confirming...' : 'Confirm Enrolment & Generate Statement'}
                            </button>
                        </div>
                    )}
                </button>
            </div>
        </div>
    );

    const handleActivateParentPortal = async (e: React.FormEvent) => {
        e.preventDefault();
        setActivationError('');
        if (!sessionToken || verificationMethod === 'manual') {
            setActivationError('Portal activation requires verified parent phone details.');
            return;
        }
        if (portalPassword.trim().length < 4) {
            setActivationError('Password or PIN must be at least 4 characters.');
            return;
        }
        if (portalPassword.trim() !== portalPasswordConfirm.trim()) {
            setActivationError('Passwords do not match.');
            return;
        }

        setActivatingPortal(true);
        try {
            const resp = await fetch('/api/system?action=transport_portal_activate_parent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    institutionId: instId,
                    sessionToken,
                    parentName: parentName.trim(),
                    parentPhone: parentPhone.trim(),
                    parentEmail: parentEmail.trim(),
                    password: portalPassword.trim(),
                }),
            });
            const data = await resp.json();
            if (!resp.ok || !data?.success) {
                throw new Error(data?.error || 'Could not activate Parent Portal.');
            }

            if (data.alreadyExists && data.requireSignIn) {
                setActivationStatus('existing');
                setActivatedCredentials({ email: data.email, phoneNumber: data.phoneNumber });
                return;
            }

            if (data.parentUser) {
                const sessionPayload = JSON.stringify(data.parentUser);
                try {
                    localStorage.setItem('eduai_active_session', sessionPayload);
                    localStorage.setItem('eduai_user_session', sessionPayload);
                } catch {}
                setActivatedCredentials({
                    email: data.parentUser.email,
                    phoneNumber: data.parentUser.phoneNumber,
                });
                setActivationStatus('activated');
            }
        } catch (err: any) {
            setActivationError(err?.message || 'Parent Portal activation failed.');
        } finally {
            setActivatingPortal(false);
        }
    };

    const handleInstallParentApp = async () => {
        if (!deferredInstallPrompt) return;
        try {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice?.outcome === 'accepted') {
                setAppInstalled(true);
                setDeferredInstallPrompt(null);
            }
        } catch {}
    };

    const renderStep4 = () => {
        const currentStmt = statements[activeStmtIdx] || statements[0];
        return (
            <div className="space-y-5">
                <div className="text-center space-y-2">
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
                        <CheckCircle className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h2 className="text-xl font-black uppercase tracking-widest text-emerald-700">
                        {submittedSubscriptions.length > 0 ? 'Transport Confirmed!' : 'Details Saved & Verified!'}
                    </h2>
                    <p className="text-xs text-slate-500">
                        {submittedSubscriptions.length > 0
                            ? 'Your transport subscription is saved and your Parent Statement is ready below.'
                            : 'Your contact details have been saved and your Parent Statement is ready below.'}
                    </p>
                </div>

                {/* Family Statement Summary */}
                <div className="grid grid-cols-3 gap-2 text-center bg-slate-900 text-white p-4 rounded-2xl">
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Invoiced</p>
                        <p className="text-sm font-black mt-0.5">{formatKES(familySummary.totalInvoiced)}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Paid</p>
                        <p className="text-sm font-black text-emerald-400 mt-0.5">{formatKES(familySummary.totalPaid)}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Net Balance</p>
                        <p className="text-sm font-black text-amber-300 mt-0.5">{formatKES(familySummary.balance)}</p>
                    </div>
                </div>

                {loadingStatement ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-sky-600 text-xs font-bold">
                        <Loader2 className="w-5 h-5 animate-spin" /> Generating updated Parent Statement...
                    </div>
                ) : currentStmt ? (
                    <div className="space-y-3">
                        {statements.length > 1 && (
                            <div className="flex flex-wrap gap-2">
                                {statements.map((st, idx) => (
                                    <button
                                        key={st.studentId}
                                        type="button"
                                        onClick={() => { setActiveStmtIdx(idx); setAutoDownloaded(false); }}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                                            activeStmtIdx === idx
                                                ? 'bg-sky-600 text-white'
                                                : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        {st.studentName}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
                            <div className="bg-slate-50 px-4 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    {showSchoolLogo && (
                                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                                            <img
                                                src={schoolLogoUrl}
                                                alt={businessName}
                                                onError={() => setLogoLoadFailed(true)}
                                                className="w-full h-full object-contain"
                                            />
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <p className="font-black text-slate-900 uppercase tracking-wide text-xs truncate">
                                            {businessName}
                                        </p>
                                        <p className="text-[11px] font-bold text-sky-700 flex items-center gap-1">
                                            <FileText className="w-3.5 h-3.5 shrink-0" />
                                            Official Statement of Account · {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                        </p>
                                    </div>
                                </div>
                                {stmtPdfUri && (
                                    <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0">
                                        <Check className="w-3 h-3" /> PDF Ready
                                    </span>
                                )}
                            </div>

                            {/* Student Identity Metadata Strip */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 py-3 bg-slate-50/60 border-b border-slate-200 text-xs">
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Student</p>
                                    <p className="font-black text-slate-900 truncate">{currentStmt.studentName}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Adm No.</p>
                                    <p className="font-mono font-black text-slate-900">
                                        {currentStmt.admissionNumber && !isSyntheticPortalAdmNo(currentStmt.admissionNumber)
                                            ? currentStmt.admissionNumber
                                            : '—'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Class / Stream</p>
                                    <p className="font-black text-slate-900">{currentStmt.className || '—'}</p>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                                        {currentStmt.routeName ? 'Route & Balance' : 'Net Balance'}
                                    </p>
                                    <p className="font-black text-slate-900">
                                        {formatKES(currentStmt.summary.balance)}
                                    </p>
                                    {currentStmt.routeName && (
                                        <p className="text-[10px] font-semibold text-sky-700 truncate">{currentStmt.routeName}</p>
                                    )}
                                </div>
                            </div>

                            <div className="max-h-60 overflow-y-auto">
                                <table className="w-full text-left text-[11px]">
                                    <thead className="bg-slate-100 text-slate-500 font-black uppercase">
                                        <tr>
                                            <th className="px-3 py-2">Date</th>
                                            <th className="px-3 py-2">Particulars</th>
                                            <th className="px-3 py-2 text-right">Debit</th>
                                            <th className="px-3 py-2 text-right">Credit</th>
                                            <th className="px-3 py-2 text-right">Bal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {currentStmt.entries.map((e, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{e.date}</td>
                                                <td className="px-3 py-2 font-semibold text-slate-800">{e.description}</td>
                                                <td className="px-3 py-2 text-right text-slate-700">{e.debit > 0 ? e.debit.toLocaleString() : '—'}</td>
                                                <td className="px-3 py-2 text-right text-emerald-600 font-bold">{e.credit > 0 ? e.credit.toLocaleString() : '—'}</td>
                                                <td className="px-3 py-2 text-right font-black text-slate-900">{e.balance.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                        {currentStmt.entries.length === 0 && (
                                            <tr>
                                                <td colSpan={5} className="px-3 py-6 text-center text-slate-400 italic">No ledger entries yet.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Official Sign-Off & Digital Stamp */}
                            {(() => {
                                const instLetterCfg = (institution as any)?.letterheadConfig;
                                const letterCfg = (instLetterCfg && Object.keys(instLetterCfg).length > 0 ? instLetterCfg : null) || companyDetails?.letterheadConfig;
                                const uploadedStampUrl =
                                    letterCfg?.stampImageUrl ||
                                    (institution as any)?.stampImageUrl ||
                                    (institution as any)?.stamp_image_url ||
                                    (institution as any)?.stampUrl ||
                                    (institution as any)?.stamp_url ||
                                    (companyDetails as any)?.stampUrl ||
                                    null;
                                const stampInst: Institution = institution || ({
                                    id: instId || 'inst',
                                    name: businessName,
                                    logoUrl: schoolLogoUrl || undefined,
                                    letterheadConfig: letterCfg,
                                } as Institution);
                                const effectiveStampConfig: OfficialStampConfig = letterCfg?.stampConfig?.mode === 'uploaded' || (!letterCfg?.stampConfig && uploadedStampUrl)
                                    ? {
                                        ...(letterCfg?.stampConfig || {}),
                                        mode: 'uploaded',
                                        stampImageUrl: letterCfg?.stampConfig?.stampImageUrl || uploadedStampUrl,
                                    }
                                    : (letterCfg?.stampConfig || {
                                        mode: 'system_generated',
                                        shape: 'circle',
                                        inkColor: '#0047AB',
                                        daterColor: '#DC2626',
                                        department: 'TRANSPORT & FINANCE',
                                        showStars: true,
                                        showDate: true,
                                        rotationAngle: -6,
                                    });
                                const configuredDept = letterCfg?.stampConfig?.department;
                                return (
                                    <div className="px-4 py-3.5 bg-slate-50/70 border-t border-slate-200 flex items-center justify-between gap-4">
                                        <div className="space-y-1 text-left">
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                Issued By Transport &amp; Finance Portal
                                            </p>
                                            <p className="text-xs font-black text-slate-800 uppercase">{businessName}</p>
                                            <p className="text-[10px] font-semibold text-slate-500">
                                                Issue Date: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </p>
                                            <p className="text-[9px] italic text-slate-400">
                                                Official computer-generated statement verified with digital stamp.
                                            </p>
                                        </div>
                                        <div className="shrink-0 flex items-center justify-center">
                                            <KenyanOfficialStamp
                                                institution={stampInst}
                                                config={effectiveStampConfig}
                                                departmentOverride={configuredDept || 'TRANSPORT & FINANCE'}
                                                size={128}
                                                showDate={true}
                                            />
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={!stmtPdfUri}
                                onClick={() => stmtPdfUri && triggerPdfDownload(stmtPdfUri, currentStmt.studentName)}
                                className="py-3 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                            >
                                <Download className="w-4 h-4" />
                                Download Statement PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="py-3 border-2 border-slate-200 hover:bg-slate-50 text-slate-700 font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                            >
                                <Printer className="w-4 h-4" />
                                Print / Preview
                            </button>
                        </div>
                    </div>
                ) : null}

                {/* Activate & Install Parent Portal App Card */}
                <div className="border-2 border-indigo-100 bg-gradient-to-br from-indigo-50/70 via-white to-sky-50/70 rounded-2xl p-5 space-y-4 text-left">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
                                <Smartphone className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wide text-slate-900">
                                    Activate &amp; Install Parent Portal App
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Track school bus status, fees, results &amp; statements anytime directly from your phone.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* 1. Parent Portal Activation */}
                    {sessionToken && verificationMethod !== 'manual' ? (
                        activationStatus === 'activated' ? (
                            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5 text-xs">
                                <p className="font-black text-emerald-800 flex items-center gap-1.5">
                                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                                    Parent Portal Activated &amp; Signed In!
                                </p>
                                <p className="text-emerald-700">
                                    Login phone: <strong>{activatedCredentials.phoneNumber || parentPhone}</strong>
                                    {activatedCredentials.email && (
                                        <> · Email: <strong>{activatedCredentials.email}</strong></>
                                    )}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => (window.location.href = '/')}
                                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                                >
                                    <ExternalLink className="w-4 h-4" />
                                    Open Parent Portal Now
                                </button>
                            </div>
                        ) : activationStatus === 'existing' ? (
                            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-2.5 text-xs">
                                <p className="font-black text-sky-900">
                                    Your Parent Portal Account Is Already Active!
                                </p>
                                <p className="text-sky-800">
                                    Your children have been linked. Sign in using <strong>{activatedCredentials.phoneNumber || parentPhone}</strong> or <strong>{activatedCredentials.email}</strong>.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => (window.location.href = '/')}
                                    className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                                >
                                    <ExternalLink className="w-4 h-4" />
                                    Sign In to Parent Portal
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleActivateParentPortal} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-black text-slate-700 flex items-center gap-1.5">
                                        <KeyRound className="w-4 h-4 text-indigo-600" />
                                        Set a Parent Portal Password / PIN
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-500">{parentPhone}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <input
                                        type="password"
                                        required
                                        minLength={4}
                                        value={portalPassword}
                                        onChange={e => setPortalPassword(e.target.value)}
                                        placeholder="Choose Password / PIN (min 4)"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                                    />
                                    <input
                                        type="password"
                                        required
                                        minLength={4}
                                        value={portalPasswordConfirm}
                                        onChange={e => setPortalPasswordConfirm(e.target.value)}
                                        placeholder="Confirm Password / PIN"
                                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800"
                                    />
                                </div>
                                {activationError && (
                                    <p className="text-[11px] font-bold text-rose-600">{activationError}</p>
                                )}
                                <button
                                    type="submit"
                                    disabled={activatingPortal}
                                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                                >
                                    {activatingPortal ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                                    {activatingPortal ? 'Activating...' : 'Activate Parent Portal'}
                                </button>
                            </form>
                        )
                    ) : (
                        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                            <span>Already have a school Parent Portal account?</span>
                            <button
                                type="button"
                                onClick={() => (window.location.href = '/')}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-black text-[11px] shrink-0"
                            >
                                Sign In
                            </button>
                        </div>
                    )}

                    {/* 2. Install PWA on Phone */}
                    <div className="pt-2 border-t border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {appInstalled ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700">
                                <CheckCircle className="w-4 h-4 text-emerald-600" />
                                Parent Portal App Installed on This Device
                            </span>
                        ) : deferredInstallPrompt ? (
                            <>
                                <span className="text-xs font-semibold text-slate-600">
                                    Install the Parent App for 1-tap access from your Home Screen.
                                </span>
                                <button
                                    type="button"
                                    onClick={handleInstallParentApp}
                                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0"
                                >
                                    <Download className="w-4 h-4" />
                                    Install Parent App
                                </button>
                            </>
                        ) : (
                            <p className="text-[11px] text-slate-500">
                                <strong>Install on Phone:</strong>{' '}
                                {isIosDevice
                                    ? 'In Safari, tap the Share button (↑) and select "Add to Home Screen".'
                                    : 'Open your browser menu (⋮) and tap "Install App" or "Add to Home Screen".'}
                            </p>
                        )}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => (window.location.href = '/')}
                    className="w-full py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                    Return to Home
                </button>
            </div>
        );
    };

    const isDone = step === 4;

    return (
        <div className="min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-blue-50 flex flex-col items-center justify-start py-8 px-4">
            <div className="w-full max-w-2xl mb-6">
                <div className="flex items-center gap-3">
                    {showSchoolLogo ? (
                        <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 shadow-sm p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            <img
                                src={schoolLogoUrl}
                                alt={businessName}
                                onError={() => setLogoLoadFailed(true)}
                                className="w-full h-full object-contain"
                            />
                        </div>
                    ) : (
                        <div className="w-10 h-10 rounded-xl bg-sky-600 flex items-center justify-center shrink-0">
                            <Bus className="w-5 h-5 text-white" />
                        </div>
                    )}
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-sky-600">EduAI Transport Portal</p>
                        <p className="text-sm font-black text-slate-800 uppercase tracking-wide">{businessName}</p>
                    </div>
                </div>
            </div>

            {!isDone && (
                <div className="w-full max-w-2xl mb-6 overflow-x-auto">
                    <div className="flex gap-3 items-start justify-between min-w-max mx-auto px-2">
                        {STEPS.map((label, i) => (
                            <React.Fragment key={label}>
                                <StepDot label={label} index={i} active={step === i} done={step > i} />
                                {i < STEPS.length - 1 && (
                                    <div className={`flex-1 h-0.5 mt-4 min-w-[24px] transition-all ${step > i ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>
            )}

            <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-100 p-6 md:p-8">
                {step === 0 && renderStep0()}
                {step === 1 && renderStep1()}
                {step === 2 && renderStep2()}
                {step === 3 && renderStep3()}
                {step === 4 && renderStep4()}

                {step > 0 && step < 4 && (
                    <div className="mt-8 flex justify-between gap-3">
                        <button
                            type="button"
                            onClick={() => setStep(s => Math.max(0, s - 1))}
                            className="flex items-center gap-2 px-5 py-2.5 border-2 border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 text-xs"
                        >
                            <ArrowLeft className="w-4 h-4" /> Back
                        </button>

                        {step === 1 && (
                            <button
                                type="button"
                                onClick={() => handleConfirmProfileAndNext(!interestedInTransport)}
                                disabled={isSavingProfile || (verificationMethod !== 'manual' && selectedChildIds.length === 0)}
                                className={`flex items-center gap-2 px-6 py-2.5 disabled:bg-slate-300 text-white font-black rounded-xl text-xs uppercase tracking-wider ${
                                    interestedInTransport
                                        ? 'bg-sky-600 hover:bg-sky-700'
                                        : 'bg-emerald-600 hover:bg-emerald-700'
                                }`}
                            >
                                {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                {interestedInTransport ? 'Save & Select Routes' : 'Save Details & View Statement'} <ArrowRight className="w-4 h-4" />
                            </button>
                        )}

                        {step === 2 && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (sessionToken && verificationMethod !== 'manual' && pickupLandmark.trim()) {
                                        fetch('/api/system?action=transport_portal_update_profile', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({
                                                institutionId: instId,
                                                sessionToken,
                                                parentName: parentName.trim(),
                                                parentPhone: parentPhone.trim(),
                                                secondaryPhone: secondaryPhone.trim(),
                                                parentEmail: parentEmail.trim(),
                                                pickupLandmark: pickupLandmark.trim(),
                                            }),
                                        }).catch(() => {});
                                    }
                                    setStep(3);
                                }}
                                disabled={!canProceedRoutes}
                                className="flex items-center gap-2 px-6 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 text-white font-black rounded-xl text-xs uppercase tracking-wider"
                            >
                                Review &amp; Payment <ArrowRight className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            <p className="mt-6 text-xs text-slate-400 text-center">
                Powered by <strong className="text-sky-600">EduAI Automation Systems</strong> · Parent Transport &amp; Statement Portal
            </p>
        </div>
    );
};

export default PublicTransportSubscriptionView;
