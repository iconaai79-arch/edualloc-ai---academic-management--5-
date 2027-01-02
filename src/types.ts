/** HIS Nexus Type Definitions **/
export type Role = 'super_admin' | 'group_admin' | 'reseller' | 'county_admin' | 'county_staff' | 'constituency_admin' | 'constituency_staff' | 'admin' | 'staff' | 'support_staff' | 'cleaner' | 'groundsman' | 'maintenance' | 'messenger' | 'subordinate' | 'hod' | 'lecturer' | 'student' | 'prefect' | 'practice_teacher' | 'academics_officer' | 'parent' | 'librarian' | 'security' | 'info_desk' | 'store' | 'supplier' | 'head_teacher' | 'dos' | 'teacher' | 'class_supervisor' | 'deputy' | 'tto' | 'county_secretary' | 'county_driver' | 'county_store_keeper' | 'county_teacher' | 'county_director' | 'county_co' | 'county_cec' | 'county_deputy_governor' | 'county_governor' | 'boarding_master' | 'driver' | 'transport_assistant' | 'agrovet_admin' | 'coop_admin' | 'coop_chairman' | 'sacco_officer' | 'property_admin' | 'his_admin' | 'nurse' | 'pharmacy_admin' | 'pharmacist' | 'carwash_admin' | 'carwash_cashier' | 'carwash_waiter' | 'carwash_attendant' | 'transport_admin' | 'carwash_customer' | 'landlord' | 'tenant' | 'field_agent' | 'retail_agent' | 'mechanic_admin' | 'customer' | 'lead' | 'cooperative_manager' | 'legal_admin' | 'farmer' | 'rider' | 'church_admin' | 'church_member' | 'pastor' | 'deacon' | 'elder' | 'treasurer' | 'secretary' | 'worker' | 'member' | 'visitor' | 'driving_instructor' | 'construction_admin' | 'community_admin' | 'family_admin' | 'hospitality_admin' | 'alumni_admin' | 'campaign_admin' | 'campaign_agent' | 'fuel_admin' | 'attendant' | 'finance_officer' | 'procurement_officer' | 'hr_officer' | 'director' | 'finance' | 'sales' | 'reception' | 'event_manager' | 'managing_director' | 'hoi' | 'cateress' | 'caretaker' | 'operation_manager' | 'operations_manager' | 'restaurant_admin' | 'chef' | 'waiter' | 'cashier' | 'patriarch' | 'matriarch' | 'council_elder' | 'branch_leader' | 'youth_member' | 'descendant' | 'deputy_hoi_academics' | 'deputy_hoi_boarding' | 'deputy_hoi_administration' | 'cao' | 'accounts_clerk' | 'housekeeping_attendant' | 'house_keeping_attendant' | 'boarding_mistress' | 'head_cook' | 'cook' | 'sacco_admin';


export type RankingCriteria = 'points' | 'mean_points' | 'total_marks';

export interface AcademicConfig {
    rankingEnabled: boolean;
    rankingCriteria: RankingCriteria;
    subjectRankingEnabled: boolean;
    assessmentWeighting?: Record<string, number>; // assessmentId -> weight (percentage)
    showAttendance: boolean;
    showFeeBalance: boolean;
    defaultIsSummative?: boolean;
}

export interface DemoRequest {
    id: string;
    name: string;
    email: string;
    institution: string;
    phone: string;
    message?: string;
    status: 'new' | 'contacted' | 'scheduled' | 'completed' | 'cancelled' | 'quote_sent';
    requestedAt: string;
    createdAt: string;
    quoteAmount?: number;
    quoteItems?: InvoiceItem[];
    payments?: any[];
    quoteUrl?: string;
    conversationTranscript?: Array<{ role: 'user' | 'model' | 'assistant'; text: string; timestamp?: string }> | string;
    source?: string;
    notes?: string;
}

export interface MarketingProspect {
    id: string;
    businessName: string;
    niche: string;
    email: string;
    phone?: string;
    websiteUrl?: string;
    location?: string;
    leadScore: number;
    aiSummary?: string;
    status: 'new' | 'contacted' | 'qualified' | 'customer' | 'ignored';
    lastProcessedAt: string;
    createdAt: string;
}

export interface FtpConfig {
    host: string;
    port: number;
    user: string;
    password?: string;
    secure?: boolean;
    remoteRoot?: string;
    publicUrlRoot?: string;
}

export interface CampaignProfile {
    id: string;
    institutionId: string;
    candidateName: string;
    position: 'MCA' | 'MP' | 'Women Rep' | 'Senator' | 'Governor' | 'President' | 'Deputy';
    partyName?: string;
    county?: string;
    constituency?: string;
    ward?: string;
    constituencyWard?: string; // Legacy/Display
    manifestoAiDraft?: string;
    agendas?: string[]; // Structured list of key agendas
    tagline?: string;
    logoUrl?: string;
    targetVoterCount: number;
    inviteSlug?: string;
    profilePicture?: string;
    campaignPosters?: string[];
    brandingStatus?: 'none' | 'pending' | 'paid' | 'active';
    brandingConfig?: {
        logoVerified?: boolean;
        brandedSmsEnabled?: boolean;
        posterStyle?: string;
    };
    createdAt: string;
}

export interface VoterOutreach {
    id: string;
    campaignId: string;
    institutionId?: string;
    voterName?: string;
    phoneNumber: string;
    idNumber?: string;
    votingCenter?: string;
    ward?: string;
    village?: string;
    status: 'uncontacted' | 'supporter' | 'undecided' | 'opposed';
    lastContactedAt?: string;
    notes?: string;
    createdAt: string;
}

export interface CampaignVillage {
    id: string;
    campaignId: string;
    institutionId?: string;
    wardName: string;
    villageName: string;
    createdAt: string;
}

export interface DisciplineIncident {
    id: string;
    institutionId: string;
    studentId: string;
    studentName: string;
    type?: string;
    incidentType?: string;
    severity?: 'Low' | 'Medium' | 'High' | 'Critical';
    description: string;
    actionTaken?: string;
    status: 'pending' | 'resolved' | 'escalated' | 'Pending' | 'Resolved' | 'Escalated';
    timestamp: string;
    recordedBy: string;
}

export interface Expense {
    id: string;
    institutionId: string;
    category: string | 'Salaries' | 'Utilities' | 'Maintenance' | 'Supplies' | 'Marketing' | 'Taxes' | 'Other';
    amount: number;
    description: string;
    date: string;
    recordedBy?: string;
    status?: 'pending' | 'approved' | 'paid' | 'draft';
    paymentMethod?: string;
    attachmentUrl?: string;
    referenceNumber?: string;
    voteHeadId?: string;
    bankAccountId?: string;
    payeeName?: string;
    approvedBy?: string;
    signatureData?: string;
}

export interface FinanceNumberingConfig {
    id: string;
    institutionId: string;
    documentType: 'invoice' | 'receipt' | 'payment_voucher' | 'credit_note' | 'debit_note' | 'goods_in_lieu';
    prefix: string;
    nextNumber: number;
    createdAt?: string;
    updatedAt?: string;
}

export interface FinancialGoal {
    id: string;
    institutionId: string;
    title?: string;
    targetAmount: number;
    currentAmount?: number;
    deadline?: string;
    status?: 'on_track' | 'behind' | 'achieved';
    period?: string;
    category?: 'Fees' | 'Donations' | 'Grants' | 'Other';
    startDate?: string;
    endDate?: string;
}

export interface PayrollRecord {
    id: string;
    institutionId: string;
    staffId: string;
    userId?: string;
    staffName?: string;
    month: string;
    year?: number;
    basicPay?: number;
    basicSalary?: number;
    grossSalary?: number;
    allowances: number | { name: string; amount: number }[];
    deductions: number | { name: string; amount: number }[];
    netPay?: number;
    netSalary?: number;
    status: 'pending' | 'processed' | 'paid' | 'draft' | 'approved';
    paymentDate?: string;
    paymentMethod?: string;
    recordedBy?: string;
    processedAt?: string;
}

export interface AllowanceCategory {
    id: string;
    institutionId: string;
    name: string;
    code?: string;
    type: 'taxable' | 'non_taxable';
    calculationType: 'fixed' | 'percentage';
    defaultAmount?: number;
    defaultPercentage?: number;
    description?: string;
    isStatutory?: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}

export interface DeductionCategory {
    id: string;
    institutionId: string;
    name: string;
    code?: string;
    type: 'pre_tax' | 'post_tax' | 'statutory';
    calculationType: 'fixed' | 'percentage';
    defaultAmount?: number;
    defaultPercentage?: number;
    description?: string;
    isStatutory?: boolean;
    beneficiaryName?: string;
    accountNumber?: string;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}

export interface AssignedAllowance {
    categoryId?: string;
    name: string;
    amount: number;
    type?: 'taxable' | 'non_taxable';
}

export interface AssignedDeduction {
    categoryId?: string;
    name: string;
    amount: number;
    type?: 'pre_tax' | 'post_tax' | 'statutory';
    referenceNumber?: string;
}

// ─── Employee Documents Management Types ───

export type EmployeeDocumentCategory =
    | 'contract'
    | 'national_id'
    | 'academic_certificate'
    | 'kra_pin'
    | 'social_security'
    | 'cv_resume'
    | 'conduct_certificate'
    | 'medical_report'
    | 'appraisal'
    | 'disciplinary'
    | 'bank_details'
    | 'other';

export interface EmployeeDocument {
    id: string;
    institutionId?: string;
    userId: string;
    name: string;
    category: EmployeeDocumentCategory;
    fileUrl: string;
    fileName: string;
    fileSize?: string;
    fileType?: string;
    uploadDate: string;
    expiryDate?: string;
    notes?: string;
    uploadedBy?: string;
    status?: 'active' | 'expiring_soon' | 'expired' | 'archived';
    createdAt?: string;
    updatedAt?: string;
}

// ─── ZKTeco Biometric Integration Types ───

export interface BiometricDevice {
    id: string;
    institutionId: string;
    serialNumber: string;
    deviceName: string;
    deviceModel?: string;
    ipAddress?: string;
    port?: number | string;
    locationDescription?: string;
    protocol: 'adms' | 'pull' | 'biotime' | 'dahua' | 'dahua_cgi' | 'http_push';
    pushUrl?: string;
    lastSyncAt?: string;
    isActive: boolean;
    createdAt: string;
    updatedAt?: string;
}

export interface BiometricEnrollment {
    id: string;
    institutionId: string;
    staffId: string;
    devicePin: string;
    fingerprintIndex?: number;
    enrolledAt: string;
    isActive: boolean;
    // Joined fields
    staffName?: string;
    staffRole?: string;
}

export interface StaffAttendanceLog {
    id: string | number;
    institutionId: string;
    staffId?: string;
    deviceId?: string;
    devicePin: string;
    punchTime: string;
    punchType: number;
    verificationMethod: number;
    rawData?: string;
    isProcessed: boolean;
    createdAt: string;
    // Joined fields
    staffName?: string;
}

export interface StaffAttendanceDaily {
    id: string;
    institutionId: string;
    staffId: string;
    attendanceDate: string;
    firstIn?: string;
    lastOut?: string;
    totalHours: number;
    overtimeHours: number;
    status: 'present' | 'absent' | 'half-day' | 'leave' | 'holiday';
    lateMinutes: number;
    earlyLeaveMinutes: number;
    punchCount: number;
    notes?: string;
    createdAt: string;
    updatedAt?: string;
    // Joined fields
    staffName?: string;
    staffRole?: string;
}

export interface CampaignGroup {
    id: string;
    campaignId: string;
    institutionId?: string;
    name: string;
    description?: string;
    createdAt: string;
}

export interface CampaignGroupMember {
    id: string;
    groupId: string;
    voterId: string;
    campaignId: string;
    institutionId?: string;
    createdAt: string;
}

export interface CampaignVote {
    id: string;
    voterId: string;
    campaignId: string;
    position: string;
    rating: number;
    comment?: string;
    createdAt: string;
}

export interface CampaignEvent {
    id: string;
    campaignId: string;
    institutionId?: string;
    title: string;
    description?: string;
    location: string;
    eventType: 'rally' | 'townhall' | 'strategy_meeting' | 'door_to_door' | 'fundraiser';
    eventTime: string;
    attendanceEstimate: number;
    actualAttendance?: number;
    aiSpeechNotes?: string;
    createdAt: string;
}


export interface Unavailability {
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    status: 'active' | 'inactive';
}

export interface User {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
    staffId?: string;
    teacherCode?: string;
    code?: string;
    pinCode?: string;
    pf?: string;
    pfNumber?: string;
    pfNo?: string;
    role: Role;
    roles?: Role[];
    institutionId: string;
    password?: string;
    departmentId?: string;
    expertise?: string[];
    unavailability?: Unavailability[];
    courseId?: string;
    courseLevelId?: string;
    enrolledSubjectIds?: string[];
    parentIds?: string[];
    studentIds?: string[];
    gender?: 'Male' | 'Female' | 'Other';
    profilePhotoUrl?: string | null;
    passwordLastUpdated?: string;
    passwordExpiresAt?: string;
    countyId?: string;
    isImpersonated?: boolean;
    impersonatedByReseller?: boolean;
    vehicleId?: string;
    farmerId?: string;
    riderId?: string;
    driverType?: 'staff' | 'private';
    nationalId?: string;
    smsBalance?: number;
    subscriptionStatus?: 'active' | 'expired' | 'none';
    subscriptionExpiry?: string;
    walletBalance?: number;
    loyaltyPoints?: number;
    autoMarketPlaceUrl?: string;
    metadata?: any;
    hourlyRate?: number;
    hourly_rate?: number;
    weekdayHourlyRate?: number;
    weekday_hourly_rate?: number;
    weekendHourlyRate?: number;
    weekend_hourly_rate?: number;
    designation?: string;
    department?: string;
    firstName?: string;
    lastName?: string;
    documents?: EmployeeDocument[];
    createdAt?: string;
    admissionNumber?: string;
    admission_number?: string;
    admissionNo?: string;
    assessmentNo?: string;
    assessmentNumber?: string;
    dateOfBirth?: string;
    dob?: string;
    studentClass?: string;
    supervisedClass?: string;
    isClassSupervisor?: boolean;
    branchId?: string | null;
    branch_id?: string | null;
    permissions?: string[];
    customPermissions?: Record<string, boolean>;
    secondaryPhone?: string;
    parentPhone?: string;
    guardianPhone?: string;
    parentPhone2?: string;
    guardianPhone2?: string;
    // Academic fields
    stream?: string;
    className?: string;
    classLevel?: string;
    parentName?: string;
    // Alias fields
    county?: string;
}

export interface StudentEnrollment {
    id: string;
    institutionId: string;
    userId: string;
    courseId?: string;
    classId?: string;
    enrollmentType: 'academic' | 'driving_school';
    admissionNumber?: string;
    assessmentNo?: string;
    assessmentNumber?: string;
    dateOfBirth?: string;
    dob?: string;
    leadershipPosition?: string;
    status: 'Enrolled' | 'Active' | 'Graduated' | 'Suspended' | 'Dropped';
    enrollmentDate: string;
    studentId?: string;
    parentPhone?: string;
    phoneNumber?: string;
    firstName?: string;
    lastName?: string;
    stream?: string;
    metadata: {
        dateOfBirth?: string;
        dob?: string;
        leadershipPosition?: string;
        licenseTypeInterested?: string;
        licenseCategory?: string;
        preferredInstructorId?: string;
        theoryProgressPercent?: number;
        practicalProgressPercent?: number;
        ntsaBookingStatus?: string;
        priorAttendedDays?: number;
        gradeLevel?: string;
        stream?: string;
        subjects?: string[];
        parentName?: string;
        parentPhone?: string;
        parentEmail?: string;
        boardingStatus?: 'day_scholar' | 'boarder';
    } | any;
    createdAt?: string;
    updatedAt?: string;
}

export interface GradeDefinition {
    id: string;
    grade: string;
    minScore: number;
    maxScore: number;
    points: number;
    comment: string;
}

export interface GradingSystem {
    id: string;
    name: string;
    definitions: GradeDefinition[];
}

export interface ExamSession {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
}

export interface ExamTimetableSettings {
    sessionsPerDay: ExamSession[];
    rules: string[];
}

export interface ScheduleProfile {
    id: string;
    name: string;
    operatingDays: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday')[];
    startTime: string;
    endTime: string;
    periods: TimetablePeriod[];
    cellSpanMinutes: number;
    breaks: Break[];
}

export interface CountyFleetVehicle {
    id: string;
    countyId: string;
    vehicleReg: string;
    makeModel: string;
    vehicleType: string;
    department: string;
    assignedDriverName?: string;
    assignedDriverPhone?: string;
    assignedSubCounty?: string;
    fuelCardNumber?: string;
    fuelType?: 'Diesel' | 'Petrol' | 'Electric' | 'Hybrid';
    tankCapacityLiters?: number;
    currentOdometerKm: number;
    nextServiceDueKm: number;
    tireHealthPct?: number;
    insurancePolicyNumber?: string;
    insuranceExpiryDate?: string;
    inspectionExpiryDate?: string;
    gpsTrackerId?: string;
    status: 'operational' | 'service_due' | 'in_maintenance' | 'grounded';
    purchaseYear?: number;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface County {
    id: string;
    name: string;
    code: string;
    email: string;
    phoneNumber: string;
    adminName?: string;
    governorName?: string;
    deputyGovernorName?: string;
    headquarters?: string;
    address?: string;
    postalCode?: string;
    status: 'active' | 'suspended';
    createdAt: string;
    location?: { latitude: number; longitude: number };
    logoUrl?: string;
    letterheadUrl?: string;
    sealUrl?: string;
    stampUrl?: string;
    signatureUrl?: string;
    primaryColor?: string;
    secondaryColor?: string;
    motto?: string;
    website?: string;
    registered_voters?: number;
    adminId?: string;
    directorOfEducation?: string;
    smsBalance?: number;
}

export interface PoliticalParty {
    id: string;
    name: string;
    acronym?: string;
    logoUrl?: string;
    description?: string;
    createdAt?: string;
}

export interface Constituency {
    id: string;
    countyId: string;
    name: string;
    code?: string;
    registered_voters?: number;
    createdAt?: string;
    status?: 'active' | 'trial' | 'suspended';
    trialEndsAt?: string;
    subscriptionEndsAt?: string;
}

export interface Ward {
    id: string;
    constituencyId: string;
    name: string;
    code?: string;
    registered_voters?: number;
    createdAt?: string;
}


export interface ICDCode {
    id: string;
    code: string;
    description: string;
    category?: string;
    version?: string;
    createdAt?: string;
}

export interface HISClaim {
    id: string;
    institutionId: string;
    patientId: string;
    visitId?: string;
    icdCode: string;
    serviceType: string;
    amount: number;
    status: 'Pending' | 'Submitted' | 'Approved' | 'Rejected' | 'Paid';
    claimNumber: string;
    shaResponseCode?: string;
    createdAt: string;
}

export interface CoopSettings {
    payoutRate?: number;
    milkPrice?: number;
    teaPrice?: number;
    coffeePrice?: number;
    advanceLimit?: number;
    farmerSmsBillingEnabled?: boolean;
    requireCurrentMonthDeliveryForCredit?: boolean;
    approverIds?: string[]; // IDs of users authorized to approve sensitive transactions
}

export interface Branch {
    id: string;
    institution_id: string;
    institutionId?: string;
    name: string;
    location?: string;
    code?: string;
    phone?: string;
    email?: string;
    managerUserId?: string;
    manager_user_id?: string;
    isActive?: boolean;
    is_active?: boolean;
    linked_institution_id?: string;
    linkedInstitutionId?: string;
    created_at?: string;
    updated_at?: string;
}

export interface TrialExtensionLog {
    id: string;
    institutionId: string;
    institutionName?: string;
    resellerId: string;
    extendedBy: string;
    extendedAt: string;
    daysAdded: number;
    previousEnd: string;
    newEnd: string;
    reason: string;
}

export interface Institution {
    id: string;
    name: string;
    email: string;
    phoneNumber: string;
    address?: string;
    institutionType: 'Education' | 'Business' | 'Broadcaster' | 'Reseller' | 'HIS' | 'Cooperative' | 'SACCO' | 'Agrovet' | 'Church' | 'Property Management' | 'Pharmacy' | 'Primary' | 'Secondary' | 'Law Firm' | 'Driving School' | 'Beauty College' | 'Logistics' | 'Community' | 'Hospitality' | 'Construction' | 'Chemist' | 'Political Campaign' | 'Fuel Station' | 'Retail' | 'Transport' | 'Car Showroom' | 'Constituency' | 'Restaurant' | 'IELTS Academy' | 'Maize Miller' | 'Milling' | 'Invoicing' | 'Billing Services';
    category?: string;
    schoolOwnership?: 'Public' | 'Private';
    school_ownership?: 'Public' | 'Private';
    parentInstitutionId?: string;
    createdAt?: string;
    businessSubType?: string; // Legacy field, eventually merge with category
    slug?: string;
    status: 'active' | 'trial' | 'suspended';
    itaxIntegrationStatus?: 'not_requested' | 'requested' | 'pending_activation' | 'active';
    itaxEnabled?: boolean;
    subscriptionEndsAt?: string;
    trialEndsAt?: string;
    trialExtensionsUsed?: number;
    maxTrialExtensions?: number;
    maxTrialExtensionDays?: number;
    trialExtensionHistory?: TrialExtensionLog[];
    billingModel?: 'fixed' | 'prepaid_student' | 'postpaid_student';
    ratePerStudent?: number;
    billingCycleAnchor?: string;
    isSuspendedForBilling?: boolean;
    institutionCode?: string;
    themeColor?: string;
    logoUrl?: string | null;
    headerImageUrl?: string | null;
    letterheadUrl?: string | null;
    stampUrl?: string | null;
    footerImageUrl?: string | null;
    letterheadConfig?: LetterheadConfig;
    location?: { latitude: number; longitude: number };
    customSubscriptionPrice?: { monthly?: number; quarterly?: number; yearly?: number };
    gradingSystems?: GradingSystem[];
    gradingSystem?: GradeDefinition[];
    activeGradingSystemId?: string;
    timetableSettings?: TimetableSettings;
    examTimetableSettings?: ExamTimetableSettings;
    useAllocationRequests?: boolean;
    checkinRadiusEnabled?: boolean;
    checkinRadiusMeters?: number;
    scheduleProfiles?: ScheduleProfile[];
    aiModelTier?: 'free' | 'premium';
    hasTransport?: boolean;
    streamDefinitions?: string[];
    countyId?: string;
    subCounty?: string;
    constituency?: string;
    ward?: string;
    resellerId?: string;
    reseller_id?: string;
    isOtpEnabled?: boolean;
    sessionExpiryMinutes?: number;
    smsBalance?: number;
    customSmsPrice?: number | null;
    enableLowSmsReminders?: boolean;
    lowSmsThreshold?: number;
    smsConfig?: SmsConfig;
    whatsappConfig?: WhatsAppConfig;
    mpesaConfig?: MpesaConfig;
    emailConfig?: EmailConfig;
    customModulePricing?: Record<string, { monthly?: number; yearly?: number; perStudent?: number; perEmployee?: number; billingCycle?: StudentBillingCycle | StandaloneEmployeeBillingCycle }>;
    studentBillingCycle?: StudentBillingCycle;
    parentAbsenceNotificationsEnabled?: boolean;
    marketplaceEnabled?: boolean;
    listingQuota?: number;
    airtelMoneyConfig?: AirtelMoneyConfig;
    intasendConfig?: IntasendConfig;
    ncbaConfig?: NcbaConfig;
    kcbConfig?: KcbConfig;
    equityConfig?: EquityConfig;
    imConfig?: ImConfig;
    googleDriveConfig?: GoogleDriveConfig;
    farmerSmsBillingEnabled?: boolean;
    moduleStates?: InstitutionModuleState[];
    coopSettings?: CoopSettings;
    coopConfig?: CoopB2bConfig;
    academicConfig?: AcademicConfig;
    region?: string;
    uic?: string;
    knecCode?: string;
    cluster?: string;
    specialNeedType?: 'Regular' | 'SNE' | 'Integrated';
    disabilityType?: string;
    accommodationType?: 'Boarding' | 'Day' | 'Mixed';
    genderType?: 'Boys' | 'Girls' | 'Mixed';
    motto?: string;
    vision?: string;
    mission?: string;
    history?: string;
    showcaseCpanelUrl?: string;
    showcaseCpanelToken?: string;
    autoMarketPlaceUrl?: string;
    storeHoursEnforced?: boolean;
    storeOpenTime?: string;
    storeCloseTime?: string;
    kioskUrl?: string;
    customSubdomain?: string;
    useSubdomain?: boolean;
    kioskSecurityPin?: string;
    kioskStatus?: 'active' | 'locked';
    visitorAutoFinalizeEnabled?: boolean;
    visitorAutoFinalizeTime?: string; // HH:MM, e.g. "18:00"
    notifyHostOnVisitorArrival?: boolean; // Enable SMS notification to host upon visitor check-in
    visitorArrivalSmsTemplate?: string; // Custom SMS message template for visitor arrival
    classExamConfigs?: any[];
    treeGradingNodes?: Record<string, any>;
    classTeacherCommentsConfig?: any[];
    classRankingConfigs?: any[];
    othersExamSettings?: {
        inviteCode?: string;
        meanPointsDecimal?: number;
        meanScoreDecimal?: number;
        meanMarksDecimal?: number;
        absentGrade?: string;
        irregularityGrade?: string;
        incompleteGrade?: string;
        includeNonRankingInAnalysis?: boolean;
    };
    // Legacy / pdfService fields
    phone?: string;    // alias for phoneNumber used in some PDF templates
    website?: string;  // institution website URL
    // Legacy county/region alias
    county?: string;
    // School alias fields
    code?: string;
    streams?: string[];
}

export interface SchoolGallery {
    id: string;
    institutionId: string;
    imageUrl: string;
    caption?: string;
    eventDate?: string;
    sortOrder: number;
    createdAt: string;
}

export interface SchoolAd {
    id: string;
    institutionId: string;
    imageUrl: string;
    linkUrl?: string;
    title?: string;
    isActive: boolean;
    displayLocation: 'hero' | 'sidebar' | 'footer';
    createdAt: string;
}




export interface Department {
    id: string;
    name: string;
    institutionId: string;
}

export interface LessonStructure {
    periods: number;
    count: number;
    dedicatedRoomId?: string;
}

export type CbeRubricLevel = 'EE' | 'ME' | 'AE' | 'BE';

export interface CbeSubStrand {
    id: string;
    name: string;
    learningOutcomes?: string[];
}

export interface CbeStrand {
    id: string;
    subjectId: string;
    name: string;
    code?: string;
    subStrands: CbeSubStrand[];
}

export interface CbeLearningOutcomeAssessment {
    id: string;
    institutionId: string;
    studentId: string;
    subjectId: string;
    strandId: string;
    subStrandId: string;
    learningOutcomeText?: string;
    rubricScore: CbeRubricLevel;
    teacherRemarks?: string;
    academicYearId?: string;
    semesterId?: string;
    assessedByTeacherId?: string;
    assessedAt: string;
}

export interface CbeCompetencyAssessment {
    id: string;
    institutionId: string;
    studentId: string;
    academicYearId?: string;
    semesterId?: string;
    competencyRatings: Record<string, CbeRubricLevel>;
    valueRatings: Record<string, CbeRubricLevel>;
    generalTeacherComments?: string;
    assessedByTeacherId?: string;
    assessedAt: string;
}

export interface CbePortfolioItem {
    id: string;
    institutionId: string;
    studentId: string;
    subjectId?: string;
    subjectName: string;
    strandName?: string;
    subStrandName?: string;
    title: string;
    description?: string;
    mediaUrl: string;
    mediaType?: 'image' | 'video' | 'document' | 'audio';
    rubricScore?: CbeRubricLevel;
    teacherComments?: string;
    uploadedByTeacherId?: string;
    uploadedAt: string;
}

export interface Subject {
    id: string;
    code: string;
    name: string;
    description?: string;
    departmentId: string;
    institutionId: string;
    lessonStructure: LessonStructure[];
    isComplete?: boolean;
    hasExam?: boolean;
    dedicatedRoomId?: string;
    shortName?: string;
    abbreviation?: string;
    targetCourseLevelId?: string;
    targetClasses?: string[];
    assignedClasses?: string[];
    classes?: string[];
    cbeStrands?: CbeStrand[];
}

export interface LevelSubjectMetadata {
    subjectId: string;
    lessonStructure?: LessonStructure[];
    dedicatedRoomId?: string;
}

export interface CourseLevel {
    id: string;
    name: string;
    subjectIds: string[];
    subjectMetadata?: LevelSubjectMetadata[];
    classTeacherId?: string;
    roomId?: string;
    scheduleProfileId?: string;
}

export interface Course {
    id: string;
    name: string;
    code: string;
    departmentId: string;
    institutionId: string;
    academicLevelId: string;
    levels: CourseLevel[];
    streams?: string[];
    shortName?: string;
    curriculumType?: '8-4-4' | 'CBC' | 'British' | 'Montessori' | 'British & Montessori' | 'IGCSE' | 'Other';
    scheduleProfileId?: string;
}

export type MontessoriMilestoneRating = 'M' | 'P' | 'L' | 'F' | 'NI';

export interface MontessoriMilestone {
    id: string;
    description: string;
    rating?: MontessoriMilestoneRating;
}

export interface MontessoriDomainAssessment {
    domainName: string;
    milestones: MontessoriMilestone[];
}

export interface MontessoriTermActivities {
    expressiveArtsAndDesign?: string;
    celebrations?: string;
    languages?: string;
    sports?: string;
    experiments?: string;
    swimming?: string;
    otherActivities?: string;
}

export interface MontessoriAssessmentRecord {
    id: string;
    institutionId: string;
    studentId: string;
    studentName?: string;
    admissionNumber?: string;
    dateOfBirth?: string;
    age?: string;
    className?: string;
    reportDate?: string;
    term?: string;
    academicYear?: string;
    homeroomTutors?: string;
    domains: {
        cognitive: MontessoriDomainAssessment;
        emotional: MontessoriDomainAssessment;
        social: MontessoriDomainAssessment;
        physical: MontessoriDomainAssessment;
        languageAndLiteracy: MontessoriDomainAssessment;
        mathematics: MontessoriDomainAssessment;
    };
    activities: MontessoriTermActivities;
    summaryNarrative: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface AcademicLevel {
    id: string;
    name: string;
    code?: string;
    institutionId: string;
}

export interface Building {
    id: string;
    name: string;
    institutionId: string;
    location?: { latitude: number; longitude: number };
}

export interface Room {
    id: string;
    name: string;
    capacity: number;
    buildingId: string;
    institutionId: string;
    status: 'active' | 'inactive';
    equipment?: string[];
    location?: { latitude: number; longitude: number };
    shortName?: string;
    isShared?: boolean;
    concurrentSessions?: number;
}

export interface TimetablePeriod {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
}

export interface Break {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
    status: 'active' | 'inactive';
}

export interface TimetableSettings {
    operatingDays: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday')[];
    startTime: string;
    endTime: string;
    periods: TimetablePeriod[];
    periodLengthMinutes: number;
    cellSpanMinutes: number;
    defaultScheduleProfileId?: string;
    maxPeriodsPerDay: number;
    minWeeklyPeriods: number;
    maxWeeklyPeriods: number;
    breaks: Break[];
    constraints: TimetableConstraint[];
    teacherRules?: TeacherLogicRule[];
}

export type TeacherRuleType = 'max_consecutive_lessons' | 'max_lessons_per_day' | 'min_lessons_per_day' | 'preferred_start_time' | 'preferred_end_time' | 'no_lessons_after';

export interface TeacherLogicRule {
    id: string;
    type: TeacherRuleType;
    value: any;
    lecturerId?: string; // If null/empty, applies to all
    description: string;
}

export type TimetableConstraintType = 'consecutive_subjects' | 'same_day_subjects' | 'same_day_must_subjects' | 'no_break_between_subjects' | 'subject_time_off' | 'non_consecutive_subjects' | 'different_day_subjects' | 'same_time_subjects';

export interface TimetableConstraint {
    id: string;
    type: TimetableConstraintType;
    subjectIds: string[];
    description?: string;
    day?: string;
    startTime?: string;
    endTime?: string;
}

export type RequestStatus = 'pending' | 'hod_approved' | 'approved' | 'disapproved' | 'deallocation_pending' | 'change_request_pending';
export type Priority = 'High' | 'Medium' | 'Low';

export interface AllocationRequestPreferences {
    preferredDays: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday')[];
    preferredTimeSlots: ('Morning' | 'Afternoon')[];
    courseLevelIds?: string[];
}

export interface AllocationRequest {
    id: string;
    subjectId: string;
    lecturerId: string;
    institutionId: string;
    courseId?: string;
    courseLevelIds?: string[];
    status: RequestStatus;
    timestamp: string;
    priority: Priority;
    academicYearId: string;
    semesterId: string;
    justification?: string;
    preferences?: AllocationRequestPreferences;
    signatureUrl?: string | null;
    requesterId?: string;
    reviewedBy?: string;
    reviewedAt?: string;
    proposedChanges?: {
        priority?: Priority;
        justification?: string;
    };
    lessonStructure?: LessonStructure[];
}

export interface CommissionWithdrawalRequest {
    id: string;
    resellerId: string;
    resellerName: string;
    amount: number;
    status: 'pending' | 'approved' | 'rejected';
    requestedAt: string;
    processedAt?: string;
    notes?: string;
    accountDetails?: string;
}

export interface ResellerSmsTransaction {
    id: string;
    resellerId: string;
    resellerName?: string;
    tenantId: string;
    tenantName: string;
    units: number;
    ratePerUnit: number;
    wholesaleRate: number;
    totalAmount: number;
    profit: number;
    paymentMethod: 'mpesa' | 'cash' | 'bank' | 'credit';
    notes?: string;
    timestamp: string;
}

export interface ResellerPackageAdjustment {
    basePlanId: string;
    adjustmentAmount: number; // Markup added on top of Super Admin base rate per student (>= 0)
    customName?: string;
    customDescription?: string;
    isActive?: boolean;
}

export interface ResellerPackageConfig {
    id: string;
    institutionId: string; // resellerId
    resellerId: string;
    collectionMode: 'platform_ncba' | 'reseller_direct' | 'reseller_kcb';
    kcbConfig?: KcbConfig;
    directPaymentInstructions?: {
        paybill?: string;
        accountNumber?: string;
        tillNumber?: string;
        bankDetails?: string;
        phoneNumber?: string;
        notes?: string;
    };
    packageAdjustments: Record<string, ResellerPackageAdjustment>;
    institutionOverrides: Record<string, Record<string, number>>; // [clientInstitutionId][planId] = negotiated rate/student
    updatedAt?: string;
}

export interface ResellerSubscriptionOrder {
    id: string;
    institutionId: string; // resellerId
    resellerId: string;
    clientInstitutionId: string;
    clientInstitutionName: string;
    planId: string;
    planName: string;
    billingCycle: 'per_term' | 'per_year' | 'monthly';
    studentCount: number;
    baseRatePerStudent: number;
    clientRatePerStudent: number;
    baseTotalAmount: number;
    clientTotalAmount: number;
    resellerProfit: number;
    smsAllocated: number;
    collectionMode: 'platform_ncba' | 'reseller_direct' | 'reseller_kcb';
    clientPaymentReference?: string;
    clientPayerName?: string;
    clientPayerPhone?: string;
    superAdminPaymentReference?: string;
    status: 'pending_reseller_settlement' | 'completed' | 'cancelled';
    createdAt: string;
    completedAt?: string;
}

export interface TimetableEntry {
    id: string;
    day: string;
    startTime: string;
    endTime: string;
    subjectId: string;
    lecturerId: string;
    roomId: string;
    institutionId: string;
    academicYearId: string;
    semesterId: string;
    courseId: string;
    courseLevelId: string;
    levelId?: string;
    attendanceStatus?: 'present' | 'absent' | 'late' | 'pending_absence_request' | 'approved_absence';
    isConflicting?: boolean;
    scenarioId?: string;
    versionName?: string;
    duration?: number;
    sharedWithPracticeTeacherId?: string | null;
    // Database aliases
    start_time?: string;
    end_time?: string;
    subject_id?: string;
    lecturer_id?: string;
    room_id?: string;
    course_id?: string;
    course_level_id?: string;
}

export interface AcademicYear {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    institutionId: string;
    status: 'active' | 'inactive';
    isConcluded?: boolean;
    isCurrent?: boolean;
}

export type PromotionAction = 'promoted' | 'repeated' | 'graduated' | 'withdrawn';

export interface StudentPromotionRecord {
    id: string;
    institutionId: string;
    studentId: string;
    fromAcademicYearId: string;
    toAcademicYearId: string;
    fromClass: string;
    toClass: string;
    fromStream?: string;
    toStream?: string;
    action: PromotionAction;
    closingBalance: number;
    carriedOpeningBalance: number;
    promotedBy: string;
    promotedAt: string;
    metadata?: Record<string, any>;
}

export interface ExamPeriod {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
}

export interface SemesterSession {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    examPeriods?: ExamPeriod[];
}


export interface Semester {
    id: string;
    name: string;
    academicYearId: string;
    institutionId: string;
    startDate: string;
    endDate: string;
    status?: 'active' | 'inactive' | 'archived';
    requestDeadline?: string | null;
    enrollmentDeadline?: string | null;
    sessions?: SemesterSession[];
    isCurrent?: boolean;
}

export type StampMode = 'system_generated' | 'uploaded' | 'none';

export interface OfficialStampConfig {
    mode: StampMode;
    stampImageUrl?: string | null;
    inkColor?: string; // e.g. '#0047ab' (Royal Blue), '#1e3a8a' (Navy), '#4c1d95' (Violet), '#14532d' (Green), '#991b1b' (Crimson)
    daterColor?: string; // e.g. '#dc2626' (Red dater like Kenyan stamps)
    shape?: 'circle' | 'oval' | 'rectangle';
    institutionName?: string;
    addressLine?: string; // e.g. 'P.O BOX 1765-30100, ELDORET'
    contactPhone?: string; // e.g. 'TEL: 0723348912'
    department?: string; // e.g. 'FINANCE & BURSAR'
    customDatePrefix?: string; // e.g. 'Date' or 'PAID ON' or empty
    dateFormat?: 'DD/MM/YYYY' | 'DD-MM-YYYY' | 'DD MMM YYYY'; // e.g. '21 MAY 2025' or '21/05/2025'
    showSignatureLine?: boolean; // e.g. true for 'Sign:...................'
    signatureLabel?: string; // e.g. 'Sign:...................'
    showStars?: boolean;
    showDate?: boolean;
    rotationAngle?: number; // e.g. -3
}

export interface LetterheadConfig {
    headerImageUrl: string | null;
    stampImageUrl: string | null;
    footerImageUrl?: string | null;
    footerText?: string;
    showStamp?: boolean;
    stampConfig?: OfficialStampConfig;
    /** Show student passport photo on Student Statements of Account (default: true) */
    showStudentPhotoOnStatements?: boolean;
}

export interface SmsConfig {
    provider: string;
    apiKey: string;
    apiSecret: string;
    fromNumber: string;
    baseUrl?: string;
    api_url?: string;
    method?: 'GET' | 'POST';
    headers?: { name: string; value: string }[];
    params?: { name: string; value: string }[];
    smsUnitPrice?: number;
    minSmsUnits?: number;
    enableLowSmsReminders?: boolean;
    lowSmsThreshold?: number;
    accountId?: string;
    authToken?: string;
    userId?: string;
    username?: string;
}

export interface EmailConfig {
    provider: 'smtp' | 'resend';
    host?: string;
    port?: number;
    username?: string;
    password?: string;
    encryption?: 'tls' | 'ssl' | 'none';
    resendApiKey?: string;
    fromName: string;
    fromEmail: string;
    replyTo?: string;
}

export interface WhatsAppConfig {
    id?: string;
    institution_id?: string;
    provider_type?: 'gateway' | 'meta_cloud';
    gateway_url?: string | undefined;
    api_key?: string | undefined;
    instance_name?: string | undefined;
    phone_number?: string | undefined;
    is_connected?: boolean;
    qr_code_data?: string | undefined;
    meta_phone_number_id?: string | undefined;
    meta_access_token?: string | undefined;
    meta_waba_id?: string | undefined;
    auto_send_receipts?: boolean;
    auto_send_fee_reminders?: boolean;
    auto_send_academic_results?: boolean;
    allow_institution_failover?: boolean;
    global_dispatch_enabled?: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface WhatsAppLog {
    id: string;
    institution_id: string;
    recipient: string;
    recipient_name?: string;
    message_type: 'text' | 'document' | 'receipt' | 'fee_reminder' | 'academic_results' | 'broadcast';
    content?: string;
    media_url?: string;
    file_name?: string;
    status: 'queued' | 'sent' | 'delivered' | 'failed';
    error_message?: string;
    created_at: string;
}

export interface InstitutionModuleState {
    id: string;
    moduleId: string;
    institutionId: string;
    status: 'inactive' | 'trial' | 'active' | 'expired' | 'suspended';
    activatedAt?: string;
    trialEndsAt?: string;
    subscriptionEndsAt?: string;
    createdAt?: string;
    updatedAt?: string;
    data?: any;  // arbitrary JSON payload stored alongside the module state
}

export type StudentBillingCycle = 'per_student_month' | 'per_student_term' | 'per_student_year';
export type StandaloneEmployeeBillingCycle = 'per_employee_month' | 'per_employee_year';

export interface EducationModuleRateConfig {
    rate: number;
    billingCycle: StudentBillingCycle;
}

export interface SubscriptionConfig {
    defaultMonthlyPrice: number;
    defaultQuarterlyPrice?: number;
    defaultYearlyPrice: number;
    baseCostPerStudent?: number;
    studentBillingCycle?: StudentBillingCycle;
    libraryCostPerStudent?: number;
    boardingCostPerStudent?: number;
    transportCostPerStudent?: number;
    propertyCostPerTenant?: number;
    hrPayrollCostPerEmployee?: number;
    hrPayrollBillingCycle?: StandaloneEmployeeBillingCycle;
    educationModuleRates?: Record<string, EducationModuleRateConfig>;
    resellerMaxTrialExtensions?: number;
    resellerMaxTrialExtensionDays?: number;
}

export interface DatabaseConfig {
    dbType: 'mysql' | 'postgresql' | 'none';
    host: string;
    port: string;
    username: string;
    password?: string;
    dbName: string;
    supabaseUrl?: string;
    supabaseAnonKey?: string;
}

export interface MpesaConfig {
    paybillNumber: string;
    accountNumber: string;
    consumerKey: string;
    consumerSecret: string;
    passkey: string;
    environment?: 'sandbox' | 'production';
    shortcode?: string;  // alias / override for paybillNumber in some UI contexts
}

export interface NcbaConfig {
    clientId: string;
    clientSecret: string;
    username?: string;
    password?: string;
    consumerKey?: string;
    consumerSecret?: string;
    baseUrl: string;
    stkPushBaseUrl?: string;
    queryStkUrl?: string;
    paybill?: string;
    accountNumber?: string;
    authMethod?: 'bearer' | 'basic';
    isMock?: boolean;
    environment?: 'sandbox' | 'production';

    // NCBA Open Banking Enterprise fields (2026 UAT Guide)
    openBankingUserId?: string;
    openBankingPassword?: string;
    subscriptionKey?: string;
    openBankingBaseUrl?: string;
    openBankingTokenUrl?: string;
    debitAccount?: string;
    senderCif?: string;
    senderCountry?: string;
    isOpenBankingEnabled?: boolean;
}

export interface NcbaOpenBankingTokenResponse {
    accessToken: string;
    tokenID?: string;
    tokenType: string;
    tokenExpiry: string;
    claims?: {
        userID: string;
    };
}

export interface NcbaB2cMpesaRequest {
    beneficiaryName?: string;
    date?: string; // YYYY-MM-DD
    debitAccount?: string;
    debitAmount?: string | number;
    amount?: string | number;
    mobileNumber: string; // 254...
    transactionNarration?: string;
    paymentReason?: string;
    uniqueReferenceNumber?: string;
    reference?: string;
    currency?: string;
    institutionId?: string;
}

export interface NcbaB2cMpesaResponse {
    succeeded?: boolean;
    success?: boolean;
    statusCode?: number;
    message?: string;
    referenceNumber?: string;
    transactionId?: string;
    data?: {
        id?: string;
        channelRef?: string;
        bankRef?: string;
        message?: string;
    };
}

export interface NcbaMpesaValidationResponse {
    succeeded: boolean;
    statusCode: number;
    validationId: string;
    customerMsisdn: string;
    minimumPaymentAmount: number;
}

export interface NcbaIftRequest {
    country?: string;
    transactionId?: string;
    beneficiaryAccountName: string;
    debitAccountNumber?: string;
    creditAccountNumber: string;
    currency?: string;
    amount: string | number;
    narration: string;
}

export interface NcbaEftRequest {
    amount: string | number;
    beneficiaryAccountNumber: string;
    beneficiaryBankBic: string;
    beneficiaryName: string;
    currency?: string;
    debitAccountNumber?: string;
    narration: string;
    senderCountry?: string;
    transactionId?: string;
    senderCif?: string;
}

export interface NcbaPesaLinkRequest {
    beneficiaryAccountNumber: string;
    beneficiaryBankBic: string; // Bank code prefixed with 00
    beneficiaryName: string;
    amount: string | number;
    currency?: string;
    narration: string;
    senderAccountNumber?: string;
    senderCif?: string;
    senderCountry?: string;
    transactionId?: string;
}

export interface NcbaMiniStatementResponse {
    errorCode: string;
    errorMessage: string;
    unitId?: string;
    accountNumber: string;
    accountType?: number;
    currency: string;
    availableBalance: string;
    miniStatementList: Array<{
        valueDate: string;
        uniqueTransactionLegNo: string;
        transactionCode: string;
        transactionCodeDescription: string;
        transactionAmount: string;
        creditDebitFlag: 'Credit' | 'Debit';
        transactionCurrency: string;
        transactionReference: string;
        narrative: string;
        paymentDetails: string;
        creditReference?: string;
    }>;
}

export interface AirtelMoneyConfig {
    businessId: string;
    apiKey: string;
    consumerKey: string;
    consumerSecret: string;
    environment?: 'sandbox' | 'production';
}

export interface IntasendConfig {
    publishableKey: string;
    secretKey: string;
    environment?: 'sandbox' | 'test' | 'production';
}

export interface KcbConfig {
    appKey: string;
    appSecret: string;
    baseUrl?: string;
    stkPushUrl?: string;
    queryUrl?: string;
    shortCode?: string;
    tillNumber?: string;
    sharedShortCode?: boolean;
    authorizeUrl?: string;
    passkey?: string;
    environment?: 'sandbox' | 'production';
    queryType?: 'stk' | 'core';
    companyCode?: string;
    featureCode?: string;
    featureName?: string;
    serviceCode?: string;
    serviceName?: string;
    serviceSubCategory?: string;
    minorServiceVersion?: string;
    channelCode?: string;
    channelName?: string;
    routeCode?: string;
    businessKeyType?: string;
    organizationShortCode?: string;
    creditAccountIdentifier?: string;
}

export interface ImConfig {
    apiKey?: string;
    callbackUsername?: string;
    callbackSecret?: string;
}

export interface EquityConfig {
    billerCode?: string;
    apiKey?: string;
    secretKey?: string;
    environment?: 'sandbox' | 'production';
}

export interface CoopB2bConfig {
    serviceName: string;
    connectionID: string;
    connectionPassword: string;
    institutionCode: string;
}

export interface GoogleDriveConfig {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    folderId?: string;
    isActive: boolean;
}

export interface PlatformExpense {
    id: string;
    description: string;
    amount: number;
    category: 'fuel' | 'accommodation' | 'hosting' | 'meals' | 'marketing' | 'other';
    date: string;
    institutionId?: string;
    notes?: string;
    createdAt?: string;
}

export interface ShowcaseItem {
    id: string;
    title: string;
    description: string;
    imageUrl: string;
    link?: string;
    category?: string;
}

export interface CompanyDetails {
    name: string;
    address: string;
    email: string;
    phone: string;
    website: string;
    androidUrl?: string;
    logoUrl: string | null;
    paymentInstructions?: string;
    marketplaceConfig?: {
        pricingAmount: number;
        customUrl: string;
    };
    showcaseConfig?: {
        enabled: boolean;
        showLoginLink?: boolean;
        cpanelUploadUrl?: string;
        cpanelSecret?: string;
        items?: ShowcaseItem[];
    };
    footerImageUrl?: string | null;
    headerImageUrl?: string | null;
    stampUrl?: string | null;
    applicationTitle?: string;
    themeColor?: string;
    subscriptionConfig: SubscriptionConfig;
    mpesaConfig: MpesaConfig;
    airtelMoneyConfig?: AirtelMoneyConfig;
    intasendConfig?: IntasendConfig;
    globalInvoicePrefix?: string;
    globalInvoiceNextNumber?: number;
    globalReceiptPrefix?: string;
    globalReceiptNextNumber?: number;
    globalQuotePrefix?: string;
    globalQuoteNextNumber?: number;
    ncbaConfig?: NcbaConfig;
    kcbConfig?: KcbConfig;
    coopConfig?: CoopB2bConfig;
    googleDriveConfig?: GoogleDriveConfig;
    emailConfig: EmailConfig;
    smsConfig: SmsConfig;
    letterheadConfig: LetterheadConfig;
    databaseConfig: DatabaseConfig;
    ftpConfig?: FtpConfig;
    chatAssistantConfig?: {
        enabled: boolean;
        welcomeMessage?: string;
    };
    enforceGlobalOtp?: boolean;
    enforceSuperAdminOtp?: boolean;
    enabledGateways?: string[];
    smsBalance?: number;
    alumnaeJoiningFee?: number;
    alumnaeFeatureFee?: number;
    portalSettings?: {
        showAlumnaeHub: boolean;
        showTouristHub: boolean;
        showMarketplace: boolean;
        showCommunityHub: boolean;
        showTransportHub: boolean;
        publicRegistrationEnabled: boolean;
        alumnaeRegistrationFeeEnabled?: boolean;
    };
    // Aliases used by some components
    companyName?: string;  // alias for name in some UI contexts
    taxPin?: string;       // KRA PIN / VAT number
}

export interface UserTask {
    id: string;
    userId: string;
    institutionId?: string;
    title: string;
    isComplete: boolean;
    createdAt: string;
    dueDate?: string;
    completedAt?: string;
}

export interface ActivityLog {
    id: string;
    userId: string;
    userName: string;
    institutionId?: string;
    institutionName?: string;
    action: string;
    timestamp: string;
    createdAt?: string;
    created_at?: string;
    ipAddress?: string;
    macAddress?: string;
    imei?: string;
    module?: 'Academics' | 'Finance' | 'Admissions' | 'Transport' | 'Settings' | 'Library' | string;
    details?: string;
}

export interface AppNotification {
    id: string;
    userId: string;
    institutionId?: string;
    message: string;
    type: string;
    link?: string;
    isRead: boolean;
    timestamp: string;
    visitorName?: string;
    purpose?: string;
    metadata?: Record<string, any>;
    user_id?: string;
    institution_id?: string;
    is_read?: boolean;
}

export interface SmsLog {
    id: string;
    institutionId: string;
    senderId?: string;
    recipient: string;
    message: string;
    units: number;
    status: string;
    createdAt: string;
}

export interface SmsOutbox {
    id: string;
    institutionId: string;
    recipient: string;
    message: string;
    units: number;
    status: 'pending' | 'processing' | 'failed';
    createdAt: string;
}

export interface AgrovetSaleItem {
    id: string;
    saleId: string;
    productId: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    institutionId: string;
    createdAt: string;
}

export interface StudentAttendance {
    id: string;
    timetableEntryId: string;
    studentId: string;
    date: string;
    status: 'present' | 'absent' | 'late';
    markedBy: string;
    timestamp: string;
    institutionId?: string;
}

export type AssessmentType = 'formative' | 'summative' | 'diagnostic';

export interface Assessment {
    id: string;
    lecturerId: string;
    subjectId: string;
    title: string;
    type: string; // 'Mid Term', 'End Term', 'CAT', 'CBC'
    description: string;
    maxMarks: number;
    weighting?: number; // e.g. 30 for 30%, 70 for 70%
    assessmentDate: string;
    status: 'Draft' | 'In Progress' | 'Published' | 'Graded';
    year?: number;
    term?: number;
    academicYearId?: string;
    curriculumType?: 'Standard' | 'CBC';
    isInternal?: boolean; // If true, only visible to teachers/admins
    grade?: string;
    className?: string;
    targetClass?: string;
    subjectName?: string;
    institutionId: string;
    createdAt: string;
}


export interface TransportVehicle {
    id: string;
    institutionId: string;
    plateNumber: string;
    model: string;
    vehicleType: 'school' | 'private';
    capacity: number;
    driverId?: string;
    driverName?: string;  // display name of the assigned driver
    assistantId?: string;
    status: 'active' | 'maintenance' | 'out_of_service';
}


export interface TransportOnboarding {
    id: string;
    institutionId: string;
    vehicleId?: string; // Reference to TransportVehicle
    studentId: string;
    direction: 'to_school' | 'from_school';
    status: 'pending' | 'onboarded' | 'offboarded' | 'received';
    locationLat?: number;
    locationLng?: number;
    timestamp: string;
    parentConfirmedAt?: string;
}

export interface VehicleLog {
    id: string;
    institutionId: string;
    vehicleId: string; // Reference to TransportVehicle
    eventType: 'entry' | 'exit';
    securityId?: string;
    timestamp: string;
    notes?: string;
}

export interface AssessmentMark {
    id: string;
    assessmentId: string;
    studentId: string;
    marks: number | null;
    comments?: string;
    gradedBy: string;
    timestamp: string;
    rubricGrade?: 'EE' | 'ME' | 'AE' | 'BE'; // For CBC
    competencies?: Record<string, 'EE' | 'ME' | 'AE' | 'BE'>; // e.g. {"Creativity": "EE"}
    institutionId?: string;
    subjectId?: string;
    score?: number | null;
}

export type TimeOffCategory = 'Disability' | 'Medical' | 'Personal Leave' | 'Conference' | 'Other';
export type TimeOffRequestStatus = 'pending' | 'approved' | 'rejected';

export interface TimeOffRequest {
    id: string;
    lecturerId: string;
    category: string;
    startDate: string;
    endDate: string;
    isFullDay: boolean;
    startTime?: string;
    endTime?: string;
    reason: string;
    supportingDocumentUrl?: string | null;
    status: TimeOffRequestStatus;
    timestamp: string;
    institutionId: string;
}

export type StudentAbsenceRequestStatus = 'pending' | 'approved' | 'rejected';

export interface StudentAbsenceRequest {
    id: string;
    studentId: string;
    startDate: string;
    endDate: string;
    isFullDay: boolean;
    startTime?: string;
    endTime?: string;
    reason: string;
    supportingDocumentUrl?: string | null;
    status: StudentAbsenceRequestStatus;
    timestamp: string;
    institutionId: string;
}

export interface EnrollmentRequest {
    id: string;
    studentId: string;
    subjectId: string;
    status: 'pending' | 'approved' | 'rejected';
    timestamp: string;
    signatureUrl?: string | null;
    institutionId: string;
}

export interface AbsenceRequest {
    id: string;
    lecturerId: string;
    subjectId: string;
    timetableEntryId: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    timestamp: string;
}

export interface LecturerContract {
    id: string;
    lecturerId: string;
    institutionId: string;
    academicYearId: string;
    semesterId: string;
    content: string;
    workloadSummary: {
        totalPeriods: number;
        totalHours: number;
        subjectsTaught: string[];
    };
    status: 'pending' | 'signed' | 'expired';
    signedAt?: string;
    signatureUrl?: string;
}


export interface LeaveRequest {
    id: string;
    institutionId: string;
    staffId: string;
    type: 'Sick' | 'Annual' | 'Maternity' | 'Paternity' | 'Other';
    startDate: string;
    endDate: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    approvedBy?: string;
    appliedAt: string;
}

export interface ExamTimetableEntry {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    subjectId: string;
    courseId: string;
    courseLevelId: string;
    levelId?: string;
    roomId: string;
    invigilatorId: string;
    institutionId: string;
    academicYearId: string;
    semesterId: string;
}

export interface Conflict {
    type: 'room' | 'lecturer' | 'consecutive_subject' | 'group_overlap' | 'period_alignment';
    resourceId: string;
    day: string;
    startTime: string;
    conflictingEntries: TimetableEntry[];
    message?: string;
}

export interface FeePromise {
    id: string;
    institutionId: string;
    studentId: string;
    studentName?: string;
    admissionNumber?: string;
    className?: string;
    parentName?: string;
    parentPhone?: string;
    promisedAmount: number;
    promisedDate: string;
    notes?: string;
    status: 'pending' | 'fulfilled' | 'partially_fulfilled' | 'overdue' | 'cancelled';
    createdAt: string;
    updatedAt?: string;
}

export interface ExtensionRequest {
    id: string;
    institutionId: string;
    requesterId: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    requestedAt: string;
}

export interface SecurityAlert {
    id: string;
    institutionId: string;
    createdBy?: string;
    createdAt?: string;
    status: 'active' | 'resolved' | 'open';
    targetId?: string;
    targetName?: string;
    targetRole?: 'student' | 'lecturer' | 'guest' | string;
    type?: 'Disciplinary' | 'Fee Balance' | 'Security Risk' | 'Other' | string;
    severity?: 'Low' | 'Medium' | 'High' | string;
    description: string;
    title?: string;
    timestamp?: string;
}

export interface Visitor {
    id: string;
    name?: string;
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    purpose: string;
    visitDate?: string;
    timeIn?: string;
    timeOut?: string;
    institutionId?: string;
    hostId?: string;
    hostName?: string;
    vehiclePlate?: string;
    vehicleModel?: string;
    idNumber?: string;
    checkIn?: string;
    status?: string;
    hostPhone?: string;
    notifyHostSms?: boolean;
}

export interface Requisition {
    id: string;
    institutionId: string;
    storeId?: string;
    requestedBy: string;
    requestedDate: string;
    items: { name: string; quantity: number; unitCost: number; unit: string }[];
    totalEstimatedCost: number;
    status: string;
    supplierId?: string;
    lpoNumber?: string;
    rejectionReason?: string;
    supplierResponse?: 'accepted' | 'rejected';
    deliveryEta?: string;
    receivedDate?: string;
    submittedTo?: string;
    opsApprovedBy?: string;
    opsApprovedAt?: string;
    finalApprovedBy?: string;
    finalApprovedAt?: string;
}

export type TransactionStatus = 'completed' | 'failed' | 'pending';

export interface MpesaTransaction {
    id: string;
    transactionId: string;
    institutionId: string;
    amount: number;
    phoneNumber: string;
    payerName: string;
    description?: string;
    timestamp: string;
    status: TransactionStatus;
    metadata?: any;
    checkoutRequestId?: string;
    receiptNumber?: string;
    type?: string;
    provider: 'mpesa' | 'airtel' | 'intasend' | 'ncba' | 'equity' | 'im' | 'bank';
    paymentMethod: 'stk_push' | 'paybill' | 'till' | 'wallet' | 'direct_debit' | 'bank_transfer' | 'qr_code';
    referenceId?: string;
}

export type Transaction = MpesaTransaction;

export interface InvoiceItem {
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
}

export interface Invoice {
    id: string;
    invoiceNumber: string;
    institutionId: string;
    issueDate: string;
    issue_date?: string; // alias for issueDate (snake_case compatibility)
    dueDate: string;
    due_date?: string;
    items: InvoiceItem[];
    subtotal?: number;
    taxRate?: number;
    taxAmount?: number;
    totalAmount: number;
    amount?: number;
    status: 'paid' | 'pending' | 'overdue' | 'quote' | 'partial' | 'cancelled';
    studentId?: string;
    className?: string;
    // Corporate client & custom invoicing extensions
    clientId?: string;
    clientName?: string;
    clientEmail?: string;
    clientPhone?: string;
    clientTaxPin?: string;
    clientAddress?: string;
    notes?: string;
    terms?: string;
    discountAmount?: number;
    amountPaid?: number;
    paidAmount?: number;
    balance?: number;
    currency?: string;
}

export interface InvoiceClient {
    id: string;
    institutionId: string;
    clientName: string;
    contactPerson?: string;
    email?: string;
    phone?: string;
    taxPin?: string;
    address?: string;
    city?: string;
    notes?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}

export type RecurringInvoiceFrequency =
    | 'weekly'
    | 'biweekly'
    | 'monthly'
    | 'quarterly'
    | 'semi_annual'
    | 'annual'
    | 'custom_days';

export type RecurringInvoiceStatus = 'active' | 'paused' | 'completed' | 'cancelled';

export interface RecurringInvoice {
    id: string;
    institutionId: string;
    profileName: string;
    clientId?: string;
    clientName: string;
    clientEmail?: string;
    clientPhone?: string;
    clientTaxPin?: string;
    clientAddress?: string;
    frequency: RecurringInvoiceFrequency;
    intervalCount?: number;
    dayOfMonth?: number | 'last' | string;
    startDate: string;
    nextRunDate: string;
    endDate?: string;
    maxOccurrences?: number;
    occurrencesGenerated?: number;
    paymentTermsDays: number;
    items: InvoiceItem[];
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
    currency: string;
    notes?: string;
    terms?: string;
    status: RecurringInvoiceStatus;
    autoIssue: boolean;
    autoSendEmail?: boolean;
    autoSendSms?: boolean;
    autoSendWhatsapp?: boolean;
    lastRunDate?: string;
    lastInvoiceId?: string;
    lastInvoiceNumber?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}

export interface CompanyInvoiceSettings {
    id?: string;
    institutionId: string;
    invoicePrefix?: string;
    quotePrefix?: string;
    receiptPrefix?: string;
    nextInvoiceNumber?: number;
    nextQuoteNumber?: number;
    nextReceiptNumber?: number;
    headerImageUrl?: string;
    footerImageUrl?: string;
    footerText?: string;
    currency?: string;
    taxRate?: number;
    taxName?: string;
    paymentTermsDays?: number;
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    mpesaPaybill?: string;
    mpesaTill?: string;
    notesTemplate?: string;
    termsTemplate?: string;
    logoUrl?: string;
    stampUrl?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}

export interface Receipt {
    id: string;
    receiptNumber: string;
    institutionId: string;
    paymentDate: string;
    amountPaid: number;
    paidFor?: string;
    paymentMethod: string;
    relatedTransactionId?: string;
    invoiceId?: string;
    studentId?: string;
}

export interface Book {
    id: string;
    title: string;
    author: string;
    isbn: string;
    accessionNumber: string; // Unique ID for each physical copy
    quantity: number;
    available: number;
    category: string;
    location: string;
    grade?: string; // Optional: target grade/class level (e.g. "Form 1", "Grade 7")
    addedDate: string;
    institutionId: string;
}

export interface LibraryTransaction {
    id: string;
    bookId: string;
    userId: string;
    userName?: string;
    admissionNumber?: string;
    admission_number?: string;
    studentName?: string;
    borrowerName?: string;
    recipientName?: string;
    classLevel?: string;
    stream?: string;
    issueDate: string;
    dueDate: string;
    returnDate?: string;
    status: 'issued' | 'returned' | 'overdue';
    fineAmount?: number;
    institutionId: string;
    memberSignature?: string;
    [key: string]: any;
}

export interface LibraryFine {
    id: string;
    transactionId: string;
    userId: string;
    amount: number;
    paidAmount: number;
    status: 'pending' | 'partially_paid' | 'paid';
    description: string;
    createdAt: string;
    updatedAt: string;
    institutionId: string;
}

export interface BookReservation {
    id: string;
    bookId: string;
    userId: string;
    reservationDate: string;
    expiryDate: string;
    status: 'pending' | 'fulfilled' | 'cancelled' | 'expired';
    institutionId: string;
}

export interface BookStockReceipt {
    id: string;
    bookId: string;
    source: string;
    quantity: number;
    receiptDate: string;
    receivedDate?: string;
    batchNumber?: string;
    receiptNumber?: string;
    donorName?: string;
    sponsorName?: string;
    notes?: string;
    recordedBy: string;
    institutionId: string;
}

export interface LibrarySettings {
    overdueFinePerDay: number;
    maxBooksPerUser: number;
    reservationExpiryDays: number;
    defaultLendingPeriodDays: number;
    institutionId: string;
}

export interface v_library_statistics {
    institution_id: string;
    total_books: number;
    total_copies: number;
    available_copies: number;
    active_loans: number;
    overdue_loans: number;
    pending_reservations: number;
}

export interface BusinessDocument {
    id: string;
    name: string;
    type: string;
    uploadDate: string;
    status: 'pending' | 'verified' | 'rejected';
    url: string;
}

export interface Supplier {
    id: string;
    name: string;
    contactPerson: string;
    email: string;
    phone: string;
    phoneNumber?: string;
    category: string;
    userId?: string;
    status?: string;
    rating?: number;
    suppliedItems?: { itemId: string; price: number }[];
    documents?: BusinessDocument[];
    institutionId: string;
}

export interface Internship {
    id: string;
    studentId: string;
    lecturerId: string;
    industryName: string;
    industryLocation: string;
    startDate: string;
    endDate: string;
    report?: string;
    status: 'ongoing' | 'completed';
    institutionId: string;
}

export interface FeedbackSubmission {
    id: string;
    studentId: string;
    institutionId?: string;
    title: string;
    content: string;
    isAnonymous: boolean;
    status: 'new' | 'viewed' | 'resolved';
    timestamp: string;
}

export interface InventoryItem {
    id: string;
    name: string;
    category: string;
    quantity: number;
    unit: string;
    reorderLevel?: number;
    location?: string;
    lastUpdated?: string;
    institutionId: string;
    expiryDate?: string;
    itemType?: 'consumable' | 'asset';
    price?: number;
    status?: string;
    minThreshold?: number;
    storeId?: string;
    store_id?: string;
    storeName?: string;
    store_name?: string;
    sku?: string;
}

export interface TransportBill {
    id: string;
    institutionId: string;
    driverId: string;
    vehicleId: string;
    billDate: string;
    totalAmount: number;
    status: 'pending' | 'paid' | 'overdue';
    items: {
        description: string;
        amount: number;
    }[];
    generatedBy: string;
    paidDate?: string;
    paymentMethod?: string;
    notes?: string;
}

export type CountyInventoryStatus = 'at_hq' | 'in_transit' | 'received';

export interface CountyInventoryCategory {
    id: string;
    countyId: string;
    name: string;
    description: string;
}

export interface CountyStore {
    id: string;
    countyId: string;
    name: string;
    locationName: string;
    latitude: number;
    longitude: number;
    description: string;
}


export interface CountyInventoryItem {
    id: string;
    countyId: string;
    name: string;
    category: string;
    quantity: number;
    unit: string;
    supplierName: string;
    status: CountyInventoryStatus;
    targetInstitutionId?: string;
    driverName?: string;
    driverPhone?: string;
    vehicleReg?: string;
    departureDepot?: string;
    routeDescription?: string;
    dispatchManifestId?: string;
    manifestNumber?: string;
    deliveryMethod: 'driver' | 'parcel' | 'contractor';
    trackingNumber?: string;
    qrCode: string; // Used for scanning on arrival
    atHqDate: string;
    dispatchedAt?: string;
    recipientSignature?: string; // Base64 signature image
    receivedBy?: string; // Name of person who received at destination
    recipientName?: string; // Name of person who collected/received from HQ
    dispatchedDate?: string;
    receivedDate?: string;
}

export interface CountyDispatchDropItem {
    id: string;
    inventoryItemId?: string;
    name: string;
    category?: string;
    quantity: number;
    unit: string;
    targetInstitutionId: string;
    targetInstitutionName?: string;
    recipientName?: string;
    recipientPhone?: string;
    notes?: string;
    status: CountyInventoryStatus;
    receivedDate?: string;
    receivedBy?: string;
}

export interface CountySchoolRequisition {
    id: string;
    countyId?: string;
    institutionId: string;
    institutionName: string;
    requisitionNumber: string;
    requestedDate: string;
    requestedBy: string;
    requestedByRole?: string;
    requestedByPhone?: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    category: string;
    urgencyReason?: string;
    items: {
        id: string;
        name: string;
        quantity: number;
        unit: string;
        notes?: string;
    }[];
    status: 'pending' | 'approved' | 'dispatched' | 'rejected';
    approvedBy?: string;
    approvedDate?: string;
    rejectionReason?: string;
    allocatedManifestNumber?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface CountyDispatchManifest {
    id: string;
    countyId: string;
    manifestNumber: string;
    dispatchDate: string;
    vehicleReg: string;
    vehicleType?: string;
    driverName: string;
    driverPhone?: string;
    departureDepot?: string;
    routeDescription?: string;
    deliveryMethod: 'driver' | 'parcel' | 'contractor';
    items: CountyDispatchDropItem[];
    status: 'in_transit' | 'partially_delivered' | 'completed' | 'cancelled';
    totalUnits: number;
    totalDrops: number;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface StockTransaction {
    id: string;
    itemId: string;
    itemName: string;
    type: 'Restock' | 'Dispatch' | 'Adjustment' | 'Issue';
    quantity: number;
    recipientOrSupplier: string;
    date: string;
    recordedBy: string;
    institutionId: string;
    verificationMethod?: string;
    signature?: string;
    recipientId?: string;
}

export interface VoteHead {
    id: string;
    name: string;
    allocatedAmount: number;
    amountSpent: number;
    academicYearId: string;
    priority: number;
    institutionId: string;
}

export interface FeeStructure {
    id: string;
    name: string;
    amount: number;
    academicYearId: string;
    term?: string;
    courseId?: string;
    voteHeadId?: string;
    priority?: number;
    institutionId: string;
    applicableTo?: 'all' | 'boarder' | 'day_scholar';
    applicable_to?: 'all' | 'boarder' | 'day_scholar';
}

export interface FinancialPeriod {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    status: 'active' | 'inactive' | 'closed';
    institutionId: string;
    createdAt: string;
}



export interface ProfileUpdateData {
  name: string;
  phoneNumber: string;
  expertise: string[];
  profilePhotoUrl?: string | null;
  gender?: 'Male' | 'Female' | 'Other';
  autoMarketPlaceUrl?: string;
}

export interface PasswordUpdateData {
    currentPassword?: string;
    newPassword?: string;
}

export interface Appointment {
    id: string;
    hostId: string;
    hostName: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    date: string;
    startTime: string;
    endTime: string;
    purpose: string;
    status: 'pending' | 'approved' | 'rejected' | 'completed';
    createdAt: string;
    institutionId: string;
}

export interface GuestFeedback {
    id: string;
    guestName: string;
    institutionId?: string;
    visitDate: string;
    rating: number;
    comments: string;
    status: 'new' | 'viewed' | 'resolved';
    timestamp: string;
    isAnonymous: boolean;
    title: string;
    submittedAt: string;
}

export interface TaAssignment {
    id: string;
    subjectId: string;
    lecturerId: string;
    taId: string;
    academicYearId: string;
    semesterId: string;
    institutionId: string;
}

export interface Assignment {
    id: string;
    lecturerId: string;
    subjectId: string;
    title: string;
    fileDataUrl: string;
    fileName: string;
    fileType: string;
    due_date: string;
    dueDate: string;
    institutionId?: string;
    createdAt: string;
}

export type SubmissionStatus = 'submitted' | 'late' | 'graded';

export interface Submission {
    id: string;
    assignmentId: string;
    studentId: string;
    fileDataUrl: string;
    fileName: string;
    fileType: string;
    submittedAt: string;
    status: SubmissionStatus;
    grade?: string;
    feedback?: string;
    institutionId?: string;
}

export interface LessonRating {
    id: string;
    studentId: string;
    lecturerId: string;
    timetableEntryId: string;
    rating: number;
    comment?: string;
    timestamp: string;
}

export interface InstitutionRegistrationData {
    institutionName: string;
    institutionEmail: string;
    institutionPhone: string;
    institutionType: string;
    adminName: string;
    adminEmail: string;
    loadDemoData: boolean;
    businessSubType?: string;
    category?: string;
    resellerId?: string;
    termsAccepted: boolean;
    name?: string;
    email?: string;
    phoneNumber?: string;
    countyId?: string;
    subCounty?: string;
    constituency?: string;
    ward?: string;
}

export interface StudentRegistrationData {
    name: string;
    email: string;
    phoneNumber: string;
    gender: 'Male' | 'Female' | 'Other';
    staffId: string;
    institutionId: string;
    courseId: string;
    courseLevelId: string;
    levelId?: string;
    password?: string;
}



export interface BiometricConfig {
    enabled: boolean;
    deviceIp?: string;
}

export interface RoomConflict {
    day: string;
    startTime: string;
    endTime: string;
    concurrentLessons: number;
    roomShortfall: number;
}

export interface ObservationNote {
    id: string;
    timetableEntryId: string;
    practiceTeacherId: string;
    notes: string;
    timestamp: string;
    institutionId: string;
}

export interface PracticeTeacherAssignment {
    id: string;
    lecturerId: string;
    practiceTeacherId: string;
    startDate: string;
    endDate: string;
    status: 'active' | 'inactive';
    institutionId: string;
}

export interface StaffImportPreviewUser {
    originalRowIndex: number;
    name: string;
    email: string;
    phoneNumber: string;
    staffId: string;
    role: Role;
    roles?: Role[];
    departmentId?: string;
    expertise: string[];
    gender?: 'Male' | 'Female' | 'Other';
    generatedStaffId: boolean;
    generatedEmail: boolean;
    originalRoleValue?: string;
    createdAt?: string;
}

export interface UserUpdateData {
    name?: string;
    email?: string;
    phoneNumber?: string;
    staffId?: string;
    role?: Role;
    roles?: Role[];
    departmentId?: string;
    expertise?: string[];
    gender?: 'Male' | 'Female' | 'Other';
    driverType?: 'staff' | 'private';
    institutionId?: string;
    countyId?: string;
    permissions?: string[];
    customPermissions?: Record<string, boolean>;
    branchId?: string | null;
    branch_id?: string | null;
    hourlyRate?: number;
    hourly_rate?: number;
    weekdayHourlyRate?: number;
    weekday_hourly_rate?: number;
    weekendHourlyRate?: number;
    weekend_hourly_rate?: number;
    metadata?: any;
}

export type UserMappingField = 'name' | 'email' | 'phoneNumber' | 'staffId' | 'role' | 'roles' | 'departmentName' | 'expertise' | 'gender';

export interface EmployeeDetails {
    userId: string;
    basicSalary: number;
    houseAllowance: number;
    commuterAllowance: number;
    otherAllowances: number;
    employmentType: string;
    dateEmployed: string;
    kraPin?: string;
    nssfNo?: string;
    nhifNo?: string;
}

export interface PayrollRun {
    id: string;
    month: string;
    totalGross: number;
    totalNet: number;
    totalPaye: number;
    totalNssf: number;
    totalShif: number;
    totalHousingLevy: number;
    status: 'Draft' | 'Finalized' | 'Paid';
    payslips: any[];
}

export interface CountyRegistrationData {
    countyName: string;
    countyCode: string;
    countyEmail: string;
    countyPhone: string;
    adminName: string;
    adminEmail: string;
    termsAccepted: boolean;
}

export type BursaryStatus = 'pending' | 'vetted' | 'approved' | 'disbursed' | 'rejected';

export interface BursaryApplication {
    id: string;
    studentId: string;
    studentName: string;
    institutionId: string;
    institutionName: string;
    countyId: string;
    amountRequested: number;
    amountApproved?: number;
    purpose: string;
    status: BursaryStatus;
    appliedAt: string;
    vettedAt?: string;
    vettedBy?: string;
    disbursedAt?: string;
    disbursementRef?: string;
    documents?: string[];
    vettingComments?: string;
    applicationType: 'Bursary' | 'Loan';
}

export interface CountyBursaryFund {
    id: string;
    name: string;
    countyId: string;
    financialYear: string;
    totalBudget: number;
    allocatedAmount: number;
    remainingAmount: number;
    publicParticipationLink?: string;
}

export interface NGCdfFund {
    id: string;
    constituencyId?: string;
    constituencyName: string;
    financialYear: string;
    totalBudget: number;
    allocatedAmount: number;
    remainingAmount: number;
    publicParticipationLink?: string;
    createdAt?: string;
}

export interface NGCdfBursary {
    id: string;
    studentId: string;
    studentName: string;
    institutionId: string;
    institutionName: string;
    constituencyName: string;
    amountRequested: number;
    amountApproved?: number;
    purpose?: string;
    status: BursaryStatus;
    chequeNumber?: string;
    appliedAt: string;
    vettedAt?: string;
    vettedBy?: string;
    disbursedAt?: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

// ============================================
// BOARDING MANAGEMENT TYPES
// ============================================

export type HouseGender = 'Boys' | 'Girls' | 'Mixed';
export type HouseStatus = 'Active' | 'Inactive' | 'Under Maintenance';
export type RoomType = 'Single' | 'Double' | 'Triple' | 'Quad' | 'Dormitory';
export type RoomStatus = 'Active' | 'Inactive' | 'Under Maintenance';
export type BedStatus = 'Available' | 'Occupied' | 'Reserved' | 'Under Maintenance';
export type BedCondition = 'Excellent' | 'Good' | 'Fair' | 'Poor' | 'Needs Replacement';
export type AllocationStatus = 'Active' | 'Completed' | 'Transferred' | 'Cancelled';
export type ClearanceStatus = 'Pending' | 'Cleared' | 'Issues Reported';
export type MaintenancePriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type MaintenanceStatus = 'Pending' | 'In Progress' | 'Resolved' | 'Cancelled';

export interface BoardingHouse {
    id: string;
    institutionId: string;
    name: string;
    gender: HouseGender;
    capacity: number;
    houseMasterId?: string;
    status: HouseStatus;
    floorPlanUrl?: string;
    description?: string;
    createdAt: string;
    updatedAt: string;
}

export interface BoardingRoom {
    id: string;
    houseId: string;
    roomNumber: string;
    roomType: RoomType;
    capacity: number;
    floorLevel: number;
    amenities?: string;
    status: RoomStatus;
    createdAt: string;
    updatedAt: string;
}

export interface BoardingBed {
    id: string;
    roomId: string;
    bedNumber: string;
    status: BedStatus;
    condition: BedCondition;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

export interface BedAllocation {
    id: string;
    bedId: string;
    studentId: string;
    allocatedBy: string;
    allocationDate: string;
    term: string;
    academicYear: string;
    status: AllocationStatus;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

export interface BoardingCheckIn {
    id: string;
    allocationId: string;
    studentId: string;
    checkInDate: string;
    checkInTime: string;
    checkedInBy: string;
    conditionNotes?: string;
    itemsInventory?: Record<string, any>;
    photoUrl?: string;
    createdAt: string;
}

export interface BoardingCheckOut {
    id: string;
    allocationId: string;
    studentId: string;
    checkOutDate: string;
    checkOutTime: string;
    checkedOutBy: string;
    conditionNotes?: string;
    damageReport?: string;
    clearanceStatus: ClearanceStatus;
    photoUrl?: string;
    createdAt: string;
}

export interface BoardingMaintenanceLog {
    id: string;
    institutionId: string;
    houseId: string;
    roomId: string;
    bedId?: string;
    reportedBy: string;
    reportedDate: string;
    issueDescription: string;
    priority: MaintenancePriority;
    status: MaintenanceStatus;
    resolvedBy?: string;
    resolvedDate?: string;
    resolutionNotes?: string;
    attachmentUrl?: string;
    houseName?: string;
    roomNumber?: string;
    createdAt: string;
    updatedAt: string;
}

// Extended types with joined data for display
export interface BoardingHouseWithStats extends BoardingHouse {
    totalRooms: number;
    totalBeds: number;
    availableBeds: number;
    occupiedBeds: number;
    activeAllocations: number;
    occupancyPercentage: number;
    houseMasterName?: string;
}

export interface BoardingRoomWithBeds extends BoardingRoom {
    houseName: string;
    beds: BoardingBed[];
    availableBeds: number;
    occupiedBeds: number;
}

export interface BedAllocationWithDetails extends BedAllocation {
    studentName: string;
    bedNumber: string;
    roomNumber: string;
    houseName: string;
    allocatedByName: string;
    hasCheckedIn: boolean;
    hasCheckedOut: boolean;
}

export interface BoardingCheckInWithDetails extends BoardingCheckIn {
    studentName: string;
    bedNumber: string;
    roomNumber: string;
    houseName: string;
    checkedInByName: string;
}

export interface BoardingCheckOutWithDetails extends BoardingCheckOut {
    studentName: string;
    bedNumber: string;
    roomNumber: string;
    houseName: string;
    checkedOutByName: string;
}

// ============================================================================
// CAR WASH ACCOUNTING TYPES
// ============================================================================

export interface CarWashAccount {
    id: string;
    institutionId: string;
    accountCode: string;
    name: string;
    type: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
    description?: string;
    balance: number;
    isActive: boolean;
    createdAt: string;
}

export interface CarWashJournalEntry {
    id: string;
    institutionId: string;
    entryNumber: string;
    entryDate: string;
    description: string;
    referenceType?: string;
    referenceId?: string;
    createdBy?: string;
    createdAt: string;
    updatedAt: string;
}

export interface CarWashJournalLine {
    id: string;
    institutionId: string;
    entryId: string;
    accountId: string;
    description?: string;
    debit: number;
    credit: number;
    createdAt: string;
    // Joined field for display
    accountName?: string;
}

export interface CarWashExpense {
    id: string;
    institutionId: string;
    expenseDate: string;
    category: string;
    description: string;
    amount: number;
    paymentMethod: 'cash' | 'mpesa' | 'bank';
    recordedBy?: string;
    receiptUrl?: string;
    journalEntryId?: string;
    createdAt: string;
}

export interface CarWashPayroll {
    id: string;
    institutionId: string;
    staffId: string;
    periodStart: string;
    periodEnd: string;
    baseSalary: number;
    commissionEarned: number;
    advancesTaken: number;
    deductions: number;
    nssf?: number;
    shif?: number;
    paye?: number;
    housingLevy?: number;
    totalPay: number;
    status: 'draft' | 'approved' | 'paid';
    paymentMethod?: string;
    paymentDate?: string;
    journalEntryId?: string;
    processedBy?: string;
    createdAt: string;
    // Joined field for display
    staffName?: string;
}

// ============================================================================
// TEACHER CHECK-IN TYPES
// ============================================================================

export type CheckInStatus = 'Pending' | 'On Time' | 'Late' | 'Absent';
export type ReminderStatus = 'Pending' | 'Sent' | 'Acknowledged' | 'Dismissed';
export type CheckInType = 'Morning' | 'Afternoon';

export interface TeacherCheckIn {
    id: string;
    teacherId: string;
    institutionId: string;
    checkInDate: string;

    // Morning check-in (around 8 AM)
    morningCheckInTime?: string;
    morningCheckInStatus: CheckInStatus;
    morningLocation?: string;
    morningNotes?: string;

    // Afternoon check-in (around 4 PM)
    afternoonCheckInTime?: string;
    afternoonCheckInStatus: CheckInStatus;
    afternoonLocation?: string;
    afternoonNotes?: string;

    createdAt: string;
    updatedAt: string;
}

export interface TeacherCheckInReminder {
    id: string;
    teacherId: string;
    institutionId: string;
    reminderDate: string;
    reminderTime: string;
    reminderType: CheckInType;
    status: ReminderStatus;
    sentAt?: string;
    acknowledgedAt?: string;
    createdAt: string;
}

export interface TeacherAttendanceSummary {
    id: string;
    teacherId: string;
    institutionId: string;
    month: number;
    year: number;
    totalDays: number;
    presentDays: number;
    lateDays: number;
    absentDays: number;
    morningCheckins: number;
    afternoonCheckins: number;
    createdAt: string;
    updatedAt: string;
}

// Extended types with joined data
export interface TeacherCheckInWithDetails extends TeacherCheckIn {
    teacherName: string;
    teacherEmail: string;
    institutionName: string;
    morningOverdue: boolean;
    afternoonOverdue: boolean;
}

export interface TeacherCheckInReminderWithDetails extends TeacherCheckInReminder {
    teacherName: string;
    teacherEmail: string;
    teacherPhone?: string;
}

export interface TeacherAttendanceWithDetails extends TeacherAttendanceSummary {
    teacherName: string;
    attendanceRate: number;
    punctualityRate: number;
}
// ============================================================================
// STUDENT LEAVE OUT / EXEAT TYPES
// ============================================================================

export type LeaveOutStatus = 'pending_headteacher' | 'pending_boarding' | 'pending_security' | 'approved' | 'rejected' | 'checked_out' | 'cancelled';

export interface LeaveOutRequest {
    id: string;
    studentId: string;
    institutionId: string;
    classTeacherId: string;
    headteacherId?: string;
    headteacherApprovedAt?: string;
    headteacherRemarks?: string;
    approvedByRole?: 'headteacher' | 'deputy_principal' | 'admin';
    parentNotifiedAt?: string;
    boardingMasterId?: string;
    securityId?: string;
    reason: string;
    leaveDate: string;
    returnDate: string;
    status: LeaveOutStatus;
    sheetUrl?: string;
    houseCheckedOutAt?: string;
    gateCheckedOutAt?: string;
    homeArrivalAt?: string;
    homeDepartureAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface LeaveOutWithDetails extends LeaveOutRequest {
    studentName: string;
    studentClass: string;
    parentPhone: string;
    parentEmail: string;
    classTeacherName: string;
    headteacherName?: string;
    boardingMasterName?: string;
    securityName?: string;
}

export interface FeeGoodsProposal {
    id: string;
    institutionId: string;
    studentId: string;
    itemName: string;
    quantity: number;
    unit: string;
    unitValue: number;
    totalValue: number;
    status: 'pending' | 'approved' | 'delivered' | 'rejected';
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

// ============================================
// INFO DESK EXTENSIONS
// ============================================

export interface BulletinItem {
    id: string;
    institutionId: string;
    title: string;
    content: string;
    category: 'Announcement' | 'Event' | 'Emergency' | 'Holiday';
    date: string;
    createdAt: string;
    authorId: string;
}

export interface DocumentCollection {
    id: string;
    institutionId: string;
    documentType: string;
    ownerName: string;
    ownerId?: string;
    ownerPhone?: string;
    status: 'Ready' | 'Collected' | 'Pending';
    droppedOffBy: string;
    droppedOffDate: string;
    collectedDate?: string;
    notes?: string;
}

export interface WatchlistRecord {
    id: string;
    institutionId: string;
    name: string;
    phoneNumber?: string;
    idNumber?: string;
    reason: string;
    severity: 'Low' | 'Medium' | 'High';
    addedBy: string;
    createdAt: string;
}

export interface MaintenanceRequest {
    id: string;
    institutionId: string;
    roomId: string;
    description: string;
    priority: 'Low' | 'Medium' | 'High' | 'Urgent';
    status: 'Pending' | 'In Progress' | 'Completed';
    reportedBy: string;
    reportedAt: string;
}

// ============================================================================
// CAR WASH MODULE TYPES
// ============================================================================

export type CarWashVehicleType = 'Sedan' | 'SUV' | 'Truck' | 'Matatu' | 'Motorbike' | 'Van' | 'Bus' | 'Other';
export type CarWashJobStatus = 'queued' | 'in_progress' | 'ready' | 'completed' | 'cancelled';
export type CarWashPaymentMethod = 'cash' | 'mpesa' | 'card' | 'credit';

export interface CarWashPackage {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    pricing: Partial<Record<CarWashVehicleType, number>>;
    estimatedMinutes: number;
    includesInterior: boolean;
    isActive: boolean;
    color?: string; // UI accent color
    commissionType?: 'percentage' | 'fixed';
    commissionValue?: number;
}

export interface CarWashAddOn {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    price: number;
    isActive: boolean;
    createdAt: string;
}


export interface CarWashCustomer {
    id: string;
    institutionId: string;
    name: string;
    phoneNumber: string;
    email?: string;
    loyaltyStamps: number;
    stampsForFreeWash: number;
    loyaltyPoints?: number;
    notes?: string;
    createdAt: string;
}

export interface CarWashVehicle {
    id: string;
    institutionId: string;
    customerId: string;
    plateNumber: string;
    make: string;
    model: string;
    color: string;
    vehicleType: CarWashVehicleType;
}

export interface CarWashJob {
    id: string;
    institutionId: string;
    customerId?: string;
    vehicleId?: string;
    vehiclePlate: string;
    vehicleType: CarWashVehicleType;
    packageId: string;
    packageName: string;
    addOns: string[];
    attendantId?: string;
    attendantName?: string;
    bayNumber?: number;
    status: CarWashJobStatus;
    paymentMethod: CarWashPaymentMethod;
    amountCharged: number;
    amountPaid: number;
    unifiedTabId?: string; // Links this job to a RetailSale for hybrid checkout
    isLoyaltyRedemption: boolean;
    startedAt?: string;
    completedAt?: string;
    createdAt: string;
    notes?: string;
    commissionEarned?: number;
    isCommissionPaid?: boolean;
}

export interface CarWashInventoryItem {
    id: string;
    institutionId: string;
    name: string;
    unit: string;
    currentStock: number;
    reorderLevel: number;
    costPerUnit: number;
    supplierId?: string;
    lastRestockedAt?: string;
    category: 'chemical' | 'equipment' | 'consumable' | 'other';
}

export interface CarWashFeedback {
    id: string;
    institutionId: string;
    jobId: string;
    customerId?: string;
    rating: number; // 1-5
    comment?: string;
    createdAt: string;
}

export interface CarWashShiftLog {
    id: string;
    institutionId: string;
    attendantId: string;
    attendantName: string;
    checkIn: string;
    checkOut?: string;
    jobsCompleted: number;
    totalRevenue: number;
    date: string;
}

export interface CarWashSettings {
    id: string;
    institutionId: string;
    pointsPerKes: number;
    stampsPerWash: number;
    stampsForFreeWash: number;
    redeemValuePerPoint: number;
    isLoyaltyEnabled: boolean;
    logoUrl?: string;
    receiptHeader?: string;
    receiptFooter?: string;
    createdAt: string;
    updatedAt: string;
}

// ============================================================================
// FUEL STATION MODULE TYPES
// ============================================================================

export type FuelType = 'Petrol' | 'Diesel' | 'V-Power' | 'Kerosene' | 'LPG';
export type FuelPaymentMethod = 'cash' | 'mpesa' | 'card' | 'fleet_card' | 'credit';

export interface FuelStation {
    id: string;
    institutionId: string;
    name: string;
    location?: string;
    contactNumber?: string;
    isActive: boolean;
    createdAt: string;
}

export interface FuelTank {
    id: string;
    institutionId: string;
    stationId?: string;
    name: string;
    fuelType: FuelType;
    capacityLiters: number;
    currentLevelLiters: number;
    lastTemperature?: number;
    lowLevelThreshold: number;
    sensorId?: string;
    sensorVendor?: string;
    createdAt: string;
}

export interface FuelPump {
    id: string;
    tankId: string;
    stationId?: string;
    pumpNumber: string;
    nozzleCount: number;
    currentTotalizerReading: number;
    status: 'active' | 'maintenance' | 'out_of_service';
    createdAt: string;
}

export interface FuelPrice {
    id: string;
    institutionId: string;
    stationId?: string;
    fuelType: FuelType;
    pricePerLiter: number;
    effectiveFrom: string;
    isActive: boolean;
}

export interface FuelSale {
    id: string;
    institutionId: string;
    stationId?: string;
    pumpId: string;
    attendantId?: string;
    customerId?: string;
    vehiclePlate?: string;
    fuelType: FuelType;
    litersSold: number;
    pricePerLiter: number;
    totalAmount: number;
    pointsEarned?: number;
    commissionEarned?: number;
    paymentMethod: FuelPaymentMethod;
    paymentStatus: 'completed' | 'pending' | 'refunded';
    shiftId?: string;
    createdAt: string;
}

export interface FuelInventoryLog {
    id: string;
    tankId: string;
    stationId?: string;
    logType: 'delivery' | 'manual_dip' | 'adjustment';
    quantity: number;
    recordedBy: string;
    notes?: string;
    createdAt: string;
}

// ============================================================================
// AGROVET MODULE TYPES
// ============================================================================

export type AgrovetSaleStatus = 'pending' | 'completed' | 'cancelled';
export type AgrovetPaymentMethod = 'cash' | 'mpesa' | 'credit' | 'credit_deduction';
export type AgrovetUnitType = 'kg' | 'packet' | 'litres' | 'grams' | 'bottle' | 'bag' | 'dozen';

export interface AgrovetProduct {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    category: 'Seeds' | 'Fertilizers' | 'Chemicals' | 'Animal Health' | 'Equipment' | 'Other';
    unitType: AgrovetUnitType;
    reorderLevel: number;
    currentStock: number;
    lastRestockedAt?: string;
}

export interface AgrovetBatch {
    id: string;
    institutionId: string;
    productId: string;
    batchNumber: string;
    quantity: number;
    costPrice: number;
    sellingPrice: number;
    expiryDate: string;
    receivedDate: string;
}

export interface AgrovetFarmer {
    id: string;
    institutionId: string;
    name: string;
    phoneNumber: string;
    location?: string;
    farmType?: string;
    loyaltyPoints: number;
    creditLimit: number;
    notes?: string;
    createdAt: string;
}

export interface AgrovetAnimal {
    id: string;
    institutionId: string;
    farmerId: string;
    species: string;
    breed?: string;
    tagNumber?: string;
    birthDate?: string;
    notes?: string;
}

export interface AgrovetSale {
    id: string;
    institutionId: string;
    customerId?: string;
    totalAmount: number;
    amountPaid: number;
    paymentMethod: AgrovetPaymentMethod;
    status: AgrovetSaleStatus;
    servedById: string;
    servedByName: string;
    items?: AgrovetSaleItem[];
    createdAt: string;
}

export interface AgrovetConsultation {
    id: string;
    institutionId: string;
    customerId: string; // Changed from farmerId
    animalId?: string;
    symptoms: string;
    diagnosis: string;
    prescription: string;
    fee: number;
    isPaid: boolean;
    vetId: string;
    vetName: string;
    createdAt: string; // Added
    date: string;
}

export interface AgrovetCreditNote {
    id: string;
    institutionId: string;
    customerId: string; // Changed from farmerId
    saleId?: string;
    consultationId?: string;
    amount: number;
    amountPaid: number; // Added
    remainingBalance: number;
    limit: number; // Added
    dueDate: string;
    status: 'active' | 'cleared' | 'overdue';
    createdAt: string;
}

// ============================================================================
// PROPERTY MANAGEMENT MODULE TYPES
// ============================================================================

export type PMPropertyType = 'Apartment' | 'Commercial' | 'Land' | 'Other';
export type PMUnitStatus = 'Vacant' | 'Occupied' | 'Maintenance';
export type PMLeaseStatus = 'Active' | 'Terminated' | 'Expired';
export type PMPaymentMethod = 'Cash' | 'M-Pesa' | 'Bank' | 'Other';
export type PMPaymentType = 'Rent' | 'Utility' | 'Deposit' | 'Other';
export type PMPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type PMNoticeType = 'Vacate' | 'Late Rent Warning' | 'Lease Non-Renewal' | 'Custom Warning';
export type PMNoticeStatus = 'Draft' | 'Issued' | 'Acknowledged' | 'Completed';

export interface PMNoticeLetter {
    id: string;
    leaseId: string;
    tenantId: string;
    noticeType: PMNoticeType;
    issueDate: string;
    effectiveDate: string;
    subject: string;
    messageBody: string;
    status: PMNoticeStatus;
    institutionId: string;
    createdAt: string;
}

export interface PMLandlord {
    id: string;
    name: string;
    phoneNumber: string;
    email?: string;
    idNumber?: string;
    taxPin?: string;
    bankDetails?: string;
    preferredPaymentMethod?: string;
    institutionId: string;
    createdAt: string;
}

export interface PMProperty {
    id: string;
    name: string;
    address?: string;
    town?: string;
    propertyType: PMPropertyType;
    totalUnits: number;
    landlordId?: string;
    commissionRate?: number;
    institutionId: string;
    createdAt: string;
}

export interface PMUnit {
    id: string;
    propertyId: string;
    unitNumber: string;
    unitType: string;
    floorNumber?: number;
    rentAmount: number;
    status: PMUnitStatus;
    institutionId: string;
    createdAt: string;
}

export interface PMTenant {
    id: string;
    name: string;
    phoneNumber: string;
    email?: string;
    idNumber?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    taxPin?: string;
    isWithholdingAgent?: boolean;
    institutionId: string;
    createdAt: string;
}

export interface PMLease {
    id: string;
    unitId: string;
    tenantId: string;
    startDate: string;
    endDate?: string;
    rentAmount: number;
    depositAmount: number;
    billingCycle: 'Monthly' | 'Quarterly';
    status: PMLeaseStatus;
    termsAndConditions?: string;
    utilitiesIncluded?: string[];
    lateFeePercentage?: number;
    noticePeriodDays?: number;
    witnessName?: string;
    witnessPhone?: string;
    leaseNumber?: string;
    escalationPercentage?: number;
    renewedFromLeaseId?: string;
    tenantSignatureUrl?: string;
    landlordSignatureUrl?: string;
    institutionId: string;
    createdAt: string;
}

export interface PMPayment {
    id: string;
    leaseId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PMPaymentMethod;
    paymentType: PMPaymentType;
    reference?: string;
    receiptNumber?: string;
    periodMonth?: number;
    periodYear?: number;
    status: 'Completed' | 'Pending' | 'Cancelled';
    commissionAmount?: number;
    landlordPayoutStatus?: 'pending' | 'paid';
    institutionId: string;
    createdAt: string;
}

export interface PMTicket {
    id: string;
    institutionId: string;
    propertyId: string;
    unitId?: string;
    title: string;
    description: string;
    priority: PMPriority; // Assuming MaintenancePriority is PMPriority based on context
    status: 'Open' | 'In Progress' | 'Resolved' | 'Closed';
    assignedTo?: string;
    cost?: number;
    createdAt: string;
}

export type PMInquiryStatus = 'New' | 'Contacted' | 'Closed';

export interface PMInquiry {
    id: string;
    institutionId: string;
    listingId?: string;
    customerName: string;
    phoneNumber: string;
    inquiryDate?: string;
    message?: string;
    status: PMInquiryStatus;
    createdAt: string;
}

export type PMDisbursementStatus = 'Pending' | 'Approved' | 'Paid' | 'Rejected';

export interface PMDisbursement {
    id: string;
    landlordId: string;
    amount: number;
    status: PMDisbursementStatus;
    requestDate: string;
    processedDate?: string;
    paymentReference?: string;
    paymentMethod?: string;
    bankDetails?: string;
    notes?: string;
    paymentIds?: string[]; // IDs of PMPayment records included in this disbursement
    institutionId: string;
}

export type PMExpenseCategory = 
    | 'Utilities' 
    | 'Repairs & Maintenance' 
    | 'Staff Salaries & Caretakers' 
    | 'Trash & Cleaning' 
    | 'Water & Plumbing' 
    | 'Government Licenses & Taxes' 
    | 'Legal & Professional Fees' 
    | 'Insurance' 
    | 'Other';

export type PMExpenseStatus = 'Pending Approval' | 'Approved' | 'Paid' | 'Cancelled';

export interface PMExpenseVoucher {
    id: string;
    voucherNumber: string;
    propertyId: string;
    unitId?: string;
    category: PMExpenseCategory;
    payeeName: string;
    payeePhone?: string;
    amount: number;
    paymentDate: string;
    paymentMethod: 'Cash' | 'Cheque' | 'Bank' | 'M-Pesa' | 'Other';
    reference?: string;
    description: string;
    status: PMExpenseStatus;
    approvedBy?: string;
    receiptUrl?: string;
    institutionId: string;
    createdAt: string;
}

export type PMInvoiceStatus = 'Draft' | 'Sent' | 'Paid' | 'Overdue' | 'Cancelled';

export interface PMInvoiceItem {
    description: string;
    amount: number;
}

export interface PMInvoice {
    id: string;
    invoiceNumber: string;
    leaseId: string;
    tenantId: string;
    unitId: string;
    description: string;
    amount: number;
    openingBalance?: number;
    items?: PMInvoiceItem[];
    issueDate: string;
    dueDate: string;
    status: PMInvoiceStatus;
    notes?: string;
    withholdingTaxAmount?: number;
    withholdingCertificateUrl?: string;
    withholdingCertificateNumber?: string;
    withholdingCertificateDate?: string;
    withholdingStatus?: 'pending' | 'submitted' | 'approved' | 'rejected';
    withholdingRejectionReason?: string;
    institutionId: string;
    createdAt?: string;
}

export interface PMUtilityReading {
    id: string;
    propertyId: string;
    unitId?: string;
    utilityType: 'Water' | 'Electricity';
    previousReading: number;
    currentReading: number;
    ratePerUnit: number;
    consumption: number;
    amount: number;
    readingDate: string;
    billingStatus: 'Pending' | 'Billed';
    invoiceId?: string;
    institutionId: string;
    createdAt: string;
}

export interface PMInspection {
    id: string;
    leaseId: string;
    tenantId: string;
    inspectionDate: string;
    inspectedBy?: string;
    status: 'Draft' | 'Completed';
    structuralCondition?: string;
    structuralComments?: string;
    cleaningCondition?: string;
    cleaningComments?: string;
    fittingsCondition?: string;
    fittingsComments?: string;
    repairsRequired?: string;
    estimatedRepairCost: number;
    tenantSignoff: boolean;
    institutionId: string;
    createdAt: string;
}

export interface PMDepositRefund {
    id: string;
    leaseId: string;
    tenantId: string;
    statementDate: string;
    originalDeposit: number;
    rentArrearsDeduction: number;
    utilityArrearsDeduction: number;
    damageRepairDeduction: number;
    otherDeductions: number;
    otherDeductionsComments?: string;
    refundAmount: number;
    paymentMethod?: string;
    paymentReference?: string;
    status: 'Pending Approval' | 'Approved' | 'Paid';
    institutionId: string;
    createdAt: string;
}

export type PMListingStatus = 'Active' | 'Published' | 'Draft' | 'Under Offer' | 'Sold' | 'Leased';
export type PMListingType = 'Sale' | 'Rent' | 'Lease';

export interface PMListing {
    id: string;
    propertyId: string;
    unitId?: string;
    title: string;
    description: string;
    price: number;
    listingType: PMListingType;
    status: PMListingStatus;
    images: string[];
    features: string[];
    isPromoted: boolean;
    location?: string;
    viewCount: number;
    inquiryCount: number;
    institutionId: string;
    createdAt: string;
}

export interface PMSettings {
    id: string;
    institutionId: string;
    branding?: {
        logoUrl?: string;
        companyName?: string;
        primaryColor?: string;
        footerText?: string;
        letterheadUrl?: string;
        footerUrl?: string;
        landlordSignatureUrl?: string;
    };
    rentReminders?: {
        enabled: boolean;
        beforeDueDays: number;
        afterDueDays: number;
        template?: string;
    };
    defaultRentDueDate?: number;
    numbering?: {
        invoicePrefix?: string;
        invoiceNextNumber?: number;
        receiptPrefix?: string;
        receiptNextNumber?: number;
        leasePrefix?: string;
        leaseNextNumber?: number;
    };
    updatedAt: string;
}

// ============================================================================
// RETAIL & AGENCY MODULE TYPES
// ============================================================================

export type RetailStoreType = 'main_store' | 'branch_store' | 'van_stock' | 'warehouse' | 'pharmacy_store';
export type RetailItemStatus = 'in_stock' | 'sold' | 'reserved' | 'in_transit' | 'defective';
export type RetailTransferStatus = 'pending' | 'approved' | 'completed' | 'rejected' | 'cancelled';
export type RetailWishlistUrgency = 'urgent' | 'casual';

export type RetailStoreKcbMode = 'inherit' | 'account_only' | 'dedicated';

export interface RetailStoreKcbOverride extends Partial<KcbConfig> {
    mode?: RetailStoreKcbMode;
    referencePrefix?: string;
}

export interface RetailStore {
    id: string;
    institutionId: string;
    name: string;
    storeType: RetailStoreType;
    location?: string;
    latitude?: number;
    longitude?: number;
    storeManagerId?: string; // Optional: user ID of the manager
    agentId?: string;        // If type='van_stock', the user ID of the field agent
    isActive: boolean;
    mpesaConfig?: MpesaConfig & { kcbConfig?: RetailStoreKcbOverride }; // Store-specific MPESA & optional KCB override
    kcbConfig?: RetailStoreKcbOverride;
    createdAt: string;
}

export interface RetailExpense {
    id: string;
    institutionId: string;
    storeId: string;
    amount: number;
    category: string;
    description: string;
    date: string;
    recordedById: string;
}

export interface CafeMenuItem {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    basePrice: number;
    category: string;
    imageUrl?: string;
    isAvailable: boolean;
    sku?: string;
    lastUpdated: string;
}

export interface HospitalityMenuItem {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    basePrice: number;
    category: string;
    imageUrl?: string;
    isAvailable: boolean;
    sku?: string;
    lastUpdated: string;
}

export interface HospitalityOrder {
    id: string;
    institutionId: string;
    roomNumber: string;
    guestName?: string;
    items: {
        itemId: string;
        name: string;
        quantity: number;
        unitPrice: number;
        kitchenStatus: 'pending' | 'preparing' | 'ready' | 'delivered';
    }[];
    totalAmount: number;
    status: 'pending' | 'confirmed' | 'delivered' | 'cancelled';
    waiterId?: string;
    createdAt: string;
}

export interface HospitalityVehicle {
    id: string;
    institutionId: string;
    type: string; // e.g., 'Land Cruiser', 'Safari Van'
    plateNumber: string;
    capacity: number;
    features: string[];
    status: 'available' | 'on-drive' | 'maintenance';
    imageUrl?: string;
}

export interface HospitalityDriver {
    id: string;
    institutionId: string;
    name: string;
    phone: string;
    licenseNumber: string;
    status: 'available' | 'busy' | 'off-duty';
}

export interface HospitalityDriveBooking {
    id: string;
    institutionId: string;
    guestName: string;
    roomNumber?: string;
    vehicleId: string;
    driverId?: string;
    date: string;
    timeSlot: string;
    status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
    createdAt: string;
}

export interface RetailInventoryItem {
    id: string;
    institutionId: string;
    name: string;
    sku: string;
    barcode?: string;
    category: string;
    subCategory?: string;
    brand?: string;
    description?: string;
    metadata?: Record<string, any>;
    costPrice: number;
    basePrice: number;
    srpPrice: number;
    unitPrice?: number; // Alias for srpPrice / display price
    quantity: number;
    unit: string;
    imageUrl?: string;
    reorderLevel: number;
    marketplaceEnabled: boolean;
    bufferStock: number;
    viewCount: number;
    inquiryCount: number;
    procurementAccountId?: string;   // VoteHead ID — the budget used to fund procurement
    procurementAccountName?: string; // Denormalized name for quick display
    storeId?: string;                // The store or warehouse this item is located in
    storeName?: string;              // Denormalized name of the store
    createdAt: string;
    lastUpdated?: string;
}

export interface StockReceiptItem {
    itemId: string;
    itemName: string;
    sku?: string;
    barcode?: string;
    category?: string;
    quantity: number;
    unitCost: number;
    requiresSerialScan?: boolean;
    serialNumbers?: string[];
    scannedCount?: number;
    scanSkipped?: boolean;
}

export interface StockReceipt {
    id: string;
    institutionId: string;
    supplierId: string;
    supplierName?: string;
    storeId?: string;
    storeName?: string;
    referenceNumber: string;
    receiptDate: string;
    totalAmount: number;
    items: StockReceiptItem[];
    recordedBy: string;
    status: 'completed' | 'pending' | 'cancelled' | 'pending_edit_approval' | 'pending_delete_approval';
    notes?: string;
    metadata?: Record<string, any>;
    createdAt: string;
}

export interface StockIssueItem {
    itemId: string;
    itemName: string;
    sku?: string;
    quantity: number;
    unit?: string;
    unitCost?: number;
    totalCost?: number;
    balanceBefore?: number;
    balanceAfter?: number;
    storeId?: string;
    storeName?: string;
}

export interface StockIssue {
    id: string;
    institutionId: string;
    voucherNumber: string;
    issuedDate: string;
    issuedTo: string;
    department?: string;
    purpose?: string;
    items: StockIssueItem[];
    totalQuantity: number;
    totalValue: number;
    recordedBy?: string;
    status: 'completed' | 'pending' | 'cancelled';
    notes?: string;
    createdAt: string;
}

// A junction table to show how much of a RetailInventoryItem is in a specific RetailStore
export interface RetailStoreStock {
    id: string;
    storeId: string;
    itemId: string;
    quantity: number;
}

// Tracks individual high-value items (e.g., phones by IMEI, printers by Serial No.)
export interface RetailSerializedItem {
    id: string;
    institutionId: string;
    itemId: string;          // Links to RetailInventoryItem
    storeId: string;         // The store it's currently located in
    serialNumber: string;    // IMEI or Serial Number
    status: RetailItemStatus;
    costPrice: number;
    soldPrice?: number;
    saleId?: string;         // Links to an AgrovetSale or generic RetailSale
    receiptId?: string;      // Links to the StockReceipt where this serial was scanned in
    createdAt: string;
}

export interface RetailStockTransfer {
    id: string;
    institutionId: string;
    sourceStoreId: string;
    destinationStoreId: string;
    requestedById: string;
    approvedById?: string;
    status: RetailTransferStatus;
    notes?: string;
    createdAt: string;
    completedAt?: string;
}

export interface RetailStockTransferItem {
    id: string;
    transferId: string;
    itemId: string;
    quantity: number;
    // Optionally track exactly which serial numbers were transferred:
    serialNumbers?: string[];
}

export interface RetailWishlist {
    id: string;
    institutionId: string;
    customerName: string;
    phoneNumber: string;
    productQuery: string;
    maxBudget?: number;
    urgency: RetailWishlistUrgency;
    capturedById: string;    // User ID of the agent who logged the lead
    isMatched: boolean;
    status?: 'Open' | 'Closed';
    notifiedAt?: string;
    createdAt: string;
}

export interface RetailCommissionLedger {
    id: string;
    institutionId: string;
    agentId: string;         // User ID of the field agent
    saleId: string;
    itemId: string;
    serialNumber?: string;
    basePrice: number;
    soldPrice: number;
    commissionAmount: number;
    isPaid: boolean;
    createdAt: string;
}
// ============================================================================
// HEALTH INFORMATION SYSTEM (HIS) MODULE TYPES
// ============================================================================

export interface HISStaff {
    id: string;
    name: string;
    role: string;
    specialty?: string;
    status: string;
    contact?: string;
    institutionId: string;
    createdAt: string;
}

export interface HISPatient {
    id: string;
    institutionId: string;
    userId?: string;
    fullName: string;
    patientNumber?: string;
    customPatientId?: string;
    dob?: string;
    gender: 'Male' | 'Female' | 'Other';
    bloodGroup?: string;
    allergies?: string[];
    chronicConditions?: string[];
    surgicalHistory?: string;
    shaNumber?: string;
    memberVerificationStatus?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    preferredLanguage?: string;
    insuranceProvider?: string;
    insurancePolicyNumber?: string;
    address?: string;
    contact?: string;
    age?: number;
    status?: string;
    recordedBy?: string;
    admissionNumber?: string;
    admission_number?: string;
    opNumber?: string;
    gradeLevel?: string;
    stream?: string;
    guardianName?: string;
    guardianPhone?: string;
    guardianNationalId?: string;
    isMinor?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface HISWard {
    id: string;
    institutionId: string;
    name: string;
    wardType: string;
    capacity: number;
    floorLevel?: number;
    createdAt: string;
}

export interface HISBed {
    id: string;
    wardId: string;
    bedNumber: string;
    status: string;
    isSmartBed: boolean;
    currentPatientId?: string;
    institutionId: string;
    createdAt: string;
}

export interface HISAdmission {
    id: string;
    patientId: string;
    bedId?: string;
    admittedBy?: string;
    admissionDate: string;
    dischargeDate?: string;
    reasonForAdmission?: string;
    admissionStatus: string;
    institutionId: string;
    createdAt: string;
}

export interface HISAppointment {
    id: string;
    patientId: string;
    doctorId?: string;
    date: string;
    time: string;
    status: string;
    type?: string;
    reason?: string;
    institutionId: string;
    createdAt: string;
    /** ISO timestamp set when receptionist marks patient as Arrived */
    arrivedAt?: string;
    // UI Display helpers
    patientName?: string;
    doctorName?: string;
    specialty?: string;
    admissionNumber?: string;
    // MCH & Maternity helpers
    mchClinicType?: 'ANC' | 'CWC' | 'PNC' | 'NBU' | 'FP' | 'Other';
    gestationWeeks?: number;
    targetVaccine?: string;
    gravidaPara?: string;
    mchNotes?: string;
    eddDate?: string;
}

export interface HISStaffAttendance {
    id: string;
    staffId: string;
    date: string;
    checkIn?: string;
    checkOut?: string;
    status?: string;
    institutionId: string;
    createdAt: string;
    // UI Display helpers
    totalHours?: number;
}

export interface HISDentalChart {
    id: string;
    patientId: string;
    toothNumber: number;
    procedureCode?: string;
    conditionNotes?: string;
    imageUrl?: string;
    createdBy?: string;
    institutionId: string;
    recordedAt: string;
}

export interface HISVitalStatistics {
    id: string;
    patientId: string;
    label: string;
    value: string;
    unit: string;
    trend: string;
    color: string;
    recordedAt: string;
    institutionId: string;
}

export interface HISClinicalEvent {
    id: string;
    patientId: string;
    date: string;
    time: string;
    event: string;
    dept: string;
    provider: string;
    institutionId: string;
}

export interface HISEyePrescription {
    id: string;
    patientId: string;
    visitId?: string;
    odSphere?: number;
    odCylinder?: number;
    odAxis?: number;
    odAdd?: number;
    odAcuityVisual?: string;
    osSphere?: number;
    osCylinder?: number;
    osAxis?: number;
    osAdd?: number;
    osAcuityVisual?: string;
    lensType?: string;
    frameSpecifications?: string;
    prescribedBy?: string;
    institutionId: string;
    prescribedAt: string;
}

export interface HISMedicationLog {
    id: string;
    admissionId: string;
    medicationName: string;
    dosage?: string;
    route?: string;
    frequency?: string;
    administeredBy?: string;
    scheduledAt?: string;
    administeredAt: string;
    status: string;
    institutionId: string;
    notes?: string;
}

export interface HISFinancialRecord {
    id: string;
    type: string;
    amount: number;
    date: string;
    department?: string;
    paymentMethod?: string;
    patientId?: string;
    institutionId: string;
    createdAt: string;
}

export interface HISBroadcast {
    id: string;
    institutionId: string;
    senderId?: string;
    title: string;
    message: string;
    broadcastType: string;
    priority: string;
    isActive: boolean;
    scheduledAt: string;
    expiresAt?: string;
    createdAt: string;
}

// --- Pharmacy & Clinical Safety ---

export interface HISPharmacyInventory {
    id: string;
    institutionId: string;
    name: string;
    category?: string;
    unit?: string;
    unitPrice: number;
    stockQuantity: number;
    reorderLevel: number;
    interactionCode?: string;
    isNarcotic?: boolean;
    sku?: string;
    /** Links to retail_inventory_items.id. When set, dispensing deducts from school store inventory too. */
    linkedInventoryItemId?: string;
    createdAt: string;
    updatedAt: string;
    recordedBy?: string;
}

export interface HISPharmacyBatch {
    id: string;
    institutionId: string;
    medicationId: string;
    batchNumber: string;
    expiryDate: string;
    currentQuantity: number;
    initialQuantity: number;
    unitCost: number;
    supplierInfo?: string;
    createdAt: string;
    recordedBy?: string;
}

export interface HISPharmacyInteraction {
    id: string;
    institutionId: string;
    medicationAId: string;
    medicationBId: string;
    severity: 'mild' | 'moderate' | 'severe' | 'fatal';
    description: string;
    clinicalRule?: string;
    updatedAt: string;
    createdAt: string;
}

export interface HISPharmacyNarcoticsLedger {
    id: string;
    institutionId: string;
    medicationId: string;
    patientId?: string;
    prescriptionId?: string;
    quantityChange: number;
    performedBy: string;
    witnessedBy?: string;
    notes?: string;
    systemLog?: any;
    createdAt: string;
}

export interface HISPharmacyAdherenceAlert {
    id: string;
    institutionId: string;
    patientId: string;
    prescriptionItemId?: string;
    drugName?: string;
    reminderTime: string;
    frequency: string;
    alertType?: 'medication' | 'stop_medication' | 'checkup';
    stopDate?: string;
    checkupDate?: string;
    messageTemplate?: string;
    status: 'active' | 'paused' | 'completed';
    lastSentAt?: string;
    createdAt: string;
}

export interface HISPrescription {
    id: string;
    institutionId: string;
    patientId: string;
    doctorId?: string;
    doctorName?: string;
    status: 'pending' | 'dispensed' | 'cancelled';
    paymentStatus?: 'pending_payment' | 'cleared' | 'insurance_covered';
    financeNotes?: string;
    clearedByFinanceAt?: string;
    financeOfficerName?: string;
    receiptNumber?: string;
    notes?: string;
    createdAt: string;
    // Enhanced fields for UI
    clinicalNotes?: string;
    attachedFiles?: string[];
    medicationImage?: string;
    patientName?: string;
    items?: HISPrescriptionItem[];
    recordedBy?: string;
}

export interface HISPrescriptionItem {
    id: string;
    prescriptionId: string;
    drugId: string;
    drugName: string;
    dosage?: string;
    frequency?: string;
    duration?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    instructions?: string;
    isExternalPurchase?: boolean;
    formulation?: string;
    notes?: string;
}

export interface PharmacySale {
    id: string;
    institutionId: string;
    patientId?: string;
    customerName?: string;
    customerPhone?: string;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    staffId?: string;
    createdAt: string;
}

export interface PharmacySaleItem {
    id: string;
    institutionId: string;
    saleId: string;
    medicationId?: string;
    batchId?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    createdAt: string;
}

export interface PharmacyLedger {
    id: string;
    institutionId: string;
    type: 'Income' | 'Expense';
    category: string;
    amount: number;
    referenceId?: string;
    description: string;
    recordedBy: string;
    createdAt: string;
}

export interface PharmacyStaff {
    id: string;
    institutionId: string;
    userId: string;
    fullName?: string;
    role: string;
    specialization: string;
    licenseNumber: string;
    salary: number;
    hireDate: string;
    shiftPreference: string;
    status: string;
    createdAt: string;
}

export interface PharmacySettings {
    id: string;
    institutionId: string;
    pharmacyName: string;
    pharmacyLogo?: string;
    pharmacyLicense?: string;
    pharmacyEmail?: string;
    pharmacyPhone?: string;
    receiptHeader?: string;
    receiptFooter?: string;
    lowStockThreshold: number;
    enableSmsReminders: boolean;
    medicationRemindersEnabled?: boolean;
    stopRemindersEnabled?: boolean;
    checkupRemindersEnabled?: boolean;
    autoPrintReceipt: boolean;
    letterheadConfig?: LetterheadConfig;
    theme?: 'indigo' | 'emerald' | 'rose' | 'amber' | 'cyan' | 'violet' | 'fuchsia' | 'sky' | 'lime';
    updatedAt: string;
}

export interface RetailSaleItem {
    itemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    serialNumber?: string;
    kitchenStatus?: KitchenStatus; // For Kitchen Display System
}

export type KitchenStatus = 'pending' | 'preparing' | 'ready' | 'delivered';

export interface RetailCustomer {
    id: string;
    institutionId: string;
    name: string;
    phone_number?: string;
    phoneNumber?: string; // Standardize if possible, but keep both for compatibility
    email?: string;
    loyaltyPoints: number;
    totalSpent: number;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

export interface RetailSale {
    id: string;
    institutionId: string;
    storeId?: string;
    customerId?: string;      // Linked customer
    agentId?: string;        // Present if sold by a van agent
    cashierId?: string;
    totalAmount: number;
    paymentMethod: string;
    items: RetailSaleItem[];
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    createdAt: string;
    unifiedTabId?: string; // Links this sale to a CarWashJob for hybrid checkout
}

export type RetailLayawayStatus = 'active' | 'ready_for_pickup' | 'handed_over' | 'cancelled' | 'refunded' | 'forfeited';

export interface RetailLayawayItem {
    itemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    basePrice?: number;
    serialNumber?: string;
}

export interface RetailLayawayPlan {
    id: string;
    institutionId: string;
    storeId?: string;
    planNumber: string;
    customerId?: string | null;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    agentId?: string;
    items: RetailLayawayItem[];
    totalAmount: number;
    depositAmount: number;
    minDepositPercent?: number;
    amountPaid: number;
    balanceRemaining: number;
    installmentFrequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'flexible';
    targetCompletionDate?: string;
    nextDueDate?: string;
    status: RetailLayawayStatus;
    stockReserved: boolean;
    stockRestocked?: boolean;
    handedOverAt?: string;
    handedOverBy?: string;
    handoverNotes?: string;
    handoverSignature?: string;
    linkedSaleId?: string;
    cancellationReason?: string;
    refundAmount?: number;
    notes?: string;
    metadata?: Record<string, any>;
    createdAt: string;
    updatedAt?: string;
}

export interface RetailLayawayPayment {
    id: string;
    institutionId: string;
    planId: string;
    planNumber?: string;
    amount: number;
    paymentMethod: string;
    referenceCode?: string;
    balanceAfter: number;
    recordedBy?: string;
    recordedByName?: string;
    paidAt: string;
    notes?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
}

export interface CafeOrder {
    id: string;
    institutionId: string;
    jobId: string;
    items: RetailSaleItem[];
    totalAmount: number;
    status: 'pending' | 'preparing' | 'ready' | 'completed' | 'cancelled';
    paymentMethod: 'tab' | 'cash' | 'mpesa' | 'card';
    waiterId?: string;
    waiterName?: string;
    createdAt: string;
}

export interface ServiceBooking {
    id: string;
    customerName: string;
    customerPhone: string;
    serviceType: string;
    bookingDate: string;
    bookingTime: string;
    status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
    institutionId: string;
    notes?: string;
    createdAt: string;
}

// --- Car Service Center Models ---
export interface Vehicle {
    id: string;
    institutionId: string;
    make: string;
    model: string;
    year: number;
    vin: string;
    licensePlate: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    fleetCompany?: string; // For B2B
    lastServiceDate?: string;
    createdAt: string;
    updatedAt: string;
    color?: string;
    notes?: string;
}

export interface ServiceJobItem {
    id: string;
    type: 'part' | 'labor' | 'sublet';
    itemId?: string; // Reference to retail_inventory for parts
    name: string;
    description?: string;
    quantity: number;
    unitCost: number; // Internal cost
    unitPrice: number; // Customer price
    taxable: boolean;
    technicianId?: string; // For tracking labor hours per tech
}

export type DVIStatus = 'green' | 'yellow' | 'red' | 'uninspected';

export interface DigitalInspectionItem {
    id: string;
    category: 'Under Hood' | 'Under Vehicle' | 'Exterior' | 'Interior' | 'Brakes' | 'Tires';
    name: string;
    status: DVIStatus;
    notes?: string;
    recommendation?: string;
    photoUrl?: string;
}

export interface RepairOrder {
    id: string;
    institutionId: string;
    vehicleId: string;
    customerId?: string; // If registered user
    status: 'draft' | 'estimate' | 'approved' | 'in_progress' | 'waiting_on_parts' | 'ready' | 'completed' | 'invoiced' | 'cancelled';
    mileageIn: number;
    mileageOut?: number;
    serviceAdvisorId: string; // The user who wrote the ticket
    leadTechnicianId?: string; // Primary mechanic
    bayNumber?: string;
    customerComplaint: string;
    inspectionItems: DigitalInspectionItem[];
    jobItems: ServiceJobItem[];
    subtotal: number;
    taxTotal: number;
    discountTotal: number;
    grandTotal: number;
    totalAmount: number;
    estimatedTotal?: number;
    insuranceClaimNumber?: string; // For split billing
    insuranceDeductible?: number;
    createdAt: string;
    updatedAt: string;
    completedAt?: string;
}

// --- Agricultural Modules Models ---

export interface CoopFarmer {
    id: string;
    institutionId: string;
    name: string;
    phone: string;
    email?: string;
    accountNumber: string;
    memberId?: string;
    kraPin?: string;
    nationalId?: string;
    location?: string;
    status: 'active' | 'inactive';
    riderId?: string;
    joinedAt: string;
    paymentMethod?: 'mpesa' | 'bank' | 'cash';
    bankName?: string;
    bankAccountNumber?: string;
}

export interface CoopRider {
    id: string;
    institutionId: string;
    name: string;
    phone: string;
    nationalId: string;
    licenseNumber: string;
    vehiclePlate: string;
    vehicleNumber?: string;
    status: 'active' | 'inactive';
}

export interface CoopCollection {
    id: string;
    institutionId: string;
    farmerId: string;
    riderId?: string;
    collectionDate: string;
    productType: 'milk' | 'tea' | 'coffee' | 'other';
    quantity: number;
    unit: string;
    qualityGrade?: string;
    recordedBy: string;
    notified: boolean;
    factoryConfirmed: boolean;
    confirmedBy?: string;
    confirmedAt?: string;
    finalQuantity?: number;
    requiresApproval?: boolean;
    approvalStatus?: 'pending' | 'approved' | 'rejected';
    approvedBy?: string;
    approvedAt?: string;
    smsStatus?: 'pending' | 'sent' | 'failed';
    _estimated_payout?: number; // Raw snake_case for direct mapping
    estimatedPayout?: number;   // camelCase for frontend usage
    createdAt: string;
}

export interface CoopAgrovetInventory {
    id: string;
    institutionId: string;
    itemName: string;
    category: string;
    quantity: number;
    unitPrice: number;
    reorderLevel: number;
    supplier?: string;
    recordedBy?: string;
}

export interface CoopAgrovetSales {
    id: string;
    institutionId: string;
    farmerId: string;
    itemId: string;
    quantity: number;
    amount: number;
    paymentStatus: 'paid' | 'credit' | 'deducted';
    saleDate: string;
    recordedBy?: string;
}

export interface SaccoAccount {
    id: string;
    institutionId: string;
    farmerId: string;
    accountType: 'savings' | 'shares' | 'loan';
    balance: number;
    status: 'active' | 'suspended';
    createdAt: string;
}

export interface SaccoTransaction {
    id: string;
    institutionId: string;
    accountId: string;
    amount: number;
    transactionType: 'deposit' | 'withdrawal' | 'loan_repayment' | 'dividend';
    transactionDate: string;
    reference?: string;
}

export type TransportSaccoSavingsCategory =
    | 'Daily Sinking Fund'
    | 'Member Savings'
    | 'Share Capital'
    | 'Welfare & Emergency'
    | 'Fleet Expansion'
    | 'Holiday Scheme';

export interface TransportSaccoAccount {
    id: string;
    institutionId?: string;
    memberId: string;
    memberName: string;
    memberNumber: string;
    memberRole: 'Owner' | 'Driver' | 'Conductor' | 'Staff';
    phoneNumber: string;
    vehiclePlate: string;
    vehicleModel?: string;
    savingsCategory: TransportSaccoSavingsCategory;
    savingsBalance: number;
    shareCapital: number;
    welfareBalance: number;
    dailyTarget: number;
    remittanceTier?: string;
    loanEligibility: number;
    status: 'Active' | 'Dormant' | 'Suspended';
    joinedDate: string;
    lastDepositDate: string;
}

export interface TransportSaccoTransaction {
    id: string;
    institutionId?: string;
    accountId: string;
    memberId: string;
    memberName: string;
    vehiclePlate: string;
    savingsCategory: TransportSaccoSavingsCategory;
    transactionType: 'deposit' | 'withdrawal' | 'dividend' | 'welfare_claim';
    amount: number;
    paymentMethod: 'mpesa' | 'bank' | 'cash' | 'daily_deduction';
    reference: string;
    recordedAt: string;
    notes?: string;
}

export interface SaccoRemittanceTier {
    id: string;
    tierName: string; // e.g. 'Silver' | 'Bronze' | 'Gold'
    dailyTarget: number; // e.g. 1500, 1600, 1700
    description?: string;
    color?: string;
}

export interface SaccoRemittanceSettings {
    enabled: boolean;
    tiers: SaccoRemittanceTier[];
    cutoffTime: string; // e.g. "22:00" (10:00 PM)
    latePenaltyAmount: number; // e.g. 100
    nextDayCutoffTime: string; // e.g. "10:00" (10:00 AM next day)
    nextDayDelayPenaltyAmount: number; // e.g. 200
    graceMinutes?: number; // 0
    enforcePenalties: boolean;
    sinkingFundDeduction?: number;
}

export interface SaccoDailyRemittanceRecord {
    id: string;
    institutionId?: string;
    accountId?: string;
    memberId: string;
    memberName: string;
    vehiclePlate: string;
    driverName?: string;
    driverPhone?: string;
    tierName: string;
    baseAmount: number;
    scheduledDate: string; // YYYY-MM-DD
    submittedAt?: string; // ISO date
    latePenalty: number;
    nextDayPenalty: number;
    totalPayable: number;
    amountPaid: number;
    balance: number;
    status: 'on_time' | 'late' | 'overdue' | 'pending';
    paymentMethod: 'mpesa' | 'cash' | 'bank' | 'daily_deduction';
    referenceNumber?: string;
    notes?: string;
    recordedBy?: string;
}

export interface SaccoRoleLoanThreshold {
    driver: number; // e.g. 10000 (Driver must have saved above 10,000 to qualify)
    owner: number; // e.g. 20000
    conductor: number; // e.g. 5000
    staff: number; // e.g. 10000
}


export interface SaccoLoanApplication {
    id: string;
    institutionId: string;
    driverId: string;
    driverName: string;
    memberNumber?: string;
    vehicleReg?: string;
    amount: number;
    tenure: number; // months
    monthlyEmi: number;
    interestRate: number;
    purpose?: string;
    guarantor?: string;
    guarantorName?: string;
    appliedAt: string;
    status: 'pending' | 'approved' | 'disbursed' | 'rejected';
    disbursedAt?: string;
    disbursementMethod?: 'mpesa' | 'bank' | 'cash';
    disbursementRef?: string;
    rejectionReason?: string;
    approvedBy?: string;
    notes?: string;
}

export interface SaccoLoanSettings {
    enabled: boolean;
    loanMultiplier: number; // e.g. 3 (member can borrow up to 3x their qualifying savings)
    minSavingsThreshold: number; // General default threshold e.g. 10000
    roleMinSavingsThresholds: SaccoRoleLoanThreshold; // Role-specific thresholds
    interestRate: number; // e.g. 12 (12% per annum)
    interestRatePeriod: 'annual' | 'monthly';
    interestCalculationMethod: 'reducing_balance' | 'flat_rate';
    maxRepaymentMonths: number; // e.g. 12 months
    minMembershipMonths: number; // e.g. 3 months
    guarantorsRequired: number; // e.g. 2 guarantors
    processingFeePercent: number; // e.g. 1.5%
    emergencyLoanMaxAmount?: number; // e.g. 30000
    emergencyInterestRate?: number; // e.g. 10%
}


export interface CoopMonthlyPayout {
    id: string;
    institutionId: string;
    farmerId: string;
    payoutMonth: string; // YYYY-MM-DD
    grossPayout: number;
    agrovetDeduction: number;
    saccoDeduction: number;
    logisticsDeduction: number;
    netPayout: number;
    status: 'pending' | 'initiated' | 'approved' | 'paid' | 'rejected';
    processedAt?: string;
    initiatedBy?: string;
    initiatedAt?: string;
    approvedBy?: string;
    approvedAt?: string;
    batchId?: string;
    rejectionReason?: string;
    paidAt?: string;
    disbursementMethod?: 'mpesa' | 'bank' | 'cash' | 'cheque';
    disbursementReference?: string;
    disbursementAccount?: string;
    disbursementDate?: string;
}

export interface CoopExpense {
    id: string;
    institutionId: string;
    description: string;
    category: string;
    amount: number;
    date: string;
    recordedBy: string;
    farmerId?: string;
}

export interface CoopIncome {
    id: string;
    institutionId: string;
    companyName: string;
    productType: string;
    quantity: number;
    unit: string;
    amount: number;
    date: string;
    recordedBy: string;
}

export type ChurchDenomination = 'Catholic' | 'Protestant' | 'Orthodox' | 'Evangelical' | 'Anglican' | 'Other';

export interface ChurchSacrament {
    id: string;
    institutionId: string;
    memberId: string;
    sacramentType: 'Baptism' | 'First Communion' | 'Confirmation' | 'Marriage' | 'Holy Orders' | 'Anointing of the Sick';
    date: string;
    officiantName: string;
    godParents?: string[];
    venue?: string;
    certificateNumber?: string;
    notes?: string;
}

export interface ChurchMassIntention {
    id: string;
    institutionId: string;
    bookedBy: string;
    intentionDate: string;
    timeSlot?: string;
    intention: string; // e.g., "Thanksgiving", "Healing for Mary", "For the Deceased"
    amountPaid: number;
    status: 'booked' | 'celebrated' | 'cancelled';
    recordedAt: string;
}

export interface ChurchCellGroup {
    id: string;
    institutionId: string;
    name: string;
    leaderId: string;
    location: string;
    meetingDay: string;
    meetingTime: string;
    memberIds: string[];
    category?: 'Youth' | 'Men' | 'Women' | 'General';
}

export interface ChurchFollowUp {
    id: string;
    institutionId: string;
    visitorId: string;
    assignedTo: string; // Deacon/Leader ID
    status: 'pending' | 'in_progress' | 'converted' | 'lost';
    notes: string;
    lastContactDate?: string;
    nextFollowUpDate?: string;
}

export interface ChurchFastingPeriod {
    id: string;
    institutionId: string;
    name: string;
    startDate: string;
    endDate: string;
    rules?: string;
}

export interface ChurchSaintDay {
    id: string;
    institutionId: string;
    saintName: string;
    celebrationDate: string; // MM-DD
    liturgicalColor: 'White' | 'Green' | 'Purple' | 'Red';
    description?: string;
}

// --- Law Firm Module ---
export interface LawClient {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    clientType: 'individual' | 'corporate';
    institutionId: string;
    createdAt: string;
}

export interface LawMatter {
    id: string;
    clientId: string;
    title: string;
    description?: string;
    caseNumber?: string;
    practiceArea: string;
    status: 'open' | 'closed' | 'pending' | 'archived';
    managerId: string;
    institutionId: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    openedAt: string;
    closedAt?: string;
    createdAt: string;
}

export interface LawDocument {
    id: string;
    matterId: string;
    title: string;
    fileUrl: string;
    documentType?: string;
    version: number;
    status: string;
    uploadedBy: string;
    institutionId: string;
    createdAt: string;
}

export interface LawTimeEntry {
    id: string;
    matterId: string;
    staffId: string;
    activityDate: string;
    description: string;
    durationMinutes: number;
    ratePerHour: number;
    billingStatus: 'unbilled' | 'billed' | 'waived' | 'pro-bono';
    institutionId: string;
    createdAt: string;
}

export interface LawInvoice {
    id: string;
    matterId: string;
    clientId: string;
    invoiceNumber: string;
    totalAmount: number;
    taxAmount: number;
    status: 'draft' | 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';
    dueDate?: string;
    institutionId: string;
    createdAt: string;
}

export interface LawTrustTransaction {
    id: string;
    clientId: string;
    matterId?: string;
    amount: number;
    transactionType: 'deposit' | 'disbursement' | 'transfer';
    reference?: string;
    institutionId: string;
    createdAt: string;
}

export interface LawAgreementTemplate {
    id: string;
    institutionId: string;
    name: string;
    category: string;
    content: string;
    baseFee: number;
    createdAt: string;
}

export interface LawAgreement {
    id: string;
    institutionId: string;
    templateId: string;
    matterId?: string;
    clientId: string;
    title: string;
    partyDetails: any;
    finalContent?: string;
    paymentStatus: 'unpaid' | 'paid';
    reviewStatus: 'draft' | 'pending_approval' | 'approved' | 'rejected';
    lawyerId?: string;
    lawyerNotes?: string;
    signedUrl?: string;
    createdAt: string;
    updatedAt: string;
}

export interface DSInstructor {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    name: string;
    email?: string;
    phone?: string;
    licenseNumber?: string;
    specialization?: string;
    instructorType?: 'Driving Instructor' | 'Theory Trainer' | 'Both';
    status: 'Active' | 'Inactive' | 'On Leave';
    rating: number;
    assignedVehicleId?: string;
    createdAt: string;
}

export interface DSVehicle {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    make: string;
    model: string;
    plateNumber: string;
    registrationNumber?: string;
    transmission: 'Manual' | 'Automatic';
    vehicleType?: string;
    capacity: number;
    lastServiceDate?: string;
    nextServiceDate?: string;
    status: 'Operational' | 'Maintenance' | 'Out of Service';
    assignedInstructorId?: string;
    unavailabilitySlots?: { startDate: string; endDate: string; reason: string }[];
    createdAt: string;
}

export interface DSLead {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    fullName: string;
    phone: string;
    email?: string;
    licenseTypeInterested?: string;
    source: 'Walk-in' | 'Phone' | 'Online' | 'Referral';
    status: 'New Enquiry' | 'Quotation Sent' | 'Follow-up' | 'Converted' | 'Lost';
    quotedAmount?: number;
    feeStructureId?: string;
    notes?: string;
    broadcastId?: string;
    licenseCategory?: string;
    createdAt: string;
    updatedAt?: string;
}

export interface DSStudent {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    userId?: string;
    admissionNumber?: string;
    fullName: string;
    email?: string;
    idNumber?: string;
    passportNumber?: string;
    phone?: string;
    licenseTypeInterested?: string;
    licenseCategory?: string;
    courseType?: string;
    preferredInstructorId?: string;
    theoryProgressPercent: number;
    practicalProgressPercent: number;
    status: 'Enrolled' | 'Graduated' | 'Dropped' | 'Pending Payment';
    enrollmentDate: string;
    courseDurationDays?: number;
    remainingDays?: number;
    priorAttendedDays?: number; // Days attended before system tracking began (legacy backfill for old students)
    preferredLessonHours?: 'Morning' | 'Noon' | 'Evening';
    theoryTestScore?: number;
    practicalTestScore?: number;
    ntsaBookingStatus?: 'Not Booked' | 'Eligible' | 'Booked' | 'Passed' | 'Failed';
    pdlStatus?: string;
    passportPhoto?: string;
    createdAt: string;
    webauthnCredentials?: any; // To store WebAuthn passkey data
    fingerprintTemplate?: string; // To store USB scanner biometric hash
    paymentStatus?: 'paid' | 'unpaid';
    activationDate?: string;
    checkoutRequestId?: string;
}

export interface TenantBill {
    id: string;
    institutionId: string;
    billingPeriodStart: string;
    billingPeriodEnd: string;
    studentCount: number;
    ratePerStudent: number;
    totalAmount: number;
    status: 'pending' | 'paid' | 'overdue' | 'cancelled';
    createdAt: string;
    dueAt: string;
}

export interface DSLesson {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    studentId: string;
    instructorId?: string;
    vehicleId?: string;
    lessonDate: string;
    startTime: string;
    endTime: string;
    lessonType: 'Practical' | 'Theory';
    topic?: string;
    status: 'Scheduled' | 'In-Progress' | 'Completed' | 'Cancelled' | 'No Show';
    confirmationStatus?: 'Pending' | 'Confirmed' | 'Reschedule Requested';
    roomId?: string;
    roomName?: string;
    instructorNotes?: string;
    notes?: string;
    routeTrackedData?: any;
    checkInTime?: string;
    checkOutTime?: string;
    startedAt?: string;
    endedAt?: string;
    sessionPhase?: 'started' | 'completed' | 'not_started';
    attendanceLogs?: any[];
    reminderSent?: boolean;
    checkoutReminderSent?: boolean;
    createdAt: string;
}

export interface DSSkillMastery {
    id: string;
    institutionId: string;
    studentId: string;
    skillName: string;
    rating: number;
    comments?: string;
    recordedBy?: string;
    createdAt: string;
}

export interface DSLicenseCategory {
    id: string;
    institutionId?: string;
    code: string;
    name: string;
    description?: string;
    baseFee?: number;
    price?: number;
    isActive?: boolean;
    parentCategory?: string;
    dailyProgram?: Array<{ day: number; topic: string; objective?: string }>;
}

export interface DSVote {
    id: string;
    institutionId: string;
    voteName: string;
    defaultAmount: number;
    isMandatory: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface DSLessonSlot {
    type: 'Morning' | 'Noon' | 'Evening';
    startTime: string;
    endTime: string;
}

export interface DSSettings {
    id: string;
    institutionId: string;
    schoolName?: string;
    lessonPricePractical?: number;
    lessonPriceTheory?: number;
    feeStructures?: DSFeeStructure[];
    licenseCategories?: DSLicenseCategory[];
    votes?: DSVote[];
    licenseGroups?: string[];
    defaultCourseDuration?: number; // in days/attendances
    cancellationPolicy?: string;
    workingHours?: any;
    autoSchedulingEnabled?: boolean;
    schedulingRules?: {
        maxLessonsPerDayPerStudent?: number;
        minGapMinutesBetweenLessons?: number;
        allowBackToBackLessons?: boolean;
        autoAssignInstructor?: boolean;
        autoAssignVehicle?: boolean;
        requiredDaysToComplete?: number;
        theoryDurationMinutes?: number;
        practicalDurationMinutes?: number;
        dailySequence?: ('Theory' | 'Practical')[];
        nextDayAutoGenerationTime?: string;
        enableSmsReminders?: boolean;
        smsReminderHours?: number;
        smsReminderTemplate?: string;
        enablePdlExpiryAlerts?: boolean;
        pdlExpiryDaysThreshold?: number;
        pdlExpirySmsTemplate?: string;
        enableTestDayAlerts?: boolean;
        testDayProgressThreshold?: number;
        testDaySmsTemplate?: string;
    };
    invoicePrefix?: string;
    receiptPrefix?: string;
    studentIdPrefix?: string;
    lessonSlots?: DSLessonSlot[];
    rolePermissions?: Record<string, string[]>;
    userPermissions?: Record<string, string[]>;
    updatedAt: string;
}

export interface DSFeeItem {
    name: string;
    amount: number;
    priority: number; // Lower number = higher priority
}

export interface DSInvoiceItem extends DSFeeItem {
    paidAmount: number;
}

export interface DSFeeStructure {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    className: string;
    description?: string;
    items: DSFeeItem[];
    totalAmount: number;
    createdAt: string;
    updatedAt: string;
}

export interface DSInvoice {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    studentId: string;
    studentName: string;
    feeStructureId?: string;
    className: string;
    items: DSInvoiceItem[];
    totalAmount: number;
    paidAmount: number;
    balance: number;
    status: 'Pending' | 'Partially Paid' | 'Fully Paid' | 'Cancelled';
    invoiceNumber: string;
    dueDate?: string;
    notes?: string;
    discountAmount?: number;
    sponsorName?: string;
    sponsorAmount?: number;
    createdAt: string;
    updatedAt: string;
}

export interface DSPayment {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    invoiceId: string;
    studentId: string;
    studentName?: string;
    amount: number;
    paymentMethod: string;
    transactionReference?: string;
    paymentDate: string;
    receiptNumber: string;
    receivedBy?: string;
    status?: string;
    deletionReason?: string;
    editReason?: string;
    deletionRequestedBy?: string;
    auditedBy?: string;
    auditedAt?: string;
    notes?: string;
    metadata?: Record<string, any>;
    updatedAt?: string;
    createdAt: string;
}

export interface DSExpenditure {
    id: string;
    institutionId: string;
    branchId?: string;
    branch_id?: string;
    description: string;
    category: 'Fuel' | 'Maintenance' | 'Salaries' | 'Rent' | 'Utilities' | 'Marketing' | 'Equipment' | 'Insurance' | 'Other';
    amount: number;
    paymentMethod: 'Cash' | 'Bank Transfer' | 'M-Pesa' | 'Cheque';
    referenceNumber?: string;
    vehicleId?: string;
    paidTo?: string;
    recordedBy?: string;
    notes?: string;
    expenseDate: string;
    createdAt: string;
}

export interface SchoolRegistry {
    id: string;
    name: string;
    region?: string;
    county?: string;
    subCounty?: string;
    uic?: string;
    knecCode?: string;
    cluster?: string;
    specialNeedType?: 'Regular' | 'SNE' | 'Integrated';
    disabilityType?: string;
    accommodationType?: 'Boarding' | 'Day' | 'Mixed';
    genderType?: 'Boys' | 'Girls' | 'Mixed';
    institutionType?: string;
    slug?: string;
    institutionId?: string; // Links to registered tenant if claimed
    customSubdomain?: string;
    createdAt: string;
    updatedAt: string;
}

// --- Family Heritage Module ---
export interface HeritageMember {
    id: string;
    institutionId: string;
    name: string;
    branch: 'Paternal' | 'Maternal';
    relation: string;
    birthYear?: string;
    deathYear?: string;
    phoneNumber?: string;
    email?: string;
    notes?: string;
    profilePhotoUrl?: string;
    role?: 'Patriarch' | 'Matriarch' | 'Council Elder' | 'Branch Leader' | 'Family Member' | 'Descendant';
    accessRight?: 'Full Admin' | 'Branch Editor' | 'View Only';
    canAddSoul?: boolean;
    canEditTree?: boolean;
    canDeleteTree?: boolean;
    canManageVault?: boolean;
    canPublishProclamations?: boolean;
    positionX?: number;
    positionY?: number;
    parentId?: string;
    parentName?: string;
    spouseId?: string;
    spouseName?: string;
    relationshipType?: 'child' | 'spouse' | 'ancestor';
    generation?: number;
    createdAt?: string;
}

export interface HeritageStory {
    id: string;
    institutionId: string;
    title: string;
    storyDate?: string;
    storyText: string;
    authorName?: string;
    imageUrl?: string;
    createdAt?: string;
}

export interface HeritageGallery {
    id: string;
    institutionId: string;
    title: string;
    imageUrl: string;
    category?: string;
    capturedAt?: string;
    createdAt?: string;
}

export interface HeritageAnnouncement {
    id: string;
    institutionId: string;
    title: string;
    type: 'CEREMONY' | 'ADMIN' | 'MEETING' | 'MEMORIAL';
    announcementDate?: string;
    detail?: string;
    createdAt?: string;
}


export interface VehicleExpense {
    id: string;
    category: 'FOB' | 'Freight' | 'Insurance' | 'KRA Duties & Taxes' | 'CFS' | 'Port Charges' | 'Transport' | 'Prep' | 'Other';
    currency: 'USD' | 'JPY' | 'GBP' | 'EUR' | 'KES';
    amount: number;
    exchangeRate: number;
    kshAmount: number;
    description?: string;
    date: string;
    documentUrl?: string;
}

export interface CarListing {
    id: string;
    institutionId: string;
    sellerId?: string;
    make: string;
    model: string;
    year: number;
    trim?: string;
    price: number;
    mileage: number;
    vin?: string;
    description?: string;
    fuelType: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
    transmission: 'Automatic' | 'Manual';
    bodyType?: string;
    engineSize?: string;
    color?: string;
    mainImageUrl?: string;
    galleryUrls?: string[];
    tour360Url?: string;
    videoWalkthroughUrl?: string;
    inspectionReportUrl?: string;
    aiValuationStatus?: 'pending' | 'estimated' | 'verified';
    estimatedMarketValue?: number;
    inspectionScore?: number;
    registrationNumber?: string;
    vinNumber?: string;
    verifiedHistory?: boolean;
    status: 'draft' | 'active' | 'sold' | 'archived';
    viewCount: number;
    inquiryCount: number;
    
    // Landed Cost Tracking Fields
    importStatus?: 'Local' | 'Purchased' | 'Shipped' | 'At Port' | 'Clearing' | 'In Showroom';
    importExpenses?: VehicleExpense[];
    fobPrice?: number;
    totalLandedCost?: number;
    targetMargin?: number;
    floorPrice?: number;
    
    createdAt?: string;
}

export interface TestDriveBooking {
    id: string;
    listingId: string;
    buyerId?: string;
    buyerName?: string;
    buyerPhone?: string;
    bookingDate: string;
    deliveryAddress?: string;
    status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
    notes?: string;
    createdAt?: string;
}

export interface CarAppraisal {
    id: string;
    userId?: string;
    institutionId?: string;
    vehicleDetails: any;
    images?: string[];
    offeredAmount?: number;
    status: 'pending' | 'approved' | 'declined';
    createdAt?: string;
}

export interface CarInvoice {
    id: string;
    listingId: string;
    institutionId: string;
    clientName: string;
    clientEmail?: string;
    clientPhone?: string;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    status: 'pending' | 'partially_paid' | 'fully_paid' | 'cancelled';
    dueDate?: string;
    invoiceNumber: string;
    registrationNumber?: string;
    soldBy?: string;
    notes?: string;
    isInstallment?: boolean;
    installmentFrequency?: 'monthly' | 'weekly' | 'bi-weekly';
    totalInstallments?: number;
    installmentAmount?: number;
    firstPaidAmount?: number;
    startDate?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface CarPayment {
    id: string;
    invoiceId: string;
    institutionId: string;
    amount: number;
    paymentMethod: string;
    transactionReference?: string;
    paymentDate: string;
    receiptNumber: string;
    receivedBy?: string;
    notes?: string;
    createdAt?: string;
}

export interface CarLead {
    id: string;
    institutionId: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    enquiredModels: string[]; // e.g. ["Toyota Hilux", "Isuzu D-Max"]
    budget?: number;
    source: 'walk-in' | 'online' | 'referral';
    status: 'hot' | 'warm' | 'cold' | 'converted' | 'lost';
    notes?: string;
    createdAt: string;
    updatedAt?: string;
}

export interface BankTransaction {
    id: string;
    institutionId: string;
    institution_id?: string;
    amount: number;
    transactionDate: string;
    transaction_date?: string;
    reference: string;
    senderName?: string;
    sender_name?: string;
    bankName?: string;
    bank_name?: string;
    status: 'reconciled' | 'unreconciled' | 'pending';
    linkedInvoiceId?: string;
    linked_invoice_id?: string;
    reconciledAt?: string;
    reconciled_at?: string;
    reconciledBy?: string;
    reconciled_by?: string;
    createdAt: string;
    created_at?: string;
    payload?: any;
}


export interface StationShift {
    id: string;
    institutionId: string;
    stationId: string;
    attendantId?: string;
    startTime: string;
    endTime?: string;
    status: 'active' | 'closed';
    expectedCash: number;
    actualCash: number;
    discrepancy: number;
    notes?: string;
    createdAt?: string;

    // Derived front-end helper properties
    attendantName?: string;
}

export interface StationItem {
    id: string;
    institutionId: string;
    stationId: string;
    name: string;
    category: 'lubricant' | 'snack' | 'drink' | 'car_care' | 'other';
    sku?: string;
    price: number;
    stockQuantity: number;
    lowStockThreshold: number;
    isActive: boolean;
    createdAt?: string;
}

export interface StationPosSale {
    id: string;
    institutionId: string;
    stationId: string;
    attendantId?: string;
    shiftId?: string;
    customerId?: string;
    totalAmount: number;
    pointsEarned?: number;
    paymentMethod: 'cash' | 'mpesa' | 'card' | 'credit';
    paymentStatus: 'pending' | 'completed' | 'refunded';
    createdAt?: string;
}

export interface StationPosSaleItem {
    id: string;
    saleId: string;
    itemId: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
}

export interface CarwashService {
    id: string;
    institutionId: string;
    stationId: string;
    name: string;
    description?: string;
    price: number;
    estimatedDurationMinutes: number;
    createdAt?: string;
}

export interface CarwashSale {
    id: string;
    institutionId: string;
    stationId: string;
    attendantId?: string;
    shiftId?: string;
    serviceId: string;
    vehiclePlate?: string;
    customerId?: string;
    totalAmount: number;
    pointsEarned?: number;
    paymentMethod: 'cash' | 'mpesa' | 'card';
    paymentStatus: 'pending' | 'completed' | 'refunded';
    status: 'pending' | 'in_progress' | 'completed';
    createdAt?: string;
}

export interface CarServicingPackage {
    id: string;
    institutionId: string;
    stationId: string;
    name: string;
    description?: string;
    price: number;
    estimatedDurationMinutes: number;
    inventoryItemsRequired?: { itemId: string; quantity: number }[];
    createdAt?: string;
}

export interface CarServicingSale {
    id: string;
    institutionId: string;
    stationId: string;
    mechanicId?: string;
    shiftId?: string;
    packageId: string;
    vehiclePlate?: string;
    vehicleModel?: string;
    customerId?: string;
    odometerReading?: number;
    serviceIntervalKm?: number;
    nextServiceOdometer?: number;
    totalAmount: number;
    pointsEarned?: number;
    paymentMethod: 'cash' | 'mpesa' | 'card';
    paymentStatus: 'pending' | 'completed' | 'refunded';
    status: 'pending' | 'in_progress' | 'completed';
    notes?: string;
    createdAt?: string;
}

export interface FuelStationCustomer {
    id: string;
    institutionId: string;
    name: string;
    phone: string;
    email?: string;
    vehiclePlate?: string;
    loyaltyPoints: number;
    creditLimit: number;
    currentBalance: number;
    createdAt?: string;
}

export interface FuelTransfer {
    id: string;
    institutionId: string;
    sourceStationId: string;
    destinationStationId: string;
    sourceTankId: string;
    destinationTankId: string;
    fuelType: FuelType;
    quantity: number;
    status: 'pending' | 'in_transit' | 'completed' | 'cancelled';
    notes?: string;
    createdAt?: string;
}

export interface FleetAccount {
    id: string;
    institutionId: string;
    companyName: string;
    contactPerson?: string;
    phone?: string;
    email?: string;
    creditLimit: number;
    currentBalance: number;
    isActive: boolean;
    createdAt?: string;
}

export interface FleetCard {
    id: string;
    fleetAccountId: string;
    cardNumber: string;
    vehiclePlate?: string;
    dailyLimit?: number;
    isBlocked: boolean;
    createdAt?: string;
}

export interface PriceHistory {
    id: string;
    stationId: string;
    fuelType: FuelType;
    oldPrice: number;
    newPrice: number;
    changedAt: string;
}

export interface ETRConfig {
    id: string;
    institutionId: string;
    stationId: string;
    deviceSerial: string;
    middlewareUrl?: string;
    isActive: boolean;
    lastSync?: string;
}

export interface ReorderPrediction {
    id: string;
    tankId: string;
    predictedDepletionDate: string;
    recommendedOrderDate: string;
    recommendedQuantity: number;
    confidenceScore: number;
}

export interface SMSLog {
    id: string;
    institutionId: string;
    recipientPhone: string;
    messageBody: string;
    msgType: 'loyalty' | 'fleet_alert' | 'inventory_alert';
    status: 'sent' | 'failed';
    createdAt: string;
}

export interface FleetTelemetry {
    id: string;
    cardId: string;
    latitude: number;
    longitude: number;
    distanceFromStation: number;
    recordedAt: string;
}

export interface FinancialReport {
    id: string;
    stationId: string;
    institutionId: string;
    reportType: 'daily' | 'weekly' | 'monthly';
    totalSales: number;
    totalTax: number;
    totalCommission: number;
    netProfit: number;
    periodStart: string;
    periodEnd: string;
}

export interface LeakAlert {
    id: string;
    tankId: string;
    stationId: string;
    varianceLiters: number;
    severity: 'low' | 'medium' | 'high' | 'critical';
    status: 'open' | 'resolved';
    detectedAt: string;
}

export interface StaffAchievement {
    id: string;
    userId: string;
    achievementType: string;
    pointsAwarded: number;
    badgeName?: string;
    createdAt: string;
}

export interface StationAsset {
    id: string;
    stationId: string;
    name: string;
    assetType: string;
    serialNumber: string;
    status: 'operational' | 'faulty' | 'maintenance' | 'decommissioned';
    healthScore: number;
    lastCalibration?: string;
    nextCalibrationDue?: string;
}

export interface MaintenanceLog {
    id: string;
    assetId: string;
    issueDescription: string;
    technicianName?: string;
    maintenanceCost: number;
    status: 'pending' | 'in_progress' | 'completed';
    scheduledDate?: string;
}

export interface CivilYard {
    id: string;
    institutionId: string;
    name: string;
    location?: string;
    isActive: boolean;
}

export interface CivilProduct {
    id: string;
    yardId?: string;
    name: string;
    productType: 'Block' | 'Paving' | 'Post' | 'Culvert' | 'Kerb';
    unitPrice: number;
    currentStock: number;
    strengthRating?: string;
}

export interface ManufacturingBatch {
    id: string;
    productId: string;
    batchNumber: string;
    quantityCast: number;
    castDate: string;
    releaseDate?: string;
    status: 'curing' | 'ready' | 'quarantined';
    strengthTestResult?: string;
}

export interface CivilSale {
    id: string;
    yardId?: string;
    customer_id?: string;
    projectName?: string;
    totalAmount: number;
    deliveryStatus: 'pending' | 'processing' | 'dispatched' | 'delivered';
    createdAt: string;
}

export interface LogisticVehicle {
    id: string;
    institutionId: string;
    plateNumber: string;
    vehicleType: 'Tanker' | 'Flatbed' | 'Crane Truck';
    capacityRating: string;
    currentOdometer: number;
    status: 'available' | 'on_trip' | 'maintenance' | 'decommissioned';
}

export interface LogisticDriver {
    id: string;
    institutionId: string;
    userId: string;
    licenseNumber: string;
    specialization?: string;
    rating: number;
    status: 'active' | 'on_leave' | 'suspended';
}

export interface LogisticTrip {
    id: string;
    vehicleId: string;
    driverId: string;
    cargoDescription: string;
    origin: string;
    destination: string;
    status: 'loading' | 'en_route' | 'offloading' | 'completed' | 'cancelled';
    startedAt: string;
    completedAt?: string;
}

export interface AlumniPost {
    id: string;
    authorId: string;
    authorName: string;
    authorPhoto?: string;
    institutionId: string;
    content: string;
    mediaUrls?: string[];
    likes: string[];
    commentsCount: number;
    comments_count?: number;
    createdAt: string;
    photoUrl?: string;
    videoUrl?: string;
    hashtags?: string[];
    schoolId?: string;
    groupId?: string;
    groupName?: string;
}

export interface AlumniComment {
    id: string;
    postId: string;
    authorId: string;
    authorName: string;
    authorPhoto?: string;
    institutionId?: string;
    content: string;
    createdAt: string;
}

export interface AcademicsOfficerProps {
    currentUser: User;
    currentInstitution: Institution;
    academicYears: AcademicYear[];
    semesters: Semester[];
    academicLevels: AcademicLevel[];
    departments: Department[];
    subjects: Subject[];
    onUpdateSubject: (subjectId: string, updatedData: Partial<Omit<Subject, 'id' | 'institutionId'>>) => void;
    courses: Course[];
    onUpdateCourse: (courseId: string, updatedData: Partial<Omit<Course, 'id' | 'institutionId'>>) => void;
    users: User[];
    rooms: Room[];
    onAddRoom: (roomData: Omit<Room, 'id' | 'institutionId'>) => void;
    onUpdateRoom: (roomId: string, data: Partial<Omit<Room, 'id' | 'institutionId'>>) => void;
    onDeleteRoom: (roomId: string) => void;
    onImportRooms: (rooms: Omit<Room, 'id' | 'institutionId'>[]) => void;
    onAddDepartment: (name: string) => Promise<void> | void;
    onUpdateDepartment: (id: string, name: string) => void;
    onDeleteDepartment: (id: string) => void;
    onImportDepartments: (departments: Omit<Department, 'id' | 'institutionId'>[]) => Promise<void>;
    assessments: Assessment[];
    marks: AssessmentMark[];
    incidents: DisciplineIncident[];
    onAddAssessment: (data: any) => Promise<void>;
    onDeleteAssessment: (id: string) => Promise<void>;
    onSaveAssessmentMarks: (id: string, marks: any[]) => Promise<void>;
    onAddIncident: (data: any) => Promise<void>;
    activeAcademicYear: AcademicYear | null;
    activeSemester: Semester | null;
    onExamTimetableGenerated: (entries: any, ay: string, sem: string) => Promise<void>;
    examTimetable: ExamTimetableEntry[];
    getSubjectById: (id: string) => Subject | undefined;
    getLecturerById: (id: string) => User | undefined;
    getRoomById: (id: string) => Room | undefined;
    courseSizes: Map<string, number>;
    timetableSettings: TimetableSettings;
    onSaveTimetableSettings: (config: any) => void;
    buildings: Building[];
    onAddBuilding: (name: string) => Promise<boolean>;
    onUpdateBuilding: (buildingId: string, data: Partial<Omit<Building, 'id' | 'institutionId'>>) => void;
    onDeleteBuilding: (buildingId: string) => void;
    letterheadConfig: LetterheadConfig;
    logoUrl: string | null;
    footerImageUrl: string | null;
    emailConfig: EmailConfig;
    onSaveEmailConfig: (config: any) => void;
    onSendTestEmail: (recipient: string) => Promise<{ success: boolean; message: string }>;
    smsConfig: SmsConfig;
    themeColor: string;
    examTimetableSettings: ExamTimetableSettings;
    onSaveExamTimetableSettings: (config: any) => void;
    lessonRatings: any[];
    onTimetableGenerated: (entries: any, ay: string, sem: string) => Promise<void>;
    onLogAction: (action: string) => Promise<void>;
    schoolRegistry: any[];
    companyDetails: any;
    onAccessAlumnaPortal: (school?: any) => void;
}

export interface LecturerProps {
    user: User;
    users: User[];
    courses: Course[];
    subjects: Subject[];
    rooms: Room[];
    academicYears: AcademicYear[];
    semesters: Semester[];
    requests: AllocationRequest[];
    generatedTimetable: TimetableEntry[];
    onAddRequest: (data: any) => Promise<void>;
    onUpdateRequest: (id: string, data: any) => Promise<void>;
    onWithdrawRequest: (id: string) => Promise<void>;
    getSubjectById: (id: string) => Subject | undefined;
    getRoomById: (id: string) => Room | undefined;
    timetableSettings: TimetableSettings;
    assignments: any[];
    submissions: any[];
    onAddAssignment: (d: any) => Promise<void>;
    onDeleteAssignment: (id: string) => Promise<void>;
    onAddFeedback: (sid: string, f: string) => Promise<void>;
    teacherCheckIns: any[];
    onTeacherLessonCheckIn: (lessonId: string, status: string, notes?: string) => Promise<void>;
    observationNotes: any[];
    onAddObservationNote: (n: any) => Promise<void>;
    timeOffRequests: TimeOffRequest[];
    onAddTimeOffRequest: (data: Partial<TimeOffRequest>) => Promise<void>;
    userTasks: UserTask[];
    onAddTask: (t: any) => Promise<void>;
    onUpdateTask: (id: string, c: boolean) => Promise<void>;
    onDeleteTask: (id: string) => Promise<void>;
    assessments: Assessment[];
    assessmentMarks: AssessmentMark[];
    onAddAssessment: (d: any) => Promise<void>;
    onSaveAssessmentMarks: (aid: string, marks: any[]) => Promise<void>;
    studentAttendances: any[];
    onSaveAttendance: (lessonId: string, attendance: any[]) => Promise<void>;
    onAccessAlumnaPortal: (school?: any) => void;
}

export interface ParentProps {
    user: User;
    users: User[];
    subjects: Subject[];
    getSubjectById: (id: string) => Subject | undefined;
    generatedTimetable: TimetableEntry[];
    examTimetable: ExamTimetableEntry[];
    letterheadConfig: LetterheadConfig;
    logoUrl: string | null;
    footerImageUrl: string | null;
    transportOnboarding: TransportOnboarding[];
    vehicles: TransportVehicle[];
    onConfirmReceipt: (recordId: string) => Promise<void>;
    invoices: any[];
    receipts: any[];
    onAddTransaction: (data: any, items: any[]) => Promise<any>;
    onGenerateReceipt: (transaction: any) => void;
    studentAbsenceRequests: any[];
    onSubmitStudentAbsenceRequest: (req: any) => Promise<void>;
    assessments: Assessment[];
    assessmentMarks: AssessmentMark[];
    onAccessAlumnaPortal: (school?: any) => void;
}

export interface CountyAdminProps {
    currentUser?: User;
    counties?: County[];
    institutions?: Institution[];
    users?: User[];
    onLogout?: () => void;
    onUpdateInstitution?: (id: string, data: Partial<Institution>) => void;
    onDeleteInstitution?: (id: string) => Promise<void> | void;
    onGenerateReceipt?: (data: any) => void;
    onUpdateCounty?: (id: string, data: Partial<County>) => void;
    onAddInstitution?: (data: any) => void;
    onLoginAsAdmin?: (institutionId: string) => void;
    onImportInstitutions?: (data: any[]) => void;
    onAddUser?: (data: any) => Promise<void>;
    onUpdateUser?: (id: string, data: any) => void;
    onDeleteUser?: (id: string) => void;
    inventoryItems?: CountyInventoryItem[];
    inventoryCategories?: CountyInventoryCategory[];
    onAddInventoryItem?: (data: any) => Promise<void>;
    onUpdateInventoryItem?: (id: string, data: any) => Promise<void>;
    onDeleteInventoryItem?: (id: string) => Promise<void>;
    onAddInventoryCategory?: (data: any) => Promise<void>;
    onUpdateInventoryCategory?: (id: string, data: any) => Promise<void>;
    onDeleteInventoryCategory?: (id: string) => Promise<void>;
    stores?: CountyStore[];
    onAddStore?: (data: any) => Promise<void>;
    onUpdateStore?: (id: string, data: any) => Promise<void>;
    onDeleteStore?: (id: string) => Promise<void>;
    onAddStockTransaction?: (data: any) => Promise<void>;
    stockTransactions?: StockTransaction[];
    bursaryApplications?: BursaryApplication[];
    bursaryFunds?: CountyBursaryFund[];
    onUpdateBursaryApplication?: (id: string, data: any) => Promise<void>;
    onAddBursaryFund?: (data: any) => Promise<void>;
    onUpdateBursaryFund?: (id: string, data: any) => Promise<void>;
    onDeleteBursaryFund?: (id: string) => Promise<void>;
    activityLog?: ActivityLog[];
    onLogAction?: (action: string) => Promise<void>;
    incidents?: DisciplineIncident[];
    onAddIncident?: (data: any) => void;
    books?: Book[];
    assessments?: Assessment[];
    assessmentMarks?: AssessmentMark[];
    countyAgrovetInventory?: CoopAgrovetInventory[];
    countyAgrovetSales?: CoopAgrovetSales[];
    saccoAccounts?: SaccoAccount[];
    saccoTransactions?: SaccoTransaction[];
    coopPayouts?: CoopMonthlyPayout[];
    coopExpenses?: CoopExpense[];
    coopIncome?: CoopIncome[];
    lawClients?: LawClient[];
    lawMatters?: LawMatter[];
    lawDocuments?: LawDocument[];
    lawTimeEntries?: LawTimeEntry[];
    lawInvoices?: LawInvoice[];
    lawTrustTransactions?: LawTrustTransaction[];
    onAddLawClient?: (data: any) => void;
    onAddLawMatter?: (data: any) => void;
    onAddLawTimeEntry?: (data: any) => void;
    onAddLawTrustTransaction?: (data: any) => void;
    onAddLawInvoice?: (data: any) => void;
    onUpdateLawMatter?: (id: string, data: any) => void;
    lawAgreementTemplates?: LawAgreementTemplate[];
    lawAgreements?: LawAgreement[];
    onAddLawAgreementTemplate?: (data: any) => void;
    onGenerateLawAgreement?: (templateId: string, clientId: string, data: any) => void;
    onApproveLawAgreement?: (id: string) => void;
    dsInstructors?: DSInstructor[];
    dsVehicles?: DSVehicle[];
    dsStudents?: DSStudent[];
    dsLessons?: DSLesson[];
    dsMastery?: DSSkillMastery[];
    dsSettings?: DSSettings;
    onAddDSInstructor?: (data: any) => void;
    onAddDSVehicle?: (data: any) => void;
    onAddDSStudent?: (data: any) => void;
    onAddDSLesson?: (data: any) => void;
    onAddDSMastery?: (data: any) => void;
    onUpdateDSSettings?: (data: any) => void;
    onAddFarmer?: (data: any) => void;
    onUpdateFarmer?: (id: string, data: any) => void;
    onImportFarmers?: (data: any[]) => void;
    onLogCollection?: (data: any) => void;
    onImportCollections?: (data: any[]) => void;
    onBulkConfirmCollections?: (ids: string[]) => void;
    onAddRider?: (data: any) => void;
    onConfirmCollection?: (id: string) => void;
    onApproveCollection?: (id: string) => void;
    onAddCoopExpense?: (data: any) => void;
    onAddCoopIncome?: (data: any) => void;
    onInitiatePayouts?: (data: any) => void;
    onApprovePayouts?: (ids: string[]) => void;
    onDisbursePayouts?: (ids: string[]) => void;
    onAddPayouts?: (data: any) => void;
    onAccessAlumnaPortal?: (school: SchoolRegistry) => void;
    schoolRegistry?: SchoolRegistry[];
    activityLogLimit?: number;
    setActivityLogLimit?: React.Dispatch<React.SetStateAction<number>>;
    receiptLimit?: number;
    setReceiptLimit?: React.Dispatch<React.SetStateAction<number>>;
    transactionLimit?: number;
    setTransactionLimit?: React.Dispatch<React.SetStateAction<number>>;
    countyFleet?: CountyFleetVehicle[];
    onAddCountyFleetVehicle?: (data: any) => Promise<void> | void;
    onUpdateCountyFleetVehicle?: (id: string, data: any) => Promise<void> | void;
    onDeleteCountyFleetVehicle?: (id: string) => Promise<void> | void;
}

export interface HROfficerProps {
    currentUser?: User;
    currentInstitution?: Institution;
    users?: User[];
    payrollRecords?: PayrollRecord[];
    leaveRequests?: LeaveRequest[];
    onProcessPayroll?: (records: PayrollRecord[]) => Promise<void>;
    onUpdateLeaveStatus?: (id: string, status: 'approved' | 'rejected') => Promise<void>;
}

export interface FinanceOfficerProps {
    currentUser: User;
    currentInstitution: Institution;
    invoices: Invoice[];
    receipts: Receipt[];
    expenses?: Expense[];
    goals?: FinancialGoal[];
    feeStructures?: FeeStructure[];
    students?: User[];
    academicYears?: AcademicYear[];
    semesters?: Semester[];
    onGenerateInvoices?: (invoices: any[]) => Promise<void>;
    onAddExpense?: (expense: any) => Promise<void>;
    receiptLimit: number;
    setReceiptLimit: React.Dispatch<React.SetStateAction<number>>;
    transactionLimit: number;
    setTransactionLimit: React.Dispatch<React.SetStateAction<number>>;
    transactions?: any[];
    onAddTransaction?: (data: any, items: any[]) => Promise<any>;
    onGenerateReceipt?: (transaction: any) => void;
    onLogAction?: (action: string) => Promise<void>;
}

export interface SupportStaffProps {
    user?: User | null;
    currentUser?: User | null;
    currentInstitution?: Institution | null;
    users?: User[];
    visitors?: Visitor[];
    onAddVisitor?: (visitor: Omit<Visitor, 'id'>) => void;
    onCheckoutVisitor?: (id: string) => void;
    onAddAppointment?: (apt: Omit<Appointment, 'id' | 'status' | 'createdAt'>) => void;
    onUpdateVisitor?: (id: string, data: Partial<Visitor>) => void;
    generatedTimetable?: TimetableEntry[];
    timetableSettings?: TimetableSettings;
    rooms?: Room[];
    subjects?: Subject[];
    getSubjectById?: (id: string) => Subject | undefined;
    getRoomById?: (id: string) => Room | undefined;
    getLecturerById?: (id: string) => User | undefined;
    securityAlerts?: SecurityAlert[];
    onAddAlert?: (alert: Omit<SecurityAlert, 'id' | 'institutionId' | 'createdBy' | 'createdAt' | 'status'>) => void;
    onResolveAlert?: (id: string) => void;
    onAddIncident?: (data: any) => Promise<void>;
    appointments?: Appointment[];
    onUpdateAppointmentStatus?: (id: string, status: Appointment['status']) => void;
    inventory?: InventoryItem[];
    stockTransactions?: StockTransaction[];
    suppliers?: Supplier[];
    onAddItem?: (item: Omit<InventoryItem, 'id' | 'lastUpdated' | 'institutionId'>) => Promise<void>;
    onAddSupplier?: (supplier: Omit<Supplier, 'id' | 'institutionId'>) => Promise<void>;
    onAddItems?: (items: Omit<InventoryItem, 'id' | 'institutionId'>[]) => void;
    onAddStoreTransaction?: (transaction: StockTransaction) => void;
    transactions?: MpesaTransaction[];
    invoices?: Invoice[];
    receipts?: Receipt[];
    requisitions?: Requisition[];
    onLogAction?: (action: string) => Promise<void>;
    vehicles?: TransportVehicle[];
    vehicleLogs?: VehicleLog[];
    transportOnboarding?: TransportOnboarding[];
    onLogGateAction?: (vehicleId: string, eventType: 'entry' | 'exit', notes?: string) => Promise<void>;
    onAddInvoice?: (invoice: Invoice) => void;
    onAddInvoices?: (invoices: Invoice[]) => void;
    onAddReceipt?: (receipt: Receipt) => void;
    onVerifyRequisition?: (id: string, status: Requisition['status'], reason?: string) => void;
    companyDetails?: CompanyDetails;
    courses?: Course[];
    onUpdateInstitution?: (institutionId: string, data: Partial<Omit<Institution, 'id'>>) => Promise<void> | void;
    voteHeads?: VoteHead[];
    onUpdateVoteHeads?: (heads: VoteHead[]) => void;
    feeStructures?: FeeStructure[];
    onUpdateFeeStructures?: (structures: FeeStructure[]) => void;
    financialPeriods?: FinancialPeriod[];
    onUpdateFinancialPeriods?: (periods: FinancialPeriod[]) => void;
    activeTabInitial?: 'dashboard' | 'payroll' | 'billing' | 'payments' | 'requisitions' | 'settings';
    supplierProfile?: Supplier;
    onUpdateRequisition?: (reqId: string, data: Partial<Requisition>) => void;
    onUpdateSupplier?: (supplierId: string, data: Partial<Supplier>) => void;
    countyInventory?: CountyInventoryItem[];
    onMarkInventoryReceived?: (id: string) => Promise<void>;
    academicYears?: AcademicYear[];
    semesters?: Semester[];
    departments?: Department[];

    teacherCheckIns?: TeacherCheckIn[];
    timeOffRequests?: TimeOffRequest[];
    studentAbsenceRequests?: StudentAbsenceRequest[];
    leaveOutRequests?: LeaveOutRequest[];
    bulletinItems?: BulletinItem[];
    documentCollections?: DocumentCollection[];
    watchlist?: WatchlistRecord[];
    maintenanceRequests?: MaintenanceRequest[];
    onAddBulletinItem?: (item: Omit<BulletinItem, 'id' | 'institutionId' | 'createdAt'>) => void;
    onUpdateDocumentStatus?: (id: string, status: DocumentCollection['status']) => void;
    onAddMaintenanceRequest?: (req: Omit<MaintenanceRequest, 'id' | 'institutionId' | 'reportedAt'>) => void;
    studentAttendances?: StudentAttendance[];
    onOnboardStudent?: (studentId: string, vehicleId: string, direction: 'to_school' | 'from_school', lat?: number, lng?: number) => Promise<void>;
    onOffboardStudent?: (recordId: string, lat?: number, lng?: number) => Promise<void>;
    onSwitchPerspective?: (role: any) => void;
    onAddUser?: (data: any) => Promise<void>;
    onEditUser?: (id: string, data: any) => Promise<void>;
    onDeleteUser?: (id: string) => Promise<void>;
    onAddDepartment?: (data: any) => Promise<void>;
    onUpdateDepartment?: (id: string, data: any) => Promise<void>;
    onDeleteDepartment?: (id: string) => Promise<void>;
    onImportStudents?: (students: any[]) => Promise<void>;
    smsConfig?: SmsConfig;
    letterheadConfig?: LetterheadConfig;
    logoUrl?: string | null;
    footerImageUrl?: string | null;
    onSendSms?: (recipient: string, message: string, config?: SmsConfig, units?: number, institutionId?: string) => Promise<any>;
    onAddTransaction?: (data: any, items: any[]) => Promise<any>;
    onRefreshData?: () => Promise<void>;
    onAccessAlumnaPortal?: (school: any) => void;
    schoolRegistry?: SchoolRegistry[];
}

export interface TenantPortalProps {
    currentUser?: User;
    currentInstitution?: Institution;
    onLogout?: () => void;
    onLogAction?: (action: string) => Promise<void>;
}

export interface LandlordPortalProps {
    currentUser?: User;
    currentInstitution?: Institution;
    onLogout?: () => void;
    onLogAction?: (action: string) => Promise<void>;
}

export interface PropertyManagementProps {
    currentUser?: User;
    currentInstitution?: Institution;
    companyDetails: CompanyDetails;
    users: User[];
    onDataChange: () => void;
    onAddUser: (userData: any) => Promise<void>;
    onEditUser: (userId: string, data: UserUpdateData) => Promise<void>;
    onDeleteUser: (id: string) => Promise<void>;
    onImportUsers: (users: Omit<User, 'id' | 'institutionId'>[]) => Promise<void>;
    onLogAction: (action: string) => Promise<void>;
    smsConfig: SmsConfig;
    departments: Department[];
    subjects: Subject[];
    courses: Course[];
    letterheadConfig: LetterheadConfig;
    logoUrl: string | null;
    footerImageUrl: string | null;
    onSendBulkCredentials?: (users: User[], method: 'email' | 'sms') => Promise<{ success_count: number; fail_count: number }>;
    transactions?: any[];
    onAddProperty?: (p: any) => Promise<void>;
    onEditProperty?: (id: string, p: any) => Promise<void>;
    onDeleteProperty?: (id: string) => Promise<void>;
    onAddUnit?: (u: any) => Promise<void>;
    onEditUnit?: (id: string, u: any) => Promise<void>;
    onDeleteUnit?: (id: string) => Promise<void>;
    onAddLandlord?: (l: any) => Promise<void>;
    onEditLandlord?: (id: string, l: any) => Promise<void>;
    onDeleteLandlord?: (id: string) => Promise<void>;
}

export interface FarmerPortalProps {
    currentUser?: User;
    collections: CoopCollection[];
    saccoAccounts: SaccoAccount[];
    saccoTransactions: SaccoTransaction[];
    payouts: CoopMonthlyPayout[];
    agrovetSales: CoopAgrovetSales[];
    agrovetInventory: CoopAgrovetInventory[];
    notifications?: AppNotification[];
    farmer?: CoopFarmer | null;
    onUpdateFarmer?: (id: string, data: Partial<CoopFarmer>) => Promise<void>;
    onAddSaccoAccount?: (data: Partial<SaccoAccount>) => Promise<void>;
    onLogout: () => void;
}

export interface RiderPortalProps {
    currentUser?: User;
    rider?: CoopRider;
    collections: CoopCollection[];
    saccoAccounts: SaccoAccount[];
    saccoTransactions: SaccoTransaction[];
    payouts: CoopMonthlyPayout[];
    onLogout: () => void;
}

// KCB IPN API Interfaces
export interface KCBIPNHeader {
    messageID: string;
    originatorConversationID?: string;
    channelCode: string;
    timeStamp: string;
}

export interface KCBIPNNotificationData {
    businessKey: string; // Invoice Number / Bill Reference
    businessKeyType: string; // e.g. BillReferenceNumber
    debitMSISDN: string;
    transactionAmt: string;
    transactionDate: string;
    transactionID: string;
    firstName: string;
    middleName?: string;
    lastName?: string;
    currency: string;
    narration?: string;
    transactionType?: string;
    balance?: string;
}

export interface KCBIPNRequest {
    header: KCBIPNHeader;
    requestPayload: {
        primaryData: {
            businessKey: string;
            businessKeyType: string;
        };
        additionalData: {
            notificationData: KCBIPNNotificationData;
        };
    };
}

export interface KCBIPNResponse {
    header: {
        messageID: string;
        originatorConversationID?: string;
        statusCode: string; // "0" for success, "1" for failure
        statusMessage: string;
    };
    responsePayload?: {
        transactionInfo: {
            transactionId: string;
        };
    };
}

// Event Management & Marathon Module Interfaces
export interface SportEvent {
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    date: string;
    location?: string;
    status: 'planning' | 'active' | 'completed' | 'cancelled';
    logoUrl?: string;
    bannerUrl?: string;
    customSubdomain?: string;
    paymentInstructions?: string;
    bankIntegrationEnabled?: boolean;
    createdAt?: string;
    updatedAt?: string;
}

export interface EventCategory {
    id: string;
    eventId: string;
    name: string;
    distanceKm: number;
    registrationFee: number;
    capacity?: number;
    ageLimitMin?: number;
    ageLimitMax?: number;
    genderRestriction: 'any' | 'male' | 'female';
    startTime?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface EventParticipant {
    id: string;
    categoryId: string;
    userId?: string;
    bibNumber?: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    gender?: 'male' | 'female';
    age?: number;
    tShirtSize?: 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
    status: 'registered' | 'checked_in' | 'started' | 'completed' | 'dnf' | 'dns' | 'disqualified';
    waiverSigned: boolean;
    paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
    mpesaReference?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    createdAt?: string;
    updatedAt?: string;
    // UI joins
    categoryName?: string;
    distanceKm?: number;
    elapsedTime?: string;
    splits?: EventSplit[];
    totalPledges?: number;
}

export interface EventSplit {
    id: string;
    participantId: string;
    splitName: string;
    distanceKm: number;
    timeElapsed: string;
    recordedAt?: string;
}

export interface EventMedicalLog {
    id: string;
    eventId: string;
    participantId: string;
    tentNumber?: string;
    diagnosis: string;
    treatment?: string;
    status: 'treated_and_released' | 'under_observation' | 'referred_to_hospital';
    recordedAt?: string;
    // UI joins
    participantName?: string;
    bibNumber?: string;
}

export interface EventPledge {
    id: string;
    participantId: string;
    sponsorName: string;
    amount: number;
    paymentStatus: 'pending' | 'paid' | 'failed';
    createdAt?: string;
    // UI joins
    participantName?: string;
    bibNumber?: string;
}

export interface EduFlowTask {
    id: string;
    institutionId: string;
    title: string;
    description?: string;
    assignedTo?: string;
    createdBy: string;
    status: 'todo' | 'in_progress' | 'review' | 'completed';
    priority: 'Low' | 'Normal' | 'High' | 'Urgent';
    dueDate?: string;
    cohortId?: string;
    subjectId?: string;
    parentTaskId?: string;
    checklists?: { id: string; text: string; isDone: boolean }[];
    createdAt: string;
}

export interface EduFlowComment {
    id: string;
    taskId: string;
    userId: string;
    body: string;
    createdAt: string;
}

export interface EduFlowFile {
    id: string;
    institutionId: string;
    taskId?: string;
    name: string;
    fileUrl: string;
    fileType?: string;
    uploadedBy: string;
    cohortId?: string;
    subjectId?: string;
    createdAt: string;
}

export interface SynergyPost {
    id: string;
    institutionId: string;
    courseId?: string;
    courseLevelId?: string;
    authorId: string;
    authorName: string;
    authorRole: string;
    authorPhotoUrl?: string;
    title: string;
    content: string;
    photoUrl?: string;
    videoUrl?: string;
    likes: string[];
    commentsCount: number;
    studentIds?: string[];
    createdAt: string;
}

export interface SynergyComment {
    id: string;
    postId: string;
    authorId: string;
    authorName: string;
    authorRole: string;
    authorPhotoUrl?: string;
    content: string;
    createdAt: string;
}

export interface SynergyMessage {
    id: string;
    senderId: string;
    recipientId: string;
    content: string;
    isRead: boolean;
    childId?: string;
    createdAt: string;
}

export interface SynergyCircle {
    id: string;
    name: string;
    description: string;
    subjectId: string;
    courseLevelId: string;
    levelId?: string;
    institutionId: string;
}

export interface ElectionEvent {
    id: string;
    institutionId: string;
    title: string;
    academicYearId?: string;
    status: 'draft' | 'published' | 'active' | 'paused' | 'closed';
    votingSystem: 'fptp' | 'ranked_choice';
    startTime: string;
    endTime: string;
    createdAt: string;
}

export interface ElectionCandidate {
    id: string;
    institutionId: string;
    electionId: string;
    studentId: string;
    position: string;
    tagline?: string;
    manifesto?: string;
    posterUrl?: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: string;
    studentName?: string;
    studentPhoto?: string;
}

export interface ElectionVoterLedger {
    id: string;
    institutionId: string;
    electionId: string;
    studentId: string;
    votedAt: string;
    deviceFingerprint?: string;
}

export interface ElectionBallot {
    id: string;
    institutionId: string;
    electionId: string;
    position: string;
    candidateId?: string;
    preferenceRank?: number;
    receiptHash: string;
    createdAt: string;
}

export type RemedialSessionStatus = 
    | 'In Progress' 
    | 'Prefect Confirmed' 
    | 'Pending Duty Approval' 
    | 'Pending Headteacher Approval' 
    | 'Duty Rejected - Forwarded to Headteacher'
    | 'Headteacher Rejected'
    | 'Pending Operations Payout' 
    | 'Cash Issued to DOS' 
    | 'Approved' 
    | 'Paid';

export interface RemedialSession {
    id: string;
    teacherId: string;
    teacherName?: string;
    subjectId: string;
    subjectName?: string;
    courseId?: string;
    className?: string;
    stream?: string;
    isJoint?: boolean;
    is_joint?: boolean;
    jointStreams?: string[];
    joint_streams?: string[];
    prefectId: string;
    prefectName?: string;
    prefectToken: string;
    startTime: string;
    endTime?: string;
    hours?: number;
    durationHours?: number;
    duration_hours?: number;
    durationMinutes?: number;
    scheduledStartTime?: string;
    scheduledEndTime?: string;
    scheduledDurationMinutes?: number;
    allocationId?: string;
    earlyLoginMinutesOmitted?: number;
    cappedAtTimetable?: boolean;
    loggedOutEarly?: boolean;
    date?: string;
    dayOfWeek?: string;
    day_of_week?: string;
    isDutyLesson?: boolean;
    is_duty_lesson?: boolean;
    autoConcluded?: boolean;
    autoConcludedAt?: string;
    autoConcludedReason?: string;
    qrToken?: string;
    verifiedAt?: string;
    isWeekend?: boolean;
    is_weekend?: boolean;
    prefectConfirmedBy?: string;
    prefectConfirmedRole?: string;
    status: RemedialSessionStatus;
    
    // Stage 2: Teacher on Duty Verification & Rejection
    dutyApproved?: boolean;
    dutyApprovedBy?: string;
    dutyApprovedById?: string;
    dutyApprovedAt?: string;
    dutyNotes?: string;
    dutyRejected?: boolean;
    dutyRejectionReason?: string;
    dutyRejectedBy?: string;
    dutyRejectedAt?: string;

    // Stage 3: Headteacher / Principal Authorization & Review
    headteacherApproved?: boolean;
    headteacherApprovedBy?: string;
    headteacherApprovedById?: string;
    headteacherApprovedAt?: string;
    headteacherNotes?: string;
    headteacherRejected?: boolean;
    headteacherRejectionReason?: string;
    headteacherRejectedBy?: string;
    headteacherRejectedAt?: string;

    // Stage 4: Operations Manager Cash Handover to DOS
    operationsDisbursed?: boolean;
    operationsManagerName?: string;
    operationsManagerId?: string;
    operationsDisbursedBy?: string;
    operationsDisbursedAt?: string;
    cashDisbursedToDosAt?: string;
    cashVoucherRef?: string;
    dosRecipientSignature?: string; // Digital signature (base64 PNG) of DOS confirming receipt of physical cash
    dosRecipientName?: string;
    dosRecipientId?: string;
    dosReceivedAt?: string;

    // Stage 5: DOS Cash Payment to Teacher with On-Screen Signature
    paidByDosName?: string;
    paidByDosId?: string;
    paidAt?: string;
    teacherSignatureDataUrl?: string; // base64 PNG drawn on canvas
    paymentMethod?: 'Cash via DOS' | 'Bank Transfer' | 'M-Pesa';

    // Stage 1: Classroom Geofence Audit Fields
    verifiedLatitude?: number;
    verifiedLongitude?: number;
    distanceFromClassroomMeters?: number;
    geofenceAccuracyMeters?: number;
    geofenceStatus?: 'within_bounds' | 'out_of_bounds' | 'override_granted' | 'no_geofence_configured';
    geofenceOverrideReason?: string;
    geofenceOverriddenBy?: string;
    geofenceTargetLatitude?: number;
    geofenceTargetLongitude?: number;
    geofenceAllowedRadiusMeters?: number;
    geofenceClassroomName?: string;

    createdAt: string;
    institutionId: string;
    payoutId?: string;
    notes?: string;
}

export interface ClassGeofence {
    id: string;
    institutionId?: string;
    courseId: string;
    className: string;
    stream?: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    locationName?: string; // e.g. "Block B - Room 104"
    updatedBy?: string;
    updatedAt?: string;
    notes?: string;
}

export interface RemedialAllocation {
    id: string;
    courseId: string;
    className?: string;
    stream?: string;
    isJoint?: boolean;
    is_joint?: boolean;
    jointStreams?: string[];
    joint_streams?: string[];
    jointCourses?: string[];
    joint_courses?: string[];
    jointLabel?: string;
    subjectId: string;
    subjectName?: string;
    teacherId: string;
    teacherName?: string;
    dayOfWeek: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday' | 'Unallocated';
    day_of_week?: string;
    startTime: string;
    endTime: string;
    periodNumber?: number;
    period_number?: number;
    isWeekend?: boolean;
    isUnallocated?: boolean;
    unallocatedReason?: string;
    isManual?: boolean;
    is_manual?: boolean;
    isAutoGenerated?: boolean;
    is_auto_generated?: boolean;
    isDutyLesson?: boolean;
    is_duty_lesson?: boolean;
    priority?: 'High' | 'Medium' | 'Low';
    status?: 'Confirmed' | 'Substitute Pending' | 'Swipe Pending' | 'Cancelled' | 'Completed' | 'Escalated to DOS';
    substituteTeacherId?: string;
    substituteTeacherName?: string;
    originalTeacherId?: string;
    originalTeacherName?: string;
    cancellationReason?: string;
    cancelledAt?: string;
    confirmationDeadline?: string;
    declinedTeacherIds?: string[];

    // Remedial Lesson Swipe / Swap feature fields:
    swapType?: 'handover' | 'mutual_trade' | 'open_pool';
    swapStatus?: 'none' | 'pending' | 'accepted' | 'declined' | 'cancelled';
    targetSwapAllocationId?: string; // If mutual trade, the target allocation ID being exchanged
    targetSwapSubjectName?: string;
    targetSwapClassName?: string;
    targetSwapDayOfWeek?: string;
    targetSwapStartTime?: string;
    targetSwapEndTime?: string;
    swapTargetTeacherId?: string;
    swapTargetTeacherName?: string;
    swapInitiatedByTeacherId?: string;
    swapInitiatedByTeacherName?: string;
    swapNotes?: string;
    swapInitiatedAt?: string;

    createdAt?: string;
    updatedAt?: string;
    institutionId: string;
}

export interface RemedialWeekendDuty {
    id: string;
    institutionId: string;
    term?: string;
    weekNumber?: string;
    weekLabel?: string;
    year?: string;
    teacherId: string;
    teacherName: string;
    teacherCode?: string;
    courseId?: string;
    className?: string;
    subjectId?: string;
    subjectName?: string;
    stream?: string;
    saturdayStartTime?: string;
    saturdayEndTime?: string;
    sundayStartTime?: string;
    sundayEndTime?: string;
    saturdayAllocated?: boolean;
    sundayAllocated?: boolean;
    autoAllocatedSaturday?: boolean;
    autoAllocatedSunday?: boolean;
    saturdaySessionId?: string;
    sundaySessionId?: string;
    dutyType?: string;
    duty_type?: string;
    weekdayDay?: string;
    weekday_day?: string;
    weekdayStartTime?: string;
    weekday_start_time?: string;
    weekdayEndTime?: string;
    weekday_end_time?: string;
    weekdayAllocated?: boolean;
    weekday_allocated?: boolean;
    weekdaySessionId?: string;
    weekday_session_id?: string;
    dutyPayRate?: number;
    dutyPayType?: string;
    duty_pay_rate?: number;
    duty_pay_type?: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface RemedialSubject {
    id: string;
    institutionId: string;
    subjectId: string;
    subjectName: string;
    isActive: boolean;
    priority?: 'High' | 'Medium' | 'Low';
    weeklyOccurrences?: number;
    preferredDayType?: 'any' | 'weekdays' | 'weekends';
    preferred_day_type?: 'any' | 'weekdays' | 'weekends';
    /** Hard restriction: subject may ONLY be scheduled on these days. Empty/undefined = no restriction. */
    allowedDays?: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday')[];
    allowed_days?: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday')[];
    /** Hard restriction: subject may ONLY be scheduled in these period numbers (1-based). Empty/undefined = no restriction. */
    allowedPeriods?: number[];
    allowed_periods?: number[];
    weekly_occurrences?: number;
    metadata?: any;
    createdAt?: string;
    updatedAt?: string;
}

export interface TeacherDayPreference {
    teacherId?: string;
    teacherName?: string;
    preferredDays: ('Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday' | string)[];
    maxLessonsPerWeek?: number;
    notes?: string;
    isEligible?: boolean;                // Whether teacher is in the remedial & substitution pool (default: true)
    authorizedSubjects?: string[];       // Specific subjects teacher is authorized to teach/substitute (e.g. ['Mathematics', 'Physics'])
    authorizedGrades?: string[];         // Specific grades/forms teacher is authorized to teach/substitute (e.g. ['Form 3', 'Form 4'])
    hourlyRate?: number;
    hourly_rate?: number;
    weekdayHourlyRate?: number;
    weekday_hourly_rate?: number;
    weekendHourlyRate?: number;
    weekend_hourly_rate?: number;
}

export interface RemedialTimetableApproval {
    status: 'draft' | 'pending_headteacher' | 'approved_dispersed' | 'revision_requested';
    forwardedBy?: string;
    forwardedById?: string;
    forwardedAt?: string;
    forwardingNotes?: string;
    targetHeadteacherId?: string;
    targetHeadteacherName?: string;
    approvedBy?: string;
    approvedById?: string;
    approvedAt?: string;
    approvalNotes?: string;
    revisionNotes?: string;
    revisionRequestedAt?: string;
    dispersedAt?: string;
    dispersedBy?: string;
    notificationSentCount?: number;
}

export interface RemedialRateSetting {
    id: string;
    hourlyRate: number;
    weekdayHourlyRate?: number;
    weekendHourlyRate?: number;
    strictSubjectMatchOnly?: boolean;
    strictGradeMatchOnly?: boolean;
    allowAdjacentGradeSubstitution?: boolean;
    weekdayDutyFlatRate?: number;
    weekday_duty_flat_rate?: number;
    weekdayStartTime?: string;
    weekdayEndTime?: string;
    weekendStartTime?: string;
    weekendEndTime?: string;
    saturdayStartTime?: string;
    saturdayEndTime?: string;
    sundayStartTime?: string;
    sundayEndTime?: string;
    saturday_start_time?: string;
    saturday_end_time?: string;
    sunday_start_time?: string;
    sunday_end_time?: string;
    maxLessonsPerDay?: number;        // weekday limit (legacy + default teacher limit)
    maxWeekendLessonsPerDay?: number; // weekend-specific limit (legacy + default teacher limit)
    maxLessonsPerClassPerDay?: number; // weekday max lessons per class / stream (default: 1)
    max_lessons_per_class_per_day?: number;
    maxWeekendLessonsPerClassPerDay?: number; // weekend max lessons per class / stream (default: 2)
    max_weekend_lessons_per_class_per_day?: number;
    maxSaturdayLessonsPerClassPerDay?: number; // saturday max lessons per class / stream (default: 3)
    max_saturday_lessons_per_class_per_day?: number;
    maxSundayLessonsPerClassPerDay?: number; // sunday max lessons per class / stream (default: 2)
    max_sunday_lessons_per_class_per_day?: number;
    maxLessonsPerTeacherPerDay?: number; // weekday max lessons per teacher (default: 1)
    max_lessons_per_teacher_per_day?: number;
    maxWeekendLessonsPerTeacherPerDay?: number; // weekend max lessons per teacher (default: 2)
    max_weekend_lessons_per_teacher_per_day?: number;
    maxSaturdayLessonsPerTeacherPerDay?: number; // saturday max lessons per teacher (default: 3)
    max_saturday_lessons_per_teacher_per_day?: number;
    maxSundayLessonsPerTeacherPerDay?: number; // sunday max lessons per teacher (default: 2)
    max_sunday_lessons_per_teacher_per_day?: number;
    saturdayPeriodsCount?: number; // saturday timetable periods / lessons per day (default: 5)
    saturday_periods_count?: number;
    sundayPeriodsCount?: number; // sunday timetable periods / lessons per day (default: 4)
    sunday_periods_count?: number;
    weekendBreakStartTime?: string;
    weekendBreakEndTime?: string;
    weekendBreakLabel?: string;
    includeWeekendBreak?: boolean;
    saturdayBreakStartTime?: string;
    saturdayBreakEndTime?: string;
    saturdayBreakLabel?: string;
    includeSaturdayBreak?: boolean;
    saturday_break_start_time?: string;
    saturday_break_end_time?: string;
    saturday_break_label?: string;
    include_saturday_break?: boolean;
    sundayBreakStartTime?: string;
    sundayBreakEndTime?: string;
    sundayBreakLabel?: string;
    includeSundayBreak?: boolean;
    sunday_break_start_time?: string;
    sunday_break_end_time?: string;
    sunday_break_label?: string;
    include_sunday_break?: boolean;
    cancellationCutoffHours?: number;       // default: 3 hours before start
    confirmationTimeoutMinutes?: number;    // default: 45 minutes for substitute to confirm
    feePerStudent: number;
    termFee: number;
    institutionId: string;
    teacherPreferences?: Record<string, TeacherDayPreference> | TeacherDayPreference[];
    metadata?: any;
}

export interface RemedialPayout {
    id: string;
    teacherId: string;
    teacherName?: string;
    totalHours: number;
    hourlyRate: number;
    totalAmount: number;
    payoutDate: string;
    status: 'Pending' | 'Pending Operations' | 'Cash Issued to DOS' | 'Paid';
    sessionIds?: string[];
    anonymousSignature?: string;
    signedAt?: string;
    institutionId: string;
    
    // Multi-tier authorization & cash handover trail
    headteacherAuthorizedBy?: string;
    headteacherAuthorizedAt?: string;
    operationsDisbursedBy?: string;
    operationsManagerName?: string;
    operationsDisbursedAt?: string;
    cashVoucherRef?: string;
    dosRecipientSignature?: string; // Digital signature (base64 PNG) of DOS confirming receipt of physical cash
    dosRecipientName?: string;
    dosRecipientId?: string;
    dosReceivedAt?: string;
    dosDisbursedBy?: string;
    paidByDosName?: string;
    dosDisbursedAt?: string;
    paidAt?: string;
    teacherSignatureDataUrl?: string;
    notes?: string;
    openingBalanceIncluded?: number;
    earnedAmount?: number;
}

export interface RemedialTeacherOpeningBalance {
    id: string;
    institutionId: string;
    teacherId: string;
    teacherName: string;
    teacherCode?: string;
    academicYear?: string;
    term?: string;
    amount: number; // Positive = Arrears (owed to teacher), Negative = Advance (owed to school)
    balanceType: 'payable' | 'advance';
    asOfDate?: string;
    reference?: string;
    notes?: string;
    status?: 'active' | 'cleared' | 'partially_paid';
    clearedAmount?: number;
    uploadedBy?: string;
    uploadedAt?: string;
    updatedAt?: string;
}

export interface BuildingFloor {
    id: string;
    institutionId: string;
    floorNumber: number;
    floorName: string;
    description?: string;
    createdAt?: string;
}

export interface BuildingOffice {
    id: string;
    floorId: string;
    institutionId?: string;
    officeNumber: string;
    tenantName: string;
    contactPersonName: string;
    contactPhone: string;
    contactEmail?: string;
    createdAt?: string;
}

export interface BuildingVisitorLog {
    id: string;
    institutionId: string;
    officeId?: string;
    visitorName: string;
    phoneNumber: string;
    idNumber: string;
    vehiclePlate?: string;
    purpose: string;
    status: 'registered' | 'checked_in' | 'checked_out' | 'declined';
    notifiedAt?: string;
    authorizedByHost?: boolean;
    entryLoggedBy?: string;
    timeIn?: string;
    securityNotes?: string;
    exitLoggedBy?: string;
    timeOut?: string;
    hostId?: string;
    hostName?: string;
    hostPhone?: string;
    notifyHostSms?: boolean;
    createdAt?: string;
}

export interface BuildingVisitorAsset {
    id: string;
    visitorLogId: string;
    itemName: string;
    serialNumber?: string;
    notes?: string;
    verifiedAtExit?: boolean;
    createdAt?: string;
}

export const isSuperAdminUser = (u: any): boolean => {
    if (!u) return false;
    const r = String(u.role || '').toLowerCase().trim();
    const e = String(u.email || '').toLowerCase().trim();
    const n = String(u.name || '').toLowerCase().trim();
    if (r === 'super_admin' || r === 'superadmin' || r === 'super_administrator' || r === 'superadministrator') return true;
    if (u.isSuperAdmin === true || u.is_super_admin === true) return true;
    if (e.includes('superadmin') || e.includes('super_admin')) return true;
    if (n.includes('super admin') || n.includes('superadmin') || n === 'super admin') return true;
    return false;
};

// ═══════════════════════════════════════════════════════════════════════════════
// MAIZE MILLING & GRAIN PROCESSING SYSTEM TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface WeighbridgeIntakeTicket {
    id: string;
    ticketNumber: string; // e.g. WB-2026-001
    institutionId: string;
    supplierId: string;
    supplierName: string;
    supplierPhone?: string;
    supplierType: 'Farmer' | 'Aggregator' | 'Trader' | 'Cooperative';
    truckRegistration: string;
    driverName: string;
    driverPhone?: string;
    grainType: 'White Maize' | 'Yellow Maize' | 'Wheat' | 'Sorghum' | 'Millet' | 'Soybean';
    grade: 'Grade 1' | 'Grade 2' | 'Grade 3' | 'Undergrade';
    grossWeightKg: number; // 2nd pass: loaded truck
    tareWeightKg: number;  // 1st pass: empty truck
    bagCount: number;
    bagTareKg: number;     // e.g. 0.1kg per gunny bag
    moistureContentPct: number; // standard e.g. 13.5%
    moistureShrinkageKg: number; // deduction if moisture > 13.5%
    foreignMatterPct?: number;
    aflatoxinPpb?: number;
    netWeightKg: number; // Gross - Tare - BagTare - MoistureShrinkage
    buyingPricePerKg: number; // KES / KG
    totalAmountGross: number;
    offloadingFee: number;
    bagFee: number;
    loanDeduction: number;
    netPayableAmount: number;
    targetSiloId?: string;
    status: 'Weighed_First_Pass' | 'Weighed_Second_Pass' | 'Unloaded' | 'Approved' | 'Paid' | 'Rejected';
    paymentStatus: 'Pending' | 'Partially_Paid' | 'Paid';
    paymentMethod?: 'M-Pesa B2C' | 'Bank Transfer' | 'Cash' | 'Cheque';
    paymentReference?: string;
    operatorName?: string;
    intakeDate: string;
    firstPassTime?: string;
    secondPassTime?: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface GrainSupplier {
    id: string;
    institutionId: string;
    name: string;
    phoneNumber: string;
    idNumber?: string;
    supplierType: 'Farmer' | 'Aggregator' | 'Trader' | 'Cooperative';
    location?: string;
    bankName?: string;
    bankAccount?: string;
    mpesaNumber?: string;
    totalDeliveriesKg: number;
    totalAmountEarned: number;
    totalAmountPaid: number;
    outstandingBalance: number;
    contractedAcres?: number;
    advanceBalance?: number;
    status: 'Active' | 'Suspended' | 'Blacklisted';
    createdAt?: string;
}

export interface MillingSilo {
    id: string;
    institutionId: string;
    code: string; // e.g. SILO-01
    name: string;
    type: 'Silo' | 'Flat Warehouse' | 'Bunker' | 'Holding Bin';
    capacityKg: number; // max capacity in KG
    currentStockKg: number; // current tonnage in KG
    grainType: string;
    avgMoisturePct: number;
    lastFumigationDate?: string;
    nextFumigationDue?: string;
    temperatureCelsius?: number;
    status: 'Active' | 'Under Fumigation' | 'Cleaning' | 'Full' | 'Empty';
}

export interface MillingBatchRun {
    id: string;
    batchNumber: string; // e.g. MLL-2026-089
    institutionId: string;
    sourceSiloId: string;
    sourceSiloName: string;
    operatorName: string;
    startTime: string;
    endTime?: string;
    rawMaizeInputKg: number; // Raw Grain fed into hopper
    
    // Outputs & Yields
    grade1FlourKg: number;       // Sifted Maize Meal
    grade2FlourKg: number;       // Household / Standard Flour
    maizeBranKg: number;         // Animal feed byproduct
    maizeGermKg: number;         // Germ byproduct
    pollardKg: number;           // Fine bran / pollard
    millingLossKg: number;       // Dust / Moisture Loss
    
    // Percentages calculated
    grade1YieldPct: number;
    grade2YieldPct: number;
    byproductsYieldPct: number;
    lossPct: number;
    
    fortificationDosingGrams?: number; // KEBS Vitamin/Mineral Premix
    powerUnitsKwh?: number;
    laborCostKES?: number;
    status: 'Running' | 'Completed' | 'Quarantined';
    qualityApprovedBy?: string;
    notes?: string;
    createdAt?: string;
}

export interface FlourPackagingShift {
    id: string;
    shiftCode: string; // e.g. PKG-2026-045
    institutionId: string;
    batchId?: string;
    date: string;
    leadWorkerName: string;
    teamMembers: string[]; // names of packers
    packageSize: '1kg' | '2kg' | '5kg' | '10kg' | '24x2kg Bale' | '12x2kg Bundle' | '50kg Bag';
    flourType: 'Grade 1 Sifted' | 'Grade 2 Fortified' | 'Whole Meal';
    totalUnitsPacked: number;
    totalWeightKg: number;
    ratePerUnitKES: number; // Piece-rate e.g. KES 15 per bale
    totalLaborCostKES: number;
    packagingBagsUsed: number;
    packagingBagsDamaged: number;
    outerBalesUsed: number;
    lotBatchCode: string;
    expiryDate: string;
    status: 'Active' | 'Completed' | 'Pushed_To_Payroll';
    createdAt?: string;
}

export interface AnimalFeedBatch {
    id: string;
    batchCode: string; // e.g. FEED-2026-012
    institutionId: string;
    feedType: 'Dairy Meal 16%' | 'Dairy Meal Premium 18%' | 'Layers Mash' | 'Broiler Starter' | 'Pig Grower' | 'Kienyeji Mash';
    rawBranUsedKg: number;
    rawGermUsedKg: number;
    pollardUsedKg: number;
    additivesUsedKg: number; // Limestone, Salt, Molasses, Premix
    totalFeedOutputKg: number;
    bagSizeKg: 50 | 70;
    bagsProduced: number;
    costPerBagKES: number;
    sellingPricePerBagKES: number;
    producedDate: string;
    status: 'Formulated' | 'Bagged' | 'In_Stock';
    createdAt?: string;
}

export interface GrainSaleOrder {
    id: string;
    orderNumber: string;
    institutionId: string;
    customerName: string;
    customerPhone: string;
    customerType: 'Supermarket' | 'Wholesaler' | 'Retailer' | 'Walk-in' | 'Institution';
    itemCategory: 'Flour' | 'Animal Feeds' | 'Raw Grain';
    productName: string;
    unitSize: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
    vatAmount?: number;
    paymentMethod: 'M-Pesa' | 'Bank Transfer' | 'Cash' | 'Credit';
    paymentStatus: 'Paid' | 'Pending' | 'Overdue';
    dueDate?: string;
    invoiceDate: string;
    deliveryLocation?: string;
    dispatchedBy?: string;
    notes?: string;
    createdAt?: string;
}

// ==========================================
// MATERNAL, CHILD HEALTH (MCH), CWC & NBU
// ==========================================

export interface HISANCVisit {
    visitNumber: number;
    date: string;
    gestationWeeks: number;
    fundalHeightCm?: number;
    presentation?: 'Vertex / Cephalic' | 'Breech' | 'Transverse' | 'Unstable';
    fetalHeartRateBpm?: number;
    bloodPressure: string; // e.g. 120/80
    weightKg?: number;
    urinalysisProtein?: 'Nil' | 'Trace' | '+' | '++' | '+++';
    urinalysisGlucose?: 'Nil' | 'Trace' | '+' | '++';
    ifasSupplied?: boolean; // Iron & Folic Acid
    iptpDose?: 'IPTp 1' | 'IPTp 2' | 'IPTp 3' | 'None'; // Malaria in pregnancy SP
    ttVaccineGiven?: boolean; // Tetanus Toxoid
    dewormed?: boolean;
    clinicalNotes?: string;
    nextVisitDate?: string;
    clinician?: string;
}

export interface HISANCRecord {
    id: string;
    institutionId: string;
    motherId: string;
    motherName: string;
    lmp?: string; // Last Normal Menstrual Period
    edd?: string; // Expected Date of Delivery
    gravida: number;
    parity: number;
    gestationWeeks: number;
    bloodGroup?: string;
    rhesus?: string;
    heightCm?: number;
    highRiskFactors?: string[];
    pmtctStatus: 'Negative' | 'Positive - On ART' | 'Untested' | 'Declined';
    syphilisStatus: 'Negative' | 'Positive - Treated' | 'Untested';
    hepatitisBStatus?: 'Negative' | 'Positive' | 'Untested';
    ultrasoundSummary?: string;
    visits: HISANCVisit[];
    status: 'Active' | 'Delivered' | 'Transferred' | 'High_Risk';
    enrolledBy?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface HISDeliveryRecord {
    id: string;
    institutionId: string;
    motherId: string;
    motherName: string;
    babyId?: string;
    babyName?: string;
    deliveryDate: string;
    deliveryTime?: string;
    gestationWeeks?: number;
    deliveryMode: 'Spontaneous Vertex (SVD)' | 'Emergency C-Section' | 'Elective C-Section' | 'Assisted Vacuum' | 'Breech Delivery';
    episiotomyTear?: 'None' | 'Episiotomy' | '1st Degree Tear' | '2nd Degree Tear' | '3rd Degree Tear';
    bloodLossMl: number;
    oxytocinGiven: boolean;
    placentaComplete: boolean;
    babyGender: 'Male' | 'Female';
    birthWeightKg: number;
    apgar1Min: number;
    apgar5Min: number;
    resuscitationDone: boolean;
    babyStatus: 'Healthy / In-Room with Mother' | 'Transferred to NBU' | 'Stillbirth';
    deliveredBy?: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface HISImmunizationDose {
    vaccineCode: string; // e.g. BCG, OPV_0, PENTA_1, ROTA_1, PCV_1, MR_1
    vaccineName: string;
    doseNumber: number;
    ageMilestone: string; // 'Birth', '6 Weeks', '10 Weeks', '14 Weeks', '6 Months', '9 Months', '12 Months', '18 Months'
    dateGiven: string;
    batchNumber?: string;
    expiryDate?: string;
    site?: 'Right Forearm' | 'Left Thigh' | 'Right Thigh' | 'Oral';
    administeredBy?: string;
}

export interface HISGrowthRecord {
    date: string;
    ageMonths: number;
    weightKg: number;
    heightCm?: number;
    muacCm?: number; // Mid-Upper Arm Circumference
    zScoreStatus?: 'Normal Growth' | 'Mild Stunting' | 'Moderate Acute Malnutrition (MAM)' | 'Severe Acute Malnutrition (SAM)';
    feedingType?: 'Exclusive Breastfeeding' | 'Mixed Feeding' | 'Complementary Weaning';
    vitAGiven?: boolean;
    dewormed?: boolean;
    nutritionalStatus?: string;
}

export interface HISCWCRecord {
    id: string;
    institutionId: string;
    childId: string;
    childName: string;
    motherId?: string;
    motherName?: string;
    dob: string;
    gender: 'Male' | 'Female';
    birthWeightKg?: number;
    immunizations: HISImmunizationDose[];
    growthRecords: HISGrowthRecord[];
    developmentalMilestones?: { milestone: string; status: 'Achieved' | 'Pending' | 'Delayed'; ageAchieved?: string }[];
    nextClinicDate?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface HISNBUAdmission {
    id: string;
    institutionId: string;
    babyId: string;
    babyName: string;
    motherId?: string;
    motherName?: string;
    admissionDate: string;
    admissionReason?: string; // Prematurity, Low Birth Weight, Neonatal Sepsis, Jaundice / Hyperbilirubinemia, Birth Asphyxia
    birthWeightKg: number;
    currentWeightKg: number;
    gestationWeeks?: number;
    incubatorBay?: string;
    incubatorCribNumber?: string;
    phototherapyActive: boolean;
    cpapOxygenActive?: boolean;
    kmcCandidate?: boolean;
    reasonForAdmission?: string;
    feedingMode: 'EBM (Expressed Breast Milk)' | 'Nasogastric Tube' | 'Cup / Spoon' | 'Total Parenteral Nutrition (IV)' | string;
    apgar1Min?: number;
    apgar5Min?: number;
    dailyWeights: { date: string; weightKg: number; gainGrams?: number; temp?: number; feedMl?: number; feedingVolumeMl?: number; notes?: string }[];
    status: 'Admitted' | 'KMC' | 'Discharged' | 'Referred' | 'Active Inpatient';
    dischargeDate?: string;
    dischargedBy?: string;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SchoolAuthorizedDevice {
    id: string;
    institutionId: string;
    deviceName: string;
    deviceType: 'laptop' | 'desktop' | 'phone' | 'tablet' | 'printer' | 'cctv' | 'smart_tv' | 'other';
    macAddress: string;
    ipAddress?: string;
    ownerType: 'teacher' | 'staff' | 'student' | 'department' | 'infrastructure' | 'visitor';
    ownerId?: string;
    ownerName?: string;
    department?: string;
    bandwidthLimitMbps?: number;
    accessStatus: 'authorized' | 'suspended' | 'revoked' | 'pending';
    routerProfileId?: string;
    notes?: string;
    validUntil?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}

export interface SchoolRouterProfile {
    id: string;
    institutionId: string;
    routerName: string;
    model?: string;
    ipAddress?: string;
    location?: string;
    wifiSsid?: string;
    filterMode?: 'whitelist' | 'blacklist';
    notes?: string;
    metadata?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}

// ==========================================
// INSTITUTION & TEACHER E-WALLETS & FEES
// ==========================================

export interface InstitutionWallet {
    id: string;
    institutionId: string;
    currency: string;
    currentBalance: number;
    reservedBalance: number;
    lowFloatThreshold: number;
    autoTopupEnabled: boolean;
    isLocked: boolean;
    lockReason?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface TeacherWallet {
    id: string;
    teacherId: string;
    institutionId: string;
    currency: string;
    availableBalance: number;
    pendingBalance: number;
    totalWithdrawn: number;
    totalEarned: number;
    mpesaPhoneNumber?: string;
    isLocked: boolean;
    lockReason?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SuperAdminRevenueWallet {
    id: string;
    currency: string;
    totalFeesCollected: number;
    availableBalance: number;
    totalWithdrawn: number;
    createdAt?: string;
    updatedAt?: string;
}

export type ConvenienceFeeType = 'FIXED' | 'PERCENTAGE' | 'HYBRID' | 'FREE';
export type ConvenienceFeeBearer = 'TEACHER' | 'SCHOOL' | 'SPLIT';
export type ConvenienceFeeAppliesTo = 'TEACHER_WITHDRAWAL' | 'REMEDIAL_PAYOUT' | 'FLOAT_TOPUP' | 'ALL_PAYOUTS' | 'PHOTOGRAPHER_PAYOUT';

export interface ConvenienceFeeConfig {
    id: string;
    name: string;
    feeType: ConvenienceFeeType;
    fixedAmount: number;
    percentageRate: number;
    minFee: number;
    maxFee: number;
    feeBearer: ConvenienceFeeBearer;
    appliesTo: ConvenienceFeeAppliesTo;
    isActive: boolean;
    description?: string;
    createdAt?: string;
    updatedAt?: string;
}

export type WalletType = 'INSTITUTION' | 'TEACHER' | 'SUPER_ADMIN';
export type WalletTransactionCategory = 
    | 'FLOAT_TOPUP' 
    | 'EARNING_CREDIT' 
    | 'TEACHER_WITHDRAWAL' 
    | 'CONVENIENCE_FEE' 
    | 'INTERNAL_TRANSFER' 
    | 'REVERSAL' 
    | 'ADJUSTMENT';

export type WalletFlowType = 'CREDIT' | 'DEBIT';
export type WalletTransactionStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVERSED';

export interface WalletTransaction {
    id: string;
    institutionId?: string;
    walletType: WalletType;
    institutionWalletId?: string;
    teacherWalletId?: string;
    teacherId?: string;
    transactionCategory: WalletTransactionCategory;
    flowType: WalletFlowType;
    amount: number;
    convenienceFee: number;
    netAmount: number;
    balanceBefore: number;
    balanceAfter: number;
    currency: string;
    status: WalletTransactionStatus;
    externalReference?: string;
    paymentMethod: string;
    phoneNumber?: string;
    relatedPayoutId?: string;
    relatedSessionIds?: string[];
    metadata?: Record<string, any>;
    notes?: string;
    createdAt?: string;
}
// ============================================================================
// Open Event Photo Marketplace
// ============================================================================
export interface PhotoMarketplaceSettings {
    isEnabled: boolean;
    commissionPct: number;
    minWithdrawal: number;
    payoutHoldHours: number;
    downloadExpiryHours: number;
    maxDownloadsPerPhoto: number;
    watermarkText: string;
    requireIdVerification: boolean;
    storageQuotaGb?: number;
    retentionDays?: number;
    gracePeriodDays?: number;
    defaultPhotographerQuotaGb?: number;
    autoTierStorageEnabled?: boolean;
    lowSalesQuotaGb?: number;
    proSalesQuotaGb?: number;
    vipSalesQuotaGb?: number;
    lowSalesThresholdKes?: number;
    proSalesThresholdKes?: number;
    vipSalesThresholdKes?: number;
    smartHdCompression?: boolean;
    bookingCommissionPct?: number;
    printCommissionPct?: number;
    labCommissionPct?: number;
    updatedAt?: string;
}

export type PhotographerVerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface Photographer {
    id: string;
    userId: string;
    displayName: string;
    businessName?: string | null;
    phoneNumber: string;
    email?: string | null;
    mpesaPhoneNumber?: string | null;
    idNumber?: string | null;
    verificationStatus: PhotographerVerificationStatus;
    commissionOverridePct?: number | null;
    storageQuotaOverrideGb?: number | null;
    usedBytes?: number;
    effectiveQuotaGb?: number;
    storageTier?: string;
    sales30d?: number;
    availableBalance: number;
    pendingBalance: number;
    totalEarned: number;
    totalWithdrawn: number;
    studioSlug?: string | null;
    bio?: string | null;
    location?: string | null;
    logoUrl?: string | null;
    coverUrl?: string | null;
    letterheadUrl?: string | null;
    footerImageUrl?: string | null;
    footerNote?: string | null;
    accentColor?: string | null;
    instagramUrl?: string | null;
    portfolioPhotos?: Array<{ url: string; caption?: string; category?: string }>;
    printDeliveryFee?: number;
    includeFreeSoftCopyWithPrint?: boolean;
    createdAt?: string;
}

export type PhotoEventVisibility = 'public' | 'code' | 'private';
export type PhotoEventStatus = 'draft' | 'published' | 'closed' | 'taken_down';

export interface PhotoEvent {
    id: string;
    photographerId: string;
    title: string;
    eventType: string;
    description?: string | null;
    eventDate?: string | null;
    venue?: string | null;
    slug: string;
    visibility: PhotoEventVisibility;
    accessCode?: string | null;
    status: PhotoEventStatus;
    pricePerPhoto: number;
    bundleSize?: number | null;
    bundlePrice?: number | null;
    fullAlbumPrice?: number | null;
    commissionOverridePct?: number | null;
    coverPhotoUrl?: string | null;
    institutionId?: string | null;
    originalsDeleteAfter?: string | null;
    createdAt?: string;
}

export interface PhotoItem {
    id: string;
    eventId: string;
    photographerId: string;
    album?: string | null;
    caption?: string | null;
    previewUrl: string;
    thumbUrl?: string | null;
    originalPath: string;
    width?: number | null;
    height?: number | null;
    isHidden: boolean;
    createdAt?: string;
}

export type PhotoOrderStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type PhotoPricingMode = 'per_photo' | 'bundle' | 'full_album';
export type PhotoPrintCategory = 'print' | 'passport' | 'frame' | 'mount' | 'canvas' | 'album';
export type PhotoPrintFulfillmentStatus = 'pending_payment' | 'paid' | 'printing' | 'ready' | 'dispatched' | 'delivered' | 'completed';

export interface PhotoPrintProduct {
    id: string;
    photographerId: string;
    name: string;
    category: PhotoPrintCategory;
    sizeLabel: string;
    price: number;
    description?: string | null;
    isActive: boolean;
    sortOrder?: number;
    createdAt?: string;
}

export interface PhotoPrintOrderItem {
    id: string;
    orderId: string;
    photoId: string;
    productId?: string | null;
    productName: string;
    sizeLabel: string;
    category: PhotoPrintCategory;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    thumbUrl?: string | null;
    previewUrl?: string | null;
    caption?: string | null;
    album?: string | null;
}

export type PhotoLabJobStatus = 'submitted' | 'printing' | 'framing' | 'ready' | 'dispatched' | 'collected';

export interface PhotoPrintStudioRate {
    id: string;
    studioId: string;
    name: string;
    category: PhotoPrintCategory;
    sizeLabel: string;
    finish: string;
    wholesalePrice: number;
    turnaroundHours: number;
    isActive: boolean;
    sortOrder?: number;
}

export interface PhotoPrintStudio {
    id: string;
    userId: string;
    studioName: string;
    ownerName?: string | null;
    phoneNumber: string;
    mpesaPhoneNumber?: string | null;
    email?: string | null;
    town: string;
    address?: string | null;
    workingHours?: string | null;
    expressFee: number;
    deliveryFee: number;
    isVerified: boolean;
    isActive: boolean;
    availableBalance: number;
    totalEarned: number;
    totalWithdrawn?: number;
    rates?: PhotoPrintStudioRate[];
    createdAt?: string;
}

export interface PhotoPrintStudioWithdrawal {
    id: string;
    studioId: string;
    studioName?: string;
    studioTown?: string;
    grossAmount: number;
    transferFee: number;
    netAmount: number;
    mpesaPhoneNumber: string;
    status: PhotoWithdrawalStatus;
    providerReference?: string | null;
    failureReason?: string | null;
    requestedAt?: string;
    processedAt?: string | null;
}

export interface PhotoLabJobItem {
    id: string;
    jobId: string;
    photoId?: string | null;
    originalPath?: string | null;
    thumbUrl?: string | null;
    fileName?: string | null;
    rateId?: string | null;
    productName: string;
    sizeLabel: string;
    finish: string;
    frameColor?: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    notes?: string | null;
}

export interface PhotoLabJob {
    id: string;
    jobRef: string;
    studioId: string;
    studioName?: string | null;
    studioTown?: string | null;
    studioPhone?: string | null;
    photographerId: string;
    sourceOrderId?: string | null;
    photographerName?: string | null;
    photographerPhone?: string | null;
    urgency: 'standard' | 'express';
    fulfillmentMethod: 'pickup' | 'delivery';
    deliveryAddress?: string | null;
    notes?: string | null;
    subtotal: number;
    expressFee: number;
    deliveryFee: number;
    grossAmount: number;
    labCommissionPct: number;
    platformCommission: number;
    studioEarning: number;
    paymentMethod: 'wallet' | 'mpesa' | 'pay_on_pickup';
    paymentStatus: 'pending' | 'paid';
    status: PhotoLabJobStatus;
    items: PhotoLabJobItem[];
    createdAt?: string;
}

export interface PhotoOrder {
    id: string;
    orderRef: string;
    eventId: string;
    eventTitle?: string | null;
    photographerId: string;
    buyerPhone: string;
    buyerName?: string | null;
    pricingMode: PhotoPricingMode;
    photoCount: number;
    grossAmount: number;
    commissionPctApplied: number;
    platformCommission: number;
    photographerEarning: number;
    status: PhotoOrderStatus;
    mpesaReceipt?: string | null;
    paidAt?: string | null;
    orderKind?: 'soft_copy' | 'print' | 'mixed';
    softCopyAmount?: number;
    printAmount?: number;
    deliveryFee?: number;
    fulfillmentMethod?: 'digital' | 'pickup' | 'delivery';
    deliveryAddress?: string | null;
    fulfillmentStatus?: PhotoPrintFulfillmentStatus;
    fulfillmentNotes?: string | null;
    printItems?: PhotoPrintOrderItem[];
    createdAt?: string;
}

export type PhotoWithdrawalStatus = 'requested' | 'approved' | 'processing' | 'completed' | 'failed' | 'rejected';

export interface PhotoWithdrawal {
    id: string;
    photographerId: string;
    grossAmount: number;
    transferFee: number;
    netAmount: number;
    mpesaPhoneNumber: string;
    status: PhotoWithdrawalStatus;
    providerReference?: string | null;
    failureReason?: string | null;
    requestedAt?: string;
    processedAt?: string | null;
}

export interface PhotoServicePackage {
    id: string;
    photographerId: string;
    title: string;
    category: string;
    description?: string | null;
    price: number;
    depositPct: number;
    durationHours?: number | null;
    deliverables?: string | null;
    isActive: boolean;
    createdAt?: string;
}

export interface PhotoClient {
    id: string;
    photographerId: string;
    name: string;
    phoneNumber: string;
    email?: string | null;
    notes?: string | null;
    totalBilled?: number;
    totalPaid?: number;
    bookingsCount?: number;
    createdAt?: string;
}

export type PhotoBookingStatus = 'inquiry' | 'quoted' | 'deposit_paid' | 'confirmed' | 'shot' | 'editing' | 'delivered' | 'cancelled';

export interface PhotoBooking {
    id: string;
    bookingRef: string;
    photographerId: string;
    clientId?: string | null;
    packageId?: string | null;
    clientName: string;
    clientPhone: string;
    clientEmail?: string | null;
    eventTitle: string;
    eventType: string;
    eventDate?: string | null;
    venue?: string | null;
    totalAmount: number;
    depositRequired: number;
    amountPaid: number;
    balanceDue: number;
    bookingCommissionPct: number;
    status: PhotoBookingStatus;
    notes?: string | null;
    createdAt?: string;
}

export interface PhotoMcPackage {
    id: string;
    mcId: string;
    title: string;
    eventType: string;
    durationHours?: number | null;
    price: number;
    depositPct: number;
    deliverables?: string | null;
    isActive: boolean;
    sortOrder?: number;
}

export interface PhotoMcProfile {
    id: string;
    userId: string;
    stageName: string;
    fullName?: string | null;
    phoneNumber: string;
    mpesaPhoneNumber?: string | null;
    email?: string | null;
    town: string;
    county?: string | null;
    languages: string[];
    categories: string[];
    bio?: string | null;
    reelUrl?: string | null;
    avatarUrl?: string | null;
    referralCode: string;
    isVerified: boolean;
    isActive: boolean;
    ratingAvg: number;
    ratingCount: number;
    availableBalance: number;
    totalEarned: number;
    totalWithdrawn?: number;
    packages?: PhotoMcPackage[];
    createdAt?: string;
}

export interface PhotoMcEarningRow {
    id: string;
    orderRef: string;
    eventId?: string | null;
    eventTitle?: string | null;
    buyerName?: string | null;
    grossAmount: number;
    mcCommissionAmount: number;
    referralCode?: string | null;
    status: string;
    paidAt?: string | null;
    createdAt?: string;
}

export interface PhotoMcWithdrawal {
    id: string;
    mcId: string;
    grossAmount: number;
    transferFee: number;
    netAmount: number;
    mpesaPhoneNumber: string;
    status: PhotoWithdrawalStatus;
    providerReference?: string | null;
    failureReason?: string | null;
    requestedAt?: string;
    processedAt?: string | null;
}
