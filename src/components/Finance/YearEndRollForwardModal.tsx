import React, { useEffect, useMemo, useState } from 'react';
import { apiService } from '../../services/apiService';
import type { ReportFinancialYearOption } from './FinancialYearReportsView';
import type { FinancialYearPeriod } from '../../utils/financialYearLock';
import { XIcon } from '../icons/XIcon';
import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { ArrowPathIcon } from '../icons/ArrowPathIcon';
import {
    parseOpeningAmt,
    isCalendarYearPeriod,
    getFyOpeningBalanceKey,
    computePeriodStudentBalances,
} from '../../utils/openingBalanceUtils';

export interface YearEndRollForwardModalProps {
    isOpen: boolean;
    onClose: () => void;
    institution: any;
    isPrivateSchool: boolean;
    availableFinancialYears: ReportFinancialYearOption[];
    configuredFinancialYears: FinancialYearPeriod[];
    students: any[];
    allInvoices: any[];
    allReceipts: any[];
    defaultSourceFyId?: string;
    defaultMode?: 'financial_year' | 'calendar_year';
    onUpdateFinancialYears: (updated: FinancialYearPeriod[]) => void;
    onRefreshData?: () => Promise<void>;
    onLogAction?: (msg: string) => Promise<void> | void;
    onExportCsv?: (filename: string, headers: string[], rows: any[][]) => void;
}

const fmtKes = (v: number) =>
    v < 0 ? `(KSh ${Math.abs(Math.round(v)).toLocaleString()})` : `KSh ${Math.round(v).toLocaleString()}`;

export const YearEndRollForwardModal: React.FC<YearEndRollForwardModalProps> = ({
    isOpen,
    onClose,
    institution,
    isPrivateSchool,
    availableFinancialYears,
    configuredFinancialYears,
    students,
    allInvoices,
    allReceipts,
    defaultSourceFyId,
    defaultMode = 'financial_year',
    onUpdateFinancialYears,
    onRefreshData,
    onLogAction,
    onExportCsv,
}) => {
    const currentYear = new Date().getFullYear();
    const currentYearStr = String(currentYear);

    const [rollMode, setRollMode] = useState<'financial_year' | 'calendar_year'>(defaultMode || 'financial_year');
    const [sourceCalYear, setSourceCalYear] = useState<string>(currentYearStr);
    const [targetCalYear, setTargetCalYear] = useState<string>(String(currentYear + 1));

    const [sourceFyId, setSourceFyId] = useState<string>(() => {
        if (defaultSourceFyId && availableFinancialYears.some(f => f.id === defaultSourceFyId)) {
            return defaultSourceFyId;
        }
        const active = availableFinancialYears.find(f => f.status === 'Active');
        return active?.id || availableFinancialYears[0]?.id || '';
    });

    const sourceFy = useMemo(
        () => availableFinancialYears.find(f => f.id === sourceFyId) || availableFinancialYears[0] || null,
        [availableFinancialYears, sourceFyId]
    );

    const [targetYear, setTargetYear] = useState<string>(() => {
        const sy = sourceFy?.startDate ? Number(sourceFy.startDate.slice(0, 4)) : currentYear;
        return String(isNaN(sy) ? currentYear + 1 : sy + 1);
    });

    const [includePrepayments, setIncludePrepayments] = useState<boolean>(true);
    const [closeSourceFyAfterRoll, setCloseSourceFyAfterRoll] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [classFilter, setClassFilter] = useState<string>('All');
    const [statusFilter, setStatusFilter] = useState<'all' | 'arrears' | 'prepayment' | 'cleared' | 'changed'>('all');
    const [page, setPage] = useState<number>(1);
    const [perPage, setPerPage] = useState<number>(25);

    const [isExecuting, setIsExecuting] = useState<boolean>(false);
    const [progress, setProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
    const [completionMessage, setCompletionMessage] = useState<string>('');

    useEffect(() => {
        if (isOpen) {
            setRollMode(defaultMode || 'financial_year');
            setCompletionMessage('');
        }
    }, [isOpen, defaultMode]);

    useEffect(() => {
        const sy = Number(sourceCalYear);
        if (!isNaN(sy)) {
            setTargetCalYear(String(sy + 1));
        }
        setCompletionMessage('');
        setPage(1);
    }, [sourceCalYear]);

    useEffect(() => {
        if (defaultSourceFyId && availableFinancialYears.some(f => f.id === defaultSourceFyId)) {
            setSourceFyId(defaultSourceFyId);
        }
    }, [defaultSourceFyId, availableFinancialYears]);

    useEffect(() => {
        if (sourceFy?.startDate) {
            const sy = Number(sourceFy.startDate.slice(0, 4));
            if (!isNaN(sy)) {
                setTargetYear(String(sy + 1));
            }
        }
        setCompletionMessage('');
        setPage(1);
    }, [sourceFyId]);

    useEffect(() => {
        setPage(1);
    }, [searchQuery, classFilter, statusFilter, perPage, includePrepayments, targetYear, targetCalYear, rollMode]);

    const yearOptions = useMemo(() => {
        const list: string[] = [];
        for (let y = currentYear - 3; y <= currentYear + 2; y++) {
            list.push(String(y));
        }
        if (targetYear && !list.includes(targetYear)) {
            list.push(targetYear);
        }
        if (targetCalYear && !list.includes(targetCalYear)) {
            list.push(targetCalYear);
        }
        return Array.from(new Set(list)).sort();
    }, [currentYear, targetYear, targetCalYear]);

    const targetFySpec = useMemo(() => {
        const tgtNum = Number(targetYear);
        const startDate = !isNaN(tgtNum) ? (isPrivateSchool ? `${tgtNum}-01-01` : `${tgtNum}-07-01`) : `${targetYear}-07-01`;
        const endDate = !isNaN(tgtNum) ? (isPrivateSchool ? `${tgtNum}-12-31` : `${tgtNum + 1}-06-30`) : `${targetYear}-06-30`;
        const fyId = !isNaN(tgtNum) ? (isPrivateSchool ? `fy_${tgtNum}` : `fy_${tgtNum}_${tgtNum + 1}`) : `fy_${targetYear}`;
        const label = !isNaN(tgtNum) ? (isPrivateSchool ? `FY ${tgtNum}` : `FY ${tgtNum}/${tgtNum + 1}`) : `FY ${targetYear}`;
        const fyKey = getFyOpeningBalanceKey({ id: fyId, startDate, endDate });
        return {
            fyId,
            fyKey,
            startDate,
            endDate,
            label,
            isCalendarAligned: isCalendarYearPeriod(startDate, endDate),
        };
    }, [targetYear, isPrivateSchool]);

    const activeTargetLabel = rollMode === 'financial_year' ? targetFySpec.label : `Year ${targetCalYear}`;
    const activeSourcePeriod = useMemo<ReportFinancialYearOption | null>(() => {
        if (rollMode === 'calendar_year') {
            return {
                id: `cal:${sourceCalYear}`,
                name: `Calendar Year ${sourceCalYear}`,
                startDate: `${sourceCalYear}-01-01`,
                endDate: `${sourceCalYear}-12-31`,
                status: sourceCalYear === currentYearStr ? 'Active' : 'Closed',
                isConfigured: false,
            };
        }
        return sourceFy;
    }, [rollMode, sourceCalYear, currentYearStr, sourceFy]);

    const getAdm = (s: any) =>
        String(
            s?.admissionNumber ||
            s?.admission_number ||
            s?.metadata?.admissionNumber ||
            s?.metadata?.admission_number ||
            s?.admNo ||
            s?.registrationNumber ||
            ''
        ).trim();

    const getCls = (s: any) =>
        String(s?.className || s?.grade || s?.class || s?.course || s?.metadata?.className || 'Unassigned').trim() ||
        'Unassigned';

    // Exact closing balance engine matching FinancialYearReportsView & Calendar Year balances
    const allRows = useMemo(() => {
        if (!activeSourcePeriod) return [];

        const balancesMap = computePeriodStudentBalances(
            students || [],
            allInvoices || [],
            allReceipts || [],
            rollMode === 'financial_year'
                ? {
                    mode: 'financial_year',
                    startDate: activeSourcePeriod.startDate,
                    endDate: activeSourcePeriod.endDate,
                    fy: activeSourcePeriod,
                }
                : {
                    mode: 'calendar_year',
                    startDate: activeSourcePeriod.startDate,
                    endDate: activeSourcePeriod.endDate,
                    calendarYear: sourceCalYear,
                }
        );

        return (students || [])
            .map(s => {
                const sid = String(s.id || '').trim();
                const adm = getAdm(s);
                const cls = getCls(s);
                const bal = balancesMap.get(sid) || { openingBf: 0, invoiced: 0, paid: 0, closingBalance: 0 };
                const sourceOpeningBf = bal.openingBf;
                const invoiced = bal.invoiced;
                const paid = bal.paid;
                const closingBalance = sourceOpeningBf + invoiced - paid;
                const rolledBalance = includePrepayments ? Math.round(closingBalance) : Math.max(0, Math.round(closingBalance));

                const byYr = s.metadata?.openingBalancesByYear || s.metadata?.opening_balances_by_year || {};
                const byFy = s.metadata?.openingBalancesByFy || s.metadata?.opening_balances_by_fy || {};

                let existingTargetBf: number | null = null;
                let willChange = false;

                if (rollMode === 'financial_year') {
                    if (byFy[targetFySpec.fyKey] !== undefined && byFy[targetFySpec.fyKey] !== null) {
                        existingTargetBf = parseOpeningAmt(byFy[targetFySpec.fyKey]);
                    } else if (byFy[targetFySpec.fyId] !== undefined && byFy[targetFySpec.fyId] !== null) {
                        existingTargetBf = parseOpeningAmt(byFy[targetFySpec.fyId]);
                    } else if (targetFySpec.isCalendarAligned && byYr[targetYear] !== undefined && byYr[targetYear] !== null) {
                        existingTargetBf = parseOpeningAmt(byYr[targetYear]);
                    }

                    const calSyncNeeded =
                        targetFySpec.isCalendarAligned &&
                        (byYr[targetYear] === undefined || Math.abs(parseOpeningAmt(byYr[targetYear]) - rolledBalance) > 0.001);

                    willChange =
                        existingTargetBf === null
                            ? rolledBalance !== 0 || calSyncNeeded
                            : Math.abs(existingTargetBf - rolledBalance) > 0.001 || calSyncNeeded;
                } else {
                    existingTargetBf =
                        byYr[targetCalYear] !== undefined && byYr[targetCalYear] !== null
                            ? parseOpeningAmt(byYr[targetCalYear])
                            : null;
                    const legacyDiffers =
                        targetCalYear === currentYearStr &&
                        Math.abs(parseOpeningAmt(s.metadata?.openingBalance ?? s.metadata?.opening_balance ?? 0) - rolledBalance) > 0.001;
                    willChange =
                        existingTargetBf === null
                            ? rolledBalance !== 0 || legacyDiffers
                            : Math.abs(existingTargetBf - rolledBalance) > 0.001 || legacyDiffers;
                }

                const status: 'arrears' | 'prepayment' | 'cleared' =
                    rolledBalance > 0 ? 'arrears' : rolledBalance < 0 ? 'prepayment' : 'cleared';

                return {
                    student: s,
                    id: sid,
                    adm: adm || '—',
                    name: s.name || s.fullName || 'Unnamed Student',
                    className: cls,
                    sourceOpeningBf,
                    invoiced,
                    paid,
                    closingBalance,
                    rolledBalance,
                    existingTargetBf,
                    willChange,
                    status,
                };
            })
            .sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
    }, [
        students,
        allInvoices,
        allReceipts,
        activeSourcePeriod,
        rollMode,
        sourceCalYear,
        targetFySpec,
        targetYear,
        targetCalYear,
        includePrepayments,
        currentYearStr,
    ]);

    const classes = useMemo(() => {
        const set = new Set<string>();
        allRows.forEach(r => set.add(r.className));
        return ['All', ...Array.from(set).sort()];
    }, [allRows]);

    const summary = useMemo(() => {
        let totalArrears = 0;
        let arrearsCount = 0;
        let totalPrepayments = 0;
        let prepaymentCount = 0;
        let clearedCount = 0;
        let willChangeCount = 0;
        let netRollForward = 0;

        allRows.forEach(r => {
            if (r.rolledBalance > 0) {
                totalArrears += r.rolledBalance;
                arrearsCount++;
            } else if (r.rolledBalance < 0) {
                totalPrepayments += Math.abs(r.rolledBalance);
                prepaymentCount++;
            } else {
                clearedCount++;
            }
            if (r.willChange) willChangeCount++;
            netRollForward += r.rolledBalance;
        });

        return {
            totalStudents: allRows.length,
            totalArrears,
            arrearsCount,
            totalPrepayments,
            prepaymentCount,
            clearedCount,
            willChangeCount,
            netRollForward,
        };
    }, [allRows]);

    const filteredRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return allRows.filter(r => {
            if (classFilter !== 'All' && r.className !== classFilter) return false;
            if (statusFilter === 'arrears' && r.status !== 'arrears') return false;
            if (statusFilter === 'prepayment' && r.status !== 'prepayment') return false;
            if (statusFilter === 'cleared' && r.status !== 'cleared') return false;
            if (statusFilter === 'changed' && !r.willChange) return false;
            if (q && !r.name.toLowerCase().includes(q) && !r.adm.toLowerCase().includes(q) && !r.className.toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });
    }, [allRows, searchQuery, classFilter, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
    const safePage = Math.min(page, totalPages);
    const pagedRows = useMemo(() => {
        const start = (safePage - 1) * perPage;
        return filteredRows.slice(start, start + perPage);
    }, [filteredRows, safePage, perPage]);

    const handleDownloadAuditCsv = () => {
        if (!onExportCsv) return;
        const periodTag = rollMode === 'financial_year' ? 'FY' : 'Calendar';
        const headers = [
            'Adm No',
            'Student Name',
            'Class',
            `Source Opening B/F (${activeSourcePeriod?.name || ''})`,
            `${periodTag} Invoiced`,
            `${periodTag} Paid`,
            'Closing Balance',
            `Existing ${activeTargetLabel} B/F`,
            `Rolled ${activeTargetLabel} Opening B/F`,
            'Status',
            'Changed',
        ];
        const rows = allRows.map(r => [
            r.adm,
            r.name,
            r.className,
            r.sourceOpeningBf,
            r.invoiced,
            r.paid,
            r.closingBalance,
            r.existingTargetBf === null ? 'Not Set' : r.existingTargetBf,
            r.rolledBalance,
            r.status.toUpperCase(),
            r.willChange ? 'YES' : 'UNCHANGED',
        ]);
        const safeSource = (activeSourcePeriod?.name || 'period').replace(/[^a-zA-Z0-9_-]+/g, '_');
        const safeTarget = activeTargetLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
        onExportCsv(`year_end_roll_forward_${safeSource}_to_${safeTarget}.csv`, headers, rows);
    };

    const handleExecuteRollForward = async () => {
        if (!activeSourcePeriod) {
            alert(rollMode === 'financial_year' ? 'Please select a Source Financial Year.' : 'Please select a Source Calendar Year.');
            return;
        }
        if (rollMode === 'financial_year') {
            const sourceStartYear = activeSourcePeriod.startDate ? activeSourcePeriod.startDate.slice(0, 4) : '';
            if (targetYear === sourceStartYear) {
                if (!window.confirm(`Target Opening Year (${targetFySpec.label}) matches the Source FY start year (${sourceStartYear}). Are you sure you want to overwrite ${targetFySpec.label} Opening Balances?`)) {
                    return;
                }
            }
        } else if (targetCalYear === sourceCalYear) {
            if (!window.confirm(`Target Calendar Year (${targetCalYear}) matches the Source Calendar Year (${sourceCalYear}). Are you sure you want to overwrite ${targetCalYear} Opening Balances?`)) {
                return;
            }
        }

        const rowsToPersist = allRows.filter(r => r.willChange);
        const shouldCloseFy = rollMode === 'financial_year' && closeSourceFyAfterRoll;
        const confirmMsg =
            `CONFIRM ${rollMode === 'financial_year' ? 'FINANCIAL YEAR (AUDIT)' : 'CALENDAR YEAR (PARENT)'} ROLL-FORWARD\n\n` +
            `• Source Period: ${activeSourcePeriod.name} (${activeSourcePeriod.startDate} to ${activeSourcePeriod.endDate})\n` +
            `• Target Opening Period: ${activeTargetLabel}\n` +
            `• Student Profiles to Update: ${rowsToPersist.length} of ${summary.totalStudents}\n` +
            `• Total Arrears Carried Forward: ${fmtKes(summary.totalArrears)} (${summary.arrearsCount} students)\n` +
            `• Total Prepayments Carried Forward: ${fmtKes(summary.totalPrepayments)} (${summary.prepaymentCount} students)\n` +
            `• Net Roll-Forward: ${fmtKes(summary.netRollForward)}\n` +
            (rollMode === 'financial_year'
                ? `• Close & Lock "${activeSourcePeriod.name}" after roll-forward: ${shouldCloseFy ? 'YES' : 'NO'}\n\n`
                : `• Financial Year Periods & Audit Locks: UNTOUCHED\n\n`) +
            `Proceed with Year-End Roll-Forward?`;

        if (!window.confirm(confirmMsg)) return;

        setIsExecuting(true);
        setCompletionMessage('');
        setProgress({ current: 0, total: rowsToPersist.length });

        try {
            const chunkSize = 20;
            for (let i = 0; i < rowsToPersist.length; i += chunkSize) {
                const chunk = rowsToPersist.slice(i, i + chunkSize);
                await Promise.all(
                    chunk.map(row => {
                        const student = row.student;
                        const existingByYear: Record<string, number> = {
                            ...(student.metadata?.openingBalancesByYear || student.metadata?.opening_balances_by_year || {}),
                        };
                        const existingByFy: Record<string, number> = {
                            ...(student.metadata?.openingBalancesByFy || student.metadata?.opening_balances_by_fy || {}),
                        };

                        const updatedMetadata: Record<string, any> = {
                            ...(student.metadata || {}),
                        };

                        if (rollMode === 'financial_year') {
                            existingByFy[targetFySpec.fyKey] = row.rolledBalance;
                            existingByFy[targetFySpec.fyId] = row.rolledBalance;
                            updatedMetadata.openingBalancesByFy = existingByFy;
                            updatedMetadata.opening_balances_by_fy = existingByFy;

                            if (targetFySpec.isCalendarAligned) {
                                existingByYear[targetYear] = row.rolledBalance;
                                updatedMetadata.openingBalancesByYear = existingByYear;
                                updatedMetadata.opening_balances_by_year = existingByYear;
                                if (targetYear === currentYearStr) {
                                    updatedMetadata.openingBalanceYear = targetYear;
                                    updatedMetadata.opening_balance_year = targetYear;
                                    updatedMetadata.openingBalance = row.rolledBalance;
                                    updatedMetadata.opening_balance = row.rolledBalance;
                                }
                            }
                        } else {
                            existingByYear[targetCalYear] = row.rolledBalance;
                            updatedMetadata.openingBalancesByYear = existingByYear;
                            updatedMetadata.opening_balances_by_year = existingByYear;

                            const shouldSyncLegacy =
                                targetCalYear === currentYearStr ||
                                (existingByYear[currentYearStr] === undefined && !student.metadata?.openingBalanceYear && !student.metadata?.opening_balance_year);

                            if (shouldSyncLegacy) {
                                const syncedLegacyBal =
                                    existingByYear[currentYearStr] !== undefined
                                        ? existingByYear[currentYearStr]
                                        : existingByYear[targetCalYear] ?? Number(student.metadata?.openingBalance || 0);
                                const syncedLegacyYear = existingByYear[currentYearStr] !== undefined ? currentYearStr : targetCalYear;
                                updatedMetadata.openingBalanceYear = syncedLegacyYear;
                                updatedMetadata.opening_balance_year = syncedLegacyYear;
                                updatedMetadata.openingBalance = syncedLegacyBal;
                                updatedMetadata.opening_balance = syncedLegacyBal;
                            }
                        }

                        if (student.metadata) {
                            Object.assign(student.metadata, updatedMetadata);
                        }

                        return apiService.updateModuleRecord('users', student.id, {
                            metadata: updatedMetadata,
                        });
                    })
                );
                setProgress({ current: Math.min(i + chunk.length, rowsToPersist.length), total: rowsToPersist.length });
            }

            // Optionally Close & Lock Source FY and ensure next FY exists as Active (Financial Year mode only)
            if (shouldCloseFy && sourceFy) {
                const basePeriods: FinancialYearPeriod[] =
                    configuredFinancialYears.length > 0
                        ? configuredFinancialYears.map(p => ({ ...p }))
                        : availableFinancialYears.map(p => ({
                              id: p.id,
                              name: p.name,
                              startDate: p.startDate,
                              endDate: p.endDate,
                              status: p.status === 'Default' ? 'Active' : p.status,
                          }));

                let foundSource = false;
                const updatedPeriods: FinancialYearPeriod[] = basePeriods.map(p => {
                    if (p.id === sourceFy.id || (p.startDate === sourceFy.startDate && p.endDate === sourceFy.endDate)) {
                        foundSource = true;
                        return { ...p, status: 'Closed' };
                    }
                    return p;
                });

                if (!foundSource) {
                    updatedPeriods.push({
                        id: sourceFy.id,
                        name: sourceFy.name,
                        startDate: sourceFy.startDate,
                        endDate: sourceFy.endDate,
                        status: 'Closed',
                    });
                }

                // Auto-create next FY as Active if not present
                const tgtNum = Number(targetYear);
                if (!isNaN(tgtNum)) {
                    const nextStart = targetFySpec.startDate;
                    const nextEnd = targetFySpec.endDate;
                    const nextName = targetFySpec.label;
                    const hasNext = updatedPeriods.some(p => p.startDate === nextStart && p.endDate === nextEnd);
                    if (!hasNext) {
                        updatedPeriods.unshift({
                            id: targetFySpec.fyId,
                            name: nextName,
                            startDate: nextStart,
                            endDate: nextEnd,
                            status: 'Active',
                        });
                    }
                }

                onUpdateFinancialYears(updatedPeriods);
            }

            if (onLogAction) {
                await onLogAction(
                    `${rollMode === 'financial_year' ? 'Financial Year' : 'Calendar Year'} Roll-Forward (${activeSourcePeriod.name} → ${activeTargetLabel}): updated ${rowsToPersist.length} student balances (Arrears ${fmtKes(summary.totalArrears)}, Prepayments ${fmtKes(summary.totalPrepayments)})${shouldCloseFy ? ` & Closed ${activeSourcePeriod.name}` : ''}.`
                );
            }

            if (onRefreshData) {
                await onRefreshData();
            }

            setCompletionMessage(
                `Roll-forward complete! Updated ${rowsToPersist.length} student ledger profile(s) for ${activeTargetLabel} (Arrears: ${fmtKes(summary.totalArrears)}, Prepayments: ${fmtKes(summary.totalPrepayments)})${shouldCloseFy ? ` and locked "${activeSourcePeriod.name}" as Closed.` : '.'}`
            );
        } catch (err: any) {
            console.error('[YearEndRollForwardModal] Roll-forward error:', err);
            alert('Error during Year-End Roll-Forward: ' + (err?.message || 'Unknown error'));
        } finally {
            setIsExecuting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6">
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 text-white flex items-center justify-between gap-4 shrink-0">
                    <div>
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-200 text-[10px] font-black uppercase tracking-widest">
                            Year-End Closing &amp; Balance Roll-Forward Wizard
                        </span>
                        <h3 className="text-xl font-black tracking-tight mt-1.5">
                            {rollMode === 'financial_year'
                                ? 'Carry Forward Audit Balances & Lock Financial Year'
                                : 'Carry Forward Calendar Year Balances (For Parents & Fee Balances)'}
                        </h3>
                        <p className="text-xs text-slate-300 mt-0.5">
                            {institution?.name} — Computes Closing Balance (Opening B/F + Invoiced − Paid) and rolls Arrears &amp; Prepayments to {activeTargetLabel}.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isExecuting}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all disabled:opacity-50"
                        title="Close Wizard"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-5 flex-1">
                    {/* Mode Toggle Banner */}
                    <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={isExecuting}
                                onClick={() => setRollMode('financial_year')}
                                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                    rollMode === 'financial_year'
                                        ? 'bg-indigo-600 text-white shadow-md'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                🏛️ Financial Year (Auditors)
                            </button>
                            <button
                                type="button"
                                disabled={isExecuting}
                                onClick={() => setRollMode('calendar_year')}
                                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                                    rollMode === 'calendar_year'
                                        ? 'bg-indigo-600 text-white shadow-md'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                📅 Calendar Year (Parents / Jan–Dec)
                            </button>
                        </div>
                        <p className="text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                            {rollMode === 'financial_year'
                                ? 'Saves to audit FY ledger (openingBalancesByFy) without overwriting Jan 1 parent balances on Jul–Jun cycles.'
                                : 'Saves to Calendar Year ledger (openingBalancesByYear) for parent statements without locking Financial Years.'}
                        </p>
                    </div>

                    {/* Period Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                                {rollMode === 'financial_year' ? '1. Source Financial Year' : '1. Source Calendar Year'}
                            </label>
                            {rollMode === 'financial_year' ? (
                                <select
                                    value={sourceFy?.id || ''}
                                    onChange={(e) => setSourceFyId(e.target.value)}
                                    disabled={isExecuting}
                                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    {availableFinancialYears.map(fy => (
                                        <option key={fy.id} value={fy.id}>
                                            {fy.name} ({fy.startDate} → {fy.endDate}) [{fy.status}]
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <select
                                    value={sourceCalYear}
                                    onChange={(e) => setSourceCalYear(e.target.value)}
                                    disabled={isExecuting}
                                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    {yearOptions.map(y => (
                                        <option key={y} value={y}>
                                            Calendar Year {y} ({y}-01-01 → {y}-12-31)
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1.5">
                                {rollMode === 'financial_year' ? '2. Target Opening FY' : '2. Target Calendar Year'}
                            </label>
                            {rollMode === 'financial_year' ? (
                                <select
                                    value={targetYear}
                                    onChange={(e) => setTargetYear(e.target.value)}
                                    disabled={isExecuting}
                                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    {yearOptions.map(y => {
                                        const n = Number(y);
                                        const lbl = isPrivateSchool ? `FY ${y} (Jan–Dec)` : `FY ${y}/${isNaN(n) ? '' : n + 1} (Jul–Jun)`;
                                        return (
                                            <option key={y} value={y}>
                                                {lbl}
                                            </option>
                                        );
                                    })}
                                </select>
                            ) : (
                                <select
                                    value={targetCalYear}
                                    onChange={(e) => setTargetCalYear(e.target.value)}
                                    disabled={isExecuting}
                                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    {yearOptions.map(y => (
                                        <option key={y} value={y}>
                                            Opening Balance Year {y}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div className="flex items-center">
                            <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={includePrepayments}
                                    onChange={(e) => setIncludePrepayments(e.target.checked)}
                                    disabled={isExecuting}
                                    className="mt-0.5 rounded text-indigo-600"
                                />
                                <span>
                                    <span className="block text-xs font-black text-slate-800 dark:text-slate-100">
                                        Roll Forward Prepayments
                                    </span>
                                    <span className="block text-[10px] text-slate-500">
                                        Keep negative balances as credit B/F (recommended)
                                    </span>
                                </span>
                            </label>
                        </div>

                        {rollMode === 'financial_year' ? (
                            <div className="flex items-center">
                                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={closeSourceFyAfterRoll}
                                        onChange={(e) => setCloseSourceFyAfterRoll(e.target.checked)}
                                        disabled={isExecuting}
                                        className="mt-0.5 rounded text-indigo-600"
                                    />
                                    <span>
                                        <span className="block text-xs font-black text-slate-800 dark:text-slate-100">
                                            Close &amp; Lock Source FY
                                        </span>
                                        <span className="block text-[10px] text-slate-500">
                                            Block backdated edits in {sourceFy?.name || 'source FY'}
                                        </span>
                                    </span>
                                </label>
                            </div>
                        ) : (
                            <div className="flex items-center">
                                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                    🛡️ Audit Financial Years stay unlocked and unaffected.
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Completion Banner */}
                    {completionMessage && (
                        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
                                <CheckCircleIcon className="w-6 h-6 text-emerald-600 shrink-0" />
                                <p className="text-xs font-bold">{completionMessage}</p>
                            </div>
                            {onExportCsv && (
                                <button
                                    type="button"
                                    onClick={handleDownloadAuditCsv}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0"
                                >
                                    📥 Download Roll-Forward Audit CSV
                                </button>
                            )}
                        </div>
                    )}

                    {/* Progress Bar */}
                    {isExecuting && (
                        <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-2">
                            <div className="flex items-center justify-between text-xs font-black text-indigo-700 dark:text-indigo-300">
                                <span className="flex items-center gap-2">
                                    <ArrowPathIcon className="w-4 h-4 animate-spin" />
                                    Rolling student closing balances to {activeTargetLabel}...
                                </span>
                                <span>{progress.current} / {progress.total}</span>
                            </div>
                            <div className="w-full h-2.5 bg-indigo-200 dark:bg-indigo-900 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-indigo-600 transition-all duration-200"
                                    style={{ width: `${progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 100}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* 5 Summary KPI Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Students Evaluated</p>
                            <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{summary.totalStudents}</p>
                            <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                {summary.willChangeCount} profile(s) to update
                            </p>
                        </div>
                        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
                            <p className="text-[10px] font-black uppercase tracking-widest text-rose-500">Arrears B/F (&gt;0)</p>
                            <p className="text-lg font-black text-rose-700 dark:text-rose-300 mt-1">{fmtKes(summary.totalArrears)}</p>
                            <p className="text-[10px] font-bold text-rose-500 mt-0.5">{summary.arrearsCount} student(s)</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-500">Prepayments (&lt;0)</p>
                            <p className="text-lg font-black text-indigo-700 dark:text-indigo-300 mt-1">{fmtKes(summary.totalPrepayments)}</p>
                            <p className="text-[10px] font-bold text-indigo-500 mt-0.5">{summary.prepaymentCount} student(s)</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Cleared Zero (=0)</p>
                            <p className="text-lg font-black text-emerald-700 dark:text-emerald-300 mt-1">{summary.clearedCount}</p>
                            <p className="text-[10px] font-bold text-emerald-600 mt-0.5">Zero balance</p>
                        </div>
                        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Net Roll-Forward</p>
                            <p className="text-lg font-black text-amber-700 dark:text-amber-300 mt-1">{fmtKes(summary.netRollForward)}</p>
                            <p className="text-[10px] font-bold text-amber-600 mt-0.5">Target {activeTargetLabel}</p>
                        </div>
                    </div>

                    {/* Filters & Pagination Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search student or Adm No..."
                                    className="pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 w-56"
                                />
                            </div>
                            <select
                                value={classFilter}
                                onChange={(e) => setClassFilter(e.target.value)}
                                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white"
                            >
                                {classes.map(c => (
                                    <option key={c} value={c}>{c === 'All' ? 'All Classes' : c}</option>
                                ))}
                            </select>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as any)}
                                className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-800 dark:text-white"
                            >
                                <option value="all">All Statuses ({allRows.length})</option>
                                <option value="changed">Will Update ({summary.willChangeCount})</option>
                                <option value="arrears">Arrears Only ({summary.arrearsCount})</option>
                                <option value="prepayment">Prepayments Only ({summary.prepaymentCount})</option>
                                <option value="cleared">Cleared Zero ({summary.clearedCount})</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                            <span>Rows/page:</span>
                            <select
                                value={perPage}
                                onChange={(e) => setPerPage(Number(e.target.value))}
                                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold"
                            >
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                            {onExportCsv && (
                                <button
                                    type="button"
                                    onClick={handleDownloadAuditCsv}
                                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-black uppercase tracking-wider"
                                >
                                    📊 Preview CSV
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Paginated Preview Table */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-3">#</th>
                                    <th className="py-3 px-3">Adm No</th>
                                    <th className="py-3 px-3">Student</th>
                                    <th className="py-3 px-3">Class</th>
                                    <th className="py-3 px-3 text-right">Source B/F</th>
                                    <th className="py-3 px-3 text-right">{rollMode === 'financial_year' ? 'FY Invoiced' : 'Year Invoiced'}</th>
                                    <th className="py-3 px-3 text-right">{rollMode === 'financial_year' ? 'FY Paid' : 'Year Paid'}</th>
                                    <th className="py-3 px-3 text-right">Existing {activeTargetLabel} B/F</th>
                                    <th className="py-3 px-3 text-right">New {activeTargetLabel} B/F</th>
                                    <th className="py-3 px-3 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {pagedRows.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} className="py-10 text-center text-slate-400 font-bold">
                                            No students match the selected filter criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    pagedRows.map((row, idx) => {
                                        const serial = (safePage - 1) * perPage + idx + 1;
                                        return (
                                            <tr key={row.id || serial} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                                <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{serial}</td>
                                                <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">{row.adm}</td>
                                                <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{row.name}</td>
                                                <td className="py-2.5 px-3 text-slate-500 font-semibold">{row.className}</td>
                                                <td className="py-2.5 px-3 text-right font-mono">{fmtKes(row.sourceOpeningBf)}</td>
                                                <td className="py-2.5 px-3 text-right font-mono">{fmtKes(row.invoiced)}</td>
                                                <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">{fmtKes(row.paid)}</td>
                                                <td className="py-2.5 px-3 text-right font-mono text-slate-400">
                                                    {row.existingTargetBf === null ? '—' : fmtKes(row.existingTargetBf)}
                                                </td>
                                                <td className={`py-2.5 px-3 text-right font-mono font-black ${
                                                    row.rolledBalance > 0
                                                        ? 'text-rose-600 dark:text-rose-400'
                                                        : row.rolledBalance < 0
                                                        ? 'text-indigo-600 dark:text-indigo-400'
                                                        : 'text-emerald-600 dark:text-emerald-400'
                                                }`}>
                                                    {fmtKes(row.rolledBalance)}
                                                </td>
                                                <td className="py-2.5 px-3 text-center">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                                        row.status === 'arrears'
                                                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                                            : row.status === 'prepayment'
                                                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                    }`}>
                                                        {row.status}{row.willChange ? ' • Update' : ''}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                        <span>
                            Showing {filteredRows.length === 0 ? 0 : (safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, filteredRows.length)} of {filteredRows.length} student(s)
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40"
                            >
                                Prev
                            </button>
                            <span className="font-mono">Page {safePage} / {totalPages}</span>
                            <button
                                type="button"
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                disabled={safePage >= totalPages}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>

                {/* Modal Footer Actions */}
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                    <p className="text-[11px] font-bold text-slate-500">
                        Updates <span className="text-slate-900 dark:text-white font-black">{summary.willChangeCount}</span> modified student opening balance(s) for <span className="text-indigo-600 dark:text-indigo-400 font-black">{activeTargetLabel}</span>
                        {rollMode === 'financial_year' && closeSourceFyAfterRoll && sourceFy ? ` and locks "${sourceFy.name}" as Closed.` : '.'}
                    </p>
                    <div className="flex items-center gap-3 self-end sm:self-auto">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isExecuting}
                            className="px-5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-wider disabled:opacity-50"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={handleExecuteRollForward}
                            disabled={isExecuting || !activeSourcePeriod || (summary.willChangeCount === 0 && !(rollMode === 'financial_year' && closeSourceFyAfterRoll))}
                            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-indigo-500/25 disabled:opacity-50 cursor-pointer"
                        >
                            {isExecuting ? `Processing (${progress.current}/${progress.total})...` : `🔄 Execute Roll-Forward (${summary.willChangeCount})`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
