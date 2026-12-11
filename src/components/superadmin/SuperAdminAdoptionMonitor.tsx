import React, { useEffect, useMemo, useState } from 'react';
import {
    Activity, AlertTriangle, CheckCircle2, Clock, Download, ExternalLink,
    Filter, MessageSquare, Search, Send, Sparkles, TrendingUp, Users, Building2, Check, X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type {
    ActivityLog, Course, FeeStructure, Institution, Invoice,
    MpesaTransaction, Receipt, Subject, User
} from '../../types';
import { apiService } from '../../services/apiService';

export type OnboardingStage = 'registered' | 'data_import' | 'training' | 'pilot' | 'live' | 'churn_risk';

interface AdoptionNoteEntry {
    stage: OnboardingStage;
    note: string;
    updatedAt: string;
}

interface SuperAdminAdoptionMonitorProps {
    institutions: Institution[];
    users: User[];
    invoices: Invoice[];
    receipts: Receipt[];
    transactions: MpesaTransaction[];
    activityLog: ActivityLog[];
    courses: Course[];
    subjects: Subject[];
    feeStructures: FeeStructure[];
    onLoginAsAdmin?: (institutionId: string) => void;
    onSendSms?: (phone: string, message: string, instId?: string) => Promise<any>;
    onLogAction?: (action: string) => Promise<void>;
}

const STAGE_META: Record<OnboardingStage, { label: string; badge: string }> = {
    registered: { label: 'Registered', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
    data_import: { label: 'Data Import', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
    training: { label: 'Staff Training', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
    pilot: { label: 'Pilot Live', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
    live: { label: 'Live / Adopted', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    churn_risk: { label: 'Churn Risk', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const TRACKED_MODULES: { key: string; label: string; aliases: string[] }[] = [
    { key: 'finance', label: 'Finance & Billing', aliases: ['finance', 'billing', 'fees', 'accounting'] },
    { key: 'academics', label: 'Academics & Exams', aliases: ['academics', 'edu', 'exams', 'timetable'] },
    { key: 'transport', label: 'School Transport', aliases: ['transport', 'bus', 'fleet'] },
    { key: 'library', label: 'Library', aliases: ['library', 'books'] },
    { key: 'inventory', label: 'Inventory & Stores', aliases: ['inventory', 'stores', 'procurement'] },
    { key: 'attendance', label: 'Biometrics & Security', aliases: ['attendance', 'biometrics', 'security'] },
    { key: 'hr_payroll', label: 'HR & Payroll', aliases: ['hr', 'hr_payroll', 'payroll'] },
    { key: 'parent_portal', label: 'Parent Portal', aliases: ['parent_portal', 'parents'] },
];

const ADOPTION_IMS_ID = 'ims_superadmin_adoption_tracker_SYSTEM';

export const SuperAdminAdoptionMonitor: React.FC<SuperAdminAdoptionMonitorProps> = ({
    institutions,
    users,
    invoices,
    receipts,
    transactions,
    activityLog,
    courses,
    subjects,
    feeStructures,
    onLoginAsAdmin,
    onSendSms,
    onLogAction,
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [healthFilter, setHealthFilter] = useState<'all' | 'healthy' | 'onboarding' | 'at_risk'>('all');
    const [upsellModuleFilter, setUpsellModuleFilter] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [trackerMap, setTrackerMap] = useState<Record<string, AdoptionNoteEntry>>({});
    const [editingInstId, setEditingInstId] = useState<string | null>(null);
    const [draftStage, setDraftStage] = useState<OnboardingStage>('registered');
    const [draftNote, setDraftNote] = useState('');
    const [isSavingTracker, setIsSavingTracker] = useState(false);
    const [nudgeModalInst, setNudgeModalInst] = useState<{ inst: Institution; missingStep: string } | null>(null);
    const [nudgeMessage, setNudgeMessage] = useState('');
    const [isSendingNudge, setIsSendingNudge] = useState(false);
    const [statusToast, setStatusToast] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setStatusToast(msg);
        setTimeout(() => setStatusToast(null), 4000);
    };

    // Load persisted onboarding stages & follow-up notes
    useEffect(() => {
        let mounted = true;
        apiService
            .fetchModuleRecords<any>('institution_module_states', 'SYSTEM')
            .then((rows) => {
                if (!mounted || !Array.isArray(rows)) return;
                const match = rows.find(
                    (r: any) => r && (r.id === ADOPTION_IMS_ID || r.moduleId === 'superadmin_adoption_tracker' || r.module_id === 'superadmin_adoption_tracker')
                );
                const container = match?.stateData || match?.state_data || match?.data || match?.settings || {};
                if (container?.entries && typeof container.entries === 'object') {
                    setTrackerMap(container.entries);
                }
            })
            .catch(() => {});
        return () => { mounted = false; };
    }, []);

    const saveTrackerEntry = async (instId: string, stage: OnboardingStage, note: string) => {
        setIsSavingTracker(true);
        try {
            const nextMap: Record<string, AdoptionNoteEntry> = {
                ...trackerMap,
                [instId]: { stage, note: note.trim(), updatedAt: new Date().toISOString() },
            };
            setTrackerMap(nextMap);
            const payload = { entries: nextMap };
            await apiService.saveModuleRecord('institution_module_states', {
                id: ADOPTION_IMS_ID,
                institution_id: 'SYSTEM',
                institutionId: 'SYSTEM',
                module_id: 'superadmin_adoption_tracker',
                moduleId: 'superadmin_adoption_tracker',
                moduleName: 'Super Admin Adoption Tracker',
                status: 'active',
                data: payload,
                settings: payload,
                stateData: payload,
                updated_at: new Date().toISOString(),
            });
            setEditingInstId(null);
            showToast('Onboarding stage & follow-up note saved.');
        } catch (err: any) {
            showToast(`Could not save note: ${err?.message || 'Unknown error'}`);
        } finally {
            setIsSavingTracker(false);
        }
    };

    // Build per-institution adoption intelligence
    const institutionReports = useMemo(() => {
        const now = Date.now();
        const dayMs = 24 * 60 * 60 * 1000;

        // Pre-index records by institutionId for O(N) performance
        const usersByInst = new Map<string, User[]>();
        (users || []).forEach(u => {
            const id = String(u?.institutionId || (u as any)?.institution_id || '');
            if (!id) return;
            if (!usersByInst.has(id)) usersByInst.set(id, []);
            usersByInst.get(id)!.push(u);
        });

        const invoicesByInst = new Map<string, number>();
        (invoices || []).forEach(inv => {
            const id = String(inv?.institutionId || (inv as any)?.institution_id || '');
            if (!id) return;
            invoicesByInst.set(id, (invoicesByInst.get(id) || 0) + 1);
        });

        const receiptsByInst = new Map<string, number>();
        (receipts || []).forEach(r => {
            const id = String(r?.institutionId || (r as any)?.institution_id || '');
            if (!id) return;
            receiptsByInst.set(id, (receiptsByInst.get(id) || 0) + 1);
        });

        const txnsByInst = new Map<string, number>();
        (transactions || []).forEach(t => {
            const id = String(t?.institutionId || (t as any)?.institution_id || '');
            if (!id) return;
            txnsByInst.set(id, (txnsByInst.get(id) || 0) + 1);
        });

        const coursesByInst = new Map<string, number>();
        (courses || []).forEach(c => {
            const id = String(c?.institutionId || (c as any)?.institution_id || '');
            if (!id) return;
            coursesByInst.set(id, (coursesByInst.get(id) || 0) + 1);
        });

        const subjectsByInst = new Map<string, number>();
        (subjects || []).forEach(s => {
            const id = String(s?.institutionId || (s as any)?.institution_id || '');
            if (!id) return;
            subjectsByInst.set(id, (subjectsByInst.get(id) || 0) + 1);
        });

        const feeStructByInst = new Map<string, number>();
        (feeStructures || []).forEach(fs => {
            const id = String(fs?.institutionId || (fs as any)?.institution_id || '');
            if (!id) return;
            feeStructByInst.set(id, (feeStructByInst.get(id) || 0) + 1);
        });

        const lastActivityByInst = new Map<string, number>();
        (activityLog || []).forEach(log => {
            const id = String(log?.institutionId || (log as any)?.institution_id || '');
            const ts = log?.timestamp ? new Date(log.timestamp).getTime() : 0;
            if (!id || !ts || Number.isNaN(ts)) return;
            if (ts > (lastActivityByInst.get(id) || 0)) {
                lastActivityByInst.set(id, ts);
            }
        });

        return (institutions || [])
            .filter(inst => inst && inst.id && inst.id !== 'SYSTEM' && inst.institutionType !== 'Reseller')
            .map(inst => {
                const instUsers = usersByInst.get(inst.id) || [];
                const studentCount = instUsers.filter(u =>
                    ['student', 'learner', 'pupil', 'scholar'].includes(String(u.role || '').toLowerCase())
                ).length;
                const staffCount = instUsers.filter(u =>
                    !['student', 'learner', 'pupil', 'scholar', 'parent', 'super_admin'].includes(String(u.role || '').toLowerCase())
                ).length;

                const invoiceCount = invoicesByInst.get(inst.id) || 0;
                const receiptCount = receiptsByInst.get(inst.id) || 0;
                const txnCount = txnsByInst.get(inst.id) || 0;
                const courseCount = coursesByInst.get(inst.id) || 0;
                const subjectCount = subjectsByInst.get(inst.id) || 0;
                const feeStructCount = feeStructByInst.get(inst.id) || 0;
                const lastActiveTs = lastActivityByInst.get(inst.id) || 0;
                const daysSinceActive = lastActiveTs > 0 ? Math.floor((now - lastActiveTs) / dayMs) : null;

                // Milestones
                const hasBranding = Boolean(
                    inst.logoUrl ||
                    (inst as any).logo_url ||
                    inst.letterheadConfig?.headerImageUrl ||
                    inst.letterheadConfig?.stampImageUrl ||
                    inst.letterheadConfig?.stampConfig
                );
                const hasTeam = staffCount >= 2;
                const hasRecords = studentCount > 0 || courseCount > 0 || subjectCount > 0;
                const hasFinanceActivity = invoiceCount > 0 || receiptCount > 0 || txnCount > 0 || feeStructCount > 0;
                const isRecentlyActive = daysSinceActive !== null && daysSinceActive <= 14;
                const isSemiActive = daysSinceActive !== null && daysSinceActive <= 30;

                let score = 0;
                if (hasBranding) score += 15;
                if (hasTeam) score += 20;
                if (hasRecords) score += 20;
                if (hasFinanceActivity) score += 25;
                if (isRecentlyActive) score += 20;
                else if (isSemiActive) score += 10;

                const isSuspended = inst.status === 'suspended' || Boolean((inst as any).isSuspendedForBilling);
                const health: 'healthy' | 'onboarding' | 'at_risk' =
                    isSuspended || score < 35 || (daysSinceActive !== null && daysSinceActive > 30)
                        ? 'at_risk'
                        : score >= 70
                            ? 'healthy'
                            : 'onboarding';

                // Enabled modules detection
                const rawModules: string[] = Array.isArray((inst as any).enabledModules)
                    ? (inst as any).enabledModules
                    : Array.isArray((inst as any).enabled_modules)
                        ? (inst as any).enabled_modules
                        : [];
                const normalizedMods = new Set<string>(rawModules.map(m => String(m || '').toLowerCase()));
                if (hasFinanceActivity) normalizedMods.add('finance');
                if (courseCount > 0 || subjectCount > 0) normalizedMods.add('academics');

                // Next recommended step for nudge message
                const missingStep = !hasRecords
                    ? 'importing your students/records from Excel'
                    : !hasTeam
                        ? 'adding your staff & department accounts'
                        : !hasFinanceActivity
                            ? 'setting up your fee structure & M-Pesa billing'
                            : !hasBranding
                                ? 'uploading your logo, letterhead & official stamp'
                                : 'exploring additional modules like School Transport or Library';

                const savedTracker = trackerMap[inst.id];
                const defaultStage: OnboardingStage =
                    health === 'healthy' ? 'live' : health === 'onboarding' ? 'pilot' : 'registered';

                return {
                    inst,
                    score,
                    health,
                    staffCount,
                    studentCount,
                    invoiceCount,
                    receiptCount,
                    txnCount,
                    daysSinceActive,
                    hasBranding,
                    hasTeam,
                    hasRecords,
                    hasFinanceActivity,
                    isRecentlyActive,
                    enabledModulesSet: normalizedMods,
                    missingStep,
                    stage: savedTracker?.stage || defaultStage,
                    note: savedTracker?.note || '',
                };
            })
            .sort((a, b) => b.score - a.score);
    }, [institutions, users, invoices, receipts, transactions, activityLog, courses, subjects, feeStructures, trackerMap]);

    // Network KPIs
    const kpis = useMemo(() => {
        const total = institutionReports.length;
        const healthy = institutionReports.filter(r => r.health === 'healthy').length;
        const onboarding = institutionReports.filter(r => r.health === 'onboarding').length;
        const atRisk = institutionReports.filter(r => r.health === 'at_risk').length;
        const avgScore = total > 0 ? Math.round(institutionReports.reduce((s, r) => s + r.score, 0) / total) : 0;
        return { total, healthy, onboarding, atRisk, avgScore };
    }, [institutionReports]);

    // Module Adoption & Upsell counts
    const moduleStats = useMemo(() => {
        const total = Math.max(1, institutionReports.length);
        return TRACKED_MODULES.map(m => {
            const adoptedCount = institutionReports.filter(r =>
                m.aliases.some(a => r.enabledModulesSet.has(a))
            ).length;
            const upsellTargets = institutionReports.length - adoptedCount;
            return {
                ...m,
                adoptedCount,
                upsellTargets,
                pct: Math.round((adoptedCount / total) * 100),
            };
        });
    }, [institutionReports]);

    const institutionTypes = useMemo(() => {
        const set = new Set<string>();
        institutionReports.forEach(r => {
            if (r.inst.institutionType) set.add(r.inst.institutionType);
        });
        return Array.from(set).sort();
    }, [institutionReports]);

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return institutionReports.filter(r => {
            if (healthFilter !== 'all' && r.health !== healthFilter) return false;
            if (typeFilter !== 'all' && r.inst.institutionType !== typeFilter) return false;
            if (upsellModuleFilter) {
                const mod = TRACKED_MODULES.find(m => m.key === upsellModuleFilter);
                if (mod && mod.aliases.some(a => r.enabledModulesSet.has(a))) return false;
            }
            if (q) {
                const hay = `${r.inst.name || ''} ${r.inst.institutionCode || ''} ${r.inst.email || ''} ${r.inst.phoneNumber || ''} ${r.note || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [institutionReports, healthFilter, typeFilter, upsellModuleFilter, searchQuery]);

    const handleExportExcel = () => {
        const sheetRows = filteredReports.map((r, idx) => ({
            '#': idx + 1,
            Institution: r.inst.name,
            Code: r.inst.institutionCode || '',
            Type: r.inst.institutionType || '',
            'Adoption Score (%)': r.score,
            Health: r.health.toUpperCase(),
            'Onboarding Stage': STAGE_META[r.stage].label,
            'Staff Users': r.staffCount,
            'Students / Members': r.studentCount,
            Invoices: r.invoiceCount,
            Receipts: r.receiptCount,
            'Branding Ready': r.hasBranding ? 'Yes' : 'No',
            'Last Active (Days Ago)': r.daysSinceActive ?? 'Never',
            Phone: r.inst.phoneNumber || '',
            Email: r.inst.email || '',
            'Follow-Up Note': r.note || '',
        }));
        const ws = XLSX.utils.json_to_sheet(sheetRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Adoption Monitor');
        XLSX.writeFile(wb, `EduAI_Adoption_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    const openNudgeModal = (inst: Institution, missingStep: string) => {
        setNudgeModalInst({ inst, missingStep });
        setNudgeMessage(
            `Hello ${inst.name} team, this is EduAI Customer Success checking in! We noticed you're making great progress and would love to help with ${missingStep} so your team gets full value. Reply anytime to schedule a quick 10-min walkthrough.`
        );
    };

    const handleSendNudge = async (channel: 'whatsapp' | 'sms') => {
        if (!nudgeModalInst) return;
        const rawPhone = String(nudgeModalInst.inst.phoneNumber || '').replace(/\D/g, '');
        if (!rawPhone) {
            showToast('No phone number saved for this institution.');
            return;
        }
        const intlPhone = rawPhone.startsWith('0') ? `254${rawPhone.slice(1)}` : rawPhone.startsWith('254') ? rawPhone : `254${rawPhone}`;

        if (channel === 'whatsapp') {
            window.open(`https://wa.me/${intlPhone}?text=${encodeURIComponent(nudgeMessage)}`, '_blank');
            onLogAction?.(`Sent WhatsApp adoption check-in nudge to ${nudgeModalInst.inst.name}`);
            setNudgeModalInst(null);
            return;
        }

        if (!onSendSms) {
            showToast('SMS gateway handler is not configured here. Use WhatsApp nudge instead.');
            return;
        }
        setIsSendingNudge(true);
        try {
            await onSendSms(intlPhone, nudgeMessage, nudgeModalInst.inst.id);
            onLogAction?.(`Sent SMS adoption check-in nudge to ${nudgeModalInst.inst.name}`);
            showToast(`SMS check-in sent to ${nudgeModalInst.inst.name}!`);
            setNudgeModalInst(null);
        } catch (err: any) {
            showToast(`Failed to send SMS: ${err?.message || 'Unknown error'}`);
        } finally {
            setIsSendingNudge(false);
        }
    };

    return (
        <div className="space-y-6 text-left animate-fade-in">
            {statusToast && (
                <div className="fixed bottom-6 right-6 z-[200] px-5 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-2xl border border-indigo-500/30 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{statusToast}</span>
                </div>
            )}

            {/* Header Banner */}
            <div className="bg-white rounded-[2rem] border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black uppercase tracking-widest mb-2">
                        <TrendingUp className="w-3.5 h-3.5" /> Customer Success &amp; Growth Intelligence
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-950 tracking-tight">
                        Institution Adoption &amp; Health Monitor
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                        Track onboarding milestones, spot dormant/at-risk tenants early, send check-in nudges, and uncover module upsell opportunities across your entire network.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-sm flex items-center gap-2 shrink-0"
                >
                    <Download className="w-4 h-4" /> Export Adoption (.xlsx)
                </button>
            </div>

            {/* Executive KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Tracked Tenants</p>
                    <p className="text-3xl font-black text-slate-900 mt-1">{kpis.total}</p>
                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Schools &amp; Enterprises</p>
                </div>
                <div
                    onClick={() => setHealthFilter(healthFilter === 'healthy' ? 'all' : 'healthy')}
                    className={`p-5 rounded-3xl border shadow-sm cursor-pointer transition-all ${
                        healthFilter === 'healthy' ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-slate-200 hover:border-emerald-300'
                    }`}
                >
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Adopted / Healthy</p>
                    <p className="text-3xl font-black text-emerald-700 mt-1">{kpis.healthy}</p>
                    <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">Score 70–100%</p>
                </div>
                <div
                    onClick={() => setHealthFilter(healthFilter === 'onboarding' ? 'all' : 'onboarding')}
                    className={`p-5 rounded-3xl border shadow-sm cursor-pointer transition-all ${
                        healthFilter === 'onboarding' ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200 hover:border-amber-300'
                    }`}
                >
                    <p className="text-[10px] font-black uppercase tracking-widest text-amber-700">Onboarding</p>
                    <p className="text-3xl font-black text-amber-700 mt-1">{kpis.onboarding}</p>
                    <p className="text-[11px] font-semibold text-amber-600 mt-0.5">Score 35–69%</p>
                </div>
                <div
                    onClick={() => setHealthFilter(healthFilter === 'at_risk' ? 'all' : 'at_risk')}
                    className={`p-5 rounded-3xl border shadow-sm cursor-pointer transition-all ${
                        healthFilter === 'at_risk' ? 'bg-rose-50 border-rose-400' : 'bg-white border-slate-200 hover:border-rose-300'
                    }`}
                >
                    <p className="text-[10px] font-black uppercase tracking-widest text-rose-700">At-Risk / Dormant</p>
                    <p className="text-3xl font-black text-rose-600 mt-1">{kpis.atRisk}</p>
                    <p className="text-[11px] font-semibold text-rose-500 mt-0.5">Needs Follow-Up</p>
                </div>
                <div className="bg-indigo-50 p-5 rounded-3xl border border-indigo-200 shadow-sm col-span-2 lg:col-span-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700">Avg Adoption Score</p>
                    <p className="text-3xl font-black text-indigo-700 mt-1">{kpis.avgScore}%</p>
                    <div className="w-full h-2 bg-indigo-200 rounded-full overflow-hidden mt-2">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${kpis.avgScore}%` }} />
                    </div>
                </div>
            </div>

            {/* Module Adoption & Upsell Radar */}
            <div className="bg-white rounded-[2rem] border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-indigo-600" />
                            Module Adoption &amp; Upsell Radar
                        </h3>
                        <p className="text-xs text-slate-500">
                            Click any module card to filter institutions that have <strong>not yet adopted</strong> that module (ready for upsell).
                        </p>
                    </div>
                    {upsellModuleFilter && (
                        <button
                            type="button"
                            onClick={() => setUpsellModuleFilter('')}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1"
                        >
                            <X className="w-3.5 h-3.5" /> Clear Upsell Filter
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {moduleStats.map(m => {
                        const active = upsellModuleFilter === m.key;
                        return (
                            <button
                                key={m.key}
                                type="button"
                                onClick={() => setUpsellModuleFilter(active ? '' : m.key)}
                                className={`p-3.5 rounded-2xl border text-left transition-all ${
                                    active
                                        ? 'bg-indigo-50 border-indigo-400 shadow-sm'
                                        : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-indigo-300'
                                }`}
                            >
                                <div className="flex items-center justify-between text-xs font-black text-slate-900">
                                    <span className="truncate">{m.label}</span>
                                    <span className="text-indigo-600">{m.pct}%</span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden my-2">
                                    <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${m.pct}%` }} />
                                </div>
                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                                    <span>{m.adoptedCount} Active</span>
                                    <span className="text-amber-700">{m.upsellTargets} Upsell Targets</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search institution, code, phone, or follow-up note..."
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-400" />
                    <select
                        value={healthFilter}
                        onChange={(e) => setHealthFilter(e.target.value as any)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                    >
                        <option value="all">All Health Tiers</option>
                        <option value="healthy">Adopted / Healthy (70%+)</option>
                        <option value="onboarding">Onboarding (35–69%)</option>
                        <option value="at_risk">At-Risk / Dormant</option>
                    </select>
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none"
                    >
                        <option value="all">All Verticals</option>
                        {institutionTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
            </div>

            {/* Adoption Matrix Table */}
            <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[1020px]">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                <th className="py-3.5 px-5">Institution</th>
                                <th className="py-3.5 px-4">Adoption Score</th>
                                <th className="py-3.5 px-4">Milestones</th>
                                <th className="py-3.5 px-4">Usage Metrics</th>
                                <th className="py-3.5 px-4">Last Activity</th>
                                <th className="py-3.5 px-4">Stage &amp; Notes</th>
                                <th className="py-3.5 px-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                            {filteredReports.map(row => (
                                <tr key={row.inst.id} className="hover:bg-slate-50/70 transition-colors">
                                    <td className="py-4 px-5">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-black shrink-0 border border-indigo-100">
                                                <Building2 className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-black text-slate-900 truncate max-w-[210px]">{row.inst.name}</p>
                                                <p className="text-[10px] font-semibold text-slate-500">
                                                    {row.inst.institutionType || 'Institution'} • {row.inst.phoneNumber || 'No phone'}
                                                </p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-4 px-4">
                                        <div className="w-28 space-y-1">
                                            <div className="flex items-center justify-between font-black">
                                                <span className={
                                                    row.health === 'healthy' ? 'text-emerald-700' : row.health === 'onboarding' ? 'text-amber-700' : 'text-rose-600'
                                                }>
                                                    {row.score}%
                                                </span>
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                                                    row.health === 'healthy'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : row.health === 'onboarding'
                                                            ? 'bg-amber-50 text-amber-800'
                                                            : 'bg-rose-50 text-rose-700'
                                                }`}>
                                                    {row.health === 'healthy' ? 'Healthy' : row.health === 'onboarding' ? 'Setup' : 'At Risk'}
                                                </span>
                                            </div>
                                            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        row.health === 'healthy' ? 'bg-emerald-500' : row.health === 'onboarding' ? 'bg-amber-500' : 'bg-rose-500'
                                                    }`}
                                                    style={{ width: `${row.score}%` }}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="py-4 px-4">
                                        <div className="flex flex-wrap gap-1 max-w-[190px]">
                                            {[
                                                { ok: row.hasBranding, label: 'Brand' },
                                                { ok: row.hasTeam, label: 'Staff' },
                                                { ok: row.hasRecords, label: 'Data' },
                                                { ok: row.hasFinanceActivity, label: 'Billing' },
                                            ].map(m => (
                                                <span
                                                    key={m.label}
                                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase inline-flex items-center gap-0.5 border ${
                                                        m.ok
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-slate-50 text-slate-400 border-slate-200'
                                                    }`}
                                                >
                                                    {m.ok ? <Check className="w-2.5 h-2.5" /> : null}
                                                    {m.label}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="py-4 px-4 text-[11px] font-bold text-slate-700">
                                        <div className="flex items-center gap-3">
                                            <span title="Staff Users"><Users className="w-3.5 h-3.5 inline text-indigo-500 mr-0.5" />{row.staffCount}</span>
                                            <span title="Students / Members" className="text-slate-600">{row.studentCount} learners</span>
                                        </div>
                                        <p className="text-[10px] text-slate-500 font-semibold mt-0.5">
                                            {row.invoiceCount} inv • {row.receiptCount} rcpt
                                        </p>
                                    </td>
                                    <td className="py-4 px-4">
                                        {row.daysSinceActive === null ? (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                                                <AlertTriangle className="w-3.5 h-3.5" /> No logs yet
                                            </span>
                                        ) : row.daysSinceActive === 0 ? (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                                <Activity className="w-3.5 h-3.5" /> Active Today
                                            </span>
                                        ) : (
                                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                                                row.daysSinceActive <= 7 ? 'text-emerald-700' : row.daysSinceActive <= 21 ? 'text-amber-700' : 'text-rose-600'
                                            }`}>
                                                <Clock className="w-3.5 h-3.5" /> {row.daysSinceActive}d ago
                                            </span>
                                        )}
                                    </td>
                                    <td className="py-4 px-4">
                                        {editingInstId === row.inst.id ? (
                                            <div className="space-y-1.5 min-w-[200px]">
                                                <select
                                                    value={draftStage}
                                                    onChange={(e) => setDraftStage(e.target.value as OnboardingStage)}
                                                    className="w-full px-2 py-1 bg-white border border-indigo-300 rounded-lg text-[11px] font-bold text-slate-800"
                                                >
                                                    {Object.entries(STAGE_META).map(([k, v]) => (
                                                        <option key={k} value={k}>{v.label}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="text"
                                                    value={draftNote}
                                                    onChange={(e) => setDraftNote(e.target.value)}
                                                    placeholder="Follow-up note..."
                                                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-lg text-[11px] text-slate-800"
                                                />
                                                <div className="flex gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={isSavingTracker}
                                                        onClick={() => saveTrackerEntry(row.inst.id, draftStage, draftNote)}
                                                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-black"
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingInstId(null)}
                                                        className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-bold"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingInstId(row.inst.id);
                                                    setDraftStage(row.stage);
                                                    setDraftNote(row.note);
                                                }}
                                                className="text-left group"
                                                title="Click to update onboarding stage & note"
                                            >
                                                <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase ${STAGE_META[row.stage].badge}`}>
                                                    {STAGE_META[row.stage].label}
                                                </span>
                                                <p className="text-[10px] text-slate-500 mt-1 max-w-[190px] truncate group-hover:text-indigo-600">
                                                    {row.note || '+ Add follow-up note'}
                                                </p>
                                            </button>
                                        )}
                                    </td>
                                    <td className="py-4 px-5 text-right">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openNudgeModal(row.inst, row.missingStep)}
                                                className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black uppercase inline-flex items-center gap-1"
                                                title="Send WhatsApp or SMS check-in nudge"
                                            >
                                                <MessageSquare className="w-3 h-3" /> Nudge
                                            </button>
                                            {onLoginAsAdmin && (
                                                <button
                                                    type="button"
                                                    onClick={() => onLoginAsAdmin(row.inst.id)}
                                                    className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black uppercase inline-flex items-center gap-1"
                                                    title="Jump into institution admin portal to assist setup"
                                                >
                                                    <ExternalLink className="w-3 h-3" /> Assist
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredReports.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-sm font-bold text-slate-400">
                                        No institutions match the current adoption filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Check-In Nudge Modal */}
            {nudgeModalInst && (
                <div className="fixed inset-0 z-[150] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 text-left">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h3 className="text-base font-black text-slate-900">Send Adoption Check-In Nudge</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    To: <strong>{nudgeModalInst.inst.name}</strong> ({nudgeModalInst.inst.phoneNumber || 'No phone'})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setNudgeModalInst(null)}
                                className="p-1.5 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <textarea
                            rows={4}
                            value={nudgeMessage}
                            onChange={(e) => setNudgeMessage(e.target.value)}
                            className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                        />

                        <div className="flex flex-wrap justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => handleSendNudge('whatsapp')}
                                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5"
                            >
                                <Send className="w-3.5 h-3.5" /> Open in WhatsApp
                            </button>
                            {onSendSms && (
                                <button
                                    type="button"
                                    disabled={isSendingNudge}
                                    onClick={() => handleSendNudge('sms')}
                                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <MessageSquare className="w-3.5 h-3.5" /> {isSendingNudge ? 'Sending...' : 'Send Direct SMS'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
