// NGO Sponsorship Programs, Beneficiaries, Cash Expenses, Staff Payroll & Inventory Service
import { apiService } from './apiService';

export interface NgoProgram {
    id: string;
    name: string;
    program_type: string;
    donor_name?: string | null;
    budget_kes: number;
    start_date?: string | null;
    end_date?: string | null;
    status: string;
    description?: string | null;
    disbursed_kes: number;
    expenses_kes: number;
    salaries_kes: number;
    total_spent_kes: number;
    beneficiary_count: number;
}

export interface NgoSponsor {
    id: string;
    name: string;
    sponsor_type: 'individual' | 'institutional' | 'corporate' | 'government' | string;
    email?: string | null;
    phone?: string | null;
    country?: string | null;
    total_pledged_kes: number;
    notes?: string | null;
}

export interface NgoGrant {
    id: string;
    sponsor_id?: string | null;
    sponsor_name?: string | null;
    program_id?: string | null;
    program_name?: string | null;
    amount_kes: number;
    payment_method: string;
    reference_no?: string | null;
    received_date: string;
    notes?: string | null;
}

export interface NgoBeneficiary {
    id: string;
    program_id?: string | null;
    program_name?: string | null;
    sponsor_id?: string | null;
    sponsor_name?: string | null;
    beneficiary_type: 'student' | 'community_project' | 'group' | 'household' | string;
    full_name: string;
    phone?: string | null;
    location?: string | null;
    status: string;
    metadata: Record<string, any>;
    created_at: string;
}

export interface NgoDisbursement {
    id: string;
    program_id?: string | null;
    program_name?: string | null;
    beneficiary_id?: string | null;
    beneficiary_name?: string | null;
    beneficiary_type?: string | null;
    disbursement_type: string;
    amount_kes: number;
    payment_method: string;
    payment_ref?: string | null;
    recipient_account?: string | null;
    academic_term?: string | null;
    status: 'pending' | 'approved' | 'paid' | 'rejected' | string;
    notes?: string | null;
    disbursed_date: string;
}

export interface NgoExpense {
    id: string;
    program_id?: string | null;
    program_name?: string | null;
    category: string;
    description: string;
    amount_kes: number;
    payment_method: string;
    voucher_no?: string | null;
    payee_name?: string | null;
    is_float_topup: boolean;
    status: string;
    expense_date: string;
}

export interface NgoStaffMember {
    id: string;
    program_id?: string | null;
    program_name?: string | null;
    full_name: string;
    role_title: string;
    employment_type: 'full_time' | 'contract' | 'volunteer' | string;
    phone?: string | null;
    mpesa_number?: string | null;
    bank_account?: string | null;
    kra_pin?: string | null;
    nssf_no?: string | null;
    shif_no?: string | null;
    gross_salary_kes: number;
    default_allowance_kes: number;
    status: string;
}

export interface NgoPayrollItem {
    id: string;
    staff_id: string;
    staff_name: string;
    role_title: string;
    employment_type: string;
    mpesa_number?: string | null;
    program_id?: string | null;
    program_name?: string | null;
    pay_month: string;
    gross_salary_kes: number;
    allowances_kes: number;
    paye_kes: number;
    nssf_kes: number;
    shif_kes: number;
    housing_levy_kes: number;
    other_deductions_kes: number;
    net_pay_kes: number;
    status: 'draft' | 'approved' | 'paid' | string;
    payment_method?: string | null;
    payment_ref?: string | null;
    paid_at?: string | null;
}

export interface NgoInventoryItem {
    id: string;
    program_id?: string | null;
    program_name?: string | null;
    sku?: string | null;
    name: string;
    category: string;
    unit: string;
    qty_in_stock: number;
    reorder_level: number;
    unit_value_kes: number;
    location?: string | null;
    notes?: string | null;
}

export interface NgoInventoryMovement {
    id: string;
    item_id: string;
    item_name: string;
    item_unit: string;
    movement_type: 'stock_in' | 'distribute' | 'asset_assign' | 'asset_return' | 'adjustment' | string;
    quantity: number;
    unit_value_kes: number;
    program_name?: string | null;
    beneficiary_id?: string | null;
    beneficiary_name?: string | null;
    staff_name?: string | null;
    source_or_recipient?: string | null;
    reference_no?: string | null;
    notes?: string | null;
    movement_date: string;
}

export interface NgoOverviewData {
    programs: NgoProgram[];
    sponsors: NgoSponsor[];
    grants: NgoGrant[];
    beneficiaries: NgoBeneficiary[];
    disbursements: NgoDisbursement[];
    expenses: NgoExpense[];
    staff: NgoStaffMember[];
    payroll: NgoPayrollItem[];
    inventory: NgoInventoryItem[];
    movements: NgoInventoryMovement[];
    kpis: {
        totalGrantsReceived: number;
        totalDisbursed: number;
        totalExpensesPaid: number;
        totalPayrollPaid: number;
        remainingBalance: number;
        pettyCashBalance: number;
        totalStoreValue: number;
        lowStockCount: number;
        beneficiaryCounts: {
            total: number;
            students: number;
            projects: number;
            groups: number;
            households: number;
        };
    };
}

async function ngoApi<T = any>(url: string, init?: RequestInit): Promise<T> {
    const token = await apiService.getAuthToken().catch(() => null);
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string> || {}) };
    if (token && !headers['Authorization']) headers['Authorization'] = `Bearer ${token}`;
    const resp = await fetch(url, { ...init, headers });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error || `NGO request failed (${resp.status})`);
    return data as T;
}

async function ngoPost<T = any>(institutionId: string, action: string, body: Record<string, any> = {}): Promise<T> {
    return ngoApi<T>(`/api/ngo-management?action=${encodeURIComponent(action)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ institutionId, action, ...body }),
    });
}

export function exportNgoCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const ngoService = {
    getOverview(institutionId: string): Promise<NgoOverviewData> {
        return ngoApi<NgoOverviewData>(`/api/ngo-management?action=overview&institutionId=${encodeURIComponent(institutionId)}`);
    },
    saveProgram(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_program', payload);
    },
    saveSponsor(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_sponsor', payload);
    },
    recordGrant(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'record_grant', payload);
    },
    saveBeneficiary(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_beneficiary', payload);
    },
    saveDisbursement(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_disbursement', payload);
    },
    updateDisbursementStatus(institutionId: string, id: string, status: string, paymentRef?: string, approvedBy?: string) {
        return ngoPost(institutionId, 'update_disbursement_status', { id, status, paymentRef, approvedBy });
    },
    saveExpense(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_expense', payload);
    },
    updateExpenseStatus(institutionId: string, id: string, status: string, approvedBy?: string) {
        return ngoPost(institutionId, 'update_expense_status', { id, status, approvedBy });
    },
    saveStaff(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_staff', payload);
    },
    generatePayroll(institutionId: string, payMonth: string) {
        return ngoPost<{ ok: boolean; payMonth: string; generated: number }>(institutionId, 'generate_payroll', { payMonth });
    },
    markPayrollStatus(institutionId: string, id: string, status: string, paymentMethod?: string, paymentRef?: string) {
        return ngoPost(institutionId, 'mark_payroll_status', { id, status, paymentMethod, paymentRef });
    },
    saveInventoryItem(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'save_inventory_item', payload);
    },
    recordInventoryMovement(institutionId: string, payload: Record<string, any>) {
        return ngoPost(institutionId, 'record_inventory_movement', payload);
    },
};
