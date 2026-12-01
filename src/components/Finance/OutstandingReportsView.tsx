import React, { useState } from 'react';
import { DocumentTextIcon } from '../icons/DocumentTextIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { naturalClassSort, normalizeClassName, normalizeStreamName, resolveRealStudentAdmNo } from '../../utils/academicUtils';
import { getInvoiceItems } from '../../utils/financeLedgerUtils.ts';

export type OutstandingSubTab =
    | 'balance_slip'
    | 'all_balances'
    | 'transport_balances'
    | 'student_summary'
    | 'class_summary'
    | 'term_summary'
    | 'voteheads_summary'
    | 'votehead_distribution'
    | 'household_balances'
    | 'promissory_commitments';

export interface OutstandingReportsViewProps {
    institution: any;
    students: any[];
    mergedStudents: any[];
    mergedEnrollments: any[];
    mappedInvoices: any[];
    mappedReceipts: any[];
    studentFinanceData: any[];
    invoicePaidAmountMap: Map<string, number>;
    transportInvoices: any[];
    busRoutes: any[];
    themeMode: 'futuristic' | 'classic';
    outstandingSubTab: OutstandingSubTab;
    setOutstandingSubTab: React.Dispatch<React.SetStateAction<OutstandingSubTab>>;
    balClass: string;
    setBalClass: React.Dispatch<React.SetStateAction<string>>;
    availableClassesForBalances: string[];
    availableStreamsForBalances: string[];
    cleanId: (id?: string) => string;
    getStudentAdmNumber: (s: any) => string;
    getStudentClassName: (s: any) => string;
    getStudentStream: (s: any) => string;
    studentClassGroup: (s: any) => string;
    getStudentTransportOpeningBalance: (student: any) => { amount: number; isCredit: boolean; date?: string; notes?: string; routeName?: string };
    exportCSV: (filename: string, headers: string[], rows: (string | number | undefined | null)[][]) => void;
    setPdfPreviewModal: React.Dispatch<React.SetStateAction<any>>;
    reportsSubTab: string;
    setReportsSubTab: React.Dispatch<React.SetStateAction<any>>;
}

export const OutstandingReportsView: React.FC<OutstandingReportsViewProps> = ({
    institution,
    students,
    mergedStudents,
    mergedEnrollments,
    mappedInvoices,
    mappedReceipts,
    studentFinanceData,
    invoicePaidAmountMap,
    transportInvoices,
    busRoutes,
    themeMode,
    outstandingSubTab,
    setOutstandingSubTab,
    balClass,
    setBalClass,
    availableClassesForBalances,
    availableStreamsForBalances,
    cleanId,
    getStudentAdmNumber,
    getStudentClassName,
    getStudentStream,
    studentClassGroup,
    getStudentTransportOpeningBalance,
    exportCSV,
    setPdfPreviewModal,
    reportsSubTab,
    setReportsSubTab,
}) => {
    const [transBalRouteFilter, setTransBalRouteFilter] = useState('ALL');
    const [transBalVehicleFilter, setTransBalVehicleFilter] = useState('ALL');
    const [transBalStatusFilter, setTransBalStatusFilter] = useState<'ALL' | 'outstanding' | 'cleared'>('ALL');
    const [transBalSearch, setTransBalSearch] = useState('');
    const [voteheadDistSearch, setVoteheadDistSearch] = useState('');
    const [voteheadDistClassFilter, setVoteheadDistClassFilter] = useState('All');
    const [voteheadDistPage, setVoteheadDistPage] = useState(1);
    const [voteheadDistRowsPerPage, setVoteheadDistRowsPerPage] = useState<number | 'All'>(25);
    const [slipSearch, setSlipSearch] = useState('');
    const [slipStudentId, setSlipStudentId] = useState('');
    const [balFilter, setBalFilter] = useState('');
    const [balStream, setBalStream] = useState('');
    const [balGraduatedFilter, setBalGraduatedFilter] = useState<'all' | 'active' | 'graduated'>('all');
    const [balCurrentPage, setBalCurrentPage] = useState(1);
    const [balItemsPerPage, setBalItemsPerPage] = useState(25);


    // Derive all voteheads across all invoices
    const allVoteHeads: string[] = Array.from(new Set(
        mappedInvoices.flatMap((inv: any) =>
            getInvoiceItems(inv).map((v: any) => v.name || v.voteHeadName || v.description || 'General')
        )
    ));

    // Per-student votehead breakdown
    const studentVoteData = studentFinanceData.map((s: any) => {
        const invs = mappedInvoices.filter((i: any) => i.studentId === s.id);
        const rcpts = mappedReceipts.filter((r: any) => invs.some((i: any) => i.id === r.invoiceId) || r.studentId === s.id);
        const totalPaid = rcpts.reduce((acc: number, r: any) => acc + (r.amountPaid || 0), 0);
        const voteMap: Record<string, { invoiced: number; paid: number }> = {};
        invs.forEach((inv: any) => {
            getInvoiceItems(inv).forEach((v: any) => {
                const key = v.name || v.voteHeadName || v.description || 'General';
                if (!voteMap[key]) voteMap[key] = { invoiced: 0, paid: 0 };
                voteMap[key].invoiced += v.amount || 0;
            });
        });
        // Distribute payments proportionally
        const totalInv = Object.values(voteMap).reduce((a, v) => a + v.invoiced, 0);
        if (totalInv > 0) {
            Object.keys(voteMap).forEach(k => {
                voteMap[k].paid = Math.min(voteMap[k].invoiced, (voteMap[k].invoiced / totalInv) * totalPaid);
            });
        }
        return { ...s, voteMap };
    });

    // Classes list
    const classes = availableClassesForBalances;

    // Terms
    const terms = Array.from(new Set(
        mappedInvoices.map((i: any) => i.termName || i.term || 'General')
    )).sort();

    // Slip student
    const allStudentsList = mergedStudents.length > 0 ? mergedStudents : (students || []);
    const slipStudent = allStudentsList.find((s: any) => s.id === slipStudentId);
    const slipData = slipStudent ? studentFinanceData.find((s: any) => s.id === slipStudentId) : null;
    const slipStudents = allStudentsList.filter((s: any) => {
        const sFin = studentFinanceData.find((st: any) => st.id === s.id);
        const sAdm = (sFin?.admissionNumber && sFin.admissionNumber !== '—') ? sFin.admissionNumber : (getStudentAdmNumber(s) || s.admissionNumber || '');
        return s.name?.toLowerCase().includes(slipSearch.toLowerCase()) ||
            sAdm.toLowerCase().includes(slipSearch.toLowerCase());
    }).slice(0, 30);

    const TH = (label: string) => <th className="py-3 px-3 font-black text-slate-400 uppercase tracking-widest text-[10px] border-b border-slate-100 dark:border-slate-800 whitespace-nowrap">{label}</th>;
    const TD = ({ children, cls = '' }: any) => <td className={`py-2.5 px-3 text-xs ${cls}`}>{children}</td>;

    return (
        <div className="flex flex-col lg:flex-row gap-6 items-start animate-in fade-in duration-200">
            {/* Vertical Menu Sidebar */}
            <div className="w-full lg:w-72 shrink-0 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800/80 p-4 shadow-xl space-y-3 sticky top-6">
                <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <button
                        onClick={() => setReportsSubTab('collection')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-all border border-indigo-200 dark:border-indigo-800/60 cursor-pointer"
                    >
                        ← Back
                    </button>
                    <span className="text-[9px] font-black uppercase tracking-widest text-rose-500 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1 rounded-full border border-rose-200 dark:border-rose-800/50">
                        Outstanding
                    </span>
                </div>

                <div className="space-y-1">
                    {[
                        { id: 'all_balances', label: 'All Balances', icon: '📋', desc: 'Master fee arrears register' },
                        { id: 'balance_slip', label: 'Fee Balance Slip', icon: '📄', desc: 'Single student statement' },
                        { id: 'transport_balances', label: 'Transport Balances', icon: '🚌', desc: 'Commuter route & fleet fee arrears' },
                        { id: 'household_balances', label: 'Household Balances', icon: '🏡', desc: 'Family aggregated debt' },
                        { id: 'promissory_commitments', label: 'Promissory Commitments', icon: '📊', desc: 'Pledged fee agreements' },
                        { id: 'student_summary', label: 'Student Summary', icon: '👤', desc: 'Individual balance list' },
                        { id: 'class_summary', label: 'Class Summary', icon: '🏫', desc: 'Arrears per class group' },
                        { id: 'term_summary', label: 'Term Summary', icon: '📅', desc: 'Arrears by school term' },
                        { id: 'voteheads_summary', label: 'Voteheads Summary', icon: '🏦', desc: 'Unpaid votehead items' },
                        { id: 'votehead_distribution', label: 'Votehead Distribution', icon: '📊', desc: 'Matrix allocation chart' },
                    ].map(tab => {
                        const isActive = outstandingSubTab === tab.id || (reportsSubTab as string) === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => {
                                    if (tab.id === 'household_balances' || tab.id === 'promissory_commitments') {
                                        setReportsSubTab(tab.id as any);
                                    } else {
                                        setOutstandingSubTab(tab.id as any);
                                    }
                                }}
                                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-all duration-200 cursor-pointer group ${
                                    isActive
                                        ? 'bg-rose-600 text-white shadow-md shadow-rose-600/25 font-black'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                <span className="text-base shrink-0">{tab.icon}</span>
                                <div className="min-w-0 flex-1">
                                    <p className={`text-xs tracking-tight truncate ${isActive ? 'font-black text-white' : 'font-bold'}`}>
                                        {tab.label}
                                    </p>
                                    <p className={`text-[10px] truncate ${isActive ? 'text-rose-100' : 'text-slate-400 dark:text-slate-500'}`}>
                                        {tab.desc}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Right Main Content Area */}
            <div className="flex-1 min-w-0 w-full space-y-4">
                {/* 1. Fee Balance Slip */}
                {outstandingSubTab === 'balance_slip' && (
                <div className="space-y-6">
                    <div className={`p-6 rounded-[2.5rem] border shadow-md ${
                        themeMode === 'futuristic'
                        ? 'bg-slate-950/90 text-white border-rose-500/30 shadow-rose-500/10'
                        : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/60'
                    }`}>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2.5 bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/30">
                                <DocumentTextIcon className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Generate Fee Balance Slip</h3>
                                <p className="text-[10px] font-bold text-slate-400">Search and preview executive fee balance statements for students</p>
                            </div>
                        </div>

                        <div className="flex flex-col md:flex-row gap-4">
                            <input type="text" placeholder="Search student name or admission number..." value={slipSearch} onChange={e => setSlipSearch(e.target.value)} className="flex-1 pl-4 pr-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500" />
                            <select value={slipStudentId} onChange={e => setSlipStudentId(e.target.value)} className="flex-1 py-3 px-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-rose-500 text-xs font-bold text-slate-900 dark:text-white">
                                <option value="">— Select Student —</option>
                                {slipStudents.map((s: any) => {
                                    const sFin = studentFinanceData.find((st: any) => st.id === s.id);
                                    const sAdm = (sFin?.admissionNumber && sFin.admissionNumber !== '—') ? sFin.admissionNumber : (getStudentAdmNumber(s) || s.admissionNumber);
                                    return (<option key={s.id} value={s.id}>{s.name}{sAdm && sAdm !== '—' ? ` (${sAdm})` : ''}{` · ${s.className || studentClassGroup(s)}`}</option>);
                                })}
                            </select>
                            {slipStudentId && (
                                <button 
                                    onClick={() => {
                                        const sAdm = (slipData as any)?.admissionNumber || getStudentAdmNumber(slipStudent) || (slipStudent as any)?.admissionNumber || '—';
                                        setPdfPreviewModal({
                                            title: `OFFICIAL FEE BALANCE STATEMENT`,
                                            subtitle: institution.name,
                                            studentName: slipStudent?.name || 'Student',
                                            admNo: sAdm,
                                            className: (slipStudent as any)?.className || (slipStudent ? studentClassGroup(slipStudent) : '—'),
                                            invoiced: (slipData as any)?.totals?.invoiced || 0,
                                            paid: (slipData as any)?.totals?.paid || 0,
                                            balance: (slipData as any)?.totals?.balance || 0
                                        });
                                    }} 
                                    className="px-6 py-3 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-rose-600/30 active:scale-95 flex items-center justify-center gap-2"
                                >
                                    👥 On-Screen PDF Preview
                                </button>
                            )}
                        </div>
                    </div>

                    {/* A5 Executive Balance Slip */}
                    {slipStudent && slipData && (
                        <div className="mx-auto bg-slate-950 rounded-[2.5rem] border-2 border-rose-500/40 shadow-2xl overflow-hidden relative" style={{ maxWidth: '580px' }}>
                            <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>

                            {/* Slip Header */}
                            <div className="bg-gradient-to-r from-rose-900 via-rose-800 to-red-950 p-8 text-white text-center relative z-10 border-b border-rose-500/30">
                                <p className="text-rose-300 text-[10px] font-black uppercase tracking-[0.4em] mb-1">Official Fee Balance Statement</p>
                                <h3 className="text-2xl font-black text-white">{institution.name}</h3>
                                <p className="text-rose-200 text-[11px] mt-1 font-bold">{new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                            </div>

                            {/* Student Details Grid */}
                            <div className="p-6 border-b border-dashed border-slate-800 relative z-10 bg-slate-900/60">
                                <div className="grid grid-cols-2 gap-4 text-xs">
                                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800"><p className="font-black text-slate-400 uppercase tracking-widest text-[9px]">Student Name</p><p className="font-black text-white text-sm mt-0.5">{slipStudent.name}</p></div>
                                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800"><p className="font-black text-slate-400 uppercase tracking-widest text-[9px]">Adm Number</p><p className="font-mono font-bold text-cyan-400 text-sm mt-0.5">{(slipData as any)?.admissionNumber || getStudentAdmNumber(slipStudent) || (slipStudent as any)?.admissionNumber || '—'}</p></div>
                                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800"><p className="font-black text-slate-400 uppercase tracking-widest text-[9px]">Class & Stream</p><p className="font-black text-white text-sm mt-0.5">{(slipStudent as any).className || studentClassGroup(slipStudent)} {((slipStudent as any).stream) ? `(${ (slipStudent as any).stream })` : ''}</p></div>
                                    <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800"><p className="font-black text-slate-400 uppercase tracking-widest text-[9px]">Status</p><p className="font-black text-amber-400 text-sm mt-0.5">{(slipData as any).totals.balance > 0 ? '⚠️ Outstanding Due' : '✓ Cleared'}</p></div>
                                </div>
                            </div>

                            {/* Balance Breakdown */}
                            <div className="p-6 space-y-3 relative z-10">
                                <div className="flex justify-between items-center text-xs p-3 bg-slate-900/40 rounded-xl border border-slate-800"><span className="font-black text-slate-400 uppercase tracking-widest text-[10px]">Total Fee Invoiced</span><span className="font-black text-white text-sm">KSh {(slipData as any).totals.invoiced.toLocaleString()}</span></div>
                                <div className="flex justify-between items-center text-xs p-3 bg-emerald-950/30 rounded-xl border border-emerald-500/30"><span className="font-black text-emerald-400 uppercase tracking-widest text-[10px]">Total Amount Paid</span><span className="font-black text-emerald-400 text-sm">KSh {(slipData as any).totals.paid.toLocaleString()}</span></div>
                                <div className="flex justify-between items-center text-xs p-4 bg-rose-950/40 rounded-xl border border-rose-500/40 mt-3 shadow-inner"><span className="font-black text-rose-300 uppercase tracking-widest text-[11px]">Outstanding Balance Due</span><span className={`font-black text-xl ${(slipData as any).totals.balance > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>KSh {Math.abs((slipData as any).totals.balance).toLocaleString()}</span></div>
                            </div>

                            <div className="p-4 bg-slate-950 text-center border-t border-slate-800 relative z-10">
                                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Official Computer Generated Fiscal Statement · EduAI Finance Platform</p>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Transport & Logistics Commuter Fee Balances */}
            {outstandingSubTab === 'transport_balances' && (() => {
                // 1. Build distinct route & vehicle lists
                const routeMap = new Map<string, string>();
                (busRoutes || []).forEach((r: any) => {
                    if (r.id) routeMap.set(r.id, r.name || r.id);
                    else if (r.name) routeMap.set(r.name, r.name);
                });
                (transportInvoices || []).forEach((inv: any) => {
                    if (inv.routeId) routeMap.set(inv.routeId, inv.routeName || inv.routeId);
                    else if (inv.routeName) routeMap.set(inv.routeName, inv.routeName);
                });
                const availRoutes = Array.from(routeMap.entries()).map(([id, name]) => ({ id, name }));

                const vehSet = new Set<string>();
                (busRoutes || []).forEach((r: any) => {
                    if (r.bus && typeof r.bus === 'string' && r.bus.trim()) vehSet.add(r.bus.trim());
                });
                (transportInvoices || []).forEach((inv: any) => {
                    const v = inv.vehicle || inv.busPlate || inv.bus;
                    if (v && typeof v === 'string' && v.trim()) vehSet.add(v.trim());
                });
                const availVehicles = Array.from(vehSet).sort();

                // 2. Aggregate TRANSPORT-ONLY balances per commuter (never double-counting opening balances or mixing tuition/boarding fees)
                const commuterMap = new Map<string, any>();
                const commuterKeyByAdm = new Map<string, string>();
                const commuterKeyByName = new Map<string, string>();

                const isTransportOpeningInv = (inv: any) =>
                    inv?.isOpeningBalance === true ||
                    (inv?.period && /opening|b\/f|brought forward/i.test(String(inv.period))) ||
                    (inv?.notes && /opening balance|b\/f|brought forward/i.test(String(inv.notes)));

                (transportInvoices || []).forEach((inv: any) => {
                    const rawSid = String(inv.studentId || inv.student_id || '').trim();
                    const normSid = rawSid ? cleanId(rawSid).toLowerCase() : '';
                    const invAdm = String(inv.admissionNumber || inv.admission_number || '').trim();
                    const invName = String(inv.studentName || inv.student_name || '').trim();
                    const key = normSid || (invAdm ? `adm:${invAdm.toLowerCase()}` : (invName ? `name:${invName.toLowerCase()}` : ''));
                    if (!key) return;

                    const matchedR = (busRoutes || []).find((r: any) => (r.id && r.id === inv.routeId) || (r.name && inv.routeName && r.name.toLowerCase() === inv.routeName.toLowerCase()));
                    const veh = inv.vehicle || inv.busPlate || matchedR?.bus || 'Unassigned Vehicle';
                    const rName = inv.routeName || matchedR?.name || 'Unassigned Route';
                    const rawAmt = Number(inv.finalAmount ?? inv.amount ?? inv.baseAmount ?? 0) || 0;
                    const isCreditOp = isTransportOpeningInv(inv) && ((inv as any).balanceType === 'credit' || rawAmt < 0);
                    const amt = isCreditOp ? 0 : Math.abs(rawAmt);
                    const pd = isCreditOp
                        ? Math.abs(rawAmt)
                        : (Number(inv.paidAmount ?? (inv.status === 'paid' ? amt : 0)) || 0);
                    const isOp = isTransportOpeningInv(inv);

                    if (!commuterMap.has(key)) {
                        commuterMap.set(key, {
                            studentId: rawSid || key,
                            normId: normSid,
                            name: invName || 'Student',
                            admissionNumber: invAdm || '—',
                            className: inv.className || inv.gradeLevel || '',
                            routeId: inv.routeId || '',
                            routeName: rName,
                            vehicle: veh,
                            invoiced: amt,
                            paid: pd,
                            balance: Math.max(0, amt - pd),
                            openingArrears: isOp && !isCreditOp ? amt : 0,
                            hasOpeningBalanceInvoice: isOp
                        });
                        if (invAdm && invAdm !== '—') commuterKeyByAdm.set(invAdm.toLowerCase().replace(/^0+/, ''), key);
                        if (invName) commuterKeyByName.set(invName.toLowerCase(), key);
                    } else {
                        const cur = commuterMap.get(key);
                        cur.invoiced += amt;
                        cur.paid += pd;
                        cur.balance = Math.max(0, cur.invoiced - cur.paid);
                        if (isOp) {
                            cur.hasOpeningBalanceInvoice = true;
                            if (!isCreditOp) cur.openingArrears += amt;
                        }
                        if (veh !== 'Unassigned Vehicle' && cur.vehicle === 'Unassigned Vehicle') cur.vehicle = veh;
                        if (rName !== 'Unassigned Route' && cur.routeName === 'Unassigned Route') cur.routeName = rName;
                        if (!cur.admissionNumber || cur.admissionNumber === '—') cur.admissionNumber = invAdm || '—';
                    }
                });

                // Enrich commuters from mergedStudents (for class, adm, route, and metadata-only transport opening balances)
                (mergedStudents || students || []).forEach((st: any) => {
                    const sId = String(st.id || '').trim();
                    const normSid = sId ? cleanId(sId).toLowerCase() : '';
                    const sAdm = String(getStudentAdmNumber(st) || (st as any).admissionNumber || (st as any).admNo || (st as any).admission_number || '').trim();
                    const normAdm = sAdm && sAdm !== '—' ? sAdm.toLowerCase().replace(/^0+/, '') : '';
                    const sName = String(st.name || '').trim();
                    const sCls = getStudentClassName(st) || st.className || studentClassGroup(st) || '';
                    const sRouteId = st.assignedRouteId || (st as any).assigned_route_id || st.metadata?.transportRouteId || st.transportRouteId || (st as any).routeId || '';
                    const matchedR = (busRoutes || []).find((r: any) => (r.id && r.id === sRouteId) || (r.name && st.metadata?.routeName && r.name.toLowerCase() === st.metadata.routeName.toLowerCase()));
                    const veh = matchedR?.bus || st.metadata?.vehicle || 'Unassigned Vehicle';
                    const rName = matchedR?.name || st.metadata?.routeName || 'Unassigned Route';

                    const existingKey = (normSid && commuterMap.has(normSid))
                        ? normSid
                        : (normAdm && commuterKeyByAdm.has(normAdm))
                            ? commuterKeyByAdm.get(normAdm)!
                            : (sName && commuterKeyByName.has(sName.toLowerCase()))
                                ? commuterKeyByName.get(sName.toLowerCase())!
                                : null;

                    if (existingKey) {
                        const cur = commuterMap.get(existingKey);
                        if (!cur.className && sCls) cur.className = sCls;
                        if ((!cur.admissionNumber || cur.admissionNumber === '—') && sAdm) cur.admissionNumber = sAdm;
                        if (cur.routeName === 'Unassigned Route' && rName !== 'Unassigned Route') cur.routeName = rName;
                        if (cur.vehicle === 'Unassigned Vehicle' && veh !== 'Unassigned Vehicle') cur.vehicle = veh;
                        // Only add metadata transport opening balance if NOT already present as an Opening Balance invoice in transportInvoices (prevents 2x double-counting!)
                        if (!cur.hasOpeningBalanceInvoice) {
                            const opBal = getStudentTransportOpeningBalance(st);
                            const opAmt = opBal?.amount || 0;
                            const opIsCredit = opBal?.isCredit || false;
                            if (opAmt > 0) {
                                if (opIsCredit) {
                                    cur.paid += opAmt;
                                } else {
                                    cur.openingArrears += opAmt;
                                    cur.invoiced += opAmt;
                                }
                                cur.balance = Math.max(0, cur.invoiced - cur.paid);
                            }
                        }
                    } else {
                        const opBal = getStudentTransportOpeningBalance(st);
                        const opAmt = opBal?.amount || 0;
                        const opIsCredit = opBal?.isCredit || false;
                        if (sRouteId || opAmt > 0) {
                            const invAmt = opIsCredit ? 0 : opAmt;
                            const pdAmt = opIsCredit ? opAmt : 0;
                            const newKey = normSid || (normAdm ? `adm:${normAdm}` : `name:${sName.toLowerCase()}`);
                            commuterMap.set(newKey, {
                                studentId: sId,
                                normId: normSid,
                                name: sName || 'Student',
                                admissionNumber: sAdm || '—',
                                className: sCls,
                                routeId: sRouteId,
                                routeName: opBal?.routeName || rName,
                                vehicle: veh,
                                invoiced: invAmt,
                                paid: pdAmt,
                                balance: Math.max(0, invAmt - pdAmt),
                                openingArrears: opIsCredit ? 0 : opAmt,
                                hasOpeningBalanceInvoice: false
                            });
                            if (normAdm) commuterKeyByAdm.set(normAdm, newKey);
                            if (sName) commuterKeyByName.set(sName.toLowerCase(), newKey);
                        }
                    }
                });

                // 2b. Deduct transport-only payments recorded in Finance Receipts (mappedReceipts)
                const transportReceiptPaidByKey = new Map<string, number>();
                const isTransportLabel = (txt: any) => /transport|bus\s*fee|commut|shuttle/i.test(String(txt || ''));
                (mappedReceipts || []).forEach((r: any) => {
                    if (!r || String(r.status || '').toLowerCase() === 'cancelled' || String(r.status || '').toLowerCase() === 'reversed') return;
                    const rSid = String(r.studentId || r.student_id || '').trim();
                    const rNormSid = rSid ? cleanId(rSid).toLowerCase() : '';
                    const rAdm = String(r.admissionNumber || r.admission_number || '').trim().toLowerCase().replace(/^0+/, '');
                    const rName = String(r.studentName || r.student_name || '').trim().toLowerCase();

                    const matchKey = (rNormSid && commuterMap.has(rNormSid))
                        ? rNormSid
                        : (rAdm && commuterKeyByAdm.has(rAdm))
                            ? commuterKeyByAdm.get(rAdm)!
                            : (rName && commuterKeyByName.has(rName))
                                ? commuterKeyByName.get(rName)!
                                : null;
                    if (!matchKey) return;

                    // Extract ONLY the transport portion of the receipt
                    let transportPortion = 0;
                    const allocs = Array.isArray(r.allocations) ? r.allocations
                        : (Array.isArray(r.voteheadAllocations) ? r.voteheadAllocations
                        : (Array.isArray(r.items) ? r.items : []));
                    if (allocs.length > 0) {
                        allocs.forEach((a: any) => {
                            if (isTransportLabel(a?.name || a?.votehead || a?.voteHead || a?.description || a?.category)) {
                                transportPortion += Number(a?.amount ?? a?.paid ?? a?.allocatedAmount ?? 0) || 0;
                            }
                        });
                    } else if (
                        r.metadata?.isTransport === true ||
                        r.isTransport === true ||
                        isTransportLabel(r.paidFor || r.paid_for || r.description || r.voteHead || r.vote_head || r.category || r.metadata?.paidFor || r.metadata?.category)
                    ) {
                        transportPortion = Number(r.amountPaid ?? r.amount_paid ?? r.amount ?? 0) || 0;
                    }

                    if (transportPortion > 0) {
                        transportReceiptPaidByKey.set(matchKey, (transportReceiptPaidByKey.get(matchKey) || 0) + transportPortion);
                    }
                });

                commuterMap.forEach((cur, key) => {
                    const receiptPaid = transportReceiptPaidByKey.get(key) || 0;
                    if (receiptPaid > cur.paid) {
                        cur.paid = receiptPaid;
                    }
                    cur.balance = Math.max(0, cur.invoiced - cur.paid);
                });

                const allCommuters = Array.from(commuterMap.values());

                // 3. Filter
                const filteredTrans = allCommuters.filter(s => {
                    const matchesRoute = transBalRouteFilter === 'ALL' || s.routeId === transBalRouteFilter || s.routeName === transBalRouteFilter;
                    const matchesVehicle = transBalVehicleFilter === 'ALL' || s.vehicle.toLowerCase().trim() === transBalVehicleFilter.toLowerCase().trim();
                    const matchesStatus = transBalStatusFilter === 'ALL' || (transBalStatusFilter === 'outstanding' ? s.balance > 0 : s.balance <= 0);
                    const q = transBalSearch.toLowerCase().trim();
                    const matchesSearch = !q ||
                        s.name.toLowerCase().includes(q) ||
                        s.admissionNumber.toLowerCase().includes(q) ||
                        s.routeName.toLowerCase().includes(q) ||
                        s.vehicle.toLowerCase().includes(q) ||
                        s.className.toLowerCase().includes(q);
                    return matchesRoute && matchesVehicle && matchesStatus && matchesSearch;
                }).sort((a, b) => b.balance - a.balance);

                const totInvoiced = filteredTrans.reduce((sum, s) => sum + s.invoiced, 0);
                const totPaid = filteredTrans.reduce((sum, s) => sum + s.paid, 0);
                const totBalance = filteredTrans.reduce((sum, s) => sum + s.balance, 0);

                return (
                    <div className="p-6 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl space-y-6">
                        {/* Header & Controls */}
                        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xl">🚌</span>
                                    <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">
                                        Transport & Logistics Commuter Balances
                                    </h3>
                                </div>
                                <p className="text-[10px] font-bold mt-0.5 text-slate-500 dark:text-slate-400">
                                    {filteredTrans.length} commuters · Route & vehicle arrears register with on-screen PDF preview
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `TRANSPORT & LOGISTICS COMMUTER FEE BALANCES REPORT`,
                                            subtitle: `${institution.name} — Vehicle: ${transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'All Vehicles'} | Route: ${transBalRouteFilter !== 'ALL' ? (availRoutes.find(r => r.id === transBalRouteFilter)?.name || transBalRouteFilter) : 'All Routes'}`,
                                            studentName: `Batch Commuter Register (${transBalRouteFilter !== 'ALL' ? transBalRouteFilter : 'All Routes'})`,
                                            admNo: `VEHICLE: ${transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'ALL'} (${filteredTrans.length} Commuters)`,
                                            className: transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'Fleet Fleet',
                                            invoiced: totInvoiced,
                                            paid: totPaid,
                                            balance: totBalance,
                                            items: filteredTrans.map(s => ({
                                                name: s.name,
                                                adm: s.admissionNumber || '—',
                                                cls: `${s.className || '—'} [${s.vehicle}]`,
                                                arrears: s.openingArrears || 0,
                                                inv: s.invoiced,
                                                pd: s.paid,
                                                bal: s.balance
                                            }))
                                        });
                                    }}
                                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-indigo-600/20 active:scale-95 flex items-center gap-1.5 shrink-0"
                                >
                                    👥 On-Screen PDF Preview
                                </button>

                                <button
                                    type="button"
                                    onClick={() => exportCSV('transport_commuter_balances', ['#', 'Student Name', 'Admission No', 'Class', 'Route', 'Vehicle / Bus', 'Invoiced (KES)', 'Paid (KES)', 'Balance Due (KES)', 'Status'], filteredTrans.map((s, i) => [
                                        i + 1,
                                        s.name,
                                        s.admissionNumber || '—',
                                        s.className || '—',
                                        s.routeName || '—',
                                        s.vehicle || '—',
                                        s.invoiced,
                                        s.paid,
                                        s.balance,
                                        s.balance > 0 ? 'Outstanding' : 'Cleared'
                                    ]))}
                                    className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95 flex items-center gap-1.5 shrink-0"
                                >
                                    📥 CSV Export
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `TRANSPORT & LOGISTICS COMMUTER FEE BALANCES REPORT`,
                                            subtitle: `${institution.name} — Vehicle: ${transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'All Vehicles'} | Route: ${transBalRouteFilter !== 'ALL' ? transBalRouteFilter : 'All Routes'}`,
                                            studentName: `Batch Commuter Register (${transBalRouteFilter !== 'ALL' ? transBalRouteFilter : 'All Routes'})`,
                                            admNo: `VEHICLE: ${transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'ALL'} (${filteredTrans.length} Commuters)`,
                                            className: transBalVehicleFilter !== 'ALL' ? transBalVehicleFilter : 'Fleet Fleet',
                                            invoiced: totInvoiced,
                                            paid: totPaid,
                                            balance: totBalance,
                                            items: filteredTrans.map(s => ({
                                                name: s.name,
                                                adm: s.admissionNumber || '—',
                                                cls: `${s.className || '—'} [${s.vehicle}]`,
                                                arrears: s.openingArrears || 0,
                                                inv: s.invoiced,
                                                pd: s.paid,
                                                bal: s.balance
                                            }))
                                        });
                                        setTimeout(() => window.print(), 350);
                                    }}
                                    className="px-3.5 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-slate-700/20 active:scale-95 flex items-center gap-1.5 shrink-0"
                                >
                                    🖨️ Print Report
                                </button>
                            </div>
                        </div>

                        {/* Filter Row: Route, Vehicle, Status, Search */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200 dark:border-slate-800">
                            <div>
                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                                    🚌 Filter Per Route
                                </label>
                                <select
                                    value={transBalRouteFilter}
                                    onChange={e => setTransBalRouteFilter(e.target.value)}
                                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                                >
                                    <option value="ALL">All Routes ({availRoutes.length})</option>
                                    {availRoutes.map(r => (
                                        <option key={r.id} value={r.id}>🚌 {r.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                                    🚐 Filter Per Vehicle
                                </label>
                                <select
                                    value={transBalVehicleFilter}
                                    onChange={e => setTransBalVehicleFilter(e.target.value)}
                                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                                >
                                    <option value="ALL">All Vehicles ({availVehicles.length})</option>
                                    {availVehicles.map(v => (
                                        <option key={v} value={v}>🚐 {v}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                                    💳 Balance Status
                                </label>
                                <select
                                    value={transBalStatusFilter}
                                    onChange={e => setTransBalStatusFilter(e.target.value as any)}
                                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
                                >
                                    <option value="ALL">All Commuters</option>
                                    <option value="outstanding">Outstanding Arrears Only</option>
                                    <option value="cleared">Cleared Balances Only</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                                    🔍 Search Commuter
                                </label>
                                <input
                                    type="text"
                                    placeholder="Student name, Adm No, class..."
                                    value={transBalSearch}
                                    onChange={e => setTransBalSearch(e.target.value)}
                                    className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-rose-500"
                                />
                            </div>
                        </div>

                        {/* KPI Stats Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Enrolled Commuters</p>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{filteredTrans.length}</p>
                            </div>
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Total Transport Invoiced</p>
                                <p className="text-xl font-black text-slate-900 dark:text-white mt-1">KES {totInvoiced.toLocaleString()}</p>
                            </div>
                            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                                <p className="text-[9px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Total Collected</p>
                                <p className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">KES {totPaid.toLocaleString()}</p>
                            </div>
                            <div className="p-4 bg-rose-50 dark:bg-rose-950/50 rounded-2xl border border-rose-200 dark:border-rose-800 shadow-sm">
                                <p className="text-[9px] font-black uppercase tracking-widest text-rose-500">Total Outstanding Balance</p>
                                <p className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1">KES {totBalance.toLocaleString()}</p>
                            </div>
                        </div>

                        {/* Commuter Balances Table */}
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-[9px] font-black uppercase tracking-widest text-slate-400">
                                        <th className="p-4">#</th>
                                        <th className="p-4">Student Details</th>
                                        <th className="p-4">Class</th>
                                        <th className="p-4">Assigned Route</th>
                                        <th className="p-4">Vehicle / Fleet</th>
                                        <th className="p-4 text-right">Invoiced (KES)</th>
                                        <th className="p-4 text-right">Paid (KES)</th>
                                        <th className="p-4 text-right">Balance Due (KES)</th>
                                        <th className="p-4 text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-bold">
                                    {filteredTrans.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="p-12 text-center text-slate-400 font-bold">
                                                No commuter records match the route, vehicle, or status filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredTrans.map((s, idx) => (
                                            <tr key={s.studentId || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="p-4 font-mono text-slate-400 text-[10px]">{idx + 1}</td>
                                                <td className="p-4">
                                                    <p className="font-black text-slate-900 dark:text-white uppercase">{s.name}</p>
                                                    <p className="font-mono text-[10px] text-slate-400">{s.admissionNumber}</p>
                                                </td>
                                                <td className="p-4 text-slate-600 dark:text-slate-300">{s.className || '—'}</td>
                                                <td className="p-4">
                                                    <p className="text-slate-800 dark:text-slate-200">{s.routeName}</p>
                                                </td>
                                                <td className="p-4">
                                                    <span className="px-2 py-0.5 rounded-md font-mono text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold">
                                                        🚐 {s.vehicle}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-right font-mono text-slate-900 dark:text-white">{s.invoiced.toLocaleString()}</td>
                                                <td className="p-4 text-right font-mono text-emerald-600 dark:text-emerald-400">{s.paid.toLocaleString()}</td>
                                                <td className="p-4 text-right font-mono font-black text-rose-600 dark:text-rose-400">
                                                    {s.balance.toLocaleString()}
                                                </td>
                                                <td className="p-4 text-center">
                                                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase ${
                                                        s.balance <= 0
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                                    }`}>
                                                        {s.balance <= 0 ? '✓ Cleared' : '⚠️ Outstanding'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })()}

            {/* 2. All Balances */}
            {outstandingSubTab === 'all_balances' && (() => {
                const classes = availableClassesForBalances;
                const streams = availableStreamsForBalances;
                
                const filteredList = studentFinanceData
                    .filter((s: any) => s.totals.balance > 0)
                    .filter((s: any) => {
                        if (balGraduatedFilter === 'graduated') return s.isGraduated === true;
                        if (balGraduatedFilter === 'active') return s.isGraduated !== true;
                        return true;
                    })
                    .filter((s: any) => !balFilter || s.name?.toLowerCase().includes(balFilter.toLowerCase()) || (s.admissionNumber || '').toLowerCase().includes(balFilter.toLowerCase()))
                    .filter((s: any) => !balClass || normalizeClassName(s.className || studentClassGroup(s)).toLowerCase() === normalizeClassName(balClass).toLowerCase())
                    .filter((s: any) => !balStream || normalizeStreamName((s as any).stream || getStudentStream(s)).toLowerCase() === normalizeStreamName(balStream).toLowerCase())
                    .sort((a: any, b: any) => b.totals.balance - a.totals.balance);

                const totalItems = filteredList.length;
                const totalPages = Math.max(1, Math.ceil(totalItems / balItemsPerPage));
                const currentPage = Math.min(balCurrentPage, totalPages);
                const startIndex = (currentPage - 1) * balItemsPerPage;
                const paginatedList = filteredList.slice(startIndex, startIndex + balItemsPerPage);

                return (
                    <div className="p-6 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
                        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 mb-6">
                            <div>
                                <h3 className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">All Outstanding Fee Balances</h3>
                                <p className="text-[10px] font-bold mt-0.5 text-slate-500 dark:text-slate-400">{totalItems} students with active fee arrears</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 max-w-full">
                                <input
                                    type="text"
                                    placeholder="Filter student/adm..."
                                    value={balFilter}
                                    onChange={e => {
                                        setBalFilter(e.target.value);
                                        setBalCurrentPage(1);
                                    }}
                                    className="px-3.5 py-2 rounded-xl outline-none text-xs font-bold transition-all bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-rose-500"
                                />
                                <select
                                    value={balClass}
                                    onChange={e => {
                                        setBalClass(e.target.value);
                                        setBalCurrentPage(1);
                                    }}
                                    className="px-3.5 py-2 rounded-xl outline-none text-xs font-bold cursor-pointer transition-all bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                                >
                                    <option value="">All Classes</option>
                                    {classes.map((c: any) => <option key={c} value={c}>{c}</option>)}
                                </select>
                                {/* Stream Filter */}
                                <select
                                    value={balStream}
                                    onChange={e => {
                                        setBalStream(e.target.value);
                                        setBalCurrentPage(1);
                                    }}
                                    className="px-3.5 py-2 rounded-xl outline-none text-xs font-bold cursor-pointer transition-all bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                                >
                                    <option value="">All Streams</option>
                                    {streams.map((st: string) => <option key={st} value={st}>{st}</option>)}
                                </select>
                                {/* Graduation / Alumni Filter */}
                                <select
                                    value={balGraduatedFilter}
                                    onChange={e => {
                                        setBalGraduatedFilter(e.target.value as any);
                                        setBalCurrentPage(1);
                                    }}
                                    className={`px-3.5 py-2 rounded-xl outline-none text-xs font-black cursor-pointer transition-all ${
                                        balGraduatedFilter === 'graduated'
                                            ? 'bg-purple-100 dark:bg-purple-950 text-purple-900 dark:text-purple-200 border border-purple-300 dark:border-purple-600'
                                            : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500'
                                    }`}
                                    title="Filter active students vs graduated alumni"
                                >
                                    <option value="all">🎓 All (Active & Alumni)</option>
                                    <option value="graduated">🎓 Graduated Only</option>
                                    <option value="active">🟢 Active Students Only</option>
                                </select>
                                <select
                                    value={balItemsPerPage}
                                    onChange={e => {
                                        setBalItemsPerPage(Number(e.target.value));
                                        setBalCurrentPage(1);
                                    }}
                                    className="px-3.5 py-2 rounded-xl outline-none text-xs font-bold cursor-pointer transition-all bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                                >
                                    <option value={10}>10 / page</option>
                                    <option value={25}>25 / page</option>
                                    <option value={50}>50 / page</option>
                                    <option value={100}>100 / page</option>
                                    <option value={100000}>All ({totalItems})</option>
                                </select>
                                <button
                                    onClick={() => exportCSV('all_outstanding_balances', ['#', 'Student Name', 'Admission No', 'Class', 'Arrears / Prepayment', 'Total Invoiced', 'Total Paid', 'Balance Owed'], filteredList.map((s, i) => [i + 1, s.name, (s.admissionNumber && s.admissionNumber !== '—') ? s.admissionNumber : (resolveRealStudentAdmNo(s, undefined, mergedEnrollments) || '—'), s.className || studentClassGroup(s), s.totals.openingBalance || 0, s.totals.invoiced, s.totals.paid, s.totals.balance]))}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                >
                                    📥 CSV Export
                                </button>
                                <button
                                    onClick={() => setPdfPreviewModal({
                                        title: `ALL OUTSTANDING FEE BALANCES REPORT`,
                                        subtitle: `${institution.name} — ${filteredList.length} Students`,
                                        studentName: `Batch Summary (${balClass || 'All Classes'})`,
                                        admNo: `COUNT: ${filteredList.length}`,
                                        className: balClass || 'All Classes',
                                        invoiced: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.invoiced || 0), 0),
                                        paid: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.paid || 0), 0),
                                        balance: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.balance || 0), 0),
                                        items: filteredList.map((s: any) => ({
                                            name: s.name,
                                            adm: (s.admissionNumber && s.admissionNumber !== '—') ? s.admissionNumber : (resolveRealStudentAdmNo(s, undefined, mergedEnrollments) || '—'),
                                            cls: s.className || studentClassGroup(s),
                                            arrears: s.totals?.openingBalance || 0,
                                            inv: s.totals.invoiced,
                                            pd: s.totals.paid,
                                            bal: s.totals.balance
                                        }))
                                    })}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-indigo-600/20 active:scale-95 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                >
                                    👥 On-Screen PDF Preview
                                </button>
                                <button
                                    onClick={() => {
                                        setPdfPreviewModal({
                                            title: `ALL OUTSTANDING FEE BALANCES REPORT`,
                                            subtitle: `${institution.name} — ${filteredList.length} Students`,
                                            studentName: `Batch Summary (${balClass || 'All Classes'})`,
                                            admNo: `COUNT: ${filteredList.length}`,
                                            className: balClass || 'All Classes',
                                            invoiced: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.invoiced || 0), 0),
                                            paid: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.paid || 0), 0),
                                            balance: filteredList.reduce((acc: number, s: any) => acc + (s.totals?.balance || 0), 0),
                                            items: filteredList.map((s: any) => ({
                                                name: s.name,
                                                adm: (s.admissionNumber && s.admissionNumber !== '—') ? s.admissionNumber : (resolveRealStudentAdmNo(s, undefined, mergedEnrollments) || '—'),
                                                cls: s.className || studentClassGroup(s),
                                                arrears: s.totals?.openingBalance || 0,
                                                inv: s.totals.invoiced,
                                                pd: s.totals.paid,
                                                bal: s.totals.balance
                                            }))
                                        });
                                        setTimeout(() => window.print(), 350);
                                    }}
                                    className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer shadow-md shadow-slate-700/20 active:scale-95 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                >
                                    🖨️ Print Report
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                            <table className="w-full text-left">
                                <thead><tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">{['#', 'Student', 'Adm No.', 'Class', 'Arrears / Prepay', 'Invoiced', 'Paid', 'Balance Owed'].map(h => TH(h))}</tr></thead>
                                <tbody>
                                    {paginatedList.map((s: any, idx: number) => {
                                        const itemIndex = startIndex + idx + 1;
                                        return (
                                            <tr key={idx} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                                <TD cls="text-slate-400 font-bold">{itemIndex}</TD>
                                                <TD cls="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900 dark:text-white">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span>{String(s.name || '').replace(/\\r\\n|\\n|\\r/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()}</span>
                                                        {s.isGraduated && (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800/60 rounded-lg text-[9px] font-black uppercase tracking-wider shrink-0 shadow-xs">
                                                                🎓 Graduated
                                                            </span>
                                                        )}
                                                    </div>
                                                </TD>
                                                <TD cls="font-mono font-bold text-slate-700 dark:text-slate-300">
                                                    {(() => {
                                                        const displayAdm = (s.admissionNumber && s.admissionNumber !== '—')
                                                            ? s.admissionNumber
                                                            : (resolveRealStudentAdmNo(s, undefined, mergedEnrollments) || '—');
                                                        return displayAdm && displayAdm !== '—' ? (
                                                            <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                                                                {displayAdm}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400 font-normal">—</span>
                                                        );
                                                    })()}
                                                </TD>
                                                <TD cls="font-bold text-slate-600 dark:text-slate-300">{s.className || studentClassGroup(s)}</TD>
                                                <TD cls="font-bold text-right text-slate-700 dark:text-slate-300">
                                                    {(s.totals?.openingBalance || 0) > 0 ? (
                                                        <span className="text-amber-600 dark:text-amber-400 font-black">KSh {(s.totals.openingBalance).toLocaleString()}</span>
                                                    ) : (s.totals?.openingBalance || 0) < 0 ? (
                                                        <span className="text-emerald-600 dark:text-emerald-400 font-black">-KSh {Math.abs(s.totals.openingBalance).toLocaleString()}</span>
                                                    ) : (
                                                        <span className="text-slate-400 font-normal">—</span>
                                                    )}
                                                </TD>
                                                <TD cls="font-black text-slate-700 dark:text-slate-200">KSh {s.totals.invoiced.toLocaleString()}</TD>
                                                <TD cls="font-black text-emerald-600 dark:text-emerald-400">KSh {s.totals.paid.toLocaleString()}</TD>
                                                <TD cls="font-black text-rose-600 dark:text-rose-400">
                                                    <span className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 rounded-lg inline-block font-black">
                                                        KSh {s.totals.balance.toLocaleString()}
                                                    </span>
                                                </TD>
                                            </tr>
                                        );
                                    })}
                                    {paginatedList.length === 0 && (
                                        <tr><td colSpan={8} className="py-8 text-center text-slate-400 font-medium text-xs">No outstanding balances found matching filter criteria.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Footer */}
                        {totalPages > 1 && (
                            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6 mt-4 border-t border-slate-100 dark:border-slate-800/60">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    Showing {totalItems > 0 ? startIndex + 1 : 0} to {Math.min(totalItems, startIndex + balItemsPerPage)} of {totalItems} Students
                                </p>
                                <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-1">
                                    <button
                                        disabled={currentPage === 1}
                                        onClick={() => setBalCurrentPage(p => Math.max(1, p - 1))}
                                        className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-40 transition-all hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                        ← Previous
                                    </button>
                                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                                        .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                                        .map((p, idx, array) => {
                                            const prevPage = array[idx - 1];
                                            const showEllipsis = prevPage && p - prevPage > 1;
                                            return (
                                                <React.Fragment key={p}>
                                                    {showEllipsis && <span className="px-1 text-slate-400 text-xs font-bold">...</span>}
                                                    <button
                                                        onClick={() => setBalCurrentPage(p)}
                                                        className={`w-8 h-8 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                                                            currentPage === p
                                                                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                                                                : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                                        }`}
                                                    >
                                                        {p}
                                                    </button>
                                                </React.Fragment>
                                            );
                                        })}
                                    <button
                                        disabled={currentPage === totalPages}
                                        onClick={() => setBalCurrentPage(p => Math.min(totalPages, p + 1))}
                                        className="px-3 py-1.5 border border-slate-200 dark:border-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider disabled:opacity-40 transition-all hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                        Next →
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* 3. Student Summary — invoiced/paid/balance per votehead */}
            {outstandingSubTab === 'student_summary' && (() => {
                const filteredVoteData = studentVoteData.filter((s: any) => s.totals.balance > 0);
                return (
                    <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 bg-white dark:bg-slate-900">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-4">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Student Summary by Votehead</h3>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Amount invoiced and received per votehead per student across classes</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => {
                                        const headers = ['Student Name', 'Admission No', 'Class', ...allVoteHeads, 'Total Invoiced', 'Total Paid', 'Balance'];
                                        const rows = filteredVoteData.map((s: any) => [
                                            s.name,
                                            s.admissionNumber,
                                            s.className || studentClassGroup(s),
                                            ...allVoteHeads.map(v => s.voteMap[v] ? `${s.voteMap[v].invoiced}/${Math.round(s.voteMap[v].paid)}/${Math.round(s.voteMap[v].invoiced - s.voteMap[v].paid)}` : '0/0/0'),
                                            s.totals.invoiced,
                                            s.totals.paid,
                                            s.totals.balance
                                        ]);
                                        exportCSV('student_summary_by_votehead', headers, rows);
                                    }}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                                >
                                    📥 CSV
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                                >
                                    🖨️ Print
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left">
                                <thead><tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                                    {TH('Student')}
                                    {TH('Adm No.')}
                                    {TH('Class')}
                                    {allVoteHeads.map(v => TH(v))}
                                    {TH('Total Inv.')}
                                    {TH('Total Paid')}
                                    {TH('Balance')}
                                </tr></thead>
                                <tbody>
                                    {filteredVoteData.map((s: any, i: number) => (
                                        <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <TD cls="font-bold whitespace-nowrap text-slate-900 dark:text-white">{s.name}</TD>
                                            <TD cls="text-slate-600 dark:text-slate-400 font-mono font-bold">{s.admissionNumber}</TD>
                                            <TD cls="font-bold text-slate-600 dark:text-slate-300">{s.className || studentClassGroup(s)}</TD>
                                            {allVoteHeads.map(v => (
                                                <TD key={v} cls="text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                    {s.voteMap[v] ? (
                                                        <div>
                                                            <div className="font-black text-slate-800 dark:text-slate-200">{s.voteMap[v].invoiced.toLocaleString()}</div>
                                                            <div className="text-emerald-600 dark:text-emerald-400 font-bold">{Math.round(s.voteMap[v].paid).toLocaleString()}</div>
                                                            <div className="text-rose-600 dark:text-rose-400 text-[10px] font-bold">{Math.round(s.voteMap[v].invoiced - s.voteMap[v].paid).toLocaleString()}</div>
                                                        </div>
                                                    ) : <span className="text-slate-400">—</span>}
                                                </TD>
                                            ))}
                                            <TD cls="font-black text-slate-800 dark:text-slate-200">KSh {s.totals.invoiced.toLocaleString()}</TD>
                                            <TD cls="font-black text-emerald-600 dark:text-emerald-400">KSh {s.totals.paid.toLocaleString()}</TD>
                                            <TD cls="font-black text-rose-600 dark:text-rose-400">KSh {s.totals.balance.toLocaleString()}</TD>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="text-[9px] text-slate-400 mt-2 font-medium">Each votehead cell shows: Invoiced / Paid / Balance. Paid amounts are distributed proportionally.</p>
                    </div>
                );
            })()}

            {/* 4. Class Summary */}
            {outstandingSubTab === 'class_summary' && (() => {
                const classSummary = classes.map((cls: string) => {
                    const students = studentFinanceData.filter((s: any) => normalizeClassName(s.className || studentClassGroup(s)).toLowerCase() === normalizeClassName(cls).toLowerCase());
                    return {
                        cls,
                        count: students.length,
                        invoiced: students.reduce((a: number, s: any) => a + s.totals.invoiced, 0),
                        paid: students.reduce((a: number, s: any) => a + s.totals.paid, 0),
                        balance: students.reduce((a: number, s: any) => a + s.totals.balance, 0),
                    };
                }).filter((r: any) => r.invoiced > 0);
                const totals = classSummary.reduce((a: any, r: any) => ({ invoiced: a.invoiced + r.invoiced, paid: a.paid + r.paid, balance: a.balance + r.balance }), { invoiced: 0, paid: 0, balance: 0 });
                return (
                    <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 bg-white dark:bg-slate-900">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-4">
                            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Class Summary</h3>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => exportCSV('class_summary_report', ['Class', 'Students Count', 'Total Invoiced', 'Total Paid', 'Outstanding Balance', 'Collection Rate %'], classSummary.map((r: any) => [r.cls, r.count, r.invoiced, r.paid, r.balance, r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(1) : '0']))}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0"
                                >
                                    📥 CSV
                                </button>
                                <button onClick={() => window.print()} className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0">
                                    🖨️ Print
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left">
                                <thead><tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">{['Class', 'Students', 'Total Invoiced', 'Total Paid', 'Outstanding', 'Collection %'].map(h => TH(h))}</tr></thead>
                                <tbody>
                                    {classSummary.map((r: any, i: number) => (
                                        <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <TD cls="font-black text-slate-900 dark:text-white">{r.cls}</TD>
                                            <TD cls="text-slate-500 font-bold">{r.count}</TD>
                                            <TD cls="font-black text-slate-700 dark:text-slate-200">KSh {r.invoiced.toLocaleString()}</TD>
                                            <TD cls="font-black text-emerald-600 dark:text-emerald-400">KSh {r.paid.toLocaleString()}</TD>
                                            <TD cls="font-black text-rose-600 dark:text-rose-400">KSh {r.balance.toLocaleString()}</TD>
                                            <TD cls="">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-1.5"><div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${r.invoiced > 0 ? Math.min(100, (r.paid / r.invoiced) * 100) : 0}%` }} /></div>
                                                    <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">{r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(0) : 0}%</span>
                                                </div>
                                            </TD>
                                        </tr>
                                    ))}
                                    <tr className="border-t-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 font-black">
                                        <TD cls="text-slate-900 dark:text-white text-[10px] uppercase tracking-widest">TOTAL</TD>
                                        <TD cls="text-slate-900 dark:text-white">{classSummary.reduce((a: number, r: any) => a + r.count, 0)}</TD>
                                        <TD cls="text-slate-900 dark:text-white">KSh {totals.invoiced.toLocaleString()}</TD>
                                        <TD cls="text-emerald-600 dark:text-emerald-400">KSh {totals.paid.toLocaleString()}</TD>
                                        <TD cls="text-rose-600 dark:text-rose-400">KSh {totals.balance.toLocaleString()}</TD>
                                        <TD cls="text-slate-700 dark:text-slate-300">{totals.invoiced > 0 ? ((totals.paid / totals.invoiced) * 100).toFixed(1) : 0}%</TD>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })()}

            {/* 5. Term Summary Balances */}
            {outstandingSubTab === 'term_summary' && (() => {
                const termSummary = terms.map((term: string) => {
                    const invs = mappedInvoices.filter((i: any) => (i.termName || i.term || 'General') === term);
                    const invoiced = invs.reduce((a: number, i: any) => a + (i.totalAmount || 0), 0);
                    const invIds = new Set(invs.map((i: any) => i.id));
                    const paid = mappedReceipts.filter((r: any) => invIds.has(r.invoiceId)).reduce((a: number, r: any) => a + (r.amountPaid || 0), 0);
                    return { term, invoiced, paid, balance: invoiced - paid, count: invs.length };
                }).filter(r => r.invoiced > 0);
                return (
                    <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 bg-white dark:bg-slate-900">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-4">
                            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Term Summary Balances</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={() => exportCSV('term_summary_balances', ['Term', 'Invoices Count', 'Total Invoiced', 'Total Paid', 'Outstanding', 'Collection %'], termSummary.map(r => [r.term, r.count, r.invoiced, r.paid, r.balance, r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(1) : '0']))} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0">📥 CSV</button>
                                <button onClick={() => window.print()} className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0">🖨️ Print</button>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left">
                                <thead><tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">{['Term', 'Invoices', 'Total Invoiced', 'Total Paid', 'Outstanding', 'Collection %'].map(h => TH(h))}</tr></thead>
                                <tbody>
                                    {termSummary.map((r, i) => (
                                        <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <TD cls="font-black text-slate-900 dark:text-white">{r.term}</TD>
                                            <TD cls="text-slate-500 font-bold">{r.count}</TD>
                                            <TD cls="font-black text-slate-700 dark:text-slate-200">KSh {r.invoiced.toLocaleString()}</TD>
                                            <TD cls="font-black text-emerald-600 dark:text-emerald-400">KSh {r.paid.toLocaleString()}</TD>
                                            <TD cls="font-black text-rose-600 dark:text-rose-400">KSh {r.balance.toLocaleString()}</TD>
                                            <TD cls="text-slate-600 dark:text-slate-400 font-black">{r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(1) : 0}%</TD>
                                        </tr>
                                    ))}
                                    {termSummary.length === 0 && (<tr><td colSpan={6} className="py-8 text-center text-slate-400 text-xs font-medium">No term data found</td></tr>)}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })()}

            {/* 6. Voteheads Summary */}
            {outstandingSubTab === 'voteheads_summary' && (() => {
                const vhSummary = allVoteHeads.map(vh => {
                    let invoiced = 0, paid = 0;
                    mappedInvoices.forEach((inv: any) => {
                        const invPaid = invoicePaidAmountMap.get(inv.id) || 0;
                        const totalInv = inv.totalAmount || 0;
                        getInvoiceItems(inv).forEach((v: any) => {
                            const vName = v.name || v.voteHeadName || v.description || 'General';
                            if (vName === vh) {
                                invoiced += v.amount || 0;
                                paid += totalInv > 0 ? ((v.amount || 0) / totalInv) * invPaid : 0;
                            }
                        });
                    });
                    return { vh, invoiced, paid: Math.round(paid), balance: Math.round(invoiced - paid) };
                }).filter(r => r.invoiced > 0).sort((a, b) => b.balance - a.balance);
                const totals = vhSummary.reduce((a, r) => ({ invoiced: a.invoiced + r.invoiced, paid: a.paid + r.paid, balance: a.balance + r.balance }), { invoiced: 0, paid: 0, balance: 0 });
                return (
                    <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 bg-white dark:bg-slate-900">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-4">
                            <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Voteheads Summary</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={() => exportCSV('voteheads_summary', ['Votehead', 'Total Invoiced', 'Total Paid', 'Outstanding Balance', 'Collection %'], vhSummary.map(r => [r.vh, r.invoiced, r.paid, r.balance, r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(1) : '0']))} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0">📥 CSV</button>
                                <button onClick={() => window.print()} className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shrink-0">🖨️ Print</button>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-left">
                                <thead><tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">{['Votehead', 'Total Invoiced', 'Total Paid', 'Outstanding', 'Collection %'].map(h => TH(h))}</tr></thead>
                                <tbody>
                                    {vhSummary.map((r, i) => (
                                        <tr key={i} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                            <TD cls="font-black text-slate-900 dark:text-white">{r.vh}</TD>
                                            <TD cls="font-black text-slate-700 dark:text-slate-200">KSh {r.invoiced.toLocaleString()}</TD>
                                            <TD cls="font-black text-emerald-600 dark:text-emerald-400">KSh {r.paid.toLocaleString()}</TD>
                                            <TD cls="font-black text-rose-600 dark:text-rose-400">KSh {r.balance.toLocaleString()}</TD>
                                            <TD cls="">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-1.5"><div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${r.invoiced > 0 ? Math.min(100, (r.paid / r.invoiced) * 100) : 0}%` }} /></div>
                                                    <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">{r.invoiced > 0 ? ((r.paid / r.invoiced) * 100).toFixed(0) : 0}%</span>
                                                </div>
                                            </TD>
                                        </tr>
                                    ))}
                                    <tr className="border-t-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50 font-black">
                                        <TD cls="text-slate-900 dark:text-white text-[10px] uppercase tracking-widest">TOTAL</TD>
                                        <TD cls="text-slate-900 dark:text-white">KSh {totals.invoiced.toLocaleString()}</TD>
                                        <TD cls="text-emerald-600 dark:text-emerald-400">KSh {totals.paid.toLocaleString()}</TD>
                                        <TD cls="text-rose-600 dark:text-rose-400">KSh {totals.balance.toLocaleString()}</TD>
                                        <TD cls="text-slate-700 dark:text-slate-300">{totals.invoiced > 0 ? ((totals.paid / totals.invoiced) * 100).toFixed(1) : 0}%</TD>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            })()}

            {/* 7. Votehead Distribution — pivot table with pagination, search, and class filter */}
            {outstandingSubTab === 'votehead_distribution' && (() => {
                const baseDebtorStudents = studentVoteData
                    .filter((s: any) => s.totals.balance > 0)
                    .sort((a: any, b: any) => b.totals.balance - a.totals.balance);

                // Filter by search query (name, admission number) and class
                const filteredDistStudents = baseDebtorStudents.filter((s: any) => {
                    const sClass = normalizeClassName(s.className || studentClassGroup(s));
                    if (voteheadDistClassFilter !== 'All' && sClass.toLowerCase() !== voteheadDistClassFilter.toLowerCase()) {
                        return false;
                    }
                    if (voteheadDistSearch.trim()) {
                        const q = voteheadDistSearch.trim().toLowerCase();
                        const sName = String(s.name || '').toLowerCase();
                        const sAdm = String(s.admissionNumber || s.admNo || getStudentAdmNumber(s) || '').toLowerCase();
                        if (!sName.includes(q) && !sAdm.includes(q)) {
                            return false;
                        }
                    }
                    return true;
                });

                // Extract unique available classes for filter dropdown
                const availableDistClasses = naturalClassSort(Array.from(new Set(baseDebtorStudents.map((s: any) => normalizeClassName(s.className || studentClassGroup(s))))).filter(c => c && c !== 'Unclassified' && c !== '—'));

                // Pagination calculations
                const totalItems = filteredDistStudents.length;
                const pageSize = voteheadDistRowsPerPage === 'All' ? (totalItems || 1) : Number(voteheadDistRowsPerPage);
                const totalPages = Math.max(1, Math.ceil(totalItems / (pageSize || 1)));
                const currentPage = Math.min(Math.max(1, voteheadDistPage), totalPages);
                const startIndex = (currentPage - 1) * pageSize;
                const paginatedDistStudents = voteheadDistRowsPerPage === 'All'
                    ? filteredDistStudents
                    : filteredDistStudents.slice(startIndex, startIndex + pageSize);

                // Calculate totals on full filtered dataset
                const filteredTotalBalance = filteredDistStudents.reduce((a: number, s: any) => a + s.totals.balance, 0);

                return (
                    <div className="rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4 bg-white dark:bg-slate-900">
                        {/* Header with Title & Global Action Buttons */}
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white">Votehead Distribution</h3>
                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                                        {totalItems} {totalItems === 1 ? 'Debtor' : 'Debtors'}
                                    </span>
                                </div>
                                <p className="text-[10px] text-slate-400 font-medium mt-0.5">Outstanding balance per student per votehead with class breakdown (Dr = still owed)</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => {
                                        const headers = ['#', 'Student Name', 'Admission No', 'Class', ...allVoteHeads, 'Total Balance Owed'];
                                        const rows = filteredDistStudents.map((s: any, i: number) => [
                                            i + 1,
                                            s.name,
                                            s.admissionNumber || s.admNo || getStudentAdmNumber(s) || '—',
                                            s.className || studentClassGroup(s),
                                            ...allVoteHeads.map(v => s.voteMap[v] ? Math.round(s.voteMap[v].invoiced - s.voteMap[v].paid) : 0),
                                            s.totals.balance
                                        ]);
                                        exportCSV('votehead_distribution', headers, rows);
                                    }}
                                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shadow-sm shrink-0"
                                >
                                    📥 Export CSV ({totalItems})
                                </button>
                                <button
                                    onClick={() => window.print()}
                                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer active:scale-95 flex items-center gap-1 shadow-sm shrink-0"
                                >
                                    🖨️ Print
                                </button>
                            </div>
                        </div>

                        {/* Filter & Controls Bar */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-800/60">
                            {/* Search */}
                            <div className="relative">
                                <SearchIcon className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search student or adm no..."
                                    value={voteheadDistSearch}
                                    onChange={(e) => {
                                        setVoteheadDistSearch(e.target.value);
                                        setVoteheadDistPage(1);
                                    }}
                                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                {voteheadDistSearch && (
                                    <button
                                        onClick={() => {
                                            setVoteheadDistSearch('');
                                            setVoteheadDistPage(1);
                                        }}
                                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Class Filter */}
                            <div>
                                <select
                                    value={voteheadDistClassFilter}
                                    onChange={(e) => {
                                        setVoteheadDistClassFilter(e.target.value);
                                        setVoteheadDistPage(1);
                                    }}
                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                >
                                    <option value="All">All Classes ({availableDistClasses.length})</option>
                                    {availableDistClasses.map((cls: any) => (
                                        <option key={cls} value={cls}>{cls}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Rows per page */}
                            <div>
                                <select
                                    value={voteheadDistRowsPerPage}
                                    onChange={(e) => {
                                        const val = e.target.value === 'All' ? 'All' : Number(e.target.value);
                                        setVoteheadDistRowsPerPage(val);
                                        setVoteheadDistPage(1);
                                    }}
                                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                >
                                    <option value={15}>15 rows per page</option>
                                    <option value={25}>25 rows per page</option>
                                    <option value={50}>50 rows per page</option>
                                    <option value={100}>100 rows per page</option>
                                    <option value="All">Show All ({totalItems})</option>
                                </select>
                            </div>

                            {/* Reset filters / Quick stat */}
                            <div className="flex items-center justify-between sm:justify-end gap-2">
                                {(voteheadDistSearch || voteheadDistClassFilter !== 'All') && (
                                    <button
                                        onClick={() => {
                                            setVoteheadDistSearch('');
                                            setVoteheadDistClassFilter('All');
                                            setVoteheadDistPage(1);
                                        }}
                                        className="px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                        Reset
                                    </button>
                                )}
                                <div className="text-[11px] font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                    Total Owed: KSh {filteredTotalBalance.toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800/50">
                                        {TH('#')}
                                        {TH('Student')}
                                        {TH('Class')}
                                        {allVoteHeads.map(v => TH(v))}
                                        {TH('Total Balance')}
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedDistStudents.length === 0 ? (
                                        <tr>
                                            <td colSpan={4 + allVoteHeads.length} className="py-12 text-center text-slate-400 text-xs font-semibold">
                                                No debtor students match the current filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedDistStudents.map((s: any, idx: number) => {
                                            const rowNum = voteheadDistRowsPerPage === 'All' ? idx + 1 : startIndex + idx + 1;
                                            return (
                                                <tr key={s.id || idx} className="border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                                    <TD cls="text-slate-400 font-bold">{rowNum}</TD>
                                                    <TD cls="font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                        <div>{s.name}</div>
                                                        <div className="text-[9px] text-slate-400 font-semibold">{s.admissionNumber || s.admNo || getStudentAdmNumber(s) || ''}</div>
                                                    </TD>
                                                    <TD cls="text-slate-600 dark:text-slate-400 font-bold whitespace-nowrap">{s.className || studentClassGroup(s)}</TD>
                                                    {allVoteHeads.map(v => {
                                                        const vb = s.voteMap[v] ? Math.round(s.voteMap[v].invoiced - s.voteMap[v].paid) : 0;
                                                        return (
                                                            <TD key={v} cls={`whitespace-nowrap font-bold ${vb > 0 ? 'text-rose-600 dark:text-rose-400' : vb < 0 ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600'}`}>
                                                                {vb !== 0 ? `KSh ${Math.abs(vb).toLocaleString()}` : '—'}
                                                            </TD>
                                                        );
                                                    })}
                                                    <TD cls="font-black text-rose-700 dark:text-rose-400 whitespace-nowrap">KSh {s.totals.balance.toLocaleString()}</TD>
                                                </tr>
                                            );
                                        })
                                    )}
                                    {/* Column totals */}
                                    {filteredDistStudents.length > 0 && (
                                        <tr className="border-t-2 border-slate-300 dark:border-slate-600 bg-rose-50/70 dark:bg-rose-950/20 font-black">
                                            <TD cls="" />
                                            <TD cls="text-[10px] uppercase tracking-widest text-slate-800 dark:text-white">
                                                TOTALS ({totalItems} students)
                                            </TD>
                                            <TD cls="" />
                                            {allVoteHeads.map(v => {
                                                const total = filteredDistStudents.reduce((a: number, s: any) => a + (s.voteMap[v] ? Math.round(s.voteMap[v].invoiced - s.voteMap[v].paid) : 0), 0);
                                                return (
                                                    <TD key={v} cls="text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                                        {total > 0 ? `KSh ${total.toLocaleString()}` : '—'}
                                                    </TD>
                                                );
                                            })}
                                            <TD cls="text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                                KSh {filteredTotalBalance.toLocaleString()}
                                            </TD>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Navigation Footer */}
                        {voteheadDistRowsPerPage !== 'All' && totalPages > 1 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                                <div className="text-xs font-bold text-slate-500">
                                    Showing <span className="text-slate-900 dark:text-white font-black">{Math.min(startIndex + 1, totalItems)}</span> to{' '}
                                    <span className="text-slate-900 dark:text-white font-black">{Math.min(startIndex + pageSize, totalItems)}</span> of{' '}
                                    <span className="text-slate-900 dark:text-white font-black">{totalItems}</span> students
                                </div>

                                <div className="flex items-center gap-1">
                                    <button
                                        disabled={currentPage <= 1}
                                        onClick={() => setVoteheadDistPage(1)}
                                        className="px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        « First
                                    </button>
                                    <button
                                        disabled={currentPage <= 1}
                                        onClick={() => setVoteheadDistPage(prev => Math.max(1, prev - 1))}
                                        className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        ‹ Prev
                                    </button>

                                    {/* Page buttons */}
                                    {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                                        .filter(p => p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2))
                                        .map((pageNum, pIdx, arr) => {
                                            const prevPage = arr[pIdx - 1];
                                            const showEllipsis = prevPage && pageNum - prevPage > 1;

                                            return (
                                                <React.Fragment key={pageNum}>
                                                    {showEllipsis && <span className="px-1 text-slate-400 text-xs font-bold">…</span>}
                                                    <button
                                                        onClick={() => setVoteheadDistPage(pageNum)}
                                                        className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                                            currentPage === pageNum
                                                                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                                        }`}
                                                    >
                                                        {pageNum}
                                                    </button>
                                                </React.Fragment>
                                            );
                                        })}

                                    <button
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setVoteheadDistPage(prev => Math.min(totalPages, prev + 1))}
                                        className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Next ›
                                    </button>
                                    <button
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setVoteheadDistPage(totalPages)}
                                        className="px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                                    >
                                        Last »
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                );
            })()}
            </div>
        </div>
    );
};
