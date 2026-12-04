import type { FinancialYearPeriod } from './financialYearLock.ts';
import { parseFeeBuilderAmount } from './feeStructureBuilderUtils.ts';
import type { VoteHeadAllocationItem } from './voteheadAllocationUtils.ts';

export interface DemoSemester {
    id: 't1' | 't2' | 't3';
    name: string;
}

export interface DemoVoteheadMeta {
    id: string;
    label: string;
    priorityLabel: string;
}

export interface DemoFeePreset {
    id: 'boarder' | 'day' | 'day_transport';
    label: string;
    subtitle: string;
    amounts: Record<string, Record<string, number>>;
}

export interface DemoFinanceStudent {
    id: string;
    name: string;
    admissionNumber: string;
    className: string;
    stream: string;
    boardingType: 'Boarder' | 'Day Scholar' | 'Day + Transport';
    presetId: 'boarder' | 'day' | 'day_transport';
    openingBalance: number;
    bursaryCredit: number;
    bursaryLabel?: string;
    parentPhone: string;
}

export interface DemoFinanceInvoiceItem {
    description: string;
    amount: number;
}

export interface DemoFinanceInvoice {
    id: string;
    invoiceNumber: string;
    studentId: string;
    studentName: string;
    term: string;
    date: string;
    dueDate: string;
    status: 'pending' | 'partial' | 'paid' | 'cancelled';
    items: DemoFinanceInvoiceItem[];
    totalAmount: number;
}

export interface DemoFinanceReceipt {
    id: string;
    receiptNumber: string;
    studentId: string;
    studentName: string;
    admissionNumber: string;
    className: string;
    amountPaid: number;
    date: string;
    paymentMethod: 'M-Pesa' | 'KCB Bank' | 'Co-op Bank' | 'Cash';
    reference: string;
    allocations?: VoteHeadAllocationItem[];
    smsPreview?: string;
}

export interface DemoFinanceExpense {
    id: string;
    date: string;
    description: string;
    category: string;
    amount: number;
    referenceNumber: string;
    paymentMethod: string;
}

export interface DemoStatementRow {
    date: string;
    ref: string;
    particulars: string;
    debit: number;
    credit: number;
    balance: number;
    kind: 'opening' | 'invoice' | 'bursary' | 'receipt';
}

export interface SchoolFinanceDemoBundle {
    institutionName: string;
    voteheads: DemoVoteheadMeta[];
    voteheadPriorities: string[];
    semesters: DemoSemester[];
    presets: DemoFeePreset[];
    students: DemoFinanceStudent[];
    invoices: DemoFinanceInvoice[];
    receipts: DemoFinanceReceipt[];
    expenses: DemoFinanceExpense[];
    financialYears: FinancialYearPeriod[];
}

export const DEMO_SEMESTERS: DemoSemester[] = [
    { id: 't1', name: 'Term 1' },
    { id: 't2', name: 'Term 2' },
    { id: 't3', name: 'Term 3' },
];

export const DEMO_VOTEHEADS: DemoVoteheadMeta[] = [
    { id: 'tuition', label: 'Tuition & Academic Fees', priorityLabel: 'Tuition & Academic Fees' },
    { id: 'boarding', label: 'Boarding & Hostel', priorityLabel: 'Boarding & Hostel' },
    { id: 'transport', label: 'Transport & Bus Route', priorityLabel: 'Transport & Bus' },
    { id: 'lunch', label: 'Lunch & Meals', priorityLabel: 'Lunch & Meals' },
    { id: 'exams', label: 'Exams & Assessments', priorityLabel: 'Exams & Assessments' },
    { id: 'activity', label: 'Activity & Co-Curricular', priorityLabel: 'Activity & Co-Curricular' },
];

export const DEMO_VOTEHEAD_PRIORITIES: string[] = DEMO_VOTEHEADS.map(v => v.priorityLabel);

export const DEMO_FEE_PRESETS: DemoFeePreset[] = [
    {
        id: 'boarder',
        label: 'Boarder (Secondary)',
        subtitle: 'Full boarding, tuition, meals, labs & exam fees',
        amounts: {
            tuition: { t1: 14500, t2: 12000, t3: 9500 },
            boarding: { t1: 9500, t2: 9500, t3: 8000 },
            transport: { t1: 0, t2: 0, t3: 0 },
            lunch: { t1: 3500, t2: 3500, t3: 3000 },
            exams: { t1: 1800, t2: 1800, t3: 2200 },
            activity: { t1: 1200, t2: 1200, t3: 800 },
        },
    },
    {
        id: 'day',
        label: 'Day Scholar (CBC / JSS)',
        subtitle: 'Core tuition, hot lunch, CBC assessments & clubs',
        amounts: {
            tuition: { t1: 11000, t2: 9500, t3: 8500 },
            boarding: { t1: 0, t2: 0, t3: 0 },
            transport: { t1: 0, t2: 0, t3: 0 },
            lunch: { t1: 4000, t2: 4000, t3: 3500 },
            exams: { t1: 1500, t2: 1500, t3: 1800 },
            activity: { t1: 1000, t2: 1000, t3: 800 },
        },
    },
    {
        id: 'day_transport',
        label: 'Day + School Bus',
        subtitle: 'Day scholar package plus morning & evening route bus',
        amounts: {
            tuition: { t1: 11000, t2: 9500, t3: 8500 },
            boarding: { t1: 0, t2: 0, t3: 0 },
            transport: { t1: 5500, t2: 5500, t3: 5500 },
            lunch: { t1: 4000, t2: 4000, t3: 3500 },
            exams: { t1: 1500, t2: 1500, t3: 1800 },
            activity: { t1: 1000, t2: 1000, t3: 800 },
        },
    },
];

export const buildInvoiceItemsFromPreset = (
    amountsByVotehead: Record<string, Record<string, any>>,
    termKey: 't1' | 't2' | 't3' = 't1'
): DemoFinanceInvoiceItem[] => {
    const items: DemoFinanceInvoiceItem[] = [];
    for (const vh of DEMO_VOTEHEADS) {
        const amt = parseFeeBuilderAmount(amountsByVotehead?.[vh.id]?.[termKey]);
        if (amt > 0) {
            items.push({ description: vh.label, amount: amt });
        }
    }
    return items;
};

export const buildSchoolFinanceDemoBundle = (
    institutionName: string = "ST. MARY'S MODEL ACADEMY"
): SchoolFinanceDemoBundle => {
    const presetMap = Object.fromEntries(DEMO_FEE_PRESETS.map(p => [p.id, p]));

    const students: DemoFinanceStudent[] = [
        {
            id: 'fin_st_1',
            name: 'FaithChebet Kiprotich',
            admissionNumber: '4102',
            className: 'Form 3 North',
            stream: 'North',
            boardingType: 'Boarder',
            presetId: 'boarder',
            openingBalance: 4500,
            bursaryCredit: 5000,
            bursaryLabel: 'CDF Constituency Bursary',
            parentPhone: '0712 340 102',
        },
        {
            id: 'fin_st_2',
            name: 'Brian Omondi Otieno',
            admissionNumber: '4108',
            className: 'Form 4 East',
            stream: 'East',
            boardingType: 'Boarder',
            presetId: 'boarder',
            openingBalance: 0,
            bursaryCredit: 0,
            parentPhone: '0722 819 440',
        },
        {
            id: 'fin_st_3',
            name: 'Amina Hassan Mohamed',
            admissionNumber: '4115',
            className: 'Grade 8 Central',
            stream: 'Central',
            boardingType: 'Day + Transport',
            presetId: 'day_transport',
            openingBalance: 2000,
            bursaryCredit: 0,
            parentPhone: '0733 512 908',
        },
        {
            id: 'fin_st_4',
            name: 'Kelvin Mwangi Njoroge',
            admissionNumber: '4121',
            className: 'Grade 7 West',
            stream: 'West',
            boardingType: 'Day Scholar',
            presetId: 'day',
            openingBalance: 0,
            bursaryCredit: 3500,
            bursaryLabel: 'GOK Capitation / Scholarship',
            parentPhone: '0701 664 218',
        },
        {
            id: 'fin_st_5',
            name: 'Sharon Wanjiku Kamau',
            admissionNumber: '4129',
            className: 'Form 2 South',
            stream: 'South',
            boardingType: 'Boarder',
            presetId: 'boarder',
            openingBalance: -1500,
            bursaryCredit: 0,
            parentPhone: '0790 223 115',
        },
        {
            id: 'fin_st_6',
            name: 'Daniel Kipchirchir Ruto',
            admissionNumber: '4134',
            className: 'Grade 9 Alpha',
            stream: 'Alpha',
            boardingType: 'Day + Transport',
            presetId: 'day_transport',
            openingBalance: 3200,
            bursaryCredit: 0,
            parentPhone: '0718 905 331',
        },
    ];

    const invoices: DemoFinanceInvoice[] = students.map((st, idx) => {
        const items = buildInvoiceItemsFromPreset(presetMap[st.presetId].amounts, 't1');
        const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
        return {
            id: `inv_2026_t1_${idx + 1}`,
            invoiceNumber: `INV-2026-${String(101 + idx).padStart(4, '0')}`,
            studentId: st.id,
            studentName: st.name,
            term: 'Term 1 2026',
            date: '2026-01-12',
            dueDate: '2026-02-15',
            status: st.id === 'fin_st_2' || st.id === 'fin_st_5' ? 'paid' : 'partial',
            items,
            totalAmount,
        };
    });

    const receipts: DemoFinanceReceipt[] = [
        {
            id: 'rc_demo_1',
            receiptNumber: 'RCP-2026-0841',
            studentId: 'fin_st_1',
            studentName: 'FaithChebet Kiprotich',
            admissionNumber: '4102',
            className: 'Form 3 North',
            amountPaid: 18000,
            date: '2026-01-18',
            paymentMethod: 'M-Pesa',
            reference: 'UAB7K9P2L1',
            allocations: [
                { voteHead: 'Tuition & Academic Fees', amount: 14500, invoiceId: 'inv_2026_t1_1', description: 'Tuition & Academic Fees' },
                { voteHead: 'Boarding & Hostel', amount: 3500, invoiceId: 'inv_2026_t1_1', description: 'Boarding & Hostel' },
            ],
        },
        {
            id: 'rc_demo_2',
            receiptNumber: 'RCP-2026-0842',
            studentId: 'fin_st_2',
            studentName: 'Brian Omondi Otieno',
            admissionNumber: '4108',
            className: 'Form 4 East',
            amountPaid: 30500,
            date: '2026-01-20',
            paymentMethod: 'KCB Bank',
            reference: 'KCB-FT-99281',
            allocations: [
                { voteHead: 'Tuition & Academic Fees', amount: 14500, invoiceId: 'inv_2026_t1_2', description: 'Tuition & Academic Fees' },
                { voteHead: 'Boarding & Hostel', amount: 9500, invoiceId: 'inv_2026_t1_2', description: 'Boarding & Hostel' },
                { voteHead: 'Lunch & Meals', amount: 3500, invoiceId: 'inv_2026_t1_2', description: 'Lunch & Meals' },
                { voteHead: 'Exams & Assessments', amount: 1800, invoiceId: 'inv_2026_t1_2', description: 'Exams & Assessments' },
                { voteHead: 'Activity & Co-Curricular', amount: 1200, invoiceId: 'inv_2026_t1_2', description: 'Activity & Co-Curricular' },
            ],
        },
        {
            id: 'rc_demo_3',
            receiptNumber: 'RCP-2026-0843',
            studentId: 'fin_st_3',
            studentName: 'Amina Hassan Mohamed',
            admissionNumber: '4115',
            className: 'Grade 8 Central',
            amountPaid: 15000,
            date: '2026-01-24',
            paymentMethod: 'M-Pesa',
            reference: 'UAC4R3T8W9',
            allocations: [
                { voteHead: 'Tuition & Academic Fees', amount: 11000, invoiceId: 'inv_2026_t1_3', description: 'Tuition & Academic Fees' },
                { voteHead: 'Transport & Bus', amount: 4000, invoiceId: 'inv_2026_t1_3', description: 'Transport & Bus Route' },
            ],
        },
        {
            id: 'rc_demo_4',
            receiptNumber: 'RCP-2026-0844',
            studentId: 'fin_st_4',
            studentName: 'Kelvin Mwangi Njoroge',
            admissionNumber: '4121',
            className: 'Grade 7 West',
            amountPaid: 14000,
            date: '2026-02-02',
            paymentMethod: 'Co-op Bank',
            reference: 'COOP-44102',
        },
        {
            id: 'rc_demo_5',
            receiptNumber: 'RCP-2026-0845',
            studentId: 'fin_st_5',
            studentName: 'Sharon Wanjiku Kamau',
            admissionNumber: '4129',
            className: 'Form 2 South',
            amountPaid: 31500,
            date: '2026-02-05',
            paymentMethod: 'M-Pesa',
            reference: 'UBD2X7M5Q4',
        },
    ];

    const expenses: DemoFinanceExpense[] = [
        {
            id: 'exp_1',
            date: '2026-01-25',
            description: 'Term 1 Maize, Beans & Kitchen Supplies',
            category: 'Boarding & Catering',
            amount: 28500,
            referenceNumber: 'PV-2026-014',
            paymentMethod: 'Bank Transfer',
        },
        {
            id: 'exp_2',
            date: '2026-02-03',
            description: 'Kenya Power & Municipal Water Utilities',
            category: 'Utilities & Operations',
            amount: 12400,
            referenceNumber: 'PV-2026-019',
            paymentMethod: 'M-Pesa Paybill',
        },
        {
            id: 'exp_3',
            date: '2026-02-08',
            description: 'Computer Lab Desktops & Projector Equipment',
            category: 'ICT Equipment',
            amount: 24000,
            referenceNumber: 'PV-2026-022',
            paymentMethod: 'KCB Cheque',
        },
        {
            id: 'exp_4',
            date: '2026-02-12',
            description: 'Co-op Standing Order Loan Repayment',
            category: 'Bank Loan Repayment',
            amount: 18000,
            referenceNumber: 'PV-2026-027',
            paymentMethod: 'Standing Order',
        },
    ];

    const financialYears: FinancialYearPeriod[] = [
        {
            id: 'fy_2025',
            name: 'FY 2025 (Audited)',
            startDate: '2025-01-01',
            endDate: '2025-12-31',
            status: 'Closed',
            isConfigured: true,
        },
        {
            id: 'fy_2026',
            name: 'FY 2026 (Current)',
            startDate: '2026-01-01',
            endDate: '2026-12-31',
            status: 'Active',
            isConfigured: true,
        },
    ];

    return {
        institutionName,
        voteheads: DEMO_VOTEHEADS,
        voteheadPriorities: DEMO_VOTEHEAD_PRIORITIES,
        semesters: DEMO_SEMESTERS,
        presets: DEMO_FEE_PRESETS,
        students,
        invoices,
        receipts,
        expenses,
        financialYears,
    };
};

export const buildStudentDemoStatement = (
    student: DemoFinanceStudent,
    invoices: DemoFinanceInvoice[],
    receipts: DemoFinanceReceipt[]
): { rows: DemoStatementRow[]; totalBilled: number; totalPaid: number; balance: number; pctPaid: number } => {
    const rawEntries: Array<Omit<DemoStatementRow, 'balance'>> = [];

    if (student.openingBalance !== 0) {
        rawEntries.push({
            date: '2026-01-01',
            ref: 'OPEN-B/F',
            particulars: student.openingBalance > 0 ? 'Balance Brought Forward (2025)' : 'Prepaid Credit Brought Forward (2025)',
            debit: student.openingBalance > 0 ? student.openingBalance : 0,
            credit: student.openingBalance < 0 ? Math.abs(student.openingBalance) : 0,
            kind: 'opening',
        });
    }

    invoices
        .filter(inv => inv.studentId === student.id && inv.status !== 'cancelled')
        .forEach(inv => {
            rawEntries.push({
                date: inv.date,
                ref: inv.invoiceNumber,
                particulars: `${inv.term} Tuition & Fee Invoice`,
                debit: Number(inv.totalAmount || 0),
                credit: 0,
                kind: 'invoice',
            });
        });

    if (student.bursaryCredit > 0) {
        rawEntries.push({
            date: '2026-01-16',
            ref: 'BURS-2026',
            particulars: student.bursaryLabel || 'Bursary / Scholarship Award',
            debit: 0,
            credit: student.bursaryCredit,
            kind: 'bursary',
        });
    }

    receipts
        .filter(r => r.studentId === student.id)
        .forEach(r => {
            rawEntries.push({
                date: r.date,
                ref: r.receiptNumber,
                particulars: `${r.paymentMethod} Payment (${r.reference})`,
                debit: 0,
                credit: Number(r.amountPaid || 0),
                kind: 'receipt',
            });
        });

    rawEntries.sort((a, b) => a.date.localeCompare(b.date));

    let running = 0;
    let totalBilled = 0;
    let totalPaid = 0;

    const rows: DemoStatementRow[] = rawEntries.map(entry => {
        totalBilled += entry.debit;
        totalPaid += entry.credit;
        running = running + entry.debit - entry.credit;
        return {
            ...entry,
            balance: running,
        };
    });

    const pctPaid = totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 100;

    return {
        rows,
        totalBilled,
        totalPaid,
        balance: running,
        pctPaid,
    };
};
