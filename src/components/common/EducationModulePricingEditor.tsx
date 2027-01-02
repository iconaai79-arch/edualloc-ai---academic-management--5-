import React from 'react';
import type { EducationModuleRateConfig, StudentBillingCycle, SubscriptionConfig } from '../../types';
import {
    EDUCATION_BILLABLE_MODULES,
    STUDENT_BILLING_CYCLE_OPTIONS,
    getModuleBaseRate,
} from '../../utils/educationBilling';

interface EducationModulePricingEditorProps {
    rates: Record<string, EducationModuleRateConfig>;
    baseSubConfig?: SubscriptionConfig;
    defaultBillingCycle?: StudentBillingCycle;
    enforceBaseMinimum?: boolean;
    onChange: (moduleId: string, next: EducationModuleRateConfig) => void;
    compact?: boolean;
}

export const EducationModulePricingEditor: React.FC<EducationModulePricingEditorProps> = ({
    rates,
    baseSubConfig,
    defaultBillingCycle = 'per_student_month',
    enforceBaseMinimum = false,
    onChange,
    compact = false,
}) => {
    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Education Institution Modules ({EDUCATION_BILLABLE_MODULES.length})
                </p>
                <p className="text-[10px] font-bold text-slate-400">
                    Set KES rate &amp; billing option per module
                </p>
            </div>
            <div className={`grid grid-cols-1 ${compact ? 'gap-2.5' : 'gap-3'} max-h-[380px] overflow-y-auto pr-1`}>
                {EDUCATION_BILLABLE_MODULES.map((mod) => {
                    const current = rates[mod.id] || getModuleBaseRate(baseSubConfig, mod.id);
                    const baseRate = baseSubConfig ? getModuleBaseRate(baseSubConfig, mod.id).rate : 0;
                    const rateValue = current.rate ?? 0;
                    const cycleValue = current.billingCycle || defaultBillingCycle;
                    const isBelowMin = enforceBaseMinimum && rateValue > 0 && rateValue < baseRate;

                    return (
                        <div
                            key={mod.id}
                            className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                                    {mod.label}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                    {mod.description}
                                    {enforceBaseMinimum && baseRate > 0 ? ` • Min: KES ${baseRate.toLocaleString()}` : ''}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <div className="relative w-24">
                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400">
                                        KES
                                    </span>
                                    <input
                                        type="number"
                                        min={enforceBaseMinimum ? baseRate : 0}
                                        value={rateValue}
                                        onChange={(e) =>
                                            onChange(mod.id, {
                                                rate: Number(e.target.value),
                                                billingCycle: cycleValue,
                                            })
                                        }
                                        className={`form-input text-xs font-bold pl-9 h-9 ${
                                            isBelowMin ? 'border-red-400 text-red-600 bg-red-50' : ''
                                        }`}
                                        placeholder="0"
                                    />
                                </div>
                                <select
                                    value={cycleValue}
                                    onChange={(e) =>
                                        onChange(mod.id, {
                                            rate: rateValue,
                                            billingCycle: e.target.value as StudentBillingCycle,
                                        })
                                    }
                                    className="form-select text-[11px] font-bold h-9 min-w-[155px]"
                                >
                                    {STUDENT_BILLING_CYCLE_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
