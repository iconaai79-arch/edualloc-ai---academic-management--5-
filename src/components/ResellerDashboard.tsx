import React, { useState, useEffect, useCallback } from 'react';
import type { User, Institution, CompanyDetails, MpesaTransaction, Invoice, Role, CommissionWithdrawalRequest, ResellerSmsTransaction, ResellerSubscriptionOrder, TrialExtensionLog, StudentBillingCycle, StandaloneEmployeeBillingCycle, EducationModuleRateConfig } from '../types';
import { EducationModulePricingEditor } from './common/EducationModulePricingEditor';
import { STUDENT_BILLING_CYCLE_OPTIONS, HR_PAYROLL_BILLING_CYCLE_OPTIONS, getInstitutionModuleRate, getStandaloneHrPayrollRate } from '../utils/educationBilling';
import { ResellerSubscriptionPackagesManager } from './ResellerSubscriptionPackagesManager';
import { ResellerConfigurationManager, type ResellerOnboardingDefaults } from './ResellerConfigurationManager';
import { TransactionOtpModal, type TransactionOtpRequest } from './common/TransactionOtpModal';
import { apiService } from '../services/apiService';
import { BuySMSModal } from './BuySMSModal';
import { BuildingOfficeIcon } from './icons/BuildingOfficeIcon';
import { UserGroupIcon } from './icons/UserGroupIcon';
import { ChartBarIcon } from './icons/ChartBarIcon';
import { ArrowRightOnRectangleIcon } from './icons/ArrowRightOnRectangleIcon';
import { PlusIcon } from './icons/PlusIcon';
import { LockClosedIcon } from './icons/LockClosedIcon';
import { CreditCardIcon } from './icons/CreditCardIcon';
import { InformationCircleIcon } from './icons/InformationCircleIcon';
import { BanknotesIcon } from './icons/BanknotesIcon';
import { ArrowRightIcon } from './icons/ArrowRightIcon';
import { ArrowPathIcon } from './icons/ArrowPathIcon';
import { EyeIcon } from './icons/EyeIcon';
import { XIcon } from './icons/XIcon';
import { ShieldIcon } from './icons/ShieldIcon';
import { MapPinIcon } from './icons/MapPinIcon';
import { BedIcon } from './icons/BedIcon';
import { ChatBubbleBottomCenterTextIcon } from './icons/ChatBubbleBottomCenterTextIcon';
import { BookOpenIcon } from './icons/BookOpenIcon';
import { AcademicCapIcon } from './icons/AcademicCapIcon';
import { UserIcon } from './icons/UserIcon';
import { BeakerIcon } from './icons/BeakerIcon';
import { HomeIcon } from './icons/HomeIcon';
import { ArchiveBoxIcon } from './icons/ArchiveBoxIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { TruckIcon } from './icons/TruckIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { PrinterIcon } from './icons/PrinterIcon';
import { TagIcon } from './icons/TagIcon';
import { TrendingUpIcon } from './icons/TrendingUpIcon';
import { TrashIcon } from './icons/TrashIcon';
import { CorporateInvoicingManager } from './Invoicing/CorporateInvoicingManager';

import { generateAlphanumericCode } from '../utils/stringUtils';
import { generateId, generateUserId } from '../utils/idGenerator';

interface ResellerDashboardProps {
    currentUser: User;
    currentInstitution: Institution;
    onImpersonate: (tenantId: string, initialRole?: Role | null) => void;
    companyDetails: CompanyDetails;
    transactions: MpesaTransaction[];
    invoices: Invoice[];
    institutions?: Institution[];
}

const ResellerDashboard: React.FC<ResellerDashboardProps> = ({ 
    currentUser, 
    currentInstitution, 
    onImpersonate, 
    companyDetails, 
    transactions, 
    invoices,
    institutions: propInstitutions = []
}) => {
    const targetResellerId = currentInstitution?.id || currentUser?.institutionId || '';
    const cleanId = (id?: string) => id ? String(id).replace(/^(inst_|br_)/gi, '').toLowerCase() : '';
    const normTarget = cleanId(targetResellerId);

    const isClientOfThisReseller = useCallback((inst: any) => {
        if (!inst || !targetResellerId) return false;
        // The reseller agency cannot be its own client
        if (inst.id === targetResellerId || (normTarget && cleanId(inst.id) === normTarget)) return false;
        const rId = inst.resellerId || inst.reseller_id || inst.metadata?.resellerId || inst.metadata?.reseller_id;
        if (!rId) return false;
        return rId === targetResellerId || (normTarget && cleanId(rId) === normTarget);
    }, [targetResellerId, normTarget]);

    const [tenants, setTenants] = useState<Institution[]>(() => {
        const initial = (propInstitutions || []).filter(isClientOfThisReseller);
        if (initial.length > 0) return initial;
        try {
            const raw = localStorage.getItem('institutions') || localStorage.getItem('eduai_institutions');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.filter(isClientOfThisReseller);
                }
            }
        } catch (_) {}
        return [];
    });
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState<'clients' | 'packages' | 'commissions' | 'invoicing' | 'configuration'>('clients');
    const [resellerInstState, setResellerInstState] = useState<Institution>(currentInstitution);
    const [onboardingDefaults, setOnboardingDefaults] = useState<ResellerOnboardingDefaults | null>(() => {
        if (!targetResellerId) return null;
        try {
            const raw = localStorage.getItem(`eduai_reseller_onboarding_cfg_${targetResellerId}`);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        return null;
    });
    const [resellerSubOrders, setResellerSubOrders] = useState<ResellerSubscriptionOrder[]>(() => {
        if (!targetResellerId) return [];
        try {
            const raw = localStorage.getItem(`eduai_reseller_sub_orders_${targetResellerId}`);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        return [];
    });
    const [isAddTenantModalOpen, setIsAddTenantModalOpen] = useState(false);
    const [isPerspectiveModalOpen, setIsPerspectiveModalOpen] = useState(false);
    const [selectedTenantForPerspective, setSelectedTenantForPerspective] = useState<Institution | null>(null);
    const [withdrawalRequests, setWithdrawalRequests] = useState<CommissionWithdrawalRequest[]>([]);
    const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState(0);
    const [withdrawNotes, setWithdrawNotes] = useState('');
    const [withdrawAccount, setWithdrawAccount] = useState('');
    const [isSubmittingWithdrawal, setIsSubmittingWithdrawal] = useState(false);
    const [pendingWithdrawalOtp, setPendingWithdrawalOtp] = useState<TransactionOtpRequest | null>(null);

    // New Tenant Form State
    const [newTenantName, setNewTenantName] = useState('');
    const [newTenantEmail, setNewTenantEmail] = useState('');
    const [newTenantPhone, setNewTenantPhone] = useState('');
    const [newTenantType, setNewTenantType] = useState<Institution['institutionType']>('Education');
    const [newTenantCategory, setNewTenantCategory] = useState('Primary');
    const [newTenantSchoolOwnership, setNewTenantSchoolOwnership] = useState<'Public' | 'Private'>('Public');
    const [newTenantSubType, setNewTenantSubType] = useState<Institution['businessSubType']>('');
    const [newTenantMonthlyPrice, setNewTenantMonthlyPrice] = useState(companyDetails.subscriptionConfig.defaultMonthlyPrice);
    const [newTenantQuarterlyPrice, setNewTenantQuarterlyPrice] = useState(companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3);
    const [newTenantYearlyPrice, setNewTenantYearlyPrice] = useState(companyDetails.subscriptionConfig.defaultYearlyPrice);

    // Edit Pricing State
    const [isEditPricingModalOpen, setIsEditPricingModalOpen] = useState(false);
    const [selectedTenantForPricing, setSelectedTenantForPricing] = useState<Institution | null>(null);
    const [editMonthlyPrice, setEditMonthlyPrice] = useState(0);
    const [editQuarterlyPrice, setEditQuarterlyPrice] = useState(0);
    const [editYearlyPrice, setEditYearlyPrice] = useState(0);
    const [editRatePerStudent, setEditRatePerStudent] = useState(0);
    const [editStudentBillingCycle, setEditStudentBillingCycle] = useState<StudentBillingCycle>('per_student_month');
    const [editModuleRates, setEditModuleRates] = useState<Record<string, EducationModuleRateConfig>>({});
    const [editHrPayrollRate, setEditHrPayrollRate] = useState(0);
    const [editHrPayrollCycle, setEditHrPayrollCycle] = useState<StandaloneEmployeeBillingCycle>('per_employee_month');
    const [isUpdatingPricing, setIsUpdatingPricing] = useState(false);

    // Delete Tenant State
    const [tenantPendingDelete, setTenantPendingDelete] = useState<Institution | null>(null);
    const [isDeletingTenant, setIsDeletingTenant] = useState(false);

    // Trial Extension State (limited per client by Super Admin policy)
    const maxTrialExtensionsPerClient = Number(
        resellerInstState?.maxTrialExtensions ??
        companyDetails?.subscriptionConfig?.resellerMaxTrialExtensions ??
        2
    );
    const maxTrialExtensionDays = Number(
        resellerInstState?.maxTrialExtensionDays ??
        companyDetails?.subscriptionConfig?.resellerMaxTrialExtensionDays ??
        14
    );
    const [tenantForTrialExtend, setTenantForTrialExtend] = useState<Institution | null>(null);
    const [extendDays, setExtendDays] = useState<number>(Math.min(7, maxTrialExtensionDays));
    const [extendReason, setExtendReason] = useState<string>('');
    const [isExtendingTrial, setIsExtendingTrial] = useState<boolean>(false);

    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            try {
                const fetchedInstitutions = await apiService.fetchInstitutions().catch(() => []);
                
                // Aggregate all known sources so clients never disappear
                const pool: Institution[] = [];
                const seenIds = new Set<string>();
                const addInst = (inst: any) => {
                    if (inst && inst.id && !seenIds.has(inst.id)) {
                        seenIds.add(inst.id);
                        pool.push(inst);
                    }
                };

                (fetchedInstitutions || []).forEach(addInst);
                (propInstitutions || []).forEach(addInst);
                
                try {
                    const rawLs = localStorage.getItem('institutions') || localStorage.getItem('eduai_institutions');
                    if (rawLs) {
                        const parsed = JSON.parse(rawLs);
                        if (Array.isArray(parsed)) parsed.forEach(addInst);
                    }
                } catch (_) {}

                const myTenants = pool.filter(isClientOfThisReseller);
                setTenants(myTenants);

                // Fetch users for our tenants to get metrics
                const fetchedUsers = await apiService.fetchUsers('ALL').catch(() => []);
                const tenantUserIds = new Set(myTenants.map(t => t.id));
                const usersInMyTenants = (fetchedUsers || []).filter(u => {
                    const uInst = u.institutionId || (u as any).institution_id;
                    return tenantUserIds.has(uInst);
                });
                setAllUsers(usersInMyTenants);

                const fetchedRequests = await apiService.fetchModuleRecords<CommissionWithdrawalRequest>('commission_withdrawal_requests').catch(() => []);
                const normalized = (fetchedRequests || []).map(r => ({
                    ...r,
                    resellerId: r.resellerId || (r as any).reseller_id,
                    resellerName: r.resellerName || (r as any).reseller_name,
                    requestedAt: r.requestedAt || (r as any).requested_at,
                    processedAt: r.processedAt || (r as any).processed_at,
                    accountDetails: r.accountDetails || (r as any).account_details,
                }));
                setWithdrawalRequests(normalized.filter(r => r.resellerId === targetResellerId || (normTarget && cleanId(r.resellerId) === normTarget)));

                if (targetResellerId) {
                    const fetchedOrders = await apiService.fetchModuleRecords<ResellerSubscriptionOrder>('reseller_subscription_orders', targetResellerId).catch(() => []);
                    if (Array.isArray(fetchedOrders)) {
                        const sorted = [...fetchedOrders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                        setResellerSubOrders(sorted);
                        try { localStorage.setItem(`eduai_reseller_sub_orders_${targetResellerId}`, JSON.stringify(sorted)); } catch (_) {}
                    }
                }
            } catch (error) {
                console.error("Error loading reseller data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, [targetResellerId, isClientOfThisReseller, propInstitutions]);

    const handleCreateTenant = async (e: React.FormEvent) => {
        e.preventDefault();
        const tenantId = generateId('inst');
        const adminId = generateUserId();

        // Starting tenant onboarding process

        try {
            // Step 1: Prepare Institution
            const resolvedCategory = newTenantCategory || newTenantSubType || '';
            const newInst: Institution = {
                id: tenantId,
                name: newTenantName,
                email: newTenantEmail,
                phoneNumber: newTenantPhone,
                institutionType: newTenantType,
                category: resolvedCategory,
                ...(newTenantType === 'Education' ? {
                    schoolOwnership: newTenantSchoolOwnership,
                    school_ownership: newTenantSchoolOwnership
                } : {}),
                businessSubType: newTenantSubType || resolvedCategory,
                status: 'trial',
                trialEndsAt: new Date(Date.now() + (onboardingDefaults?.defaultTrialDays || 14) * 24 * 60 * 60 * 1000).toISOString(),
                institutionCode: generateAlphanumericCode(6),
                resellerId: targetResellerId,
                isOtpEnabled: false,
                useAllocationRequests: true,
                customSubscriptionPrice: {
                    monthly: newTenantMonthlyPrice,
                    quarterly: newTenantQuarterlyPrice,
                    yearly: newTenantYearlyPrice
                }
            };

            // Saving Institution
            try {
                await apiService.saveInstitution(newInst);
            } catch (instError: any) {
                console.error("Institution Save Failed:", instError);
                throw new Error(`Institution setup failed: ${instError.message || 'Database error'} `);
            }

            // Step 2: Prepare and Register Admin
            const newAdmin: Partial<User> = {
                id: adminId,
                name: `Admin - ${newTenantName} `,
                email: newTenantEmail,
                phoneNumber: newTenantPhone,
                role: 'admin',
                roles: ['admin'],
                institutionId: tenantId,
                expertise: ['Administration'],
            };

            // Registering Admin
            try {
                await apiService.registerUser(newAdmin, newTenantName);
            } catch (adminError: any) {
                console.error("Admin Registration Failed:", adminError);
                // We don't rollback the institution here to avoid potential data loss if it partially worked,
                // but we inform the user it was the user part that failed.
                throw new Error(`Admin account setup failed: ${adminError.message || 'Registration error'} `);
            }

            // Success
            const updatedTenants = [...tenants, newInst];
            setTenants(updatedTenants);
            setIsAddTenantModalOpen(false);

            // Reset form
            setNewTenantName('');
            setNewTenantEmail('');
            setNewTenantPhone('');
            setNewTenantType('Education');
            setNewTenantCategory('Primary');
            setNewTenantSchoolOwnership('Public');
            setNewTenantSubType('');
            setNewTenantMonthlyPrice(companyDetails.subscriptionConfig.defaultMonthlyPrice);
            setNewTenantQuarterlyPrice(companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3);
            setNewTenantYearlyPrice(companyDetails.subscriptionConfig.defaultYearlyPrice);

            alert('Congratulations! The tenant and admin account have been successfully created.');
        } catch (error: any) {
            console.error("Critical Failure in handleCreateTenant:", error);
            alert(`detailed error report: \n\n${error.message} \n\nCheck the browser console(Inspect > Console) for full technical logs.`);
        }
    };

    const handleUpdatePricing = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTenantForPricing) return;

        setIsUpdatingPricing(true);
        try {
            const mergedCustomModulePricing: Record<string, { monthly?: number; yearly?: number; perStudent?: number; perEmployee?: number; billingCycle?: StudentBillingCycle | StandaloneEmployeeBillingCycle }> = {
                ...(selectedTenantForPricing.customModulePricing || {}),
            };
            Object.entries(editModuleRates).forEach(([modId, cfg]) => {
                mergedCustomModulePricing[modId] = {
                    ...(mergedCustomModulePricing[modId] || {}),
                    perStudent: cfg.rate,
                    billingCycle: cfg.billingCycle,
                };
            });
            mergedCustomModulePricing.hr_payroll = {
                ...(mergedCustomModulePricing.hr_payroll || {}),
                perEmployee: editHrPayrollRate,
                billingCycle: editHrPayrollCycle,
            };

            const updatedInst: Institution = {
                ...selectedTenantForPricing,
                customSubscriptionPrice: {
                    monthly: editMonthlyPrice,
                    quarterly: editQuarterlyPrice,
                    yearly: editYearlyPrice
                },
                ratePerStudent: editRatePerStudent,
                studentBillingCycle: editStudentBillingCycle,
                customModulePricing: mergedCustomModulePricing,
            };
            await apiService.saveInstitution(updatedInst);
            setTenants(prev => prev.map(t => t.id === updatedInst.id ? updatedInst : t));
            setIsEditPricingModalOpen(false);
            alert('Pricing updated successfully.');
        } catch (error: any) {
            console.error("Pricing Update Failed:", error);
            alert(`Failed to update pricing: ${error.message} `);
        } finally {
            setIsUpdatingPricing(false);
        }
    };

    const openEditPricing = (tenant: Institution) => {
        setSelectedTenantForPerspective(null);
        setSelectedTenantForPricing(tenant);
        setEditMonthlyPrice(tenant.customSubscriptionPrice?.monthly || companyDetails.subscriptionConfig.defaultMonthlyPrice);
        setEditQuarterlyPrice(tenant.customSubscriptionPrice?.quarterly || companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3);
        setEditYearlyPrice(tenant.customSubscriptionPrice?.yearly || companyDetails.subscriptionConfig.defaultYearlyPrice);
        setEditRatePerStudent(tenant.ratePerStudent ?? companyDetails.subscriptionConfig.baseCostPerStudent ?? 0);
        setEditStudentBillingCycle(tenant.studentBillingCycle || companyDetails.subscriptionConfig.studentBillingCycle || 'per_student_month');
        const initialModRates: Record<string, EducationModuleRateConfig> = {};
        if (tenant.customModulePricing) {
            Object.keys(tenant.customModulePricing).forEach((modId) => {
                initialModRates[modId] = getInstitutionModuleRate(tenant, companyDetails.subscriptionConfig, modId);
            });
        }
        setEditModuleRates(initialModRates);
        const hrRate = getStandaloneHrPayrollRate(tenant, companyDetails.subscriptionConfig);
        setEditHrPayrollRate(hrRate.rate);
        setEditHrPayrollCycle(hrRate.billingCycle);
        setIsEditPricingModalOpen(true);
    };

    const openPerspectiveSelection = (tenant: Institution) => {
        setSelectedTenantForPerspective(tenant);
        setIsPerspectiveModalOpen(true);
    };

    const getTrialExtensionsUsed = (tenant: Institution): number => {
        const explicitCount = Number(tenant.trialExtensionsUsed ?? (tenant as any).trial_extensions_used ?? 0);
        const historyCount = Array.isArray(tenant.trialExtensionHistory) ? tenant.trialExtensionHistory.length : 0;
        return Math.max(explicitCount, historyCount);
    };

    const getTenantExtensionLimit = (tenant: Institution): number => {
        const tenantOverride = tenant.maxTrialExtensions ?? (tenant as any).max_trial_extensions;
        return tenantOverride !== undefined && !Number.isNaN(Number(tenantOverride))
            ? Number(tenantOverride)
            : maxTrialExtensionsPerClient;
    };

    const openExtendTrialModal = (tenant: Institution) => {
        setTenantForTrialExtend(tenant);
        setExtendDays(Math.min(7, maxTrialExtensionDays));
        setExtendReason('');
    };

    const handleExtendClientTrial = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!tenantForTrialExtend) return;
        if (!isClientOfThisReseller(tenantForTrialExtend)) {
            alert('You can only extend trials for tenants belonging to your reseller portfolio.');
            return;
        }
        const used = getTrialExtensionsUsed(tenantForTrialExtend);
        const limit = getTenantExtensionLimit(tenantForTrialExtend);
        if (used >= limit) {
            alert(`Trial extension limit reached (${used}/${limit}). Please contact Super Admin for additional extensions.`);
            return;
        }
        const daysToAdd = Math.max(1, Math.min(maxTrialExtensionDays, Math.floor(Number(extendDays) || 0)));
        if (daysToAdd < 1 || daysToAdd > maxTrialExtensionDays) {
            alert(`Extension days must be between 1 and ${maxTrialExtensionDays}.`);
            return;
        }
        if (!extendReason.trim()) {
            alert('Please enter a brief reason for extending this trial.');
            return;
        }

        setIsExtendingTrial(true);
        try {
            const nowMs = Date.now();
            const currentEndStr = tenantForTrialExtend.trialEndsAt || new Date(nowMs).toISOString();
            const currentEndMs = new Date(currentEndStr).getTime();
            const baseMs = !Number.isNaN(currentEndMs) && currentEndMs > nowMs ? currentEndMs : nowMs;
            const newEndIso = new Date(baseMs + daysToAdd * 24 * 60 * 60 * 1000).toISOString();

            const logEntry: TrialExtensionLog = {
                id: `trext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                institutionId: tenantForTrialExtend.id,
                institutionName: tenantForTrialExtend.name,
                resellerId: targetResellerId,
                extendedBy: currentUser?.name || currentInstitution?.name || 'Reseller',
                extendedAt: new Date().toISOString(),
                daysAdded: daysToAdd,
                previousEnd: currentEndStr,
                newEnd: newEndIso,
                reason: extendReason.trim()
            };

            const nextHistory = [logEntry, ...(Array.isArray(tenantForTrialExtend.trialExtensionHistory) ? tenantForTrialExtend.trialExtensionHistory : [])];
            const updatedTenant: Institution = {
                ...tenantForTrialExtend,
                status: 'trial',
                isSuspendedForBilling: false,
                trialEndsAt: newEndIso,
                trialExtensionsUsed: used + 1,
                trialExtensionHistory: nextHistory
            };

            await apiService.saveInstitution(updatedTenant);
            await apiService.saveModuleRecord('trial_extension_logs', logEntry).catch(() => {});

            setTenants(prev => prev.map(t => (t.id === updatedTenant.id ? updatedTenant : t)));
            try {
                for (const key of ['institutions', 'eduai_institutions']) {
                    const raw = localStorage.getItem(key);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed)) {
                            localStorage.setItem(key, JSON.stringify(parsed.map((i: any) => (i && i.id === updatedTenant.id ? updatedTenant : i))));
                        }
                    }
                }
            } catch (_) {}

            setTenantForTrialExtend(null);
            setExtendReason('');
            alert(
                `Trial extended by ${daysToAdd} day(s) for ${updatedTenant.name}. ` +
                `New expiry: ${new Date(newEndIso).toLocaleDateString()}. ` +
                `Extensions used: ${used + 1}/${limit}.`
            );
        } catch (err: any) {
            console.error('Trial Extension Failed:', err);
            alert(`Failed to extend trial: ${err?.message || 'Unknown error'}`);
        } finally {
            setIsExtendingTrial(false);
        }
    };

    const handleConfirmDeleteTenant = async () => {
        if (!tenantPendingDelete) return;
        if (!isClientOfThisReseller(tenantPendingDelete)) {
            alert('You can only delete client tenants belonging to your reseller portfolio.');
            setTenantPendingDelete(null);
            return;
        }
        setIsDeletingTenant(true);
        const targetId = tenantPendingDelete.id;
        const targetName = tenantPendingDelete.name;
        try {
            await apiService.purgeTenant(targetId);
            setTenants(prev => prev.filter(t => t.id !== targetId));
            setAllUsers(prev => prev.filter(u => u.institutionId !== targetId && (u as any).institution_id !== targetId));
            try {
                for (const key of ['institutions', 'eduai_institutions']) {
                    const raw = localStorage.getItem(key);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed)) {
                            localStorage.setItem(key, JSON.stringify(parsed.filter((i: any) => i && i.id !== targetId)));
                        }
                    }
                }
            } catch (_) {}
            setTenantPendingDelete(null);
            alert(`Tenant "${targetName}" and its associated records have been permanently deleted.`);
        } catch (error: any) {
            console.error('Delete Tenant Failed:', error);
            alert(`Failed to delete tenant: ${error?.message || 'Unknown error'}`);
        } finally {
            setIsDeletingTenant(false);
        }
    };

    const perspectiveOptions = [
        { role: 'admin', label: 'Timetable', icon: <BuildingOfficeIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'security', label: 'Security Module', icon: <ShieldIcon className="w-6 h-6" />, color: 'bg-red-50 text-red-600' },
        { role: 'store', label: 'Inventory Module', icon: <ArchiveBoxIcon className="w-6 h-6" />, color: 'bg-emerald-50 text-emerald-600' },
        { role: 'transport_assistant', label: 'Transport Module', icon: <MapPinIcon className="w-6 h-6" />, color: 'bg-teal-50 text-teal-600' },
        { role: 'boarding_master', label: 'Boarding Module', icon: <BedIcon className="w-6 h-6" />, color: 'bg-blue-50 text-blue-600' },
        { role: 'info_desk', label: 'Info Desk Module', icon: <ChatBubbleBottomCenterTextIcon className="w-6 h-6" />, color: 'bg-sky-50 text-sky-600' },
        { role: 'librarian', label: 'Library Module', icon: <BookOpenIcon className="w-6 h-6" />, color: 'bg-purple-50 text-purple-600' },
        { role: 'parent', label: 'Parent Portal', icon: <UserGroupIcon className="w-6 h-6" />, color: 'bg-rose-50 text-rose-600' },
        { role: 'student', label: 'Student Portal', icon: <AcademicCapIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'lecturer', label: 'Teacher/Lecturer Portal', icon: <UserIcon className="w-6 h-6" />, color: 'bg-amber-50 text-amber-600' },
        { role: 'agrovet_admin', label: 'Agrovet Module', icon: <BeakerIcon className="w-6 h-6" />, color: 'bg-green-50 text-green-600' },
        { role: 'property_admin', label: 'Property Module', icon: <HomeIcon className="w-6 h-6" />, color: 'bg-cyan-50 text-cyan-600' },
        { role: 'carwash_admin', label: 'Car Wash Module', icon: <SparklesIcon className="w-6 h-6" />, color: 'bg-blue-50 text-blue-400' },
        { role: 'coop_admin', label: 'Cooperative Module', icon: <TruckIcon className="w-6 h-6" />, color: 'bg-blue-50 text-blue-600' }
    ];

    const executeAuthorizedResellerWithdrawal = async () => {
        setPendingWithdrawalOtp(null);
        setIsSubmittingWithdrawal(true);
        try {
            const request: CommissionWithdrawalRequest = {
                id: generateId('wireq'),
                resellerId: targetResellerId,
                resellerName: currentInstitution?.name || currentUser?.name || 'Reseller Agency',
                amount: withdrawAmount,
                status: 'pending',
                requestedAt: new Date().toISOString(),
                notes: withdrawNotes,
                accountDetails: withdrawAccount
            };

            await apiService.saveModuleRecord('commission_withdrawal_requests', request);
            setWithdrawalRequests(prev => [request, ...prev]);
            setIsWithdrawModalOpen(false);
            setWithdrawAmount(0);
            setWithdrawNotes('');
            setWithdrawAccount('');
            alert("Withdrawal request authorized and submitted successfully. It will be processed by the Super Admin.");
        } catch (error: any) {
            console.error("Withdrawal Request Failed:", error);
            alert(`Failed to submit request: ${error.message}`);
        } finally {
            setIsSubmittingWithdrawal(false);
        }
    };

    const handleRequestWithdrawal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (withdrawAmount <= 0) return alert("Please enter a valid amount.");
        if (withdrawAmount > pendingPayout) return alert("You cannot withdraw more than your pending payout.");

        setPendingWithdrawalOtp({
            actorUserId: currentUser?.id,
            actorRole: currentUser?.role || 'reseller',
            institutionId: targetResellerId,
            transferType: 'reseller_withdrawal',
            amount: withdrawAmount,
            recipient: withdrawAccount || currentInstitution?.phoneNumber || 'Reseller Account',
            purpose: 'Reseller Commission Wallet Withdrawal',
            fallbackPhone: currentUser?.phoneNumber || currentInstitution?.phoneNumber,
            fallbackEmail: currentUser?.email || currentInstitution?.email
        });
    };

    const filteredTenants = tenants.filter(t =>
        t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const activeTenants = tenants.filter(t => t.status === 'active').length;
    const trialTenants = tenants.filter(t => t.status === 'trial').length;
    const totalUsers = allUsers.length;

    // Commission Logic
    const tenantIds = tenants.map(t => t.id);
    const commissionTransactions = transactions.filter(tx => tenantIds.includes(tx.institutionId) && tx.status === 'completed');

    const calculateCommission = (tx: MpesaTransaction) => {
        const tenant = tenants.find(t => t.id === tx.institutionId);
        if (!tenant) return 0;

        const baseMonthly = companyDetails.subscriptionConfig.defaultMonthlyPrice;
        const baseYearly = companyDetails.subscriptionConfig.defaultYearlyPrice;
        const tenantMonthly = tenant.customSubscriptionPrice?.monthly || baseMonthly;
        const tenantYearly = tenant.customSubscriptionPrice?.yearly || baseYearly;

        // If amount matches yearly pricing
        if (Math.abs(tx.amount - tenantYearly) < 1) return Math.max(0, tenantYearly - baseYearly);
        // If amount matches monthly
        if (Math.abs(tx.amount - tenantMonthly) < 1) return Math.max(0, tenantMonthly - baseMonthly);

        // For multi-month or partial payments, calculate proportional commission
        const monthlyCommission = tenantMonthly - baseMonthly;
        if (monthlyCommission <= 0) return 0;

        const monthsCovered = tx.amount / tenantMonthly;
        return monthsCovered * monthlyCommission;
    };

    const platformPackageCommissions = resellerSubOrders
        .filter(o => o.status === 'completed' && o.collectionMode === 'platform_ncba')
        .reduce((acc, o) => acc + (Number(o.resellerProfit) || 0), 0);
    const pendingSettlementCount = resellerSubOrders.filter(o => o.status === 'pending_reseller_settlement').length;

    const totalCommissions = commissionTransactions.reduce((acc, tx) => acc + calculateCommission(tx), 0) + platformPackageCommissions;
    // We assume any transaction with "Payout" in metadata or role specific is a disbursed amount
    const disbursedCommissions = transactions.filter(tx => (tx.institutionId === targetResellerId || (normTarget && cleanId(tx.institutionId) === normTarget)) && tx.metadata?.type === 'commission_payout').reduce((acc, tx) => acc + tx.amount, 0);
    const pendingPayout = Math.max(0, totalCommissions - disbursedCommissions);

    if (isLoading) {
        return (
            <div className="p-8 flex flex-col items-center justify-center">
                <SparklesIcon className="w-8 h-8 text-indigo-500 animate-pulse mb-4" />
                <p className="text-slate-500 font-medium">Loading your portfolio...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in p-6">
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl w-fit">
                <button
                    onClick={() => setActiveTab('clients')}
                    className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'clients' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Client Portfolio
                </button>
                <button
                    onClick={() => setActiveTab('packages')}
                    className={`px-6 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'packages' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    <span>Subscription Packages</span>
                    {pendingSettlementCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            {pendingSettlementCount}
                        </span>
                    )}
                </button>
                <button
                    onClick={() => setActiveTab('commissions')}
                    className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'commissions' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Earnings & Commissions
                </button>
                <button
                    onClick={() => setActiveTab('invoicing')}
                    className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'invoicing' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Invoicing & Billing
                </button>
                <button
                    onClick={() => setActiveTab('configuration')}
                    className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === 'configuration' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Configuration
                </button>
            </div>

            {activeTab === 'clients' ? (
                <>
                    {/* Metrics Overview */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                            <div className="p-4 bg-emerald-50 text-emerald-600 rounded-xl">
                                <BuildingOfficeIcon className="w-8 h-8" />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500 font-medium tracking-tight">Active Clients</p>
                                <p className="text-3xl font-black text-slate-900">{activeTenants}</p>
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                            <div className="p-4 bg-amber-50 text-amber-600 rounded-xl">
                                <ChartBarIcon className="w-8 h-8" />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500 font-medium tracking-tight">Trial Clients</p>
                                <p className="text-3xl font-black text-slate-900">{trialTenants}</p>
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                            <div className="p-4 bg-blue-50 text-blue-600 rounded-xl">
                                <UserGroupIcon className="w-8 h-8" />
                            </div>
                            <div>
                                <p className="text-sm text-slate-500 font-medium tracking-tight">Total Managed Users</p>
                                <p className="text-3xl font-black text-slate-900">{totalUsers}</p>
                            </div>
                        </div>
                    </div>
                </>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 border-l-4 border-l-indigo-500">
                        <div className="p-4 bg-indigo-50 text-indigo-600 rounded-xl">
                            <BanknotesIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 font-medium">Total Earned</p>
                            <p className="text-3xl font-black text-slate-900 font-mono">KES {totalCommissions?.toLocaleString()}</p>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 border-l-4 border-l-emerald-500">
                        <div className="p-4 bg-emerald-50 text-emerald-600 rounded-xl">
                            <ArrowRightIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 font-medium">Pending Payout</p>
                            <div className="flex items-center gap-4">
                                <p className="text-3xl font-black text-emerald-600 font-mono">KES {pendingPayout?.toLocaleString()}</p>
                                {pendingPayout > 0 && (
                                    <button
                                        onClick={() => {
                                            setWithdrawAmount(pendingPayout);
                                            setIsWithdrawModalOpen(true);
                                        }}
                                        className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-sm active:scale-95"
                                    >
                                        Withdraw
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center gap-4 border-l-4 border-l-amber-500">
                        <div className="p-4 bg-amber-50 text-amber-600 rounded-xl">
                            <ArrowPathIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <p className="text-sm text-slate-500 font-medium">Disbursed to Date</p>
                            <p className="text-3xl font-black text-slate-900 font-mono">KES {disbursedCommissions?.toLocaleString()}</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Agency Invite Link */}
            {activeTab !== 'invoicing' && (
                <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-8 mb-8 text-white shadow-xl shadow-indigo-200/50 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl group-hover:bg-white/20 transition-all duration-700"></div>
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                                    <SparklesIcon className="w-5 h-5 text-indigo-100" />
                                </div>
                                <h2 className="text-xl font-black uppercase tracking-tight italic">Agency Expansion Link</h2>
                            </div>
                            <p className="text-indigo-100 font-medium">Share this unique link with potential clients. When they register using this link, they will be automatically associated with your agency portfolio for commission tracking.</p>
                        </div>
                        <div className="flex flex-col gap-3 w-full md:w-auto">
                            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-3 flex items-center justify-between gap-4 font-mono text-xs overflow-hidden">
                                <span className="truncate opacity-80">{`${window.location.origin}/?resellerId=${currentInstitution.id}`}</span>
                                <button
                                    onClick={() => {
                                        navigator.clipboard.writeText(`${window.location.origin}/?resellerId=${currentInstitution.id}`);
                                        alert("Magic link copied to clipboard! Share it to start growing your agency.");
                                    }}
                                    className="bg-white text-indigo-600 px-4 py-2 rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-indigo-50 transition-colors shadow-lg active:scale-95 flex-shrink-0"
                                >
                                    Copy Link
                                </button>
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-center md:text-right text-white/60">Recruit Unlimited Tenants</p>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'clients' ? (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center bg-slate-50/50 gap-4">
                        <div className="flex items-center gap-4 w-full md:w-auto">
                            <h2 className="text-lg font-bold text-slate-800">Your Portfolio</h2>
                            <button
                                onClick={() => setIsAddTenantModalOpen(true)}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 active:scale-95"
                            >
                                <PlusIcon className="w-4 h-4" />
                                Register Tenant
                            </button>
                        </div>
                        <input
                            type="text"
                            placeholder="Search clients..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="border border-slate-200 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none w-full md:w-64 transition-all"
                        />
                    </div>
                    {filteredTenants.length === 0 ? (
                        <div className="p-12 text-center text-slate-500">
                            <BuildingOfficeIcon className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                            <p className="text-lg font-medium text-slate-700">No clients found</p>
                            <p className="text-sm mb-6">You haven't onboarded any clients yet, or no clients match your search.</p>
                            <button
                                onClick={() => setIsAddTenantModalOpen(true)}
                                className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 active:scale-95"
                            >
                                <PlusIcon className="w-5 h-5" />
                                Onboard Your First Client
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Client Name</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Type</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Users</th>
                                        <th className="text-right py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredTenants.map(tenant => {
                                        const tenantUsers = allUsers.filter(u => u.institutionId === tenant.id).length;
                                        const extUsed = getTrialExtensionsUsed(tenant);
                                        const extLimit = getTenantExtensionLimit(tenant);
                                        const canExtendTrial = tenant.status === 'trial' && extUsed < extLimit;
                                        return (
                                            <tr key={tenant.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-4 px-6">
                                                    <div className="font-medium text-slate-800">{tenant.name}</div>
                                                    <div className="text-sm text-slate-500">{tenant.email}</div>
                                                </td>
                                                <td className="py-4 px-6">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                                                        {tenant.institutionType}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-6">
                                                    <div className="flex flex-col items-start gap-1">
                                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${tenant.status === 'active' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                                                            tenant.status === 'trial' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                                                                'bg-red-100 text-red-800 border border-red-200'
                                                            }`}>
                                                            {tenant.status.toUpperCase()}
                                                        </span>
                                                        {tenant.status === 'trial' && (
                                                            <span className="text-[10px] font-bold text-slate-500">
                                                                {tenant.trialEndsAt ? `Ends ${new Date(tenant.trialEndsAt).toLocaleDateString()} • ` : ''}
                                                                <span className={extUsed >= extLimit ? 'text-rose-600' : 'text-amber-700'}>
                                                                    {extUsed}/{extLimit} ext
                                                                </span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-4 px-6">
                                                    <div className="flex items-center gap-1 text-slate-600">
                                                        <BanknotesIcon className="w-6 h-6 text-emerald-600 mb-2" />
                                                        <span className="font-medium">{tenantUsers}</span>
                                                    </div>
                                                </td>
                                                <td className="py-4 px-6 text-right flex flex-wrap justify-end gap-2">
                                                    {tenant.status === 'trial' && (
                                                        <button
                                                            onClick={() => openExtendTrialModal(tenant)}
                                                            disabled={!canExtendTrial}
                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors shadow-sm ${
                                                                canExtendTrial
                                                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer'
                                                                    : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                                                            }`}
                                                            title={
                                                                canExtendTrial
                                                                    ? `Extend trial (${extLimit - extUsed} of ${extLimit} extension(s) remaining)`
                                                                    : `Trial extension limit reached (${extUsed}/${extLimit}) — contact Super Admin`
                                                            }
                                                        >
                                                            <ArrowPathIcon className="w-4 h-4" />
                                                            {canExtendTrial ? 'Extend Trial' : `Limit (${extUsed}/${extLimit})`}
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => openEditPricing(tenant)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg text-sm font-medium transition-colors shadow-sm"
                                                        title="Adjust subscription pricing for this client"
                                                    >
                                                        <CreditCardIcon className="w-4 h-4" />
                                                        Pricing
                                                    </button>
                                                    <button
                                                        onClick={() => openPerspectiveSelection(tenant)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-600 hover:bg-amber-100 rounded-lg text-sm font-medium transition-colors shadow-sm"
                                                        title="Switch perspective for this client"
                                                    >
                                                        <EyeIcon className="w-4 h-4" />
                                                        Perspective
                                                    </button>
                                                    <button
                                                        onClick={() => onImpersonate(tenant.id)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-sm font-medium transition-colors shadow-sm"
                                                        title="Log in as this client to provide support (you can return to the Reseller Portal at any time)"
                                                    >
                                                        <LockClosedIcon className="w-4 h-4" />
                                                        Access
                                                    </button>
                                                    <button
                                                        onClick={() => setTenantPendingDelete(tenant)}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white rounded-lg text-sm font-medium transition-colors shadow-sm cursor-pointer"
                                                        title="Permanently delete this tenant and its data"
                                                    >
                                                        <TrashIcon className="w-4 h-4" />
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : activeTab === 'commissions' ? (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <h2 className="text-lg font-bold text-slate-800">Commission History</h2>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase tracking-widest text-slate-400">Filter by Tenant</span>
                            <select
                                className="border border-slate-200 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                onChange={() => { }} // TODO: Implement filtering
                            >
                                <option value="all">All Clients</option>
                                {tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Withdrawal Requests Sub-section */}
                    {withdrawalRequests.length > 0 && (
                        <div className="p-6 border-b border-slate-100 bg-amber-50/20">
                            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-4">Withdrawal Requests</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {withdrawalRequests.map(req => (
                                    <div key={req.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex justify-between items-center group hover:border-amber-200 transition-all">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{new Date(req.requestedAt).toLocaleDateString()}</p>
                                            <p className="text-lg font-black text-slate-900 font-mono">KES {req.amount?.toLocaleString()}</p>
                                        </div>
                                        <div className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-sm ${req.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                            req.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                                                'bg-rose-100 text-rose-700'
                                            }`}>
                                            {req.status}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {commissionTransactions.length === 0 ? (
                        <div className="p-12 text-center text-slate-500">
                            <BanknotesIcon className="w-12 h-12 mx-auto text-slate-300 mb-3" />
                            <p className="text-lg font-medium text-slate-700">No earnings yet</p>
                            <p className="text-sm">When your clients make subscription payments, your commissions will appear here.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Client</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Amount</th>
                                        <th className="text-left py-4 px-6 text-xs font-semibold text-slate-500 uppercase tracking-wider">Base Rate</th>
                                        <th className="text-right py-4 px-6 text-xs font-semibold text-indigo-600 uppercase tracking-wider">Your Commission</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {commissionTransactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).map(tx => {
                                        const tenant = tenants.find(t => t.id === tx.institutionId);
                                        const commission = calculateCommission(tx);
                                        const baseRate = tx.amount - commission;
                                        return (
                                            <tr key={tx.id} className="hover:bg-indigo-50/30 transition-colors">
                                                <td className="py-4 px-6 text-sm text-slate-600 whitespace-nowrap">
                                                    {new Date(tx.timestamp).toLocaleDateString()}
                                                </td>
                                                <td className="py-4 px-6">
                                                    <div className="font-bold text-slate-800">{tenant?.name || 'Unknown Client'}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono tracking-tighter uppercase">{tx.transactionId}</div>
                                                </td>
                                                <td className="py-4 px-6 font-mono text-sm text-slate-700 font-bold">
                                                    KES {tx.amount?.toLocaleString()}
                                                </td>
                                                <td className="py-4 px-6 font-mono text-xs text-slate-500">
                                                    KES {baseRate?.toLocaleString()}
                                                </td>
                                                <td className="py-4 px-6 text-right">
                                                    <div className="text-indigo-600 font-black font-mono">
                                                        +KES {commission?.toLocaleString()}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : activeTab === 'packages' ? (
                <ResellerSubscriptionPackagesManager
                    resellerId={targetResellerId}
                    resellerInstitution={currentInstitution}
                    tenants={tenants}
                    companyDetails={companyDetails}
                    orders={resellerSubOrders}
                    onOrdersChange={setResellerSubOrders}
                />
            ) : activeTab === 'invoicing' ? (
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden animate-fade-in">
                    <CorporateInvoicingManager
                        currentUser={currentUser}
                        currentInstitution={resellerInstState}
                        companyDetails={{
                            ...companyDetails,
                            name: resellerInstState?.name || 'Reseller Agency',
                            applicationTitle: resellerInstState?.name || 'Reseller Agency',
                            address: resellerInstState?.address || '',
                            phone: resellerInstState?.phoneNumber || '',
                            email: resellerInstState?.email || '',
                            website: resellerInstState?.website || resellerInstState?.kioskUrl || '',
                            logoUrl: resellerInstState?.logoUrl || null,
                            themeColor: resellerInstState?.themeColor || '#4f46e5',
                            letterheadConfig: resellerInstState?.letterheadConfig || {
                                headerImageUrl: null,
                                stampImageUrl: null,
                                footerImageUrl: null,
                                footerText: '',
                                showStamp: false,
                            },
                            headerImageUrl: null,
                            footerImageUrl: null,
                            stampImageUrl: null,
                            stampUrl: null,
                        } as CompanyDetails}
                        logoUrl={resellerInstState?.logoUrl || null}
                        availableInstitutions={tenants}
                        onLogAction={(msg) => console.log('[Reseller Invoicing]', msg)}
                    />
                </div>
            ) : activeTab === 'configuration' ? (
                <ResellerConfigurationManager
                    resellerId={targetResellerId}
                    resellerInstitution={resellerInstState}
                    companyDetails={companyDetails}
                    onInstitutionUpdated={(updated) => setResellerInstState(updated)}
                    onOnboardingDefaultsUpdated={(defaults) => {
                        setOnboardingDefaults(defaults);
                        setNewTenantType(defaults.defaultInstitutionType);
                        setNewTenantMonthlyPrice(defaults.defaultMonthlyPrice);
                        setNewTenantQuarterlyPrice(defaults.defaultQuarterlyPrice);
                        setNewTenantYearlyPrice(defaults.defaultYearlyPrice);
                        if (defaults.defaultWithdrawalAccount && !withdrawAccount) {
                            setWithdrawAccount(defaults.defaultWithdrawalAccount);
                        }
                    }}
                />
            ) : null}

            {/* Extend Client Trial Modal */}
            {tenantForTrialExtend && (() => {
                const used = getTrialExtensionsUsed(tenantForTrialExtend);
                const limit = getTenantExtensionLimit(tenantForTrialExtend);
                const remaining = Math.max(0, limit - used);
                const nowMs = Date.now();
                const currentEndMs = tenantForTrialExtend.trialEndsAt ? new Date(tenantForTrialExtend.trialEndsAt).getTime() : nowMs;
                const baseMs = !Number.isNaN(currentEndMs) && currentEndMs > nowMs ? currentEndMs : nowMs;
                const previewNewEnd = new Date(baseMs + Math.max(1, Math.min(maxTrialExtensionDays, extendDays || 1)) * 24 * 60 * 60 * 1000);
                const presets = [3, 7, 14].filter(d => d <= maxTrialExtensionDays);

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-scale-in">
                            <div className="p-6 border-b border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between">
                                <div>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">Extend Client Trial</h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">{tenantForTrialExtend.name}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => !isExtendingTrial && setTenantForTrialExtend(null)}
                                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                    <XIcon className="w-5 h-5" />
                                </button>
                            </div>
                            <form onSubmit={handleExtendClientTrial} className="p-6 space-y-4">
                                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs">
                                    <div>
                                        <span className="text-slate-400 block text-[10px] font-black uppercase">Current Trial Expiry</span>
                                        <span className="font-bold text-slate-800 dark:text-slate-200">
                                            {tenantForTrialExtend.trialEndsAt ? new Date(tenantForTrialExtend.trialEndsAt).toLocaleDateString() : 'Expired'}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-slate-400 block text-[10px] font-black uppercase">Extensions Remaining</span>
                                        <span className={`font-black ${remaining > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {remaining} of {limit} left
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                                        Days to Add (Max {maxTrialExtensionDays} days)
                                    </label>
                                    <div className="flex items-center gap-2 mb-2">
                                        {presets.map(d => (
                                            <button
                                                key={d}
                                                type="button"
                                                onClick={() => setExtendDays(d)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                                    extendDays === d
                                                        ? 'bg-emerald-600 text-white shadow-sm'
                                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                                                }`}
                                            >
                                                +{d} Days
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        type="number"
                                        min={1}
                                        max={maxTrialExtensionDays}
                                        required
                                        value={extendDays}
                                        onChange={e => setExtendDays(Math.max(1, Math.min(maxTrialExtensionDays, Number(e.target.value) || 1)))}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-black"
                                    />
                                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold mt-1">
                                        New Trial Expiry Preview: {previewNewEnd.toLocaleDateString()}
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1">
                                        Reason for Extension *
                                    </label>
                                    <textarea
                                        required
                                        rows={2}
                                        value={extendReason}
                                        onChange={e => setExtendReason(e.target.value)}
                                        placeholder="e.g. Board payment approval scheduled for Friday"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-medium"
                                    />
                                </div>

                                {Array.isArray(tenantForTrialExtend.trialExtensionHistory) && tenantForTrialExtend.trialExtensionHistory.length > 0 && (
                                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-1.5 max-h-28 overflow-y-auto">
                                        <span className="text-[10px] font-black uppercase text-slate-400 block">Previous Extensions</span>
                                        {tenantForTrialExtend.trialExtensionHistory.map(h => (
                                            <div key={h.id} className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 px-2.5 py-1.5 rounded-lg">
                                                <strong>+{h.daysAdded}d</strong> on {new Date(h.extendedAt).toLocaleDateString()} — {h.reason}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="flex items-center justify-end gap-3 pt-2">
                                    <button
                                        type="button"
                                        disabled={isExtendingTrial}
                                        onClick={() => setTenantForTrialExtend(null)}
                                        className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isExtendingTrial || remaining <= 0}
                                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-md disabled:opacity-50 cursor-pointer"
                                    >
                                        {isExtendingTrial ? 'Extending...' : `Extend by +${extendDays}d`}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                );
            })()}

            {/* Delete Tenant Confirmation Modal */}
            {tenantPendingDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-scale-in">
                        <div className="p-6 border-b border-rose-100 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400">
                                    <TrashIcon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-black text-slate-900 dark:text-white">Delete Client Tenant</h3>
                                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">This action cannot be undone</p>
                                </div>
                            </div>
                            <button
                                onClick={() => !isDeletingTenant && setTenantPendingDelete(null)}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                Are you sure you want to permanently delete <strong className="text-slate-900 dark:text-white">{tenantPendingDelete.name}</strong> ({tenantPendingDelete.email})?
                                All users, records, invoices, and settings belonging to this tenant will be permanently removed.
                            </p>
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    disabled={isDeletingTenant}
                                    onClick={() => setTenantPendingDelete(null)}
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={isDeletingTenant}
                                    onClick={handleConfirmDeleteTenant}
                                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider shadow-md disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                                >
                                    <TrashIcon className="w-4 h-4" />
                                    {isDeletingTenant ? 'Deleting...' : 'Permanently Delete'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Tenant Modal */}
            {
                isAddTenantModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-scale-in">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                                <h3 className="text-xl font-bold text-slate-800">Onboard New Client</h3>
                                <button onClick={() => setIsAddTenantModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                    <span className="sr-only">Close</span>
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                            <form onSubmit={handleCreateTenant} className="p-6 space-y-4 overflow-y-auto flex-1">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Client / Institution Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={newTenantName}
                                        onChange={(e) => setNewTenantName(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                        placeholder="e.g. Greenwood High School"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Primary Email</label>
                                    <input
                                        type="email"
                                        required
                                        value={newTenantEmail}
                                        onChange={(e) => setNewTenantEmail(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                        placeholder="admin@greenwood.com"
                                    />
                                    <p className="text-xs text-slate-500 mt-1">We will create a default admin account with this email.</p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
                                    <input
                                        type="tel"
                                        required
                                        value={newTenantPhone}
                                        onChange={(e) => setNewTenantPhone(e.target.value)}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                        placeholder="e.g. 0712345678"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Institution Group / Module Type</label>
                                    <select
                                        value={newTenantType}
                                        onChange={(e) => {
                                            const val = e.target.value as Institution['institutionType'];
                                            setNewTenantType(val);
                                            const defaultCategoryMap: Record<string, string> = {
                                                'Education': 'Primary',
                                                'HIS': 'Hospital/Clinic',
                                                'Business': 'Agrovet',
                                                'Maize Miller': 'Commercial Maize Miller',
                                                'Logistics': 'Cargo & Delivery',
                                                'Community': 'Chama/Savings Group',
                                                'Political Campaign': 'Political Campaign Management',
                                                'Church': 'Protestant',
                                                'Broadcaster': 'TV/Radio Station',
                                                'Hospitality': 'Hotel & Resort',
                                                'Driving School': 'Driving School',
                                                'Beauty College': 'Beauty College',
                                                'IELTS Academy': 'IELTS Academy',
                                                'Restaurant': 'Restaurant & Cafe POS',
                                                'Constituency': 'Constituency',
                                                'Agrovet': 'Agrovet',
                                                'Property Management': 'Property Management',
                                                'Pharmacy': 'Pharmacy',
                                                'Fuel Station': 'Fuel Station',
                                                'Retail': 'Retail',
                                                'Car Showroom': 'Car Showroom',
                                                'Construction': 'Construction',
                                                'Invoicing': 'Invoicing',
                                                'Billing Services': 'Billing Services'
                                            };
                                            const nextCat = defaultCategoryMap[val] || '';
                                            setNewTenantCategory(nextCat);
                                            setNewTenantSubType(nextCat);
                                        }}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                    >
                                        <option value="Education">Education Sector (School / College / University)</option>
                                        <option value="HIS">Health Sector (HIS)</option>
                                        <option value="Pharmacy">Pharmacy / Chemist</option>
                                        <option value="Business">Business Ecosystem (POS / Retail / Specialty)</option>
                                        <option value="Retail">Retail Store / Supermarket</option>
                                        <option value="Maize Miller">Maize Milling &amp; Grain Processing</option>
                                        <option value="Cooperative">Agriculture / Cooperative</option>
                                        <option value="SACCO">Financial / SACCO</option>
                                        <option value="Agrovet">Agrovet (Agricultural Supplies)</option>
                                        <option value="Property Management">Property Management (Rent / Leases)</option>
                                        <option value="Law Firm">Legal / Law Firm</option>
                                        <option value="Logistics">Transport &amp; Logistics</option>
                                        <option value="Fuel Station">Fuel &amp; Energy Station</option>
                                        <option value="Car Showroom">Car Showroom / Automotive Sales</option>
                                        <option value="Construction">Construction &amp; Civil Works</option>
                                        <option value="Community">Community &amp; Politics</option>
                                        <option value="Political Campaign">Political / Election Campaign Hub</option>
                                        <option value="Church">Religious / Church</option>
                                        <option value="Broadcaster">Media / Broadcaster (TV &amp; Radio)</option>
                                        <option value="Hospitality">Tourism &amp; Hospitality</option>
                                        <option value="Restaurant">Restaurant &amp; Cafe POS</option>
                                        <option value="Driving School">Driving School</option>
                                        <option value="Beauty College">Beauty College</option>
                                        <option value="IELTS Academy">IELTS &amp; Language Training Academy</option>
                                        <option value="Constituency">Constituency (NG-CDF)</option>
                                        <option value="Invoicing">Invoicing &amp; Billing Services</option>
                                    </select>
                                </div>

                                {newTenantType === 'Education' && (
                                    <div className="animate-fade-in space-y-3">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Education Level / Category</label>
                                            <select
                                                value={newTenantCategory || 'Primary'}
                                                onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                                className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                                required
                                            >
                                                <option value="Kindergarten">Kindergarten / Playgroup</option>
                                                <option value="ECD">ECD Center</option>
                                                <option value="Primary">Primary School</option>
                                                <option value="Secondary">Secondary School</option>
                                                <option value="International">International School</option>
                                                <option value="College">College</option>
                                                <option value="TVET">TVET / Vocational</option>
                                                <option value="Institute">Vocational Institute</option>
                                                <option value="Polytechnic">Polytechnic</option>
                                                <option value="Driving School">Driving School</option>
                                                <option value="University">University</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">School Ownership (Finance Modules)</label>
                                            <select
                                                value={newTenantSchoolOwnership}
                                                onChange={(e) => setNewTenantSchoolOwnership(e.target.value as 'Public' | 'Private')}
                                                className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            >
                                                <option value="Public">Public School (GoK Capitation &amp; Bursaries Enabled)</option>
                                                <option value="Private">Private School (No GoK Capitation / Bursaries)</option>
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {newTenantType === 'HIS' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Health Sector Category</label>
                                        <select
                                            value={newTenantCategory || 'Hospital/Clinic'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Hospital/Clinic">Hospital / Clinic (Standard)</option>
                                            <option value="Dental">Dental Clinic</option>
                                            <option value="Eye">Eye Care / Ophthalmology</option>
                                            <option value="Ear">Ear, Nose &amp; Throat (ENT)</option>
                                        </select>
                                    </div>
                                )}

                                {(newTenantType === 'Maize Miller' || newTenantType === 'Milling') && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Milling &amp; Processing Scale</label>
                                        <select
                                            value={newTenantCategory || 'Commercial Maize Miller'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Commercial Maize Miller">Commercial Maize Miller (Roller Mill / Sifted Grade 1 &amp; 2)</option>
                                            <option value="Posho & Roller Mill">Posho &amp; Roller Mill (Medium &amp; Custom Milling)</option>
                                            <option value="Grain Aggregator & Feeds Manufacturer">Grain Aggregator &amp; Feeds Manufacturer (Intake + Feeds)</option>
                                            <option value="Agro-Processing Cooperative">Agro-Processing Cooperative (Farmer Grain Intake)</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Logistics' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Logistics Niche / Focus</label>
                                        <select
                                            value={newTenantCategory || 'Cargo & Delivery'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Cargo & Delivery">Logistics &amp; Cargo Delivery</option>
                                            <option value="Staff Shuttle">Corporate / Staff Shuttle</option>
                                            <option value="Educational Transport">Educational Transport</option>
                                            <option value="Independent Student Transport">Independent Student Transport (Multi-School)</option>
                                            <option value="Public Transport">Public / Private Hire Services</option>
                                            <option value="SACCO Savings">SACCO Savings &amp; Transport</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Community' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Community Focus Area</label>
                                        <select
                                            value={newTenantCategory || 'Chama/Savings Group'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Chama/Savings Group">Self Help / Savings Group (Chama)</option>
                                            <option value="Estate/Neighborhood">Estate / Neighborhood Management</option>
                                            <option value="NGO/Foundation">NGO / Social Foundation</option>
                                            <option value="Resource Center">Community Hub / Resource Center</option>
                                            <option value="Relief/Social Work">Social Work / Welfare Relief</option>
                                            <option value="Political Campaign">Political Campaign Management</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Business' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Business Category / Niche</label>
                                        <select
                                            value={newTenantSubType || 'General'}
                                            onChange={(e) => { setNewTenantSubType(e.target.value as any); setNewTenantCategory(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Maize Miller">Maize Miller &amp; Grain Processing</option>
                                            <option value="Agrovet">Agrovet (Agricultural Supplies)</option>
                                            <option value="Fuel Station">Fuel &amp; Energy Station (Multi-Pump/IoT)</option>
                                            <option value="Industrial Logistics">Industrial Logistics &amp; Heavy Fleet</option>
                                            <option value="Civil Manufacturing">Civil Manufacturing Yard (Infrastructure)</option>
                                            <option value="Property Management">Property Management (Rent/Leases)</option>
                                            <option value="Retail Agency">Retail Agency (Commission Based)</option>
                                            <option value="Car Wash">Car Wash / Service Center</option>
                                            <option value="Car Sales">Car Sales / Automotive Marketplace</option>
                                            <option value="Hardware">Hardware Store</option>
                                            <option value="Pharmacy">Pharmacy / Chemist</option>
                                            <option value="General">General Retail / Business</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Church' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Church Tradition (Denomination)</label>
                                        <select
                                            value={newTenantCategory || 'Protestant'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Catholic">Catholic (Sacramental/SCC)</option>
                                            <option value="Protestant">Protestant (Evangelical/Cell Groups)</option>
                                            <option value="Orthodox">Orthodox (Holy Mysteries/Fasting Calendar)</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Hospitality' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Tourism Specialization</label>
                                        <select
                                            value={newTenantCategory || 'Hotel & Resort'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Safari operator">Safari &amp; Tour Operator</option>
                                            <option value="Hotel & Resort">Hotel &amp; Luxury Resort</option>
                                            <option value="Travel Agency">Travel &amp; Booking Agency</option>
                                            <option value="Airbnb/Rental">Vacation Rental / Airbnb</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Restaurant' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Restaurant Dining Category</label>
                                        <select
                                            value={newTenantCategory || 'Restaurant & Cafe POS'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Restaurant & Cafe POS">Restaurant &amp; Cafe POS</option>
                                            <option value="Fast Food / Eatery">Fast Food / Takeaway Eatery</option>
                                            <option value="Bar & Lounge POS">Bar &amp; Lounge POS</option>
                                            <option value="Coffee Shop / Bakery">Coffee Shop &amp; Bakery</option>
                                        </select>
                                    </div>
                                )}

                                {newTenantType === 'Political Campaign' && (
                                    <div className="animate-fade-in">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Campaign Strategy Focus</label>
                                        <select
                                            value={newTenantCategory || 'Political Campaign Management'}
                                            onChange={(e) => { setNewTenantCategory(e.target.value); setNewTenantSubType(e.target.value); }}
                                            className="w-full border border-indigo-200 bg-indigo-50/30 rounded-xl px-4 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-medium"
                                            required
                                        >
                                            <option value="Political Campaign Management">Campaign Strategy Hub</option>
                                            <option value="Voter Outreach Hub">Voter Outreach &amp; Field Hub</option>
                                            <option value="Lead Scouting AI">AI Prospect &amp; Lead Scouting</option>
                                            <option value="Campaign Fundraising">Fundraising &amp; Donor Hub</option>
                                        </select>
                                    </div>
                                )}

                                <div className="pt-4 border-t border-slate-100">
                                    <h4 className="text-xs font-black uppercase text-indigo-500 mb-4 tracking-widest flex items-center gap-2">
                                        <SparklesIcon className="w-4 h-4" /> Custom Subscription Pricing
                                    </h4>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Monthly Price (KES)</label>
                                            <input
                                                type="number"
                                                required
                                                min={companyDetails.subscriptionConfig.defaultMonthlyPrice}
                                                value={newTenantMonthlyPrice}
                                                onChange={(e) => setNewTenantMonthlyPrice(Number(e.target.value))}
                                                className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${newTenantMonthlyPrice < companyDetails.subscriptionConfig.defaultMonthlyPrice ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                            />
                                            <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {companyDetails.subscriptionConfig.defaultMonthlyPrice?.toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Quarterly Price (KES)</label>
                                            <input
                                                type="number"
                                                required
                                                min={companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3}
                                                value={newTenantQuarterlyPrice}
                                                onChange={(e) => setNewTenantQuarterlyPrice(Number(e.target.value))}
                                                className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${newTenantQuarterlyPrice < (companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3) ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                            />
                                            <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {(companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3)?.toLocaleString()}</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Yearly Price (KES)</label>
                                            <input
                                                type="number"
                                                required
                                                min={companyDetails.subscriptionConfig.defaultYearlyPrice}
                                                value={newTenantYearlyPrice}
                                                onChange={(e) => setNewTenantYearlyPrice(Number(e.target.value))}
                                                className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${newTenantYearlyPrice < companyDetails.subscriptionConfig.defaultYearlyPrice ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                            />
                                            <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {companyDetails.subscriptionConfig.defaultYearlyPrice?.toLocaleString()}</p>
                                        </div>
                                    </div>
                                    {(newTenantMonthlyPrice > companyDetails.subscriptionConfig.defaultMonthlyPrice || newTenantYearlyPrice > companyDetails.subscriptionConfig.defaultYearlyPrice) && (
                                        <div className="mt-4 p-3 bg-indigo-50 rounded-xl border border-indigo-100 flex items-center justify-between">
                                            <div>
                                                <p className="text-[10px] font-black uppercase text-indigo-600">Reseller Commission (Monthly)</p>
                                                <p className="text-sm font-bold text-indigo-900">KES {(newTenantMonthlyPrice - companyDetails.subscriptionConfig.defaultMonthlyPrice)?.toLocaleString()}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] font-black uppercase text-indigo-600">Reseller Commission (Yearly)</p>
                                                <p className="text-sm font-bold text-indigo-900">KES {(newTenantYearlyPrice - companyDetails.subscriptionConfig.defaultYearlyPrice)?.toLocaleString()}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setIsAddTenantModalOpen(false)}
                                        className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors shadow-sm"
                                    >
                                        Provision Account
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Edit Pricing Modal */}
            {
                isEditPricingModalOpen && selectedTenantForPricing && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-scale-in border border-indigo-100">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-indigo-50/30">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-800">Edit Subscription Pricing</h3>
                                    <p className="text-xs text-indigo-600 font-medium">{selectedTenantForPricing.name}</p>
                                </div>
                                <button onClick={() => setIsEditPricingModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                    <span className="sr-only">Close</span>
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                            <form onSubmit={handleUpdatePricing} className="p-6 space-y-6">
                                <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 flex gap-3">
                                    <InformationCircleIcon className="w-5 h-5 text-amber-600 shrink-0" />
                                    <p className="text-xs text-amber-800 leading-relaxed">
                                        Adjusting prices will affect future invoices for this tenant. Pricing must not be lower than the system's base rate.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Monthly (KES)</label>
                                        <input
                                            type="number"
                                            required
                                            min={companyDetails.subscriptionConfig.defaultMonthlyPrice}
                                            value={editMonthlyPrice}
                                            onChange={(e) => setEditMonthlyPrice(Number(e.target.value))}
                                            className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${editMonthlyPrice < companyDetails.subscriptionConfig.defaultMonthlyPrice ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                        />
                                        <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {companyDetails.subscriptionConfig.defaultMonthlyPrice?.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Quarterly (KES)</label>
                                        <input
                                            type="number"
                                            required
                                            min={companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3}
                                            value={editQuarterlyPrice}
                                            onChange={(e) => setEditQuarterlyPrice(Number(e.target.value))}
                                            className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${editQuarterlyPrice < (companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3) ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                        />
                                        <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {(companyDetails.subscriptionConfig.defaultQuarterlyPrice || companyDetails.subscriptionConfig.defaultMonthlyPrice * 3)?.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Yearly (KES)</label>
                                        <input
                                            type="number"
                                            required
                                            min={companyDetails.subscriptionConfig.defaultYearlyPrice}
                                            value={editYearlyPrice}
                                            onChange={(e) => setEditYearlyPrice(Number(e.target.value))}
                                            className={`w-full border rounded-xl px-4 py-2 outline-none transition-all ${editYearlyPrice < companyDetails.subscriptionConfig.defaultYearlyPrice ? 'border-red-300 bg-red-50 text-red-600' : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'}`}
                                        />
                                        <p className="text-[9px] text-slate-400 mt-1 ml-1">Min: KES {companyDetails.subscriptionConfig.defaultYearlyPrice?.toLocaleString()}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-indigo-600 mb-1 ml-1">Rate Per Student (KES)</label>
                                        <input
                                            type="number"
                                            min={companyDetails.subscriptionConfig.baseCostPerStudent || 0}
                                            value={editRatePerStudent}
                                            onChange={(e) => setEditRatePerStudent(Number(e.target.value))}
                                            className="w-full border border-indigo-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                                        />
                                        <p className="text-[9px] text-slate-400 mt-1 ml-1">
                                            Min: KES {(companyDetails.subscriptionConfig.baseCostPerStudent || 0).toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-indigo-600 mb-1 ml-1">Student Billing Option</label>
                                        <select
                                            value={editStudentBillingCycle}
                                            onChange={(e) => setEditStudentBillingCycle(e.target.value as StudentBillingCycle)}
                                            className="w-full border border-indigo-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500 font-bold bg-white"
                                        >
                                            {STUDENT_BILLING_CYCLE_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-100">
                                    <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2 mb-4">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">HR &amp; Payroll (Standalone Module Only)</p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[9px] font-black uppercase text-slate-500 mb-1 ml-1">Rate Per Employee (KES)</label>
                                                <input
                                                    type="number"
                                                    min={companyDetails.subscriptionConfig.hrPayrollCostPerEmployee || 0}
                                                    value={editHrPayrollRate}
                                                    onChange={(e) => setEditHrPayrollRate(Number(e.target.value))}
                                                    className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 text-sm font-bold bg-white"
                                                />
                                                <p className="text-[9px] text-slate-400 mt-1 ml-1">
                                                    Min: KES {(companyDetails.subscriptionConfig.hrPayrollCostPerEmployee || 0).toLocaleString()}
                                                </p>
                                            </div>
                                            <div>
                                                <label className="block text-[9px] font-black uppercase text-slate-500 mb-1 ml-1">HR &amp; Payroll Billing Option</label>
                                                <select
                                                    value={editHrPayrollCycle}
                                                    onChange={(e) => setEditHrPayrollCycle(e.target.value as StandaloneEmployeeBillingCycle)}
                                                    className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 text-sm font-bold bg-white"
                                                >
                                                    {HR_PAYROLL_BILLING_CYCLE_OPTIONS.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    <EducationModulePricingEditor
                                        rates={editModuleRates}
                                        baseSubConfig={companyDetails.subscriptionConfig}
                                        defaultBillingCycle={editStudentBillingCycle}
                                        enforceBaseMinimum
                                        compact
                                        onChange={(modId, next) =>
                                            setEditModuleRates(prev => ({ ...prev, [modId]: next }))
                                        }
                                    />
                                </div>

                                <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-100 flex items-center justify-between">
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-indigo-600">Pending Commission</p>
                                        <p className="text-sm font-bold text-indigo-900">
                                            Monthly: KES {(editMonthlyPrice - companyDetails.subscriptionConfig.defaultMonthlyPrice)?.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black uppercase text-indigo-600">Yearly</p>
                                        <p className="text-sm font-bold text-indigo-900">
                                            KES {(editYearlyPrice - companyDetails.subscriptionConfig.defaultYearlyPrice)?.toLocaleString()}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditPricingModalOpen(false)}
                                        className="px-4 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium transition-colors"
                                    >
                                        Discard Changes
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isUpdatingPricing || editMonthlyPrice < companyDetails.subscriptionConfig.defaultMonthlyPrice || editYearlyPrice < companyDetails.subscriptionConfig.defaultYearlyPrice}
                                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-lg active:scale-95 disabled:opacity-50"
                                    >
                                        {isUpdatingPricing ? 'Updating...' : 'Save New Rates'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Withdraw Modal */}
            {isWithdrawModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-scale-in border border-emerald-100">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-emerald-50/30">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800">Request Withdrawal</h3>
                                <p className="text-xs text-emerald-600 font-medium tracking-tight uppercase">Transfer commissions to your account</p>
                            </div>
                            <button onClick={() => setIsWithdrawModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <XIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleRequestWithdrawal} className="p-6 space-y-6">
                            <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 flex gap-3">
                                <InformationCircleIcon className="w-5 h-5 text-amber-600 shrink-0" />
                                <p className="text-xs text-amber-800 leading-relaxed">
                                    Funds will be disbursed to your registered mobile money account or bank details as provided below.
                                </p>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Amount to Withdraw (KES)</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        required
                                        max={pendingPayout}
                                        min={1}
                                        value={withdrawAmount}
                                        onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all font-mono font-bold text-lg"
                                    />
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">
                                        MAX: {pendingPayout?.toLocaleString()}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Payout Details (M-Pesa / Bank)</label>
                                <textarea
                                    required
                                    value={withdrawAccount}
                                    onChange={(e) => setWithdrawAccount(e.target.value)}
                                    placeholder="e.g. M-Pesa 07XX XXX XXX or Equity Bank Acc XXXXXX"
                                    className="w-full border border-slate-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-sm h-20 resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 ml-1">Additional Notes (Optional)</label>
                                <input
                                    type="text"
                                    value={withdrawNotes}
                                    onChange={(e) => setWithdrawNotes(e.target.value)}
                                    placeholder="Reference or reason for withdrawal"
                                    className="w-full border border-slate-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-sm"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={isSubmittingWithdrawal}
                                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-2xl font-black uppercase tracking-widest text-sm shadow-xl shadow-emerald-100 transition-all active:scale-95"
                            >
                                {isSubmittingWithdrawal ? 'Processing...' : 'Submit Request'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Perspective Switching Modal */}
            {isPerspectiveModalOpen && selectedTenantForPerspective && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsPerspectiveModalOpen(false)}>
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                            <div>
                                <h3 className="text-2xl font-black uppercase tracking-tight text-slate-800">Perspective Switcher</h3>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Impersonate {selectedTenantForPerspective.name}</p>
                            </div>
                            <button onClick={() => setIsPerspectiveModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 transition-colors">
                                <XIcon className="w-6 h-6 text-slate-400" />
                            </button>
                        </div>
                        <div className="p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {perspectiveOptions.filter(opt => {
                                if (!opt) return false;
                                const instType = selectedTenantForPerspective?.institutionType;
                                const isEdu = instType === 'Education' || ['Primary', 'Secondary', 'University', 'College', 'Institute', 'Polytechnic', 'ECD', 'International', 'TVET', 'Kindergarten'].includes(instType || '');
                                if (isEdu) {
                                    const eduAllowed = ['admin', 'security', 'store', 'transport_assistant', 'boarding_master', 'info_desk', 'librarian', 'parent', 'student', 'lecturer'];
                                    return eduAllowed.includes(opt.role);
                                }
                                return true;
                            }).map(opt => {
                                if (!opt) return null;
                                return (
                                    <button
                                        key={opt.role}
                                        onClick={() => {
                                            onImpersonate(selectedTenantForPerspective.id, opt.role as Role);
                                            setIsPerspectiveModalOpen(false);
                                        }}
                                        className={`flex items-center gap-4 p-5 rounded-3xl border-2 border-transparent transition-all text-left group hover:border-indigo-500 ${opt.color || ''}`}
                                    >
                                        <div className="p-3 bg-white rounded-2xl shadow-sm transition-transform group-hover:scale-110">
                                            {opt.icon || null}
                                        </div>
                                        <span className="font-black text-sm uppercase tracking-tight">{opt.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="p-6 bg-slate-50 border-t border-slate-100 text-center">
                            <p className="text-xs text-slate-500 font-medium">Selecting a perspective will launch that client's workspace. You can return to the Reseller Portal at any time via the top banner or floating return button.</p>
                        </div>
                    </div>
                </div>
            )}

            <TransactionOtpModal
                isOpen={!!pendingWithdrawalOtp}
                request={pendingWithdrawalOtp}
                onClose={() => setPendingWithdrawalOtp(null)}
                onAuthorized={executeAuthorizedResellerWithdrawal}
            />
        </div >
    );
};

export default ResellerDashboard;

