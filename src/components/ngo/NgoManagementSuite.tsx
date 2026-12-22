import React, { useCallback, useEffect, useState } from 'react';
import {
    AlertTriangle, ArrowDownCircle, ArrowUpCircle, Banknote, Briefcase, Building2,
    CheckCircle2, Download, FileText, FolderKanban, GraduationCap, HandCoins, Heart,
    Home, Package, Plus, Printer, RefreshCw, Search, ShieldCheck, Users, Wallet, X,
} from 'lucide-react';
import {
    exportNgoCsv,
    ngoService,
    type NgoBeneficiary,
    type NgoOverviewData,
    type NgoPayrollItem,
} from '../../services/ngoService';

interface Props {
    institutionId: string;
    institutionName?: string;
    currentUserName?: string;
}

type NgoSubTab = 'overview' | 'programs' | 'beneficiaries' | 'finance' | 'payroll' | 'inventory' | 'sponsors';

const fmt = (n: number) => `KES ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const BEN_TYPE_META: Record<string, { label: string; color: string; icon: any }> = {
    student: { label: 'Student', color: 'bg-indigo-100 text-indigo-700', icon: GraduationCap },
    community_project: { label: 'Community Project', color: 'bg-emerald-100 text-emerald-700', icon: Building2 },
    group: { label: 'Group / CBO', color: 'bg-amber-100 text-amber-800', icon: Users },
    household: { label: 'Household', color: 'bg-rose-100 text-rose-700', icon: Home },
};

const EXPENSE_CATEGORIES = [
    { value: 'field_transport', label: 'Field Transport & Fuel' },
    { value: 'per_diem', label: 'Staff Per-Diem & Meals' },
    { value: 'community_event', label: 'Community Meetings / Baraza' },
    { value: 'office_rent', label: 'Office Rent & Utilities' },
    { value: 'stationery', label: 'Stationery & Printing' },
    { value: 'monitoring', label: 'Monitoring & Evaluation' },
    { value: 'relief_logistics', label: 'Relief Delivery Logistics' },
    { value: 'other', label: 'Other Operating Expense' },
];

const INV_CATEGORIES = [
    { value: 'school_supplies', label: 'School Supplies (Uniforms, Books)' },
    { value: 'food_relief', label: 'Food & Relief Hampers' },
    { value: 'project_materials', label: 'Project Materials (Cement, Seedlings)' },
    { value: 'health_hygiene', label: 'Health & Hygiene (Sanitary, Nets)' },
    { value: 'fixed_asset', label: 'NGO Fixed Asset (Laptop, Tent, Gear)' },
];

export const NgoManagementSuite: React.FC<Props> = ({
    institutionId,
    institutionName = 'NGO & Foundation',
    currentUserName = 'Director',
}) => {
    const [tab, setTab] = useState<NgoSubTab>('overview');
    const [data, setData] = useState<NgoOverviewData | null>(null);
    const [loading, setLoading] = useState(true);
    const [flash, setFlash] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
    const [busy, setBusy] = useState(false);

    // Filters
    const [benFilter, setBenFilter] = useState<'all' | 'student' | 'community_project' | 'group' | 'household'>('all');
    const [benSearch, setBenSearch] = useState('');
    const [selectedBen, setSelectedBen] = useState<NgoBeneficiary | null>(null);
    const [financeView, setFinanceView] = useState<'disbursements' | 'expenses'>('disbursements');
    const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));

    // Forms state
    const [progForm, setProgForm] = useState({ name: '', programType: 'sponsorship', donorName: '', budgetKes: '', startDate: '', endDate: '', description: '' });
    const [benForm, setBenForm] = useState({
        beneficiaryType: 'student', fullName: '', phone: '', location: '', programId: '', sponsorId: '',
        schoolName: '', admissionNo: '', grade: '', guardianPhone: '', annualFeeKes: '',
        ward: '', projectLead: '', progressPct: '25',
        regNo: '', memberCount: '15', activity: '',
    });
    const [disbForm, setDisbForm] = useState({
        beneficiaryId: '', programId: '', disbursementType: 'school_fees', amountKes: '',
        paymentMethod: 'mpesa', paymentRef: '', recipientAccount: '', academicTerm: 'Term 1 2026', notes: '', status: 'pending',
    });
    const [expForm, setExpForm] = useState({
        isFloatTopup: false, programId: '', category: 'field_transport', description: '',
        amountKes: '', paymentMethod: 'cash', voucherNo: '', payeeName: '', expenseDate: new Date().toISOString().slice(0, 10),
    });
    const [staffForm, setStaffForm] = useState({
        fullName: '', roleTitle: 'Program Officer', employmentType: 'full_time', programId: '',
        phone: '', mpesaNumber: '', bankAccount: '', kraPin: '', grossSalaryKes: '', defaultAllowanceKes: '0',
    });
    const [invItemForm, setInvItemForm] = useState({
        name: '', sku: '', category: 'school_supplies', unit: 'Pcs', qtyInStock: '', reorderLevel: '10', unitValueKes: '', location: 'Main Store', programId: '',
    });
    const [invMovForm, setInvMovForm] = useState({
        itemId: '', movementType: 'distribute', quantity: '', beneficiaryId: '', staffId: '', programId: '', sourceOrRecipient: '', referenceNo: '', notes: '',
    });
    const [sponsorForm, setSponsorForm] = useState({ name: '', sponsorType: 'individual', email: '', phone: '', country: 'Kenya', totalPledgedKes: '', notes: '' });
    const [grantForm, setGrantForm] = useState({ sponsorId: '', programId: '', amountKes: '', paymentMethod: 'bank', referenceNo: '', receivedDate: new Date().toISOString().slice(0, 10), notes: '' });

    const notify = (type: 'ok' | 'err', text: string) => {
        setFlash({ type, text });
        setTimeout(() => setFlash(null), 5000);
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const res = await ngoService.getOverview(institutionId);
            setData(res);
        } catch (err: any) {
            notify('err', err?.message || 'Could not load NGO management data.');
        } finally {
            setLoading(false);
        }
    }, [institutionId]);

    useEffect(() => { loadAll(); }, [loadAll]);

    const runAction = async (fn: () => Promise<any>, okMsg: string) => {
        setBusy(true);
        try {
            await fn();
            notify('ok', okMsg);
            await loadAll();
        } catch (err: any) {
            notify('err', err?.message || 'Action failed.');
        } finally {
            setBusy(false);
        }
    };

    const printPayslip = (item: NgoPayrollItem) => {
        const w = window.open('', '_blank', 'width=640,height=780');
        if (!w) return;
        const grossTotal = Number(item.gross_salary_kes || 0) + Number(item.allowances_kes || 0);
        const totalDed = Number(item.paye_kes || 0) + Number(item.nssf_kes || 0) + Number(item.shif_kes || 0) + Number(item.housing_levy_kes || 0) + Number(item.other_deductions_kes || 0);
        w.document.write(`
            <html><head><title>Payslip - ${item.staff_name} (${item.pay_month})</title>
            <style>body{font-family:system-ui,sans-serif;padding:28px;color:#0f172a}h1{margin:0;font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:13px}.r{text-align:right}.tot{font-weight:900;background:#f8fafc}</style></head>
            <body>
                <h1>${institutionName}</h1>
                <p style="margin:4px 0;color:#64748b;font-size:12px">STAFF PAYSLIP · PAY PERIOD: <b>${item.pay_month}</b></p>
                <hr/>
                <p style="font-size:13px"><b>Employee:</b> ${item.staff_name} (${item.role_title})<br/>
                <b>Type:</b> ${item.employment_type.replace('_', ' ')} · <b>Program/Cost Center:</b> ${item.program_name || 'General Admin'}<br/>
                <b>Status:</b> ${item.status.toUpperCase()} ${item.payment_ref ? `· Ref: ${item.payment_ref}` : ''}</p>
                <table>
                    <tr><th>Earnings / Deductions</th><th class="r">Amount (KES)</th></tr>
                    <tr><td>Basic Salary / Stipend</td><td class="r">${Number(item.gross_salary_kes).toLocaleString()}</td></tr>
                    <tr><td>Field &amp; Other Allowances</td><td class="r">${Number(item.allowances_kes).toLocaleString()}</td></tr>
                    <tr class="tot"><td>Gross Earnings</td><td class="r">${grossTotal.toLocaleString()}</td></tr>
                    <tr><td>PAYE</td><td class="r">-${Number(item.paye_kes).toLocaleString()}</td></tr>
                    <tr><td>NSSF</td><td class="r">-${Number(item.nssf_kes).toLocaleString()}</td></tr>
                    <tr><td>SHIF (2.75%)</td><td class="r">-${Number(item.shif_kes).toLocaleString()}</td></tr>
                    <tr><td>Affordable Housing Levy (1.5%)</td><td class="r">-${Number(item.housing_levy_kes).toLocaleString()}</td></tr>
                    <tr><td>Other Deductions / Advances</td><td class="r">-${Number(item.other_deductions_kes).toLocaleString()}</td></tr>
                    <tr><td>Total Deductions</td><td class="r">-${totalDed.toLocaleString()}</td></tr>
                    <tr class="tot"><td>NET PAY</td><td class="r">KES ${Number(item.net_pay_kes).toLocaleString()}</td></tr>
                </table>
                <script>window.print();</script>
            </body></html>
        `);
        w.document.close();
    };

    const kpis = data?.kpis;
    const programs = data?.programs || [];
    const beneficiaries = data?.beneficiaries || [];
    const disbursements = data?.disbursements || [];
    const expenses = data?.expenses || [];
    const staff = data?.staff || [];
    const payroll = data?.payroll || [];
    const inventory = data?.inventory || [];
    const movements = data?.movements || [];
    const sponsors = data?.sponsors || [];
    const grants = data?.grants || [];

    const filteredBeneficiaries = beneficiaries.filter(b => {
        if (benFilter !== 'all' && b.beneficiary_type !== benFilter) return false;
        const q = benSearch.trim().toLowerCase();
        if (!q) return true;
        return (
            String(b.full_name || '').toLowerCase().includes(q) ||
            String(b.location || '').toLowerCase().includes(q) ||
            String(b.program_name || '').toLowerCase().includes(q) ||
            String(b.metadata?.schoolName || '').toLowerCase().includes(q)
        );
    });

    const monthPayroll = payroll.filter(p => p.pay_month === payMonth);

    return (
        <div className="space-y-5 animate-fade-in">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
                        <Heart className="w-7 h-7 text-rose-500" />
                        NGO Sponsorship, Finance, Payroll &amp; Relief Store
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500">
                        Manage sponsored students, community projects, groups, cash expenses, staff salaries &amp; relief inventory in one audited ledger.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={loadAll}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black uppercase text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
            </div>

            {flash && (
                <div className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border ${
                    flash.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                    <span className="flex items-center gap-2">
                        {flash.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                        {flash.text}
                    </span>
                    <button type="button" onClick={() => setFlash(null)}><X className="w-4 h-4" /></button>
                </div>
            )}

            {/* Sub-navigation */}
            <div className="flex flex-wrap gap-2">
                {([
                    { id: 'overview', label: 'Overview', icon: ShieldCheck },
                    { id: 'programs', label: `Programs (${programs.length})`, icon: FolderKanban },
                    { id: 'beneficiaries', label: `Beneficiaries (${beneficiaries.length})`, icon: GraduationCap },
                    { id: 'finance', label: 'Disbursements & Cash', icon: HandCoins },
                    { id: 'payroll', label: `Staff & Payroll (${staff.length})`, icon: Briefcase },
                    { id: 'inventory', label: `Inventory (${inventory.length})`, icon: Package },
                    { id: 'sponsors', label: 'Sponsors & Reports', icon: FileText },
                ] as const).map(item => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition ${
                                tab === item.id
                                    ? 'bg-indigo-600 text-white shadow'
                                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" /> {item.label}
                        </button>
                    );
                })}
            </div>

            {loading && !data ? (
                <div className="p-12 text-center text-xs font-bold text-slate-400">Loading NGO workspace...</div>
            ) : (
                <>
                    {/* 1. OVERVIEW */}
                    {tab === 'overview' && kpis && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm">
                                    <p className="text-[10px] font-black uppercase opacity-80">Grants &amp; Donor Funds</p>
                                    <p className="text-xl sm:text-2xl font-black mt-1">{fmt(kpis.totalGrantsReceived)}</p>
                                    <p className="text-[11px] opacity-85 mt-1">Balance: {fmt(kpis.remainingBalance)}</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Disbursed to Beneficiaries</p>
                                    <p className="text-xl sm:text-2xl font-black text-indigo-600 mt-1">{fmt(kpis.totalDisbursed)}</p>
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        {kpis.beneficiaryCounts.students} Students · {kpis.beneficiaryCounts.projects} Projects · {kpis.beneficiaryCounts.groups} Groups
                                    </p>
                                </div>
                                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Cash Expenses &amp; Payroll</p>
                                    <p className="text-xl sm:text-2xl font-black text-rose-600 mt-1">{fmt(kpis.totalExpensesPaid + kpis.totalPayrollPaid)}</p>
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        Petty Cash Float: <b>{fmt(kpis.pettyCashBalance)}</b>
                                    </p>
                                </div>
                                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black uppercase text-slate-400">Relief Store &amp; Assets</p>
                                    <p className="text-xl sm:text-2xl font-black text-amber-600 mt-1">{fmt(kpis.totalStoreValue)}</p>
                                    <p className="text-[11px] text-slate-500 mt-1">
                                        {inventory.length} items · {kpis.lowStockCount > 0 ? <span className="text-rose-600 font-bold">{kpis.lowStockCount} low stock</span> : 'Stock healthy'}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h4 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">Program Budget Utilization</h4>
                                        <button type="button" onClick={() => setTab('programs')} className="text-xs font-bold text-indigo-600">Manage →</button>
                                    </div>
                                    {programs.length === 0 ? (
                                        <p className="text-xs text-slate-400 py-6 text-center">No sponsorship or community programs yet. Create your first program to track budgets.</p>
                                    ) : (
                                        <div className="space-y-3">
                                            {programs.slice(0, 6).map(p => {
                                                const budget = Number(p.budget_kes || 0);
                                                const spent = Number(p.total_spent_kes || 0);
                                                const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
                                                return (
                                                    <div key={p.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1.5">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-black text-slate-900 dark:text-white">{p.name}</span>
                                                            <span className="font-bold text-slate-500">{fmt(spent)} / {fmt(budget)} ({pct}%)</span>
                                                        </div>
                                                        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                                            <div className={`h-full rounded-full ${pct >= 90 ? 'bg-rose-500' : 'bg-indigo-600'}`} style={{ width: `${pct}%` }} />
                                                        </div>
                                                        <p className="text-[10px] text-slate-400">
                                                            {p.beneficiary_count} beneficiaries · Disbursed: {fmt(p.disbursed_kes)} · Cash Exp: {fmt(p.expenses_kes)} · Staff: {fmt(p.salaries_kes)}
                                                        </p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                                    <h4 className="font-black text-sm uppercase tracking-wider text-slate-900 dark:text-white">Quick NGO Actions</h4>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {[
                                            { label: 'New Program / Grant', tab: 'programs' as const, icon: FolderKanban },
                                            { label: 'Enroll Student / Group', tab: 'beneficiaries' as const, icon: GraduationCap },
                                            { label: 'Disburse Fees / Funds', tab: 'finance' as const, icon: HandCoins },
                                            { label: 'Run Staff Payroll', tab: 'payroll' as const, icon: Briefcase },
                                            { label: 'Distribute Relief Stock', tab: 'inventory' as const, icon: Package },
                                            { label: 'Donor Audit Reports', tab: 'sponsors' as const, icon: FileText },
                                        ].map(act => {
                                            const Icon = act.icon;
                                            return (
                                                <button
                                                    key={act.label}
                                                    type="button"
                                                    onClick={() => setTab(act.tab)}
                                                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 text-left flex items-center gap-2.5 transition"
                                                >
                                                    <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{act.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 2. PROGRAMS & BUDGETS */}
                    {tab === 'programs' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <form
                                onSubmit={e => {
                                    e.preventDefault();
                                    runAction(async () => {
                                        await ngoService.saveProgram(institutionId, progForm);
                                        setProgForm({ name: '', programType: 'sponsorship', donorName: '', budgetKes: '', startDate: '', endDate: '', description: '' });
                                    }, 'Sponsorship program created!');
                                }}
                                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 h-fit"
                            >
                                <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-1.5">
                                    <Plus className="w-4 h-4 text-indigo-600" /> New Sponsorship / Project Program
                                </h4>
                                <input required placeholder="Program Name (e.g. High School Bursary 2026)" className="form-input w-full rounded-xl text-xs"
                                    value={progForm.name} onChange={e => setProgForm({ ...progForm, name: e.target.value })} />
                                <div className="grid grid-cols-2 gap-2">
                                    <select className="form-select rounded-xl text-xs" value={progForm.programType} onChange={e => setProgForm({ ...progForm, programType: e.target.value })}>
                                        <option value="sponsorship">Student Sponsorship</option>
                                        <option value="community_project">Community Project</option>
                                        <option value="group_grant">Youth / Women Group</option>
                                        <option value="relief">Emergency Relief</option>
                                    </select>
                                    <input type="number" min="0" placeholder="Budget (KES)" className="form-input rounded-xl text-xs"
                                        value={progForm.budgetKes} onChange={e => setProgForm({ ...progForm, budgetKes: e.target.value })} />
                                </div>
                                <input placeholder="Primary Donor / Funder (Optional)" className="form-input w-full rounded-xl text-xs"
                                    value={progForm.donorName} onChange={e => setProgForm({ ...progForm, donorName: e.target.value })} />
                                <div className="grid grid-cols-2 gap-2">
                                    <input type="date" className="form-input rounded-xl text-xs" value={progForm.startDate} onChange={e => setProgForm({ ...progForm, startDate: e.target.value })} />
                                    <input type="date" className="form-input rounded-xl text-xs" value={progForm.endDate} onChange={e => setProgForm({ ...progForm, endDate: e.target.value })} />
                                </div>
                                <textarea rows={2} placeholder="Program objectives & target reach..." className="form-textarea w-full rounded-xl text-xs"
                                    value={progForm.description} onChange={e => setProgForm({ ...progForm, description: e.target.value })} />
                                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                    Create Program
                                </button>
                            </form>

                            <div className="lg:col-span-2 space-y-3">
                                {programs.length === 0 ? (
                                    <div className="p-10 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                                        No programs created yet. Add your first sponsorship or community project program on the left.
                                    </div>
                                ) : programs.map(p => {
                                    const budget = Number(p.budget_kes || 0);
                                    const spent = Number(p.total_spent_kes || 0);
                                    const rem = budget - spent;
                                    const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
                                    return (
                                        <div key={p.id} className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div>
                                                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase">{p.program_type.replace('_', ' ')}</span>
                                                    <h5 className="font-black text-base text-slate-900 dark:text-white mt-1">{p.name}</h5>
                                                    {p.donor_name && <p className="text-xs text-slate-500">Donor: {p.donor_name}</p>}
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs font-black text-slate-900 dark:text-white">Budget: {fmt(budget)}</p>
                                                    <p className={`text-[11px] font-bold ${rem < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>Remaining: {fmt(rem)}</p>
                                                </div>
                                            </div>
                                            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                                <div className={`h-full rounded-full ${pct >= 90 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} />
                                            </div>
                                            <div className="grid grid-cols-4 gap-2 text-[11px] pt-1">
                                                <div><span className="text-slate-400 block">Beneficiaries</span><b>{p.beneficiary_count}</b></div>
                                                <div><span className="text-slate-400 block">Disbursed</span><b>{fmt(p.disbursed_kes)}</b></div>
                                                <div><span className="text-slate-400 block">Cash Exp.</span><b>{fmt(p.expenses_kes)}</b></div>
                                                <div><span className="text-slate-400 block">Staff Cost</span><b>{fmt(p.salaries_kes)}</b></div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* 3. BENEFICIARIES (Students, Community Projects, Groups, Households) */}
                    {tab === 'beneficiaries' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <form
                                onSubmit={e => {
                                    e.preventDefault();
                                    const metadata: Record<string, any> = benForm.beneficiaryType === 'student'
                                        ? { schoolName: benForm.schoolName, admissionNo: benForm.admissionNo, grade: benForm.grade, guardianPhone: benForm.guardianPhone, annualFeeKes: Number(benForm.annualFeeKes || 0) }
                                        : benForm.beneficiaryType === 'community_project'
                                            ? { ward: benForm.ward, projectLead: benForm.projectLead, progressPct: Number(benForm.progressPct || 0) }
                                            : benForm.beneficiaryType === 'group'
                                                ? { regNo: benForm.regNo, memberCount: Number(benForm.memberCount || 0), activity: benForm.activity }
                                                : {};
                                    runAction(async () => {
                                        await ngoService.saveBeneficiary(institutionId, {
                                            beneficiaryType: benForm.beneficiaryType,
                                            fullName: benForm.fullName,
                                            phone: benForm.phone,
                                            location: benForm.location,
                                            programId: benForm.programId,
                                            sponsorId: benForm.sponsorId,
                                            metadata,
                                        });
                                        setBenForm({ ...benForm, fullName: '', phone: '', location: '', schoolName: '', admissionNo: '', grade: '', guardianPhone: '', annualFeeKes: '', ward: '', projectLead: '', regNo: '', activity: '' });
                                    }, 'Beneficiary enrolled!');
                                }}
                                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 h-fit"
                            >
                                <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-1.5">
                                    <Plus className="w-4 h-4 text-indigo-600" /> Enroll Beneficiary
                                </h4>
                                <select className="form-select w-full rounded-xl text-xs font-bold" value={benForm.beneficiaryType}
                                    onChange={e => setBenForm({ ...benForm, beneficiaryType: e.target.value })}>
                                    <option value="student">Sponsored Student</option>
                                    <option value="community_project">Community Project</option>
                                    <option value="group">Community / Youth / Women Group</option>
                                    <option value="household">Vulnerable Household</option>
                                </select>
                                <input required placeholder={benForm.beneficiaryType === 'student' ? 'Student Full Name *' : benForm.beneficiaryType === 'community_project' ? 'Project Name *' : 'Group / Household Name *'}
                                    className="form-input w-full rounded-xl text-xs" value={benForm.fullName} onChange={e => setBenForm({ ...benForm, fullName: e.target.value })} />
                                <div className="grid grid-cols-2 gap-2">
                                    <input placeholder="Phone / Contact" className="form-input rounded-xl text-xs" value={benForm.phone} onChange={e => setBenForm({ ...benForm, phone: e.target.value })} />
                                    <input placeholder="County / Location" className="form-input rounded-xl text-xs" value={benForm.location} onChange={e => setBenForm({ ...benForm, location: e.target.value })} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <select className="form-select rounded-xl text-xs" value={benForm.programId} onChange={e => setBenForm({ ...benForm, programId: e.target.value })}>
                                        <option value="">— Program —</option>
                                        {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                    <select className="form-select rounded-xl text-xs" value={benForm.sponsorId} onChange={e => setBenForm({ ...benForm, sponsorId: e.target.value })}>
                                        <option value="">— Sponsor —</option>
                                        {sponsors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                </div>

                                {benForm.beneficiaryType === 'student' && (
                                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <input placeholder="School / College Name" className="form-input w-full rounded-xl text-xs" value={benForm.schoolName} onChange={e => setBenForm({ ...benForm, schoolName: e.target.value })} />
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="Adm No." className="form-input rounded-xl text-xs" value={benForm.admissionNo} onChange={e => setBenForm({ ...benForm, admissionNo: e.target.value })} />
                                            <input placeholder="Grade / Form" className="form-input rounded-xl text-xs" value={benForm.grade} onChange={e => setBenForm({ ...benForm, grade: e.target.value })} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="Guardian Phone" className="form-input rounded-xl text-xs" value={benForm.guardianPhone} onChange={e => setBenForm({ ...benForm, guardianPhone: e.target.value })} />
                                            <input type="number" placeholder="Annual Fee (KES)" className="form-input rounded-xl text-xs" value={benForm.annualFeeKes} onChange={e => setBenForm({ ...benForm, annualFeeKes: e.target.value })} />
                                        </div>
                                    </div>
                                )}
                                {benForm.beneficiaryType === 'community_project' && (
                                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <input placeholder="Ward / Sub-County" className="form-input w-full rounded-xl text-xs" value={benForm.ward} onChange={e => setBenForm({ ...benForm, ward: e.target.value })} />
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="Project Lead" className="form-input rounded-xl text-xs" value={benForm.projectLead} onChange={e => setBenForm({ ...benForm, projectLead: e.target.value })} />
                                            <input type="number" min="0" max="100" placeholder="Progress %" className="form-input rounded-xl text-xs" value={benForm.progressPct} onChange={e => setBenForm({ ...benForm, progressPct: e.target.value })} />
                                        </div>
                                    </div>
                                )}
                                {benForm.beneficiaryType === 'group' && (
                                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="CBO / Group Reg No." className="form-input rounded-xl text-xs" value={benForm.regNo} onChange={e => setBenForm({ ...benForm, regNo: e.target.value })} />
                                            <input type="number" placeholder="Member Count" className="form-input rounded-xl text-xs" value={benForm.memberCount} onChange={e => setBenForm({ ...benForm, memberCount: e.target.value })} />
                                        </div>
                                        <input placeholder="Activity (e.g. Poultry, Table Banking)" className="form-input w-full rounded-xl text-xs" value={benForm.activity} onChange={e => setBenForm({ ...benForm, activity: e.target.value })} />
                                    </div>
                                )}
                                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                    Save Beneficiary
                                </button>
                            </form>

                            <div className="lg:col-span-2 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <div className="flex flex-wrap gap-1.5">
                                        {(['all', 'student', 'community_project', 'group', 'household'] as const).map(f => (
                                            <button key={f} type="button" onClick={() => setBenFilter(f)}
                                                className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${benFilter === f ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                                {f === 'all' ? 'All' : BEN_TYPE_META[f].label}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="relative">
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                        <input placeholder="Search..." value={benSearch} onChange={e => setBenSearch(e.target.value)}
                                            className="pl-8 pr-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs outline-none w-40" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {filteredBeneficiaries.map(b => {
                                        const meta = BEN_TYPE_META[b.beneficiary_type] || BEN_TYPE_META.student;
                                        const benPaid = disbursements.filter(d => d.beneficiary_id === b.id && d.status === 'paid').reduce((s, d) => s + Number(d.amount_kes || 0), 0);
                                        const benItems = movements.filter(m => m.beneficiary_id === b.id && m.movement_type === 'distribute').length;
                                        return (
                                            <div key={b.id} onClick={() => setSelectedBen(b)}
                                                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 cursor-pointer transition space-y-2">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${meta.color}`}>{meta.label}</span>
                                                        <h5 className="font-black text-sm text-slate-900 dark:text-white mt-1">{b.full_name}</h5>
                                                        <p className="text-[11px] text-slate-500">
                                                            {b.metadata?.schoolName ? `${b.metadata.schoolName} (${b.metadata.grade || ''})` : b.location || 'Kenya'}
                                                        </p>
                                                    </div>
                                                    <span className="text-xs font-black text-emerald-600">{fmt(benPaid)}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                                                    <span>{b.program_name || 'General Fund'}</span>
                                                    <span>{benItems} relief item{benItems === 1 ? '' : 's'} · View History →</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {filteredBeneficiaries.length === 0 && (
                                        <p className="col-span-full p-8 text-center text-xs text-slate-400">No beneficiaries match this filter.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 4. DISBURSEMENTS & CASH EXPENSES */}
                    {tab === 'finance' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="inline-flex gap-1.5 p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                    <button type="button" onClick={() => setFinanceView('disbursements')}
                                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase ${financeView === 'disbursements' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                        Beneficiary Disbursements ({disbursements.length})
                                    </button>
                                    <button type="button" onClick={() => setFinanceView('expenses')}
                                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase ${financeView === 'expenses' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
                                        Cash &amp; Operating Expenses ({expenses.length})
                                    </button>
                                </div>
                                <div className="px-4 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                                    <Wallet className="w-4 h-4" /> Petty Cash Balance: {fmt(kpis?.pettyCashBalance || 0)}
                                </div>
                            </div>

                            {financeView === 'disbursements' ? (
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                                    <form
                                        onSubmit={e => {
                                            e.preventDefault();
                                            runAction(async () => {
                                                await ngoService.saveDisbursement(institutionId, { ...disbForm, createdBy: currentUserName });
                                                setDisbForm({ ...disbForm, amountKes: '', paymentRef: '', notes: '' });
                                            }, 'Disbursement recorded!');
                                        }}
                                        className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 h-fit"
                                    >
                                        <h4 className="font-black text-sm uppercase tracking-wider">Record Beneficiary Payout</h4>
                                        <select required className="form-select w-full rounded-xl text-xs" value={disbForm.beneficiaryId}
                                            onChange={e => {
                                                const b = beneficiaries.find(x => x.id === e.target.value);
                                                setDisbForm({ ...disbForm, beneficiaryId: e.target.value, programId: b?.program_id || disbForm.programId });
                                            }}>
                                            <option value="">— Select Beneficiary * —</option>
                                            {beneficiaries.map(b => <option key={b.id} value={b.id}>{b.full_name} ({b.beneficiary_type})</option>)}
                                        </select>
                                        <select className="form-select w-full rounded-xl text-xs" value={disbForm.programId} onChange={e => setDisbForm({ ...disbForm, programId: e.target.value })}>
                                            <option value="">— Charge to Program —</option>
                                            {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                        </select>
                                        <div className="grid grid-cols-2 gap-2">
                                            <select className="form-select rounded-xl text-xs" value={disbForm.disbursementType} onChange={e => setDisbForm({ ...disbForm, disbursementType: e.target.value })}>
                                                <option value="school_fees">School Fees</option>
                                                <option value="stipend">Upkeep / Stipend</option>
                                                <option value="project_tranche">Project Tranche</option>
                                                <option value="group_grant">Group Grant</option>
                                            </select>
                                            <input required type="number" min="1" placeholder="Amount (KES) *" className="form-input rounded-xl text-xs"
                                                value={disbForm.amountKes} onChange={e => setDisbForm({ ...disbForm, amountKes: e.target.value })} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <select className="form-select rounded-xl text-xs" value={disbForm.paymentMethod} onChange={e => setDisbForm({ ...disbForm, paymentMethod: e.target.value })}>
                                                <option value="mpesa">M-Pesa</option>
                                                <option value="bank">Bank / Cheque</option>
                                                <option value="cash">Cash</option>
                                            </select>
                                            <input placeholder="Term / Milestone" className="form-input rounded-xl text-xs" value={disbForm.academicTerm} onChange={e => setDisbForm({ ...disbForm, academicTerm: e.target.value })} />
                                        </div>
                                        <input placeholder="School Paybill / Account / Phone" className="form-input w-full rounded-xl text-xs" value={disbForm.recipientAccount} onChange={e => setDisbForm({ ...disbForm, recipientAccount: e.target.value })} />
                                        <input placeholder="M-Pesa / Cheque Ref (if already paid)" className="form-input w-full rounded-xl text-xs font-mono" value={disbForm.paymentRef} onChange={e => setDisbForm({ ...disbForm, paymentRef: e.target.value })} />
                                        <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                            Submit Disbursement
                                        </button>
                                    </form>

                                    <div className="lg:col-span-2 space-y-2.5">
                                        {disbursements.map(d => (
                                            <div key={d.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <p className="text-xs font-black text-slate-900 dark:text-white">
                                                        {d.beneficiary_name || 'Beneficiary'} · <span className="text-indigo-600">{fmt(d.amount_kes)}</span>
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {d.disbursement_type.replace('_', ' ')} · {d.program_name || 'General'} {d.academic_term ? `· ${d.academic_term}` : ''} · {d.disbursed_date}
                                                    </p>
                                                    {d.payment_ref && <p className="text-[10px] font-mono text-emerald-600">Ref: {d.payment_ref}</p>}
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                                        d.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : d.status === 'approved' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                                                    }`}>{d.status}</span>
                                                    {d.status === 'pending' && (
                                                        <button type="button" onClick={() => runAction(() => ngoService.updateDisbursementStatus(institutionId, d.id, 'approved', undefined, currentUserName), 'Disbursement approved!')}
                                                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[10px] font-black uppercase">Approve</button>
                                                    )}
                                                    {d.status !== 'paid' && (
                                                        <button type="button" onClick={() => {
                                                            const ref = window.prompt('Enter M-Pesa / Cheque payment reference:', d.payment_ref || '');
                                                            if (ref === null) return;
                                                            runAction(() => ngoService.updateDisbursementStatus(institutionId, d.id, 'paid', ref, currentUserName), 'Marked as Paid!');
                                                        }} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">Mark Paid</button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {disbursements.length === 0 && <p className="p-8 text-center text-xs text-slate-400">No beneficiary disbursements recorded yet.</p>}
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                                    <form
                                        onSubmit={e => {
                                            e.preventDefault();
                                            runAction(async () => {
                                                await ngoService.saveExpense(institutionId, { ...expForm, recordedBy: currentUserName });
                                                setExpForm({ ...expForm, description: '', amountKes: '', voucherNo: '', payeeName: '' });
                                            }, expForm.isFloatTopup ? 'Petty cash float topped up!' : 'Cash/Operating expense recorded!');
                                        }}
                                        className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 h-fit"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h4 className="font-black text-sm uppercase tracking-wider">{expForm.isFloatTopup ? 'Petty Cash Float Top-Up' : 'Record Cash / Field Expense'}</h4>
                                            <label className="text-[10px] font-black uppercase text-emerald-600 flex items-center gap-1 cursor-pointer">
                                                <input type="checkbox" checked={expForm.isFloatTopup} onChange={e => setExpForm({ ...expForm, isFloatTopup: e.target.checked, paymentMethod: 'cash' })} />
                                                Float In
                                            </label>
                                        </div>
                                        {!expForm.isFloatTopup && (
                                            <>
                                                <select className="form-select w-full rounded-xl text-xs" value={expForm.category} onChange={e => setExpForm({ ...expForm, category: e.target.value })}>
                                                    {EXPENSE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                                </select>
                                                <select className="form-select w-full rounded-xl text-xs" value={expForm.programId} onChange={e => setExpForm({ ...expForm, programId: e.target.value })}>
                                                    <option value="">— General Admin / Overhead —</option>
                                                    {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                </select>
                                            </>
                                        )}
                                        <input required placeholder={expForm.isFloatTopup ? 'Source (e.g. Bank withdrawal to petty cash)' : 'Expense description (e.g. Field visit fuel)'}
                                            className="form-input w-full rounded-xl text-xs" value={expForm.description} onChange={e => setExpForm({ ...expForm, description: e.target.value })} />
                                        <div className="grid grid-cols-2 gap-2">
                                            <input required type="number" min="1" placeholder="Amount (KES) *" className="form-input rounded-xl text-xs"
                                                value={expForm.amountKes} onChange={e => setExpForm({ ...expForm, amountKes: e.target.value })} />
                                            <select className="form-select rounded-xl text-xs" value={expForm.paymentMethod} onChange={e => setExpForm({ ...expForm, paymentMethod: e.target.value })}>
                                                <option value="cash">Petty Cash</option>
                                                <option value="mpesa">M-Pesa</option>
                                                <option value="bank">Bank Transfer</option>
                                            </select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input placeholder="Voucher / Receipt No." className="form-input rounded-xl text-xs font-mono" value={expForm.voucherNo} onChange={e => setExpForm({ ...expForm, voucherNo: e.target.value })} />
                                            <input placeholder="Payee Name" className="form-input rounded-xl text-xs" value={expForm.payeeName} onChange={e => setExpForm({ ...expForm, payeeName: e.target.value })} />
                                        </div>
                                        <button type="submit" disabled={busy} className={`w-full py-2.5 rounded-xl text-white text-xs font-black uppercase disabled:opacity-50 ${expForm.isFloatTopup ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}>
                                            {expForm.isFloatTopup ? 'Add Cash Float' : 'Record Expense Voucher'}
                                        </button>
                                    </form>

                                    <div className="lg:col-span-2 space-y-2.5">
                                        {expenses.map(ex => (
                                            <div key={ex.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-start gap-2.5">
                                                    {ex.is_float_topup
                                                        ? <ArrowDownCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                                        : <ArrowUpCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />}
                                                    <div>
                                                        <p className="text-xs font-black text-slate-900 dark:text-white">{ex.description}</p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {ex.category.replace(/_/g, ' ')} · {ex.payment_method.toUpperCase()} · {ex.program_name || 'General Admin'} · {ex.expense_date}
                                                            {ex.voucher_no ? ` · #${ex.voucher_no}` : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className={`text-xs font-black ${ex.is_float_topup ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                    {ex.is_float_topup ? '+' : '-'}{fmt(ex.amount_kes)}
                                                </span>
                                            </div>
                                        ))}
                                        {expenses.length === 0 && <p className="p-8 text-center text-xs text-slate-400">No cash expenses or petty cash vouchers recorded yet.</p>}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 5. STAFF & PAYROLL */}
                    {tab === 'payroll' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <form
                                onSubmit={e => {
                                    e.preventDefault();
                                    runAction(async () => {
                                        await ngoService.saveStaff(institutionId, staffForm);
                                        setStaffForm({ fullName: '', roleTitle: 'Program Officer', employmentType: 'full_time', programId: '', phone: '', mpesaNumber: '', bankAccount: '', kraPin: '', grossSalaryKes: '', defaultAllowanceKes: '0' });
                                    }, 'NGO staff member saved!');
                                }}
                                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 h-fit"
                            >
                                <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-1.5">
                                    <Plus className="w-4 h-4 text-indigo-600" /> Add NGO Staff / Volunteer
                                </h4>
                                <input required placeholder="Full Name *" className="form-input w-full rounded-xl text-xs" value={staffForm.fullName} onChange={e => setStaffForm({ ...staffForm, fullName: e.target.value })} />
                                <div className="grid grid-cols-2 gap-2">
                                    <input placeholder="Role (e.g. Field Officer)" className="form-input rounded-xl text-xs" value={staffForm.roleTitle} onChange={e => setStaffForm({ ...staffForm, roleTitle: e.target.value })} />
                                    <select className="form-select rounded-xl text-xs" value={staffForm.employmentType} onChange={e => setStaffForm({ ...staffForm, employmentType: e.target.value })}>
                                        <option value="full_time">Full-Time (PAYE/SHIF)</option>
                                        <option value="contract">Contract</option>
                                        <option value="volunteer">Volunteer (Flat Stipend)</option>
                                    </select>
                                </div>
                                <select className="form-select w-full rounded-xl text-xs" value={staffForm.programId} onChange={e => setStaffForm({ ...staffForm, programId: e.target.value })}>
                                    <option value="">— Cost Center: General Admin —</option>
                                    {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                                <div className="grid grid-cols-2 gap-2">
                                    <input required type="number" min="0" placeholder="Gross Salary / Stipend *" className="form-input rounded-xl text-xs" value={staffForm.grossSalaryKes} onChange={e => setStaffForm({ ...staffForm, grossSalaryKes: e.target.value })} />
                                    <input type="number" min="0" placeholder="Field Allowance" className="form-input rounded-xl text-xs" value={staffForm.defaultAllowanceKes} onChange={e => setStaffForm({ ...staffForm, defaultAllowanceKes: e.target.value })} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <input placeholder="M-Pesa Phone" className="form-input rounded-xl text-xs" value={staffForm.mpesaNumber} onChange={e => setStaffForm({ ...staffForm, mpesaNumber: e.target.value })} />
                                    <input placeholder="KRA PIN" className="form-input rounded-xl text-xs font-mono" value={staffForm.kraPin} onChange={e => setStaffForm({ ...staffForm, kraPin: e.target.value })} />
                                </div>
                                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                    Save Staff Member
                                </button>
                            </form>

                            <div className="lg:col-span-2 space-y-4">
                                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-black uppercase text-slate-500">Pay Month:</span>
                                        <input type="month" value={payMonth} onChange={e => setPayMonth(e.target.value)} className="form-input rounded-xl text-xs font-bold" />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={busy || staff.length === 0}
                                        onClick={() => runAction(() => ngoService.generatePayroll(institutionId, payMonth), `Payroll generated for ${payMonth}!`)}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50"
                                    >
                                        <Banknote className="w-4 h-4" /> Generate {payMonth} Payroll ({staff.length} Staff)
                                    </button>
                                </div>

                                <div className="space-y-2.5">
                                    {monthPayroll.map(pi => (
                                        <div key={pi.id} className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <p className="text-sm font-black text-slate-900 dark:text-white">{pi.staff_name} <span className="text-xs font-semibold text-slate-400">· {pi.role_title}</span></p>
                                                    <p className="text-[11px] text-slate-500">
                                                        Gross: {fmt(Number(pi.gross_salary_kes) + Number(pi.allowances_kes))} · PAYE: {fmt(pi.paye_kes)} · NSSF: {fmt(pi.nssf_kes)} · SHIF: {fmt(pi.shif_kes)} · Levy: {fmt(pi.housing_levy_kes)}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-sm font-black text-emerald-600">Net: {fmt(pi.net_pay_kes)}</p>
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${pi.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{pi.status}</span>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                                <span className="text-[10px] text-slate-400">
                                                    Cost Center: {pi.program_name || 'General Admin'} {pi.payment_ref ? `· Ref: ${pi.payment_ref}` : ''}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <button type="button" onClick={() => printPayslip(pi)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black uppercase">
                                                        <Printer className="w-3 h-3" /> Payslip
                                                    </button>
                                                    {pi.status !== 'paid' && (
                                                        <button type="button" onClick={() => {
                                                            const ref = window.prompt(`Enter M-Pesa / Bank payout ref for ${pi.staff_name} (${fmt(pi.net_pay_kes)}):`, '');
                                                            if (ref === null) return;
                                                            runAction(() => ngoService.markPayrollStatus(institutionId, pi.id, 'paid', 'mpesa', ref), `${pi.staff_name} marked Paid!`);
                                                        }} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase">
                                                            Mark Paid
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {monthPayroll.length === 0 && (
                                        <p className="p-8 text-center text-xs text-slate-400 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                            No payroll run for {payMonth} yet. Add active staff on the left, then click &quot;Generate {payMonth} Payroll&quot;.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 6. INVENTORY & RELIEF STORE */}
                    {tab === 'inventory' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <div className="space-y-4">
                                <form
                                    onSubmit={e => {
                                        e.preventDefault();
                                        runAction(async () => {
                                            await ngoService.saveInventoryItem(institutionId, { ...invItemForm, recordedBy: currentUserName });
                                            setInvItemForm({ name: '', sku: '', category: 'school_supplies', unit: 'Pcs', qtyInStock: '', reorderLevel: '10', unitValueKes: '', location: 'Main Store', programId: '' });
                                        }, 'Inventory item added to store!');
                                    }}
                                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                                >
                                    <h4 className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
                                        <Plus className="w-4 h-4 text-indigo-600" /> Add Relief Item / NGO Asset
                                    </h4>
                                    <input required placeholder="Item Name (e.g. School Uniforms, Maize 90kg)" className="form-input w-full rounded-xl text-xs"
                                        value={invItemForm.name} onChange={e => setInvItemForm({ ...invItemForm, name: e.target.value })} />
                                    <select className="form-select w-full rounded-xl text-xs" value={invItemForm.category} onChange={e => setInvItemForm({ ...invItemForm, category: e.target.value })}>
                                        {INV_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                    </select>
                                    <div className="grid grid-cols-3 gap-2">
                                        <input placeholder="Unit (Pcs/Bags)" className="form-input rounded-xl text-xs" value={invItemForm.unit} onChange={e => setInvItemForm({ ...invItemForm, unit: e.target.value })} />
                                        <input type="number" min="0" placeholder="Opening Qty" className="form-input rounded-xl text-xs" value={invItemForm.qtyInStock} onChange={e => setInvItemForm({ ...invItemForm, qtyInStock: e.target.value })} />
                                        <input type="number" min="0" placeholder="Unit KES" className="form-input rounded-xl text-xs" value={invItemForm.unitValueKes} onChange={e => setInvItemForm({ ...invItemForm, unitValueKes: e.target.value })} />
                                    </div>
                                    <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                        Add to Store
                                    </button>
                                </form>

                                <form
                                    onSubmit={e => {
                                        e.preventDefault();
                                        runAction(async () => {
                                            await ngoService.recordInventoryMovement(institutionId, { ...invMovForm, recordedBy: currentUserName });
                                            setInvMovForm({ ...invMovForm, quantity: '', referenceNo: '', notes: '', sourceOrRecipient: '' });
                                        }, 'Stock movement recorded!');
                                    }}
                                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                                >
                                    <h4 className="font-black text-xs uppercase tracking-wider">Stock In / Distribute to Beneficiary</h4>
                                    <select required className="form-select w-full rounded-xl text-xs" value={invMovForm.itemId} onChange={e => setInvMovForm({ ...invMovForm, itemId: e.target.value })}>
                                        <option value="">— Select Store Item * —</option>
                                        {inventory.map(i => <option key={i.id} value={i.id}>{i.name} ({i.qty_in_stock} {i.unit} in stock)</option>)}
                                    </select>
                                    <div className="grid grid-cols-2 gap-2">
                                        <select className="form-select rounded-xl text-xs" value={invMovForm.movementType} onChange={e => setInvMovForm({ ...invMovForm, movementType: e.target.value })}>
                                            <option value="distribute">Distribute to Beneficiary</option>
                                            <option value="stock_in">Stock In (Buy / Donation)</option>
                                            <option value="asset_assign">Assign Asset to Staff</option>
                                            <option value="asset_return">Return Asset to Store</option>
                                        </select>
                                        <input required type="number" min="1" placeholder="Qty *" className="form-input rounded-xl text-xs" value={invMovForm.quantity} onChange={e => setInvMovForm({ ...invMovForm, quantity: e.target.value })} />
                                    </div>
                                    {invMovForm.movementType === 'distribute' && (
                                        <select className="form-select w-full rounded-xl text-xs" value={invMovForm.beneficiaryId} onChange={e => setInvMovForm({ ...invMovForm, beneficiaryId: e.target.value })}>
                                            <option value="">— Link Beneficiary (Student / Group / Project) —</option>
                                            {beneficiaries.map(b => <option key={b.id} value={b.id}>{b.full_name} ({b.beneficiary_type})</option>)}
                                        </select>
                                    )}
                                    {(invMovForm.movementType === 'asset_assign' || invMovForm.movementType === 'asset_return') && (
                                        <select className="form-select w-full rounded-xl text-xs" value={invMovForm.staffId} onChange={e => setInvMovForm({ ...invMovForm, staffId: e.target.value })}>
                                            <option value="">— Select Staff Member —</option>
                                            {staff.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                                        </select>
                                    )}
                                    <input placeholder={invMovForm.movementType === 'stock_in' ? 'Supplier / Donor Name' : 'Recipient / Delivery Note'}
                                        className="form-input w-full rounded-xl text-xs" value={invMovForm.sourceOrRecipient} onChange={e => setInvMovForm({ ...invMovForm, sourceOrRecipient: e.target.value })} />
                                    <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase disabled:opacity-50">
                                        Record Stock Movement
                                    </button>
                                </form>
                            </div>

                            <div className="lg:col-span-2 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {inventory.map(item => {
                                        const isLow = Number(item.qty_in_stock) <= Number(item.reorder_level);
                                        return (
                                            <div key={item.id} className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border ${isLow ? 'border-rose-300' : 'border-slate-200 dark:border-slate-800'} space-y-1.5`}>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <p className="text-xs font-black text-slate-900 dark:text-white">{item.name}</p>
                                                        <p className="text-[10px] text-slate-400 uppercase">{item.category.replace(/_/g, ' ')} · {item.location}</p>
                                                    </div>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                        {item.qty_in_stock} {item.unit}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-500">
                                                    Unit: {fmt(item.unit_value_kes)} · Stock Value: <b>{fmt(Number(item.qty_in_stock) * Number(item.unit_value_kes))}</b>
                                                </p>
                                            </div>
                                        );
                                    })}
                                    {inventory.length === 0 && <p className="col-span-full p-6 text-center text-xs text-slate-400">No inventory items yet.</p>}
                                </div>

                                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                                    <h5 className="text-xs font-black uppercase tracking-wider text-slate-500">Recent Store &amp; Distribution Audit Log</h5>
                                    {movements.slice(0, 12).map(m => (
                                        <div key={m.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-none">
                                            <div>
                                                <span className="font-bold text-slate-900 dark:text-white">{m.item_name}</span>
                                                <span className="text-slate-500"> · {m.movement_type.replace('_', ' ')}</span>
                                                {(m.beneficiary_name || m.staff_name || m.source_or_recipient) && (
                                                    <span className="text-indigo-600 font-semibold"> → {m.beneficiary_name || m.staff_name || m.source_or_recipient}</span>
                                                )}
                                            </div>
                                            <span className={`font-black shrink-0 ${m.movement_type === 'stock_in' || m.movement_type === 'asset_return' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {m.movement_type === 'stock_in' || m.movement_type === 'asset_return' ? '+' : '-'}{m.quantity} {m.item_unit}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 7. SPONSORS & DONOR REPORTS */}
                    {tab === 'sponsors' && (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                            <div className="space-y-4">
                                <form
                                    onSubmit={e => {
                                        e.preventDefault();
                                        runAction(async () => {
                                            await ngoService.saveSponsor(institutionId, sponsorForm);
                                            setSponsorForm({ name: '', sponsorType: 'individual', email: '', phone: '', country: 'Kenya', totalPledgedKes: '', notes: '' });
                                        }, 'Sponsor / Donor saved!');
                                    }}
                                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                                >
                                    <h4 className="font-black text-xs uppercase tracking-wider">Add Sponsor / Donor</h4>
                                    <input required placeholder="Sponsor / Foundation Name *" className="form-input w-full rounded-xl text-xs" value={sponsorForm.name} onChange={e => setSponsorForm({ ...sponsorForm, name: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-2">
                                        <select className="form-select rounded-xl text-xs" value={sponsorForm.sponsorType} onChange={e => setSponsorForm({ ...sponsorForm, sponsorType: e.target.value })}>
                                            <option value="individual">Individual Sponsor</option>
                                            <option value="institutional">Foundation / NGO</option>
                                            <option value="corporate">Corporate CSR</option>
                                            <option value="government">County / Gov Grant</option>
                                        </select>
                                        <input type="number" placeholder="Pledged (KES)" className="form-input rounded-xl text-xs" value={sponsorForm.totalPledgedKes} onChange={e => setSponsorForm({ ...sponsorForm, totalPledgedKes: e.target.value })} />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input placeholder="Phone" className="form-input rounded-xl text-xs" value={sponsorForm.phone} onChange={e => setSponsorForm({ ...sponsorForm, phone: e.target.value })} />
                                        <input placeholder="Email" className="form-input rounded-xl text-xs" value={sponsorForm.email} onChange={e => setSponsorForm({ ...sponsorForm, email: e.target.value })} />
                                    </div>
                                    <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase disabled:opacity-50">Save Donor</button>
                                </form>

                                <form
                                    onSubmit={e => {
                                        e.preventDefault();
                                        runAction(async () => {
                                            await ngoService.recordGrant(institutionId, grantForm);
                                            setGrantForm({ ...grantForm, amountKes: '', referenceNo: '', notes: '' });
                                        }, 'Grant / Donation recorded!');
                                    }}
                                    className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                                >
                                    <h4 className="font-black text-xs uppercase tracking-wider">Record Grant / Donation Received</h4>
                                    <select className="form-select w-full rounded-xl text-xs" value={grantForm.sponsorId} onChange={e => setGrantForm({ ...grantForm, sponsorId: e.target.value })}>
                                        <option value="">— Select Donor —</option>
                                        {sponsors.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                    <select className="form-select w-full rounded-xl text-xs" value={grantForm.programId} onChange={e => setGrantForm({ ...grantForm, programId: e.target.value })}>
                                        <option value="">— Unrestricted / General Fund —</option>
                                        {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                    </select>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input required type="number" min="1" placeholder="Amount (KES) *" className="form-input rounded-xl text-xs" value={grantForm.amountKes} onChange={e => setGrantForm({ ...grantForm, amountKes: e.target.value })} />
                                        <input placeholder="Bank / M-Pesa Ref" className="form-input rounded-xl text-xs font-mono" value={grantForm.referenceNo} onChange={e => setGrantForm({ ...grantForm, referenceNo: e.target.value })} />
                                    </div>
                                    <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase disabled:opacity-50">Record Funds In</button>
                                </form>
                            </div>

                            <div className="lg:col-span-2 space-y-4">
                                <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                                    <h4 className="font-black text-sm uppercase tracking-wider">Donor Audit Exports (CSV)</h4>
                                    <div className="flex flex-wrap gap-2">
                                        <button type="button" onClick={() => exportNgoCsv('ngo-disbursements.csv', ['Date', 'Beneficiary', 'Type', 'Program', 'Term', 'Amount KES', 'Method', 'Ref', 'Status'], disbursements.map(d => [d.disbursed_date, d.beneficiary_name, d.disbursement_type, d.program_name, d.academic_term, d.amount_kes, d.payment_method, d.payment_ref, d.status]))}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-black uppercase">
                                            <Download className="w-3.5 h-3.5" /> Disbursements CSV
                                        </button>
                                        <button type="button" onClick={() => exportNgoCsv('ngo-cash-expenses.csv', ['Date', 'Category', 'Description', 'Program', 'Method', 'Voucher', 'Payee', 'Amount KES'], expenses.map(e => [e.expense_date, e.category, e.description, e.program_name, e.payment_method, e.voucher_no, e.payee_name, e.amount_kes]))}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-black uppercase">
                                            <Download className="w-3.5 h-3.5" /> Cash Expenses CSV
                                        </button>
                                        <button type="button" onClick={() => exportNgoCsv(`ngo-payroll-${payMonth}.csv`, ['Month', 'Staff', 'Role', 'Program', 'Gross', 'PAYE', 'NSSF', 'SHIF', 'Levy', 'Net Pay', 'Status', 'Ref'], payroll.map(p => [p.pay_month, p.staff_name, p.role_title, p.program_name, p.gross_salary_kes, p.paye_kes, p.nssf_kes, p.shif_kes, p.housing_levy_kes, p.net_pay_kes, p.status, p.payment_ref]))}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-black uppercase">
                                            <Download className="w-3.5 h-3.5" /> Payroll CSV
                                        </button>
                                        <button type="button" onClick={() => exportNgoCsv('ngo-relief-distributions.csv', ['Date', 'Item', 'Movement', 'Qty', 'Unit', 'Beneficiary/Staff', 'Program', 'Ref'], movements.map(m => [m.movement_date, m.item_name, m.movement_type, m.quantity, m.item_unit, m.beneficiary_name || m.staff_name || m.source_or_recipient, m.program_name, m.reference_no]))}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 text-xs font-black uppercase">
                                            <Download className="w-3.5 h-3.5" /> Relief Stock CSV
                                        </button>
                                    </div>
                                </div>

                                <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                                    <h4 className="font-black text-xs uppercase tracking-wider text-slate-500">Recent Grants &amp; Donor Contributions ({grants.length})</h4>
                                    {grants.map(g => (
                                        <div key={g.id} className="flex items-center justify-between gap-2 text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-none">
                                            <div>
                                                <p className="font-black text-slate-900 dark:text-white">{g.sponsor_name || 'Direct Donor'}</p>
                                                <p className="text-[11px] text-slate-500">{g.program_name || 'General Fund'} · {g.received_date} {g.reference_no ? `· Ref: ${g.reference_no}` : ''}</p>
                                            </div>
                                            <span className="font-black text-emerald-600">+{fmt(g.amount_kes)}</span>
                                        </div>
                                    ))}
                                    {grants.length === 0 && <p className="text-xs text-slate-400 py-4 text-center">No grants recorded yet.</p>}
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Beneficiary Support History Drawer / Modal */}
            {selectedBen && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4" onClick={() => setSelectedBen(null)}>
                    <div className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase">{selectedBen.beneficiary_type.replace('_', ' ')}</span>
                                <h4 className="text-lg font-black mt-1">{selectedBen.full_name}</h4>
                                <p className="text-xs text-slate-500">{selectedBen.program_name || 'General Fund'} · {selectedBen.location || 'Kenya'} {selectedBen.phone ? `· ${selectedBen.phone}` : ''}</p>
                            </div>
                            <button type="button" onClick={() => setSelectedBen(null)} className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800"><X className="w-4 h-4" /></button>
                        </div>
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Cash &amp; Fee Disbursements</p>
                            {disbursements.filter(d => d.beneficiary_id === selectedBen.id).map(d => (
                                <div key={d.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-xs">
                                    <span>{d.disbursed_date} · {d.disbursement_type.replace('_', ' ')} {d.academic_term ? `(${d.academic_term})` : ''}</span>
                                    <span className="font-black text-emerald-600">{fmt(d.amount_kes)} ({d.status})</span>
                                </div>
                            ))}
                            {disbursements.filter(d => d.beneficiary_id === selectedBen.id).length === 0 && <p className="text-xs text-slate-400">No cash disbursements yet.</p>}
                        </div>
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">In-Kind Relief Items Issued</p>
                            {movements.filter(m => m.beneficiary_id === selectedBen.id).map(m => (
                                <div key={m.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between text-xs">
                                    <span>{m.movement_date} · {m.item_name}</span>
                                    <span className="font-black text-indigo-600">{m.quantity} {m.item_unit}</span>
                                </div>
                            ))}
                            {movements.filter(m => m.beneficiary_id === selectedBen.id).length === 0 && <p className="text-xs text-slate-400">No relief items issued yet.</p>}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NgoManagementSuite;
