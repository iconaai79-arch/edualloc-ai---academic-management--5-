export interface PayrollLineItem {
    name: string;
    amount: number;
}

export interface KenyaStatutoryOptions {
    nssfUpperLimit?: number;
    nssfRate?: number;
    shifRate?: number;
    shifMin?: number;
    housingLevyRate?: number;
    personalRelief?: number;
}

export interface KenyaStatutoryBreakdown {
    grossPay: number;
    nssf: number;
    shif: number;
    housingLevy: number;
    taxablePay: number;
    grossPaye: number;
    personalRelief: number;
    paye: number;
    totalStatutory: number;
    netPay: number;
}

export interface PayslipSummary {
    basicSalary: number;
    allowancesTotal: number;
    allowancesItems: PayrollLineItem[];
    grossSalary: number;
    deductionsTotal: number;
    deductionsItems: PayrollLineItem[];
    netSalary: number;
}

/**
 * Safely sums a payroll allowances or deductions field that may be stored
 * either as a plain number or as an array of `{ name, amount }` items.
 */
export function sumPayrollLineItems(
    value: number | ReadonlyArray<{ name?: string; amount?: number | string }> | null | undefined
): number {
    if (Array.isArray(value)) {
        return value.reduce((sum, item) => {
            const amt = Number(item?.amount ?? 0);
            return sum + (Number.isFinite(amt) ? amt : 0);
        }, 0);
    }
    const num = Number(value ?? 0);
    return Number.isFinite(num) ? num : 0;
}

/**
 * Normalizes a payroll allowances or deductions field into an array of
 * `{ name, amount }` items for UI rendering and PDF breakdown.
 */
export function normalizePayrollLineItems(
    value: number | ReadonlyArray<{ name?: string; amount?: number | string }> | null | undefined,
    fallbackLabel = 'Other'
): PayrollLineItem[] {
    if (Array.isArray(value)) {
        return value
            .map(item => ({
                name: String(item?.name || fallbackLabel).trim() || fallbackLabel,
                amount: Number(item?.amount ?? 0),
            }))
            .filter(item => Number.isFinite(item.amount) && item.amount !== 0);
    }
    const num = Number(value ?? 0);
    if (Number.isFinite(num) && num > 0) {
        return [{ name: fallbackLabel, amount: num }];
    }
    return [];
}

/**
 * Computes Kenyan statutory payroll deductions (NSSF, SHIF 2.75%,
 * Affordable Housing Levy 1.5%, and progressive PAYE less Personal Relief).
 */
export function computeKenyaStatutoryDeductions(
    grossPayInput: number,
    options: KenyaStatutoryOptions = {}
): KenyaStatutoryBreakdown {
    const grossPay = Math.max(0, Number.isFinite(Number(grossPayInput)) ? Number(grossPayInput) : 0);
    const nssfUpperLimit = options.nssfUpperLimit ?? 72000;
    const nssfRate = options.nssfRate ?? 0.06;
    const shifRate = options.shifRate ?? 0.0275;
    const shifMin = options.shifMin ?? 300;
    const housingLevyRate = options.housingLevyRate ?? 0.015;
    const personalRelief = options.personalRelief ?? 2400;

    if (grossPay === 0) {
        return {
            grossPay: 0,
            nssf: 0,
            shif: 0,
            housingLevy: 0,
            taxablePay: 0,
            grossPaye: 0,
            personalRelief: 0,
            paye: 0,
            totalStatutory: 0,
            netPay: 0,
        };
    }

    const nssf = Math.round(Math.min(grossPay, nssfUpperLimit) * nssfRate);
    const shif = Math.round(Math.max(shifMin, grossPay * shifRate));
    const housingLevy = Math.round(grossPay * housingLevyRate);
    const taxablePay = Math.max(0, grossPay - nssf - shif - housingLevy);

    let remaining = taxablePay;
    let grossPaye = 0;

    const bands: Array<[number, number]> = [
        [24000, 0.10],
        [8333, 0.25],
        [467667, 0.30],
        [300000, 0.325],
        [Infinity, 0.35],
    ];

    for (const [width, rate] of bands) {
        if (remaining <= 0) break;
        const slice = Math.min(remaining, width);
        grossPaye += slice * rate;
        remaining -= slice;
    }

    grossPaye = Math.round(grossPaye);
    const paye = Math.max(0, grossPaye - personalRelief);
    const totalStatutory = nssf + shif + housingLevy + paye;
    const netPay = Math.max(0, Math.round(grossPay - totalStatutory));

    return {
        grossPay,
        nssf,
        shif,
        housingLevy,
        taxablePay,
        grossPaye,
        personalRelief,
        paye,
        totalStatutory,
        netPay,
    };
}

/**
 * Computes a normalized payslip summary from heterogeneous PayrollRecord fields.
 */
export function computePayslipSummary(record: {
    basicSalary?: number;
    basicPay?: number;
    grossSalary?: number;
    allowances?: number | ReadonlyArray<{ name?: string; amount?: number | string }>;
    deductions?: number | ReadonlyArray<{ name?: string; amount?: number | string }>;
    netSalary?: number;
    netPay?: number;
} | null | undefined): PayslipSummary {
    if (!record) {
        return {
            basicSalary: 0,
            allowancesTotal: 0,
            allowancesItems: [],
            grossSalary: 0,
            deductionsTotal: 0,
            deductionsItems: [],
            netSalary: 0,
        };
    }

    const basicSalary = Number(record.basicSalary ?? record.basicPay ?? 0) || 0;
    const allowancesItems = normalizePayrollLineItems(record.allowances, 'Allowances');
    const allowancesTotal = sumPayrollLineItems(record.allowances);
    const grossSalary = Number(record.grossSalary ?? (basicSalary + allowancesTotal)) || 0;
    const deductionsItems = normalizePayrollLineItems(record.deductions, 'Deductions');
    const deductionsTotal = sumPayrollLineItems(record.deductions);
    const computedNet = Math.max(0, grossSalary - deductionsTotal);
    const netSalary = Number(record.netSalary ?? record.netPay ?? computedNet) || 0;

    return {
        basicSalary,
        allowancesTotal,
        allowancesItems,
        grossSalary,
        deductionsTotal,
        deductionsItems,
        netSalary,
    };
}
