import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
    MessageSquare,
    Send,
    Users,
    Bus,
    MapPin,
    CheckSquare,
    Square,
    Search,
    Sparkles,
    AlertCircle,
    CheckCircle2,
    Clock,
    Phone,
    RefreshCw,
    Plus,
    Filter,
    Coins,
    AlertTriangle,
    X,
    FileText
} from 'lucide-react';
import type { Institution, User as UserType, SmsConfig, StudentEnrollment } from '../types';
import { apiService } from '../services/apiService';
import { useToast } from '../services/ToastContext';
import { extractParentPhoneNumber, formatPhoneNumber } from '../utils/stringUtils';
import { BuySMSModal } from './BuySMSModal';

export interface TransportBulkSmsStudent {
    id: string;
    name: string;
    admissionNumber?: string;
    studentClass?: string;
    stream?: string;
    parentPhone?: string;
    assignedRouteId?: string;
    assignedVehicleId?: string;
    commutePreference?: 'round_trip' | 'one_way_pickup' | 'one_way_drop' | 'none';
    rawUser?: any;
}

export interface TransportBulkSmsRoute {
    id: string;
    name: string;
    startPoint?: string;
    endPoint?: string;
    bus?: string;
    driver?: string;
    attendant?: string;
}

export interface TransportBulkSmsVehicle {
    id: string;
    plateNumber?: string;
    model?: string;
    label?: string;
    driverName?: string;
    driver?: string;
}

export interface TransportBulkSmsPanelProps {
    currentInstitution: Institution;
    currentUser?: UserType;
    students: TransportBulkSmsStudent[];
    routes: TransportBulkSmsRoute[];
    vehicles: TransportBulkSmsVehicle[];
    enrollments?: StudentEnrollment[];
    smsConfig?: SmsConfig;
    smsBalance?: number;
    classFilterLabel?: string;
    allClassesLabel?: string;
    onSendSms?: (
        recipient: string | string[],
        message: string,
        config?: SmsConfig,
        units?: number,
        institutionId?: string
    ) => Promise<{ success: boolean; message: string; remainingBalance?: number; unitsDeducted?: number }>;
}

interface SmsDispatchLog {
    id: string;
    recipientCount: number;
    recipientsPreview: string;
    message: string;
    status: 'sent' | 'partial' | 'failed';
    sentAt: string;
    unitsUsed: number;
    errorMessage?: string;
}

const TEMPLATES: Array<{ id: string; label: string; category: string; text: string }> = [
    {
        id: 'delay',
        label: 'Bus Delay',
        category: 'Urgent',
        text: 'Dear Parent, please note that {bus_name} on {route_name} is delayed by about 20 minutes due to traffic. We apologize for the inconvenience. - {school_name} Transport'
    },
    {
        id: 'breakdown',
        label: 'Replacement Bus',
        category: 'Urgent',
        text: 'Dear Parent, {bus_name} ({route_name}) experienced a mechanical issue today. A replacement bus has been dispatched for {student_name}. Pick-up/drop-off point remains unchanged. - {school_name}'
    },
    {
        id: 'route_change',
        label: 'Route Update',
        category: 'Schedule',
        text: 'Dear Parent, there is a temporary update to {route_name} for {student_name}. Please ensure your child is at the designated pick-up stage 10 minutes earlier. - {school_name} Transport'
    },
    {
        id: 'pickup_time',
        label: 'Early Pick-up / Drop',
        category: 'Schedule',
        text: 'Dear Parent, school transport for {student_name} ({route_name}) will depart 30 minutes earlier today. Kindly arrange to receive them at the usual stage. - {school_name}'
    },
    {
        id: 'trip',
        label: 'School Trip Reminder',
        category: 'Trips',
        text: 'Dear Parent, reminder that {student_name} has an upcoming school trip. Please ensure timely arrival at school in full uniform. Contact Transport Office for queries. - {school_name}'
    },
    {
        id: 'fee_reminder',
        label: 'Transport Fee Reminder',
        category: 'Billing',
        text: 'Dear Parent, this is a friendly reminder to clear pending transport fees for {student_name} ({adm_no}) on {route_name} to ensure uninterrupted service. - {school_name} Finance & Transport'
    }
];

const MERGE_TAGS = [
    { tag: '{student_name}', label: 'Student Name' },
    { tag: '{adm_no}', label: 'Adm No' },
    { tag: '{route_name}', label: 'Route Name' },
    { tag: '{bus_name}', label: 'Bus / Plate' },
    { tag: '{school_name}', label: 'School Name' }
];

const isPlaceholderPhone = (p: string): boolean => {
    if (!p) return true;
    const digits = p.replace(/\D/g, '');
    if (digits.length < 9) return true;
    if (/^(0+|1+|2+|3+|4+|5+|6+|7+|8+|9+)$/.test(digits)) return true;
    if (digits === '254700000000' || digits === '0700000000' || digits === '123456789') return true;
    return false;
};

const calculateSmsStats = (text: string) => {
    const length = text.length;
    if (length === 0) return { length: 0, pages: 0, isUnicode: false, perPage: 160 };
    const isUnicode = /[^\x00-\x7F]/.test(text);
    const singleLimit = isUnicode ? 70 : 160;
    const multiLimit = isUnicode ? 67 : 153;
    const pages = length <= singleLimit ? 1 : Math.ceil(length / multiLimit);
    return { length, pages, isUnicode, perPage: length <= singleLimit ? singleLimit : multiLimit };
};

export const TransportBulkSmsPanel: React.FC<TransportBulkSmsPanelProps> = ({
    currentInstitution,
    currentUser,
    students,
    routes,
    vehicles,
    enrollments = [],
    smsConfig,
    smsBalance: smsBalanceProp,
    classFilterLabel = 'Class',
    allClassesLabel = 'All Classes',
    onSendSms
}) => {
    const { success: toastSuccess, error: toastError } = useToast();

    // Audience filter states
    const [audienceMode, setAudienceMode] = useState<'transport' | 'route' | 'vehicle' | 'class' | 'all'>('transport');
    const [selectedRouteId, setSelectedRouteId] = useState<string>('');
    const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
    const [selectedClass, setSelectedClass] = useState<string>('all');
    const [commutePrefFilter, setCommutePrefFilter] = useState<'all' | 'round_trip' | 'one_way_pickup' | 'one_way_drop'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
    const [deduplicatePhones, setDeduplicatePhones] = useState(true);
    const [extraPhonesRaw, setExtraPhonesRaw] = useState('');

    // Composer states
    const [message, setMessage] = useState('');
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [sendProgress, setSendProgress] = useState<{ sent: number; total: number } | null>(null);
    const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

    // SMS Balance & Buy modal
    const [liveBalance, setLiveBalance] = useState<number | undefined>(() => {
        if (typeof smsBalanceProp === 'number') return smsBalanceProp;
        if (typeof currentInstitution?.smsBalance === 'number') return currentInstitution.smsBalance;
        return undefined;
    });
    const [isBuySmsOpen, setIsBuySmsOpen] = useState(false);
    const [resolvedSystemSmsPrice, setResolvedSystemSmsPrice] = useState<number | null>(null);
    const [fetchedInstSmsPrice, setFetchedInstSmsPrice] = useState<number | null>(null);

    const parsePositivePrice = (val: any): number | null => {
        if (val === null || val === undefined || val === '') return null;
        const n = Number(val);
        return Number.isFinite(n) && n > 0 ? n : null;
    };

    const effectiveSmsUnitPrice = useMemo(() => {
        const inst: any = currentInstitution;
        const cfg: any = smsConfig || inst?.smsConfig;
        return (
            parsePositivePrice(inst?.customSmsPrice) ??
            parsePositivePrice(inst?.custom_sms_price) ??
            parsePositivePrice(fetchedInstSmsPrice) ??
            parsePositivePrice(cfg?.smsUnitPrice) ??
            parsePositivePrice(cfg?.sms_unit_price) ??
            parsePositivePrice(inst?.smsUnitPrice) ??
            parsePositivePrice(inst?.sms_unit_price) ??
            parsePositivePrice(resolvedSystemSmsPrice) ??
            2
        );
    }, [currentInstitution, smsConfig, fetchedInstSmsPrice, resolvedSystemSmsPrice]);

    // Ensure custom/default SMS unit price is loaded whenever Buy SMS opens
    useEffect(() => {
        if (!isBuySmsOpen) return;
        let cancelled = false;
        const loadSmsPricing = async () => {
            try {
                const inst: any = currentInstitution;
                const directCustom = parsePositivePrice(inst?.customSmsPrice ?? inst?.custom_sms_price);
                if (directCustom === null && currentInstitution?.id && currentInstitution.id !== 'SYSTEM' && currentInstitution.id !== 'GLOBAL') {
                    const instRecords = await apiService.fetchModuleRecords<any>('institutions', undefined, undefined, {
                        filter: { id: currentInstitution.id }
                    }).catch(() => []);
                    const matched = instRecords?.[0];
                    if (!cancelled && matched) {
                        const instPrice = parsePositivePrice(
                            matched.customSmsPrice ??
                            matched.custom_sms_price ??
                            matched.metadata?.customSmsPrice ??
                            matched.metadata?.custom_sms_price ??
                            matched.smsConfig?.smsUnitPrice ??
                            matched.smsConfig?.sms_unit_price
                        );
                        if (instPrice !== null) setFetchedInstSmsPrice(instPrice);
                    }
                }
                const { data: sysData } = await apiService.getSystemSettings();
                if (!cancelled && sysData) {
                    const sysPrice = parsePositivePrice(
                        (sysData as any).smsUnitPrice ??
                        (sysData as any).sms_unit_price ??
                        (sysData as any).smsConfig?.smsUnitPrice ??
                        (sysData as any).smsConfig?.sms_unit_price
                    );
                    if (sysPrice !== null) setResolvedSystemSmsPrice(sysPrice);
                }
            } catch (_) {}
        };
        loadSmsPricing();
        return () => { cancelled = true; };
    }, [isBuySmsOpen, currentInstitution?.id, (currentInstitution as any)?.customSmsPrice, (currentInstitution as any)?.custom_sms_price]);

    // Dispatch history
    const [dispatchHistory, setDispatchHistory] = useState<SmsDispatchLog[]>(() => {
        try {
            const raw = localStorage.getItem(`eduai_transport_sms_history_${currentInstitution?.id}`);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        return [];
    });
    const [serverLogs, setServerLogs] = useState<any[]>([]);
    const [loadingLogs, setLoadingLogs] = useState(false);

    useEffect(() => {
        if (typeof smsBalanceProp === 'number') {
            setLiveBalance(smsBalanceProp);
        } else if (typeof currentInstitution?.smsBalance === 'number') {
            setLiveBalance(currentInstitution.smsBalance);
        }
    }, [smsBalanceProp, currentInstitution?.smsBalance]);

    useEffect(() => {
        const handleBalanceEvent = (e: any) => {
            const detail = e?.detail;
            if (!detail) return;
            if (detail.institutionId && currentInstitution?.id && detail.institutionId !== currentInstitution.id) return;
            if (typeof detail.remainingBalance === 'number') {
                setLiveBalance(detail.remainingBalance);
            } else if (typeof detail.unitsDeducted === 'number') {
                setLiveBalance(prev => (typeof prev === 'number' ? Math.max(0, prev - detail.unitsDeducted) : prev));
            }
        };
        window.addEventListener('eduai_sms_balance_updated', handleBalanceEvent);
        return () => window.removeEventListener('eduai_sms_balance_updated', handleBalanceEvent);
    }, [currentInstitution?.id]);

    const loadRecentLogs = useCallback(async () => {
        if (!currentInstitution?.id) return;
        setLoadingLogs(true);
        try {
            const logs = await apiService.fetchSmsLogs(currentInstitution.id);
            const sorted = (logs || [])
                .sort((a: any, b: any) => new Date(b.sentAt || b.createdAt || 0).getTime() - new Date(a.sentAt || a.createdAt || 0).getTime())
                .slice(0, 8);
            setServerLogs(sorted);
        } catch (_) {
            // Leave local history intact on fetch error
        } finally {
            setLoadingLogs(false);
        }
    }, [currentInstitution?.id]);

    useEffect(() => {
        loadRecentLogs();
    }, [loadRecentLogs]);

    // Enrich students with resolved parent phone, route, and vehicle labels
    const enrichedStudents = useMemo(() => {
        return students.map(s => {
            let phone = '';
            if (s.rawUser) {
                phone = extractParentPhoneNumber(s.rawUser, enrollments);
            }
            if (!phone && s.parentPhone && !isPlaceholderPhone(s.parentPhone)) {
                const formatted = formatPhoneNumber(s.parentPhone);
                if (formatted && !isPlaceholderPhone(formatted)) phone = formatted;
            }
            if (!phone) {
                phone = extractParentPhoneNumber(s, enrollments);
            }

            const route = s.assignedRouteId ? routes.find(r => r.id === s.assignedRouteId) : undefined;
            const vehicle = s.assignedVehicleId ? vehicles.find(v => v.id === s.assignedVehicleId) : undefined;
            const routeName = route?.name || '';
            const busName = vehicle
                ? (vehicle.plateNumber ? `${vehicle.label || vehicle.model || 'Bus'} (${vehicle.plateNumber})` : (vehicle.label || vehicle.model || 'School Bus'))
                : (route?.bus || '');

            return {
                ...s,
                resolvedPhone: phone,
                hasValidPhone: Boolean(phone && !isPlaceholderPhone(phone)),
                routeName,
                busName,
                isTransportAssigned: Boolean((s.assignedRouteId && s.assignedRouteId !== 'none') || (s.assignedVehicleId && s.assignedVehicleId !== 'unassigned'))
            };
        });
    }, [students, routes, vehicles, enrollments]);

    const classOptions = useMemo(() => {
        const map = new Map<string, string>();
        enrichedStudents.forEach(s => {
            if (s.studentClass && s.studentClass.trim()) {
                map.set(s.studentClass.trim().toLowerCase(), s.studentClass.trim());
            }
        });
        return Array.from(map.values()).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    }, [enrichedStudents]);

    // Filtered audience list
    const filteredStudents = useMemo(() => {
        return enrichedStudents.filter(s => {
            if (audienceMode === 'transport' && !s.isTransportAssigned) return false;
            if (audienceMode === 'route') {
                if (!selectedRouteId) return s.isTransportAssigned;
                if (s.assignedRouteId !== selectedRouteId) return false;
            }
            if (audienceMode === 'vehicle') {
                if (!selectedVehicleId) return s.isTransportAssigned;
                if (s.assignedVehicleId !== selectedVehicleId) return false;
            }
            if (audienceMode === 'class' && selectedClass !== 'all') {
                if ((s.studentClass || '').toLowerCase() !== selectedClass.toLowerCase()) return false;
            }

            if (commutePrefFilter !== 'all') {
                if (s.commutePreference !== commutePrefFilter) return false;
            }

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matches =
                    s.name.toLowerCase().includes(q) ||
                    (s.admissionNumber || '').toLowerCase().includes(q) ||
                    (s.studentClass || '').toLowerCase().includes(q) ||
                    s.routeName.toLowerCase().includes(q) ||
                    s.busName.toLowerCase().includes(q) ||
                    s.resolvedPhone.toLowerCase().includes(q);
                if (!matches) return false;
            }

            return true;
        });
    }, [enrichedStudents, audienceMode, selectedRouteId, selectedVehicleId, selectedClass, commutePrefFilter, searchQuery]);

    // Reset exclusions when primary audience filter changes
    useEffect(() => {
        setExcludedIds(new Set());
    }, [audienceMode, selectedRouteId, selectedVehicleId, selectedClass, commutePrefFilter]);

    const toggleStudentSelection = (studentId: string) => {
        setExcludedIds(prev => {
            const next = new Set(prev);
            if (next.has(studentId)) next.delete(studentId);
            else next.add(studentId);
            return next;
        });
    };

    const selectAllFiltered = () => {
        setExcludedIds(prev => {
            const next = new Set(prev);
            filteredStudents.forEach(s => next.delete(s.id));
            return next;
        });
    };

    const clearAllFiltered = () => {
        setExcludedIds(prev => {
            const next = new Set(prev);
            filteredStudents.forEach(s => next.add(s.id));
            return next;
        });
    };

    const selectedStudents = useMemo(
        () => filteredStudents.filter(s => !excludedIds.has(s.id)),
        [filteredStudents, excludedIds]
    );

    const hasMergeTags = useMemo(
        () => /\{(student_name|adm_no|route_name|bus_name|school_name)\}/i.test(message),
        [message]
    );

    // Extra ad-hoc numbers
    const extraPhones = useMemo(() => {
        if (!extraPhonesRaw.trim()) return [];
        const tokens = extraPhonesRaw
            .split(/[\n,;]+/)
            .map(t => t.trim())
            .filter(Boolean);
        const valid: string[] = [];
        tokens.forEach(tok => {
            const f = formatPhoneNumber(tok);
            if (f && !isPlaceholderPhone(f)) valid.push(f);
        });
        return Array.from(new Set(valid));
    }, [extraPhonesRaw]);

    const missingPhoneCount = useMemo(
        () => selectedStudents.filter(s => !s.hasValidPhone).length,
        [selectedStudents]
    );

    // Build effective dispatch recipient targets
    const dispatchTargets = useMemo(() => {
        const validStudents = selectedStudents.filter(s => s.hasValidPhone);
        const targets: Array<{
            phone: string;
            studentName: string;
            admNo: string;
            routeName: string;
            busName: string;
        }> = [];
        const seenPhones = new Set<string>();

        validStudents.forEach(s => {
            const shouldDedupe = !hasMergeTags && deduplicatePhones;
            if (shouldDedupe && seenPhones.has(s.resolvedPhone)) return;
            seenPhones.add(s.resolvedPhone);
            targets.push({
                phone: s.resolvedPhone,
                studentName: s.name,
                admNo: s.admissionNumber || 'N/A',
                routeName: s.routeName || 'School Transport',
                busName: s.busName || 'School Bus'
            });
        });

        extraPhones.forEach(phone => {
            if (seenPhones.has(phone)) return;
            seenPhones.add(phone);
            targets.push({
                phone,
                studentName: 'Parent/Guardian',
                admNo: '—',
                routeName: 'School Transport',
                busName: 'School Bus'
            });
        });

        return targets;
    }, [selectedStudents, extraPhones, hasMergeTags, deduplicatePhones]);

    const resolveMessage = useCallback(
        (template: string, target: { studentName: string; admNo: string; routeName: string; busName: string }) => {
            const schoolName = currentInstitution?.name || 'School';
            return template
                .replace(/\{student_name\}/gi, target.studentName)
                .replace(/\{adm_no\}/gi, target.admNo)
                .replace(/\{route_name\}/gi, target.routeName)
                .replace(/\{bus_name\}/gi, target.busName)
                .replace(/\{school_name\}/gi, schoolName);
        },
        [currentInstitution?.name]
    );

    const smsStats = useMemo(() => calculateSmsStats(message), [message]);
    const estimatedUnits = useMemo(() => {
        if (dispatchTargets.length === 0 || !message.trim()) return 0;
        if (!hasMergeTags) return dispatchTargets.length * Math.max(1, smsStats.pages);
        return dispatchTargets.reduce((sum, t) => sum + Math.max(1, calculateSmsStats(resolveMessage(message, t)).pages), 0);
    }, [dispatchTargets, message, hasMergeTags, smsStats.pages, resolveMessage]);

    const samplePreview = useMemo(() => {
        if (!message.trim() || !hasMergeTags) return '';
        const first = dispatchTargets[0] || {
            studentName: 'Jane Doe',
            admNo: 'ADM-102',
            routeName: routes[0]?.name || 'Route A',
            busName: routes[0]?.bus || vehicles[0]?.plateNumber || 'School Bus'
        };
        return resolveMessage(message, first);
    }, [message, hasMergeTags, dispatchTargets, routes, vehicles, resolveMessage]);

    const insertMergeTag = (tag: string) => {
        setMessage(prev => (prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? `${prev} ${tag}` : `${prev}${tag}`));
    };

    const transportAssignedCount = useMemo(
        () => enrichedStudents.filter(s => s.isTransportAssigned).length,
        [enrichedStudents]
    );

    const routeCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        enrichedStudents.forEach(s => {
            if (s.assignedRouteId) {
                counts[s.assignedRouteId] = (counts[s.assignedRouteId] || 0) + 1;
            }
        });
        return counts;
    }, [enrichedStudents]);

    const vehicleCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        enrichedStudents.forEach(s => {
            if (s.assignedVehicleId) {
                counts[s.assignedVehicleId] = (counts[s.assignedVehicleId] || 0) + 1;
            }
        });
        return counts;
    }, [enrichedStudents]);

    const sendSingleOrBulk = async (recipient: string | string[], body: string, units: number) => {
        if (onSendSms) {
            return onSendSms(recipient, body, smsConfig, units, currentInstitution?.id);
        }
        return apiService.sendSms(recipient, body, smsConfig, units, currentInstitution?.id);
    };

    const handleRequestSend = () => {
        setStatusBanner(null);
        if (!message.trim()) {
            setStatusBanner({ type: 'error', text: 'Please type a message or choose a template before sending.' });
            return;
        }
        if (dispatchTargets.length === 0) {
            setStatusBanner({ type: 'error', text: 'No valid parent phone numbers selected. Select students with phone numbers or add manual numbers.' });
            return;
        }
        if (typeof liveBalance === 'number' && liveBalance < estimatedUnits) {
            setStatusBanner({
                type: 'error',
                text: `Insufficient SMS balance (${liveBalance.toLocaleString()} units available, ${estimatedUnits.toLocaleString()} required). Please top up SMS units.`
            });
            setIsBuySmsOpen(true);
            return;
        }
        setIsConfirmOpen(true);
    };

    const handleConfirmSend = async () => {
        setIsConfirmOpen(false);
        setIsSending(true);
        setSendProgress({ sent: 0, total: dispatchTargets.length });
        setStatusBanner(null);

        let successCount = 0;
        let failCount = 0;
        let lastError = '';
        let latestRemaining: number | undefined;

        try {
            if (hasMergeTags) {
                const batchSize = 10;
                for (let i = 0; i < dispatchTargets.length; i += batchSize) {
                    const batch = dispatchTargets.slice(i, i + batchSize);
                    const results = await Promise.all(
                        batch.map(async target => {
                            const personalized = resolveMessage(message, target);
                            const units = Math.max(1, calculateSmsStats(personalized).pages);
                            try {
                                const res = await sendSingleOrBulk(target.phone, personalized, units);
                                return res;
                            } catch (err: any) {
                                return { success: false, message: err?.message || 'Send error' };
                            }
                        })
                    );
                    results.forEach(res => {
                        if (res?.success) {
                            successCount++;
                            if (typeof res.remainingBalance === 'number') latestRemaining = res.remainingBalance;
                        } else {
                            failCount++;
                            if (res?.message) lastError = res.message;
                        }
                    });
                    setSendProgress({ sent: Math.min(i + batch.length, dispatchTargets.length), total: dispatchTargets.length });
                }
            } else {
                const phones = dispatchTargets.map(t => t.phone);
                const chunkSize = 50;
                for (let i = 0; i < phones.length; i += chunkSize) {
                    const chunk = phones.slice(i, i + chunkSize);
                    const res = await sendSingleOrBulk(chunk, message, Math.max(1, smsStats.pages));
                    if (res?.success) {
                        successCount += chunk.length;
                        if (typeof res.remainingBalance === 'number') latestRemaining = res.remainingBalance;
                    } else {
                        failCount += chunk.length;
                        if (res?.message) lastError = res.message;
                    }
                    setSendProgress({ sent: Math.min(i + chunk.length, phones.length), total: phones.length });
                }
            }

            if (typeof latestRemaining === 'number') {
                setLiveBalance(latestRemaining);
            }

            const newLog: SmsDispatchLog = {
                id: `tsms_${Date.now()}`,
                recipientCount: dispatchTargets.length,
                recipientsPreview: dispatchTargets.slice(0, 3).map(t => t.phone).join(', ') + (dispatchTargets.length > 3 ? ` +${dispatchTargets.length - 3} more` : ''),
                message,
                status: failCount === 0 ? 'sent' : successCount > 0 ? 'partial' : 'failed',
                sentAt: new Date().toISOString(),
                unitsUsed: successCount > 0 ? estimatedUnits : 0,
                errorMessage: failCount > 0 ? lastError : undefined
            };

            setDispatchHistory(prev => {
                const next = [newLog, ...prev].slice(0, 15);
                try {
                    localStorage.setItem(`eduai_transport_sms_history_${currentInstitution?.id}`, JSON.stringify(next));
                } catch (_) {}
                return next;
            });

            if (failCount === 0) {
                const msg = `Bulk SMS sent successfully to ${successCount} parent contact(s)!`;
                setStatusBanner({ type: 'success', text: msg });
                toastSuccess(msg);
                setMessage('');
                setExtraPhonesRaw('');
            } else if (successCount > 0) {
                const msg = `Partially sent: ${successCount} succeeded, ${failCount} failed. ${lastError || ''}`;
                setStatusBanner({ type: 'warning', text: msg });
                toastError(msg);
            } else {
                const msg = lastError || 'Failed to dispatch Bulk SMS. Please check your SMS gateway configuration and balance.';
                setStatusBanner({ type: 'error', text: msg });
                toastError(msg);
            }

            loadRecentLogs();
        } catch (err: any) {
            const msg = err?.message || 'Unexpected error while sending Bulk SMS.';
            setStatusBanner({ type: 'error', text: msg });
            toastError(msg);
        } finally {
            setIsSending(false);
            setSendProgress(null);
        }
    };

    const allFilteredSelected = filteredStudents.length > 0 && filteredStudents.every(s => !excludedIds.has(s.id));

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Top Summary Banner */}
            <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] p-6 sm:p-8 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/50 shrink-0">
                            <MessageSquare className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                Parent <span className="text-indigo-600">Bulk SMS</span>
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
                                Broadcast bus delays, route updates, school trip reminders, and fee alerts directly to parents.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                            <Coins className={`w-4 h-4 ${typeof liveBalance === 'number' && liveBalance < 20 ? 'text-rose-500' : 'text-emerald-500'}`} />
                            <div>
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">SMS Balance</p>
                                <p className="text-sm font-black text-slate-900 dark:text-white">
                                    {typeof liveBalance === 'number' ? `${liveBalance.toLocaleString()} units` : 'Available on send'}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsBuySmsOpen(true)}
                            className="px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center gap-2 shadow-sm active:scale-95"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Top Up SMS
                        </button>
                    </div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Transport Students</p>
                        <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{transportAssignedCount}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Selected Contacts</p>
                        <p className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{dispatchTargets.length}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Missing Phones</p>
                        <p className={`text-xl font-black mt-1 ${missingPhoneCount > 0 ? 'text-amber-500' : 'text-slate-900 dark:text-white'}`}>{missingPhoneCount}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Estimated Units</p>
                        <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{estimatedUnits}</p>
                    </div>
                </div>
            </div>

            {/* Status Banner */}
            {statusBanner && (
                <div
                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                        statusBanner.type === 'success'
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : statusBanner.type === 'warning'
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                            : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                    }`}
                >
                    {statusBanner.type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    ) : (
                        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <p className="text-xs font-bold flex-1">{statusBanner.text}</p>
                    <button onClick={() => setStatusBanner(null)} className="opacity-60 hover:opacity-100">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Main Grid: Audience Selector (left) & Composer (right) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Audience Selection Column */}
                <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] p-6 shadow-sm flex flex-col max-h-[820px]">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                            <Users className="w-4 h-4 text-indigo-600" />
                            1. Select Parent Recipients
                        </h3>
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                            {selectedStudents.length} / {filteredStudents.length}
                        </span>
                    </div>

                    {/* Audience Mode Pills */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                        {[
                            { id: 'transport', label: 'All Commuters' },
                            { id: 'route', label: 'By Route' },
                            { id: 'vehicle', label: 'By Bus' },
                            { id: 'class', label: `By ${classFilterLabel}` },
                            { id: 'all', label: 'All Students' }
                        ].map(mode => (
                            <button
                                key={mode.id}
                                type="button"
                                onClick={() => setAudienceMode(mode.id as any)}
                                className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                    audienceMode === mode.id
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                {mode.label}
                            </button>
                        ))}
                    </div>

                    {/* Secondary Filters */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3">
                        {audienceMode === 'route' && (
                            <select
                                value={selectedRouteId}
                                onChange={e => setSelectedRouteId(e.target.value)}
                                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                            >
                                <option value="">All Bus Routes ({transportAssignedCount})</option>
                                {routes.map(r => (
                                    <option key={r.id} value={r.id}>
                                        {r.name} ({routeCounts[r.id] || 0})
                                    </option>
                                ))}
                            </select>
                        )}
                        {audienceMode === 'vehicle' && (
                            <select
                                value={selectedVehicleId}
                                onChange={e => setSelectedVehicleId(e.target.value)}
                                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                            >
                                <option value="">All Buses / Vehicles</option>
                                {vehicles.map(v => (
                                    <option key={v.id} value={v.id}>
                                        {v.plateNumber || v.label || v.model || 'Vehicle'} ({vehicleCounts[v.id] || 0})
                                    </option>
                                ))}
                            </select>
                        )}
                        {audienceMode === 'class' && (
                            <select
                                value={selectedClass}
                                onChange={e => setSelectedClass(e.target.value)}
                                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                            >
                                <option value="all">{allClassesLabel}</option>
                                {classOptions.map(c => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        )}

                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Search student, adm, route..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                            />
                        </div>

                        <div className="relative flex items-center">
                            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                            <select
                                value={commutePrefFilter}
                                onChange={e => setCommutePrefFilter(e.target.value as any)}
                                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                            >
                                <option value="all">Any Trip Type</option>
                                <option value="round_trip">Round Trip</option>
                                <option value="one_way_pickup">One-Way Pick-up</option>
                                <option value="one_way_drop">One-Way Drop-off</option>
                            </select>
                        </div>
                    </div>

                    {/* Select All / Clear Row */}
                    <div className="flex items-center justify-between py-2 border-y border-slate-100 dark:border-slate-800 mb-2 text-[10px] font-black uppercase tracking-wider">
                        <button
                            type="button"
                            onClick={allFilteredSelected ? clearAllFiltered : selectAllFiltered}
                            className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                            {allFilteredSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                            {allFilteredSelected ? 'Deselect All Shown' : 'Select All Shown'}
                        </button>
                        <label className={`flex items-center gap-1.5 cursor-pointer ${hasMergeTags ? 'opacity-50' : ''}`} title="Avoid sending duplicate identical SMS to parents with multiple children">
                            <input
                                type="checkbox"
                                checked={deduplicatePhones}
                                disabled={hasMergeTags}
                                onChange={e => setDeduplicatePhones(e.target.checked)}
                                className="rounded accent-indigo-600"
                            />
                            <span className="text-slate-500 dark:text-slate-400">Deduplicate phones</span>
                        </label>
                    </div>

                    {/* Student / Parent Contact List */}
                    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-[220px]">
                        {filteredStudents.map(student => {
                            const isChecked = !excludedIds.has(student.id);
                            return (
                                <button
                                    key={student.id}
                                    type="button"
                                    onClick={() => toggleStudentSelection(student.id)}
                                    className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                                        isChecked
                                            ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/50'
                                            : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 opacity-60 hover:opacity-100'
                                    }`}
                                >
                                    <div className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0">
                                        {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-600" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-black text-slate-900 dark:text-white truncate">{student.name}</p>
                                            {student.admissionNumber && (
                                                <span className="text-[9px] font-mono font-bold text-slate-400 shrink-0">{student.admissionNumber}</span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                                            {student.routeName && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                                    <MapPin className="w-2.5 h-2.5 text-indigo-500" />
                                                    {student.routeName}
                                                </span>
                                            )}
                                            {student.busName && !student.routeName && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                                    <Bus className="w-2.5 h-2.5 text-indigo-500" />
                                                    {student.busName}
                                                </span>
                                            )}
                                            {student.studentClass && (
                                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                                    {student.studentClass}
                                                </span>
                                            )}
                                        </div>
                                        <div className="mt-1">
                                            {student.hasValidPhone ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                                    <Phone className="w-2.5 h-2.5" />
                                                    {student.resolvedPhone}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500">
                                                    <AlertTriangle className="w-2.5 h-2.5" />
                                                    No valid parent phone
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}

                        {filteredStudents.length === 0 && (
                            <div className="py-12 text-center">
                                <Bus className="w-10 h-10 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                                <p className="text-xs font-black uppercase tracking-wider text-slate-400">
                                    No matching students found
                                </p>
                                {audienceMode === 'transport' && (
                                    <button
                                        type="button"
                                        onClick={() => setAudienceMode('all')}
                                        className="mt-3 text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:underline"
                                    >
                                        Switch to All Students
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Optional Extra Manual Numbers */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1.5">
                            Extra Manual Phone Numbers (optional)
                        </label>
                        <input
                            type="text"
                            value={extraPhonesRaw}
                            onChange={e => setExtraPhonesRaw(e.target.value)}
                            placeholder="e.g. 0712345678, 0722000111"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none focus:border-indigo-500 dark:text-white"
                        />
                        {extraPhones.length > 0 && (
                            <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                                +{extraPhones.length} valid extra number(s) added
                            </p>
                        )}
                    </div>
                </div>

                {/* Composer Column */}
                <div className="xl:col-span-7 space-y-6">
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] p-6 sm:p-8 shadow-sm">
                        <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2 mb-4">
                            <Send className="w-4 h-4 text-indigo-600" />
                            2. Compose Transport Broadcast
                        </h3>

                        {/* Quick Templates */}
                        <div className="mb-4">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-indigo-500" />
                                Quick Templates
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {TEMPLATES.map(tpl => (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        onClick={() => setMessage(tpl.text)}
                                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 text-[10px] font-black text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all"
                                    >
                                        {tpl.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Merge Tags */}
                        <div className="mb-3">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">
                                Insert Personalization Tag
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {MERGE_TAGS.map(m => (
                                    <button
                                        key={m.tag}
                                        type="button"
                                        onClick={() => insertMergeTag(m.tag)}
                                        className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50 text-[10px] font-mono font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-all"
                                    >
                                        {m.tag}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Textarea */}
                        <textarea
                            rows={5}
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                            placeholder="Write your message to parents here... e.g. Dear Parent, please note that morning pickup for {route_name} will be 15 minutes late today."
                            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 focus:border-indigo-500 outline-none text-sm font-medium text-slate-900 dark:text-white resize-y transition-colors"
                        />

                        {/* Live Counter */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-[10px] font-bold">
                            <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
                                <span>{smsStats.length} chars</span>
                                <span>•</span>
                                <span>{smsStats.pages} SMS page{smsStats.pages === 1 ? '' : 's'} ({smsStats.isUnicode ? 'Unicode' : 'GSM'})</span>
                                {hasMergeTags && (
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-black uppercase tracking-wider text-[9px]">
                                        Personalized
                                    </span>
                                )}
                            </div>
                            <span className="text-slate-700 dark:text-slate-200 font-black uppercase tracking-wider">
                                Total: {estimatedUnits} unit{estimatedUnits === 1 ? '' : 's'} for {dispatchTargets.length} parent{dispatchTargets.length === 1 ? '' : 's'}
                            </span>
                        </div>

                        {/* Live Preview when Merge Tags used */}
                        {samplePreview && (
                            <div className="mt-4 p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                                <p className="text-[9px] font-black uppercase tracking-widest text-indigo-500 mb-1">
                                    Live Preview (First Recipient)
                                </p>
                                <p className="text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{samplePreview}</p>
                            </div>
                        )}

                        {/* Progress Bar */}
                        {isSending && sendProgress && (
                            <div className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
                                    <span>Dispatching SMS...</span>
                                    <span>{sendProgress.sent} / {sendProgress.total}</span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-600 transition-all duration-300"
                                        style={{ width: `${Math.round((sendProgress.sent / Math.max(1, sendProgress.total)) * 100)}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Inline Confirmation Step */}
                        {isConfirmOpen && !isSending ? (
                            <div className="mt-5 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5">
                                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-xs font-black text-amber-900 dark:text-amber-200">
                                            Confirm Bulk SMS Broadcast
                                        </p>
                                        <p className="text-[11px] font-medium text-amber-800/80 dark:text-amber-300/80">
                                            Send to <strong>{dispatchTargets.length}</strong> recipient(s) using ~<strong>{estimatedUnits}</strong> SMS unit(s)?
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsConfirmOpen(false)}
                                        className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleConfirmSend}
                                        className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        Confirm & Send
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => { setMessage(''); setStatusBanner(null); setIsConfirmOpen(false); }}
                                    disabled={isSending || !message}
                                    className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-all"
                                >
                                    Clear Draft
                                </button>
                                <button
                                    type="button"
                                    onClick={handleRequestSend}
                                    disabled={isSending || dispatchTargets.length === 0 || !message.trim()}
                                    className="px-8 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
                                >
                                    <Send className="w-4 h-4" />
                                    {isSending ? 'Sending...' : `Send Bulk SMS (${dispatchTargets.length})`}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Recent Dispatches */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2.5rem] p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 flex items-center gap-2">
                                <Clock className="w-4 h-4 text-indigo-500" />
                                Recent SMS Broadcasts
                            </h3>
                            <button
                                type="button"
                                onClick={loadRecentLogs}
                                disabled={loadingLogs}
                                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-colors"
                                title="Refresh SMS logs"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                            </button>
                        </div>

                        {dispatchHistory.length === 0 && serverLogs.length === 0 ? (
                            <div className="py-8 text-center">
                                <FileText className="w-8 h-8 text-slate-200 dark:text-slate-700 mx-auto mb-2" />
                                <p className="text-[11px] font-bold text-slate-400">No transport SMS broadcasts sent yet.</p>
                            </div>
                        ) : (
                            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                                {dispatchHistory.map(log => (
                                    <div key={log.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                                    log.status === 'sent'
                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                                                        : log.status === 'partial'
                                                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                                                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                                                }`}>
                                                    {log.status}
                                                </span>
                                                <span className="text-[10px] font-black text-slate-700 dark:text-slate-200">
                                                    {log.recipientCount} recipient{log.recipientCount === 1 ? '' : 's'}
                                                </span>
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-400">
                                                {new Date(log.sentAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{log.message}</p>
                                        {log.errorMessage && (
                                            <p className="text-[10px] font-bold text-rose-500 mt-1">{log.errorMessage}</p>
                                        )}
                                    </div>
                                ))}

                                {dispatchHistory.length === 0 && serverLogs.map((log: any, idx: number) => (
                                    <div key={log.id || idx} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                                                {log.status || 'Sent'}
                                            </span>
                                            <span className="text-[10px] font-bold text-slate-400">
                                                {log.sentAt || log.createdAt ? new Date(log.sentAt || log.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{log.message}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Buy SMS Credits Modal */}
            <BuySMSModal
                isOpen={isBuySmsOpen}
                onClose={() => setIsBuySmsOpen(false)}
                onPurchaseComplete={(units, newBalance) => {
                    if (typeof newBalance === 'number') {
                        setLiveBalance(newBalance);
                    } else {
                        setLiveBalance(prev => (typeof prev === 'number' ? prev + units : units));
                    }
                    setIsBuySmsOpen(false);
                    toastSuccess(`SMS top-up complete! Added ${units.toLocaleString()} units.`);
                }}
                mpesaConfig={currentInstitution?.mpesaConfig}
                airtelMoneyConfig={(currentInstitution as any)?.airtelMoneyConfig}
                intasendConfig={(currentInstitution as any)?.intasendConfig}
                ncbaConfig={(currentInstitution as any)?.ncbaConfig}
                institutionId={currentInstitution?.id || ''}
                institutionCode={currentInstitution?.institutionCode || ''}
                institutionName={currentInstitution?.name || 'School'}
                smsUnitPrice={effectiveSmsUnitPrice}
                requesterId={currentUser?.id}
            />
        </div>
    );
};
