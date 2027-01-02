import type { IndependentBillingCycle, IndependentTripEvent, IndependentTripPreference } from '../utils/independentTransportUtils';

export interface IndependentOperator {
    id: string;
    ownerUserId: string;
    slug: string;
    businessName: string;
    ownerName?: string | null;
    phoneNumber: string;
    mpesaPhoneNumber?: string | null;
    email?: string | null;
    town: string;
    county?: string | null;
    ntsaPsvRef?: string | null;
    isVerified: boolean;
    isActive: boolean;
    smsBalance: number;
    subscriptionEndsAt?: string | null;
}

export interface IndependentVehicle {
    id: string;
    operatorId: string;
    plateNumber: string;
    model?: string | null;
    capacity: number;
    driverName?: string | null;
    driverPhone?: string | null;
    minderName?: string | null;
    minderPhone?: string | null;
    insuranceExpiry?: string | null;
    ntsaExpiry?: string | null;
    status: 'active' | 'maintenance' | 'inactive';
}

export interface IndependentRoute {
    id: string;
    operatorId: string;
    vehicleId?: string | null;
    routeName: string;
    pickupZone?: string | null;
    schoolsServed: string[];
    capacity: number;
    monthlyFee: number;
    termlyFee: number;
    oneWayPct: number;
    morningDeparture?: string | null;
    eveningDeparture?: string | null;
    isOpenForSignup: boolean;
    plateNumber?: string | null;
    vehicleModel?: string | null;
    filledSeats?: number;
}

export interface IndependentSubscription {
    id: string;
    operatorId: string;
    routeId: string;
    studentName: string;
    schoolName: string;
    schoolInstitutionId?: string | null;
    gradeOrClass?: string | null;
    parentName: string;
    parentPhone: string;
    parentEmail?: string | null;
    pickupLandmark?: string | null;
    dropoffLandmark?: string | null;
    stopOrder: number;
    tripPreference: IndependentTripPreference;
    billingCycle: IndependentBillingCycle;
    feeAmount: number;
    status: 'pending' | 'active' | 'paused' | 'cancelled';
    source: string;
    createdAt?: string;
}

export interface IndependentBill {
    id: string;
    operatorId: string;
    subscriptionId: string;
    periodLabel: string;
    amount: number;
    amountPaid: number;
    status: 'unpaid' | 'partial' | 'paid' | 'waived';
    paymentMethod?: string | null;
    paymentReference?: string | null;
    notes?: string | null;
    paidAt?: string | null;
    studentName?: string;
    schoolName?: string;
    parentName?: string;
    parentPhone?: string;
    gradeOrClass?: string | null;
    routeId?: string;
    createdAt?: string;
}

export interface IndependentPayment {
    id: string;
    operatorId: string;
    subscriptionId: string;
    billId?: string | null;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    paymentReference?: string | null;
    notes?: string | null;
    paidAt: string;
    postedBy?: string | null;
    status: 'posted' | 'reversed';
    reversalReason?: string | null;
    reversedAt?: string | null;
    studentName?: string;
    schoolName?: string;
    parentName?: string;
    parentPhone?: string;
    gradeOrClass?: string | null;
    routeId?: string;
    periodLabel?: string | null;
    createdAt?: string;
}

export interface IndependentTripLog {
    id: string;
    operatorId: string;
    routeId: string;
    subscriptionId: string;
    tripDate: string;
    direction: 'to_school' | 'from_school';
    eventType: IndependentTripEvent;
    smsSent: boolean;
    recordedAt: string;
}

export interface IndependentDriver {
    id: string;
    operatorId: string;
    fullName: string;
    role: 'driver' | 'minder' | 'mechanic';
    phoneNumber: string;
    nationalId?: string | null;
    licenseNumber?: string | null;
    licenseExpiry?: string | null;
    psvBadgeRef?: string | null;
    assignedVehicleId?: string | null;
    monthlySalary: number;
    status: 'active' | 'inactive' | 'on_leave';
}

export type IndependentExpenseCategory = 'fuel' | 'maintenance' | 'wages' | 'parking' | 'insurance' | 'ntsa' | 'other';

export interface IndependentExpense {
    id: string;
    operatorId: string;
    vehicleId?: string | null;
    category: IndependentExpenseCategory;
    description: string;
    amount: number;
    expenseDate: string;
    paidVia: string;
    receiptRef?: string | null;
    createdAt?: string;
}

export interface IndependentSchool {
    id: string;
    operatorId: string;
    schoolName: string;
    town?: string | null;
    gateLandmark?: string | null;
    morningArrival?: string | null;
    eveningPickup?: string | null;
    coordinatorName?: string | null;
    coordinatorPhone?: string | null;
    status: 'active' | 'inactive';
    notes?: string | null;
    createdAt?: string;
}

const mapOp = (r: any): IndependentOperator => ({
    id: r.id,
    ownerUserId: r.owner_user_id,
    slug: r.slug,
    businessName: r.business_name,
    ownerName: r.owner_name,
    phoneNumber: r.phone_number,
    mpesaPhoneNumber: r.mpesa_phone_number,
    email: r.email,
    town: r.town || 'Nairobi',
    county: r.county,
    ntsaPsvRef: r.ntsa_psv_ref,
    isVerified: Boolean(r.is_verified),
    isActive: r.is_active !== false,
    smsBalance: Number(r.sms_balance || 0),
    subscriptionEndsAt: r.subscription_ends_at,
});

const mapVehicle = (r: any): IndependentVehicle => ({
    id: r.id,
    operatorId: r.operator_id,
    plateNumber: r.plate_number,
    model: r.model,
    capacity: Number(r.capacity || 14),
    driverName: r.driver_name,
    driverPhone: r.driver_phone,
    minderName: r.minder_name,
    minderPhone: r.minder_phone,
    insuranceExpiry: r.insurance_expiry ? String(r.insurance_expiry).slice(0, 10) : null,
    ntsaExpiry: r.ntsa_expiry ? String(r.ntsa_expiry).slice(0, 10) : null,
    status: r.status || 'active',
});

const mapRoute = (r: any): IndependentRoute => ({
    id: r.id,
    operatorId: r.operator_id,
    vehicleId: r.vehicle_id,
    routeName: r.route_name,
    pickupZone: r.pickup_zone,
    schoolsServed: Array.isArray(r.schools_served) ? r.schools_served : [],
    capacity: Number(r.capacity || 14),
    monthlyFee: Number(r.monthly_fee || 0),
    termlyFee: Number(r.termly_fee || 0),
    oneWayPct: Number(r.one_way_pct ?? 60),
    morningDeparture: r.morning_departure,
    eveningDeparture: r.evening_departure,
    isOpenForSignup: r.is_open_for_signup !== false,
    plateNumber: r.plate_number,
    vehicleModel: r.model,
    filledSeats: r.filled_seats != null ? Number(r.filled_seats) : undefined,
});

const mapSub = (r: any): IndependentSubscription => ({
    id: r.id,
    operatorId: r.operator_id,
    routeId: r.route_id,
    studentName: r.student_name,
    schoolName: r.school_name,
    schoolInstitutionId: r.school_institution_id,
    gradeOrClass: r.grade_or_class,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    parentEmail: r.parent_email,
    pickupLandmark: r.pickup_landmark,
    dropoffLandmark: r.dropoff_landmark,
    stopOrder: Number(r.stop_order || 1),
    tripPreference: r.trip_preference || 'both',
    billingCycle: r.billing_cycle || 'monthly',
    feeAmount: Number(r.fee_amount || 0),
    status: r.status || 'active',
    source: r.source || 'manual',
    createdAt: r.created_at,
});

const mapBill = (r: any): IndependentBill => ({
    id: r.id,
    operatorId: r.operator_id,
    subscriptionId: r.subscription_id,
    periodLabel: r.period_label,
    amount: Number(r.amount || 0),
    amountPaid: Number(r.amount_paid || 0),
    status: r.status || 'unpaid',
    paymentMethod: r.payment_method,
    paymentReference: r.payment_reference,
    notes: r.notes,
    paidAt: r.paid_at,
    studentName: r.student_name,
    schoolName: r.school_name,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    gradeOrClass: r.grade_or_class,
    routeId: r.route_id,
    createdAt: r.created_at,
});

const mapPayment = (r: any): IndependentPayment => ({
    id: r.id,
    operatorId: r.operator_id,
    subscriptionId: r.subscription_id,
    billId: r.bill_id,
    receiptNumber: r.receipt_number,
    amount: Number(r.amount || 0),
    paymentMethod: r.payment_method || 'mpesa',
    paymentReference: r.payment_reference,
    notes: r.notes,
    paidAt: r.paid_at || r.created_at,
    postedBy: r.posted_by,
    status: r.status || 'posted',
    reversalReason: r.reversal_reason,
    reversedAt: r.reversed_at,
    studentName: r.student_name,
    schoolName: r.school_name,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    gradeOrClass: r.grade_or_class,
    routeId: r.route_id,
    periodLabel: r.period_label,
    createdAt: r.created_at,
});

const mapTrip = (r: any): IndependentTripLog => ({
    id: r.id,
    operatorId: r.operator_id,
    routeId: r.route_id,
    subscriptionId: r.subscription_id,
    tripDate: String(r.trip_date || '').slice(0, 10),
    direction: r.direction,
    eventType: r.event_type,
    smsSent: Boolean(r.sms_sent),
    recordedAt: r.recorded_at,
});

const mapDriver = (r: any): IndependentDriver => ({
    id: r.id,
    operatorId: r.operator_id,
    fullName: r.full_name,
    role: r.role || 'driver',
    phoneNumber: r.phone_number,
    nationalId: r.national_id,
    licenseNumber: r.license_number,
    licenseExpiry: r.license_expiry ? String(r.license_expiry).slice(0, 10) : null,
    psvBadgeRef: r.psv_badge_ref,
    assignedVehicleId: r.assigned_vehicle_id,
    monthlySalary: Number(r.monthly_salary || 0),
    status: r.status || 'active',
});

const mapSchool = (r: any): IndependentSchool => ({
    id: r.id,
    operatorId: r.operator_id,
    schoolName: r.school_name,
    town: r.town || null,
    gateLandmark: r.gate_landmark || null,
    morningArrival: r.morning_arrival || null,
    eveningPickup: r.evening_pickup || null,
    coordinatorName: r.coordinator_name || null,
    coordinatorPhone: r.coordinator_phone || null,
    status: r.status || 'active',
    notes: r.notes || null,
    createdAt: r.created_at,
});

const mapExpense = (r: any): IndependentExpense => ({
    id: r.id,
    operatorId: r.operator_id,
    vehicleId: r.vehicle_id,
    category: r.category || 'fuel',
    description: r.description,
    amount: Number(r.amount || 0),
    expenseDate: String(r.expense_date || '').slice(0, 10),
    paidVia: r.paid_via || 'mpesa',
    receiptRef: r.receipt_ref,
    createdAt: r.created_at,
});

async function callTransportApi<T>(action: string, opts: { method?: 'GET' | 'POST'; query?: Record<string, string>; body?: any } = {}): Promise<T> {
    const qs = new URLSearchParams({ action, ...(opts.query || {}) });
    const res = await fetch(`/api/independent-transport?${qs.toString()}`, {
        method: opts.method || 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Request failed');
    return data as T;
}

export interface IndependentSmsPricing {
    institutionId: string | null;
    institutionCode: string | null;
    customSmsPrice: number | null;
    defaultSmsUnitPrice: number;
    effectiveSmsUnitPrice: number;
    smsBalance: number | null;
    smsConfig?: any | null;
}

export interface IndependentSubscriptionInfo {
    institutionId: string | null;
    institutionCode: string | null;
    status: 'active' | 'trial' | 'suspended' | 'inactive';
    subscriptionEndsAt: string | null;
    trialEndsAt: string | null;
    isSuspendedForBilling: boolean;
    monthlyPrice: number;
    quarterlyPrice: number;
    yearlyPrice: number;
    hasCustomMonthly: boolean;
    hasCustomQuarterly: boolean;
    hasCustomYearly: boolean;
}

export const independentTransportService = {
    async getMyOperatorData(userId: string, institutionId?: string | null) {
        const query: Record<string, string> = { userId };
        if (institutionId) query.institutionId = institutionId;
        const data = await callTransportApi<any>('operator_me', { query });
        return {
            operator: data.operator ? mapOp(data.operator) : null,
            smsPricing: (data.smsPricing || null) as IndependentSmsPricing | null,
            subscriptionInfo: (data.subscriptionInfo || null) as IndependentSubscriptionInfo | null,
            vehicles: (data.vehicles || []).map(mapVehicle) as IndependentVehicle[],
            routes: (data.routes || []).map(mapRoute) as IndependentRoute[],
            subscriptions: (data.subscriptions || []).map(mapSub) as IndependentSubscription[],
            bills: (data.bills || []).map(mapBill) as IndependentBill[],
            payments: (data.payments || []).map(mapPayment) as IndependentPayment[],
            drivers: (data.drivers || []).map(mapDriver) as IndependentDriver[],
            expenses: (data.expenses || []).map(mapExpense) as IndependentExpense[],
            schools: (data.schools || []).map(mapSchool) as IndependentSchool[],
        };
    },

    async registerOperator(input: {
        userId: string; businessName: string; ownerName?: string; phoneNumber: string;
        mpesaPhoneNumber?: string; email?: string; town?: string; county?: string; ntsaPsvRef?: string;
    }): Promise<IndependentOperator> {
        const data = await callTransportApi<any>('operator_register', { method: 'POST', body: input });
        return mapOp(data.operator);
    },

    async saveVehicle(input: Partial<IndependentVehicle> & { operatorId: string; plateNumber: string }): Promise<IndependentVehicle> {
        const data = await callTransportApi<any>('vehicle_save', { method: 'POST', body: input });
        return mapVehicle(data.vehicle);
    },

    async deleteVehicle(id: string, operatorId: string): Promise<void> {
        await callTransportApi('vehicle_delete', { method: 'POST', body: { id, operatorId } });
    },

    async saveRoute(input: Omit<Partial<IndependentRoute>, 'schoolsServed'> & { operatorId: string; routeName: string; schoolsServed: string[] | string }): Promise<IndependentRoute> {
        const data = await callTransportApi<any>('route_save', { method: 'POST', body: input });
        return mapRoute(data.route);
    },

    async deleteRoute(id: string, operatorId: string): Promise<void> {
        await callTransportApi('route_delete', { method: 'POST', body: { id, operatorId } });
    },

    async saveSubscription(input: Partial<IndependentSubscription> & {
        operatorId: string; routeId: string; studentName: string; schoolName: string; parentName: string; parentPhone: string;
    }): Promise<IndependentSubscription> {
        const data = await callTransportApi<any>('subscription_save', { method: 'POST', body: input });
        return mapSub(data.subscription);
    },

    async bulkImportSubscriptions(input: {
        operatorId: string;
        skipDuplicates?: boolean;
        rows: Array<{
            routeId: string;
            studentName: string;
            schoolName: string;
            gradeOrClass?: string;
            parentName: string;
            parentPhone: string;
            parentEmail?: string;
            pickupLandmark?: string;
            dropoffLandmark?: string;
            tripPreference?: IndependentTripPreference;
            billingCycle?: IndependentBillingCycle;
            feeAmount?: number;
            status?: 'active' | 'pending' | 'paused';
        }>;
    }): Promise<{ createdCount: number; skippedCount: number; failedRows: Array<{ index: number; studentName?: string; reason: string }>; subscriptions: IndependentSubscription[] }> {
        const data = await callTransportApi<any>('subscriptions_bulk_import', { method: 'POST', body: input });
        return {
            createdCount: Number(data.createdCount || 0),
            skippedCount: Number(data.skippedCount || 0),
            failedRows: Array.isArray(data.failedRows) ? data.failedRows : [],
            subscriptions: (data.subscriptions || []).map(mapSub),
        };
    },

    async setSubscriptionStatus(id: string, operatorId: string, status: IndependentSubscription['status']): Promise<IndependentSubscription> {
        const data = await callTransportApi<any>('subscription_status', { method: 'POST', body: { id, operatorId, status } });
        return mapSub(data.subscription);
    },

    async deleteSubscription(id: string, operatorId: string): Promise<void> {
        await callTransportApi('subscription_delete', { method: 'POST', body: { id, operatorId } });
    },

    async generateBills(operatorId: string, periodLabel: string): Promise<number> {
        const data = await callTransportApi<{ createdCount: number }>('bills_generate', { method: 'POST', body: { operatorId, periodLabel } });
        return data.createdCount || 0;
    },

    async saveBill(input: {
        id?: string;
        operatorId: string;
        subscriptionId: string;
        periodLabel: string;
        amount: number;
        notes?: string;
        status?: 'unpaid' | 'waived';
    }): Promise<IndependentBill> {
        const data = await callTransportApi<any>('bill_save', { method: 'POST', body: input });
        return mapBill(data.bill);
    },

    async setBillStatus(id: string, operatorId: string, status: 'waived' | 'unpaid'): Promise<IndependentBill> {
        const data = await callTransportApi<any>('bill_status', { method: 'POST', body: { id, operatorId, status } });
        return mapBill(data.bill);
    },

    async deleteBill(id: string, operatorId: string): Promise<void> {
        await callTransportApi('bill_delete', { method: 'POST', body: { id, operatorId } });
    },

    async recordBillPayment(input: { id: string; operatorId: string; amountPaid: number; paymentMethod?: string; paymentReference?: string; notes?: string; paidAt?: string; postedBy?: string }): Promise<IndependentBill> {
        const data = await callTransportApi<any>('bill_record_payment', { method: 'POST', body: input });
        return mapBill(data.bill);
    },

    async postPayment(input: {
        operatorId: string;
        subscriptionId: string;
        billId?: string;
        amount: number;
        paymentMethod?: string;
        paymentReference?: string;
        notes?: string;
        paidAt?: string;
        postedBy?: string;
    }): Promise<{ receiptNumber: string; payments: IndependentPayment[]; updatedBalance?: number }> {
        const data = await callTransportApi<any>('payment_post', { method: 'POST', body: input });
        return {
            receiptNumber: data.receiptNumber,
            payments: (data.payments || []).map(mapPayment),
            updatedBalance: data.updatedBalance != null ? Number(data.updatedBalance) : undefined,
        };
    },

    async reversePayment(id: string, operatorId: string, reason: string): Promise<IndependentPayment> {
        const data = await callTransportApi<any>('payment_reverse', { method: 'POST', body: { id, operatorId, reason } });
        return mapPayment(data.payment);
    },

    async getTripsToday(operatorId: string, routeId?: string): Promise<IndependentTripLog[]> {
        const query: Record<string, string> = { operatorId };
        if (routeId) query.routeId = routeId;
        const data = await callTransportApi<any>('trips_today', { query });
        return (data.trips || []).map(mapTrip);
    },

    async logTripEvent(input: {
        operatorId: string; routeId: string; subscriptionId: string;
        direction: 'to_school' | 'from_school'; eventType: IndependentTripEvent;
        lat?: number; lng?: number; smsSent?: boolean;
    }): Promise<IndependentTripLog> {
        const data = await callTransportApi<any>('trip_log', { method: 'POST', body: input });
        return mapTrip(data.trip);
    },

    async getPublicOperator(slug: string): Promise<{ operator: IndependentOperator; routes: IndependentRoute[] }> {
        const data = await callTransportApi<any>('public_operator', { query: { slug } });
        return {
            operator: mapOp(data.operator),
            routes: (data.routes || []).map(mapRoute),
        };
    },

    async publicSubscribe(input: {
        operatorSlug: string; routeId: string; studentName: string; schoolName: string;
        gradeOrClass?: string; parentName: string; parentPhone: string; parentEmail?: string;
        pickupLandmark?: string; dropoffLandmark?: string; tripPreference: IndependentTripPreference; billingCycle: IndependentBillingCycle;
        paymentMode?: 'pay_later' | 'paid_now'; paymentReference?: string;
    }): Promise<{ subscription: IndependentSubscription; bill: IndependentBill; operatorName: string }> {
        const data = await callTransportApi<any>('public_subscribe', { method: 'POST', body: input });
        return {
            subscription: mapSub(data.subscription),
            bill: mapBill(data.bill),
            operatorName: data.operatorName,
        };
    },

    async lookupParentSubscriptions(operatorSlug: string, parentPhone: string): Promise<Array<{
        id: string;
        routeId: string;
        routeName?: string | null;
        studentName: string;
        schoolName: string;
        gradeOrClass?: string | null;
        pickupLandmark?: string | null;
        dropoffLandmark?: string | null;
        tripPreference: IndependentTripPreference;
        status: string;
    }>> {
        const data = await callTransportApi<any>('public_parent_subscriptions', {
            method: 'POST',
            body: { operatorSlug, parentPhone },
        });
        return (data.subscriptions || []).map((r: any) => ({
            id: r.id,
            routeId: r.route_id,
            routeName: r.route_name || null,
            studentName: r.student_name,
            schoolName: r.school_name,
            gradeOrClass: r.grade_or_class || null,
            pickupLandmark: r.pickup_landmark || null,
            dropoffLandmark: r.dropoff_landmark || null,
            tripPreference: r.trip_preference || 'both',
            status: r.status || 'active',
        }));
    },

    async updateParentStops(input: {
        operatorSlug: string;
        subscriptionId: string;
        parentPhone: string;
        pickupLandmark?: string;
        dropoffLandmark?: string;
    }): Promise<{
        id: string;
        routeId: string;
        routeName?: string | null;
        studentName: string;
        schoolName: string;
        gradeOrClass?: string | null;
        pickupLandmark?: string | null;
        dropoffLandmark?: string | null;
        tripPreference: IndependentTripPreference;
        status: string;
    }> {
        const data = await callTransportApi<any>('public_parent_update_stops', {
            method: 'POST',
            body: input,
        });
        const r = data.subscription;
        return {
            id: r.id,
            routeId: r.route_id,
            routeName: r.route_name || null,
            studentName: r.student_name,
            schoolName: r.school_name,
            gradeOrClass: r.grade_or_class || null,
            pickupLandmark: r.pickup_landmark || null,
            dropoffLandmark: r.dropoff_landmark || null,
            tripPreference: r.trip_preference || 'both',
            status: r.status || 'active',
        };
    },

    async saveDriver(input: Partial<IndependentDriver> & { operatorId: string; fullName: string; phoneNumber: string }): Promise<IndependentDriver> {
        const data = await callTransportApi<any>('driver_save', { method: 'POST', body: input });
        return mapDriver(data.driver);
    },

    async deleteDriver(id: string, operatorId: string): Promise<void> {
        await callTransportApi('driver_delete', { method: 'POST', body: { id, operatorId } });
    },

    async saveExpense(input: Partial<IndependentExpense> & { operatorId: string; description: string; amount: number }): Promise<IndependentExpense> {
        const data = await callTransportApi<any>('expense_save', { method: 'POST', body: input });
        return mapExpense(data.expense);
    },

    async deleteExpense(id: string, operatorId: string): Promise<void> {
        await callTransportApi('expense_delete', { method: 'POST', body: { id, operatorId } });
    },

    async saveSchool(input: Partial<IndependentSchool> & { operatorId: string; schoolName: string }): Promise<IndependentSchool> {
        const data = await callTransportApi<any>('school_save', { method: 'POST', body: input });
        return mapSchool(data.school);
    },

    async deleteSchool(id: string, operatorId: string): Promise<void> {
        await callTransportApi('school_delete', { method: 'POST', body: { id, operatorId } });
    },

    async mergeSchools(input: { operatorId: string; sourceNames: string[]; targetSchoolName: string }): Promise<{ studentsUpdated: number; routesUpdated: number }> {
        const data = await callTransportApi<any>('school_merge', { method: 'POST', body: input });
        return {
            studentsUpdated: Number(data.studentsUpdated || 0),
            routesUpdated: Number(data.routesUpdated || 0),
        };
    },

    async syncSchoolsFromRecords(operatorId: string): Promise<{ addedCount: number; schools: IndependentSchool[] }> {
        const data = await callTransportApi<any>('schools_sync_from_records', { method: 'POST', body: { operatorId } });
        return {
            addedCount: Number(data.addedCount || 0),
            schools: (data.schools || []).map(mapSchool),
        };
    },
};
