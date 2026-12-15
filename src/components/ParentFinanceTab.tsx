import React, { useMemo, useState } from 'react';
import {
    CreditCard, Receipt as ReceiptIcon, FileText, Printer,
    CheckCircle2, AlertCircle, Wallet, Bus, BookOpen, Eye, X, Download, Phone, Loader2
} from 'lucide-react';
import { apiService } from '../services/apiService';
import { generateFeeStructurePdf } from '../services/pdfService';
import { KenyanOfficialStamp } from './common/KenyanOfficialStamp';
import type { User } from '../types';
import type { TransportFeeInvoice } from './TransportBillingManager';

interface ParentFinanceTabProps {
    childrenList: User[];
    schoolInvoices: any[];
    schoolReceipts: any[];
    remedialInvoices: any[];
    transportInvoices: TransportFeeInvoice[];
    institutionName?: string;
    institutionAddress?: string;
    institutionPhone?: string;
    institutionEmail?: string;
    institutionLogoUrl?: string;
    institutionLetterheadUrl?: string;
    institutionObject?: any;
    institutionId?: string;
    parentPhone?: string;
    onPayTransportInvoice?: (inv: TransportFeeInvoice) => void;
    onPayRemedialInvoice?: (inv: any) => void;
    onOpenPocketMoney?: () => void;
    onPaymentConfirmed?: () => void;
}

function parseDocumentItems(rawItems: any): Array<{ description: string; amount: number }> {
    let arr: any[] = [];
    if (Array.isArray(rawItems)) arr = rawItems;
    else if (typeof rawItems === 'string') {
        try {
            const parsed = JSON.parse(rawItems);
            if (Array.isArray(parsed)) arr = parsed;
        } catch (_) {}
    }
    return arr.map((it: any) => ({
        description: it?.description || it?.name || it?.voteHeadName || it?.voteHead || it?.title || 'Fee Item',
        amount: Number(it?.amount ?? it?.total ?? it?.unitPrice ?? 0),
    }));
}

export const ParentFinanceTab: React.FC<ParentFinanceTabProps> = ({
    childrenList,
    schoolInvoices,
    schoolReceipts,
    remedialInvoices,
    transportInvoices,
    institutionName,
    institutionAddress,
    institutionPhone,
    institutionEmail,
    institutionLogoUrl,
    institutionLetterheadUrl,
    institutionObject,
    institutionId,
    parentPhone,
    onPayTransportInvoice,
    onPayRemedialInvoice,
    onOpenPocketMoney,
    onPaymentConfirmed,
}) => {
    const [selectedChildId, setSelectedChildId] = useState<string>(() =>
        childrenList.length === 1 ? childrenList[0].id : 'all'
    );
    React.useEffect(() => {
        if (childrenList.length === 1 && selectedChildId === 'all') {
            setSelectedChildId(childrenList[0].id);
        } else if (selectedChildId !== 'all' && !childrenList.some(c => c.id === selectedChildId)) {
            setSelectedChildId(childrenList.length === 1 ? childrenList[0].id : 'all');
        }
    }, [childrenList, selectedChildId]);
    const [subSection, setSubSection] = useState<'invoices' | 'receipts' | 'other'>('invoices');
    const [viewingDocument, setViewingDocument] = useState<{ kind: 'invoice' | 'receipt'; record: any } | null>(null);
    const [isStatementOpen, setIsStatementOpen] = useState<boolean>(false);
    const [stmtFromDate, setStmtFromDate] = useState<string>(() => {
        const d = new Date();
        return `${d.getFullYear()}-01-01`;
    });
    const [stmtToDate, setStmtToDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
    const [payingTuitionInvoice, setPayingTuitionInvoice] = useState<any | null>(null);
    const [tuitionPayAmount, setTuitionPayAmount] = useState<string>('');
    const [tuitionPayPhone, setTuitionPayPhone] = useState<string>(() => parentPhone || '');
    const [tuitionPayStatus, setTuitionPayStatus] = useState<'idle' | 'sending' | 'sent' | 'polling' | 'confirmed' | 'error'>('idle');
    const [tuitionPayMessage, setTuitionPayMessage] = useState<string>('');
    const stkPollTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

    // ─── Parent Fee Structure Viewer & Official Letterhead PDF Download ───
    const [showFeeStructureModal, setShowFeeStructureModal] = useState(false);
    const [loadingFeeStructure, setLoadingFeeStructure] = useState(false);
    const [downloadingFeeStructure, setDownloadingFeeStructure] = useState(false);
    const [fsFeeStructures, setFsFeeStructures] = useState<any[]>([]);
    const [fsCourses, setFsCourses] = useState<any[]>([]);
    const [fsAcademicYears, setFsAcademicYears] = useState<any[]>([]);
    const [fsSemesters, setFsSemesters] = useState<any[]>([]);
    const [fsVoteHeads, setFsVoteHeads] = useState<any[]>([]);
    const [fsHydratedInst, setFsHydratedInst] = useState<any>(institutionObject || null);
    const [fsSelectedCourseId, setFsSelectedCourseId] = useState<string>('');
    const [fsSelectedAYId, setFsSelectedAYId] = useState<string>('');
    const [fsAudienceMode, setFsAudienceMode] = useState<'combined' | 'day_scholar' | 'boarder'>('combined');

    const openFeeStructureModal = async () => {
        setShowFeeStructureModal(true);
        const instId = institutionId || institutionObject?.id || childrenList[0]?.institutionId || '';
        if (!instId) return;
        setLoadingFeeStructure(true);
        try {
            const [feeStructs, coursesData, ayData, semData, vhData, instList] = await Promise.all([
                apiService.fetchModuleRecords<any>('fee_structures', instId).catch(() => []),
                apiService.fetchModuleRecords<any>('courses', instId).catch(() => []),
                apiService.fetchModuleRecords<any>('academic_years', instId).catch(() => []),
                apiService.fetchModuleRecords<any>('semesters', instId).catch(() => []),
                apiService.fetchModuleRecords<any>('vote_heads', instId).catch(() => []),
                apiService.fetchInstitutions(instId).catch(() => []),
            ]);
            setFsFeeStructures(feeStructs || []);
            setFsCourses(coursesData || []);
            setFsAcademicYears(ayData || []);
            setFsSemesters(semData || []);
            setFsVoteHeads(vhData || []);
            if (Array.isArray(instList) && instList.length > 0) {
                setFsHydratedInst({ ...(institutionObject || {}), ...instList[0] });
            }

            // Pick active or latest Academic Year
            const activeAy = (ayData || []).find((a: any) => a.isCurrent || a.is_current || String(a.status || '').toLowerCase() === 'active') || (ayData || [])[0];
            if (activeAy?.id) setFsSelectedAYId(activeAy.id);

            // Auto-match selected child's Grade/Course & Day/Boarder status
            const activeChild = (selectedChildId !== 'all' ? childrenList.find(c => c.id === selectedChildId) : childrenList[0]) as any;
            const childCourseId = activeChild?.courseId || activeChild?.course_id || activeChild?.metadata?.courseId || '';
            const childClassName = String(activeChild?.className || activeChild?.grade || activeChild?.courseName || activeChild?.metadata?.className || '').trim().toLowerCase();
            const matchedCourse = (coursesData || []).find((c: any) =>
                c.id === childCourseId || (childClassName && String(c.name || '').trim().toLowerCase() === childClassName)
            ) || (coursesData || []).find((c: any) => (feeStructs || []).some((fs: any) => (fs.courseId || fs.course_id) === c.id)) || (coursesData || [])[0];
            if (matchedCourse?.id) setFsSelectedCourseId(matchedCourse.id);

            const bStatus = String(activeChild?.boardingStatus || activeChild?.studentType || activeChild?.metadata?.boardingStatus || '').toLowerCase();
            const isBoarderChild = Boolean(activeChild?.isBoarder || activeChild?.metadata?.isBoarder || bStatus.includes('board'));
            const isDayChild = bStatus.includes('day');
            setFsAudienceMode(isBoarderChild ? 'boarder' : isDayChild ? 'day_scholar' : 'combined');
        } catch (err) {
            console.error('Failed to load fee structure for parent portal:', err);
        } finally {
            setLoadingFeeStructure(false);
        }
    };

    const computedFeeStructure = useMemo(() => {
        const aySemesters = (fsSemesters || []).filter((s: any) =>
            !fsSelectedAYId || !s.academicYearId || s.academicYearId === fsSelectedAYId || (s.academic_year_id && s.academic_year_id === fsSelectedAYId)
        );
        const activeSemesters = aySemesters.length > 0
            ? aySemesters
            : [
                { id: 'Term 1', name: 'Term 1' },
                { id: 'Term 2', name: 'Term 2' },
                { id: 'Term 3', name: 'Term 3' },
            ];

        const matchingEntries = (fsFeeStructures || []).filter((fs: any) => {
            const cId = fs.courseId || fs.course_id || '';
            const ayId = fs.academicYearId || fs.academic_year_id || '';
            const courseOk = !fsSelectedCourseId || !cId || cId === fsSelectedCourseId;
            const ayOk = !fsSelectedAYId || !ayId || ayId === fsSelectedAYId;
            return courseOk && ayOk;
        });

        const vhById = new Map<string, any>((fsVoteHeads || []).map((v: any) => [v.id, v]));
        const grouped = new Map<string, { name: string; target: 'all' | 'boarder' | 'day_scholar'; termAmounts: Record<string, number>; annualTotal: number }>();

        matchingEntries.forEach((entry: any) => {
            const amt = Number(entry.amount || 0);
            if (!Number.isFinite(amt) || amt <= 0) return;
            const vhId = entry.voteHeadId || entry.vote_head_id || '';
            const vhName = vhById.get(vhId)?.name || entry.name || 'Tuition / Fee Item';
            const rawTarget = String(entry.applicableTo || entry.applicable_to || 'all').toLowerCase();
            const target: 'all' | 'boarder' | 'day_scholar' =
                rawTarget === 'boarder' ? 'boarder' : rawTarget === 'day_scholar' ? 'day_scholar' : 'all';

            // Match entry.term / semesterId to one of activeSemesters
            const rawTerm = String(entry.semesterId || entry.semester_id || entry.term || '').trim();
            const matchedSem = activeSemesters.find((s: any) =>
                s.id === rawTerm || String(s.name || '').toLowerCase() === rawTerm.toLowerCase()
            ) || activeSemesters[0];
            const semKey = String(matchedSem?.id || 'Term 1');

            const groupKey = `${vhId || vhName}__${target}`;
            const row = grouped.get(groupKey) || { name: vhName, target, termAmounts: {} as Record<string, number>, annualTotal: 0 };
            row.termAmounts[semKey] = (row.termAmounts[semKey] || 0) + amt;
            row.annualTotal += amt;
            grouped.set(groupKey, row);
        });

        const allRows = Array.from(grouped.values());
        const visibleRows = fsAudienceMode === 'combined'
            ? allRows
            : allRows.filter(r => r.target === 'all' || r.target === fsAudienceMode);

        const dayTermTotals: Record<string, number> = {};
        const boarderTermTotals: Record<string, number> = {};
        activeSemesters.forEach((s: any) => {
            dayTermTotals[s.id] = allRows.filter(r => r.target === 'all' || r.target === 'day_scholar').reduce((sum, r) => sum + (r.termAmounts[s.id] || 0), 0);
            boarderTermTotals[s.id] = allRows.filter(r => r.target === 'all' || r.target === 'boarder').reduce((sum, r) => sum + (r.termAmounts[s.id] || 0), 0);
        });
        const dayAnnualTotal = Object.values(dayTermTotals).reduce((a, b) => a + b, 0);
        const boarderAnnualTotal = Object.values(boarderTermTotals).reduce((a, b) => a + b, 0);

        return {
            semesters: activeSemesters,
            allRows,
            visibleRows,
            dayTermTotals,
            dayAnnualTotal,
            boarderTermTotals,
            boarderAnnualTotal,
            courseName: (fsCourses || []).find((c: any) => c.id === fsSelectedCourseId)?.name || 'All Classes',
            academicYearName: (fsAcademicYears || []).find((a: any) => a.id === fsSelectedAYId)?.name || '',
        };
    }, [fsFeeStructures, fsSemesters, fsVoteHeads, fsCourses, fsAcademicYears, fsSelectedCourseId, fsSelectedAYId, fsAudienceMode]);

    const handleDownloadParentFeeStructurePdf = async () => {
        if (computedFeeStructure.visibleRows.length === 0) {
            alert('No fee structure items configured for this class/year yet.');
            return;
        }
        setDownloadingFeeStructure(true);
        try {
            const instForPdf = {
                ...(fsHydratedInst || institutionObject || {}),
                name: fsHydratedInst?.name || institutionName || institutionObject?.name || 'School',
                address: fsHydratedInst?.address || institutionAddress || institutionObject?.address || '',
                phoneNumber: fsHydratedInst?.phoneNumber || fsHydratedInst?.phone || institutionPhone || institutionObject?.phoneNumber || '',
                email: fsHydratedInst?.email || institutionEmail || institutionObject?.email || '',
                logoUrl: fsHydratedInst?.logoUrl || institutionLogoUrl || institutionObject?.logoUrl || null,
                headerImageUrl: fsHydratedInst?.headerImageUrl || institutionLetterheadUrl || institutionObject?.headerImageUrl || null,
            };
            const { doc, filename } = await generateFeeStructurePdf({
                institution: instForPdf,
                courseName: computedFeeStructure.courseName,
                academicYearName: computedFeeStructure.academicYearName,
                audienceMode: fsAudienceMode,
                semesters: computedFeeStructure.semesters,
                rows: computedFeeStructure.visibleRows,
                dayTermTotals: computedFeeStructure.dayTermTotals,
                dayAnnualTotal: computedFeeStructure.dayAnnualTotal,
                boarderTermTotals: computedFeeStructure.boarderTermTotals,
                boarderAnnualTotal: computedFeeStructure.boarderAnnualTotal,
            });
            doc.save(filename);
        } catch (err) {
            console.error('Failed to download Fee Structure PDF:', err);
            alert('Failed to generate Fee Structure PDF. Please try again.');
        } finally {
            setDownloadingFeeStructure(false);
        }
    };

    const stopStkPolling = React.useCallback(() => {
        if (stkPollTimerRef.current) {
            clearInterval(stkPollTimerRef.current);
            stkPollTimerRef.current = null;
        }
    }, []);

    React.useEffect(() => {
        return () => stopStkPolling();
    }, [stopStkPolling]);

    const openTuitionMpesaModal = (inv: any, balance: number) => {
        stopStkPolling();
        setPayingTuitionInvoice(inv);
        setTuitionPayAmount(String(Math.max(1, Math.round(balance))));
        setTuitionPayPhone(parentPhone || '');
        setTuitionPayStatus('idle');
        setTuitionPayMessage('');
    };

    const handleTriggerTuitionStk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!payingTuitionInvoice) return;
        const amt = Math.round(Number(tuitionPayAmount) || 0);
        const cleanPhone = tuitionPayPhone.trim();
        if (amt <= 0) {
            setTuitionPayStatus('error');
            setTuitionPayMessage('Enter a valid amount greater than KES 0.');
            return;
        }
        if (cleanPhone.replace(/\D/g, '').length < 9) {
            setTuitionPayStatus('error');
            setTuitionPayMessage('Enter a valid M-Pesa phone number (e.g. 0712345678).');
            return;
        }
        setTuitionPayStatus('sending');
        setTuitionPayMessage('');
        try {
            const instId = institutionId || payingTuitionInvoice.institutionId || payingTuitionInvoice.institution_id || childrenList[0]?.institutionId || '';
            const matchingChild = childrenList.find(c =>
                c.id === payingTuitionInvoice.studentId ||
                c.id === payingTuitionInvoice.student_id ||
                String(c.id).replace(/^u_/, '') === String(payingTuitionInvoice.studentId || payingTuitionInvoice.student_id || '').replace(/^u_/, '') ||
                (payingTuitionInvoice.studentName && c.name && c.name.trim().toLowerCase() === String(payingTuitionInvoice.studentName).trim().toLowerCase())
            );
            const studentAdm = String(
                payingTuitionInvoice.admissionNumber ||
                payingTuitionInvoice.admission_number ||
                payingTuitionInvoice.admNo ||
                matchingChild?.admissionNumber ||
                (matchingChild as any)?.admission_number ||
                (matchingChild as any)?.admNumber ||
                (matchingChild as any)?.admNo ||
                (matchingChild as any)?.metadata?.admissionNumber ||
                ''
            ).trim();
            const fallbackRef = payingTuitionInvoice.invoiceNumber || payingTuitionInvoice.invoice_number || payingTuitionInvoice.id;
            const ref = studentAdm || fallbackRef;
            const res = await apiService.triggerMpesaStkPush({
                amount: amt,
                phoneNumber: cleanPhone,
                reference: String(ref),
                description: `School Fees - ${payingTuitionInvoice.studentName || matchingChild?.name || 'Student'}${studentAdm ? ` (Adm: ${studentAdm})` : ''}`,
                institutionId: String(instId),
            });
            if (res?.success === false) {
                setTuitionPayStatus('error');
                setTuitionPayMessage(res?.message || 'Could not initiate M-Pesa STK Push. Please try again.');
            } else {
                const checkoutId = res?.CheckoutRequestID || res?.checkoutRequestId || res?.data?.CheckoutRequestID;
                if (checkoutId) {
                    setTuitionPayStatus('polling');
                    setTuitionPayMessage(
                        `M-Pesa prompt sent to ${cleanPhone} for KES ${amt.toLocaleString()} (Ref: ${ref}). Waiting for your PIN confirmation...`
                    );
                    stopStkPolling();
                    let attempts = 0;
                    stkPollTimerRef.current = setInterval(async () => {
                        attempts += 1;
                        try {
                            const statusRes = await apiService.checkPaymentStatus('mpesa', String(checkoutId));
                            const st = String(statusRes?.status || '').toLowerCase();
                            const rc = String(statusRes?.ResultCode ?? statusRes?.resultCode ?? '');
                            if (st === 'completed' || rc === '0') {
                                stopStkPolling();
                                setTuitionPayStatus('confirmed');
                                setTuitionPayMessage(`Payment of KES ${amt.toLocaleString()} confirmed! Your fee balance has been updated.`);
                                onPaymentConfirmed?.();
                            } else if (st === 'failed' || st === 'cancelled' || (rc && rc !== '0' && rc !== 'pending')) {
                                stopStkPolling();
                                setTuitionPayStatus('error');
                                setTuitionPayMessage(statusRes?.message || statusRes?.ResultDesc || 'M-Pesa payment was cancelled or failed.');
                            } else if (attempts >= 15) {
                                stopStkPolling();
                                setTuitionPayStatus('sent');
                                setTuitionPayMessage(`Prompt sent to ${cleanPhone}. Once you enter your PIN, refresh if your balance takes a moment to update.`);
                            }
                        } catch {
                            if (attempts >= 15) {
                                stopStkPolling();
                                setTuitionPayStatus('sent');
                            }
                        }
                    }, 4000);
                } else {
                    setTuitionPayStatus('sent');
                    setTuitionPayMessage(
                        res?.message || `M-Pesa prompt sent to ${cleanPhone} for KES ${amt.toLocaleString()}. Enter your PIN on your phone to complete payment.`
                    );
                }
            }
        } catch (err: any) {
            setTuitionPayStatus('error');
            setTuitionPayMessage(err?.message || 'Network error initiating M-Pesa STK Push.');
        }
    };

    const childIds = useMemo(() => {
        if (selectedChildId === 'all') return new Set(childrenList.map(c => c.id));
        return new Set([selectedChildId]);
    }, [childrenList, selectedChildId]);

    const activeChildObj = useMemo(
        () => (selectedChildId === 'all' ? null : childrenList.find(c => c.id === selectedChildId) || null),
        [childrenList, selectedChildId]
    );

    const matchesChildObj = (rec: any, child: User): boolean => {
        if (!rec || !child) return false;
        const sid = String(rec.studentId || rec.student_id || '').trim();
        const targetId = String(child.id || '').trim();
        if (sid && targetId && (sid === targetId || sid.replace(/^u_/, '') === targetId.replace(/^u_/, ''))) return true;
        const recAdm = String(rec.admissionNumber || rec.admission_number || rec.admNo || '').trim().toLowerCase();
        const childAdm = String(child.admissionNumber || (child as any).admission_number || (child as any).admNumber || '').trim().toLowerCase();
        if (recAdm && childAdm && recAdm === childAdm) return true;
        const recName = String(rec.studentName || rec.student_name || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const childName = String(child.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
        if (recName && childName && recName === childName) return true;
        return false;
    };

    const matchesSelectedChild = (rec: any): boolean => {
        if (!rec) return false;
        if (selectedChildId === 'all' || !activeChildObj) {
            return childrenList.some(c => matchesChildObj(rec, c));
        }
        return matchesChildObj(rec, activeChildObj);
    };

    const filteredSchoolInvoices = useMemo(
        () => (schoolInvoices || []).filter(matchesSelectedChild),
        [schoolInvoices, selectedChildId, activeChildObj]
    );

    const filteredReceipts = useMemo(
        () =>
            (schoolReceipts || [])
                .filter(matchesSelectedChild)
                .sort((a, b) => Date.parse(b.paymentDate || b.createdAt || '') - Date.parse(a.paymentDate || a.createdAt || '')),
        [schoolReceipts, selectedChildId, activeChildObj]
    );

    const filteredRemedial = useMemo(
        () => (remedialInvoices || []).filter(inv => matchesSelectedChild(inv)),
        [remedialInvoices, selectedChildId, activeChildObj]
    );

    const filteredTransport = useMemo(
        () => (transportInvoices || []).filter(inv => matchesSelectedChild(inv)),
        [transportInvoices, selectedChildId, activeChildObj]
    );

    const totals = useMemo(() => {
        const schoolBilled = filteredSchoolInvoices.reduce((s, inv) => s + Number(inv.totalAmount ?? inv.amount ?? 0), 0);
        const openingCredit = filteredReceipts
            .filter((r: any) => r?.isOpeningBalance)
            .reduce((s, r: any) => s + Math.abs(Number(r.amount ?? r.amountPaid ?? 0)), 0);
        const schoolPaid = filteredSchoolInvoices.reduce((s, inv) => s + Number(inv.paidAmount ?? 0), 0) + openingCredit;
        const rawSchoolBalance = filteredSchoolInvoices.reduce((s, inv) => {
            const bal = inv.balance !== undefined ? Number(inv.balance) : Math.max(0, Number(inv.totalAmount ?? inv.amount ?? 0) - Number(inv.paidAmount ?? 0));
            return s + Math.max(0, bal);
        }, 0);
        const schoolBalance = Math.max(0, rawSchoolBalance - openingCredit);
        const transportDue = filteredTransport
            .filter(t => t.status !== 'paid')
            .reduce((s, t: any) => {
                const amt = Number(t.finalAmount ?? t.baseAmount ?? 0);
                return s + (t.balanceType === 'credit' ? -Math.abs(amt) : amt);
            }, 0);
        const remedialDue = filteredRemedial
            .filter(r => r.status !== 'paid')
            .reduce((s, r) => s + Math.max(0, Number(r.balance ?? (Number(r.totalAmount ?? r.amount ?? 0) - Number(r.paidAmount ?? 0)))), 0);

        return {
            schoolBilled,
            schoolPaid,
            schoolBalance,
            transportDue: Math.max(0, transportDue),
            remedialDue,
            totalOutstanding: Math.max(0, schoolBalance + transportDue + remedialDue),
        };
    }, [filteredSchoolInvoices, filteredReceipts, filteredTransport, filteredRemedial]);

    const nextPayableAction = useMemo(() => {
        const unpaidTuition = filteredSchoolInvoices.find(inv => {
            const amt = Number(inv.totalAmount ?? inv.amount ?? 0);
            const paid = Number(inv.paidAmount ?? 0);
            const bal = inv.balance !== undefined ? Number(inv.balance) : Math.max(0, amt - paid);
            return bal > 0 && String(inv.status || '').toLowerCase() !== 'paid';
        });
        if (unpaidTuition) {
            const amt = Number(unpaidTuition.totalAmount ?? unpaidTuition.amount ?? 0);
            const paid = Number(unpaidTuition.paidAmount ?? 0);
            const bal = unpaidTuition.balance !== undefined ? Number(unpaidTuition.balance) : Math.max(0, amt - paid);
            return { label: 'Pay Tuition via M-Pesa', onClick: () => openTuitionMpesaModal(unpaidTuition, bal) };
        }
        const unpaidRemedial = filteredRemedial.find(r => r.status !== 'paid');
        if (unpaidRemedial && onPayRemedialInvoice) {
            return { label: 'Pay Remedial via M-Pesa', onClick: () => onPayRemedialInvoice(unpaidRemedial) };
        }
        const unpaidTransport = filteredTransport.find(t => t.status !== 'paid');
        if (unpaidTransport && onPayTransportInvoice) {
            return { label: 'Pay Transport via M-Pesa', onClick: () => onPayTransportInvoice(unpaidTransport) };
        }
        return null;
    }, [filteredRemedial, filteredTransport, onPayRemedialInvoice, onPayTransportInvoice]);

    return (
        <div className="space-y-5 pb-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tight">
                        Fees &amp; Finance
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        Unified school fee invoices, M-Pesa receipts, transport, and remedial balances.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsStatementOpen(true)}
                        className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-sm active:scale-95"
                    >
                        <FileText className="w-4 h-4 text-emerald-500" />
                        <span>Fee Statement</span>
                    </button>
                    {onOpenPocketMoney && (
                        <button
                            type="button"
                            onClick={onOpenPocketMoney}
                            className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-sm active:scale-95"
                        >
                            <Wallet className="w-4 h-4" />
                            <span>Pocket Money</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Child Filter Pills */}
            {childrenList.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    <button
                        type="button"
                        onClick={() => setSelectedChildId('all')}
                        className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                            selectedChildId === 'all'
                                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        All Children ({childrenList.length})
                    </button>
                    {childrenList.map(child => (
                        <button
                            key={child.id}
                            type="button"
                            onClick={() => setSelectedChildId(child.id)}
                            className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                selectedChildId === child.id
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                            }`}
                        >
                            {child.name}
                        </button>
                    ))}
                </div>
            )}

            {/* Android Hero Balance Card */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white p-6 rounded-3xl shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-black uppercase tracking-widest text-emerald-300">
                            Total Outstanding Balance
                        </p>
                        <p className="text-3xl sm:text-4xl font-black tracking-tight mt-1">
                            KES {totals.totalOutstanding.toLocaleString()}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={openFeeStructureModal}
                            className="min-h-[44px] px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95"
                        >
                            <Download className="w-4 h-4" />
                            <span>Fee Structure (PDF)</span>
                        </button>
                        {nextPayableAction && (
                            <button
                                type="button"
                                onClick={nextPayableAction.onClick}
                                className="min-h-[48px] px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95"
                            >
                                <CreditCard className="w-4 h-4" />
                                <span>{nextPayableAction.label}</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tuition Billed</p>
                        <p className="font-black text-sm mt-0.5">KES {totals.schoolBilled.toLocaleString()}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Paid</p>
                        <p className="font-black text-sm text-emerald-300 mt-0.5">KES {totals.schoolPaid.toLocaleString()}</p>
                    </div>
                    <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Transport &amp; Rem.</p>
                        <p className="font-black text-sm text-amber-300 mt-0.5">
                            KES {(totals.transportDue + totals.remedialDue).toLocaleString()}
                        </p>
                    </div>
                </div>
            </div>

            {/* Segmented Sub-Tabs */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl">
                {[
                    { id: 'invoices', label: `Invoices (${filteredSchoolInvoices.length})`, icon: FileText },
                    { id: 'receipts', label: `Receipts (${filteredReceipts.length})`, icon: ReceiptIcon },
                    { id: 'other', label: `Transport & Remedial (${filteredTransport.length + filteredRemedial.length})`, icon: Bus },
                ].map(tab => {
                    const Icon = tab.icon;
                    const active = subSection === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSubSection(tab.id as any)}
                            className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap flex items-center justify-center gap-2 transition-all ${
                                active
                                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            <span>{tab.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Invoices Cards */}
            {subSection === 'invoices' && (
                <div className="space-y-3">
                    {filteredSchoolInvoices.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No fee invoices found</p>
                        </div>
                    ) : (
                        filteredSchoolInvoices.map(inv => {
                            const amount = Number(inv.totalAmount ?? inv.amount ?? 0);
                            const paid = Number(inv.paidAmount ?? 0);
                            const balance = inv.balance !== undefined ? Number(inv.balance) : Math.max(0, amount - paid);
                            const isCleared = balance <= 0 || String(inv.status || '').toLowerCase() === 'paid';
                            return (
                                <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-black text-slate-900 dark:text-white text-sm">
                                                {inv.invoiceNumber || inv.id}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {inv.studentName || 'Student'} • Due: {inv.dueDate || inv.createdAt?.split('T')[0] || 'N/A'}
                                            </p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                            isCleared ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                        }`}>
                                            {isCleared ? 'Cleared' : 'Balance Due'}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
                                        <div>
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Billed</span>
                                            <span className="font-bold text-slate-800 dark:text-slate-200">KES {amount.toLocaleString()}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Paid</span>
                                            <span className="font-bold text-emerald-600">KES {paid.toLocaleString()}</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Balance</span>
                                            <span className={`font-black ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                KES {Math.max(0, balance).toLocaleString()}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2">
                                        {!isCleared && balance > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => openTuitionMpesaModal(inv, balance)}
                                                className="min-h-[44px] w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95"
                                            >
                                                <CreditCard className="w-4 h-4" />
                                                <span>Pay via M-Pesa</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setViewingDocument({ kind: 'invoice', record: inv })}
                                            className="min-h-[44px] w-full sm:w-auto px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95"
                                        >
                                            <Eye className="w-4 h-4" />
                                            <span>View Full Invoice</span>
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Receipts Cards */}
            {subSection === 'receipts' && (
                <div className="space-y-3">
                    {filteredReceipts.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <ReceiptIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No payment receipts yet</p>
                        </div>
                    ) : (
                        filteredReceipts.map(rec => (
                            <div key={rec.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <p className="font-black text-slate-900 dark:text-white text-sm">
                                            {rec.receiptNumber || rec.id}
                                        </p>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            {rec.paymentMethod || 'M-Pesa'} {rec.referenceNumber ? `• Ref: ${rec.referenceNumber}` : ''}
                                        </p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {rec.paymentDate || rec.createdAt?.split('T')[0] || 'Recorded'}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="font-black text-emerald-600 text-base">
                                            KES {Number(rec.amount || 0).toLocaleString()}
                                        </p>
                                        <span className="text-[10px] font-bold uppercase text-slate-400">Confirmed</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setViewingDocument({ kind: 'receipt', record: rec })}
                                    className="min-h-[44px] w-full sm:w-auto px-4 py-2 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95"
                                >
                                    <Eye className="w-4 h-4" />
                                    <span>View Full Receipt</span>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Transport & Remedial Bills */}
            {subSection === 'other' && (
                <div className="space-y-3">
                    {filteredTransport.length === 0 && filteredRemedial.length === 0 ? (
                        <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-700">
                            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                            <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">No transport or remedial bills</p>
                        </div>
                    ) : (
                        <>
                            {filteredTransport.map(inv => (
                                <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                    <div>
                                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-orange-600">
                                            <Bus className="w-3 h-3" /> Transport
                                        </span>
                                        <p className="font-black text-slate-900 dark:text-white text-sm">{inv.routeName} ({inv.period})</p>
                                        <p className="text-xs text-slate-500">{inv.studentName} • KES {Number(inv.finalAmount ?? inv.baseAmount ?? 0).toLocaleString()}</p>
                                    </div>
                                    {inv.status === 'paid' ? (
                                        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Paid</span>
                                    ) : (
                                        onPayTransportInvoice && (
                                            <button
                                                type="button"
                                                onClick={() => onPayTransportInvoice(inv)}
                                                className="min-h-[44px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95"
                                            >
                                                Pay Now
                                            </button>
                                        )
                                    )}
                                </div>
                            ))}
                            {filteredRemedial.map(inv => {
                                const bal = Math.max(0, Number(inv.balance ?? (Number(inv.totalAmount ?? inv.amount ?? 0) - Number(inv.paidAmount ?? 0))));
                                return (
                                    <div key={inv.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between gap-4">
                                        <div>
                                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-indigo-600">
                                                <BookOpen className="w-3 h-3" /> Remedial
                                            </span>
                                            <p className="font-black text-slate-900 dark:text-white text-sm">{inv.invoiceNumber || inv.id}</p>
                                            <p className="text-xs text-slate-500">Balance: KES {bal.toLocaleString()}</p>
                                        </div>
                                        {inv.status === 'paid' || bal <= 0 ? (
                                            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Paid</span>
                                        ) : (
                                            onPayRemedialInvoice && (
                                                <button
                                                    type="button"
                                                    onClick={() => onPayRemedialInvoice(inv)}
                                                    className="min-h-[44px] px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95"
                                                >
                                                    Pay Now
                                                </button>
                                            )
                                        )}
                                    </div>
                                );
                            })}
                        </>
                    )}
                </div>
            )}

            {/* Full Document Viewer Modal (Android Full-Height + Desktop Modal) */}
            {viewingDocument && (() => {
                const { kind, record } = viewingDocument;
                const isInv = kind === 'invoice';
                const linkedChild = childrenList.find(c => c.id === (record.studentId || record.student_id));
                const studentName = record.studentName || record.student_name || linkedChild?.name || 'Student';
                const admNo = record.admissionNumber || record.admission_number || linkedChild?.admissionNumber || (linkedChild as any)?.staffId || '—';
                const docNo = isInv
                    ? (record.invoiceNumber || record.invoice_number || record.id)
                    : (record.receiptNumber || record.receipt_number || record.id);
                const docDate = isInv
                    ? (record.issuedDate || record.issueDate || record.createdAt?.split('T')[0] || 'N/A')
                    : (record.paymentDate || record.payment_date || record.createdAt?.split('T')[0] || 'N/A');
                const items = isInv ? parseDocumentItems(record.items) : [];
                const totalAmt = Number(record.totalAmount ?? record.amount ?? 0);
                const paidAmt = Number(record.paidAmount ?? (isInv ? 0 : record.amount ?? 0));
                const balAmt = isInv
                    ? (record.balance !== undefined ? Number(record.balance) : Math.max(0, totalAmt - paidAmt))
                    : 0;

                return (
                    <div
                        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
                        onClick={() => setViewingDocument(null)}
                    >
                        <div
                            className="bg-white dark:bg-slate-900 w-full sm:max-w-xl max-h-[92vh] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Sticky Top Bar */}
                            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
                                <div className="flex items-center gap-2">
                                    {isInv ? <FileText className="w-5 h-5 text-indigo-600" /> : <ReceiptIcon className="w-5 h-5 text-emerald-600" />}
                                    <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                                        {isInv ? 'Official Fee Invoice' : 'Official Payment Receipt'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="min-h-[40px] px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 active:scale-95"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>Print / PDF</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewingDocument(null)}
                                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                        aria-label="Close document"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Scrollable Document Body */}
                            <div className="p-5 sm:p-7 overflow-y-auto space-y-5 text-sm bg-white text-slate-900">
                                {/* Official School Letterhead */}
                                {(() => {
                                    const letterheadUrl =
                                        institutionLetterheadUrl ||
                                        institutionObject?.letterheadConfig?.headerImageUrl ||
                                        institutionObject?.letterheadUrl ||
                                        institutionObject?.letterhead_url;
                                    const instLogo = institutionLogoUrl || institutionObject?.logoUrl || institutionObject?.logo_url;
                                    const instName = institutionName || institutionObject?.name || 'Institution Finance Office';
                                    if (letterheadUrl) {
                                        return (
                                            <div className="w-full flex flex-col items-center pb-3 border-b border-slate-200 space-y-2">
                                                <img src={letterheadUrl} alt="Institution Letterhead" className="max-h-24 sm:max-h-28 w-auto object-contain" />
                                                <p className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-700">
                                                    {isInv ? `Invoice #${docNo}` : `Receipt #${docNo}`}
                                                </p>
                                            </div>
                                        );
                                    }
                                    return (
                                        <div className="flex flex-col items-center text-center border-b-2 border-slate-800 pb-4 space-y-1">
                                            {instLogo ? (
                                                <img src={instLogo} alt="Institution Logo" className="w-16 h-16 object-contain rounded-xl mb-1" />
                                            ) : (
                                                <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center font-black text-slate-500 text-lg mb-1">
                                                    {instName.slice(0, 2).toUpperCase()}
                                                </div>
                                            )}
                                            <h3 className="text-lg font-black uppercase tracking-tight text-slate-900">
                                                {instName}
                                            </h3>
                                            {institutionAddress && (
                                                <p className="text-xs text-slate-600 font-medium">{institutionAddress}</p>
                                            )}
                                            {(institutionPhone || institutionEmail) && (
                                                <p className="text-xs text-slate-600 font-medium">
                                                    {[institutionPhone ? `TEL: ${institutionPhone}` : '', institutionEmail ? `EMAIL: ${institutionEmail}` : ''].filter(Boolean).join(' • ')}
                                                </p>
                                            )}
                                            <p className="mt-2 inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-700">
                                                {isInv ? `Invoice #${docNo}` : `Receipt #${docNo}`}
                                            </p>
                                        </div>
                                    );
                                })()}

                                {/* Student & Metadata Grid */}
                                <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl text-xs">
                                    <div>
                                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Student</span>
                                        <span className="font-black text-slate-900 dark:text-white">{studentName}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Admission / ID</span>
                                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{admNo}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] uppercase font-bold text-slate-400 block">{isInv ? 'Issued Date' : 'Payment Date'}</span>
                                        <span className="font-bold text-slate-700 dark:text-slate-300">{docDate}</span>
                                    </div>
                                    <div>
                                        <span className="text-[10px] uppercase font-bold text-slate-400 block">{isInv ? 'Due Date' : 'Method & Ref'}</span>
                                        <span className="font-bold text-slate-700 dark:text-slate-300">
                                            {isInv
                                                ? (record.dueDate || record.due_date || 'On Receipt')
                                                : `${record.paymentMethod || 'M-Pesa'}${record.referenceNumber ? ` (${record.referenceNumber})` : ''}`}
                                        </span>
                                    </div>
                                </div>

                                {/* Line Items / Breakdown */}
                                {isInv ? (
                                    <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                                        <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 flex justify-between text-[10px] font-black uppercase tracking-wider text-slate-500">
                                            <span>Votehead / Description</span>
                                            <span>Amount</span>
                                        </div>
                                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {items.length > 0 ? (
                                                items.map((it, idx) => (
                                                    <div key={idx} className="px-4 py-3 flex justify-between gap-4 text-xs">
                                                        <span className="font-medium text-slate-800 dark:text-slate-200">{it.description}</span>
                                                        <span className="font-bold font-mono text-slate-900 dark:text-white shrink-0">
                                                            KES {it.amount.toLocaleString()}
                                                        </span>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                                                    <span className="font-medium text-slate-800 dark:text-slate-200">
                                                        {record.description || record.term || 'School Fees & Charges'}
                                                    </span>
                                                    <span className="font-bold font-mono text-slate-900 dark:text-white shrink-0">
                                                        KES {totalAmt.toLocaleString()}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl p-4 space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500 font-medium">Payment Channel</span>
                                            <span className="font-bold text-slate-900 dark:text-white">{record.paymentMethod || 'M-Pesa'}</span>
                                        </div>
                                        {record.referenceNumber && (
                                            <div className="flex justify-between">
                                                <span className="text-slate-500 font-medium">Transaction Reference</span>
                                                <span className="font-mono font-bold text-slate-900 dark:text-white">{record.referenceNumber}</span>
                                            </div>
                                        )}
                                        {(record.invoiceNumber || record.invoiceId) && (
                                            <div className="flex justify-between">
                                                <span className="text-slate-500 font-medium">Applied to Invoice</span>
                                                <span className="font-mono font-bold text-slate-900 dark:text-white">{record.invoiceNumber || record.invoiceId}</span>
                                            </div>
                                        )}
                                        {record.notes && (
                                            <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-900/40 text-slate-600 dark:text-slate-300 italic">
                                                {record.notes}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Totals Box */}
                                <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-2 text-xs">
                                    {isInv ? (
                                        <>
                                            <div className="flex justify-between text-slate-300">
                                                <span>Total Billed</span>
                                                <span className="font-mono font-bold">KES {totalAmt.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-emerald-300">
                                                <span>Amount Paid</span>
                                                <span className="font-mono font-bold">KES {paidAmt.toLocaleString()}</span>
                                            </div>
                                            <div className="flex justify-between text-base font-black pt-2 border-t border-white/15">
                                                <span>Balance Due</span>
                                                <span className={balAmt > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                                                    KES {Math.max(0, balAmt).toLocaleString()}
                                                </span>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex justify-between text-base font-black">
                                            <span>Total Amount Received</span>
                                            <span className="text-emerald-300">KES {paidAmt.toLocaleString()}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Sign-off & Official Stamp */}
                                {(() => {
                                    const instName = institutionName || institutionObject?.name || 'School';
                                    const stampInst = institutionObject || {
                                        id: institutionId || 'inst',
                                        name: instName,
                                        address: institutionAddress,
                                        phoneNumber: institutionPhone,
                                        email: institutionEmail,
                                        logoUrl: institutionLogoUrl,
                                    };
                                    return (
                                        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                                            <div className="space-y-1 text-left">
                                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">ISSUED BY FINANCE OFFICE</p>
                                                <p className="text-sm font-black text-slate-900 uppercase tracking-tight">
                                                    {instName} ACCOUNTS
                                                </p>
                                                <div className="w-40 border-b-2 border-dashed border-slate-300 my-2 pt-2" />
                                                <p className="text-[10px] text-slate-400 font-bold">Official Parent Portal Copy</p>
                                            </div>
                                            <div className="shrink-0 flex items-center justify-center p-1">
                                                <KenyanOfficialStamp
                                                    institution={stampInst as any}
                                                    departmentOverride="FINANCE"
                                                    size={110}
                                                    showDate={true}
                                                />
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Self-Service Fee Statement Generator Modal with Date Range Filters */}
            {isStatementOpen && (() => {
                const toIsoDay = (raw: any): string => {
                    if (!raw) return '';
                    const s = String(raw);
                    return s.includes('T') ? s.split('T')[0] : s.slice(0, 10);
                };

                type LedgerRow = {
                    id: string;
                    date: string;
                    type: 'Invoice' | 'Receipt';
                    ref: string;
                    description: string;
                    debit: number;
                    credit: number;
                    balance: number;
                };

                const transportOpeningEntries: Omit<LedgerRow, 'balance'>[] = filteredTransport
                    .filter((t: any) => {
                        const period = String(t.period || '').toLowerCase();
                        const notes = String(t.notes || '').toLowerCase();
                        return Boolean(t.isOpeningBalance) ||
                            period.includes('opening') || period.includes('b/f') || period.includes('brought forward') ||
                            notes.includes('opening balance') || notes.includes('b/f') || notes.includes('brought forward');
                    })
                    .map((t: any) => {
                        const rawAmt = Number(t.finalAmount ?? t.baseAmount ?? 0);
                        const isCredit = t.balanceType === 'credit' || rawAmt < 0;
                        const absAmt = Math.abs(rawAmt);
                        const routeSuffix = t.routeName ? ` · Route: ${t.routeName}` : '';
                        return {
                            id: `trp_bf_${t.id}`,
                            date: toIsoDay(t.issuedDate || t.created_at || t.createdAt) || '1970-01-01',
                            type: isCredit ? ('Receipt' as const) : ('Invoice' as const),
                            ref: 'B/F (TR)',
                            description: t.notes || (isCredit ? `Opening Balance Brought Forward (Transport Prepayment Credit)${routeSuffix}` : `Opening Balance Brought Forward (Transport Arrears)${routeSuffix}`),
                            debit: isCredit ? 0 : absAmt,
                            credit: isCredit ? absAmt : 0,
                        };
                    });

                const allEntries: Omit<LedgerRow, 'balance'>[] = [
                    ...filteredSchoolInvoices.map(inv => ({
                        id: `inv_${inv.id}`,
                        date: toIsoDay(inv.issuedDate || inv.issueDate || inv.createdAt) || '1970-01-01',
                        type: 'Invoice' as const,
                        ref: inv.invoiceNumber || inv.id,
                        description: inv.isOpeningBalance
                            ? (inv.description || inv.title || 'Opening Balance Brought Forward (Fee Arrears)')
                            : `${inv.studentName || 'Student'} — ${inv.description || 'School Fee Invoice'}`,
                        debit: Number(inv.totalAmount ?? inv.amount ?? 0),
                        credit: 0,
                    })),
                    ...transportOpeningEntries,
                    ...filteredReceipts.map(rec => ({
                        id: `rec_${rec.id}`,
                        date: toIsoDay(rec.paymentDate || rec.createdAt) || '1970-01-01',
                        type: 'Receipt' as const,
                        ref: rec.receiptNumber || rec.id,
                        description: rec.isOpeningBalance
                            ? 'Opening Balance Brought Forward (Prepayment Credit)'
                            : `${rec.studentName || 'Payment'} — ${rec.paymentMethod || 'M-Pesa'}${rec.referenceNumber ? ` (${rec.referenceNumber})` : ''}`,
                        debit: 0,
                        credit: Number(rec.amount ?? 0),
                    })),
                ].sort((a, b) => a.date.localeCompare(b.date));

                let openingBalance = 0;
                const inRange: Omit<LedgerRow, 'balance'>[] = [];
                for (const entry of allEntries) {
                    if (stmtFromDate && entry.date < stmtFromDate) {
                        openingBalance += entry.debit - entry.credit;
                    } else if (!stmtToDate || entry.date <= stmtToDate) {
                        inRange.push(entry);
                    }
                }

                let running = openingBalance;
                const statementRows: LedgerRow[] = inRange.map(entry => {
                    running += entry.debit - entry.credit;
                    return { ...entry, balance: running };
                });

                const periodDebits = statementRows.reduce((s, r) => s + r.debit, 0);
                const periodCredits = statementRows.reduce((s, r) => s + r.credit, 0);
                const closingBalance = running;

                const applyPreset = (preset: 'month' | '3m' | 'year' | 'all') => {
                    const today = new Date();
                    const toStr = today.toISOString().split('T')[0];
                    if (preset === 'all') {
                        setStmtFromDate('');
                        setStmtToDate('');
                        return;
                    }
                    setStmtToDate(toStr);
                    if (preset === 'month') {
                        setStmtFromDate(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`);
                    } else if (preset === '3m') {
                        const d = new Date(today);
                        d.setMonth(d.getMonth() - 3);
                        setStmtFromDate(d.toISOString().split('T')[0]);
                    } else {
                        setStmtFromDate(`${today.getFullYear()}-01-01`);
                    }
                };

                const handleDownloadCsv = () => {
                    const header = ['Date', 'Type', 'Reference', 'Description', 'Billed (KES)', 'Paid (KES)', 'Balance (KES)'];
                    const csvRows = [
                        header.join(','),
                        `"${stmtFromDate || 'Start'}","Opening","","Opening Balance","","","${openingBalance}"`,
                        ...statementRows.map(r =>
                            [
                                `"${r.date}"`,
                                `"${r.type}"`,
                                `"${String(r.ref).replace(/"/g, '""')}"`,
                                `"${String(r.description).replace(/"/g, '""')}"`,
                                r.debit || 0,
                                r.credit || 0,
                                r.balance,
                            ].join(',')
                        ),
                    ];
                    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `Fee_Statement_${stmtFromDate || 'all'}_to_${stmtToDate || 'today'}.csv`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                };

                return (
                    <div
                        className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
                        onClick={() => setIsStatementOpen(false)}
                    >
                        <div
                            className="bg-white dark:bg-slate-900 w-full sm:max-w-3xl max-h-[92vh] sm:rounded-3xl rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
                            onClick={e => e.stopPropagation()}
                        >
                            {/* Sticky Modal Header */}
                            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
                                <div>
                                    <h3 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                                        Self-Service Fee Statement
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {institutionName || 'School Finance'} • {selectedChildId === 'all' ? 'All Children' : (childrenList.find(c => c.id === selectedChildId)?.name || 'Student')}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleDownloadCsv}
                                        className="min-h-[40px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 active:scale-95"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">CSV</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => window.print()}
                                        className="min-h-[40px] px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 active:scale-95"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span className="hidden sm:inline">Print / PDF</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsStatementOpen(false)}
                                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                        aria-label="Close statement"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Date Range Filters & Quick Presets */}
                            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900">
                                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                                    {[
                                        { id: 'month', label: 'This Month' },
                                        { id: '3m', label: 'Last 3 Months' },
                                        { id: 'year', label: 'This Year' },
                                        { id: 'all', label: 'All Time' },
                                    ].map(p => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => applyPreset(p.id as any)}
                                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/50 text-slate-700 dark:text-slate-300 text-[11px] font-black uppercase tracking-wider whitespace-nowrap"
                                        >
                                            {p.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">From Date</label>
                                        <input
                                            type="date"
                                            value={stmtFromDate}
                                            onChange={e => setStmtFromDate(e.target.value)}
                                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">To Date</label>
                                        <input
                                            type="date"
                                            value={stmtToDate}
                                            onChange={e => setStmtToDate(e.target.value)}
                                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Statement Preview Body (Official A4 Letterhead + Stamp) */}
                            <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100 dark:bg-slate-950/60">
                                <div className="bg-white text-slate-900 shadow-lg rounded-2xl border border-slate-200 p-5 sm:p-8 space-y-5 font-sans print:shadow-none print:border-none print:p-0">
                                    {/* School Letterhead Header */}
                                    {(() => {
                                        const letterheadUrl =
                                            institutionLetterheadUrl ||
                                            institutionObject?.letterheadConfig?.headerImageUrl ||
                                            institutionObject?.letterheadUrl ||
                                            institutionObject?.letterhead_url;
                                        if (letterheadUrl) {
                                            return (
                                                <div className="w-full flex justify-center pb-3 border-b border-slate-200">
                                                    <img src={letterheadUrl} alt="Institution Letterhead" className="max-h-24 sm:max-h-28 w-auto object-contain" />
                                                </div>
                                            );
                                        }
                                        const instLogo = institutionLogoUrl || institutionObject?.logoUrl || institutionObject?.logo_url;
                                        const instName = institutionName || institutionObject?.name || 'Institution Finance Office';
                                        return (
                                            <div className="flex flex-col items-center text-center pb-4 border-b-2 border-slate-800 space-y-1">
                                                {instLogo ? (
                                                    <img src={instLogo} alt="Institution Logo" className="w-16 h-16 object-contain rounded-xl mb-1" />
                                                ) : (
                                                    <div className="w-14 h-14 rounded-xl bg-slate-100 flex items-center justify-center font-black text-slate-500 text-lg mb-1">
                                                        {instName.slice(0, 2).toUpperCase()}
                                                    </div>
                                                )}
                                                <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 uppercase">{instName}</h2>
                                                {institutionAddress && <p className="text-xs text-slate-600 font-medium">{institutionAddress}</p>}
                                                {(institutionPhone || institutionEmail) && (
                                                    <p className="text-xs text-slate-600 font-medium">
                                                        {[institutionPhone ? `TEL: ${institutionPhone}` : '', institutionEmail ? `EMAIL: ${institutionEmail}` : ''].filter(Boolean).join(' • ')}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {/* Big Centered Title */}
                                    <div className="text-center pt-1">
                                        <h3 className="text-lg sm:text-xl font-black tracking-wide text-slate-950 uppercase">
                                            STUDENT STATEMENT OF ACCOUNT
                                        </h3>
                                    </div>

                                    {/* Student Metadata Box */}
                                    {(() => {
                                        const activeChild = selectedChildId === 'all'
                                            ? childrenList[0]
                                            : (childrenList.find(c => c.id === selectedChildId) || childrenList[0]);
                                        const displayName = selectedChildId === 'all' && childrenList.length > 1
                                            ? `${childrenList.map(c => c.name).join(', ')}`
                                            : (activeChild?.name || 'Student');
                                        const admNo = activeChild?.admissionNumber || (activeChild as any)?.admission_number || (activeChild as any)?.staffId || '—';
                                        const instName = institutionName || institutionObject?.name || 'School';
                                        const stampInst = institutionObject || {
                                            id: institutionId || 'inst',
                                            name: instName,
                                            address: institutionAddress,
                                            phoneNumber: institutionPhone,
                                            email: institutionEmail,
                                            logoUrl: institutionLogoUrl,
                                        };
                                        return (
                                            <>
                                                <div className="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/90 text-xs space-y-3">
                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                        <div>
                                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">STUDENT FULL NAME</p>
                                                            <p className="font-black text-slate-900">{displayName}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">ADMISSION NUMBER</p>
                                                            <p className="font-black text-slate-900">{admNo}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">PERIOD</p>
                                                            <p className="font-bold text-slate-800">
                                                                {stmtFromDate || 'Start'} → {stmtToDate || 'Today'}
                                                            </p>
                                                        </div>
                                                        <div className="sm:text-right">
                                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">ACCOUNT STATUS</p>
                                                            <span className={`font-black ${closingBalance > 0 ? 'text-rose-600' : closingBalance < 0 ? 'text-emerald-600' : 'text-blue-600'}`}>
                                                                {closingBalance > 0
                                                                    ? `KSh ${closingBalance.toLocaleString()} OWING`
                                                                    : closingBalance < 0
                                                                        ? `KSh ${Math.abs(closingBalance).toLocaleString()} CREDIT`
                                                                        : '✓ FULLY PAID'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-wrap justify-between items-center pt-2 border-t border-slate-200/60 text-[10px] text-slate-400 font-bold gap-2">
                                                        <span>Reference: STMT-{new Date().getFullYear()}/{admNo}</span>
                                                        <span>Issue Date: {new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                                    </div>
                                                </div>

                                                {/* Summary Bar */}
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-indigo-200/80 rounded-2xl p-3.5 bg-indigo-50/50 text-center">
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">OPENING BAL</p>
                                                        <p className="text-sm font-black text-slate-900 mt-0.5">KSh {openingBalance.toLocaleString()}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">TOTAL INVOICED (DR)</p>
                                                        <p className="text-sm font-black text-slate-900 mt-0.5">KSh {periodDebits.toLocaleString()}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">TOTAL PAYMENTS (CR)</p>
                                                        <p className="text-sm font-black text-emerald-600 mt-0.5">KSh {periodCredits.toLocaleString()}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">NET BALANCE</p>
                                                        <p className={`text-sm font-black mt-0.5 ${closingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                            KSh {Math.abs(closingBalance).toLocaleString()} {closingBalance > 0 ? 'Dr' : 'Cr'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Ledger Table */}
                                                {statementRows.length === 0 ? (
                                                    <div className="text-center py-8 text-xs text-slate-400 font-bold border border-dashed border-slate-200 rounded-2xl">
                                                        No invoices or receipts found within the selected date range.
                                                    </div>
                                                ) : (
                                                    <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                                                        <table className="w-full text-left text-xs min-w-[540px]">
                                                            <thead>
                                                                <tr className="bg-indigo-600 text-white">
                                                                    {['Date', 'Reference', 'Particulars / Description', 'Charges (Dr)', 'Payments (Cr)', 'Running Balance'].map((h, idx) => (
                                                                        <th key={h} className={`py-2.5 px-3 font-black uppercase tracking-wider text-[9px] ${idx >= 3 ? 'text-right' : ''}`}>{h}</th>
                                                                    ))}
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {statementRows.map((row, i) => (
                                                                    <tr key={row.id} className={`border-b border-slate-100 ${row.type === 'Receipt' ? 'bg-emerald-50/40' : i % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'}`}>
                                                                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap font-mono text-[10px]">{row.date}</td>
                                                                        <td className="py-2.5 px-3 font-mono font-bold text-slate-700 whitespace-nowrap text-[10px]">{row.ref}</td>
                                                                        <td className="py-2.5 px-3 font-medium text-slate-800 text-[11px]">{row.description}</td>
                                                                        <td className="py-2.5 px-3 font-black text-slate-700 text-[11px] text-right">{row.debit > 0 ? `KSh ${row.debit.toLocaleString()}` : '—'}</td>
                                                                        <td className="py-2.5 px-3 font-black text-emerald-600 text-[11px] text-right">{row.credit > 0 ? `KSh ${row.credit.toLocaleString()}` : '—'}</td>
                                                                        <td className={`py-2.5 px-3 font-black whitespace-nowrap text-[11px] text-right ${row.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                                            KSh {Math.abs(row.balance).toLocaleString()} <span className="text-[9px] opacity-70">{row.balance > 0 ? 'Dr' : 'Cr'}</span>
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                                <tr className="bg-slate-50 border-t-2 border-slate-300 font-black text-xs">
                                                                    <td className="py-2.5 px-3" />
                                                                    <td className="py-2.5 px-3" />
                                                                    <td className="py-2.5 px-3 text-slate-900 uppercase tracking-widest text-[9px]">ACCOUNT TOTALS</td>
                                                                    <td className="py-2.5 px-3 text-slate-900 text-[11px] text-right">KSh {periodDebits.toLocaleString()}</td>
                                                                    <td className="py-2.5 px-3 text-emerald-600 text-[11px] text-right">KSh {periodCredits.toLocaleString()}</td>
                                                                    <td className={`py-2.5 px-3 text-[11px] text-right ${closingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                                        KSh {Math.abs(closingBalance).toLocaleString()} <span className="text-[9px] opacity-70">{closingBalance > 0 ? 'Dr' : 'Cr'}</span>
                                                                    </td>
                                                                </tr>
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}

                                                {/* Sign-off & Official KenyanOfficialStamp Section */}
                                                <div className="pt-5 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
                                                    <div className="space-y-1 text-left">
                                                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">ISSUED BY FINANCE OFFICE</p>
                                                        <p className="text-sm font-black text-slate-900 uppercase tracking-tight">
                                                            {instName} ACCOUNTS
                                                        </p>
                                                        <div className="w-44 border-b-2 border-dashed border-slate-300 my-2 pt-2" />
                                                        <p className="text-[10px] text-slate-400 font-bold">Official Parent Portal Copy</p>
                                                        <p className="text-[9px] text-slate-400 font-medium pt-0.5">
                                                            Computer-generated official statement from {instName} Finance ERP.
                                                        </p>
                                                    </div>

                                                    <div className="shrink-0 flex items-center justify-center p-1">
                                                        <KenyanOfficialStamp
                                                            institution={stampInst as any}
                                                            departmentOverride="FINANCE"
                                                            size={115}
                                                            showDate={true}
                                                        />
                                                    </div>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Tuition M-Pesa STK Push Checkout Modal */}
            {payingTuitionInvoice && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
                    onClick={() => tuitionPayStatus !== 'sending' && setPayingTuitionInvoice(null)}
                >
                    <div
                        className="bg-white dark:bg-slate-900 w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl shadow-2xl overflow-hidden"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-emerald-600 text-white">
                            <div className="flex items-center gap-2">
                                <Phone className="w-5 h-5" />
                                <span className="font-black text-sm uppercase tracking-wider">M-Pesa Fee Payment</span>
                            </div>
                            <button
                                type="button"
                                disabled={tuitionPayStatus === 'sending'}
                                onClick={() => setPayingTuitionInvoice(null)}
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25"
                                aria-label="Close payment modal"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleTriggerTuitionStk} className="p-5 space-y-4">
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
                                <p className="font-black text-slate-900 dark:text-white">
                                    Invoice #{payingTuitionInvoice.invoiceNumber || payingTuitionInvoice.id}
                                </p>
                                <p className="text-slate-500">
                                    {payingTuitionInvoice.studentName || 'Student'}
                                    {(() => {
                                        const mc = childrenList.find(c => c.id === payingTuitionInvoice.studentId || c.id === payingTuitionInvoice.student_id);
                                        const adm = payingTuitionInvoice.admissionNumber || payingTuitionInvoice.admission_number || mc?.admissionNumber || (mc as any)?.admission_number;
                                        return adm ? ` • Adm No: ${adm}` : '';
                                    })()}
                                </p>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                    Amount to Pay (KES)
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    required
                                    value={tuitionPayAmount}
                                    onChange={e => setTuitionPayAmount(e.target.value)}
                                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-900 dark:text-white"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                    M-Pesa Phone Number
                                </label>
                                <input
                                    type="tel"
                                    required
                                    placeholder="0712345678"
                                    value={tuitionPayPhone}
                                    onChange={e => setTuitionPayPhone(e.target.value)}
                                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white"
                                />
                            </div>

                            {tuitionPayMessage && (
                                <div className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                                    tuitionPayStatus === 'confirmed' || tuitionPayStatus === 'sent'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : tuitionPayStatus === 'polling'
                                        ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}>
                                    {tuitionPayStatus === 'polling' && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                                    {tuitionPayStatus === 'confirmed' && <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />}
                                    <span>{tuitionPayMessage}</span>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={tuitionPayStatus === 'sending' || tuitionPayStatus === 'polling'}
                                className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md active:scale-95"
                            >
                                {tuitionPayStatus === 'sending' ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Sending STK Prompt...</span>
                                    </>
                                ) : tuitionPayStatus === 'polling' ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Checking M-Pesa Confirmation...</span>
                                    </>
                                ) : tuitionPayStatus === 'confirmed' ? (
                                    <>
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Payment Confirmed — Pay Another</span>
                                    </>
                                ) : (
                                    <>
                                        <CreditCard className="w-4 h-4" />
                                        <span>Send M-Pesa PIN Prompt</span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── Parent Official Fee Structure Viewer & PDF Download Modal ─── */}
            {showFeeStructureModal && (
                <div className="fixed inset-0 z-[500] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col">
                        <div className="p-5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
                            <div>
                                <h3 className="text-base font-black uppercase tracking-tight">Official School Fee Structure</h3>
                                <p className="text-[11px] text-emerald-300 font-bold">
                                    {computedFeeStructure.courseName} {computedFeeStructure.academicYearName ? `• ${computedFeeStructure.academicYearName}` : ''}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowFeeStructureModal(false)}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Filters Bar */}
                        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Grade / Class</label>
                                <select
                                    value={fsSelectedCourseId}
                                    onChange={(e) => setFsSelectedCourseId(e.target.value)}
                                    className="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                >
                                    {(fsCourses || []).map((c: any) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Academic Year</label>
                                <select
                                    value={fsSelectedAYId}
                                    onChange={(e) => setFsSelectedAYId(e.target.value)}
                                    className="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                >
                                    {(fsAcademicYears || []).map((ay: any) => (
                                        <option key={ay.id} value={ay.id}>{ay.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Student Category</label>
                                <select
                                    value={fsAudienceMode}
                                    onChange={(e) => setFsAudienceMode(e.target.value as any)}
                                    className="w-full mt-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                                >
                                    <option value="combined">Combined (Day &amp; Boarder)</option>
                                    <option value="day_scholar">Day Scholar Only</option>
                                    <option value="boarder">Boarder Only</option>
                                </select>
                            </div>
                        </div>

                        {/* Breakdown Table */}
                        <div className="p-5 overflow-y-auto flex-1 space-y-5">
                            {loadingFeeStructure ? (
                                <div className="py-12 text-center text-slate-400 flex flex-col items-center gap-2">
                                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                                    <span className="text-xs font-bold uppercase tracking-wider">Loading official fee structure...</span>
                                </div>
                            ) : computedFeeStructure.visibleRows.length === 0 ? (
                                <div className="py-12 text-center text-slate-400 text-xs font-bold">
                                    No fee structure has been published for this Grade/Class and Academic Year yet.
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase text-slate-500">
                                                    <th className="p-3">Fee Item / Votehead</th>
                                                    {fsAudienceMode === 'combined' && <th className="p-3">Applies To</th>}
                                                    {computedFeeStructure.semesters.map((s: any) => (
                                                        <th key={s.id} className="p-3 text-right">{s.name}</th>
                                                    ))}
                                                    <th className="p-3 text-right">Annual</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                                {computedFeeStructure.visibleRows.map((row, idx) => (
                                                    <tr key={`${row.name}-${idx}`}>
                                                        <td className="p-3 font-bold text-slate-800 dark:text-slate-100">{row.name}</td>
                                                        {fsAudienceMode === 'combined' && (
                                                            <td className="p-3">
                                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                                                    row.target === 'boarder' ? 'bg-indigo-100 text-indigo-700' :
                                                                    row.target === 'day_scholar' ? 'bg-teal-100 text-teal-700' :
                                                                    'bg-slate-100 text-slate-600'
                                                                }`}>
                                                                    {row.target === 'boarder' ? 'Boarder' : row.target === 'day_scholar' ? 'Day' : 'All'}
                                                                </span>
                                                            </td>
                                                        )}
                                                        {computedFeeStructure.semesters.map((s: any) => (
                                                            <td key={s.id} className="p-3 text-right font-semibold">
                                                                {(row.termAmounts[s.id] || 0).toLocaleString()}
                                                            </td>
                                                        ))}
                                                        <td className="p-3 text-right font-black text-slate-900 dark:text-white">
                                                            {row.annualTotal.toLocaleString()}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mixed-School Summary Cards */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {(fsAudienceMode === 'combined' || fsAudienceMode === 'day_scholar') && (
                                            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-teal-700 dark:text-teal-300">☀️ Day Scholar Annual Total</p>
                                                <p className="text-xl font-black text-teal-900 dark:text-white mt-1">KES {computedFeeStructure.dayAnnualTotal.toLocaleString()}</p>
                                            </div>
                                        )}
                                        {(fsAudienceMode === 'combined' || fsAudienceMode === 'boarder') && (
                                            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-300">🛏️ Boarder Annual Total</p>
                                                <p className="text-xl font-black text-indigo-900 dark:text-white mt-1">KES {computedFeeStructure.boarderAnnualTotal.toLocaleString()}</p>
                                            </div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowFeeStructureModal(false)}
                                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black uppercase"
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                disabled={downloadingFeeStructure || loadingFeeStructure || computedFeeStructure.visibleRows.length === 0}
                                onClick={handleDownloadParentFeeStructurePdf}
                                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg"
                            >
                                {downloadingFeeStructure ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                <span>{downloadingFeeStructure ? 'Generating PDF...' : 'Download Official PDF'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
