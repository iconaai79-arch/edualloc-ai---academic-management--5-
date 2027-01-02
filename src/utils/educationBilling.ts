import type {
    EducationModuleRateConfig,
    Institution,
    StandaloneEmployeeBillingCycle,
    StudentBillingCycle,
    SubscriptionConfig,
} from '../types';

export interface EducationBillableModuleDef {
    id: string;
    label: string;
    description: string;
    legacySubConfigKey?: 'libraryCostPerStudent' | 'boardingCostPerStudent' | 'transportCostPerStudent';
}

export const STUDENT_BILLING_CYCLE_OPTIONS: Array<{ value: StudentBillingCycle; label: string; shortLabel: string }> = [
    { value: 'per_student_month', label: 'Per Student / Month', shortLabel: '/student/mo' },
    { value: 'per_student_term', label: 'Per Student / Term', shortLabel: '/student/term' },
    { value: 'per_student_year', label: 'Per Student / Year', shortLabel: '/student/yr' },
];

export const HR_PAYROLL_BILLING_CYCLE_OPTIONS: Array<{ value: StandaloneEmployeeBillingCycle; label: string; shortLabel: string }> = [
    { value: 'per_employee_month', label: 'Per Employee / Month', shortLabel: '/employee/mo' },
    { value: 'per_employee_year', label: 'Per Employee / Year', shortLabel: '/employee/yr' },
];

export const EDUCATION_BILLABLE_MODULES: EducationBillableModuleDef[] = [
    { id: 'academics', label: 'Academics & Exams', description: 'Curriculum, grading, report cards & exam processing' },
    { id: 'timetable', label: 'Timetable & Scheduling', description: 'Master course & class timetable generation' },
    { id: 'finance', label: 'Finance & Fee Management', description: 'Invoicing, receipts, fee structures & M-Pesa reconciliation' },
    { id: 'library', label: 'Library Management', description: 'Book catalog, borrowing & returns', legacySubConfigKey: 'libraryCostPerStudent' },
    { id: 'boarding', label: 'Boarding & Dormitories', description: 'Hostel beds, allocations & roll call', legacySubConfigKey: 'boardingCostPerStudent' },
    { id: 'transport', label: 'Transport & Fleet', description: 'Bus routes, GPS tracking & parent onboarding', legacySubConfigKey: 'transportCostPerStudent' },
    { id: 'school_store', label: 'Inventory & School Store', description: 'Stock, uniforms, stationery & requisitions' },
    { id: 'attendance', label: 'Attendance & Biometrics', description: 'Daily student roll call & biometric integration' },
    { id: 'enrollment_manager', label: 'Enrollment & Admissions', description: 'Admissions pipeline, intake & student onboarding' },
    { id: 'events', label: 'Events & Calendar', description: 'School events, announcements & term calendar' },
    { id: 'parent_portal', label: 'Parent & Student Portal', description: 'Guardian fee statements, results & messaging' },
    { id: 'alumni', label: 'Alumnae / Alumni Network', description: 'Alumni directory, chapters & fundraising' },
    { id: 'his', label: 'Health / Sickbay (HIS)', description: 'Student clinic visits, prescriptions & medical records' },
];

export function getBillingCycleLabel(cycle?: StudentBillingCycle): string {
    return STUDENT_BILLING_CYCLE_OPTIONS.find(o => o.value === cycle)?.label || 'Per Student / Month';
}

export function getBillingCycleShortLabel(cycle?: StudentBillingCycle): string {
    return STUDENT_BILLING_CYCLE_OPTIONS.find(o => o.value === cycle)?.shortLabel || '/student/mo';
}

export function getModuleBaseRate(subConfig: SubscriptionConfig | undefined, moduleId: string): EducationModuleRateConfig {
    const defaultCycle: StudentBillingCycle = subConfig?.studentBillingCycle || 'per_student_month';
    const configured = subConfig?.educationModuleRates?.[moduleId];
    if (configured) {
        return {
            rate: Number(configured.rate || 0),
            billingCycle: configured.billingCycle || defaultCycle,
        };
    }

    const modDef = EDUCATION_BILLABLE_MODULES.find(m => m.id === moduleId);
    if (modDef?.legacySubConfigKey && subConfig) {
        return {
            rate: Number(subConfig[modDef.legacySubConfigKey] || 0),
            billingCycle: defaultCycle,
        };
    }

    return { rate: 0, billingCycle: defaultCycle };
}

export function getInstitutionModuleRate(
    institution: Institution | undefined,
    subConfig: SubscriptionConfig | undefined,
    moduleId: string
): EducationModuleRateConfig {
    const base = getModuleBaseRate(subConfig, moduleId);
    const customMod = institution?.customModulePricing?.[moduleId] || (institution as any)?.custom_module_pricing?.[moduleId];
    if (!customMod) return base;

    const rate = customMod.perStudent !== undefined ? Number(customMod.perStudent) : base.rate;
    const billingCycle = (customMod.billingCycle as StudentBillingCycle) || institution?.studentBillingCycle || base.billingCycle;
    return { rate, billingCycle };
}

export function getStandaloneHrPayrollRate(
    institution: Institution | undefined,
    subConfig: SubscriptionConfig | undefined
): { rate: number; billingCycle: StandaloneEmployeeBillingCycle } {
    const baseRate = Number(subConfig?.hrPayrollCostPerEmployee || 0);
    const baseCycle: StandaloneEmployeeBillingCycle = subConfig?.hrPayrollBillingCycle || 'per_employee_month';
    const customMod = institution?.customModulePricing?.hr_payroll || (institution as any)?.custom_module_pricing?.hr_payroll;
    if (!customMod) return { rate: baseRate, billingCycle: baseCycle };

    const rate = customMod.perEmployee !== undefined ? Number(customMod.perEmployee) : baseRate;
    const billingCycle: StandaloneEmployeeBillingCycle =
        customMod.billingCycle === 'per_employee_year' || customMod.billingCycle === 'per_employee_month'
            ? customMod.billingCycle
            : baseCycle;
    return { rate, billingCycle };
}

export function isStandaloneHrPayrollInstitution(institution: Institution | undefined): boolean {
    if (!institution) return false;
    const instType = (institution.institutionType || '').toLowerCase();
    const subType = (institution.businessSubType || '').toLowerCase();
    const category = ((institution as any).category || '').toLowerCase();
    if (
        instType.includes('hr') ||
        instType.includes('payroll') ||
        subType.includes('hr') ||
        subType.includes('payroll') ||
        category.includes('hr') ||
        category.includes('payroll')
    ) {
        return true;
    }
    // Standalone hr_payroll module state (active/trial) on non-education or explicitly standalone tenants
    const hrState = institution.moduleStates?.find(m => m.moduleId === 'hr_payroll' || (m as any).module_id === 'hr_payroll');
    const hrStatus = (hrState?.status || '').toLowerCase();
    return hrStatus === 'active' || hrStatus === 'trial';
}

export function convertEmployeeRateToPlanPeriod(
    rate: number,
    rateCycle: StandaloneEmployeeBillingCycle,
    planPeriod: 'monthly' | 'quarterly' | 'yearly'
): number {
    if (!rate || rate <= 0) return 0;
    if (rateCycle === 'per_employee_month') {
        if (planPeriod === 'monthly') return rate;
        if (planPeriod === 'quarterly') return rate * 4;
        return rate * 12;
    }
    // per_employee_year
    if (planPeriod === 'monthly') return Math.round(rate / 12);
    if (planPeriod === 'quarterly') return Math.round(rate / 3);
    return rate;
}

export function convertStudentRateToPlanPeriod(
    rate: number,
    rateCycle: StudentBillingCycle,
    planPeriod: 'monthly' | 'quarterly' | 'yearly'
): number {
    if (!rate || rate <= 0) return 0;
    if (rateCycle === 'per_student_month') {
        if (planPeriod === 'monthly') return rate;
        if (planPeriod === 'quarterly') return rate * 4;
        return rate * 12;
    }
    if (rateCycle === 'per_student_term') {
        if (planPeriod === 'monthly') return Math.round(rate / 4);
        if (planPeriod === 'quarterly') return rate;
        return rate * 3;
    }
    // per_student_year
    if (planPeriod === 'monthly') return Math.round(rate / 12);
    if (planPeriod === 'quarterly') return Math.round(rate / 3);
    return rate;
}
