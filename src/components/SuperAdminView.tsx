
import React, { useState, useMemo, useEffect, useCallback, lazy, Suspense } from 'react';
import { isSuperAdminUser } from '../types';
import type {
    Institution, User, Subject, Department, CompanyDetails, MpesaTransaction,
    Receipt, InvoiceItem, ActivityLog, Course, ExtensionRequest, Semester, DisciplineIncident,
    SmsConfig, AllocationRequest, LetterheadConfig, Priority, Unavailability,
    UserUpdateData, MpesaConfig, SubscriptionConfig, EmailConfig, TransactionStatus,
    StudentBillingCycle, StandaloneEmployeeBillingCycle, EducationModuleRateConfig,
    Room, Building, AcademicLevel, TimetableSettings, ExamTimetableSettings, RequestStatus, AcademicYear, TimetableEntry, Conflict, TimeOffRequest, TimeOffRequestStatus, EnrollmentRequest, AbsenceRequest, LecturerContract, FeedbackSubmission, LessonRating, LeaveOutRequest,
    Invoice, VoteHead, FeeStructure, FinancialPeriod, UserTask, BiometricConfig, StudentAbsenceRequest, StudentAbsenceRequestStatus, SecurityAlert, Visitor, Requisition, StudentAttendance, Assessment, AssessmentMark, ExamTimetableEntry, Role,
    Assignment, Submission, County, CommissionWithdrawalRequest, ShowcaseItem,
    CoopFarmer, CoopCollection, CoopRider, CoopAgrovetInventory, CoopAgrovetSales,
    SaccoAccount, SaccoTransaction, CoopMonthlyPayout, CoopExpense, CoopIncome,
    RetailStore, RetailInventoryItem, Supplier, RetailExpense, TransportVehicle,
    TransportOnboarding, VehicleLog, AppNotification,
    LawAgreement, LawAgreementTemplate, LawClient, LawMatter, LawDocument, LawTimeEntry, LawInvoice, LawTrustTransaction,
    DSInstructor, DSVehicle, DSStudent, DSLesson, DSSkillMastery, DSSettings,
    CarListing, TestDriveBooking, CarAppraisal, CarInvoice, CarPayment, SchoolRegistry, MarketingProspect, BankTransaction,
    PoliticalParty, Constituency, Ward, FtpConfig, GoogleDriveConfig, ICDCode, KcbConfig, CoopB2bConfig, NcbaConfig
} from '../types';
import { TransactionsManager } from './TransactionsManager';
import { DatabaseSettings } from './DatabaseSettings';
import { ActivityLogView } from './ActivityLogView';
import { UserManager } from './UserManager';
import { InteractionsManager } from './InteractionsManager';
import { EducationModulePricingEditor } from './common/EducationModulePricingEditor';
import { STUDENT_BILLING_CYCLE_OPTIONS, HR_PAYROLL_BILLING_CYCLE_OPTIONS } from '../utils/educationBilling';
import { SubjectManager } from './SubjectManager';
import { CourseManager } from './CourseManager';
import { DepartmentManager } from './DepartmentManager';
import { BuildingManager } from './BuildingManager';
import { SettingsManager } from './SettingsManager';
import { SuperAdminWhatsAppSettings } from './common/SuperAdminWhatsAppSettings';
import { CampaignSponsorshipManager } from './Political/CampaignSponsorshipManager';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { ChatBubbleBottomCenterTextIcon } from './icons/ChatBubbleBottomCenterTextIcon';
import { KcbIcon } from './icons/KcbIcon';
import { CoopIcon } from './icons/CoopIcon';
import { EquityIcon } from './icons/EquityIcon';
import { ImBankIcon } from './icons/ImBankIcon';
import { NcbaIcon } from './icons/NcbaIcon';
import { ChatBubbleLeftRightIcon } from './icons/ChatBubbleLeftRightIcon';
import { ClipboardListIcon } from './icons/ClipboardListIcon';
import { ChartPieIcon } from './icons/ChartPieIcon';
import { BuildingOfficeIcon } from './icons/BuildingOfficeIcon';
import { UserGroupIcon } from './icons/UserGroupIcon';
import { RectangleStackIcon } from './icons/RectangleStackIcon';
import { Cog8ToothIcon } from './icons/Cog8ToothIcon';
import { CheckIcon } from './icons/CheckIcon';
import { ShieldIcon } from './icons/ShieldIcon';
import { ShieldCheckIcon } from './icons/ShieldCheckIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { MagnifyingGlassIcon } from './icons/MagnifyingGlassIcon';
import { isSchoolInstitution, formatRoleDisplayName, isDSInstitution } from '../utils/roleUtils';
import { ArrowPathIcon } from './icons/ArrowPathIcon';
import { ClockIcon } from './icons/ClockIcon';
import { CreditCardIcon } from './icons/CreditCardIcon';
import { InformationCircleIcon } from './icons/InformationCircleIcon';
import { XIcon } from './icons/XIcon';
import { ArchiveBoxIcon } from './icons/ArchiveBoxIcon';
import { PrinterIcon } from './icons/PrinterIcon';
import { ArrowUpTrayIcon } from './icons/ArrowUpTrayIcon';
import { EyeIcon } from './icons/EyeIcon';
import { DocumentArrowDownIcon } from './icons/DocumentArrowDownIcon';
import { CommandLineIcon } from './icons/CommandLineIcon';
import { StudentSubscriptionPlanManager } from './common/StudentSubscriptionPlanManager';
import { SuperAdminPocketMoneyManager } from './SuperAdminPocketMoneyManager';
import { SuperAdminRenewalAutomationPanel } from './SuperAdminRenewalAutomationPanel';
import { ScanToPayQrModal } from './common/ScanToPayQrModal';
import { TransactionOtpModal, type TransactionOtpRequest } from './common/TransactionOtpModal';
import { QrCodeIcon } from './icons/QrCodeIcon';
import { MpesaIcon } from './icons/MpesaIcon';
import { CurrencyIcon } from './icons/CurrencyIcon';
import { PaperAirplaneIcon } from './icons/PaperAirplaneIcon';
import { LockClosedIcon } from './icons/LockClosedIcon';
import { EnvelopeIcon } from './icons/EnvelopeIcon';
import { FingerPrintIcon } from './icons/FingerPrintIcon';
import { SuperAdminDahuaManager } from './superadmin/SuperAdminDahuaManager';
import { AcademicCapIcon } from './icons/AcademicCapIcon';
import { MapPinIcon } from './icons/MapPinIcon';
import { BookOpenIcon } from './icons/BookOpenIcon';
import { UserIcon } from './icons/UserIcon';
import { ChartBarIcon } from './icons/ChartBarIcon';
import { ExclamationTriangleIcon } from './icons/ExclamationTriangleIcon';
import { BeakerIcon } from './icons/BeakerIcon';
import { PlusIcon } from './icons/PlusIcon';
import { BedIcon } from './icons/BedIcon';
import { ArrowRightOnRectangleIcon } from './icons/ArrowRightOnRectangleIcon';
import { ChevronRightIcon } from './icons/ChevronRightIcon';
import { ArrowRightIcon } from './icons/ArrowRightIcon';
import { HomeIcon } from './icons/HomeIcon';
import { TruckIcon } from './icons/TruckIcon';
import { ShoppingCartIcon } from './icons/ShoppingCartIcon';
import { BanknotesIcon } from './icons/BanknotesIcon';
import { ArrowTrendingUpIcon } from './icons/ArrowTrendingUpIcon';
import { CalendarDaysIcon as CalendarIcon } from './icons/CalendarDaysIcon';
import { GlobeAltIcon } from './icons/GlobeAltIcon';
import { CrossIcon } from './icons/CrossIcon';
import { MegaphoneIcon } from './icons/MegaphoneIcon';
import { PalmTreeIcon as Palmtree } from './icons/PalmTreeIcon';
import { ZapIcon } from './icons/ZapIcon';
import { CommunicationsManager } from './CommunicationsManager';
import { EditInstitutionModal } from './EditInstitutionModal';
import { DeleteTenantModal } from './superadmin/DeleteTenantModal';
import { TrashIcon } from './icons/TrashIcon';
import { StampCustomizerModal } from './common/StampCustomizerModal';
import { KenyanOfficialStamp } from './common/KenyanOfficialStamp';
import { apiService } from '../services/apiService';
import { useToast } from '../services/ToastContext';
import { generateFullSqlScript } from '../utils/sqlGenerator';
import { collectAndDownloadFullSqlBackup, FullSqlBackupProgress, FullSqlBackupResult, executeSafeBlobDownload } from '../utils/tenantSqlBackup';
import { FullSqlImportModal } from './superadmin/FullSqlImportModal';
import { BrandedPaper } from './BrandedPaper';
import { AcademicYearManager } from './AcademicYearManager';
import { SuperAdminReports } from './SuperAdminReports';
import { SuperAdminExpenseManager } from './SuperAdminExpenseManager';

import { INITIAL_TIMETABLE_SETTINGS, INITIAL_EXAM_TIMETABLE_SETTINGS } from '../constants';
import { WallPosterView } from './WallPosterView';
import { TenantInvoiceManager } from './TenantInvoiceManager';
import { CorporateInvoicingManager } from './Invoicing/CorporateInvoicingManager';
import { DirectAssignModal } from './DirectAssignModal';
import { ProfileModal } from './ProfileModal';
import { PublicAppointmentView } from './PublicAppointmentView';
import { GuestFeedbackView } from './GuestFeedbackView';
import { ChatBot } from './ChatBot';
import { SuspendedAccountView } from './SuspendedAccountView';
import { MandatoryUpdateView } from './MandatoryUpdateView';
import { PortalLinksManager } from './PortalLinksManager';
import { TimetableWizard } from './TimetableWizard';
import { SmartPoliticalImporterModal } from './SmartPoliticalImporterModal';
import { SmartMedicalImporterModal } from './SmartMedicalImporterModal';
import { ParentView } from './ParentView';
import { LeadScoutManager } from './LeadScoutManager';
import { analyzePoliticalRegistrySpreadsheet } from '../services/geminiService';
import * as XLSX from 'xlsx';
import { CountyManager } from './CountyManager';
import { PropertyMarketplaceView } from './PropertyMarketplaceView';
import { ExternalModuleView } from './ExternalModuleView';
import { SchoolRegistryManager } from './superadmin/SchoolRegistryManager';
import { PoliticalMetadataManager } from './superadmin/PoliticalMetadataManager';
import { MedicalRegistryManager } from './superadmin/MedicalRegistryManager';
import { GroupedInstitutionsManager } from './superadmin/GroupedInstitutionsManager';
import { AddCarListingModal } from './modals/AddCarListingModal';
import { CreateCarInvoiceModal } from './modals/CreateCarInvoiceModal';
import { RecordCarPaymentModal } from './modals/RecordCarPaymentModal';
import { AutomotiveManager } from './automotive/AutomotiveManager';
import { PdfPreviewModal } from './PdfPreviewModal';
import * as pdfService from '../services/pdfService';
const DisciplineManager = React.lazy(() => import('./Academics/DisciplineManager').then(m => ({ default: m.DisciplineManager })));
const ExamInsights = React.lazy(() => import('./Academics/ExamInsights').then(m => ({ default: m.ExamInsights })));
const AcademicReportsHub = React.lazy(() => import('./Academics/AcademicReportsHub').then(m => ({ default: m.AcademicReportsHub })));

import { MarketingLandingPage } from './public/MarketingLandingPage';
import { DemoRequestManager } from './DemoRequestManager';
import { DemoRequest } from '../types';
import { CarIcon } from './icons/CarIcon';
import { VehicleMarketplaceView } from './VehicleMarketplaceView';


// Lazy-load major views to break circular dependencies and reduce initial chunk size
const AdminView = React.lazy(() => import('./AdminView').then(m => ({ default: m.AdminView })));
const LecturerView = React.lazy(() => import('./LecturerView').then(m => ({ default: m.LecturerView })));
const StudentView = React.lazy(() => import('./StudentView').then(m => ({ default: m.StudentView })));
const AcademicsOfficerView = React.lazy(() => import('./AcademicsOfficerView').then(m => ({ default: m.AcademicsOfficerView })));
const LoginView = React.lazy(() => import('./LoginView').then(m => ({ default: m.LoginView })));
const HospitalityMarketplace = React.lazy(() => import('./hospitality/HospitalityMarketplace').then(m => ({ default: m.HospitalityMarketplace })));
const CarShowroomDashboard = React.lazy(() => import('./automotive/CarShowroomDashboard').then(m => ({ default: m.CarShowroomDashboard })));
const CarSalesLedger = React.lazy(() => import('./automotive/CarSalesLedger').then(m => ({ default: m.CarSalesLedger })));
const BankFeedsManager = React.lazy(() => import('./automotive/BankFeedsManager').then(m => ({ default: m.BankFeedsManager })));

import { 
    Compass, 
    Hotel, 
    Filter,
    History,
    Database,
    Zap,
    Activity,
    Camera
} from 'lucide-react';
import { SystemLatencyMonitor } from './telemetry/SystemLatencyMonitor';
const SuperAdminAdoptionMonitor = React.lazy(() => import('./superadmin/SuperAdminAdoptionMonitor').then(m => ({ default: m.SuperAdminAdoptionMonitor })));
const PhotoMarketplaceSettingsPanel = React.lazy(() => import('./superadmin/PhotoMarketplaceSettingsPanel').then(m => ({ default: m.PhotoMarketplaceSettingsPanel })));
const SuperAdminTreasuryPanel = React.lazy(() => import('./superadmin/SuperAdminTreasuryPanel').then(m => ({ default: m.SuperAdminTreasuryPanel })));

export interface SuperAdminViewProps {
    institutions: Institution[];
    counties: County[];
    users: User[];
    requests: AllocationRequest[];
    allocations: AllocationRequest[];
    departments: Department[];
    subjects: Subject[];
    courses: Course[];
    rooms?: Room[];
    buildings?: Building[];
    academicLevels?: AcademicLevel[];
    academicYears?: AcademicYear[];
    semesters?: Semester[];
    activeAcademicYear?: AcademicYear | null;
    activeSemester?: Semester | null;
    timetableSettings?: TimetableSettings;
    examTimetableSettings?: ExamTimetableSettings;
    logoUrl?: string | null;
    footerImageUrl?: string | null;
    themeColor?: string;
    companyDetails: CompanyDetails;
    activityLog: ActivityLog[];
    transactions: MpesaTransaction[];
    receipts: Receipt[];
    invoices: Invoice[];
    extensionRequests?: ExtensionRequest[];
    voteHeads?: VoteHead[];
    feeStructures?: FeeStructure[];
    financialPeriods?: FinancialPeriod[];
    userTasks?: UserTask[];
    generatedTimetable?: TimetableEntry[];
    allTimetableEntries?: TimetableEntry[];
    finalTimetableUrl?: string | null;
    letterheadConfig?: LetterheadConfig;
    smsConfig?: SmsConfig;
    emailConfig?: EmailConfig;
    timetableConflicts?: Conflict[];
    currentInstitution?: Institution | null;
    onRefreshData?: () => Promise<void>;
    currentUser: User;
    activityLogLimit?: number;
    setActivityLogLimit?: React.Dispatch<React.SetStateAction<number>>;
    transactionLimit: number;
    setTransactionLimit: React.Dispatch<React.SetStateAction<number>>;
    receiptLimit: number;
    setReceiptLimit: React.Dispatch<React.SetStateAction<number>>;
    notificationLimit?: number;
    setNotificationLimit?: React.Dispatch<React.SetStateAction<number>>;

    onAddUser?: (userData: any) => Promise<void>;
    onEditUser: (id: string, data: any) => Promise<void>;
    onDeleteUser: (id: string) => Promise<void>;
    onImportUsers: (imported: any[]) => Promise<void>;
    onImportStudents: (imported: any[]) => Promise<void>;
    onAddDepartment?: (name: string) => Promise<void> | void;
    onUpdateDepartment?: (id: string, name: string) => void;
    onDeleteDepartment?: (id: string) => void;
    onImportDepartments?: (departments: any[]) => Promise<void>;
    onAddSubject?: (data: any, initialCourseLevelIds?: string[]) => void;
    onUpdateSubject?: (id: string, data: any) => void;
    onDeleteSubject?: (id: string) => void;
    onEditSubject?: (subject: Subject) => void;
    onAddRoom?: (data: any) => void;
    onUpdateRoom?: (id: string, data: any) => void;
    onDeleteRoom?: (id: string) => void;
    onAddCourse?: (data: any) => void;
    onImportCourses?: (data: any[]) => Promise<void>;
    onUpdateCourse?: (id: string, data: any) => void;
    onDeleteCourse?: (id: string) => void;
    onAddAcademicLevel?: (name: string) => void;
    onUpdateAcademicLevel?: (id: string, name: string) => void;
    onDeleteAcademicLevel?: (id: string) => void;
    onAddAcademicYear?: (data: any) => void;
    onUpdateAcademicYear?: (id: string, data: any) => Promise<void>;
    onDeleteAcademicYear?: (id: string) => void;
    onAddSemester?: (data: any) => void;
    onUpdateSemester?: (id: string, data: any) => Promise<void>;
    onDeleteSemester?: (id: string) => void;
    onUpdateRequestStatus?: (id: string, status: RequestStatus) => Promise<void>;
    onBulkUpdateRequestStatus?: (status: RequestStatus, deptId?: string) => Promise<void>;
    onDirectAssign?: (lid: string, sids: string[], p: Priority, j: string, c: any) => void;
    onTimetableGenerated: (entries: any[], ay: string, sem: string) => Promise<void>;
    onExamTimetableGenerated: (entries: any[], ay: string, sem: string) => Promise<void>;
    onSaveTimetableSettings?: (settings: TimetableSettings) => void;
    onSaveExamTimetableSettings?: (settings: ExamTimetableSettings) => void;
    onUpdateLogo?: (logo: string | null) => void;
    onUpdateThemeColor?: (color: string) => void;
    onUpdateInstitution?: (id: string, data: any) => Promise<void>;
    onUpdateConstituency?: (id: string, data: any) => Promise<void>;
    onToggleConstituencyStatus?: (id: string) => Promise<void>;
    onAddTask?: (data: any) => Promise<void>;
    onUpdateTask?: (id: string, complete: boolean) => Promise<void>;
    onDeleteTask?: (id: string) => Promise<void>;
    onLogAction?: (action: string) => Promise<void>;
    onGenerateDemoData?: () => void;
    onClearDemoData?: () => void;
    isGeneratingDemoData?: boolean;
    demoDataGenerationProgress?: number;
    demoDataGenerationMessage?: string;
    onSendBulkCredentials?: (users: User[], method: 'email' | 'sms') => Promise<{ success_count: number; fail_count: number }>;
    onSendSms?: (recipient: string | string[], message: string, config?: SmsConfig, units?: number, institutionId?: string) => Promise<{ success: boolean; message: string; }>;
    onSaveSmsConfig?: (config: SmsConfig) => void;
    onUpdateRequest: (requestId: string, data: Partial<Omit<AllocationRequest, 'id'>>) => void;
    onWithdrawRequest: (id: string) => Promise<void>;
    onAddUnavailability?: (userId: string, u: Omit<Unavailability, 'id' | 'status'>) => void;
    onUpdateUnavailability?: (userId: string, id: string, data: any) => void;
    onDeleteUnavailability?: (userId: string, id: string) => void;
    onManageUnavailability?: (user: User) => void;
    onAddParent?: (studentId: string, parentData: { name: string, email: string, phone: string }) => Promise<{ success: boolean, message: string, credentials?: { email: string, password: string } }>;
    onDeleteParent?: (studentId: string, parentId: string) => void;
    onAddCoopAgrovetInventory?: (data: Partial<CoopAgrovetInventory>) => Promise<void>;
    onAddCoopAgrovetSale?: (data: Partial<CoopAgrovetSales>) => Promise<void>;
    getLecturerById?: (id: string) => User | undefined;
    getSubjectById?: (id: string) => Subject | undefined;
    getRoomById?: (id: string) => Room | undefined;
    onPublishTimetable?: (fileUrl: string) => void;
    onRemovePublishedTimetable?: () => void;
    onSendTestEmail?: (recipient: string) => Promise<{ success: boolean; message: string; }>;
    onSaveEmailConfig?: (config: EmailConfig) => void;
    onSaveLetterheadConfig?: (config: LetterheadConfig) => void;
    onUpdateFooterImage?: (footerUrl: string | null) => void;
    onImportRooms?: (rooms: Omit<Room, 'id' | 'institutionId'>[]) => void;
    onImportSubjectsAndAssociate?: (subjects: (Omit<Subject, 'id' | 'institutionId'> & { targetCourseLevelId?: string })[]) => Promise<void>;
    onAssociateSubjectToCourseLevel?: (subjectId: string, courseLevelId: string) => void;
    onDisassociateSubjectFromCourseLevel?: (subjectId: string, courseLevelId: string) => void;
    onAddTransaction?: (data: Omit<MpesaTransaction, 'id' | 'transactionId' | 'timestamp' | 'status'>, items: InvoiceItem[]) => Promise<TransactionStatus>;
    onAddExtensionRequest?: (reason: string) => void;
    onUpdateExtensionRequestStatus?: (requestId: string, status: 'approved' | 'rejected', extensionDays?: number) => void;
    onSaveBiometricConfig?: (config: BiometricConfig) => void;
    onUpdateVoteHeads?: (heads: VoteHead[]) => void;
    onUpdateFeeStructures?: (structures: FeeStructure[]) => void;
    onUpdateFinancialPeriods?: (periods: FinancialPeriod[]) => void;
    onAddCounty?: (data: Omit<County, 'id' | 'createdAt'>) => void;
    onUpdateCounty?: (id: string, data: Partial<County>) => void;
    onDeleteCounty?: (id: string) => void;
    onAddBuildings?: (buildings: Omit<Building, 'id' | 'institutionId'>[]) => Promise<void>;

    onAddBuilding?: (name: string) => Promise<boolean>;
    onUpdateBuilding?: (id: string, data: any) => void;
    onDeleteBuilding?: (id: string) => void;
    notifications: AppNotification[];
    timeOffRequests?: TimeOffRequest[];
    onAddTimeOffRequest?: (data: Partial<TimeOffRequest>) => Promise<void>;
    onUpdateTimeOffRequestStatus?: (id: string, status: TimeOffRequestStatus) => Promise<void>;
    enrollmentRequests?: EnrollmentRequest[];
    absenceRequests?: AbsenceRequest[];
    studentAbsenceRequests?: StudentAbsenceRequest[];
    carListings?: CarListing[];
    carTestDrives?: TestDriveBooking[];
    carAppraisals?: CarAppraisal[];
    carInvoices?: CarInvoice[];
    carPayments?: CarPayment[];
    carBankTransactions?: BankTransaction[];
    onAddCarListing?: (data: Partial<CarListing>) => Promise<void>;
    onUpdateCarTestDriveStatus?: (id: string, status: any) => Promise<void>;
    onAddCarAppraisal?: (data: Partial<CarAppraisal>) => Promise<void>;
    onAddCarInvoice?: (data: Partial<CarInvoice>) => Promise<void>;
    onAddCarPayment?: (data: Partial<CarPayment>) => Promise<void>;
    onDeleteCarInvoice?: (invoiceId: string) => Promise<void>;
    onDeleteCarPayment?: (paymentId: string) => Promise<void>;
    onReconcileBankTransaction?: (transactionId: string, invoiceId: string) => Promise<void>;
    onFetchBankFeeds?: () => Promise<void>;

    onUpdateEnrollmentRequest?: (id: string, status: 'approved' | 'rejected') => void;
    onUpdateAbsenceRequest?: (id: string, status: 'approved' | 'rejected') => void;
    onUpdateStudentAbsenceRequestStatus?: (id: string, status: StudentAbsenceRequestStatus) => void;
    isTimetableGenerating: boolean;
    timetableGenerationProgress: number;
    timetableGenerationMessage: string;
    timetableGenerationEta: number | null;
    onSetIsTimetableGenerating?: (v: boolean) => void;
    onSetTimetableGenerationProgress?: (v: number) => void;
    onSetTimetableGenerationMessage?: (v: string) => void;
    onSetTimetableGenerationEta?: (v: number | null) => void;
    onAddSecurityAlert?: (data: any) => void;
    onSetSettingsTab?: (v: string) => void;
    onSetSettingsSubTab?: (v: string) => void;
    onResolveSecurityAlert?: (id: string) => void;
    securityAlerts?: SecurityAlert[];
    visitors?: Visitor[];
    requisitions?: Requisition[];
    onApproveRequisition?: (id: string, status: any) => void;
    studentAttendances?: StudentAttendance[];
    studentCheckIns?: Record<string, string>;
    lessonRatings?: LessonRating[];
    feedbackSubmissions?: FeedbackSubmission[];
    onUpdateFeedbackStatus?: (id: string, status: string) => void;
    courseSizes?: Map<string, number>;
    assessments?: Assessment[];
    assessmentMarks?: AssessmentMark[];
    onAddAssessment?: (data: any) => void;
    onDeleteAssessment?: (id: string) => void;
    onUpdateAssessmentStatus?: (id: string, status: string) => void;
    onSaveAssessmentMarks?: (id: string, data: any) => void;
    contracts?: LecturerContract[];
    examTimetable?: ExamTimetableEntry[];
    onSwitchPerspective?: (role: Role) => void;
    onWithdrawRequestStatus?: (id: string) => Promise<void>;
    onManualInvoice?: (institutionId: string, items: InvoiceItem[], totalAmount: number, dueDate: string, isQuote?: boolean, issueDate?: string) => void;
    onUpdateInvoiceStatus?: (invoiceId: string, status: string) => Promise<void>;
    onUpdateInvoice?: (invoiceId: string, updates: Partial<Invoice>) => Promise<void>;
    onUpdateCompanyDetails?: (data: Partial<CompanyDetails>) => Promise<void>;
    onAddInstitution?: (data: Omit<Institution, 'id'>) => Promise<void>;
    onDeleteInstitution?: (institutionId: string) => void;
    onToggleInstitutionStatus?: (institutionId: string) => void;
    onLoginAsAdmin?: (institutionId: string, initialRole?: Role | null) => void;
    onAccessAlumnaPortal: (school: SchoolRegistry) => void;
    schoolRegistry?: SchoolRegistry[];
    onGenerateReceipt?: (transaction: MpesaTransaction) => void;

    // New Props
    assignments?: Assignment[];
    submissions?: Submission[];
    onAddAssignment?: (data: Omit<Assignment, 'id' | 'institutionId' | 'createdAt'>) => void;
    onDeleteAssignment?: (id: string) => void;
    onUpdateSubmission?: (id: string, data: Partial<Submission>) => void;
    coopFarmers?: CoopFarmer[];
    coopCollections?: CoopCollection[];
    coopRiders?: CoopRider[];
    coopAgrovetInventory?: CoopAgrovetInventory[];
    coopAgrovetSales?: CoopAgrovetSales[];
    saccoAccounts?: SaccoAccount[];
    saccoTransactions?: SaccoTransaction[];
    coopPayouts?: CoopMonthlyPayout[];
    coopExpenses?: CoopExpense[];
    coopIncome?: CoopIncome[];
    retailStores?: RetailStore[];
    inventory?: RetailInventoryItem[];
    suppliers?: Supplier[];
    retailExpenses?: RetailExpense[];
    vehicles?: TransportVehicle[];
    transportOnboarding?: TransportOnboarding[];
    vehicleLogs?: VehicleLog[];
    onAddFarmer?: (data: any) => Promise<void>;
    onUpdateFarmer?: (id: string, data: any) => Promise<void>;
    onImportFarmers?: (data: any[]) => Promise<void>;
    onLogCollection?: (data: any) => Promise<void>;
    onImportCollections?: (data: any[]) => Promise<void>;
    onBulkConfirmCollections?: (riderId: string, collections: any[]) => Promise<void>;
    onAddRider?: (data: any) => Promise<void>;
    onConfirmCollection?: (id: string, qty: number) => Promise<void>;
    onApproveCollection?: (id: string, status: 'approved' | 'rejected') => Promise<void>;
    onAddCoopExpense?: (data: Partial<CoopExpense>) => Promise<void>;
    onAddCoopIncome?: (data: Partial<CoopIncome>) => Promise<void>;
    onInitiatePayouts?: (data: any) => Promise<void>;
    onApprovePayouts?: (payoutIds: string[]) => Promise<void>;
    onDisbursePayouts?: (payoutIds: string[]) => Promise<void>;
    onAddPayouts?: (payouts: any[]) => Promise<void>;
    onAddVehicle?: (vehicle: Omit<TransportVehicle, 'id'>) => Promise<void>;
    onUpdateVehicle?: (id: string, updates: Partial<TransportVehicle>) => Promise<void>;
    onDeleteVehicle?: (id: string) => Promise<void>;
    onLogGateAction?: (vehicleId: string, eventType: 'entry' | 'exit', notes?: string) => Promise<void>;
    onOnboardStudent?: (studentId: string, vehicleId: string, direction: 'to_school' | 'from_school', lat?: number, lng?: number) => Promise<void>;
    onOffboardStudent?: (recordId: string, lat?: number, lng?: number) => Promise<void>;
    onConfirmReceipt?: (recordId: string) => Promise<void>;
    onAddRetailExpense?: (expense: Omit<RetailExpense, 'id' | 'institutionId' | 'date' | 'recordedById'>) => Promise<void>;
    onAddRequisition?: (req: Omit<Requisition, 'id' | 'status' | 'requestedDate' | 'institutionId'>) => Promise<void>;
    onUpdateRequisition?: (reqId: string, data: Partial<Requisition>) => Promise<void>;
    onActivateModuleTrial?: (moduleId: string) => Promise<void>;
    isImpersonating?: boolean;
    leaveOutRequests?: LeaveOutRequest[];
    demoRequests: DemoRequest[];
    onUpdateDemoStatus: (id: string, status: DemoRequest['status']) => Promise<void>;
    lawAgreementTemplates: LawAgreementTemplate[];
    lawAgreements: LawAgreement[];
    lawClients: LawClient[];
    lawMatters: LawMatter[];
    lawDocuments: LawDocument[];
    lawTimeEntries: LawTimeEntry[];
    lawInvoices: LawInvoice[];
    lawTrustTransactions: LawTrustTransaction[];
    onAddLawClient: (data: any) => Promise<void>;
    onAddLawMatter: (data: any) => Promise<void>;
    onAddLawTimeEntry: (data: any) => Promise<void>;
    onAddLawTrustTransaction: (data: any) => Promise<void>;
    onAddLawInvoice: (data: any) => Promise<void>;
    onUpdateLawMatter: (id: string, data: any) => Promise<void>;
    onAddLawAgreementTemplate: (data: any) => Promise<void>;
    onGenerateLawAgreement: (data: any) => Promise<void>;
    onApproveLawAgreement: (id: string, notes: string) => Promise<void>;
    dsInstructors: DSInstructor[];
    dsVehicles: DSVehicle[];
    dsStudents: DSStudent[];
    dsLessons: DSLesson[];
    dsMastery: DSSkillMastery[];
    dsSettings?: DSSettings | null;
    onAddDSInstructor: (data: any) => Promise<void>;
    onAddDSVehicle: (data: any) => Promise<void>;
    onAddDSStudent: (data: any) => Promise<void>;
    onAddDSLesson: (data: any) => Promise<void>;
    onAddDSMastery: (data: any) => Promise<void>;
    onUpdateDSSettings: (data: any) => Promise<void>;
    incidents?: DisciplineIncident[];
    onAddIncident?: (data: any) => Promise<void>;
    onRunAlumniMigration?: () => Promise<void>;
}



export const SuperAdminView: React.FC<SuperAdminViewProps> = (props: SuperAdminViewProps) => {
    // Fixed: Defensive empty arrays to handle potentially undefined prop data
    const {
        institutions = [],
        counties = [],
        users = [],
        subjects = [],
        departments = [],
        courses = [],
        companyDetails,
        onDeleteInstitution,
        onToggleInstitutionStatus,
        onUpdateInstitution,
        onLoginAsAdmin,
        onAccessAlumnaPortal,
        schoolRegistry: propSchoolRegistry,
        onSendSms,
        currentUser,
        onRefreshData,
        onImportUsers,
        onImportStudents,
        onEditUser,
        onDeleteUser,
        activityLog = [],
        semesters = [],
        logoUrl,
        transactions = [],
        receipts = [],
        onGenerateReceipt,
        invoices = [],
        extensionRequests = [],
        voteHeads = [],
        feeStructures = [],
        financialPeriods = [],
        userTasks = [],
        generatedTimetable = [],
        allTimetableEntries = [],
        letterheadConfig,
        smsConfig,
        emailConfig,
        timetableConflicts = [],
        currentInstitution,
        timetableSettings,
        examTimetableSettings,
        rooms = [],
        allocations = [],
        requests = [],
        activeAcademicYear,
        activeSemester,
        assignments = [],
        submissions = [],
        assessments = [],
        assessmentMarks = [],
        feedbackSubmissions = [],
        lessonRatings = [],
        studentAbsenceRequests = [],
        enrollmentRequests = [],
        courseSizes = new Map(),
        timeOffRequests = [],
        contracts = [],
        securityAlerts = [],
        visitors = [],
        requisitions = [],
        studentAttendances = [],
        studentCheckIns = {},
        academicYears = [],
        academicLevels = [],
        buildings = [],
        finalTimetableUrl,
        examTimetable = [],
        themeColor,
        footerImageUrl,
        onAddCounty,
        onUpdateCounty,
        onDeleteCounty,
        demoRequests = [],
        onUpdateDemoStatus,
        lawAgreementTemplates = [],
        lawAgreements = [],
        lawClients = [],
        lawMatters = [],
        lawDocuments = [],
        lawTimeEntries = [],
        lawInvoices = [],
        lawTrustTransactions = [],
        onAddLawClient,
        onAddLawMatter,
        onAddLawTimeEntry,
        onAddLawTrustTransaction,
        onAddLawInvoice,
        onUpdateLawMatter,
        onAddLawAgreementTemplate,
        onGenerateLawAgreement,
        onApproveLawAgreement,
        onRunAlumniMigration,
        dsInstructors = [],
        dsVehicles = [],
        dsStudents = [],
        dsLessons = [],
        dsMastery = [],
        dsSettings,
        onAddDSInstructor,
        onAddDSVehicle,
        onAddDSStudent,
        onAddDSLesson,
        onAddDSMastery,
        onUpdateDSSettings,
        carListings = [],
        carTestDrives = [],
        carAppraisals = [],
        onAddCarListing,
        onLogAction
    } = props;

    const { success, error: toastError, info: toastInfo } = useToast();

    const [activeTab, setActiveTab] = useState<'dashboard' | 'treasury' | 'institutions' | 'adoption' | 'photo_marketplace' | 'hospitality' | 'auto_marketplace' | 'external_module' | 'interactions' | 'reports' | 'portal_links' | 'all_users' | 'academics' | 'communications' | 'settings' | 'migration' | 'user_activity' | 'demo_requests' | 'lead_scout' | 'campaigns' | 'financials' | 'integrations' | 'marketing' | 'expenses' | 'pocket_money' | 'latency' | 'dahua_biometrics'>(() => {
        const params = new URLSearchParams(window.location.search);
        const view = params.get('view');
        if (view === 'showroom' || params.get('showroom')) return 'auto_marketplace';
        return 'dashboard';
    });
    const [institutionsSubTab, setInstitutionsSubTab] = useState<'list' | 'grouped' | 'counties' | 'resellers' | 'business' | 'requests' | 'transactions' | 'withdrawals' | 'external_links' | 'registry' | 'scouting' | 'branding' | 'political' | 'campaign_sponsorships' | 'medical' | 'business_profile' | 'invoices' | 'constituencies' | 'student_packages'>('list');
    const [invoicingMode, setInvoicingMode] = useState<'corporate' | 'tenant_subscriptions' | 'auto_renewals'>('corporate');
    const [academicsSubTab, setAcademicsSubTab] = useState<'subjects' | 'courses' | 'registry' | 'calendar' | 'timetable' | 'discipline' | 'insights' | 'reports'>('subjects');
    const [schoolRegistry, setSchoolRegistry] = useState<SchoolRegistry[]>([]);

    // Constituencies management and onboarding progress states
    const [constituencies, setConstituencies] = useState<Constituency[]>([]);
    const [fetchedCounties, setFetchedCounties] = useState<County[]>([]);
    const [ngCdfFunds, setNgCdfFunds] = useState<any[]>([]);
    const [ngCdfBursaries, setNgCdfBursaries] = useState<any[]>([]);
    const [loadingConstituencies, setLoadingConstituencies] = useState(false);
    const [viewingConstituencyUsers, setViewingConstituencyUsers] = useState<Constituency | null>(null);
    const [isAddingConstituencyUser, setIsAddingConstituencyUser] = useState<Constituency | null>(null);
    const [constUserForm, setConstUserForm] = useState({
        name: '',
        email: '',
        phoneNumber: '',
        staffId: '',
        gender: 'Male' as 'Male' | 'Female' | 'Other',
        role: 'constituency_admin' as Role
    });
    const [constituencySearchQuery, setConstituencySearchQuery] = useState('');
    const [constituencyStatusFilter, setConstituencyStatusFilter] = useState<'all' | 'fully_onboarded' | 'in_progress' | 'not_started'>('all');

    const getConstituencyUsers = useCallback((constituency: Constituency | null) => {
        if (!constituency) return [];
        return (users || []).filter(u => {
            if (!u) return false;
            const instId = u.institutionId || (u as any).institution_id;
            if (!instId) return false;
            const cleanId = String(instId).trim().toLowerCase();
            const cleanName = constituency.name.trim().toLowerCase();
            const cleanConstId = constituency.id.trim().toLowerCase();
            return cleanId === cleanName || cleanId === cleanConstId;
        });
    }, [users]);

    const fetchConstituenciesData = useCallback(async () => {
        setLoadingConstituencies(true);
        try {
            const [consts, cunts, funds, bursaries] = await Promise.all([
                apiService.fetchModuleRecords<Constituency>('constituencies'),
                apiService.fetchModuleRecords<County>('counties'),
                apiService.fetchModuleRecords('ng_cdf_funds'),
                apiService.fetchModuleRecords('ng_cdf_bursaries')
            ]);
            setConstituencies(consts || []);
            setFetchedCounties(cunts || []);
            setNgCdfFunds(funds || []);
            setNgCdfBursaries(bursaries || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingConstituencies(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'institutions' && institutionsSubTab === 'constituencies') {
            fetchConstituenciesData();
        }
    }, [activeTab, institutionsSubTab, fetchConstituenciesData]);

    const [healthStatus, setHealthStatus] = useState<any>(null);
    const [isRefreshingHealth, setIsRefreshingHealth] = useState(false);
    const [institutionSearchQuery, setInstitutionSearchQuery] = useState('');
    const [institutionTimeFilter, setInstitutionTimeFilter] = useState<'all' | '7d' | '30d' | '90d' | 'active' | 'suspended'>('all');
    const [editingInstitution, setEditingInstitution] = useState<Institution | null>(null);
    const [deletingTenant, setDeletingTenant] = useState<Institution | null>(null);
    const [assigningResellerFor, setAssigningResellerFor] = useState<Institution | null>(null);
    const [selectedResellerId, setSelectedResellerId] = useState<string>('');
    const [migrationSubTab, setMigrationSubTab] = useState<'full' | 'semester'>('full');
    const [copyStatus, setCopyStatus] = useState(false);
    const [requestedSettingsTab, setRequestedSettingsTab] = useState<string | undefined>(undefined);
    const [isPerspectiveModalOpen, setIsPerspectiveModalOpen] = useState(false);
    const [withdrawalRequests, setWithdrawalRequests] = useState<CommissionWithdrawalRequest[]>([]);
    const [isProcessingWithdrawal, setIsProcessingWithdrawal] = useState(false);
    const [selectedTenantForPerspective, setSelectedTenantForPerspective] = useState<Institution | null>(null);
    const [isDirectAssignOpen, setIsDirectAssignOpen] = useState(false);
    const [isWizardOpen, setIsWizardOpen] = useState(false);
    const [isAddingInstitution, setIsAddingInstitution] = useState(false);
    const [autoSubTab, setAutoSubTab] = useState<'dashboard' | 'inventory' | 'customers' | 'financials' | 'bank_feeds'>(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('sub') === 'financials' || params.get('tab') === 'sales') return 'financials';
        return 'dashboard';
    });
    const [settingsSubTab, setSettingsSubTab] = useState<'profile' | 'infrastructure' | 'branding' | 'sms' | 'email' | 'whatsapp' | 'billing' | 'sms_pricing' | 'marketplace' | 'showcase' | 'system_build' | 'storage'>('profile');
    const [billingSubTab, setBillingSubTab] = useState<'mpesa' | 'gateways' | 'ncba' | 'kcb' | 'equity' | 'im' | 'coop'>('mpesa');
    const [showDocumentPreview, setShowDocumentPreview] = useState(false);
    const [showScanToPayModal, setShowScanToPayModal] = useState(false);
    const [extendingInstitution, setExtendingInstitution] = useState<Institution | null>(null);
    const [extensionDays, setExtensionDays] = useState(30);
    const [customExpiryDate, setCustomExpiryDate] = useState<string>('');
    const [managingGatewayFor, setManagingGatewayFor] = useState<Institution | null>(null);
    const [managingMpesaFor, setManagingMpesaFor] = useState<Institution | null>(null);
    const [managingPlansFor, setManagingPlansFor] = useState<Institution | null>(null);
    const [managingMarketplaceFor, setManagingMarketplaceFor] = useState<Institution | null>(null);
    const [managingSmsUnitsFor, setManagingSmsUnitsFor] = useState<Institution | null>(null);
    const [tenantSmsConfig, setTenantSmsConfig] = useState<SmsConfig>({ provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '' });
    const [tenantMpesaConfig, setTenantMpesaConfig] = useState<MpesaConfig>({ paybillNumber: '', accountNumber: '', consumerKey: '', consumerSecret: '', passkey: '', environment: 'sandbox' });
    const [managingKcbFor, setManagingKcbFor] = useState<Institution | null>(null);
    const [tenantKcbConfig, setTenantKcbConfig] = useState<KcbConfig>({ appKey: '', appSecret: '', environment: 'sandbox' });
    const [managingCoopFor, setManagingCoopFor] = useState<Institution | null>(null);
    const [tenantCoopConfig, setTenantCoopConfig] = useState<CoopB2bConfig>({ serviceName: '', connectionID: '', connectionPassword: '', institutionCode: '' });
    const [managingEquityFor, setManagingEquityFor] = useState<Institution | null>(null);
    const [tenantEquityConfig, setTenantEquityConfig] = useState<{ billerCode: string; apiKey: string; secretKey: string }>({ billerCode: '', apiKey: '', secretKey: '' });
    const [managingImFor, setManagingImFor] = useState<Institution | null>(null);
    const [tenantImConfig, setTenantImConfig] = useState<{ apiKey: string; callbackUser: string; callbackSecret: string; validationEndpoint: string }>({ apiKey: '', callbackUser: '', callbackSecret: '', validationEndpoint: '' });
    const [tenantModulePricing, setTenantModulePricing] = useState<Record<string, { monthly?: number; yearly?: number; perStudent?: number; perEmployee?: number; billingCycle?: StudentBillingCycle | StandaloneEmployeeBillingCycle }>>({});
    const [tenantSmsAdjustment, setTenantSmsAdjustment] = useState<{ amount: number; reason: string }>({ amount: 0, reason: '' });
    const [isSavingTenantConfig, setIsSavingTenantConfig] = useState(false);
    const [isTestingFtp, setIsTestingFtp] = useState(false);
    const [tenantSmsTestPhone, setTenantSmsTestPhone] = useState('');
    const [isTestingTenantSms, setIsTestingTenantSms] = useState(false);
    const [generatedAdverts, setGeneratedAdverts] = useState<any[]>([
        { 
            id: 'ds_v2', 
            title: 'Driving School V2 - Future is Here', 
            description: 'Premium advert for the automated driving school module with 3D isometric renders.', 
            image: '/marketing/driving_school_hero_3d_1778920419924.png',
            images: [
                '/marketing/driving_school_hero_3d_1778920419924.png',
                '/marketing/driving_school_scheduling_3d_1778920509602.png',
                '/marketing/driving_school_mastery_3d_1778920618450.png',
                '/marketing/marketing_ds_1776367354223.png'
            ],
            stats: { shares: 124, clicks: 850 },
            category: 'Driving School'
        },
        { 
            id: 'auto_mkt', 
            title: 'Automotive Marketplace Hub', 
            description: 'Promotional content for the vehicle inventory and sales ledger system.', 
            image: '/marketing/driving_school_scheduling_3d_1778920509602.png',
            images: [
                '/marketing/driving_school_scheduling_3d_1778920509602.png',
                '/marketing/marketing_showroom.png',
                '/marketing/marketing_autoservice_1776367264534.png',
                '/marketing/marketing_campaign_1776367315708.png'
            ],
            stats: { shares: 89, clicks: 420 },
            category: 'Automotive'
        }
    ]);
    const [selectedAdForGallery, setSelectedAdForGallery] = useState<any | null>(null);
    const [activeGalleryImageIndex, setActiveGalleryImageIndex] = useState<number>(0);
    const [isGeneratingAdvert, setIsGeneratingAdvert] = useState(false);
    const [advertPrompt, setAdvertPrompt] = useState('');

    const handleGenerateAdvert = async () => {
        if (!advertPrompt.trim()) return;
        setIsGeneratingAdvert(true);
        try {
            const newAd = await apiService.generateMarketingAsset({ prompt: advertPrompt, type: 'image' });
            setGeneratedAdverts(prev => [newAd, ...prev]);
            setAdvertPrompt('');
            success('New marketing asset generated successfully!');
        } catch (e: any) {
            toastError(e.message || 'Failed to generate advert');
        } finally {
            setIsGeneratingAdvert(false);
        }
    };

    const handleSendTenantTestSms = async () => {
        if (!tenantSmsTestPhone.trim()) {
            alert('Please enter a recipient phone number.');
            return;
        }
        setIsTestingTenantSms(true);
        try {
            const res = await apiService.sendSms(
                tenantSmsTestPhone.trim(), 
                "Test message from SuperAdmin Tenant SMS Gateway configuration.", 
                tenantSmsConfig,
                1,
                managingGatewayFor?.id
            );
            if (res.success) {
                alert('Test SMS sent successfully.');
            } else {
                alert(`Failed to send test SMS: ${res.message || 'Please check configurations.'}`);
            }
        } catch (error: any) {
            alert('Error sending test SMS: ' + error.message);
        } finally {
            setIsTestingTenantSms(false);
        }
    };

    const handleShareAdvert = async (platform: 'whatsapp' | 'twitter' | 'copy', ad: any) => {
        const text = `${ad.title}: ${ad.description}`;
        if (platform === 'whatsapp') {
            window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
        } else if (platform === 'twitter') {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank');
        } else if (platform === 'copy') {
            navigator.clipboard.writeText(text);
            success('Copied to clipboard!');
        }
        
        // Update local stats for visual feedback
        setGeneratedAdverts(prev => prev.map(a => a.id === ad.id ? { ...a, stats: { ...a.stats, shares: a.stats.shares + 1 } } : a));
    };
    const scrollRef = React.useRef<HTMLDivElement>(null);

    const handleScroll = (direction: 'left' | 'right') => {
        if (scrollRef.current) {
            const { scrollLeft, clientWidth } = scrollRef.current;
            const scrollTo = direction === 'left' ? scrollLeft - clientWidth / 2 : scrollLeft + clientWidth / 2;
            scrollRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
        }
    };
    const [resettingPasswordFor, setResettingPasswordFor] = useState<Institution | null>(null);
    const [isResettingPassword, setIsResettingPassword] = useState(false);

    // Showcase Item Management State
    const [editingShowcaseItem, setEditingShowcaseItem] = useState<ShowcaseItem | null>(null);
    const [isShowcaseItemModalOpen, setIsShowcaseItemModalOpen] = useState(false);
    const [isAddListingModalOpen, setIsAddListingModalOpen] = useState(false);
    const [selectedListingForEdit, setSelectedListingForEdit] = useState<CarListing | null>(null);
    const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<CarInvoice | null>(null);
    const [selectedInvoiceForEdit, setSelectedInvoiceForEdit] = useState<CarInvoice | null>(null);
    const [selectedPaymentForEdit, setSelectedPaymentForEdit] = useState<CarPayment | null>(null);
    const [isAddCarInvoiceModalOpen, setIsAddCarInvoiceModalOpen] = useState(false);
    const [isAddCarPaymentModalOpen, setIsAddCarPaymentModalOpen] = useState(false);
    const [pdfPreviewData, setPdfPreviewData] = useState<{ uri: string; title: string } | null>(null);

    const [isUploadingShowcaseImage, setIsUploadingShowcaseImage] = useState(false);

    // Commission Disbursement State
    const [disburseReseller, setDisburseReseller] = useState<Institution | null>(null);
    const [disbursementAmount, setDisbursementAmount] = useState(0);
    const [disbursementRef, setDisbursementRef] = useState('');
    const [disbursementNotes, setDisbursementNotes] = useState('');
    const [isDisbursing, setIsDisbursing] = useState(false);


    // State for new institution form
    const [newInstData, setNewInstData] = useState({
        name: '',
        email: '',
        phoneNumber: '',
        institutionType: 'Education' as Institution['institutionType'],
        category: 'University',
        schoolOwnership: 'Public' as 'Public' | 'Private',
        businessSubType: 'University',
        countyId: '',
        resellerId: ''
    });

    // Timetable state
    const [timetableSubTab, setTimetableSubTab] = useState<'wizard' | 'scheduler' | 'calendar' | 'subjects'>('wizard');

    const fetchSchoolRegistry = useCallback(async () => {
        try {
            const data = await apiService.fetchFullRegistry();
            setSchoolRegistry(data);
        } catch (e) {
            console.error("Failed to fetch school registry:", e);
        }
    }, []);

    const fetchWithdrawalRequests = useCallback(async () => {
        try {
            const data = await apiService.fetchModuleRecords<CommissionWithdrawalRequest>('commission_withdrawal_requests');
            const normalized = (data || []).map(r => ({
                ...r,
                resellerId: r.resellerId || (r as any).reseller_id,
                resellerName: r.resellerName || (r as any).reseller_name,
                requestedAt: r.requestedAt || (r as any).requested_at || new Date().toISOString(),
                processedAt: r.processedAt || (r as any).processed_at,
                accountDetails: r.accountDetails || (r as any).account_details,
            }));
            setWithdrawalRequests(normalized.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime()));
        } catch (e) {
            console.error("Failed to fetch withdrawal requests:", e);
        }
    }, []);

    const openPerspectiveSelection = (tenant: Institution) => {
        setSelectedTenantForPerspective(tenant);
        setIsPerspectiveModalOpen(true);
    };


    const fetchHealth = useCallback(async () => {
        setIsRefreshingHealth(true);
        try {
            const health = await apiService.testDatabaseConnection();
            setHealthStatus(health);
        } catch (e) {
            setHealthStatus({ status: 'offline', dbName: 'Unknown' });
        } finally {
            setIsRefreshingHealth(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'dashboard') fetchHealth();
        fetchWithdrawalRequests();
        fetchSchoolRegistry();
    }, [activeTab, fetchHealth, fetchWithdrawalRequests, fetchSchoolRegistry]);

    const filteredInstitutions = useMemo(() => {
        const list = Array.isArray(institutions) ? institutions : [];
        const now = Date.now();
        const days = (d: number) => now - d * 24 * 60 * 60 * 1000;

        let result = list.filter(inst => {
            if (!inst) return false;
            const instCreatedAt = inst.createdAt || (inst as any).created_at;
            // Time-based filter
            if (institutionTimeFilter === '7d') {
                const created = instCreatedAt ? new Date(instCreatedAt).getTime() : now;
                return created >= days(7);
            }
            if (institutionTimeFilter === '30d') {
                const created = instCreatedAt ? new Date(instCreatedAt).getTime() : now;
                return created >= days(30);
            }
            if (institutionTimeFilter === '90d') {
                const created = instCreatedAt ? new Date(instCreatedAt).getTime() : now;
                return created >= days(90);
            }
            if (institutionTimeFilter === 'active') return inst.status === 'active' || inst.status === 'trial';
            if (institutionTimeFilter === 'suspended') return inst.status === 'suspended';
            return true;
        });

        if (institutionSearchQuery.trim()) {
            const lower = institutionSearchQuery.toLowerCase();
            result = result.filter(inst => {
                const name = (inst.name || (inst as any).institution_name || '').toLowerCase();
                const code = (inst.institutionCode || (inst as any).institution_code || (inst as any).code || '').toLowerCase();
                const id = (inst.id || '').toLowerCase();
                const email = (inst.email || '').toLowerCase();
                return name.includes(lower) || code.includes(lower) || id.includes(lower) || email.includes(lower);
            });
        }
        return result.sort((a, b) => {
            const timeA = (a.createdAt || (a as any).created_at) ? new Date(a.createdAt || (a as any).created_at).getTime() : 0;
            const timeB = (b.createdAt || (b as any).created_at) ? new Date(b.createdAt || (b as any).created_at).getTime() : 0;
            return timeB - timeA;
        });
    }, [institutions, institutionSearchQuery, institutionTimeFilter]);

    // Configuration local states
    const [localCompanyInfo, setLocalCompanyInfo] = useState({
        name: companyDetails?.name || '',
        applicationTitle: companyDetails?.applicationTitle || '',
        themeColor: companyDetails?.themeColor || '#4f46e5',
        email: companyDetails?.email || '',
        phone: companyDetails?.phone || '',
        website: companyDetails?.website || '',
        androidUrl: companyDetails?.androidUrl || '',
        address: companyDetails?.address || '',
        logoUrl: companyDetails?.logoUrl || '',
        footerImageUrl: companyDetails?.footerImageUrl || '',
        letterheadConfig: companyDetails?.letterheadConfig || { headerImageUrl: null, stampImageUrl: null },
        welcomeMessage: companyDetails?.chatAssistantConfig?.welcomeMessage || '',
        chatEnabled: companyDetails?.chatAssistantConfig?.enabled ?? true,
        enforceGlobalOtp: companyDetails?.enforceGlobalOtp ?? false,
        enforceSuperAdminOtp: companyDetails?.enforceSuperAdminOtp ?? (companyDetails as any)?.enforce_super_admin_otp ?? false,
        marketplaceConfig: companyDetails?.marketplaceConfig || { pricingAmount: 150, customUrl: '' },
        globalInvoicePrefix: companyDetails?.globalInvoicePrefix || 'INV-',
        globalInvoiceNextNumber: companyDetails?.globalInvoiceNextNumber || 1001,
        globalReceiptPrefix: companyDetails?.globalReceiptPrefix || 'RCT-',
        globalReceiptNextNumber: companyDetails?.globalReceiptNextNumber || 1001,
        globalQuotePrefix: companyDetails?.globalQuotePrefix || 'QUO-',
        globalQuoteNextNumber: companyDetails?.globalQuoteNextNumber || 1001,
        paymentInstructions: companyDetails?.paymentInstructions || '',
        showcaseConfig: companyDetails?.showcaseConfig || { 
            enabled: true, 
            showLoginLink: true,
            cpanelUploadUrl: '',
            cpanelSecret: '',
            items: []
        },
        enabledGateways: companyDetails?.enabledGateways || ['mpesa']
    });

    const [localSmsConfig, setLocalSmsConfig] = useState<SmsConfig>(companyDetails?.smsConfig || { provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '' });
    const [localEmailConfig, setLocalEmailConfig] = useState<EmailConfig>(companyDetails?.emailConfig || { host: '', port: 587, username: '', password: '', encryption: 'tls', fromName: '', fromEmail: '' });
    const [localMpesaConfig, setLocalMpesaConfig] = useState<MpesaConfig>(companyDetails?.mpesaConfig || { paybillNumber: '', accountNumber: '', consumerKey: '', consumerSecret: '', passkey: '' });
    const [localSubConfig, setLocalSubConfig] = useState<SubscriptionConfig>(companyDetails?.subscriptionConfig || { defaultMonthlyPrice: 5000, defaultYearlyPrice: 50000 });
    const [localFtpConfig, setLocalFtpConfig] = useState<FtpConfig>(companyDetails?.ftpConfig || { host: '', port: 21, user: '', password: '', remoteRoot: '/', publicUrlRoot: '' });
    const [localKcbConfig, setLocalKcbConfig] = useState<KcbConfig>(companyDetails?.kcbConfig || { appKey: '', appSecret: '', environment: 'sandbox' });
    const [localCoopConfig, setLocalCoopConfig] = useState<CoopB2bConfig>(companyDetails?.coopConfig || { serviceName: 'KEWISCO SACCO', connectionID: 'TEST', connectionPassword: 'CoopTest', institutionCode: '210001918' });
    const [localNcbaConfig, setLocalNcbaConfig] = useState<NcbaConfig>(companyDetails?.ncbaConfig || { clientId: '', clientSecret: '', username: '', password: '', baseUrl: 'https://c2bapis.ncbagroup.com', environment: 'production' });
    const [isTestingNcba, setIsTestingNcba] = useState(false);
    const [isTestingB2cAuth, setIsTestingB2cAuth] = useState(false);
    const [b2cAuthResult, setB2cAuthResult] = useState<any | null>(null);
    const [ncbaTransferType, setNcbaTransferType] = useState<'b2c' | 'ift'>('b2c');
    const [ncbaTransferRecipient, setNcbaTransferRecipient] = useState('');
    const [ncbaTransferAmount, setNcbaTransferAmount] = useState('50');
    const [ncbaBeneficiaryName, setNcbaBeneficiaryName] = useState('Test Recipient');
    const [ncbaTransferNarration, setNcbaTransferNarration] = useState('Test Funds Transfer');
    const [ncbaTransferResult, setNcbaTransferResult] = useState<any | null>(null);
    const [lastNcbaFtRef, setLastNcbaFtRef] = useState<string>('');
    const [isCheckingTxStatus, setIsCheckingTxStatus] = useState(false);
    const [isExecutingTransfer, setIsExecutingTransfer] = useState(false);
    const [isValidatingRecipient, setIsValidatingRecipient] = useState(false);
    const [isCheckingBalance, setIsCheckingBalance] = useState(false);
    const [ncbaStmtFrom, setNcbaStmtFrom] = useState<string>(() => {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        return d.toISOString().slice(0, 10);
    });
    const [ncbaStmtTo, setNcbaStmtTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
    const [ncbaStmtAccount, setNcbaStmtAccount] = useState<string>('');
    const [ncbaStmtSearch, setNcbaStmtSearch] = useState<string>('');
    const [isLoadingNcbaStmt, setIsLoadingNcbaStmt] = useState(false);
    const [ncbaStatement, setNcbaStatement] = useState<any | null>(null);
    const [isStampCustomizerOpen, setIsStampCustomizerOpen] = useState(false);
    const [coopIps, setCoopIps] = useState<{ serverIp: string; clientIp: string } | null>(null);
    const [ncbaIps, setNcbaIps] = useState<{ serverIp: string; clientIp: string } | null>(null);
    const [isLoadingNcbaIp, setIsLoadingNcbaIp] = useState(false);

    const handleFetchNcbaStatement = async () => {
        const acct = (ncbaStmtAccount || localNcbaConfig.debitAccount || '').trim();
        if (!acct) {
            alert('Enter a Debit Account number first.');
            return;
        }
        if (!ncbaStmtFrom || !ncbaStmtTo) {
            alert('Select both From Date and To Date.');
            return;
        }
        setIsLoadingNcbaStmt(true);
        try {
            const activeSession = apiService.getSession();
            const res = await apiService.getNcbaAccountStatement(
                { accountNo: acct, fromDate: ncbaStmtFrom, toDate: ncbaStmtTo, actorUserId: (activeSession as any)?.id || undefined } as any,
                localNcbaConfig
            );
            setNcbaStatement(res);
            if (!res?.success && res?.message) {
                alert(`NCBA Statement Error: ${res.message}`);
            }
        } catch (err: any) {
            setNcbaStatement({ success: false, message: err?.message || 'Failed to fetch NCBA full statement.' });
        } finally {
            setIsLoadingNcbaStmt(false);
        }
    };

    const handleExportNcbaStatementCsv = () => {
        const rows: any[] = ncbaStatement?.transactions || [];
        if (!rows.length) return;
        const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = ['Date', 'Reference', 'Type', 'Currency', 'Amount', 'Running Balance', 'Narration'];
        const lines = [
            header.join(','),
            ...rows.map(r => [r.date, r.reference, r.type, r.currency || 'KES', r.amount, r.runningBalance ?? '', r.narration].map(esc).join(','))
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NCBA_Statement_${ncbaStatement?.accountNumber || 'account'}_${ncbaStmtFrom}_to_${ncbaStmtTo}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handlePrintNcbaStatement = () => {
        const rows: any[] = ncbaStatement?.transactions || [];
        const win = window.open('', '_blank', 'width=960,height=720');
        if (!win) return;
        const escHtml = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        win.document.write(`<!doctype html><html><head><title>NCBA Full Statement - ${escHtml(ncbaStatement?.accountNumber || '')}</title>
            <style>body{font-family:system-ui,sans-serif;padding:24px;color:#0f172a}h1{font-size:18px;margin:0 0 4px}p{margin:2px 0;font-size:12px;color:#475569}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:11px}th,td{border:1px solid #e2e8f0;padding:6px 8px;text-align:left}th{background:#f8fafc;text-transform:uppercase;font-size:10px}.num{text-align:right;font-family:monospace}.cr{color:#047857;font-weight:700}.dr{color:#be123c;font-weight:700}</style>
            </head><body>
            <h1>NCBA Corporate Account Full Statement</h1>
            <p><strong>Account:</strong> ${escHtml(ncbaStatement?.accountNumber || '')} · <strong>Period:</strong> ${escHtml(ncbaStmtFrom)} to ${escHtml(ncbaStmtTo)} · <strong>Generated:</strong> ${new Date().toLocaleString()}</p>
            <p><strong>Total Credits:</strong> KES ${Number(ncbaStatement?.totalCredits || 0).toLocaleString()} · <strong>Total Debits:</strong> KES ${Number(ncbaStatement?.totalDebits || 0).toLocaleString()}${ncbaStatement?.availableBalance != null ? ` · <strong>Available Balance:</strong> KES ${escHtml(ncbaStatement.availableBalance)}` : ''}</p>
            <table><thead><tr><th>Date</th><th>Reference</th><th>Type</th><th class="num">Amount</th><th class="num">Balance</th><th>Narration</th></tr></thead><tbody>
            ${rows.map(r => `<tr><td>${escHtml(r.date)}</td><td>${escHtml(r.reference)}</td><td class="${r.type === 'DEBIT' ? 'dr' : 'cr'}">${escHtml(r.type)}</td><td class="num ${r.type === 'DEBIT' ? 'dr' : 'cr'}">${Number(r.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td class="num">${escHtml(r.runningBalance ?? '')}</td><td>${escHtml(r.narration)}</td></tr>`).join('')}
            </tbody></table></body></html>`);
        win.document.close();
        win.focus();
        win.print();
    };

    const loadNcbaIps = useCallback(async () => {
        setIsLoadingNcbaIp(true);
        try {
            const data = await apiService.getNcbaServerIp();
            if (data?.serverIp) {
                setNcbaIps(data);
            }
        } catch (_) {}
        finally {
            setIsLoadingNcbaIp(false);
        }
    }, []);
    const [localGoogleDriveConfig, setLocalGoogleDriveConfig] = useState<GoogleDriveConfig>(companyDetails?.googleDriveConfig || { clientId: '', clientSecret: '', refreshToken: '', folderId: '', isActive: false });
    const [isTestingGoogleDrive, setIsTestingGoogleDrive] = useState(false);
    const [isTestingDriveUpload, setIsTestingDriveUpload] = useState(false);

    const [isSavingConfigs, setIsSavingConfigs] = useState(false);
    const [isAligningInvoices, setIsAligningInvoices] = useState(false);
    const [isAligningReceipts, setIsAligningReceipts] = useState(false);

    useEffect(() => {
        fetch('/api/coop-b2b/ip')
            .then(res => res.json())
            .then(data => setCoopIps(data))
            .catch(() => {});
        loadNcbaIps();
    }, [loadNcbaIps]);

    useEffect(() => {
        if (companyDetails) {
            setLocalCompanyInfo({
                name: companyDetails.name || '',
                applicationTitle: companyDetails.applicationTitle || '',
                themeColor: companyDetails.themeColor || '#4f46e5',
                email: companyDetails.email || '',
                phone: companyDetails.phone || '',
                website: companyDetails.website || '',
                androidUrl: companyDetails.androidUrl || '',
                address: companyDetails.address || '',
                logoUrl: companyDetails.logoUrl || '',
                footerImageUrl: companyDetails.footerImageUrl || '',
                letterheadConfig: companyDetails.letterheadConfig || { headerImageUrl: null, stampImageUrl: null },
                welcomeMessage: companyDetails.chatAssistantConfig?.welcomeMessage || '',
                chatEnabled: companyDetails.chatAssistantConfig?.enabled ?? true,
                enforceGlobalOtp: companyDetails.enforceGlobalOtp ?? false,
                enforceSuperAdminOtp: companyDetails.enforceSuperAdminOtp ?? (companyDetails as any)?.enforce_super_admin_otp ?? false,
                marketplaceConfig: companyDetails.marketplaceConfig || { pricingAmount: 150, customUrl: '' },
                globalInvoicePrefix: companyDetails.globalInvoicePrefix || 'INV-',
                globalInvoiceNextNumber: companyDetails.globalInvoiceNextNumber || 1001,
                globalReceiptPrefix: companyDetails.globalReceiptPrefix || 'RCT-',
                globalReceiptNextNumber: companyDetails.globalReceiptNextNumber || 1001,
                globalQuotePrefix: companyDetails.globalQuotePrefix || 'QUO-',
                globalQuoteNextNumber: companyDetails.globalQuoteNextNumber || 1001,
                paymentInstructions: companyDetails.paymentInstructions || '',
                showcaseConfig: companyDetails.showcaseConfig || { 
                    enabled: true, 
                    showLoginLink: true,
                    cpanelUploadUrl: '',
                    cpanelSecret: '',
                    items: []
                },
                enabledGateways: companyDetails.enabledGateways || ['mpesa']
            });
            setLocalSmsConfig(companyDetails.smsConfig || { provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '', smsUnitPrice: 1, minSmsUnits: 100 });
            setLocalEmailConfig(companyDetails.emailConfig || { host: '', port: 587, username: '', password: '', encryption: 'tls', fromName: '', fromEmail: '' });
            setLocalMpesaConfig(companyDetails.mpesaConfig || { paybillNumber: '', accountNumber: '', consumerKey: '', consumerSecret: '', passkey: '' });
            setLocalSubConfig(companyDetails.subscriptionConfig || { defaultMonthlyPrice: 5000, defaultYearlyPrice: 50000 });
            setLocalFtpConfig(companyDetails.ftpConfig || { host: '', port: 21, user: '', password: '', remoteRoot: '/', publicUrlRoot: '' });
            setLocalKcbConfig(companyDetails.kcbConfig || { appKey: '', appSecret: '', environment: 'sandbox' });
            setLocalCoopConfig(companyDetails.coopConfig || { serviceName: 'KEWISCO SACCO', connectionID: 'TEST', connectionPassword: 'CoopTest', institutionCode: '210001918' });
            const initialNcba = companyDetails.ncbaConfig || { clientId: '', clientSecret: '', username: '', password: '', baseUrl: 'https://c2bapis.ncbagroup.com', environment: 'production' };
            try {
                // Purge any legacy client-side NCBA secret cache so stale/demo browser values never overwrite server credentials
                localStorage.removeItem('eduai_ncba_config_cache');
            } catch (_) {}
            setLocalNcbaConfig(initialNcba);
        }
    }, [companyDetails]);

    // Hydrate full Super Admin integration settings (SMS, Email, M-Pesa, NCBA) directly from server with Super Admin auth
    useEffect(() => {
        if (String(currentUser?.role || '').toLowerCase() !== 'super_admin') return;
        let cancelled = false;
        (async () => {
            try {
                const token = await apiService.getAuthToken().catch(() => null);
                if (!token || cancelled) return;
                const resp = await fetch(`/api/system?action=getSettings&fresh=1&includeSecrets=1&_t=${Date.now()}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!resp.ok || cancelled) return;
                const full = await resp.json();
                if (!full || typeof full !== 'object' || cancelled) return;
                const sms = full.smsConfig || full.sms_config;
                if (sms && typeof sms === 'object') {
                    setLocalSmsConfig(prev => ({ ...prev, ...sms }));
                }
                const email = full.emailConfig || full.email_config;
                if (email && typeof email === 'object') {
                    setLocalEmailConfig(prev => ({ ...prev, ...email }));
                }
                const mpesa = full.mpesaConfig || full.mpesa_config;
                if (mpesa && typeof mpesa === 'object') {
                    setLocalMpesaConfig(prev => ({ ...prev, ...mpesa }));
                }
                const ncba = full.ncbaConfig || full.ncba_config;
                if (ncba && typeof ncba === 'object') {
                    setLocalNcbaConfig(prev => ({ ...prev, ...ncba }));
                }
            } catch (_) {}
        })();
        return () => { cancelled = true; };
    }, [currentUser?.role, settingsSubTab]);

    const handleLocalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'letterhead' | 'footer' | 'stamp') => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            const timestamp = Date.now();
            const ext = file.name.split('.').pop() || 'jpg';
            const path = `global_branding/${type}_${timestamp}.${ext}`;

            const publicUrl = await apiService.uploadFile('eduai', path, file);
            if (publicUrl) {
                if (type === 'logo') setLocalCompanyInfo((prev: any) => ({ ...prev, logoUrl: publicUrl }));
                if (type === 'letterhead') {
                    setLocalCompanyInfo((prev: any) => ({
                        ...prev,
                        letterheadConfig: { ...prev.letterheadConfig, headerImageUrl: publicUrl }
                    }));
                }
                if (type === 'stamp') {
                    setLocalCompanyInfo((prev: any) => ({
                        ...prev,
                        letterheadConfig: { ...prev.letterheadConfig, stampImageUrl: publicUrl }
                    }));
                }
                if (type === 'footer') setLocalCompanyInfo((prev: any) => ({ ...prev, footerImageUrl: publicUrl }));
            }
        } catch (err) {
            console.error(`Global platform ${type} upload error:`, err);
            alert(`Failed to upload ${type}.`);
        }
    };

    const handleGoogleDriveTestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsTestingDriveUpload(true);
        try {
            const res = await apiService.uploadToGoogleDrive(file, 'Test_Uploads', { config: localGoogleDriveConfig });
            if (res.success) {
                alert(`Google Drive Upload Successful!\n\nReference: ${res.fileId}\nURL: ${res.fileUrl}`);
            } else {
                alert(`Upload Failed: ${res.error || 'Review permissions and Folder ID'}`);
            }
        } catch (err: any) {
            alert(`Upload test network error: ${err.message}`);
        } finally {
            setIsTestingDriveUpload(false);
            e.target.value = '';
        }
    };




    const handleSaveGlobalConfigs = async () => {
        setIsSavingConfigs(true);
        try {
            const rawEmailHost = (localEmailConfig.host || '').replace(/[^\x20-\x7E]/g, '').trim();
            let rawEmailPass = typeof localEmailConfig.password === 'string'
                ? localEmailConfig.password.replace(/[\r\n\t]/g, '').trim()
                : (localEmailConfig.password || '');
            if ((rawEmailHost.toLowerCase().includes('gmail') || rawEmailHost.toLowerCase().includes('google')) && typeof rawEmailPass === 'string') {
                const noSpaces = rawEmailPass.replace(/\s+/g, '');
                if (noSpaces.length === 16) rawEmailPass = noSpaces;
            }

            const sanitizedEmail: EmailConfig = {
                ...localEmailConfig,
                host: rawEmailHost,
                port: Number(localEmailConfig.port || 587),
                username: (localEmailConfig.username || '').replace(/[^\x20-\x7E]/g, '').trim(),
                password: rawEmailPass,
                fromName: (localEmailConfig.fromName || '').trim(),
                fromEmail: (localEmailConfig.fromEmail || '').replace(/[^\x20-\x7E]/g, '').trim()
            };

            if (props.onUpdateCompanyDetails) {
                const invPrefix = (localCompanyInfo.globalInvoicePrefix || 'INV-').trim();
                const invNext = Number(localCompanyInfo.globalInvoiceNextNumber || 1001);
                const recPrefix = (localCompanyInfo.globalReceiptPrefix || 'RCT-').trim();
                const recNext = Number(localCompanyInfo.globalReceiptNextNumber || 1001);
                const quoPrefix = (localCompanyInfo.globalQuotePrefix || 'QUO-').trim();
                const quoNext = Number(localCompanyInfo.globalQuoteNextNumber || 1001);

                await props.onUpdateCompanyDetails({
                    ...companyDetails,
                    ...localCompanyInfo,
                    globalInvoicePrefix: invPrefix,
                    globalInvoiceNextNumber: invNext,
                    globalReceiptPrefix: recPrefix,
                    globalReceiptNextNumber: recNext,
                    globalQuotePrefix: quoPrefix,
                    globalQuoteNextNumber: quoNext,
                    enabledGateways: localCompanyInfo.enabledGateways,
                    showcaseConfig: localCompanyInfo.showcaseConfig,
                    smsConfig: localSmsConfig,
                    emailConfig: sanitizedEmail,
                    mpesaConfig: localMpesaConfig,
                    subscriptionConfig: localSubConfig,
                    kcbConfig: localKcbConfig,
                    coopConfig: localCoopConfig,
                    ncbaConfig: {
                        ...localNcbaConfig,
                        paybill: (localNcbaConfig.paybill || '880100').replace(/[^\x20-\x7E]/g, '').trim(),
                        accountNumber: (localNcbaConfig.accountNumber || '272487').replace(/[^\x20-\x7E]/g, '').trim(),
                        username: (localNcbaConfig.username || localNcbaConfig.clientId || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        clientId: (localNcbaConfig.username || localNcbaConfig.clientId || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        clientSecret: (localNcbaConfig.clientSecret || localNcbaConfig.password || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        password: (localNcbaConfig.clientSecret || localNcbaConfig.password || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        subscriptionKey: (localNcbaConfig.subscriptionKey || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        openBankingUserId: (localNcbaConfig.openBankingUserId || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        openBankingPassword: (localNcbaConfig.openBankingPassword || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        debitAccount: (localNcbaConfig.debitAccount || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        senderCif: (localNcbaConfig.senderCif || '').replace(/[^\x20-\x7E]/g, '').trim(),
                        openBankingBaseUrl: (localNcbaConfig.openBankingBaseUrl || '').trim()
                    },
                    chatAssistantConfig: {
                        ...companyDetails?.chatAssistantConfig,
                        welcomeMessage: localCompanyInfo.welcomeMessage,
                        enabled: localCompanyInfo.chatEnabled
                    },
                    enforceGlobalOtp: localCompanyInfo.enforceGlobalOtp,
                    enforceSuperAdminOtp: localCompanyInfo.enforceSuperAdminOtp,
                    ftpConfig: localFtpConfig,
                    googleDriveConfig: localGoogleDriveConfig
                });

                // Sync atomic configurations to finance_numbering_configs for superadmin tenancy
                await Promise.all([
                    apiService.updateModuleRecord('finance_numbering_configs', 'num_cfg_invoice_superadmin', {
                        institution_id: 'superadmin',
                        document_type: 'invoice',
                        prefix: invPrefix,
                        next_number: invNext,
                        updated_at: new Date().toISOString()
                    }).catch(() => {}),
                    apiService.updateModuleRecord('finance_numbering_configs', 'num_cfg_quote_superadmin', {
                        institution_id: 'superadmin',
                        document_type: 'quote',
                        prefix: quoPrefix,
                        next_number: quoNext,
                        updated_at: new Date().toISOString()
                    }).catch(() => {}),
                    apiService.updateModuleRecord('finance_numbering_configs', 'num_cfg_receipt_superadmin', {
                        institution_id: 'superadmin',
                        document_type: 'receipt',
                        prefix: recPrefix,
                        next_number: recNext,
                        updated_at: new Date().toISOString()
                    }).catch(() => {})
                ]);
            }
            alert("Platform configurations updated successfully.");
        } catch (e) {
            alert("Failed to save configurations.");
        } finally {
            setIsSavingConfigs(false);
        }
    };

    const handleBulkAlignInvoices = async () => {
        if (!window.confirm("Are you sure you want to bulk update all system invoices to use the current numbering sequence starting from the oldest? This action will overwrite existing invoice numbers.")) {
            return;
        }
        setIsAligningInvoices(true);
        try {
            const allInvoices = await apiService.fetchInvoices();
            const sortedInvoices = [...allInvoices].sort((a, b) => {
                const dateA = new Date((a as any).createdAt || a.issueDate || 0).getTime();
                const dateB = new Date((b as any).createdAt || b.issueDate || 0).getTime();
                return dateA - dateB;
            });

            const prefix = (localCompanyInfo.globalInvoicePrefix || 'INV-').trim();
            const startSeq = Number(localCompanyInfo.globalInvoiceNextNumber || 1001);
            let successCount = 0;
            for (let i = 0; i < sortedInvoices.length; i++) {
                const invoice = sortedInvoices[i];
                const newInvoiceNumber = `${prefix}${startSeq + i}`;
                await apiService.updateModuleRecord('invoices', invoice.id, {
                    invoiceNumber: newInvoiceNumber,
                    invoice_number: newInvoiceNumber,
                    updatedAt: new Date().toISOString()
                });
                successCount++;
            }
            const nextSeq = startSeq + sortedInvoices.length;
            setLocalCompanyInfo(prev => ({ ...prev, globalInvoiceNextNumber: nextSeq }));
            if (props.onUpdateCompanyDetails) {
                await props.onUpdateCompanyDetails({
                    ...companyDetails,
                    globalInvoicePrefix: prefix,
                    globalInvoiceNextNumber: nextSeq
                });
            }
            await apiService.updateModuleRecord('finance_numbering_configs', 'num_cfg_invoice_superadmin', {
                institution_id: 'superadmin',
                document_type: 'invoice',
                prefix: prefix,
                next_number: nextSeq,
                updated_at: new Date().toISOString()
            }).catch(() => {});

            alert(`Successfully aligned ${successCount} invoices in sequential order!`);
            if (props.onRefreshData) await props.onRefreshData();
        } catch (err: any) {
            console.error("Failed to bulk align invoices:", err);
            alert("Alignment failed: " + (err.message || err));
        } finally {
            setIsAligningInvoices(false);
        }
    };

    const handleBulkAlignReceipts = async () => {
        if (!window.confirm("Are you sure you want to bulk update all system receipts to use the current numbering sequence starting from the oldest? This action will overwrite existing receipt numbers.")) {
            return;
        }
        setIsAligningReceipts(true);
        try {
            const allReceipts = await apiService.fetchReceipts();
            const sortedReceipts = [...allReceipts].sort((a, b) => {
                const dateA = new Date((a as any).createdAt || a.paymentDate || 0).getTime();
                const dateB = new Date((b as any).createdAt || b.paymentDate || 0).getTime();
                return dateA - dateB;
            });

            const prefix = (localCompanyInfo.globalReceiptPrefix || 'RCT-').trim();
            const startSeq = Number(localCompanyInfo.globalReceiptNextNumber || 1001);
            let successCount = 0;
            for (let i = 0; i < sortedReceipts.length; i++) {
                const receipt = sortedReceipts[i];
                const newReceiptNumber = `${prefix}${startSeq + i}`;
                await apiService.updateModuleRecord('receipts', receipt.id, {
                    receiptNumber: newReceiptNumber,
                    receipt_number: newReceiptNumber,
                    updatedAt: new Date().toISOString()
                });
                successCount++;
            }
            const nextSeq = startSeq + sortedReceipts.length;
            setLocalCompanyInfo(prev => ({ ...prev, globalReceiptNextNumber: nextSeq }));
            if (props.onUpdateCompanyDetails) {
                await props.onUpdateCompanyDetails({
                    ...companyDetails,
                    globalReceiptPrefix: prefix,
                    globalReceiptNextNumber: nextSeq
                });
            }
            await apiService.updateModuleRecord('finance_numbering_configs', 'num_cfg_receipt_superadmin', {
                institution_id: 'superadmin',
                document_type: 'receipt',
                prefix: prefix,
                next_number: nextSeq,
                updated_at: new Date().toISOString()
            }).catch(() => {});

            alert(`Successfully aligned ${successCount} receipts in sequential order!`);
            if (props.onRefreshData) await props.onRefreshData();
        } catch (err: any) {
            console.error("Failed to bulk align receipts:", err);
            alert("Alignment failed: " + (err.message || err));
        } finally {
            setIsAligningReceipts(false);
        }
    };

    const [testRecipient, setTestRecipient] = useState('');
    const [isTesting, setIsTesting] = useState(false);

    const handleTestSms = async () => {
        if (!testRecipient) return alert("Enter a phone number to test.");
        setIsTesting(true);
        try {
            const res = await apiService.sendSms(testRecipient, "Test message from EduAi Automation.", localSmsConfig);
            if (res.success) alert("SMS sent successfully.");
            else alert(`Failed to send SMS: ${res.message || "Verify your gateway settings."}${res.errorDetail ? `\n\nDetail: ${JSON.stringify(res.errorDetail)}` : ""}`);
        } catch (e) {
            alert("SMS Gateway connection error.");
        } finally {
            setIsTesting(false);
        }
    };

    const handleTestOtp = async () => {
        if (!testRecipient) return alert("Enter a phone number for OTP test.");
        setIsTesting(true);
        try {
            const testOtp = Math.floor(100000 + Math.random() * 900000).toString();
            const now = new Date();
            const formattedDate = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            const formattedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
            const timestampText = `${formattedDate} at ${formattedTime}`;
            const res = await apiService.sendSms(testRecipient, `Your EduAi Verification Code is: ${testOtp}. Sent on ${timestampText}. Do not share this code with anyone.`, localSmsConfig);
            if (res.success) alert(`OTP Test sent successfully. Code sent: ${testOtp}`);
            else alert(`Failed to send OTP test: ${res.message || "Verify your gateway settings."}${res.errorDetail ? `\n\nDetail: ${JSON.stringify(res.errorDetail)}` : ""}`);
        } catch (e) {
            alert("OTP Test Gateway connection error.");
        } finally {
            setIsTesting(false);
        }
    };

    const handleTestMpesa = async () => {
        if (!testRecipient) return alert("Enter a phone number for STK Push test.");
        setIsTesting(true);
        try {
            const result = await apiService.post('/api/payments/stk-push', {
                phoneNumber: testRecipient,
                amount: 1,
                accountReference: 'EduAI-Test',
                transactionDesc: 'Platform Connectivity Test',
                config: localMpesaConfig
            });
            if (result.ResponseCode === '0' || result.success) {
                alert("STK Push initiated successfully. Check your phone.");
            } else {
                alert(`STK Push failed: ${result.CustomerMessage || result.message || 'Unknown error'}`);
            }
        } catch (e: any) {
            console.error("Mpesa Test Error:", e);
            alert(`Mpesa Gateway test failed: ${e.message}`);
        } finally {
            setIsTesting(false);
        }
    };

    const handleTestKcb = async () => {
        if (!testRecipient) return alert("Enter a phone number for KCB STK Push test.");
        setIsTesting(true);
        try {
            const result = await apiService.post('/api/payments/kcb-stk-push', {
                phoneNumber: testRecipient,
                amount: 1,
                accountReference: 'EduAI-KCB-Test',
                transactionDesc: 'KCB Connectivity Test',
                config: localKcbConfig
            });
            if (result.success || result.ResponseCode === '0') {
                const checkoutRequestId = result.CheckoutRequestID || `KCB_CO_${Date.now()}`;
                const txnId = `KCB_${Date.now()}`;
                const targetInstId = props.institutions?.[0]?.id || props.currentUser?.institutionId || '';

                // Step 1: Save the transaction as pending
                await apiService.saveModuleRecord('mpesa_transactions', {
                    id: txnId,
                    transactionId: result.CheckoutRequestID || `TXN_KCB_${Date.now()}`,
                    checkoutRequestId: checkoutRequestId,
                    institutionId: targetInstId,
                    amount: 1,
                    phoneNumber: testRecipient,
                    payerName: 'KCB Platform Test Payer',
                    status: 'pending',
                    metadata: { provider: 'kcb' },
                    timestamp: new Date().toISOString()
                });

                // Step 2: Auto-query status from KCB to confirm completion
                // (Required for sandbox/mock mode since there's no real callback)
                let finalStatus = 'pending';
                let mpesaRef = '';
                try {
                    const statusResult = await apiService.post('/api/payments/kcb-query', {
                        checkoutRequestId,
                        config: localKcbConfig
                    });
                    if (statusResult.success) {
                        finalStatus = statusResult.status === 'COMPLETED' ? 'completed' : 'pending';
                        mpesaRef = statusResult.mpesaReceiptNumber || '';

                        // Step 3: Update the transaction with the confirmed status & receipt
                        await apiService.saveModuleRecord('mpesa_transactions', {
                            id: txnId,
                            checkoutRequestId: checkoutRequestId,
                            status: finalStatus,
                            ...(mpesaRef ? { transactionId: mpesaRef } : {})
                        });
                    }
                } catch (queryErr) {
                    console.warn('[KCB Test] Auto-status query failed (non-critical):', queryErr);
                }

                const refLine = mpesaRef ? `\nM-Pesa Ref: ${mpesaRef}` : '';
                const statusLine = `\nTransaction Status: ${finalStatus.toUpperCase()}`;
                alert(`KCB STK Push initiated successfully. Check your phone.${statusLine}${refLine}\n\nBank Response:\n${JSON.stringify(result.rawResponse || result, null, 2)}`);
                if (props.onRefreshData) props.onRefreshData();
            } else {
                alert(`KCB STK Push failed: ${result.message || 'Unknown error'}\n\nBank Response:\n${JSON.stringify(result.rawResponse || result, null, 2)}`);
            }
        } catch (e: any) {
            console.error("KCB Test Error:", e);
            alert(`KCB Gateway test failed: ${e.message}`);
        } finally {
            setIsTesting(false);
        }
    };

    const handleTestNcba = async () => {
        if (!testRecipient) {
            alert("Please enter a phone number for the NCBA STK Push test.");
            return;
        }
        setIsTestingNcba(true);
        try {
            const c2bUser = (localNcbaConfig.username || localNcbaConfig.clientId || '').trim();
            const c2bSecret = (localNcbaConfig.clientSecret || localNcbaConfig.password || '').trim();
            const normalizedNcbaConfig = {
                ...localNcbaConfig,
                paybill: (localNcbaConfig.paybill || '880100').trim(),
                accountNumber: (localNcbaConfig.accountNumber || '272487').trim(),
                username: c2bUser,
                clientId: c2bUser,
                clientSecret: c2bSecret,
                password: c2bSecret
            };
            try {
                localStorage.setItem('eduai_ncba_config_cache', JSON.stringify(normalizedNcbaConfig));
                if (c2bUser && c2bSecret) {
                    apiService.saveCompanySettings({
                        ...companyDetails,
                        ...localCompanyInfo,
                        ncbaConfig: normalizedNcbaConfig
                    } as any).catch(() => {});
                }
            } catch (_) {}
            const accountRef = normalizedNcbaConfig.accountNumber || '272487';
            const result = await apiService.post('/api/integrations', {
                action: 'ncbaInitiateStk',
                phone: testRecipient,
                phoneNumber: testRecipient,
                recipient: testRecipient,
                amount: 1,
                accountReference: accountRef,
                accountNumber: accountRef,
                transactionDesc: 'NCBA C2B Connectivity Test',
                config: normalizedNcbaConfig,
                metadata: { type: 'one-off', provider: 'ncba' }
            });
            if (result.success) {
                alert(`NCBA STK Push initiated successfully! Check your phone (${testRecipient}).\n\nTransaction ID: ${result.transactionId || 'N/A'}\nMessage: ${result.message || 'STK Push Initiated'}\n\nBank Response:\n${JSON.stringify(result.raw || result, null, 2)}`);
                if (props.onRefreshData) props.onRefreshData();
            } else {
                alert(`NCBA STK Push failed: ${result.message || 'Unknown error'}\n\nBank Response:\n${JSON.stringify(result.raw || result, null, 2)}`);
            }
        } catch (e: any) {
            console.error("NCBA STK Test Error:", e);
            alert(`NCBA STK Push test failed: ${e.message}`);
        } finally {
            setIsTestingNcba(false);
        }
    };

    const [pendingTransferOtp, setPendingTransferOtp] = useState<{
        request: TransactionOtpRequest;
        payload: {
            transferType: 'b2c' | 'ift';
            recipient: string;
            amount: number;
            beneficiaryName: string;
            narration: string;
            debitAccount: string;
        };
    } | null>(null);

    const executeAuthorizedFundsTransfer = async (otpAuthorizationToken: string) => {
        if (!pendingTransferOtp) return;
        const { payload } = pendingTransferOtp;
        setPendingTransferOtp(null);
        setIsExecutingTransfer(true);
        setNcbaTransferResult(null);
        try {
            const res = await apiService.testNcbaFundsTransfer({
                ...payload,
                requireOtp: true,
                otpAuthorizationToken,
                actorUserId: props.currentUser?.id
            }, localNcbaConfig);

            setNcbaTransferResult(res);
            const ftRef = res.ftReference || res.data?.bankRef || res.txnReferenceNo || '';
            const clientRef = res.clientReference || res.data?.channelRef || res.cbxReferenceNumber || '';
            if (ftRef) setLastNcbaFtRef(ftRef);

            if (res.isDuplicate) {
                alert(`⚠️ Duplicate Reference (Code 115) — Already Processed\n\nOriginal FT Reference: ${ftRef || 'N/A'}\nClient Ref: ${clientRef || 'N/A'}\nMessage: ${res.message || 'Already processed — reconcile on original FT.'}`);
            } else if (res.success || res.succeeded) {
                const ref = ftRef || clientRef || 'ACCEPTED';
                alert(`✅ Transfer Accepted & Posted (Pending Final Confirmation)\n\nFT Reference: ${ref}${clientRef && clientRef !== ref ? `\nClient Ref: ${clientRef}` : ''}\nStatus: ${res.message || 'Accepted'}\n\nPer NCBA V2 Rule R11, click "Check Final Status (Transaction Checker)" below or await callback for final confirmation.`);
                if (props.onRefreshData) props.onRefreshData();
            } else {
                alert(`❌ Transfer Rejected by Bank (${res.statusCode || 'Error'}):\n${res.message || JSON.stringify(res)}`);
            }
        } catch (err: any) {
            console.error('Funds Transfer Error:', err);
            setNcbaTransferResult({ success: false, message: err.message });
            alert(`Transfer Error: ${err.message}`);
        } finally {
            setIsExecutingTransfer(false);
        }
    };

    const handleExecuteFundsTransfer = async () => {
        const debitAcc = (localNcbaConfig.debitAccount || '').trim();
        if (!debitAcc) {
            alert('Debit Account Number is required in the NCBA Open Banking configuration.');
            return;
        }
        const recipient = ncbaTransferRecipient.trim();
        if (!recipient) {
            alert(ncbaTransferType === 'b2c' 
                ? 'Please enter a recipient M-Pesa phone number (e.g. 2547XXXXXXXX).' 
                : 'Please enter a destination NCBA Account Number.');
            return;
        }
        const amt = Number(ncbaTransferAmount);
        if (!amt || amt <= 0) {
            alert('Please enter a valid transfer amount.');
            return;
        }
        if (ncbaTransferType === 'b2c' && amt < 50) {
            alert('NCBA Open Banking B2C requires a minimum transfer amount of KES 50.');
            return;
        }

        const typeLabel = ncbaTransferType === 'b2c' ? 'NCBA M-Pesa B2C Payout' : 'Internal NCBA Bank Transfer (IFT)';
        setPendingTransferOtp({
            request: {
                actorUserId: props.currentUser?.id,
                actorRole: 'super_admin',
                institutionId: 'GLOBAL',
                transferType: ncbaTransferType,
                amount: amt,
                recipient,
                purpose: typeLabel,
                fallbackPhone: props.currentUser?.phoneNumber || companyDetails?.phone,
                fallbackEmail: props.currentUser?.email || companyDetails?.email
            },
            payload: {
                transferType: ncbaTransferType,
                recipient,
                amount: amt,
                beneficiaryName: ncbaBeneficiaryName,
                narration: ncbaTransferNarration,
                debitAccount: debitAcc
            }
        });
    };

    const handleCheckTransactionChecker = async (ftOverride?: string) => {
        const debitAcc = (localNcbaConfig.debitAccount || '').trim();
        if (!debitAcc) {
            alert('Please enter a Debit Account Number in the NCBA Open Banking configuration.');
            return;
        }
        const ftInput = ftOverride || window.prompt('Enter NCBA FT Reference to check on Transaction Checker:', lastNcbaFtRef || '');
        const ftRef = (ftInput || '').trim();
        if (!ftRef) return;
        setLastNcbaFtRef(ftRef);
        setIsCheckingTxStatus(true);
        try {
            const res = await apiService.checkNcbaTransactionChecker(ftRef, debitAcc, localNcbaConfig);
            setNcbaTransferResult(res);
            const badge = res.statusClass === 'final_success'
                ? '✅ FINAL SUCCESS'
                : res.statusClass === 'final_failure'
                    ? '❌ FINAL FAILURE'
                    : res.statusClass === 'not_yet_known'
                        ? '⏳ NOT YET IN BATCH (404)'
                        : '⏳ PENDING (NON-FINAL)';
            alert(
                `${badge}\n\n` +
                `FT Reference: ${res.txnReferenceNo || ftRef}\n` +
                `Client Ref: ${res.cbxReferenceNumber || 'N/A'}\n` +
                `Transaction Status: ${res.transactionStatus || 'N/A'}\n` +
                `isSuccessful: ${String(res.isSuccessful)}\n` +
                `Provider Receipt (thirdPartyId): ${res.thirdPartyId || 'N/A'}\n` +
                `Scheme Status (thirdPartyStatus): ${res.thirdPartyStatus || 'N/A'}`
            );
        } catch (err: any) {
            alert(`Transaction Checker Error: ${err.message}`);
        } finally {
            setIsCheckingTxStatus(false);
        }
    };

    const handleValidateRecipient = async () => {
        const phone = ncbaTransferRecipient.trim();
        if (!phone) {
            alert('Please enter a mobile phone number to validate.');
            return;
        }
        setIsValidatingRecipient(true);
        try {
            const res = await apiService.validateNcbaMpesaRecipient(phone, localNcbaConfig);
            setNcbaTransferResult(res);
            if (res.success || res.succeeded) {
                const noteMsg = res.note ? `\n\nℹ️ Notice: ${res.note}` : '';
                alert(`✅ M-Pesa Validation Successful!\n\nCustomer: ${res.customerMsisdn || phone}\nValidation ID: ${res.validationId || 'N/A'}\nMin Payment: KES ${res.minimumPaymentAmount || 50}${noteMsg}`);
            } else {
                alert(`❌ Validation Failed: ${res.message || JSON.stringify(res)}`);
            }
        } catch (err: any) {
            alert(`Validation Error: ${err.message}`);
        } finally {
            setIsValidatingRecipient(false);
        }
    };

    const handleCheckAccountBalance = async () => {
        const debitAcc = (localNcbaConfig.debitAccount || '').trim();
        if (!debitAcc) {
            alert('Please enter a Debit Account Number in the Open Banking configuration.');
            return;
        }
        setIsCheckingBalance(true);
        try {
            const res = await apiService.getNcbaAccountBalance(debitAcc, localNcbaConfig);
            setNcbaTransferResult(res);
            if (res.success || res.ErrorCode === '000' || res.AvailableBalance !== undefined) {
                const bal = res.AvailableBalance || res.availableBalance || '0.00';
                const curr = res.Currency || 'KES';
                alert(`🏦 NCBA Account Balance:\n\nAccount: ${debitAcc}\nAvailable Balance: ${curr} ${Number(bal).toLocaleString()}\nStatus: Active`);
            } else {
                alert(`Balance Query Failed: ${res.message || res.ErrorMessage || JSON.stringify(res)}`);
            }
        } catch (err: any) {
            alert(`Balance Query Error: ${err.message}`);
        } finally {
            setIsCheckingBalance(false);
        }
    };

    const handleQueryKcbStatus = async (checkoutRequestId: string, overrideConfig?: any, overrideInstitutionId?: string) => {
        setIsTesting(true);
        try {
            const result = await apiService.post('/api/payments/kcb-query', {
                checkoutRequestId,
                config: overrideConfig || (managingKcbFor ? tenantKcbConfig : localKcbConfig),
                institutionId: overrideInstitutionId || managingKcbFor?.id
            });
            if (result.success) {
                const receiptLine = result.mpesaReceiptNumber ? `\nM-Pesa Ref: ${result.mpesaReceiptNumber}` : '';
                alert(`Transaction Status: ${result.status}\nDetails: ${result.message}${receiptLine}\n\nBank Response:\n${JSON.stringify(result.rawResponse || result, null, 2)}`);

                // Persist receipt number into mpesa_transactions if we got one
                if (result.mpesaReceiptNumber) {
                    await apiService.saveModuleRecord('mpesa_transactions', {
                        checkoutRequestId,
                        transactionId: result.mpesaReceiptNumber,
                        status: result.status === 'COMPLETED' ? 'completed' : 'pending'
                    });
                }
                if (props.onRefreshData) props.onRefreshData();
            } else {
                alert(`Query failed: ${result.message || 'Unknown error'}\n\nBank Response:\n${JSON.stringify(result.rawResponse || result, null, 2)}`);
            }
        } catch (e: any) {
            alert(`KCB Query Error: ${e.message}`);
        } finally {
            setIsTesting(false);
        }
    };

    const handleAddShowcaseItem = () => {
        setEditingShowcaseItem({ id: `si_${Date.now()}`, title: '', description: '', imageUrl: '', link: '', category: '' });
        setIsShowcaseItemModalOpen(true);
    };

    const handleSaveShowcaseItem = (item: ShowcaseItem) => {
        const currentItems = localCompanyInfo.showcaseConfig?.items || [];
        const index = currentItems.findIndex(i => i.id === item.id);
        let updatedItems;
        if (index >= 0) {
            updatedItems = [...currentItems];
            updatedItems[index] = item;
        } else {
            updatedItems = [...currentItems, item];
        }
        setLocalCompanyInfo({
            ...localCompanyInfo,
            showcaseConfig: { ...localCompanyInfo.showcaseConfig, items: updatedItems } as any
        });
        setIsShowcaseItemModalOpen(false);
        setEditingShowcaseItem(null);
    };

    const handleDeleteShowcaseItem = (id: string) => {
        const updatedItems = (localCompanyInfo.showcaseConfig?.items || []).filter(i => i.id !== id);
        setLocalCompanyInfo({
            ...localCompanyInfo,
            showcaseConfig: { ...localCompanyInfo.showcaseConfig, items: updatedItems } as any
        });
    };

    const handlePreviewCarInvoice = async (invoice: CarInvoice) => {
        const listing = carListings?.find(l => l.id === invoice.listingId);
        if (!listing) return;
        
        try {
            const uri = await pdfService.generateCarInvoicePdfDataUri(
                invoice,
                listing,
                currentInstitution || institutions[0] || { id: 'superadmin', name: 'EduAI Hub' } as any,
                companyDetails,
                (currentInstitution?.logoUrl || logoUrl || null) as string | null
            );
            setPdfPreviewData({ uri, title: `Invoice ${invoice.invoiceNumber}` });
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            alert("Failed to generate PDF. Please try again.");
        }
    };

    const handlePreviewCarReceipt = async (payment: CarPayment, invoice: CarInvoice) => {
        try {
            const uri = await pdfService.generateCarReceiptPdfDataUri(
                payment,
                invoice,
                currentInstitution || institutions[0] || { id: 'superadmin', name: 'EduAI Hub' } as any,
                companyDetails,
                (currentInstitution?.logoUrl || logoUrl || null) as string | null
            );
            setPdfPreviewData({ uri, title: `Receipt ${payment.receiptNumber}` });
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            alert("Failed to generate PDF. Please try again.");
        }
    };

    const handlePreviewCarAgreement = async (invoice: CarInvoice) => {
        const listing = carListings?.find(l => l.id === invoice.listingId);
        if (!listing) return;
        
        try {
            const uri = await pdfService.generateCarSaleAgreementPdfDataUri(
                invoice,
                listing,
                currentInstitution || institutions[0] || { id: 'superadmin', name: 'EduAI Hub' } as any,
                companyDetails,
                (currentInstitution?.logoUrl || logoUrl || null) as string | null
            );
            setPdfPreviewData({ uri, title: `Agreement ${invoice.invoiceNumber}` });
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            alert("Failed to generate PDF. Please try again.");
        }
    };

    const handleTestEmail = async () => {
        if (!testRecipient || !testRecipient.includes('@')) return alert("Enter a valid email to test.");
        setIsTesting(true);
        try {
            const res = await apiService.sendEmail(testRecipient, "Platform Configuration Test", "This is a test email to verify your SMTP relay settings on the EduAi platform.", localEmailConfig);
            if (res.success) alert("Email sent successfully.");
            else alert(res.message || "Failed to send email. Please check your SMTP settings.");
        } catch (e: any) {
            alert(`SMTP test failed: ${e.message || 'Connection error'}`);
        } finally {
            setIsTesting(false);
        }
    };





    const fullSqlScript = useMemo(() => generateFullSqlScript(), []);

    const semesterSqlPreview = useMemo(() => {
        let sql = `-- Table Schema: semesters\n`;
        return sql;
    }, [semesters]);

    const getFullSqlScriptValue = () => migrationSubTab === 'full' ? fullSqlScript : semesterSqlPreview;

    const handleCopySql = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopyStatus(true);
        setTimeout(() => setCopyStatus(false), 2000);
    };

    const handleDownloadSql = () => {
        const text = getFullSqlScriptValue();
        const fileName = migrationSubTab === 'full' ? 'eduai_schema_latest.sql' : 'eduai_semesters_latest.sql';
        const blob = new Blob([text], { type: 'text/sql' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const [isExportingFullSql, setIsExportingFullSql] = useState(false);
    const [fullSqlExportProgress, setFullSqlExportProgress] = useState<FullSqlBackupProgress | null>(null);
    const [downloadReadyBackup, setDownloadReadyBackup] = useState<FullSqlBackupResult | null>(null);
    const [isBackupReadyModalOpen, setIsBackupReadyModalOpen] = useState(false);
    const [isSqlImportModalOpen, setIsSqlImportModalOpen] = useState(false);

    const handleDownloadFullSqlData = async () => {
        if (isExportingFullSql) return;
        setIsExportingFullSql(true);
        setFullSqlExportProgress({ currentTable: 'Initializing table schemas...', completedTables: 0, totalTables: 100, percent: 0 });
        toastInfo?.("Initiating full multi-tenant PostgreSQL database export...");

        try {
            const inMemoryFallback: Record<string, any[]> = {
                institutions: institutions || props.institutions || [],
                users: users || props.users || [],
                counties: counties || props.counties || [],
                departments: departments || props.departments || [],
                courses: courses || props.courses || [],
                subjects: subjects || props.subjects || [],
                rooms: rooms || props.rooms || [],
                buildings: buildings || props.buildings || [],
                academic_levels: academicLevels || props.academicLevels || [],
                academic_years: academicYears || props.academicYears || [],
                semesters: semesters || props.semesters || [],
                allocation_requests: requests || props.requests || [],
                allocations: allocations || props.allocations || [],
                invoices: invoices || props.invoices || [],
                receipts: receipts || props.receipts || [],
                activity_log: activityLog || props.activityLog || [],
                mpesa_transactions: transactions || props.transactions || [],
                books: (props as any).books || [],
                library_transactions: (props as any).libraryTransactions || (props as any).library_transactions || [],
                student_enrollments: (props as any).studentEnrollments || (props as any).student_enrollments || [],
                fee_structures: (props as any).feeStructures || (props as any).fee_structures || [],
                vote_heads: (props as any).voteHeads || (props as any).vote_heads || []
            };

            const result = await collectAndDownloadFullSqlBackup({
                inMemoryFallback,
                onProgress: (p) => setFullSqlExportProgress(p)
            });

            setDownloadReadyBackup(result);
            setIsBackupReadyModalOpen(true);
            success(`Full database backup compiled: ${result.fileName} (${result.totalRecords.toLocaleString()} records across ${result.totalTables} tables)`);
        } catch (err: any) {
            console.error("[SuperAdminView] Full SQL export failed:", err);
            toastError(err?.message || "Failed to generate full database SQL backup");
        } finally {
            setIsExportingFullSql(false);
            setFullSqlExportProgress(null);
        }
    };

    const handleQuickAction = (tabId: string, settingsSubTab?: string, tTabSub?: 'scheduler' | 'calendar' | 'subjects') => {
        setActiveTab(tabId as any);
        if (settingsSubTab) setRequestedSettingsTab(settingsSubTab);
        if (tTabSub) setTimetableSubTab(tTabSub);
    };

    const handleOpenExtendModal = (inst: Institution) => {
        setExtendingInstitution(inst);
        const currentEnd = (inst as any).subscriptionEndsAt || (inst as any).subscription_ends_at;
        const base = currentEnd ? new Date(currentEnd) : new Date();
        const baseDate = Math.max(base.getTime(), Date.now());
        const defaultTarget = new Date(baseDate + 30 * 24 * 60 * 60 * 1000);
        setCustomExpiryDate(defaultTarget.toISOString().split('T')[0]);
        setExtensionDays(30);
    };

    const handleExtendSubscription = async () => {
        if (!extendingInstitution) return;

        const ext = extendingInstitution as any;
        const isConstituency = !('institutionType' in ext);

        let newEndDate: Date;
        if (customExpiryDate) {
            newEndDate = new Date(`${customExpiryDate}T23:59:59.999Z`);
        } else {
            const currentEnd = ext.subscriptionEndsAt || ext.subscription_ends_at
                ? new Date(ext.subscriptionEndsAt || ext.subscription_ends_at)
                : new Date();
            const baseDate = Math.max(currentEnd.getTime(), Date.now());
            newEndDate = new Date(baseDate + (extensionDays * 24 * 60 * 60 * 1000));
        }

        if (isConstituency) {
            if (!props.onUpdateConstituency) return;
            try {
                await props.onUpdateConstituency(ext.id, {
                    subscriptionEndsAt: newEndDate.toISOString(),
                    subscription_ends_at: newEndDate.toISOString(),
                    status: 'active',
                    isSuspendedForBilling: false,
                    is_suspended_for_billing: false
                });

                if (props.onLogAction) await props.onLogAction(`Manually extended subscription for constituency ${ext.name} to ${newEndDate.toLocaleDateString()}`);

                alert(`Subscription for constituency ${ext.name} extended until ${newEndDate.toLocaleDateString()}`);
                setExtendingInstitution(null);
                setExtensionDays(30);
                setCustomExpiryDate('');
                await fetchConstituenciesData();
            } catch (e) {
                alert("Failed to extend constituency subscription.");
            }
            return;
        }

        if (!props.onUpdateInstitution) return;

        try {
            const newEndDateIso = newEndDate.toISOString();
            await props.onUpdateInstitution(extendingInstitution.id, {
                subscriptionEndsAt: newEndDateIso,
                subscription_ends_at: newEndDateIso,
                trialEndsAt: newEndDateIso,
                trial_ends_at: newEndDateIso,
                status: 'active',
                isSuspendedForBilling: false,
                is_suspended_for_billing: false
            });

            const daysFromNow = Math.max(1, Math.ceil((newEndDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
            await apiService.extendModuleSubscription(extendingInstitution.id, 'all', daysFromNow, 'active', newEndDateIso).catch(() => null);

            if (props.onLogAction) await props.onLogAction(`Manually extended subscription for ${extendingInstitution.name} to ${newEndDate.toLocaleDateString()}`);

            alert(`Subscription for ${extendingInstitution.name} extended until ${newEndDate.toLocaleDateString()}`);
            setExtendingInstitution(null);
            setExtensionDays(30);
            setCustomExpiryDate('');
            if (props.onRefreshData) await props.onRefreshData();
        } catch (e) {
            alert("Failed to extend subscription.");
        }
    };
    const handleVerifyTransaction = async (txn: MpesaTransaction) => {
        if (!window.confirm(`Are you sure you want to MANUALLY verify transaction ${txn.transactionId}? This will mark it as PAID and reactivate the institution account.`)) return;

        try {
            const res = await apiService.verifyMpesaTransaction(txn.id);
            if (res.success) {
                alert(res.message || "Transaction verified successfully.");
                window.location.reload();
            } else {
                alert(`Verification failed: ${res.message}${res.details ? '\n\nDetails: ' + JSON.stringify(res.details) : ''}`);
            }
        } catch (e) {
            alert("An error occurred during verification.");
        }
    };

    const handleDisburseCommission = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!disburseReseller || !disbursementAmount) return;

        setIsDisbursing(true);
        try {
            // 1. Record the transaction
            const transactionData = {
                amount: disbursementAmount,
                phoneNumber: disburseReseller.phoneNumber,
                institutionId: disburseReseller.id,
                payerName: 'Super Admin',
                description: `Commission Payout: ${disbursementRef} ${disbursementNotes ? `(${disbursementNotes})` : ''}`,
                provider: 'mpesa' as const,
                paymentMethod: 'paybill' as const,
                metadata: {
                    type: 'commission_disbursement',
                    ref: disbursementRef,
                    resellerName: disburseReseller.name
                }
            };

            if (props.onAddTransaction) {
                await props.onAddTransaction(transactionData, []);
            }

            // 2. Send SMS Notification
            const smsMessage = `Hello ${disburseReseller.name}, your commission of KES ${disbursementAmount?.toLocaleString()} has been disbursed. Ref: ${disbursementRef}. Thank you for your partnership.`;
            await apiService.sendSms(disburseReseller.phoneNumber, smsMessage, undefined, 1, disburseReseller.id);

            alert(`Commission of KES ${disbursementAmount?.toLocaleString()} disbursed successfully to ${disburseReseller.name}.`);
            setDisburseReseller(null);
            setDisbursementAmount(0);
            setDisbursementRef('');
            setDisbursementNotes('');
        } catch (error: any) {
            console.error("Disbursement Failed:", error);
            alert(`Disbursement failed: ${error.message}`);
        } finally {
            setIsDisbursing(false);
        }
    };

    const handleResetTenantPassword = async (institution: Institution) => {
        if (!institution) return;
        setIsResettingPassword(true);
        try {
            // 1. Identify the primary admin user for this institution (supports retail, hospitality, HIS, PM, schools, etc.)
            const cleanId = (id?: string) => (id || '').trim().replace(/^inst_/, '').toLowerCase();
            const normTargetId = cleanId(institution.id);
            const instEmail = (institution.email || '').trim().toLowerCase();
            const instPhoneDigits = String(institution.phoneNumber || (institution as any).phone_number || '').replace(/\D/g, '');
            const instLast9 = instPhoneDigits.length >= 9 ? instPhoneDigits.slice(-9) : '';

            const isUserForInst = (u: any) => {
                if (!u || u.role === 'super_admin') return false;
                const uInst = u.institutionId || u.institution_id;
                const uBranch = u.branchId || u.branch_id;
                return (
                    uInst === institution.id ||
                    uBranch === institution.id ||
                    (Boolean(normTargetId) && (cleanId(uInst) === normTargetId || cleanId(uBranch) === normTargetId))
                );
            };

            let candidateUsers = (users || []).filter(isUserForInst);

            // If not found in in-memory list (e.g. newly onboarded or uncached retail account), fetch from backend
            if (candidateUsers.length === 0) {
                const fetched = await apiService.fetchModuleRecords<User>('users', institution.id).catch(() => []);
                candidateUsers = (fetched || []).filter(isUserForInst);
            }

            const tenantAdminRoles = [
                'admin', 'institution_admin', 'agency_admin', 'retail_admin', 'retail_agent',
                'owner', 'director', 'managing_director', 'manager', 'operations_manager',
                'head_teacher', 'principal', 'his_admin', 'property_admin', 'cooperative_manager',
                'carwash_admin', 'agrovet_admin', 'church_admin', 'community_admin',
                'campaign_admin', 'restaurant_admin', 'miller_admin', 'reseller', 'county_admin'
            ];
            const excludedPortalRoles = ['student', 'parent', 'customer', 'tenant', 'landlord', 'super_admin'];

            const scoreCandidate = (u: any): number => {
                const uEmail = (u.email || '').trim().toLowerCase();
                const uPhoneDigits = String(u.phoneNumber || u.phone_number || '').replace(/\D/g, '');
                const uLast9 = uPhoneDigits.length >= 9 ? uPhoneDigits.slice(-9) : '';
                const uRole = String(u.role || '').trim().toLowerCase();
                const uRoles: string[] = Array.isArray(u.roles) ? u.roles.map((r: any) => String(r || '').trim().toLowerCase()) : [];

                let score = 0;
                if (instEmail && uEmail === instEmail) score += 100;
                if (instLast9 && uLast9 === instLast9) score += 60;
                if (tenantAdminRoles.includes(uRole) || uRoles.some(r => tenantAdminRoles.includes(r))) score += 40;
                if (uRole === 'admin') score += 10;
                if (u.status !== 'suspended' && u.status !== 'inactive') score += 5;
                if (String(u.email || '').toLowerCase().includes('@demo-') || u.phoneNumber === '0711000000') score -= 50;
                return score;
            };

            const ranked = candidateUsers
                .filter(u => {
                    const uEmail = (u.email || '').trim().toLowerCase();
                    const uRole = String(u.role || '').trim().toLowerCase();
                    const uRoles: string[] = Array.isArray((u as any).roles) ? (u as any).roles.map((r: any) => String(r || '').trim().toLowerCase()) : [];
                    return (
                        (instEmail && uEmail === instEmail) ||
                        tenantAdminRoles.includes(uRole) ||
                        uRoles.some(r => tenantAdminRoles.includes(r)) ||
                        !excludedPortalRoles.includes(uRole)
                    );
                })
                .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));

            const institutionAdmin = ranked[0];

            if (!institutionAdmin) {
                alert(`No primary administrator found for ${institution.name}. Cannot reset password.`);
                return;
            }

            // 2. Generate a new secure password
            const { generateAlphanumericCode } = await import('../utils/stringUtils');
            const newPassword = generateAlphanumericCode(8);

            // 3. Update the password in database
            const adminEmail = (institutionAdmin.email || institution.email || '').trim();
            const adminPhone = (institutionAdmin.phoneNumber || (institutionAdmin as any).phone_number || institution.phoneNumber || '').trim();
            await apiService.saveUser(
                { ...institutionAdmin, password: newPassword, passwordLastUpdated: new Date().toISOString() },
                { strict: true }
            );

            // 4. Notify via SMS if phone number exists
            if (onSendSms && adminPhone) {
                const smsMessage = `CREDENTIAL RESET: Your ${institution.name} admin password has been reset. 
Login: ${adminEmail || adminPhone}
New Pass: ${newPassword}
Please change it after login.`;
                await onSendSms(adminPhone, smsMessage, institution.smsConfig || smsConfig, 1, institution.id);
            }

            // 5. Notify via Email
            if (adminEmail) {
                try {
                    await apiService.sendEmail(
                        adminEmail,
                        'Administrative Password Reset',
                        `Hello ${institutionAdmin.name},\n\nYour administrator password for ${institution.name} has been reset by the System Super Admin.\n\nNew Credentials:\nEmail: ${adminEmail}\nPassword: ${newPassword}\n\nPlease log in and update your password immediately.\n\nRegards,\nEduAi Support Team`,
                        localEmailConfig
                    );
                } catch (emailErr) {
                    console.warn("Failed to send reset email:", emailErr);
                }
            }

            // 6. Log the action
            if (props.onLogAction) {
                await props.onLogAction(`Reset administrative password for ${institution.name} (${adminEmail || adminPhone})`);
            }

            alert(`Password for ${institutionAdmin.name} has been reset successfully. Notifications dispatched via SMS and Email.`);
            setResettingPasswordFor(null);
        } catch (error: any) {
            console.error("Password reset error:", error);
            alert(`Failed to reset password: ${error.message || 'Database error'}`);
        } finally {
            setIsResettingPassword(false);
        }
    };

    const handleAddInstitutionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newInstData.name && newInstData.email && newInstData.phoneNumber) {
            try {
                // Basic validation
                const isReseller = newInstData.institutionType === 'Reseller';
                if (props.onAddInstitution) {
                    await props.onAddInstitution({
                        name: newInstData.name,
                        email: newInstData.email,
                        phoneNumber: newInstData.phoneNumber,
                        institutionType: newInstData.institutionType,
                        category: newInstData.category,
                        ...(newInstData.institutionType === 'Education' ? {
                            schoolOwnership: newInstData.schoolOwnership,
                            school_ownership: newInstData.schoolOwnership
                        } : {}),
                        businessSubType: newInstData.category, // Mirror for legacy support
                        countyId: newInstData.countyId || undefined,
                        resellerId: isReseller ? undefined : (newInstData.resellerId || undefined),
                        reseller_id: isReseller ? undefined : (newInstData.resellerId || undefined),
                        status: 'active',
                        trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                        subscriptionEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                        institutionCode: `INST-${Date.now().toString().slice(-4)}`,
                        themeColor: '#4f46e5',
                        logoUrl: null,
                        useAllocationRequests: true,
                        smsConfig: props.smsConfig
                    });
                }
                setIsAddingInstitution(false);
                setNewInstData({ name: '', email: '', phoneNumber: '', institutionType: 'Education', category: 'University', schoolOwnership: 'Public', businessSubType: 'University', countyId: '', resellerId: '' });
                alert("New institution tenant created successfully.");
            } catch (err: any) {
                console.error("Failed to add institution:", err);
                alert(`Failed to add institution: ${err.message || 'Unknown error'}`);
            }
        } else {
            alert("Please fill in all required fields.");
        }
    };

    const tabs = [
        { key: 'dashboard', label: 'Dashboard', icon: <ChartPieIcon className="w-5 h-5 mr-2" /> },
        { key: 'treasury', label: 'Treasury & Statements', icon: <BanknotesIcon className="w-5 h-5 mr-2 text-emerald-400" /> },
        { key: 'institutions', label: 'Institutions', icon: <BuildingOfficeIcon className="w-5 h-5 mr-2" /> },
        { key: 'adoption', label: 'Adoption Monitor', icon: <ArrowTrendingUpIcon className="w-5 h-5 mr-2" /> },
        { key: 'photo_marketplace', label: 'Photo Marketplace', icon: <Camera className="w-5 h-5 mr-2 text-amber-400" /> },
        { key: 'marketing', label: 'Marketing', icon: <MegaphoneIcon className="w-5 h-5 mr-2" /> },
        { key: 'academics', label: 'Academics', icon: <AcademicCapIcon className="w-5 h-5 mr-2" /> },
        { key: 'hospitality', label: 'Hospitality Hub', icon: <Palmtree className="w-5 h-5 mr-2" /> },
        { key: 'auto_marketplace', label: 'Auto Marketplace', icon: <CarIcon className="w-5 h-5 mr-2" /> },
        { key: 'external_module', label: 'External', icon: <SparklesIcon className="w-5 h-5 mr-2" /> },
        { key: 'all_users', label: 'Global Users', icon: <UserGroupIcon className="w-5 h-5 mr-2" /> },
        { key: 'communications', label: 'Communications', icon: <ChatBubbleBottomCenterTextIcon className="w-5 h-5 mr-2" /> },
        { key: 'integrations', label: 'WhatsApp Gateway', icon: <ChatBubbleBottomCenterTextIcon className="w-5 h-5 mr-2 text-emerald-400" /> },
        { key: 'dahua_biometrics', label: 'Dahua Biometrics', icon: <FingerPrintIcon className="w-5 h-5 mr-2 text-violet-400" /> },
        { key: 'user_activity', label: 'Audit Trail', icon: <ClipboardListIcon className="w-5 h-5 mr-2" /> },
        { key: 'demo_requests', label: 'Demo Leads', icon: <CalendarIcon className="w-5 h-5 mr-2" /> },
        { key: 'lead_scout', label: 'Gemini 1.5 Scout', icon: <SparklesIcon className="w-5 h-5 mr-2 text-indigo-500" /> },
        { key: 'settings', label: 'Global Config', icon: <Cog8ToothIcon className="w-5 h-5 mr-2" /> },
        { key: 'reports', label: 'Reports', icon: <ChartBarIcon className="w-5 h-5 mr-2" /> },
        { key: 'portal_links', label: 'Portal Links', icon: <GlobeAltIcon className="w-5 h-5 mr-2 text-emerald-500" /> },
        { key: 'expenses', label: 'Expense Manager', icon: <CreditCardIcon className="w-5 h-5 mr-2 text-rose-500" /> },
        { key: 'pocket_money', label: 'Pocket Money', icon: <BanknotesIcon className="w-5 h-5 mr-2 text-emerald-500" /> },
        { key: 'latency', label: 'System Latency', icon: <Activity className="w-5 h-5 mr-2 text-cyan-400" /> },
    ];



    const handleProcessWithdrawal = async (request: CommissionWithdrawalRequest, action: 'approve' | 'reject') => {
        setIsProcessingWithdrawal(true);
        try {
            const updatedRequest: CommissionWithdrawalRequest = {
                ...request,
                status: action === 'approve' ? 'approved' : 'rejected',
                processedAt: new Date().toISOString()
            };

            await apiService.saveModuleRecord('commission_withdrawal_requests', updatedRequest);

            if (action === 'approve') {
                // Create a payout transaction record
                if (props.onAddTransaction) await props.onAddTransaction({
                    amount: request.amount,
                    phoneNumber: '', // We don't have reseller phone here easily but it's optional for payout
                    institutionId: request.resellerId,
                    payerName: 'System Disbursement',
                    description: `Commission Payout - Ref: ${request.id}`,
                    provider: 'mpesa' as const,
                    paymentMethod: 'paybill' as const,
                    metadata: { type: 'commission_payout', requestId: request.id }
                }, []);
            }

            setWithdrawalRequests(prev => prev.map(r => r.id === request.id ? updatedRequest : r));
            onRefreshData?.();
            alert(`Withdrawal request ${action}ed successfully.`);
        } catch (error: any) {
            console.error("Failed to process withdrawal:", error);
            alert(`Error processing withdrawal: ${error.message}`);
        } finally {
            setIsProcessingWithdrawal(false);
        }
    };

    const stats = useMemo(() => {
        const pendingCount = (requests || []).filter(r => r && (r.status === 'pending' || r.status === 'hod_approved')).length;
        const changesCount = (requests || []).filter(r => r && r.status === 'change_request_pending').length;
        const deallocCount = (requests || []).filter(r => r && r.status === 'deallocation_pending').length;
        return { pendingCount, changesCount, deallocCount, totalActionable: pendingCount + changesCount + deallocCount };
    }, [requests]);

    const isSchool = useMemo(() => isSchoolInstitution(currentInstitution), [currentInstitution]);
    const isTargetDS = useMemo(() => isDSInstitution(selectedTenantForPerspective || currentInstitution), [selectedTenantForPerspective, currentInstitution]);

    const perspectiveOptions = [
        { 
            role: 'admin', 
            label: isTargetDS ? 'Driving School Admin' : 'Timetable', 
            icon: isTargetDS ? <TruckIcon className="w-6 h-6" /> : <BuildingOfficeIcon className="w-6 h-6" />, 
            color: isTargetDS ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-600' 
        },
        { 
            role: 'driving_instructor', 
            label: 'Driving Instructor', 
            icon: <TruckIcon className="w-6 h-6" />, 
            color: 'bg-teal-50 text-teal-700' 
        },
        { role: 'head_teacher', label: 'Principal Portal', icon: <UserGroupIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-700' },
        { role: 'academics_officer', label: 'Academics Module', icon: <AcademicCapIcon className="w-6 h-6" />, color: 'bg-violet-50 text-violet-600' },
        { role: 'security', label: isTargetDS ? 'Gate / Security' : 'Security Module', icon: <ShieldIcon className="w-6 h-6" />, color: 'bg-red-50 text-red-600' },
        { role: 'store', label: isTargetDS ? 'Fleet & Parts Inventory' : 'Inventory Module', icon: <ArchiveBoxIcon className="w-6 h-6" />, color: 'bg-emerald-50 text-emerald-600' },
        { role: 'transport_admin', label: 'Transport Module', icon: <TruckIcon className="w-6 h-6" />, color: 'bg-orange-50 text-orange-600' },
        { role: 'transport_assistant', label: 'Transport Assistant', icon: <MapPinIcon className="w-6 h-6" />, color: 'bg-teal-50 text-teal-600' },
        { role: 'boarding_master', label: 'Boarding Module', icon: <BedIcon className="w-6 h-6" />, color: 'bg-blue-50 text-blue-600' },
        { role: 'info_desk', label: 'Info Desk Module', icon: <ChatBubbleBottomCenterTextIcon className="w-6 h-6" />, color: 'bg-sky-50 text-sky-600' },
        { role: 'librarian', label: 'Library Module', icon: <BookOpenIcon className="w-6 h-6" />, color: 'bg-purple-50 text-purple-600' },
        { role: 'parent', label: 'Parent Portal', icon: <UserGroupIcon className="w-6 h-6" />, color: 'bg-rose-50 text-rose-600' },
        { role: 'student', label: isTargetDS ? 'Learner Driver Portal' : 'Student Portal', icon: <AcademicCapIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'lecturer', label: isSchool ? 'Teacher Portal' : 'Lecturer Portal', icon: <UserIcon className="w-6 h-6" />, color: 'bg-amber-50 text-amber-600' },
        { role: 'agrovet_admin', label: 'Agrovet Module', icon: <BeakerIcon className="w-6 h-6" />, color: 'bg-green-50 text-green-600' },
        { role: 'property_admin', label: 'Property Module', icon: <HomeIcon className="w-6 h-6" />, color: 'bg-cyan-50 text-cyan-600' },
        { role: 'carwash_admin', label: 'Car Wash Module', icon: <SparklesIcon className="w-6 h-6" />, color: 'bg-blue-50 text-blue-400' },
        { role: 'his_admin', label: 'Health System', icon: <SparklesIcon className="w-6 h-6" />, color: 'bg-teal-50 text-teal-600' },
        { role: 'pharmacy_admin', label: 'Modern Pharmacy', icon: <CrossIcon className="w-6 h-6" />, color: 'bg-emerald-50 text-emerald-600' },
        { role: 'cooperative_manager', label: 'Cooperative Module', icon: <BuildingOfficeIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'coop_chairman', label: 'Coop Chairman (Approvals)', icon: <CheckCircleIcon className="w-5 h-5 text-indigo-600" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'farmer', label: 'Farmer Portal', icon: <UserGroupIcon className="w-5 h-5 text-emerald-600" />, color: 'bg-emerald-50 text-emerald-600' },
        { role: 'rider', label: 'Rider Portal', icon: <TruckIcon className="w-6 h-6" />, color: 'bg-orange-50 text-orange-600' },
        { role: 'family_admin', label: 'Family & Heritage', icon: <History className="w-6 h-6" />, color: 'bg-amber-50 text-amber-600' },
        { role: 'church_admin', label: 'Church System', icon: <BuildingOfficeIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-700' },
        { role: 'alumni_admin', label: 'Alumnae Network', icon: <UserGroupIcon className="w-6 h-6" />, color: 'bg-indigo-50 text-indigo-600' },
        { role: 'campaign_admin', label: 'Political Campaign', icon: <MegaphoneIcon className="w-6 h-6" />, color: 'bg-rose-50 text-rose-600' },
        { role: 'marketplace', label: 'Public Marketplace', icon: <ShoppingCartIcon className="w-6 h-6" />, color: 'bg-orange-50 text-orange-600', isService: true }
    ].filter(opt => {
        const isDS = isDSInstitution(selectedTenantForPerspective);
        if (isDS) {
            return ['admin', 'driving_instructor', 'student', 'security', 'store'].includes(opt.role);
        }

        const instType = selectedTenantForPerspective?.institutionType;
        const subType = selectedTenantForPerspective?.businessSubType;
        const category = (selectedTenantForPerspective as any)?.category;
        
        const isEdu = instType === 'Education' || ['Primary', 'Secondary', 'University', 'College', 'Institute', 'Polytechnic', 'ECD', 'International', 'TVET', 'Kindergarten'].includes(instType || '');
        const isChurch = instType === 'Church' || subType === 'Church';
        const isPolitics = instType === 'Political Campaign' || category === 'Political Campaign';
        
        if (opt.role === 'alumni_admin') return isEdu;
        if (opt.role === 'campaign_admin') return isPolitics;

        // Only show Health System perspective for HIS institutions
        if (opt.role === 'his_admin') {
            return instType === 'HIS';
        }

        // Show Church perspective for Church institutions OR for Super Admin simulation
        if (opt.role === 'church_admin') {
            return true; // Super Admins should always see all simulation options
        }

        if (isEdu) {
            const eduAllowed = [
                'admin', 'principal', 'headmaster', 'headmistress', 'head_teacher', 'managing_director', 'hoi',
                'school_admin', 'group_admin', 'school_group_admin', 'dean', 'director',
                'deputy', 'dos', 'hod', 'tto',
                'academics_officer', 'finance', 'finance_officer', 'security', 'store',
                'transport_admin', 'transport_assistant', 'boarding_master', 'info_desk',
                'librarian', 'parent', 'student', 'lecturer', 'teacher', 'practice_teacher', 'alumni_admin'
            ];
            return eduAllowed.includes(opt.role);
        }

        if (instType === 'Cooperative') {
            return ['cooperative_manager', 'coop_chairman', 'farmer', 'rider', 'agrovet_admin', 'marketplace'].includes(opt.role);
        }

        return true;
    });

    const activeRole = currentUser?.role;
    const isAdminCatchAll = [
        'admin', 'principal', 'headmaster', 'headmistress', 'head_teacher', 'managing_director', 'hoi',
        'school_admin', 'group_admin', 'school_group_admin', 'dean', 'director',
        'deputy', 'dos', 'hod', 'tto', 'retail_agent', 'field_agent', 'reseller', 'store', 'supplier', 'staff', 'driving_instructor'
    ].includes(activeRole || '');

    // Render logic moved from App.tsx into component to reuse for perspective switching
    // Wrapped in Suspense to handle lazy loading
    if (activeRole === 'student') {
        return (
            <React.Suspense fallback={<div className="flex h-screen items-center justify-center bg-white dark:bg-slate-900"><div className="w-12 h-12 border-4 border-indigo-50 border-t-transparent rounded-full animate-spin"></div></div>}>
                <StudentView 
                    user={currentUser} 
                    users={users} 
                    courses={courses} 
                    subjects={subjects} 
                    rooms={rooms} 
                    onExitPerspective={props.onSwitchPerspective ? () => props.onSwitchPerspective!(null as any) : undefined} 
                    enrollmentRequests={enrollmentRequests} 
                    generatedTimetable={generatedTimetable} 
                    examTimetable={examTimetable} 
                    getSubjectById={props.getSubjectById || ((id: string) => undefined)} 
                    getRoomById={props.getRoomById || ((id: string) => undefined)} 
                    getLecturerById={props.getLecturerById || ((id: string) => undefined)} 
                    timetableSettings={timetableSettings || INITIAL_TIMETABLE_SETTINGS} 
                    studentCheckIns={props.studentCheckIns || {}} 
                    onStudentLessonCheckIn={props.onAddTransaction as any} 
                    letterheadConfig={letterheadConfig || { headerImageUrl: null, stampImageUrl: null }} 
                    footerImageUrl={footerImageUrl || null} 
                    logoUrl={logoUrl || null} 
                    buildings={buildings} 
                    onAddParent={props.onAddParent as any} 
                    onDeleteParent={props.onDeleteParent as any} 
                    departments={departments} 
                    onSubmitEnrollmentRequest={async (sids: string[], sig: string | null) => { }} 
                    assignments={assignments} 
                    submissions={submissions} 
                    onAddSubmission={async (d: any) => { await apiService.saveModuleRecord('submissions', { ...d, id: `subm_${Date.now()}`, institutionId: currentUser.institutionId }); }} 
                    lessonRatings={lessonRatings} 
                    onAddLessonRating={() => { }} 
                    onRateLesson={() => { }} 
                    onAddFeedback={() => { }} 
                    feedbackSubmissions={feedbackSubmissions} 
                    studentAbsenceRequests={studentAbsenceRequests} 
                    onSubmitStudentAbsenceRequest={() => { }} 
                    finalTimetableUrl={finalTimetableUrl || null} 
                    taAssignments={props.onUpdateFeeStructures as any} 
                    userTasks={userTasks} 
                    onAddTask={() => { }} 
                    onUpdateTask={() => { }} 
                    onDeleteTask={() => { }} 
                    currentInstitution={currentInstitution || institutions[0]} 
                    assessments={assessments} 
                    assessmentMarks={assessmentMarks} 
                    studentAttendances={studentAttendances || []} 
                    books={[]}
                />
            </React.Suspense>
        );
    }

    if (activeRole === 'academics_officer') {
        return (
            <React.Suspense fallback={<div className="flex h-screen items-center justify-center bg-white dark:bg-slate-900"><div className="w-12 h-12 border-4 border-indigo-50 border-t-transparent rounded-full animate-spin"></div></div>}>
                <AcademicsOfficerView {...{ currentUser, subjects, onUpdateSubject: props.onUpdateSubject as any, courses, onUpdateCourse: props.onUpdateCourse, users, rooms, onUpdateRoom: props.onUpdateRoom, onDeleteRoom: props.onDeleteRoom, onAddRoom: props.onAddRoom, departments, onAddDepartment: props.onAddDepartment, onUpdateDepartment: props.onUpdateDepartment, onDeleteDepartment: props.onDeleteDepartment, onImportDepartments: props.onImportDepartments, activeAcademicYear, activeSemester, onExamTimetableGenerated: async (entries: any, ay: any, sem: any) => apiService.saveExamTimetable(currentUser!.institutionId, ay, sem, entries), examTimetable, getSubjectById: props.getSubjectById || ((id: string) => undefined), getLecturerById: props.getLecturerById || ((id: string) => undefined), getRoomById: props.getRoomById || ((id: string) => undefined), courseSizes, academicYears, semesters, timetableSettings: timetableSettings!, buildings, onUpdateBuilding: props.onUpdateBuilding, onDeleteBuilding: props.onDeleteBuilding, onAddBuilding: props.onAddBuilding, academicLevels, letterheadConfig, logoUrl, footerImageUrl, onUpdateLogo: props.onUpdateLogo as any, onUpdateFooterImage: props.onUpdateFooterImage as any, onSaveLetterheadConfig: props.onSaveLetterheadConfig as any, onUpdateInstitution: props.onUpdateInstitution as any, emailConfig, onSaveEmailConfig: props.onSaveEmailConfig as any, onSendTestEmail: props.onSendTestEmail as any, currentInstitution, examTimetableSettings: examTimetableSettings || INITIAL_EXAM_TIMETABLE_SETTINGS, onSaveExamTimetableSettings: props.onSaveExamTimetableSettings as any, onAddAcademicYear: props.onAddAcademicYear, onUpdateAcademicYear: props.onUpdateAcademicYear, onDeleteAcademicYear: props.onDeleteAcademicYear, onAddSemester: props.onAddSemester, onUpdateSemester: props.onUpdateSemester, onDeleteSemester: props.onDeleteSemester, onSaveTimetableSettings: props.onSaveTimetableSettings, onImportRooms: props.onImportRooms, smsConfig: smsConfig as any, themeColor, allocations, timeOffRequests, lessonRatings, assessments: props.assessments, marks: props.assessmentMarks as any, activityLog: props.activityLog, incidents: props.incidents, onAddIncident: props.onAddIncident } as any} />
            </React.Suspense>
        );
    }

    if (activeRole === 'parent') {
        return (
            <React.Suspense fallback={<div className="flex h-screen items-center justify-center bg-white dark:bg-slate-900"><div className="w-12 h-12 border-4 border-indigo-50 border-t-transparent rounded-full animate-spin"></div></div>}>
                <ParentView
                    user={currentUser}
                    users={users}
                    courses={courses}
                    studentAttendances={studentAttendances}
                    generatedTimetable={generatedTimetable}
                    subjects={subjects}
                    getSubjectById={props.getSubjectById || ((id: string) => undefined)}
                    getLecturerById={props.getLecturerById || ((id: string) => undefined)}
                    getRoomById={props.getRoomById || ((id: string) => undefined)}
                    timetableSettings={timetableSettings!}
                    buildings={buildings}
                    studentCheckIns={studentCheckIns}
                    leaveOutRequests={props.leaveOutRequests || []}
                    onUpdateLeaveOut={async (id, data) => {
                        const req = (props.leaveOutRequests || []).find(r => r.id === id);
                        if (req) {
                            await apiService.saveModuleRecord('leave_out_requests', { ...req, ...data, updatedAt: new Date().toISOString() });
                            if (props.onLogAction) await props.onLogAction(`Updated leave out request ${id}`);
                        }
                    }}
                    transportOnboarding={props.transportOnboarding || []}
                    vehicles={props.vehicles || []}
                    onConfirmTransport={async (recordId) => {
                        await apiService.saveModuleRecord('transport_onboarding', { id: recordId, status: 'received', receivedAt: new Date().toISOString() });
                        if (props.onLogAction) await props.onLogAction(`Parent confirmed transport receipt for record ${recordId}`);
                    }}
                    transportAlerts={(props as any).transportAlerts || []}
                    onAcknowledgeAlert={(id, parentId) => {
                        console.log(`[SuperAdmin Parent Sim] Alert ${id} acknowledged by ${parentId}`);
                    }}
                    transportInvoices={(props as any).transportInvoices || []}
                    assessments={props.assessments || []}
                    assessmentMarks={props.assessmentMarks || []}
                    isSimulatorMode={true}
                />
            </React.Suspense>
        );
    }

    if (activeRole && isAdminCatchAll) {
        return (
            <React.Suspense fallback={<div className="flex h-screen items-center justify-center bg-white dark:bg-slate-900"><div className="w-12 h-12 border-4 border-indigo-50 border-t-transparent rounded-full animate-spin"></div></div>}>
                <AdminView
                    {...props}
                    allTimetableEntries={props.allTimetableEntries || []}
                    coopFarmers={props.coopFarmers || []}
                    coopCollections={props.coopCollections || []}
                    coopRiders={props.coopRiders || []}
                    coopAgrovetInventory={props.coopAgrovetInventory || []}
                    coopAgrovetSales={props.coopAgrovetSales || []}
                    saccoAccounts={props.saccoAccounts || []}
                    saccoTransactions={props.saccoTransactions || []}
                    coopPayouts={props.coopPayouts || []}
                    coopExpenses={props.coopExpenses || []}
                    coopIncome={props.coopIncome || []}
                    retailStores={props.retailStores || []}
                    inventory={props.inventory || []}
                    suppliers={props.suppliers || []}
                    retailExpenses={props.retailExpenses || []}
                    vehicles={props.vehicles || []}
                    transportOnboarding={props.transportOnboarding || []}
                    vehicleLogs={props.vehicleLogs || []}
                    requests={requests || []}
                    enrollmentRequests={enrollmentRequests}
                    onUpdateRequest={props.onUpdateRequest}
                    onWithdrawRequest={props.onWithdrawRequestStatus}
                    onAddUser={props.onAddUser || (async () => { })}
                    onEditUser={props.onEditUser || (async () => { })}
                    onDeleteUser={props.onDeleteUser || (async () => { })}
                    onImportUsers={props.onImportUsers || (async () => { })}
                    onImportStudents={props.onImportStudents || (async () => { })}
                    onTimetableGenerated={props.onTimetableGenerated || (async () => { })}
                    onExamTimetableGenerated={props.onExamTimetableGenerated || (async () => { })}
                    onAddFarmer={props.onAddFarmer || (async () => { })}
                    onLogCollection={props.onLogCollection || (async () => { })}
                    onAddRider={props.onAddRider || (async () => { })}
                    onConfirmCollection={props.onConfirmCollection || (async (_id: string, _qty: number) => { })}
                    onApproveCollection={props.onApproveCollection || (async (_id: string, _status: 'approved' | 'rejected') => { })}
                    onAddInstitution={props.onAddInstitution || (() => { })}
                    onDeleteInstitution={props.onDeleteInstitution || (() => { })}
                    onToggleInstitutionStatus={props.onToggleInstitutionStatus || (() => { })}
                    onLoginAsAdmin={props.onLoginAsAdmin || (() => { })}
                    onGenerateReceipt={props.onGenerateReceipt || (() => { })}
                    notifications={props.notifications || []}
                    onAddTimeOffRequest={props.onAddTimeOffRequest || (async () => { })}
                    onLogAction={props.onLogAction || (async () => { })}
                />
            </React.Suspense>
        );
    }

    if (activeRole === 'lecturer' || activeRole === 'teacher') {
        return (
            <React.Suspense fallback={<div className="flex h-screen items-center justify-center bg-white dark:bg-slate-900"><div className="w-12 h-12 border-4 border-indigo-50 border-t-transparent rounded-full animate-spin"></div></div>}>
                <LecturerView
                    {...(props as any)}
                    currentInstitution={(props as any).currentInstitution || (props as any).activeInstitution}
                    assignments={assignments}
                    submissions={submissions}
                    onAddAssignment={props.onAddAssignment as any}
                    onDeleteAssignment={props.onDeleteAssignment as any}
                    onUpdateSubmission={props.onUpdateSubmission as any}
                    assessments={assessments}
                    assessmentMarks={assessmentMarks}
                    onAddAssessment={props.onAddAssessment as any}
                    onDeleteAssessment={props.onDeleteAssessment as any}
                    onSaveAssessmentMarks={props.onSaveAssessmentMarks as any}
                />
            </React.Suspense>
        );
    }

    // Super Admin View (Default Fallback)
    return (
        <div className="min-h-screen bg-[#020617] text-slate-100 p-6 md:p-10 font-sans selection:bg-indigo-500/30">
            {/* ── Cyber Command Header ── */}
            <div className="sticky top-0 z-30 flex flex-col md:flex-row items-center justify-between mb-12 p-3 bg-slate-900/40 backdrop-blur-3xl border border-white/5 rounded-[2.5rem] shadow-2xl shadow-indigo-500/10 gap-6">
                <div className="flex items-center gap-6 px-6">
                    <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/40">
                        <ShieldCheckIcon className="w-8 h-8 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black uppercase tracking-tighter text-white">
                            Cyber <span className="text-indigo-400 italic">Command</span>
                        </h1>
                        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Root Infrastructure Console</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar-horizontal w-full md:w-auto px-4 md:px-0 pb-2">
                    {tabs.map((tab) => (
                        <button
                            key={tab.key}
                            onClick={() => {
                                setActiveTab(tab.key as any);
                                if (tab.key !== 'settings') setRequestedSettingsTab(undefined);
                            }}
                            className={`flex items-center gap-3 py-4 px-8 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all whitespace-nowrap group/tab ${activeTab === tab.key
                                ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-500/40 scale-105'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                                }`}
                        >
                            <span className={`${activeTab === tab.key ? 'text-white' : 'text-indigo-400 group-hover:scale-110 transition-transform'}`}>
                                {tab.icon}
                            </span>
                            {tab.label}
                            {tab.key === 'interactions' && stats.totalActionable > 0 && (
                                <span className="bg-rose-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg animate-pulse ml-1">
                                    {stats.totalActionable}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            <main className="animate-fade-in">
                {activeTab === 'dashboard' && (
                    <div className="space-y-6">
                        {/* stats.totalActionable alert hidden as per request to hide interactions */}

                        <div className="bg-slate-950 p-12 rounded-[3.5rem] text-white shadow-2xl border border-white/5 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full -translate-y-48 translate-x-48 blur-[100px] group-hover:bg-indigo-600/20 transition-all duration-700"></div>
                            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-10">
                                <div className="space-y-4 text-center md:text-left">
                                    <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 backdrop-blur-md">
                                        <SparklesIcon className="w-4 h-4" />
                                        Advanced Infrastructure Hub
                                    </div>
                                    <h2 className="text-5xl font-black tracking-tighter uppercase leading-none">
                                        System <span className="text-indigo-500 italic">Simulation</span>
                                    </h2>
                                    <p className="text-slate-400 font-medium max-w-xl text-lg">
                                        Deploy virtual environments and simulate specialized modules across the entire EduAI ecosystem to verify integrity.
                                    </p>
                                </div>
                                <div className="flex flex-col sm:flex-row items-center gap-4 w-full md:w-auto">
                                    <button
                                        onClick={handleDownloadFullSqlData}
                                        disabled={isExportingFullSql}
                                        className="w-full sm:w-auto bg-slate-900/90 hover:bg-slate-800 text-white font-black text-[10px] uppercase tracking-[0.25em] px-8 py-5 rounded-[2rem] transition-all shadow-2xl border border-indigo-500/30 active:scale-95 whitespace-nowrap flex items-center justify-center gap-3 disabled:opacity-50"
                                    >
                                        {isExportingFullSql ? <ArrowPathIcon className="w-4 h-4 animate-spin text-indigo-400" /> : <Database className="w-4 h-4 text-indigo-400" />}
                                        {isExportingFullSql ? `Exporting SQL (${fullSqlExportProgress?.percent || 0}%)...` : 'Download Full SQL Data'}
                                    </button>
                                    <button
                                        onClick={() => {
                                            const demoInst = institutions.find(i => i.institutionCode === 'INST001') || institutions[0];
                                            setSelectedTenantForPerspective(demoInst);
                                            setIsPerspectiveModalOpen(true);
                                        }}
                                        className="w-full sm:w-auto bg-indigo-600 text-white hover:bg-indigo-500 font-black text-[10px] uppercase tracking-[0.3em] px-10 py-5 rounded-[2rem] transition-all shadow-2xl shadow-indigo-500/40 active:scale-95 whitespace-nowrap border border-indigo-400/20"
                                    >
                                        Launch Virtual Console
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <UserGroupIcon className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Network Faculty</h3>
                                <p className="text-5xl font-black text-white tracking-tighter">
                                    {(props.users || []).filter(u => u && u.role !== 'student' && u.role !== 'super_admin').length}
                                </p>
                            </div>
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <Database className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Registry Load</h3>
                                <div className="flex flex-col">
                                    <p className="text-5xl font-black text-indigo-500 tracking-tighter">
                                        {Math.max(
                                            (props.allocations || []).length,
                                            (props.subjects || []).length,
                                            (props.courses || []).length
                                        )}
                                    </p>
                                    <p className="text-[10px] font-black text-indigo-400/60 uppercase tracking-widest mt-2">
                                        Active Academic Units
                                    </p>
                                </div>
                            </div>
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <AcademicCapIcon className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Total Learners</h3>
                                <p className="text-5xl font-black text-white tracking-tighter">
                                    {(props.users || []).filter(u => u && ['student', 'learner', 'pupil', 'scholar'].includes((u.role || '').toLowerCase())).length}
                                </p>
                            </div>
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <Zap className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">SMS Liquidity</h3>
                                <p className={`text-5xl font-black tracking-tighter ${(institutions || []).reduce((sum, inst) => sum + (inst.smsBalance ?? 0), 0) < 500
                                    ? 'text-amber-500'
                                    : 'text-sky-500'
                                    }`}>
                                    {(institutions || []).reduce((sum, inst) => sum + (inst.smsBalance ?? 0), 0)?.toLocaleString()}
                                </p>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-2 italic">Aggregated Units</p>
                            </div>
                        </div>


                        <div className="bg-slate-900/40 p-12 rounded-[3.5rem] border border-white/5 shadow-2xl backdrop-blur-xl">
                            <h3 className="text-2xl font-black tracking-tighter uppercase mb-10 flex items-center gap-4 text-white">
                                <div className="w-2 h-8 bg-indigo-500 rounded-full"></div>
                                Command Center <span className="text-indigo-500 italic">Directives</span>
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
                                <button
                                    onClick={handleDownloadFullSqlData}
                                    disabled={isExportingFullSql}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all group text-left shadow-xl disabled:opacity-50"
                                >
                                    <div className="p-4 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        {isExportingFullSql ? <ArrowPathIcon className="w-6 h-6 animate-spin" /> : <Database className="w-6 h-6" />}
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">Full SQL Backup</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">
                                        {isExportingFullSql ? `Exporting (${fullSqlExportProgress?.percent || 0}%)` : 'Download Live SQL Dump'}
                                    </p>
                                </button>
                                <button
                                    onClick={() => setActiveTab('institutions')}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all group text-left shadow-xl"
                                >
                                    <div className="p-4 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        <BuildingOfficeIcon className="w-6 h-6" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">Tenant Manager</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">Deploy Infrastructure</p>
                                </button>
                                <button
                                    onClick={() => setActiveTab('all_users')}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all group text-left shadow-xl"
                                >
                                    <div className="p-4 bg-emerald-600 rounded-2xl shadow-2xl shadow-emerald-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        <UserGroupIcon className="w-6 h-6" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">User Directory</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">Global Identity</p>
                                </button>
                                <button
                                    onClick={() => setActiveTab('reports')}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-sky-500/50 hover:bg-sky-500/5 transition-all group text-left shadow-xl"
                                >
                                    <div className="p-4 bg-sky-600 rounded-2xl shadow-2xl shadow-sky-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        <ChartBarIcon className="w-6 h-6" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">System Analytics</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">Core Performance</p>
                                </button>
                                <button
                                    onClick={() => {
                                        const systemInst = (institutions || []).find(i => i.id === 'SYSTEM' || i.name.toLowerCase().includes('system') || i.name.toLowerCase().includes('eduai'));
                                        if (systemInst) {
                                            onLoginAsAdmin?.(systemInst.id);
                                        } else if (institutions.length > 0) {
                                            onLoginAsAdmin?.(institutions[0].id);
                                        }
                                    }}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-amber-500/50 hover:bg-amber-500/5 transition-all group text-left shadow-xl"
                                >
                                    <div className="p-4 bg-amber-600 rounded-2xl shadow-2xl shadow-amber-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        <SparklesIcon className="w-6 h-6" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">Admin Dashboard</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">Institutional ERP</p>
                                </button>
                                <button
                                    onClick={() => setRequestedSettingsTab('billing')}
                                    className="flex flex-col items-start p-8 bg-slate-900/80 rounded-[2.5rem] border border-white/5 hover:border-rose-500/50 hover:bg-rose-500/5 transition-all group text-left shadow-xl"
                                >
                                    <div className="p-4 bg-rose-600 rounded-2xl shadow-2xl shadow-rose-500/20 text-white mb-6 group-hover:scale-110 transition-transform">
                                        <BanknotesIcon className="w-6 h-6" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight text-white">Revenue & Billing</span>
                                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-2">Platform Monetization</p>
                                </button>
                            </div>
                        </div>


                        <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl">
                            <div className="flex items-center gap-4 mb-8">
                                <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20">
                                    <ClipboardListIcon className="w-6 h-6 text-indigo-400" />
                                </div>
                                <h3 className="text-2xl font-black tracking-tighter uppercase text-white">Administrative <span className="text-indigo-500 italic">Audit</span></h3>
                            </div>
                            <div className="space-y-4">
                                {(props.activityLog || []).slice(0, 5).map((log: ActivityLog) => (
                                    <div key={log.id} className="flex justify-between items-center p-6 bg-slate-950/40 rounded-2xl border border-white/5 hover:border-indigo-500/30 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className="w-1.5 h-10 bg-indigo-500/50 rounded-full"></div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-200">{String(log.action)}</p>
                                                <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest mt-1">
                                                    <span className="text-white">{String(log.userName)}</span>
                                                    <span className="text-indigo-500 font-bold ml-2">@{log.institutionName || 'SYSTEM'}</span>
                                                    <span className="mx-2 text-slate-800">•</span>
                                                    {new Date(log.timestamp).toLocaleTimeString()}
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-600 bg-slate-900 px-3 py-1 rounded-full border border-white/5">{new Date(log.timestamp).toLocaleDateString()}</span>
                                    </div>
                                ))}
                                {(!props.activityLog || props.activityLog.length === 0) && (
                                    <div className="text-center py-16 border-2 border-dashed border-white/5 rounded-[2.5rem]">
                                        <p className="text-slate-600 text-sm font-black uppercase tracking-[0.3em]">No telemetry detected</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'academics' && (
                    <div className="space-y-6 animate-fade-in">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <BookOpenIcon className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Global Subjects</h3>
                                <p className="text-5xl font-black text-white tracking-tighter">{(props.subjects || []).length}</p>
                            </div>
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <RectangleStackIcon className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Curriculum Blocks</h3>
                                <p className="text-5xl font-black text-indigo-500 tracking-tighter">{(props.courses || []).length}</p>
                            </div>
                            <div className="bg-slate-900/50 p-10 rounded-[3rem] border border-white/5 shadow-2xl relative group overflow-hidden">
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                                    <UserIcon className="w-16 h-16" />
                                </div>
                                <h3 className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em] mb-4">Teaching Assets</h3>
                                <p className="text-5xl font-black text-emerald-500 tracking-tighter">{(props.users || []).filter(u => (u.role === 'lecturer' || u.role === 'teacher') && !isSuperAdminUser(u)).length}</p>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-700">
                            <div className="flex justify-between items-center mb-8">
                                <div>
                                    <h3 className="text-xl font-black tracking-tighter uppercase">Academic Registry Management</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Global oversight of subjects and curriculum distribution</p>
                                </div>
                            </div>
                            
                            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] p-10 border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center">
                                <div className="p-4 bg-white dark:bg-slate-800 rounded-3xl shadow-sm mb-6">
                                    <AcademicCapIcon className="w-12 h-12 text-indigo-600" />
                                </div>
                                <h4 className="text-lg font-black uppercase tracking-tight mb-2">Centralized Academic Control</h4>
                                <p className="text-sm text-slate-500 max-w-md mb-8">
                                    Use the Simulation Mode to manage academic year settings, subject registries, and exam timetables for specific institutional tenants.
                                </p>
                                <button 
                                    onClick={() => {
                                        const demoInst = institutions.find(i => i.institutionCode === 'INST001') || institutions[0];
                                        setSelectedTenantForPerspective(demoInst);
                                        setIsPerspectiveModalOpen(true);
                                    }}
                                    className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 transition-all hover:scale-105"
                                >
                                    Open Academics Simulator
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'adoption' && (
                    <React.Suspense fallback={<div className="p-12 text-center text-sm font-bold text-slate-400">Loading Adoption Monitor...</div>}>
                        <SuperAdminAdoptionMonitor
                            institutions={institutions}
                            users={users}
                            invoices={invoices}
                            receipts={receipts}
                            transactions={transactions}
                            activityLog={activityLog}
                            courses={courses}
                            subjects={subjects}
                            feeStructures={feeStructures}
                            onLoginAsAdmin={onLoginAsAdmin ? (id) => onLoginAsAdmin(id) : undefined}
                            onSendSms={onSendSms ? (phone, msg, instId) => onSendSms(phone, msg, smsConfig, 1, instId) : undefined}
                            onLogAction={onLogAction}
                        />
                    </React.Suspense>
                )}

                {activeTab === 'institutions' && (
                    <div className="space-y-6 animate-fade-in-up">
                        <div className="flex bg-slate-100 dark:bg-slate-700 p-1.5 rounded-2xl w-fit mb-6 overflow-x-auto max-w-full custom-scrollbar-horizontal pb-2">
                            <button
                                onClick={() => setInstitutionsSubTab('list')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'list' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Tenant Registry
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('grouped')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'grouped' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Grouped Institutions
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('invoices')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'invoices' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Invoices
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('branding')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'branding' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Branding Prices
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('counties')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'counties' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Counties
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('political')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'political' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Political Data
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('campaign_sponsorships')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'campaign_sponsorships' ? 'bg-amber-400 text-slate-950 shadow-lg' : 'text-amber-400 hover:bg-amber-400/10'}`}
                            >
                                Campaign Sponsorships
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('medical')}
                                className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all ${institutionsSubTab === 'medical' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                            >
                                Medical Data
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('resellers')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'resellers' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Resellers
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('business')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'business' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Business
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('requests')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'requests' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Extension Requests
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('transactions')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'transactions' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Transactions
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('withdrawals')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'withdrawals' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Withdrawals
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('external_links')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'external_links' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                External Hub
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('registry')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'registry' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                School Registry
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('scouting')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${institutionsSubTab === 'scouting' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                AI Scout
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('constituencies')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'constituencies' ? 'bg-white dark:bg-slate-600 text-indigo-600 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Constituencies
                            </button>
                            <button
                                onClick={() => setInstitutionsSubTab('student_packages')}
                                className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${institutionsSubTab === 'student_packages' ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                🎓 Student Packages
                            </button>
                        </div>

                        {institutionsSubTab === 'student_packages' && (
                            <div className="bg-white dark:bg-slate-800 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-700 animate-fade-in">
                                <StudentSubscriptionPlanManager
                                    isSuperAdmin={true}
                                    currentUser={currentUser}
                                    users={users}
                                    companyDetails={companyDetails}
                                    moduleContext="superadmin"
                                />
                            </div>
                        )}

                        {institutionsSubTab === 'invoices' && (
                            <div className="space-y-6 animate-fade-in">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900/60 p-4 rounded-3xl border border-white/5 shadow-lg">
                                    <div>
                                        <h3 className="text-sm font-black uppercase tracking-wider text-white">Billing &amp; Invoicing Console</h3>
                                        <p className="text-xs text-slate-400">Switch between Enterprise Corporate Invoicing Engine and Tenant Subscription Manager</p>
                                    </div>
                                    <div className="flex bg-slate-800/80 p-1 rounded-2xl border border-slate-700/60">
                                        <button
                                            onClick={() => setInvoicingMode('corporate')}
                                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${invoicingMode === 'corporate' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'text-slate-400 hover:text-white'}`}
                                        >
                                            <span>🏢</span> Corporate Invoicing Engine
                                        </button>
                                        <button
                                            onClick={() => setInvoicingMode('tenant_subscriptions')}
                                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${invoicingMode === 'tenant_subscriptions' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'text-slate-400 hover:text-white'}`}
                                        >
                                            <span>🏫</span> Tenant Subscriptions
                                        </button>
                                        <button
                                            onClick={() => setInvoicingMode('auto_renewals')}
                                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${invoicingMode === 'auto_renewals' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' : 'text-slate-400 hover:text-white'}`}
                                        >
                                            <span>🔄</span> Auto-Renewals (7d / 3d)
                                        </button>
                                    </div>
                                </div>

                                {invoicingMode === 'auto_renewals' ? (
                                    <SuperAdminRenewalAutomationPanel
                                        institutions={institutions}
                                        users={users}
                                        companyDetails={companyDetails}
                                        smsConfig={smsConfig}
                                        currentUser={currentUser}
                                        onSendSms={onSendSms}
                                        onLogAction={props.onLogAction}
                                    />
                                ) : invoicingMode === 'corporate' ? (
                                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
                                        <CorporateInvoicingManager
                                            currentUser={currentUser}
                                            currentInstitution={{ id: 'GLOBAL', name: companyDetails?.name || 'EduAI Enterprise Global', code: 'HQ', letterheadConfig: companyDetails?.letterheadConfig, logoUrl: companyDetails?.logoUrl } as any}
                                            companyDetails={companyDetails}
                                            letterheadConfig={companyDetails?.letterheadConfig}
                                            logoUrl={companyDetails?.logoUrl}
                                            availableInstitutions={institutions}
                                            onLogAction={props.onLogAction}
                                            initialInvoices={invoices.filter(inv => {
                                                const id = inv.institutionId || (inv as any).institution_id;
                                                const isStudent = !!(inv.studentId || (inv as any).student_id);
                                                return (!id || id === 'GLOBAL') && !isStudent;
                                            })}
                                            initialReceipts={receipts.filter(r => {
                                                const id = r.institutionId || (r as any).institution_id;
                                                const isStudent = !!(r.studentId || (r as any).student_id || (r as any).studentName || (r as any).student_name || (r as any).feeStructureId);
                                                return (!id || id === 'GLOBAL') && !isStudent;
                                            })}
                                            onUpdateInvoice={(inv: Invoice) => props.onUpdateInvoice?.(inv.id, inv)}
                                            onRefreshData={props.onRefreshData}
                                        />
                                    </div>
                                ) : (
                                    <div className="bg-white dark:bg-slate-800 p-12 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-700">
                                        <TenantInvoiceManager
                                            invoices={invoices.filter(inv => {
                                                const id = inv.institutionId || (inv as any).institution_id;
                                                const isStudent = !!(inv.studentId || (inv as any).student_id);
                                                return id && id !== 'GLOBAL' && !isStudent;
                                            })}
                                            receipts={receipts.filter(r => {
                                                const id = r.institutionId || (r as any).institution_id;
                                                const isStudent = !!(r.studentId || (r as any).student_id || (r as any).studentName || (r as any).student_name || (r as any).feeStructureId);
                                                return id && id !== 'GLOBAL' && !isStudent;
                                            })}
                                            institutions={institutions}
                                            companyDetails={companyDetails}
                                            logoUrl={logoUrl || null}
                                            onCreateInvoice={props.onManualInvoice || (() => {})}
                                            onUpdateInvoiceStatus={props.onUpdateInvoiceStatus}
                                            onUpdateInvoice={props.onUpdateInvoice}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {institutionsSubTab === 'branding' && (
                            <div className="bg-white dark:bg-slate-800 p-12 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-700 animate-fade-in">
                                <div className="flex justify-between items-center mb-12">
                                    <div>
                                        <h3 className="text-3xl font-black uppercase tracking-tighter">Branding Economics</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Manage global prices for candidate branding packages</p>
                                    </div>
                                    <SparklesIcon className="w-12 h-12 text-indigo-600" />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-6">
                                        <div>
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1.5 ml-1">Base Branding Price (KES)</label>
                                            <input 
                                                type="number" 
                                                defaultValue={5000}
                                                className="w-full p-4 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl font-black text-indigo-600 text-2xl"
                                                onBlur={async (e) => {
                                                    await apiService.saveModuleRecord('branding_price_settings', { id: 'global', base_price: Number(e.target.value) });
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1.5 ml-1">Renewal Price (KES)</label>
                                            <input 
                                                type="number" 
                                                defaultValue={2500}
                                                className="w-full p-4 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl font-black text-slate-600 text-2xl"
                                                onBlur={async (e) => {
                                                    await apiService.saveModuleRecord('branding_price_settings', { id: 'global', renew_price: Number(e.target.value) });
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                        <h4 className="text-xs font-black uppercase tracking-widest mb-4">Included Features</h4>
                                        <div className="space-y-3">
                                            {['Branded SMS Sender ID', 'AI Poster Generator', 'Priority Support'].map(f => (
                                                <div key={f} className="flex items-center gap-3 p-3 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-50 dark:border-slate-700">
                                                    <CheckCircleIcon className="w-4 h-4 text-emerald-500" />
                                                    <span className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-300">{f}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <button className="w-full mt-6 py-3 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-indigo-100">
                                            Update Feature List
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {institutionsSubTab === 'political' && (
                            <PoliticalMetadataManager />
                        )}

                        {institutionsSubTab === 'campaign_sponsorships' && (
                            <CampaignSponsorshipManager />
                        )}

                        {institutionsSubTab === 'medical' && (
                            <MedicalRegistryManager />
                        )}

                        {institutionsSubTab === 'list' && (
                            <>
                                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                                    <div>
                                        <h3 className="text-xl font-black uppercase tracking-tighter">Institutional Tenants</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Platform Multi-Tenancy Registry · {filteredInstitutions.length} accounts</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="relative group">
                                            <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                            <input
                                                type="text"
                                                placeholder="Search by name or code..."
                                                value={institutionSearchQuery}
                                                onChange={e => setInstitutionSearchQuery(e.target.value)}
                                                className="w-72 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-[2rem] pl-12 pr-6 py-3 text-[10px] font-black uppercase tracking-widest outline-none focus:border-blue-500 transition-all text-slate-900 dark:text-white shadow-sm hover:shadow-md"
                                            />
                                        </div>
                                        <button
                                            onClick={() => setIsAddingInstitution(!isAddingInstitution)}
                                            className="btn-primary h-11 px-6 flex items-center gap-2 text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-100"
                                        >
                                            {isAddingInstitution ? <XIcon className="w-4 h-4" /> : <PlusIcon className="w-4 h-4" />}
                                            {isAddingInstitution ? 'Cancel' : 'New Tenant'}
                                        </button>
                                    </div>
                                </div>

                                {/* ── Time-Based Group Filter Tabs ── */}
                                {(() => {
                                    const all = Array.isArray(institutions) ? institutions : [];
                                    const now = Date.now();
                                    const daysAgo = (d: number) => now - d * 24 * 60 * 60 * 1000;
                                    const counts = {
                                        all: all.length,
                                        '7d': all.filter(i => {
                                            const c = i?.createdAt || (i as any)?.created_at;
                                            const created = c ? new Date(c).getTime() : now;
                                            return created >= daysAgo(7);
                                        }).length,
                                        '30d': all.filter(i => {
                                            const c = i?.createdAt || (i as any)?.created_at;
                                            const created = c ? new Date(c).getTime() : now;
                                            return created >= daysAgo(30);
                                        }).length,
                                        '90d': all.filter(i => {
                                            const c = i?.createdAt || (i as any)?.created_at;
                                            const created = c ? new Date(c).getTime() : now;
                                            return created >= daysAgo(90);
                                        }).length,
                                        active: all.filter(i => i?.status === 'active' || i?.status === 'trial').length,
                                        suspended: all.filter(i => i?.status === 'suspended').length,
                                    };
                                    const tabs: { key: typeof institutionTimeFilter; label: string; color: string }[] = [
                                        { key: 'all',       label: 'All Accounts',        color: 'text-slate-600 dark:text-slate-300' },
                                        { key: '7d',        label: 'Last 7 Days',         color: 'text-emerald-600 dark:text-emerald-400' },
                                        { key: '30d',       label: 'Last 30 Days',        color: 'text-blue-600 dark:text-blue-400' },
                                        { key: '90d',       label: 'Last 90 Days',        color: 'text-indigo-600 dark:text-indigo-400' },
                                        { key: 'active',    label: 'Active',              color: 'text-green-600 dark:text-green-400' },
                                        { key: 'suspended', label: 'Suspended',           color: 'text-red-600 dark:text-red-400' },
                                    ];
                                    return (
                                        <div className="flex flex-wrap gap-2 mt-1">
                                            {tabs.map(tab => (
                                                <button
                                                    key={tab.key}
                                                    onClick={() => setInstitutionTimeFilter(tab.key)}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                                                        institutionTimeFilter === tab.key
                                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100'
                                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-300 hover:text-indigo-600'
                                                    }`}
                                                >
                                                    {tab.key === 'all' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>◉</span>}
                                                    {tab.key === '7d' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>🆕</span>}
                                                    {tab.key === '30d' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>📅</span>}
                                                    {tab.key === '90d' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>📆</span>}
                                                    {tab.key === 'active' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>✅</span>}
                                                    {tab.key === 'suspended' && <span className={institutionTimeFilter === tab.key ? 'text-white' : tab.color}>🚫</span>}
                                                    {tab.label}
                                                    <span className={`ml-1 px-2 py-0.5 rounded-full text-[9px] font-black ${
                                                        institutionTimeFilter === tab.key
                                                            ? 'bg-white/20 text-white'
                                                            : 'bg-slate-100 dark:bg-slate-700 text-slate-500'
                                                    }`}>
                                                        {counts[tab.key]}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    );
                                })()}

                                {isAddingInstitution && (
                                    <form onSubmit={handleAddInstitutionSubmit} className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-700 space-y-6 animate-fade-in-up mb-8">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Institution Name</label>
                                                <input type="text" value={newInstData.name} onChange={e => setNewInstData({ ...newInstData, name: e.target.value })} className="form-input text-slate-900 dark:text-white" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Admin Email</label>
                                                <input type="email" value={newInstData.email} onChange={e => setNewInstData({ ...newInstData, email: e.target.value })} className="form-input text-slate-900 dark:text-white" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Phone Number</label>
                                                <input type="tel" value={newInstData.phoneNumber} onChange={e => setNewInstData({ ...newInstData, phoneNumber: e.target.value })} className="form-input text-slate-900 dark:text-white" required />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Institution Group / Type</label>
                                                <select
                                                    value={newInstData.institutionType}
                                                    onChange={e => {
                                                         const type = e.target.value as any;
                                                         let category = '';
                                                         if (type === 'Broadcaster') category = 'TV/Radio Station';
                                                         if (type === 'Political Campaign') category = 'Political Campaign Management';
                                                         if (type === 'Driving School') category = 'Driving School';
                                                         if (type === 'Beauty College') category = 'Beauty College';
                                                         if (type === 'Restaurant') category = 'Restaurant & Cafe POS';
                                                         if (type === 'Logistics') category = 'Logistics';
                                                         if (type === 'Constituency') category = 'Constituency';
                                                         if (type === 'Maize Miller' || type === 'Milling') category = 'Commercial Maize Miller';
                                                         setNewInstData({ ...newInstData, institutionType: type, category: category, businessSubType: category });
                                                     }}
                                                    className="form-select font-black text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30 bg-white dark:bg-slate-800"
                                                >
                                                    <option value="Education">Education Sector</option>
                                                    <option value="HIS">Health Sector (HIS)</option>
                                                    <option value="Pharmacy">Pharmacy / Chemist</option>
                                                    <option value="Business">Business Ecosystem</option>
                                                    <option value="Maize Miller">Maize Milling & Grain Processing</option>
                                                    <option value="Cooperative">Agriculture / Cooperative</option>
                                                    <option value="SACCO">Financial / SACCO</option>
                                                    <option value="Law Firm">Legal / Law Firm</option>
                                                    <option value="Logistics">Transport & Logistics</option>
                                                    <option value="Community">Community & Politics</option>
                                                    <option value="Political Campaign">Political / Election Campaign Hub</option>
                                                    <option value="Church">Religious / Church</option>
                                                    <option value="Broadcaster">Media / Broadcaster</option>
                                                    <option value="Hospitality">Tourism & Hospitality</option>
                                                    <option value="Reseller">Reseller Agency</option>
                                                    <option value="Driving School">Driving School</option>
                                                    <option value="Beauty College">Beauty College</option>
                                                    <option value="IELTS Academy">IELTS & Language Training Academy</option>
                                                    <option value="Restaurant">Restaurant & Cafe POS</option>
                                                    <option value="Constituency">Constituency (NG-CDF)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Assigned County (Optional)</label>
                                                <select
                                                    value={newInstData.countyId}
                                                    onChange={e => setNewInstData({ ...newInstData, countyId: e.target.value })}
                                                    className="form-select border-indigo-100 dark:border-indigo-900/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                                >
                                                    <option value="">No County Assigned</option>
                                                    {counties.map(c => (
                                                        <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                                                    ))}
                                                </select>
                                            </div>
                                            {newInstData.institutionType !== 'Reseller' && (
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-widest mb-1.5 ml-1">Assigned Reseller Agency (Optional)</label>
                                                    <select
                                                        value={newInstData.resellerId || ''}
                                                        onChange={e => setNewInstData({ ...newInstData, resellerId: e.target.value })}
                                                        className="form-select border-indigo-100 dark:border-indigo-900/30 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                                                    >
                                                        <option value="">-- Direct Institution (No Reseller) --</option>
                                                        {institutions.filter(i => i.institutionType === 'Reseller').map(r => (
                                                            <option key={r.id} value={r.id}>{r.name} ({r.institutionCode || r.id})</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'HIS' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Health Sector Category</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Hospital/Clinic">Hospital / Clinic (Standard)</option>
                                                        <option value="Dental">Dental Clinic</option>
                                                        <option value="Eye">Eye Care / Ophthalmology</option>
                                                        <option value="Ear">Ear, Nose & Throat (ENT)</option>
                                                    </select>
                                                </div>
                                            )}
                                            {(newInstData.institutionType === 'Maize Miller' || newInstData.institutionType === 'Milling') && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Milling & Processing Scale</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Commercial Maize Miller">Commercial Maize Miller (Roller Mill / Sifted Grade 1 & 2)</option>
                                                        <option value="Posho & Roller Mill">Posho & Roller Mill (Medium & Custom Milling)</option>
                                                        <option value="Grain Aggregator & Feeds Manufacturer">Grain Aggregator & Feeds Manufacturer (Intake + Feeds)</option>
                                                        <option value="Agro-Processing Cooperative">Agro-Processing Cooperative (Farmer Grain Intake)</option>
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Education' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Education Level / Category</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Kindergarten">Kindergarten / Playgroup</option>
                                                        <option value="ECD">ECD Center</option>
                                                        <option value="Primary">Primary School</option>
                                                        <option value="Secondary">Secondary School</option>
                                                        <option value="International">International School</option>
                                                        <option value="College">College</option>
                                                        <option value="TVET">TVET / Vocational</option>
                                                        <option value="Institute">Institute</option>
                                                        <option value="Polytechnic">Polytechnic</option>
                                                        <option value="Driving School">Driving School</option>
                                                        <option value="University">University</option>
                                                    </select>
                                                    <div className="mt-3">
                                                        <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1">School Ownership (Finance Modules)</label>
                                                        <select
                                                            value={newInstData.schoolOwnership}
                                                            onChange={e => setNewInstData({ ...newInstData, schoolOwnership: e.target.value as 'Public' | 'Private' })}
                                                            className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        >
                                                            <option value="Public">Public School (GoK Capitation &amp; Bursaries Enabled)</option>
                                                            <option value="Private">Private School (No GoK Capitation / Bursaries)</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Logistics' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Logistics Niche / Focus</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Cargo & Delivery">Logistics & Cargo Delivery</option>
                                                        <option value="Staff Shuttle">Corporate / Staff Shuttle</option>
                                                        <option value="Educational Transport">Educational Transport</option>
                                                        <option value="Independent Student Transport">Independent Student Transport (Multi-School)</option>
                                                        <option value="Public Transport">Public / Private Hire Services</option>
                                                        <option value="SACCO Savings">SACCO Savings & Transport</option>
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Community' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Community Focus Area</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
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
                                            {newInstData.institutionType === 'Business' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Select Business Niche / Category</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Maize Miller">Maize Miller & Grain Processing</option>
                                                        <option value="Agrovet">Agrovet (Agricultural Supplies)</option>
                                                        <option value="Fuel Station">Fuel & Energy Station (Multi-Pump/IoT)</option>
                                                        <option value="Industrial Logistics">Industrial Logistics & Heavy Fleet</option>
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
                                            {newInstData.institutionType === 'Church' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Church Tradition (Denomination)</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="">-- Select Tradition --</option>
                                                        <option value="Catholic">Catholic (Sacramental/SCC)</option>
                                                        <option value="Protestant">Protestant (Evangelical/Cell Groups)</option>
                                                        <option value="Orthodox">Orthodox (Holy Mysteries/Fasting Calendar)</option>
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Hospitality' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Tourism Specialization</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Safari operator">Safari & Tour Operator</option>
                                                        <option value="Hotel & Resort">Hotel & Luxury Resort</option>
                                                        <option value="Travel Agency">Travel & Booking Agency</option>
                                                        <option value="Airbnb/Rental">Vacation Rental / Airbnb</option>
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Restaurant' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Restaurant Dining Category</label>
                                                    <select
                                                        value={newInstData.category || 'Restaurant & Cafe POS'}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Restaurant & Cafe POS">Restaurant & Cafe POS</option>
                                                        <option value="Fast Food / Eatery">Fast Food / Takeaway Eatery</option>
                                                        <option value="Bar & Lounge POS">Bar & Lounge POS</option>
                                                        <option value="Coffee Shop / Bakery">Coffee Shop & Bakery</option>
                                                    </select>
                                                </div>
                                            )}
                                            {newInstData.institutionType === 'Political Campaign' && (
                                                <div className="animate-fade-in-up">
                                                    <label className="block text-[10px] font-black uppercase text-indigo-500 tracking-widest mb-1.5 ml-1 underline underline-offset-4">Campaign Strategy Focus</label>
                                                    <select
                                                        value={newInstData.category}
                                                        onChange={e => setNewInstData({ ...newInstData, category: e.target.value, businessSubType: e.target.value })}
                                                        className="form-select border-2 border-indigo-200 font-black text-indigo-900 shadow-sm"
                                                        required
                                                    >
                                                        <option value="Political Campaign Management">Campaign Strategy Hub</option>
                                                        <option value="Voter Outreach Hub">Voter Outreach & Field Hub</option>
                                                        <option value="Lead Scouting AI">AI Prospect & Lead Scouting</option>
                                                        <option value="Campaign Fundraising">Fundraising & Donor Hub</option>
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-700">
                                            <button type="submit" className="btn-primary h-12 px-10 shadow-lg shadow-indigo-100">Create Tenant</button>
                                        </div>
                                    </form>
                                )}

                                <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                        <thead className="bg-slate-50 dark:bg-slate-900/50">
                                            <tr>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Tenant Name</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Category</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">County</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Lifecycle</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {filteredInstitutions.map((inst: Institution) => (
                                                <tr key={inst.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors group">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/40 rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-black text-lg">
                                                                {(inst.name || (inst as any).institution_name || 'T').charAt(0)}
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="text-sm font-black text-slate-900 dark:text-white">{inst.name || (inst as any).institution_name}</span>
                                                                    {(inst.resellerId || (inst as any).reseller_id) && (
                                                                        <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/50">
                                                                            <UserGroupIcon className="w-2.5 h-2.5" />
                                                                            Reseller: {institutions.find(r => r.id === (inst.resellerId || (inst as any).reseller_id))?.name || (inst.resellerId || (inst as any).reseller_id)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[10px] text-slate-400 font-mono">{inst.institutionCode}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex flex-col gap-1">
                                                            <div className="text-[10px] font-black uppercase text-indigo-500 tracking-tight">{inst.institutionType}</div>
                                                            <div className="text-sm font-bold text-slate-600 dark:text-slate-400 capitalize">{inst.category || inst.institutionType}</div>
                                                            {(inst.institutionType === 'Education' || inst.institutionType === 'Primary' || inst.institutionType === 'Secondary') && (() => {
                                                                const currentOwnership: 'Public' | 'Private' =
                                                                    (inst.schoolOwnership === 'Private' || (inst as any).school_ownership === 'Private' || (inst as any).data?.schoolOwnership === 'Private' || (inst as any).metadata?.schoolOwnership === 'Private')
                                                                        ? 'Private'
                                                                        : 'Public';
                                                                const nextOwnership: 'Public' | 'Private' = currentOwnership === 'Public' ? 'Private' : 'Public';
                                                                return (
                                                                    <button
                                                                        type="button"
                                                                        title={`Click to switch to ${nextOwnership} School`}
                                                                        onClick={async () => {
                                                                            if (!window.confirm(`Switch "${inst.name}" from ${currentOwnership} School to ${nextOwnership} School?${nextOwnership === 'Private' ? '\n\nGoK Capitation and NG-CDF Bursaries will be hidden in Finance.' : '\n\nGoK Capitation and NG-CDF Bursaries will be enabled in Finance.'}`)) return;
                                                                            try {
                                                                                await apiService.updateInstitution(inst.id, {
                                                                                    schoolOwnership: nextOwnership,
                                                                                    school_ownership: nextOwnership,
                                                                                    metadata: { ...((inst as any).metadata || {}), schoolOwnership: nextOwnership }
                                                                                } as any);
                                                                                (inst as any).schoolOwnership = nextOwnership;
                                                                                (inst as any).school_ownership = nextOwnership;
                                                                                props.onRefreshData?.();
                                                                            } catch (err: any) {
                                                                                alert('Failed to update school ownership: ' + (err?.message || err));
                                                                            }
                                                                        }}
                                                                        className={`w-fit px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                                                                            currentOwnership === 'Private'
                                                                                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-200'
                                                                                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-200'
                                                                        }`}
                                                                    >
                                                                        {currentOwnership} School
                                                                    </button>
                                                                );
                                                            })()}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-tight">
                                                        {counties.find(c => c.id === inst.countyId)?.name || '—'}
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className={`px-2.5 py-1 inline-flex text-[10px] font-black uppercase rounded-lg ${inst.status === 'active' ? 'bg-green-100 text-green-700' :
                                                            inst.status === 'trial' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
                                                            }`}>
                                                            {inst.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                        <div className="flex justify-end gap-2 flex-wrap transition-all">
                                                            <button onClick={() => onLoginAsAdmin?.(inst.id)} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-black text-[10px] uppercase tracking-tighter bg-indigo-50 px-2 py-1 rounded-lg">
                                                                <ArrowRightOnRectangleIcon className="w-3 h-3" />
                                                                Portal
                                                            </button>
                                                            <button onClick={() => handleOpenExtendModal(inst)} className="flex items-center gap-1 text-emerald-600 hover:text-emerald-900 font-black text-[10px] uppercase tracking-tighter bg-emerald-50 px-2 py-1 rounded-lg">
                                                                <ClockIcon className="w-3 h-3" />
                                                                Extend
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingGatewayFor(inst);
                                                                    setTenantSmsConfig(inst.smsConfig || { provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '' });
                                                                }}
                                                                className="flex items-center gap-1 text-purple-600 hover:text-purple-900 font-black text-[10px] uppercase tracking-tighter bg-purple-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <ChatBubbleBottomCenterTextIcon className="w-3 h-3" />
                                                                Gateway
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingMpesaFor(inst);
                                                                    setTenantMpesaConfig(inst.mpesaConfig || { paybillNumber: '', accountNumber: '', consumerKey: '', consumerSecret: '', passkey: '', environment: 'sandbox' });
                                                                }}
                                                                className="flex items-center gap-1 text-emerald-600 hover:text-emerald-900 font-black text-[10px] uppercase tracking-tighter bg-emerald-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <CurrencyIcon className="w-3 h-3" />
                                                                M-Pesa
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingKcbFor(inst);
                                                                    setTenantKcbConfig(inst.kcbConfig || { appKey: '', appSecret: '', environment: 'sandbox' });
                                                                }}
                                                                className="flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-black text-[10px] uppercase tracking-tighter bg-indigo-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <KcbIcon className="w-3 h-3" />
                                                                KCB
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingCoopFor(inst);
                                                                    setTenantCoopConfig(inst.coopConfig || { serviceName: '', connectionID: '', connectionPassword: '', institutionCode: '' });
                                                                }}
                                                                className="flex items-center gap-1 text-teal-600 hover:text-teal-900 font-black text-[10px] uppercase tracking-tighter bg-teal-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <CoopIcon className="w-3 h-3" />
                                                                Coop
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingEquityFor(inst);
                                                                    setTenantEquityConfig({ billerCode: inst.equityConfig?.billerCode || '', apiKey: inst.equityConfig?.apiKey || '', secretKey: inst.equityConfig?.secretKey || '' });
                                                                }}
                                                                className="flex items-center gap-1 text-red-600 hover:text-red-900 font-black text-[10px] uppercase tracking-tighter bg-red-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <EquityIcon className="w-3 h-3" />
                                                                Equity
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingImFor(inst);
                                                                    setTenantImConfig((inst as any).imConfig || { apiKey: '', callbackUser: '', callbackSecret: '', validationEndpoint: '' });
                                                                }}
                                                                className="flex items-center gap-1 text-blue-600 hover:text-blue-900 font-black text-[10px] uppercase tracking-tighter bg-blue-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <ImBankIcon className="w-3 h-3" />
                                                                I&M
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingPlansFor(inst);
                                                                    setTenantModulePricing(inst.customModulePricing || {});
                                                                }}
                                                                className="flex items-center gap-1 text-sky-600 hover:text-sky-900 font-black text-[10px] uppercase tracking-tighter bg-sky-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <RectangleStackIcon className="w-3 h-3" />
                                                                Plans
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setManagingSmsUnitsFor(inst);
                                                                    setTenantSmsAdjustment({ amount: 0, reason: '' });
                                                                }}
                                                                className="flex items-center gap-1 text-sky-600 hover:text-sky-900 font-black text-[10px] uppercase tracking-tighter bg-sky-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <CreditCardIcon className="w-3 h-3" />
                                                                SMS Units
                                                            </button>
                                                            {(inst.businessSubType === 'Property Management' || inst.institutionType === 'Property Management') && (
                                                                <button
                                                                    onClick={() => setManagingMarketplaceFor(inst)}
                                                                    className="flex items-center gap-1 text-orange-600 hover:text-orange-900 font-black text-[10px] uppercase tracking-tighter bg-orange-50 px-2 py-1 rounded-lg"
                                                                >
                                                                    <ShoppingCartIcon className="w-3 h-3" />
                                                                    Marketplace
                                                                </button>
                                                            )}
                                                            {inst.institutionType !== 'Reseller' && (
                                                                <button
                                                                    onClick={() => {
                                                                        setAssigningResellerFor(inst);
                                                                        setSelectedResellerId(inst.resellerId || '');
                                                                    }}
                                                                    className="flex items-center gap-1 text-purple-600 hover:text-purple-900 font-black text-[10px] uppercase tracking-tighter bg-purple-50 px-2 py-1 rounded-lg"
                                                                >
                                                                    <UserGroupIcon className="w-3 h-3" />
                                                                    Assign Reseller
                                                                </button>
                                                            )}
                                                            <button onClick={() => setEditingInstitution(inst)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 font-black text-[10px] uppercase tracking-tighter bg-slate-100 px-2 py-1 rounded-lg">
                                                                Edit
                                                            </button>
                                                            <button
                                                                onClick={() => setResettingPasswordFor(inst)}
                                                                className="flex items-center gap-1 text-red-600 hover:text-red-900 font-black text-[10px] uppercase tracking-tighter bg-red-50 px-2 py-1 rounded-lg"
                                                            >
                                                                <LockClosedIcon className="w-3 h-3" />
                                                                Reset Pass
                                                            </button>
                                                            <button onClick={() => onToggleInstitutionStatus?.(inst.id)} className="text-yellow-600 hover:text-yellow-900 font-bold text-[10px] uppercase tracking-tighter">

                                                                {inst.status === 'suspended' ? 'Resume' : 'Suspend'}
                                                            </button>
                                                            <button
                                                                onClick={() => setDeletingTenant(inst)}
                                                                className="flex items-center gap-1 text-rose-600 hover:text-rose-900 font-black text-[10px] uppercase tracking-tighter bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                                                                title="Delete Tenant & Download SQL Backup"
                                                            >
                                                                <TrashIcon className="w-3 h-3" />
                                                                Delete
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}

                        {institutionsSubTab === 'grouped' && (
                            <GroupedInstitutionsManager
                                institutions={institutions}
                                users={users}
                                onRefreshData={onRefreshData}
                                onLoginAsAdmin={onLoginAsAdmin}
                                onDeleteInstitution={(instId) => {
                                    const inst = institutions.find(i => i.id === instId);
                                    if (inst) setDeletingTenant(inst);
                                }}
                            />
                        )}

                        {institutionsSubTab === 'counties' && (
                            <CountyManager
                                counties={counties}
                                institutions={institutions}
                                onAddCounty={(data) => {
                                    if (onAddCounty) {
                                        onAddCounty(data);
                                    }
                                }}
                                onUpdateCounty={(id, data) => {
                                    if (onUpdateCounty) {
                                        onUpdateCounty(id, data);
                                    }
                                }}
                                onDeleteCounty={(id) => {
                                    if (onDeleteCounty) {
                                        onDeleteCounty(id);
                                    }
                                }}
                                onLoginAsAdmin={(countyId, role) => {
                                    if (onLoginAsAdmin) {
                                        onLoginAsAdmin(countyId, role || 'county_admin');
                                    }
                                }}
                            />
                        )}

                        {institutionsSubTab === 'resellers' && (
                            <div className="space-y-6 animate-fade-in-up">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xl font-black uppercase tracking-tighter">Reseller Agencies</h3>
                                </div>
                                <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                        <thead className="bg-slate-50 dark:bg-slate-900/50">
                                            <tr>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Agency Name</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Code</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Sub-Tenants</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {institutions.filter(i => i.institutionType === 'Reseller').map((inst: Institution) => {
                                                const cleanId = (id?: string) => id ? String(id).replace(/^(inst_|br_)/gi, '').toLowerCase() : '';
                                                const subTenantsCount = institutions.filter(i => {
                                                    const rId = i.resellerId || (i as any).reseller_id || (i as any).metadata?.resellerId || (i as any).metadata?.reseller_id;
                                                    return rId === inst.id || (rId && cleanId(rId) === cleanId(inst.id));
                                                }).length;
                                                return (
                                                    <tr key={inst.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 dark:text-white">
                                                            {inst.name}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-500">
                                                            {inst.institutionCode}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <span className={`px-2.5 py-1 inline-flex text-[10px] font-black uppercase rounded-lg ${inst.status === 'active' ? 'bg-green-100 text-green-700' :
                                                                inst.status === 'trial' ? 'bg-blue-100 text-blue-700' :
                                                                    'bg-red-100 text-red-700'
                                                                }`}>
                                                                {inst.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 font-bold">
                                                            {subTenantsCount} Managed
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                            <div className="flex justify-end gap-2">
                                                                <button onClick={() => onLoginAsAdmin?.(inst.id, 'reseller')} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-black text-[10px] uppercase tracking-tighter bg-indigo-50 px-2 py-1 rounded-lg">
                                                                    <ArrowRightOnRectangleIcon className="w-3 h-3" />
                                                                    Portal
                                                                </button>
                                                                {inst.institutionType === 'Education' && (inst.itaxIntegrationStatus === 'requested' || inst.itaxIntegrationStatus === 'pending_activation') && (
                                                                 <button
                                                                     onClick={async () => {
                                                                         if (props.onUpdateInstitution) {
                                                                             try {
                                                                                 await props.onUpdateInstitution(inst.id, {
                                                                                     itaxIntegrationStatus: 'active',
                                                                                     itaxEnabled: true
                                                                                 });
                                                                                 alert("KRA iTax integration activated for " + inst.name);
                                                                             } catch (err: any) {
                                                                                 alert("Activation failed: " + err.message);
                                                                             }
                                                                         }
                                                                     }}
                                                                     className="flex items-center gap-1 text-emerald-600 hover:text-emerald-900 font-black text-[10px] uppercase tracking-tighter bg-emerald-50 px-2 py-1 rounded-lg animate-pulse"
                                                                 >
                                                                     Approve iTax
                                                                 </button>
                                                             )}
                                                             <button onClick={() => setEditingInstitution(inst)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 font-black text-[10px] uppercase tracking-tighter bg-slate-100 px-2 py-1 rounded-lg">
                                                                    Edit
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        setDisburseReseller(inst);
                                                                        setDisbursementAmount(0);
                                                                        setDisbursementRef('');
                                                                        setDisbursementNotes('');
                                                                    }}
                                                                    className="flex items-center gap-1 text-emerald-600 hover:text-emerald-900 font-black text-[10px] uppercase tracking-tighter bg-emerald-50 px-2 py-1 rounded-lg"
                                                                >
                                                                    <CurrencyIcon className="w-3 h-3" />
                                                                    Disburse
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                            {institutions.filter(i => i.institutionType === 'Reseller').length === 0 && (
                                                <tr>
                                                    <td colSpan={5} className="px-6 py-10 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                                        No Reseller Agencies found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {institutionsSubTab === 'business' && (
                            <div className="space-y-6 animate-fade-in-up">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xl font-black uppercase tracking-tighter">Enterprise & Business Accounts</h3>
                                </div>
                                <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                        <thead className="bg-slate-50 dark:bg-slate-900/50">
                                            <tr>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Business Name</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Niche / Category</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {institutions.filter(i => i.institutionType === 'Business').map((inst: Institution) => (
                                                <tr key={inst.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/40 rounded-lg flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-black text-sm">
                                                                {(inst.name || (inst as any).institution_name || 'T').charAt(0)}
                                                            </div>
                                                            <div>
                                                                <div className="text-sm font-bold text-slate-900 dark:text-white">{inst.name || (inst as any).institution_name}</div>
                                                                <div className="text-[10px] text-slate-400 font-mono italic">{inst.institutionCode}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded text-[10px] font-black uppercase tracking-widest">
                                                            {inst.businessSubType || 'General'}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                        <span className={`px-2.5 py-1 inline-flex text-[10px] font-black uppercase rounded-lg ${inst.status === 'active' ? 'bg-green-100 text-green-700' :
                                                            inst.status === 'trial' ? 'bg-blue-100 text-blue-700' :
                                                                'bg-red-100 text-red-700'
                                                            }`}>
                                                            {inst.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                        <div className="flex justify-end gap-2">
                                                            <button
                                                                onClick={() => openPerspectiveSelection(inst)}
                                                                className="flex items-center gap-1 text-amber-600 hover:text-amber-900 font-black text-[10px] uppercase tracking-tighter bg-amber-50 px-2 py-1 rounded-lg transition-colors border border-amber-100"
                                                                title="View Perspective"
                                                            >
                                                                <EyeIcon className="w-3 h-3" />
                                                                View
                                                            </button>
                                                            <button onClick={() => onLoginAsAdmin?.(inst.id)} className="flex items-center gap-1 text-indigo-600 hover:text-indigo-900 font-black text-[10px] uppercase tracking-tighter bg-indigo-50 px-2 py-1 rounded-lg">
                                                                <ArrowRightOnRectangleIcon className="w-3 h-3" />
                                                                Portal
                                                            </button>
                                                            <button onClick={() => setEditingInstitution(inst)} className="flex items-center gap-1 text-slate-600 hover:text-slate-900 font-black text-[10px] uppercase tracking-tighter bg-slate-100 px-2 py-1 rounded-lg">
                                                                Edit
                                                            </button>
                                                            <button onClick={() => onToggleInstitutionStatus?.(inst.id)} className="text-yellow-600 hover:text-yellow-900 font-bold text-[10px] uppercase tracking-tighter">
                                                                {inst.status === 'suspended' ? 'Resume' : 'Suspend'}
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {institutions.filter(i => i.institutionType === 'Business').length === 0 && (
                                                <tr>
                                                    <td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                                        No Business accounts found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {institutionsSubTab === 'requests' && (
                            <div className="space-y-6 animate-fade-in-up">
                                <div className="flex justify-between items-center">
                                    <h3 className="text-xl font-black uppercase tracking-tighter">Extension Applications</h3>
                                </div>
                                <div className="bg-white dark:bg-slate-800 shadow-sm rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                    <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                        <thead className="bg-slate-50 dark:bg-slate-900/50">
                                            <tr>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Institution</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Requester ID</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Reason</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                                                <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                                                <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {extensionRequests.map((req: ExtensionRequest) => {
                                                const inst = institutions.find((i: Institution) => i.id === req.institutionId);
                                                const requester = users.find((u: User) => u.id === req.requesterId);
                                                return (
                                                    <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 dark:text-white">
                                                            {inst?.name || 'Unknown Institution'}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-500">
                                                            {requester?.name || req.requesterId}
                                                        </td>
                                                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 max-w-xs truncate" title={req.reason}>
                                                            {req.reason}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap">
                                                            <span className={`px-2.5 py-1 inline-flex text-[10px] font-black uppercase rounded-lg ${req.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                                                                req.status === 'approved' ? 'bg-green-100 text-green-700' :
                                                                    'bg-red-100 text-red-700'
                                                                }`}>
                                                                {req.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500">
                                                            {new Date(req.requestedAt).toLocaleDateString()}
                                                        </td>
                                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                            {req.status === 'pending' && (
                                                                <div className="flex justify-end gap-2">
                                                                    <button
                                                                        onClick={() => props.onUpdateExtensionRequestStatus?.(req.id, 'approved', 14)}
                                                                        className="text-green-600 hover:text-green-800 font-bold text-xs uppercase tracking-tighter"
                                                                    >
                                                                        Approve (+14 Days)
                                                                    </button>
                                                                    <button
                                                                        onClick={() => props.onUpdateExtensionRequestStatus?.(req.id, 'rejected')}
                                                                        className="text-red-600 hover:text-red-800 font-bold text-xs uppercase tracking-tighter"
                                                                    >
                                                                        Reject
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {extensionRequests.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400 font-bold uppercase text-xs tracking-widest opacity-50">
                                                        No extension requests found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {institutionsSubTab === 'transactions' && (
                            <div className="animate-fade-in-up">
                                <TransactionsManager
                                    transactions={transactions || []}
                                    institutions={institutions || []}
                                    receipts={receipts || []}
                                    companyDetails={companyDetails}
                                    onGenerateReceipt={onGenerateReceipt || (() => {})}
                                    onVerifyTransaction={handleVerifyTransaction}
                                    logoUrl={logoUrl || null}
                                    transactionLimit={props.transactionLimit}
                                    setTransactionLimit={props.setTransactionLimit}
                                />
                            </div>
                        )}

                        {institutionsSubTab === 'withdrawals' && (
                            <div className="space-y-6 animate-fade-in-up">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h3 className="text-xl font-black uppercase tracking-tighter">Commission Withdrawal Requests</h3>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Manage reseller payout applications</p>
                                    </div>
                                </div>
                                <div className="bg-white dark:bg-slate-800 shadow-sm rounded-3xl overflow-hidden border border-slate-100 dark:border-slate-700">
                                    <div className="overflow-x-auto">
                                        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
                                            <thead className="bg-slate-50 dark:bg-slate-900/50">
                                                <tr>
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Reseller</th>
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Amount</th>
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Payout Account</th>
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Status</th>
                                                    <th className="px-6 py-5 text-left text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Date</th>
                                                    <th className="px-6 py-5 text-right text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {withdrawalRequests.map((req) => {
                                                    const reseller = institutions.find(i => i.id === req.resellerId);
                                                    return (
                                                        <tr key={req.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors">
                                                            <td className="px-6 py-5">
                                                                <div className="font-bold text-slate-900 dark:text-white uppercase tracking-tight italic">{reseller?.name || 'Unknown Reseller'}</div>
                                                                <div className="text-[10px] font-mono text-slate-400">{req.resellerId}</div>
                                                            </td>
                                                            <td className="px-6 py-5">
                                                                <div className="text-lg font-black text-indigo-600 font-mono">KES {req.amount?.toLocaleString()}</div>
                                                            </td>
                                                            <td className="px-6 py-5">
                                                                <div className="text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-3 py-1.5 rounded-xl inline-block border border-slate-200 dark:border-slate-600 font-mono">
                                                                    {req.accountDetails}
                                                                </div>
                                                                {req.notes && <div className="text-[10px] text-slate-400 mt-1 italic">"{req.notes}"</div>}
                                                            </td>
                                                            <td className="px-6 py-5">
                                                                <span className={`px-2.5 py-1 inline-flex text-[10px] font-black uppercase rounded-lg shadow-sm border ${req.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                                                    req.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                        'bg-rose-50 text-rose-700 border-rose-200'
                                                                    }`}>
                                                                    {req.status}
                                                                </span>
                                                                {req.processedAt && <div className="text-[9px] text-slate-400 mt-1 uppercase tracking-tighter">Processed: {new Date(req.processedAt).toLocaleDateString()}</div>}
                                                            </td>
                                                            <td className="px-6 py-5 text-xs text-slate-500 font-medium">
                                                                {new Date(req.requestedAt).toLocaleDateString()}
                                                                <div className="text-[10px] mt-0.5 opacity-60 font-mono">{new Date(req.requestedAt).toLocaleTimeString()}</div>
                                                            </td>
                                                            <td className="px-6 py-5 text-right">
                                                                {req.status === 'pending' && (
                                                                    <div className="flex justify-end gap-2">
                                                                        <button
                                                                            onClick={() => handleProcessWithdrawal(req, 'approve')}
                                                                            disabled={isProcessingWithdrawal}
                                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-100 disabled:opacity-50"
                                                                        >
                                                                            <CheckCircleIcon className="w-3.5 h-3.5" />
                                                                            Approve
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleProcessWithdrawal(req, 'reject')}
                                                                            disabled={isProcessingWithdrawal}
                                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                                                                        >
                                                                            <XIcon className="w-3.5 h-3.5" />
                                                                            Reject
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                                {withdrawalRequests.length === 0 && (
                                                    <tr>
                                                        <td colSpan={6} className="px-6 py-20 text-center">
                                                            <CurrencyIcon className="w-12 h-12 mx-auto text-slate-200 mb-4" />
                                                            <p className="text-slate-400 font-black uppercase text-xs tracking-widest">No withdrawal requests found</p>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {institutionsSubTab === 'external_links' && (
                            <div className="animate-fade-in-up">
                                <ExternalModuleView 
                                    title="Institution Registry & Deployment Services"
                                    url="https://registry.eduai.co.ke"
                                    description="Manage cloud deployments, database migrations, and institutional infrastructure at scale."
                                />
                            </div>
                        )}

                        {institutionsSubTab === 'registry' && (
                            <div className="animate-fade-in-up">
                                <SchoolRegistryManager 
                                    registry={schoolRegistry} 
                                    onRefresh={fetchSchoolRegistry} 
                                    onAccessPortal={onLoginAsAdmin}
                                    onAccessAlumnaPortal={onAccessAlumnaPortal}
                                />
                            </div>
                        )}
                        {institutionsSubTab === 'scouting' && (
                            <div className="animate-fade-in-up">
                                <LeadScoutManager />
                            </div>
                        )}
                        {institutionsSubTab === 'constituencies' && (
                            <div className="space-y-6 animate-fade-in-up">
                                {/* Header Section */}
                                <div className="flex flex-wrap justify-between items-center gap-4">
                                    <div>
                                        <h4 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tight">NG-CDF Constituencies Directory</h4>
                                        <p className="text-xs text-slate-500 uppercase font-black tracking-widest mt-1">Track Mapped Users & Setup Onboarding Metrics</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                fetchConstituenciesData();
                                                props.onRefreshData?.();
                                            }}
                                            disabled={loadingConstituencies}
                                            className="p-2.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all border border-slate-100 dark:border-slate-700/50 shadow-sm flex items-center justify-center disabled:opacity-50"
                                            title="Refresh Directory Data"
                                        >
                                            <ArrowPathIcon className={`w-4 h-4 ${loadingConstituencies ? 'animate-spin' : ''}`} />
                                        </button>
                                    </div>
                                </div>

                                {/* Onboarding Metrics Summary Cards */}
                                {(() => {
                                    let onboarded = 0;
                                    let inProgress = 0;
                                    let notStarted = 0;

                                    constituencies.forEach(c => {
                                        const cUsers = getConstituencyUsers(c);
                                        const hasAdm = cUsers.some(u => u.role === 'constituency_admin');
                                        const cFunds = (ngCdfFunds || []).filter(f => f.constituency_name === c.name);
                                        const cBursaries = (ngCdfBursaries || []).filter(b => b.constituency_name === c.name);

                                        if (cUsers.length > 0) {
                                            if (hasAdm && cFunds.length > 0 && cBursaries.length > 0) {
                                                onboarded++;
                                            } else {
                                                inProgress++;
                                            }
                                        } else {
                                            notStarted++;
                                        }
                                    });

                                    return (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                            <div className="bg-slate-50 dark:bg-slate-700/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-700/50 shadow-sm flex flex-col justify-between">
                                                <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Total Constituencies</span>
                                                <span className="text-3xl font-black mt-2 text-slate-800 dark:text-white">{constituencies.length}</span>
                                            </div>
                                            <div className="bg-green-50/50 dark:bg-green-950/20 p-6 rounded-3xl border border-green-100/50 dark:border-green-900/30 shadow-sm flex flex-col justify-between">
                                                <span className="text-[10px] font-black uppercase text-green-600 dark:text-green-400 tracking-widest">Fully Onboarded</span>
                                                <span className="text-3xl font-black mt-2 text-green-700 dark:text-green-300">{onboarded}</span>
                                            </div>
                                            <div className="bg-indigo-50/50 dark:bg-indigo-950/20 p-6 rounded-3xl border border-indigo-100/50 dark:border-indigo-900/30 shadow-sm flex flex-col justify-between">
                                                <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-widest">In Onboarding</span>
                                                <span className="text-3xl font-black mt-2 text-indigo-700 dark:text-indigo-300">{inProgress}</span>
                                            </div>
                                            <div className="bg-amber-50/50 dark:bg-amber-950/20 p-6 rounded-3xl border border-amber-100/50 dark:border-amber-900/30 shadow-sm flex flex-col justify-between">
                                                <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 tracking-widest">Not Started</span>
                                                <span className="text-3xl font-black mt-2 text-amber-700 dark:text-amber-300">{notStarted}</span>
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Filters Panel */}
                                <div className="bg-slate-50 dark:bg-slate-900/30 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-4">
                                    <div className="flex-1 min-w-[200px]">
                                        <input
                                            type="text"
                                            placeholder="Search by constituency name or code..."
                                            value={constituencySearchQuery}
                                            onChange={e => setConstituencySearchQuery(e.target.value)}
                                            className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                                        />
                                    </div>
                                    <div>
                                        <select
                                            value={constituencyStatusFilter}
                                            onChange={e => setConstituencyStatusFilter(e.target.value as any)}
                                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
                                        >
                                            <option value="all">All Onboarding Statuses</option>
                                            <option value="fully_onboarded">Fully Onboarded (100%)</option>
                                            <option value="in_progress">In Progress (20% - 80%)</option>
                                            <option value="not_started">Not Started (0%)</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Table Section */}
                                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 overflow-hidden shadow-sm">
                                    {loadingConstituencies ? (
                                        <div className="flex justify-center items-center py-20">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-100 dark:border-slate-700">
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Constituency</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">County</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Administrators / Staff</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Budgets / Funds</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Bursaries</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Onboarding Status</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest">Subscription</th>
                                                        <th className="px-6 py-4 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                                                    {(() => {
                                                        const filtered = constituencies.filter(c => {
                                                            const matchesSearch = c.name?.toLowerCase().includes(constituencySearchQuery.toLowerCase()) || 
                                                                                  c.code?.toLowerCase().includes(constituencySearchQuery.toLowerCase());
                                                            
                                                            const cUsers = getConstituencyUsers(c);
                                                            const hasAdm = cUsers.some(u => u.role === 'constituency_admin');
                                                            const cFunds = (ngCdfFunds || []).filter(f => f.constituency_name === c.name);
                                                            const cBursaries = (ngCdfBursaries || []).filter(b => b.constituency_name === c.name);

                                                            let progress = 0;
                                                            if (cUsers.length > 0) {
                                                                 if (hasAdm) {
                                                                     if (cFunds.length > 0 && cBursaries.length > 0) progress = 100;
                                                                     else if (cFunds.length > 0) progress = 80;
                                                                     else progress = 50;
                                                                 } else {
                                                                     progress = 20;
                                                                 }
                                                            }

                                                            if (constituencyStatusFilter === 'fully_onboarded' && progress !== 100) return false;
                                                            if (constituencyStatusFilter === 'in_progress' && (progress === 0 || progress === 100)) return false;
                                                            if (constituencyStatusFilter === 'not_started' && progress !== 0) return false;

                                                            return matchesSearch;
                                                        });

                                                        if (filtered.length === 0) {
                                                            return (
                                                                <tr>
                                                                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400 uppercase font-black tracking-widest text-xs">
                                                                        No constituencies found
                                                                    </td>
                                                                </tr>
                                                            );
                                                        }
                                                        return filtered.map(c => {
                                                            const cUsers = getConstituencyUsers(c);
                                                            const hasAdm = cUsers.some(u => u.role === 'constituency_admin');
                                                            const cFunds = (ngCdfFunds || []).filter(f => f.constituency_name === c.name);
                                                            const cBursaries = (ngCdfBursaries || []).filter(b => b.constituency_name === c.name);
                                                            const countyName = (fetchedCounties.length ? fetchedCounties : counties).find(county => county.id === c.countyId)?.name || 'Unknown County';

                                                            let progress = 0;
                                                            let statusText = 'Not Started';
                                                            let statusColor = 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300';

                                                            if (cUsers.length > 0) {
                                                                if (hasAdm) {
                                                                    if (cFunds.length > 0 && cBursaries.length > 0) {
                                                                        progress = 100;
                                                                        statusText = 'Fully Onboarded';
                                                                        statusColor = 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
                                                                    } else if (cFunds.length > 0) {
                                                                        progress = 80;
                                                                        statusText = 'Setup Active';
                                                                        statusColor = 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
                                                                    } else {
                                                                        progress = 50;
                                                                        statusText = 'Admin Ready';
                                                                        statusColor = 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300';
                                                                    }
                                                                } else {
                                                                    progress = 20;
                                                                    statusText = 'Staff Registered';
                                                                    statusColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
                                                                }
                                                            }

                                                            return (
                                                                <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20 transition-all">
                                                                    <td className="px-6 py-4">
                                                                        <div className="font-bold text-slate-800 dark:text-white">{c.name}</div>
                                                                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{c.code || 'NO-CODE'}</div>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                                                                        {countyName}
                                                                    </td>
                                                                    <td className="px-6 py-4">
                                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-full text-xs font-bold">
                                                                            {cUsers.length} Users
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
                                                                        {cFunds.length} Budgets
                                                                    </td>
                                                                    <td className="px-6 py-4 text-sm font-semibold text-slate-600 dark:text-slate-300">
                                                                        {cBursaries.length} Vetted
                                                                    </td>
                                                                    <td className="px-6 py-4">
                                                                        <div className="flex flex-col gap-1 w-32">
                                                                            <span className={`inline-block w-fit px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${statusColor}`}>
                                                                                {statusText}
                                                                            </span>
                                                                            <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                                                                                <div className="bg-indigo-600 h-full transition-all" style={{ width: `${progress}%` }}></div>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-6 py-4 whitespace-nowrap">
                                                                        <div className="flex flex-col">
                                                                            <span className={`px-2.5 py-1 inline-flex text-[9px] font-black uppercase rounded-lg w-fit ${c.status === 'suspended' ? 'bg-red-100 text-red-700' :
                                                                                c.status === 'trial' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                                                                                }`}>
                                                                                {c.status || 'active'}
                                                                            </span>
                                                                            <span className="text-[9px] text-slate-400 font-bold mt-1">
                                                                                {c.status === 'trial' ? (c.trialEndsAt ? `Ends: ${new Date(c.trialEndsAt).toLocaleDateString()}` : 'No limit') : 
                                                                                 c.status === 'suspended' ? 'Suspended' : 
                                                                                 (c.subscriptionEndsAt ? `Ends: ${new Date(c.subscriptionEndsAt).toLocaleDateString()}` : 'Active (Lifetime)')}
                                                                            </span>
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-6 py-4 text-right">
                                                                        <div className="flex justify-end gap-2">
                                                                            <button 
                                                                                onClick={() => setViewingConstituencyUsers(c)} 
                                                                                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                                                                            >
                                                                                View Users
                                                                            </button>
                                                                            <button 
                                                                                onClick={() => handleOpenExtendModal(c as any)} 
                                                                                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                                                                            >
                                                                                Extend
                                                                            </button>
                                                                            <button 
                                                                                onClick={async () => {
                                                                                    if (props.onToggleConstituencyStatus) {
                                                                                        await props.onToggleConstituencyStatus(c.id);
                                                                                        await fetchConstituenciesData();
                                                                                    }
                                                                                }} 
                                                                                className="px-3 py-1.5 bg-yellow-50 hover:bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                                                                            >
                                                                                {c.status === 'suspended' ? 'Resume' : 'Suspend'}
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        });
                                                    })()}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'all_users' && (
                    <div className="animate-fade-in-up">
                        <UserManager
                            {...props}
                            smsConfig={smsConfig || { provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '' }}
                            users={users || []}
                            departments={departments || []}
                            courses={courses || []}
                            subjects={subjects || []}
                            currentUser={currentUser}
                            onImportUsers={onImportUsers}
                            onImportStudents={onImportStudents}
                            onDeleteUser={props.onDeleteUser}
                            onEditUser={props.onEditUser}
                            onWithdrawRequest={async () => { }}
                            letterheadConfig={localCompanyInfo.letterheadConfig}
                            logoUrl={localCompanyInfo.logoUrl}
                            footerImageUrl={localCompanyInfo.footerImageUrl}
                            onSendSms={props.onSendSms}
                            onAddParent={props.onAddParent}
                            onDeleteParent={props.onDeleteParent}
                        />
                    </div>
                )}

                {activeTab === 'communications' && (
                    <div className="animate-fade-in-up">
                        <CommunicationsManager
                            {...props}
                            onSendSms={onSendSms || (async () => ({ success: false, message: 'SMS service disabled' }))}
                            currentUser={currentUser}
                            smsBalance={props.companyDetails?.smsBalance || 0}
                            currentInstitution={props.currentInstitution}
                            mpesaConfig={companyDetails?.mpesaConfig}
                            smsConfig={props.smsConfig}
                            onRefreshData={onRefreshData}
                            transactions={transactions}
                        />
                    </div>
                )}

                {activeTab === 'integrations' && (
                    <div className="animate-fade-in-up">
                        <SuperAdminWhatsAppSettings
                            companyDetails={companyDetails}
                            onUpdateCompanyDetails={props.onUpdateCompanyDetails}
                            institutions={institutions}
                            currentUser={currentUser}
                        />
                    </div>
                )}

                {activeTab === 'dahua_biometrics' && (
                    <div className="animate-fade-in-up">
                        <SuperAdminDahuaManager
                            institutions={institutions}
                            onRefreshData={onRefreshData}
                        />
                    </div>
                )}



                {activeTab === 'academics' && (
                    <div className="space-y-6 animate-fade-in-up">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm mb-6">
                            <nav className="flex space-x-2" aria-label="Tabs">
                                <button
                                    onClick={() => setAcademicsSubTab('subjects')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'subjects' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Subjects / Units
                                </button>
                                <button
                                    onClick={() => setAcademicsSubTab('courses')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'courses' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Courses / Grades
                                </button>
                                <button
                                    onClick={() => setAcademicsSubTab('registry')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'registry' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Global School Registry
                                </button>
                                <button
                                    onClick={() => setAcademicsSubTab('discipline')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'discipline' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Discipline
                                </button>
                                <button
                                    onClick={() => setAcademicsSubTab('insights')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'insights' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Exam Insights
                                </button>
                                <button
                                    onClick={() => setAcademicsSubTab('reports')}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${academicsSubTab === 'reports' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
                                >
                                    Intelligence Hub
                                </button>
                            </nav>
                        </div>

                        {academicsSubTab === 'subjects' && (
                            <SubjectManager
                                subjects={subjects || []}
                                departments={departments || []}
                                rooms={rooms || []}
                                courses={courses || []}
                                onAddSubject={props.onAddSubject}
                                onUpdateSubject={props.onUpdateSubject}
                                onDeleteSubject={props.onDeleteSubject}
                                onImportSubjectsAndAssociate={props.onImportSubjectsAndAssociate}
                                onAssociateSubjectToCourseLevel={props.onAssociateSubjectToCourseLevel}
                                onDisassociateSubjectFromCourseLevel={props.onDisassociateSubjectFromCourseLevel}
                                timetableSettings={timetableSettings || INITIAL_TIMETABLE_SETTINGS}
                                onSaveTimetableSettings={props.onSaveTimetableSettings}
                                letterheadConfig={
                                    letterheadConfig || { headerImageUrl: null, stampImageUrl: null }
                                }
                                logoUrl={logoUrl}
                                footerImageUrl={footerImageUrl}
                                buildings={buildings || []}
                                currentInstitution={currentInstitution}
                                currentUser={currentUser}
                                onUpdateCourse={props.onUpdateCourse}
                            />
                        )}

                        {academicsSubTab === 'courses' && (
                            <CourseManager
                                courses={courses || []}
                                subjects={subjects || []}
                                departments={departments || []}
                                academicLevels={academicLevels || []}
                                letterheadConfig={
                                    letterheadConfig || { headerImageUrl: null, stampImageUrl: null }
                                }
                                logoUrl={logoUrl || null}
                                footerImageUrl={footerImageUrl || null}
                                onAddCourse={props.onAddCourse}
                                onUpdateCourse={props.onUpdateCourse}
                                onDeleteCourse={props.onDeleteCourse}
                                onImportCourses={props.onImportCourses}
                                onAssociateSubjectToCourseLevel={props.onAssociateSubjectToCourseLevel}
                                onDisassociateSubjectFromCourseLevel={props.onDisassociateSubjectFromCourseLevel}
                                onDirectAssign={props.onDirectAssign}
                                onWithdrawRequest={props.onWithdrawRequestStatus}
                                onUpdateRequest={props.onUpdateRequest}
                                currentUser={currentUser}
                                currentInstitution={currentInstitution}
                                rooms={rooms || []}
                                users={users || []}
                                allocations={allocations || []}
                                timetableSettings={timetableSettings || INITIAL_TIMETABLE_SETTINGS}
                                onSaveTimetableSettings={props.onSaveTimetableSettings}
                            />
                        )}

                        {academicsSubTab === 'registry' && (
                            <SchoolRegistryManager 
                                registry={schoolRegistry}
                                onRefresh={fetchSchoolRegistry}
                                onAccessPortal={onLoginAsAdmin}
                                onAccessAlumnaPortal={onAccessAlumnaPortal}
                            />
                        )}

                        {academicsSubTab === 'discipline' && (
                            <Suspense fallback={<div className="h-96 flex items-center justify-center"><ArrowPathIcon className="w-8 h-8 animate-spin text-slate-300" /></div>}>
                                <DisciplineManager
                                    incidents={props.incidents || []}
                                    students={users.filter(u => u.role === 'student')}
                                    onAddIncident={props.onAddIncident || (async () => {})}
                                />
                            </Suspense>
                        )}

                        {academicsSubTab === 'insights' && (
                            <Suspense fallback={<div className="h-96 flex items-center justify-center"><ArrowPathIcon className="w-8 h-8 animate-spin text-slate-300" /></div>}>
                                <ExamInsights
                                    assessment={assessments[0]}
                                    marks={assessmentMarks}
                                    subjects={subjects}
                                    students={users.filter(u => u.role === 'student')}
                                    teachers={users.filter(u => (u.role === 'lecturer' || u.role === 'teacher') && !isSuperAdminUser(u))}
                                />
                            </Suspense>
                        )}

                        {academicsSubTab === 'reports' && (
                            <Suspense fallback={<div className="h-96 flex items-center justify-center"><ArrowPathIcon className="w-8 h-8 animate-spin text-slate-300" /></div>}>
                                <AcademicReportsHub
                                    students={users.filter(u => u.role === 'student')}
                                    assessments={assessments}
                                    marks={assessmentMarks}
                                    subjects={subjects}
                                    institution={currentInstitution || institutions[0]}
                                    gradingSystem={currentInstitution?.gradingSystem || null}
                                />
                            </Suspense>
                        )}
                    </div>
                )}
                
                {activeTab === 'marketing' && (
                    <div className="space-y-10 animate-fade-in pb-20">
                        <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm">
                            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                <div>
                                    <h2 className="text-3xl font-black uppercase tracking-tighter text-slate-900 dark:text-white flex items-center gap-4">
                                        Marketing <span className="text-amber-500">Center</span>
                                    </h2>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">Manage Generated Adverts & Social Distribution</p>
                                </div>
                                <div className="flex gap-2">
                                    <button className="px-6 py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">Archive</button>
                                    <button className="px-6 py-3 bg-amber-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-amber-200/50">New Campaign</button>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {generatedAdverts.map((ad) => (
                                <div key={ad.id} className="group bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 overflow-hidden hover:shadow-2xl transition-all duration-500 flex flex-col">
                                    <div className="h-64 relative overflow-hidden">
                                        <img src={ad.image} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" alt={ad.title} />
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-transparent to-transparent"></div>
                                        
                                        {/* Hover Premium View 3D Gallery overlay */}
                                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-slate-950/40 backdrop-blur-[2px]">
                                            <button 
                                                onClick={() => {
                                                    setSelectedAdForGallery(ad);
                                                    const idx = (ad.images || [ad.image]).indexOf(ad.image);
                                                    setActiveGalleryImageIndex(idx >= 0 ? idx : 0);
                                                }}
                                                className="px-6 py-3 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white rounded-full text-[9px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-white transition-all shadow-xl hover:scale-105 duration-300 flex items-center gap-2 border border-white/10"
                                            >
                                                <EyeIcon className="w-4 h-4" /> View 3D Gallery
                                            </button>
                                        </div>

                                        <div className="absolute top-6 left-6">
                                            <span className="bg-white/20 backdrop-blur-md px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest text-white border border-white/20">
                                                {ad.category || 'General'}
                                            </span>
                                        </div>
                                        <div className="absolute bottom-6 left-8 right-8">
                                            <h3 className="text-xl font-black text-white uppercase italic tracking-tight">{ad.title}</h3>
                                        </div>
                                    </div>

                                    {/* Scrollable Thumbnails Bar displaying ALL generated options */}
                                    <div className="flex gap-2.5 px-8 pt-6 pb-2 overflow-x-auto bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800/80 scrollbar-none">
                                        {(ad.images || [ad.image]).map((imgUrl: string, idx: number) => (
                                            <button
                                                key={idx}
                                                onClick={() => {
                                                    setGeneratedAdverts(prev => prev.map(item => item.id === ad.id ? { ...item, image: imgUrl } : item));
                                                }}
                                                className={`w-14 h-14 rounded-2xl overflow-hidden border-2 flex-shrink-0 transition-all duration-300 hover:scale-105 ${ad.image === imgUrl ? 'border-amber-500 ring-4 ring-amber-500/10 scale-105' : 'border-transparent opacity-50 hover:opacity-100'}`}
                                                title={`Switch to 3D Render ${idx + 1}`}
                                            >
                                                <img src={imgUrl} className="w-full h-full object-cover" alt={`Preview ${idx + 1}`} />
                                            </button>
                                        ))}
                                    </div>

                                    <div className="p-8 flex-1 flex flex-col justify-between">
                                        <p className="text-slate-500 text-sm font-medium leading-relaxed mb-8">
                                            {ad.description || 'Stunning AI-generated marketing content for your module.'}
                                        </p>
                                        
                                        <div className="space-y-6">
                                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                                                <div className="flex items-center gap-6">
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Shares</p>
                                                        <p className="text-sm font-black text-slate-900 dark:text-white">{ad.stats?.shares || 0}</p>
                                                    </div>
                                                    <div className="w-px h-8 bg-slate-200 dark:bg-slate-700"></div>
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Engagement</p>
                                                        <p className="text-sm font-black text-slate-900 dark:text-white">{ad.stats?.clicks || 0}</p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button 
                                                        onClick={() => handleShareAdvert('whatsapp', ad)}
                                                        className="p-2.5 bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/20 hover:scale-110 transition-transform"
                                                        title="Share on WhatsApp"
                                                    >
                                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.539 2.016 2.069-.543c.944.513 1.999.784 3.074.786 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.587-5.766-5.768-5.766z" /></svg>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleShareAdvert('twitter', ad)}
                                                        className="p-2.5 bg-slate-900 text-white rounded-xl shadow-lg shadow-slate-900/20 hover:scale-110 transition-transform"
                                                        title="Post on X"
                                                    >
                                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                                                    </button>
                                                    <button 
                                                        onClick={() => handleShareAdvert('copy', ad)}
                                                        className="p-2.5 bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 hover:scale-110 transition-transform"
                                                        title="Copy Assets"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/50 p-12 rounded-[3.5rem] border border-slate-100 dark:border-slate-700 text-center space-y-6">
                            <div className="w-20 h-20 bg-white dark:bg-slate-900 rounded-3xl flex items-center justify-center mx-auto shadow-xl">
                                <SparklesIcon className="w-10 h-10 text-amber-500" />
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">AI Advert Generator</h3>
                            <p className="text-slate-500 max-w-xl mx-auto font-medium">
                                Generate fresh 3D marketing assets for your modules. Our AI engine creates stunning visuals and copy tailored for your institutional brand.
                            </p>
                            
                            <div className="max-w-md mx-auto relative group">
                                <input 
                                    type="text" 
                                    value={advertPrompt}
                                    onChange={(e) => setAdvertPrompt(e.target.value)}
                                    placeholder="Describe your vision (e.g. 3D car in futuristic showroom)..."
                                    className="w-full h-16 pl-8 pr-32 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-2xl text-xs font-bold focus:border-amber-500 transition-all outline-none"
                                />
                                <button 
                                    onClick={handleGenerateAdvert}
                                    disabled={isGeneratingAdvert || !advertPrompt.trim()}
                                    className="absolute right-2 top-2 bottom-2 px-6 bg-slate-900 dark:bg-amber-500 text-white rounded-xl font-black uppercase text-[9px] tracking-widest hover:scale-105 transition-transform disabled:opacity-50 disabled:grayscale"
                                >
                                    {isGeneratingAdvert ? 'Generating...' : 'Generate'}
                                </button>
                            </div>
                        </div>

                        {/* Interactive 3D Gallery Modal */}
                        {selectedAdForGallery && (
                            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-xl animate-fade-in p-4 overflow-y-auto">
                                <div className="absolute top-6 right-6 flex gap-4">
                                    <button 
                                        onClick={() => {
                                            const imgUrl = (selectedAdForGallery.images || [selectedAdForGallery.image])[activeGalleryImageIndex];
                                            const link = document.createElement('a');
                                            link.href = imgUrl;
                                            link.download = `${selectedAdForGallery.title.toLowerCase().replace(/\s+/g, '_')}_3d.png`;
                                            document.body.appendChild(link);
                                            link.click();
                                            document.body.removeChild(link);
                                        }}
                                        className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all border border-white/10 hover:scale-110 flex items-center justify-center shadow-lg"
                                        title="Download Image"
                                    >
                                        <DocumentArrowDownIcon className="w-5 h-5" />
                                    </button>
                                    <button 
                                        onClick={() => setSelectedAdForGallery(null)}
                                        className="p-3 bg-white/10 hover:bg-red-500 text-white rounded-full transition-all border border-white/10 hover:scale-110 flex items-center justify-center shadow-lg"
                                    >
                                        <XIcon className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="w-full max-w-6xl flex flex-col lg:flex-row gap-8 items-center justify-between my-auto py-12">
                                    {/* Main Display and Controls */}
                                    <div className="flex-1 flex flex-col items-center gap-6 w-full">
                                        <div className="relative w-full max-w-4xl aspect-[16/10] bg-slate-900 rounded-[2.5rem] border border-white/10 overflow-hidden shadow-2xl group/modal">
                                            <img 
                                                src={(selectedAdForGallery.images || [selectedAdForGallery.image])[activeGalleryImageIndex]} 
                                                className="w-full h-full object-cover transition-transform duration-700" 
                                                alt={selectedAdForGallery.title} 
                                            />
                                            
                                            {/* Previous/Next Nav Arrow Controls */}
                                            {selectedAdForGallery.images && selectedAdForGallery.images.length > 1 && (
                                                <>
                                                    <button 
                                                        onClick={() => {
                                                            setActiveGalleryImageIndex(prev => 
                                                                prev === 0 ? selectedAdForGallery.images.length - 1 : prev - 1
                                                            );
                                                        }}
                                                        className="absolute left-6 top-1/2 -translate-y-1/2 p-4 bg-slate-950/60 hover:bg-amber-500 text-white rounded-full transition-all backdrop-blur-md opacity-0 group-hover/modal:opacity-100 border border-white/10 shadow-lg scale-90 hover:scale-100"
                                                    >
                                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" /></svg>
                                                    </button>
                                                    <button 
                                                        onClick={() => {
                                                            setActiveGalleryImageIndex(prev => 
                                                                prev === selectedAdForGallery.images.length - 1 ? 0 : prev + 1
                                                            );
                                                        }}
                                                        className="absolute right-6 top-1/2 -translate-y-1/2 p-4 bg-slate-950/60 hover:bg-amber-500 text-white rounded-full transition-all backdrop-blur-md opacity-0 group-hover/modal:opacity-100 border border-white/10 shadow-lg scale-90 hover:scale-100"
                                                    >
                                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 5l7 7-7 7" /></svg>
                                                    </button>
                                                </>
                                            )}

                                            <div className="absolute bottom-6 left-8 bg-slate-950/80 backdrop-blur-md px-6 py-2.5 rounded-full border border-white/15">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">
                                                    Image {activeGalleryImageIndex + 1} of {(selectedAdForGallery.images || [selectedAdForGallery.image]).length}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Alternate Thumbnails in Modal */}
                                        {selectedAdForGallery.images && selectedAdForGallery.images.length > 1 && (
                                            <div className="flex gap-3 overflow-x-auto max-w-full pb-2 scrollbar-none justify-center">
                                                {selectedAdForGallery.images.map((imgUrl: string, idx: number) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => setActiveGalleryImageIndex(idx)}
                                                        className={`w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all flex-shrink-0 hover:scale-105 ${activeGalleryImageIndex === idx ? 'border-amber-500 ring-4 ring-amber-500/20 scale-105' : 'border-white/10 opacity-40 hover:opacity-100'}`}
                                                    >
                                                        <img src={imgUrl} className="w-full h-full object-cover" alt={`Modal thumbnail ${idx}`} />
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Sidebar Information / Copy / Share */}
                                    <div className="w-full lg:w-96 text-left space-y-8 bg-slate-900/40 p-8 rounded-[2.5rem] border border-white/15 backdrop-blur-md">
                                        <div>
                                            <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest">
                                                {selectedAdForGallery.category || 'General'}
                                            </span>
                                            <h3 className="text-2xl font-black text-white uppercase italic tracking-tight mt-4">{selectedAdForGallery.title}</h3>
                                            <p className="text-slate-400 text-xs font-medium mt-3 leading-relaxed">{selectedAdForGallery.description}</p>
                                        </div>

                                        <div className="h-px bg-white/10"></div>

                                        <div className="space-y-4">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Engagement Metrics</p>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-center">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Shares</p>
                                                    <p className="text-lg font-black text-white mt-1">{selectedAdForGallery.stats?.shares || 0}</p>
                                                </div>
                                                <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-center">
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Clicks</p>
                                                    <p className="text-lg font-black text-white mt-1">{selectedAdForGallery.stats?.clicks || 0}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Distribute Asset</p>
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => {
                                                        handleShareAdvert('whatsapp', selectedAdForGallery);
                                                        setGeneratedAdverts(prev => prev.map(a => a.id === selectedAdForGallery.id ? { ...a, stats: { ...a.stats, shares: a.stats.shares + 1 } } : a));
                                                    }}
                                                    className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105 flex items-center justify-center gap-2"
                                                >
                                                    WhatsApp
                                                </button>
                                                <button 
                                                    onClick={() => {
                                                        handleShareAdvert('twitter', selectedAdForGallery);
                                                        setGeneratedAdverts(prev => prev.map(a => a.id === selectedAdForGallery.id ? { ...a, stats: { ...a.stats, shares: a.stats.shares + 1 } } : a));
                                                    }}
                                                    className="flex-1 py-4 bg-white text-slate-950 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105 flex items-center justify-center gap-2"
                                                >
                                                    Post on X
                                                </button>
                                            </div>
                                            <button 
                                                onClick={() => {
                                                    handleShareAdvert('copy', selectedAdForGallery);
                                                    setGeneratedAdverts(prev => prev.map(a => a.id === selectedAdForGallery.id ? { ...a, stats: { ...a.stats, shares: a.stats.shares + 1 } } : a));
                                                }}
                                                className="w-full py-4 bg-white/10 hover:bg-white/15 text-white border border-white/15 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105 flex items-center justify-center gap-2"
                                            >
                                                Copy Details Link
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'auto_marketplace' && (
                    <AutomotiveManager
                        institution={currentInstitution || institutions[0]}
                        currentUser={currentUser}
                        users={users || []}
                        companyDetails={localCompanyInfo as any}
                        carListings={carListings || []}
                        carInvoices={props.carInvoices || []}
                        carPayments={props.carPayments || []}
                        carTestDrives={carTestDrives || []}
                        carBankTransactions={props.carBankTransactions || []}
                        onRefreshData={props.onRefreshData}
                        onAddListing={() => {
                            setSelectedListingForEdit(null);
                            setIsAddListingModalOpen(true);
                        }}
                        onEditListing={(listing) => {
                            setSelectedListingForEdit(listing);
                            setIsAddListingModalOpen(true);
                        }}
                        onDeleteListing={async (id) => {
                            if (confirm('Are you sure you want to delete this vehicle listing?')) {
                                await apiService.deleteModuleRecord('car_sales_listings', id);
                                if (props.onRefreshData) props.onRefreshData();
                            }
                        }}
                        onAddInvoice={() => {
                            setSelectedInvoiceForEdit(null);
                            setIsAddCarInvoiceModalOpen(true);
                        }}
                        onEditInvoice={(invoice) => {
                            setSelectedInvoiceForEdit(invoice);
                            setIsAddCarInvoiceModalOpen(true);
                        }}
                        onDeleteInvoice={props.onDeleteCarInvoice}
                        onAddPayment={(invoice) => {
                            setSelectedInvoiceForPayment(invoice || null);
                            setSelectedPaymentForEdit(null);
                            setIsAddCarPaymentModalOpen(true);
                        }}
                        onEditPayment={(payment) => {
                            setSelectedPaymentForEdit(payment);
                            const inv = props.carInvoices?.find(i => i.id === payment.invoiceId) || null;
                            setSelectedInvoiceForPayment(inv);
                            setIsAddCarPaymentModalOpen(true);
                        }}
                        onDeletePayment={props.onDeleteCarPayment}
                        onPrintInvoice={handlePreviewCarInvoice}
                        onPrintReceipt={(pay) => {
                            const inv = props.carInvoices?.find(i => i.id === pay.invoiceId);
                            if (inv) handlePreviewCarReceipt(pay, inv);
                        }}
                        onPrintAgreement={handlePreviewCarAgreement}
                        onReconcileBankTransaction={async (tid, invId) => {
                            if (props.onReconcileBankTransaction) {
                                await props.onReconcileBankTransaction(tid, invId);
                            }
                        }}
                        onFetchBankFeeds={async () => {
                            if (props.onFetchBankFeeds) {
                                await props.onFetchBankFeeds();
                            }
                        }}
                        onAddLead={() => {}}
                        onSwitchPerspective={() => { if (props.onSwitchPerspective) props.onSwitchPerspective(null as any); }}
                        smsConfig={smsConfig || { provider: 'Zettatel', apiKey: '', apiSecret: '', fromNumber: '' }}
                        onSendSms={props.onSendSms}
                        onImportUsers={onImportUsers}
                        onImportStudents={onImportStudents}
                        onDeleteUser={props.onDeleteUser}
                        onEditUser={props.onEditUser}
                        departments={departments || []}
                        courses={courses || []}
                        subjects={subjects || []}
                        counties={counties || []}
                    />
                )}

                {activeTab === 'hospitality' && (
                    <div className="space-y-10 animate-fade-in-up">

                        {/* Header & Quick Action */}
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                            <div>
                                <h1 className="text-4xl font-black uppercase tracking-tighter text-slate-800 dark:text-white">Hospitality <span className="text-indigo-600 italic">Network</span></h1>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                                    <SparklesIcon className="w-3 h-3 text-amber-500" /> Managed Global Tourism Ecosystem
                                </p>
                            </div>
                            <button 
                                onClick={() => window.open('/?view=travel', '_blank')}
                                className="px-10 py-5 bg-indigo-600 text-white rounded-[2rem] font-black uppercase tracking-widest text-[10px] shadow-2xl shadow-indigo-100/50 hover:bg-slate-900 transition-all flex items-center gap-3 active:scale-95"
                            >
                                <GlobeAltIcon className="w-5 h-5" /> Visit Public Travel Hub
                            </button>
                        </div>

                        {/* Network Statistics */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {[
                                { label: 'Active Partners', val: institutions.filter(i => i.institutionType === 'Hospitality').length, icon: <BuildingOfficeIcon className="w-6 h-6" />, color: 'bg-indigo-600' },
                                { label: 'Safaris & Trips', val: 124, icon: <Compass className="w-6 h-6" />, color: 'bg-orange-500' },
                                { label: 'Guest Bookings', val: '2,840', icon: <UserGroupIcon className="w-6 h-6" />, color: 'bg-emerald-500' },
                                { label: 'Platform Revenue Share', val: 'KES 450k', icon: <BanknotesIcon className="w-6 h-6" />, color: 'bg-blue-600' },
                            ].map((stat, i) => (
                                <div key={i} className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm flex flex-col justify-between group hover:border-indigo-500/30 transition-all">
                                    <div className={`w-14 h-14 ${stat.color} text-white rounded-2xl flex items-center justify-center mb-6 shadow-xl`}>
                                        {stat.icon}
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">{stat.label}</p>
                                        <h4 className="text-3xl font-black text-slate-800 dark:text-white group-hover:text-indigo-600 transition-colors uppercase italic">{stat.val}</h4>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Marketplace Preview Section */}
                        <div className="bg-slate-950 rounded-[4rem] p-12 border border-slate-800 relative overflow-hidden group">
                           <div className="absolute top-0 right-0 p-12 opacity-5 rotate-12 group-hover:opacity-10 transition-opacity">
                                <Palmtree className="w-96 h-96 text-indigo-400" />
                            </div>
                            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-12 items-center">
                                <div className="lg:col-span-1 space-y-6">
                                    <h3 className="text-5xl font-black uppercase tracking-tighter text-white leading-none">
                                        Travel Hub <br /> <span className="text-indigo-400">Preview</span>
                                    </h3>
                                    <p className="text-slate-400 text-sm font-bold leading-relaxed mb-6 uppercase tracking-wider italic">
                                        Visualize how hospitality partners are represented in the global marketplace. This is the live view seen by authenticated guests and travelers.
                                    </p>
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-3 text-xs font-black text-white/50 uppercase tracking-widest">
                                            <CheckCircleIcon className="w-5 h-5 text-emerald-500" /> SEO Optimized Listings
                                        </div>
                                        <div className="flex items-center gap-3 text-xs font-black text-white/50 uppercase tracking-widest">
                                            <CheckCircleIcon className="w-5 h-5 text-emerald-500" /> Real-time Booking Sync
                                        </div>
                                        <div className="flex items-center gap-3 text-xs font-black text-white/50 uppercase tracking-widest">
                                            <CheckCircleIcon className="w-5 h-5 text-emerald-500" /> Luxury Aesthetics
                                        </div>
                                    </div>
                                </div>
                                <div className="lg:col-span-2 h-[500px] bg-slate-900 rounded-[3rem] border border-slate-800 overflow-hidden relative shadow-2xl">
                                    <div className="h-full overflow-y-auto scrollbar-none">
                                        <div className="origin-top scale-[0.70] w-[142%] h-[142%] bg-white dark:bg-slate-950 pointer-events-none">
                                            <HospitalityMarketplace 
                                                institutions={institutions} 
                                                onBack={() => {}} 
                                                onViewStore={() => {}} 
                                            />
                                        </div>
                                    </div>
                                    <div className="absolute inset-x-0 bottom-0 py-10 bg-gradient-to-t from-slate-950 to-transparent flex justify-center">
                                        <button 
                                            onClick={() => window.open('/?view=travel', '_blank')}
                                            className="px-10 py-5 bg-white text-slate-950 rounded-[2rem] font-black uppercase text-[10px] tracking-[0.2em] shadow-2xl active:scale-95 transition-all"
                                        >
                                            Inspect External Interface
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Partner Management List */}
                        <div className="bg-white dark:bg-slate-800 rounded-[3.5rem] border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
                            <div className="p-10 border-b border-slate-50 dark:border-slate-700 flex justify-between items-center">
                                <div>
                                    <h3 className="text-2xl font-black uppercase tracking-tighter">Hospitality Partners</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Directory of tourism agencies & hotels</p>
                                </div>
                                <div className="flex gap-3">
                                    <button className="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 text-slate-400 group hover:text-indigo-600 hover:border-indigo-100 transition-all">
                                        <Filter className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                    </button>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-slate-50 dark:bg-slate-900/50">
                                        <tr className="text-left text-[10px] font-black text-slate-400 uppercase tracking-widest italic">
                                            <th className="px-10 py-6">Identity & Brand</th>
                                            <th className="px-10 py-6">Operational Focus</th>
                                            <th className="px-10 py-6">Engagement Status</th>
                                            <th className="px-10 py-6">Platform Lifecycle</th>
                                            <th className="px-10 py-6 text-right">Portfolio Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                                        {institutions.filter(i => i.institutionType === 'Hospitality').map((inst, idx) => (
                                            <tr key={inst.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors group">
                                                <td className="px-10 py-8">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl flex items-center justify-center text-indigo-600 font-black text-xl shadow-inner group-hover:scale-110 transition-transform">
                                                            {inst.name.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-tight">{inst.name}</h4>
                                                            <p className="text-[10px] font-mono text-slate-400 lowercase">{inst.id}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-10 py-8">
                                                    <div className="flex items-center gap-2">
                                                        <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-xl">
                                                            {inst.category?.includes('Safari') ? <Compass className="w-4 h-4 text-orange-600" /> : <Hotel className="w-4 h-4 text-indigo-600" />}
                                                        </div>
                                                        <span className="text-xs font-black uppercase text-slate-600 dark:text-slate-400 tracking-tight">{inst.category || 'General'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-10 py-8">
                                                    <div className="space-y-1">
                                                        <div className="h-1.5 w-32 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                            <div className="h-full bg-indigo-500" style={{ width: `${60 + (idx * 5)}%` }}></div>
                                                        </div>
                                                        <p className="text-[9px] font-black uppercase text-slate-400 tracking-tighter">Engagement Health: {60 + (idx * 5)}%</p>
                                                    </div>
                                                </td>
                                                <td className="px-10 py-8">
                                                    <span className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest ${inst.status === 'active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-amber-50 text-amber-600 border border-amber-100'}`}>
                                                        {inst.status}
                                                    </span>
                                                </td>
                                                <td className="px-10 py-8 text-right">
                                                    <div className="flex justify-end gap-3">
                                                        <button 
                                                            onClick={() => onLoginAsAdmin?.(inst.id)}
                                                            className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-lg shadow-indigo-100"
                                                        >
                                                            Portal
                                                        </button>
                                                        <button 
                                                            onClick={() => openPerspectiveSelection(inst)}
                                                            className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-indigo-600 transition-all"
                                                        >
                                                            <EyeIcon className="w-5 h-5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'external_module' && (
                    <div className="animate-fade-in-up">
                        <ExternalModuleView
                            title="EduAI Advanced Analytics & Support Portal"
                            url="https://support.eduai.co.ke"
                            description="Independent portal for system-wide analytics, support tickets, and advanced platform configuration."
                        />
                    </div>
                )}

                {activeTab === 'user_activity' && (
                    <div className="animate-fade-in-up">
                        <ActivityLogView 
                            activityLog={activityLog || []} 
                            activityLogLimit={props.activityLogLimit}
                            setActivityLogLimit={props.setActivityLogLimit}
                        />
                    </div>
                )}

                {activeTab === 'demo_requests' && (
                    <div className="animate-fade-in-up">
                        <DemoRequestManager 
                            requests={demoRequests} 
                            onUpdateStatus={onUpdateDemoStatus} 
                            companyDetails={companyDetails}
                        />
                    </div>
                )}

                {activeTab === 'lead_scout' && (
                    <div className="animate-fade-in-up">
                        <LeadScoutManager />
                    </div>
                )}

                {activeTab === 'interactions' && (
                    <div className="animate-fade-in-up">
                        <InteractionsManager
                            users={users}
                            requests={requests}
                            onUpdateRequest={props.onUpdateRequest}
                            absenceRequests={[]}
                            timeOffRequests={[]}
                            contracts={[]}
                            feedbackSubmissions={[]}
                            lessonRatings={[]}
                            enrollmentRequests={[]}
                            studentAbsenceRequests={[]}
                            currentUser={props.currentUser}
                            subjects={props.subjects}
                            departments={props.departments}
                            courses={props.courses}
                            generatedTimetable={props.generatedTimetable || []}
                            getLecturerById={() => undefined}
                            letterheadConfig={props.letterheadConfig || { headerImageUrl: null, stampImageUrl: null }}
                            footerImageUrl={props.footerImageUrl || null}
                            onOpenDirectAssign={() => {}}
                        />
                    </div>
                )}

                {activeTab === 'reports' && (
                    <div className="animate-fade-in-up">
                        <SuperAdminReports
                            institutions={institutions}
                            activityLog={activityLog}
                            users={users}
                            transactions={transactions}
                            carInvoices={props.carInvoices || []}
                            carPayments={props.carPayments || []}
                            carListings={carListings || []}
                            carBankTransactions={props.carBankTransactions || []}
                        />
                    </div>
                )}


                {activeTab === 'settings' && (
                    <div className="space-y-6 animate-fade-in-up">
                        <div className="border-b border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar">
                            <nav className="-mb-px flex space-x-6" aria-label="Settings Sub-tabs">
                                <button
                                    onClick={() => setSettingsSubTab('profile')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'profile' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <InformationCircleIcon className="w-4 h-4" /> Platform Profile
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('infrastructure')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'infrastructure' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <ShieldIcon className="w-4 h-4" /> Registry Infrastructure
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('storage')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'storage' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <ArrowUpTrayIcon className="w-4 h-4" /> Asset Storage
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('branding')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'branding' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <SparklesIcon className="w-4 h-4" /> Visual Identity
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('sms')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'sms' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <PaperAirplaneIcon className="w-4 h-4" /> SMS Gateway
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('email')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'email' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <EnvelopeIcon className="w-4 h-4" /> Email Relay
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('whatsapp')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'whatsapp' ? 'border-emerald-500 text-emerald-500' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <ChatBubbleBottomCenterTextIcon className="w-4 h-4" /> WhatsApp Gateway
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('billing')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'billing' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <CreditCardIcon className="w-4 h-4" /> Billing Map
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('sms_pricing')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'sms_pricing' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <CurrencyIcon className="w-4 h-4" /> SMS Pricing
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('marketplace')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'marketplace' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <ShoppingCartIcon className="w-4 h-4" /> Marketplace
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('showcase')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'showcase' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <SparklesIcon className="w-4 h-4" /> Showcase
                                </button>
                                <button
                                    onClick={() => setSettingsSubTab('system_build')}
                                    className={`py-4 px-1 border-b-2 font-black text-[10px] uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${settingsSubTab === 'system_build' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                                >
                                    <CommandLineIcon className="w-4 h-4" /> System Build
                                </button>
                            </nav>
                        </div>

                        <div className="mt-6">
                            {settingsSubTab === 'system_build' && (
                                <div className="space-y-6 animate-fade-in-up">
                                    {/* Full Platform SQL Data Backup Card */}
                                    <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-8 rounded-3xl border-2 border-indigo-500/30 shadow-2xl relative overflow-hidden">
                                        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
                                        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                                            <div className="space-y-3 max-w-2xl">
                                                <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded-full text-[10px] font-black uppercase tracking-widest">
                                                    <Database className="w-3.5 h-3.5" />
                                                    Production Database Vault
                                                </div>
                                                <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
                                                    Full Database Data Backup (.sql)
                                                </h3>
                                                <p className="text-sm text-slate-300 leading-relaxed font-medium">
                                                    Export complete live platform records across all institutions, branches, users, academic programs, and vertical modules into an executable PostgreSQL script with idempotent <code className="text-indigo-300 bg-indigo-950/70 px-1.5 py-0.5 rounded border border-indigo-500/30 font-mono text-xs">ON CONFLICT ("id") DO UPDATE</code> statements.
                                                </p>
                                                {fullSqlExportProgress && (
                                                    <div className="pt-2 space-y-2 max-w-lg">
                                                        <div className="flex justify-between text-xs text-indigo-300 font-bold">
                                                            <span className="truncate max-w-[280px]">Exporting: {fullSqlExportProgress.currentTable}</span>
                                                            <span>{fullSqlExportProgress.completedTables} / {fullSqlExportProgress.totalTables} ({fullSqlExportProgress.percent}%)</span>
                                                        </div>
                                                        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-indigo-500/30">
                                                            <div 
                                                                className="h-full bg-gradient-to-r from-indigo-500 to-sky-400 rounded-full transition-all duration-200" 
                                                                style={{ width: `${Math.max(5, fullSqlExportProgress.percent)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                                                <button
                                                    onClick={() => setIsSqlImportModalOpen(true)}
                                                    className="flex items-center justify-center gap-3 px-6 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] shadow-2xl shadow-emerald-600/40 transition-all active:scale-95 whitespace-nowrap border border-emerald-400/30"
                                                >
                                                    <ArrowUpTrayIcon className="w-5 h-5" />
                                                    <span>Import Full SQL (.sql)</span>
                                                </button>
                                                <button
                                                    onClick={handleDownloadFullSqlData}
                                                    disabled={isExportingFullSql}
                                                    className="flex items-center justify-center gap-3 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] shadow-2xl shadow-indigo-500/40 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap border border-indigo-400/30"
                                                >
                                                    {isExportingFullSql ? (
                                                        <>
                                                            <ArrowPathIcon className="w-5 h-5 animate-spin" />
                                                            <span>Exporting Data ({fullSqlExportProgress?.percent || 0}%)...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <DocumentArrowDownIcon className="w-5 h-5" />
                                                            <span>{downloadReadyBackup ? 'Re-export Full SQL' : 'Download Full SQL Data (.sql)'}</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>

                                        {downloadReadyBackup && (
                                            <div className="mt-6 p-4 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in relative z-10">
                                                <div className="flex items-center gap-3">
                                                    <CheckCircleIcon className="w-6 h-6 text-emerald-400 shrink-0" />
                                                    <div>
                                                        <p className="text-xs font-bold text-white">Latest Backup Ready: <span className="font-mono text-emerald-300">{downloadReadyBackup.fileName}</span></p>
                                                        <p className="text-[10px] text-emerald-400/80 font-medium">{downloadReadyBackup.totalRecords.toLocaleString()} records across {downloadReadyBackup.totalTables} schemas ({(downloadReadyBackup.sqlContent.length / 1024).toFixed(1)} KB)</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 w-full sm:w-auto">
                                                    <button
                                                        onClick={() => executeSafeBlobDownload(downloadReadyBackup.sqlContent, downloadReadyBackup.fileName)}
                                                        className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-emerald-600/30"
                                                    >
                                                        <DocumentArrowDownIcon className="w-4 h-4" />
                                                        Save .sql File
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(downloadReadyBackup.sqlContent);
                                                            success("Copied SQL to clipboard!");
                                                        }}
                                                        className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all"
                                                    >
                                                        Copy SQL
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                                        <div>
                                            <h3 className="text-xl font-black">Database Setup & Schema (DDL)</h3>
                                            <p className="text-sm text-slate-500 mt-1">Export SQL DDL schema migration scripts or inspect table structures.</p>
                                        </div>
                                        <div className="flex bg-slate-100 dark:bg-slate-700 p-1.5 rounded-xl">
                                            <button onClick={() => setMigrationSubTab('full')} className={`px-6 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${migrationSubTab === 'full' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>Full Platform</button>
                                            <button onClick={() => setMigrationSubTab('semester')} className={`px-6 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${migrationSubTab === 'semester' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500'}`}>Modules Only</button>
                                        </div>
                                    </div>
                                    <div className="bg-slate-900 p-8 rounded-3xl shadow-2xl relative border-4 border-slate-800">
                                        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                                            <h4 className="font-bold text-slate-400 uppercase tracking-widest text-[10px]">PostgreSQL DDL Deployment Script</h4>
                                            <div className="flex flex-wrap gap-3">
                                                <button onClick={() => handleCopySql(getFullSqlScriptValue())} className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest transition-all">
                                                    {copyStatus ? <CheckIcon className="w-4 h-4 text-green-500" /> : <CommandLineIcon className="w-4 h-4" />}
                                                    {copyStatus ? 'Copied' : 'Copy DDL'}
                                                </button>
                                                <button onClick={handleDownloadSql} className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-widest shadow-xl transition-all active:scale-95">
                                                    <DocumentArrowDownIcon className="w-4 h-4" /> Download DDL Schema (.sql)
                                                </button>
                                                <button 
                                                    onClick={() => setIsSqlImportModalOpen(true)}
                                                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-emerald-600/30 transition-all active:scale-95"
                                                >
                                                    <ArrowUpTrayIcon className="w-4 h-4" /> Import SQL Script
                                                </button>
                                                <button 
                                                    onClick={handleDownloadFullSqlData} 
                                                    disabled={isExportingFullSql}
                                                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-indigo-600/30 transition-all active:scale-95 disabled:opacity-50"
                                                >
                                                    {isExportingFullSql ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                                                    {isExportingFullSql ? `Exporting SQL (${fullSqlExportProgress?.percent || 0}%)...` : 'Download Full SQL Data'}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="relative group">
                                            <pre className="bg-slate-950 text-indigo-300 p-8 rounded-2xl overflow-auto h-[500px] text-xs font-mono leading-relaxed border border-slate-800/50">
                                                {getFullSqlScriptValue()}
                                            </pre>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {settingsSubTab === 'profile' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm animate-fade-in">
                                    <h3 className="text-lg font-black uppercase mb-6 tracking-tighter">Identity Records</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                        <div className="space-y-6">
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Platform Legal Name</label>
                                                <input type="text" value={localCompanyInfo.name} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, name: e.target.value })} className="form-input" />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Global Support Email</label>
                                                <input type="email" value={localCompanyInfo.email} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, email: e.target.value })} className="form-input" />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Support Phone Number</label>
                                                <input type="tel" value={localCompanyInfo.phone} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, phone: e.target.value })} className="form-input" placeholder="+254 7XX XXX XXX" />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Website URL</label>
                                                <input type="url" value={localCompanyInfo.website} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, website: e.target.value })} className="form-input" placeholder="https://..." />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Android Application URL</label>
                                                <input type="url" value={localCompanyInfo.androidUrl || ''} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, androidUrl: e.target.value })} className="form-input" placeholder="https://play.google.com/store/apps/..." />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Physical Address</label>
                                                <textarea value={localCompanyInfo.address} onChange={e => setLocalCompanyInfo({ ...localCompanyInfo, address: e.target.value })} className="form-input h-20 py-3" placeholder="Street, Building, City, Country" />
                                            </div>
                                            <button onClick={handleSaveGlobalConfigs} disabled={isSavingConfigs} className="btn-primary w-full h-12 shadow-indigo-100">{isSavingConfigs ? 'Synchronizing...' : 'Update System Profile'}</button>
                                        </div>
                                        <label className="p-6 bg-slate-50 dark:bg-slate-900 rounded-[2rem] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center cursor-pointer hover:border-indigo-500 transition-colors">
                                            {localCompanyInfo.logoUrl ? <img loading="lazy" src={localCompanyInfo.logoUrl} className="h-20 object-contain mb-4" alt="Logo" /> : <BuildingOfficeIcon className="w-10 h-10 text-slate-200 mb-2" />}
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">System Logo</p>
                                            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLocalImageUpload(e, 'logo')} />
                                        </label>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'infrastructure' && (
                                <div className="space-y-6 animate-fade-in">
                                    <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm animate-fade-in">
                                        <h3 className="text-lg font-black uppercase mb-6 tracking-tighter">Security & Access</h3>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                                        <ShieldIcon className="w-5 h-5 text-indigo-600" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Super Admin 2FA Enforcement</h4>
                                                        <p className="text-xs text-slate-500">Require Two-Factor Authentication (OTP verification via SMS/Email) when logging into Super Admin accounts.</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        const nextValue = !localCompanyInfo.enforceSuperAdminOtp;
                                                        setLocalCompanyInfo({ ...localCompanyInfo, enforceSuperAdminOtp: nextValue });
                                                    }}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${localCompanyInfo.enforceSuperAdminOtp ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                                >
                                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${localCompanyInfo.enforceSuperAdminOtp ? 'translate-x-6' : 'translate-x-1'}`} />
                                                </button>
                                            </div>

                                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                                        <ShieldIcon className="w-5 h-5 text-indigo-600" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Global 2FA Enforcement (All Tenants)</h4>
                                                        <p className="text-xs text-slate-500">Enable Two-Factor Authentication for ALL institutions and users on the platform.</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        const nextValue = !localCompanyInfo.enforceGlobalOtp;
                                                        setLocalCompanyInfo({ ...localCompanyInfo, enforceGlobalOtp: nextValue });
                                                    }}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${localCompanyInfo.enforceGlobalOtp ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                                >
                                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${localCompanyInfo.enforceGlobalOtp ? 'translate-x-6' : 'translate-x-1'}`} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="mt-6 flex justify-end">
                                            <button onClick={handleSaveGlobalConfigs} disabled={isSavingConfigs} className="btn-primary px-8 h-10 shadow-indigo-100 uppercase tracking-widest text-[10px]">{isSavingConfigs ? 'Saving...' : 'Save Security Settings'}</button>
                                        </div>
                                        {companyDetails && (
                                            <DatabaseSettings
                                                dbConfig={companyDetails.databaseConfig}
                                                onRunAlumniMigration={props.onRunAlumniMigration}
                                                onSave={async (newDbConfig) => {
                                                    if (props.onUpdateCompanyDetails) {
                                                        await props.onUpdateCompanyDetails({ ...props.companyDetails!, databaseConfig: newDbConfig });
                                                    }
                                                }}
                                                onGenerateDemoData={props.onGenerateDemoData}
                                                onClearDemoData={props.onClearDemoData}
                                                isGeneratingDemoData={props.isGeneratingDemoData}
                                                demoDataGenerationProgress={props.demoDataGenerationProgress}
                                                demoDataGenerationMessage={props.demoDataGenerationMessage}
                                            />
                                        )}
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'branding' && (
                                <div className="space-y-8 animate-fade-in">
                                    <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 shadow-sm">
                                        <div className="flex justify-between items-center mb-8">
                                            <h4 className="font-bold text-lg flex items-center gap-2">
                                                <SparklesIcon className="w-5 h-5 text-indigo-500" />
                                                Visual Brand Identity
                                            </h4>
                                            <button onClick={() => setShowDocumentPreview(!showDocumentPreview)} className="text-[10px] font-black uppercase text-indigo-600 hover:underline flex items-center gap-2">
                                                <EyeIcon className="w-4 h-4" /> {showDocumentPreview ? 'Hide Preview' : 'Show Document Map'}
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                            <div className="space-y-6">
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">Application Title</label>
                                                    <input
                                                        type="text"
                                                        value={localCompanyInfo.applicationTitle}
                                                        onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, applicationTitle: e.target.value })}
                                                        className="form-input h-12 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                        placeholder="e.g. Eduai Automation"
                                                    />
                                                    <p className="text-[10px] text-slate-400 mt-2 ml-1 italic font-medium uppercase tracking-tighter">System Branding: This title is displayed on platform headers and reports.</p>
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">Accent Theme Color</label>
                                                    <div className="flex gap-4 items-center">
                                                        <input
                                                            type="color"
                                                            value={props.themeColor}
                                                            onChange={(e) => props.onUpdateThemeColor && props.onUpdateThemeColor(e.target.value)}
                                                            className="h-12 w-24 p-1 rounded-xl border border-slate-200 bg-white cursor-pointer"
                                                        />
                                                        <span className="font-mono text-sm font-bold text-slate-500 uppercase">{props.themeColor}</span>
                                                    </div>
                                                </div>

                                                <div className="p-5 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 space-y-4">
                                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                                        <div>
                                                            <h5 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">Tenant Document Numbering &amp; Sequences</h5>
                                                            <p className="text-[10px] text-slate-400">Configure prefixes and next serial numbers for tenant billing</p>
                                                        </div>
                                                        <div className="flex gap-2 flex-wrap">
                                                            <span className="text-[9px] font-mono font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800">
                                                                Next Inv: {(localCompanyInfo.globalInvoicePrefix || 'INV-').trim()}{localCompanyInfo.globalInvoiceNextNumber || 1001}
                                                            </span>
                                                            <span className="text-[9px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800">
                                                                Next Quo: {(localCompanyInfo.globalQuotePrefix || 'QUO-').trim()}{localCompanyInfo.globalQuoteNextNumber || 1001}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Tenant Invoice Prefix</label>
                                                            <input
                                                                type="text"
                                                                value={localCompanyInfo.globalInvoicePrefix || ''}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalInvoicePrefix: e.target.value })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. INV-"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Next Invoice Number</label>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={localCompanyInfo.globalInvoiceNextNumber ?? 1001}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalInvoiceNextNumber: parseInt(e.target.value, 10) || 1001 })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. 1001"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Tenant Quotation Prefix</label>
                                                            <input
                                                                type="text"
                                                                value={localCompanyInfo.globalQuotePrefix || ''}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalQuotePrefix: e.target.value })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. QUO-"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Next Quotation Number</label>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={localCompanyInfo.globalQuoteNextNumber ?? 1001}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalQuoteNextNumber: parseInt(e.target.value, 10) || 1001 })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. 1001"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Tenant Receipt Prefix</label>
                                                            <input
                                                                type="text"
                                                                value={localCompanyInfo.globalReceiptPrefix || ''}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalReceiptPrefix: e.target.value })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. RCT-"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1 ml-1">Next Receipt Number</label>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={localCompanyInfo.globalReceiptNextNumber ?? 1001}
                                                                onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, globalReceiptNextNumber: parseInt(e.target.value, 10) || 1001 })}
                                                                className="form-input h-11 font-bold text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 w-full"
                                                                placeholder="e.g. 1001"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">Invoice Payment Instructions</label>
                                                    <textarea
                                                        value={localCompanyInfo.paymentInstructions || ''}
                                                        onChange={(e) => setLocalCompanyInfo({ ...localCompanyInfo, paymentInstructions: e.target.value })}
                                                        rows={3}
                                                        className="form-textarea w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 font-bold text-sm shadow-inner transition-all resize-none text-slate-900 dark:text-white"
                                                        placeholder="Enter payment instructions to print on invoices..."
                                                    />
                                                    <p className="text-[10px] text-slate-400 mt-2 ml-1 italic font-medium uppercase tracking-tighter">
                                                        These instructions will be formatted and printed at the bottom of the invoice.
                                                    </p>
                                                </div>
                                                
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">System Logo (Dark Mode Compatible)</label>
                                                    <label className="flex items-center gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 rounded-xl p-4 cursor-pointer hover:border-indigo-500 transition-colors">
                                                        <div className="p-2 bg-white rounded-lg shadow-sm">
                                                            <ArrowUpTrayIcon className="w-5 h-5 text-indigo-600" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="text-xs font-bold text-slate-700">Upload Main Logo</p>
                                                            <p className="text-[10px] text-slate-400">PNG or SVG (Transparent recommended)</p>
                                                        </div>
                                                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLocalImageUpload(e, 'logo')} />
                                                    </label>
                                                    {localCompanyInfo.logoUrl && (
                                                        <div className="mt-3 flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                                            <img loading="lazy" src={localCompanyInfo.logoUrl} className="h-12 object-contain" alt="Logo Preview" />
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase text-slate-900 dark:text-white">Active Logo</p>
                                                                <button onClick={() => setLocalCompanyInfo({ ...localCompanyInfo, logoUrl: '' } as any)} className="text-[9px] font-bold text-red-500 uppercase hover:underline">Remove</button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="space-y-6">
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">Letterhead Header</label>
                                                    <label className="flex items-center gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 rounded-xl p-4 cursor-pointer hover:border-indigo-500 transition-colors">
                                                        <div className="p-2 bg-white rounded-lg shadow-sm">
                                                            <ArrowUpTrayIcon className="w-5 h-5 text-indigo-600" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="text-xs font-bold text-slate-700">Upload Header Image</p>
                                                            <p className="text-[10px] text-slate-400">PNG or JPG (Max 2MB)</p>
                                                        </div>
                                                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLocalImageUpload(e, 'letterhead')} />
                                                    </label>
                                                    {localCompanyInfo.letterheadConfig?.headerImageUrl && (
                                                        <div className="mt-2 h-16 w-full rounded-lg bg-slate-100 overflow-hidden relative">
                                                            <img loading="lazy" src={localCompanyInfo.letterheadConfig.headerImageUrl} alt="Header" className="w-full h-full object-cover opacity-50" />
                                                            <div className="absolute inset-0 flex items-center justify-center">
                                                                <span className="text-[10px] font-black uppercase bg-white/80 px-2 py-1 rounded">Preview</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3 ml-1">Official Footer Image</label>
                                                    <label className="flex items-center gap-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 rounded-xl p-4 cursor-pointer hover:border-indigo-500 transition-colors">
                                                        <div className="p-2 bg-white rounded-lg shadow-sm">
                                                            <ArrowUpTrayIcon className="w-5 h-5 text-indigo-600" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="text-xs font-bold text-slate-700">Upload Footer Image</p>
                                                            <p className="text-[10px] text-slate-400">PNG or JPG (Max 2MB)</p>
                                                        </div>
                                                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleLocalImageUpload(e, 'footer')} />
                                                    </label>
                                                    {localCompanyInfo.footerImageUrl && (
                                                        <div className="mt-2 h-10 w-full rounded-lg bg-slate-100 overflow-hidden relative">
                                                            <img loading="lazy" src={localCompanyInfo.footerImageUrl} alt="Footer" className="w-full h-full object-cover opacity-50" />
                                                        </div>
                                                    )}
                                                </div>

                                                <div>
                                                    <div className="flex items-center justify-between mb-3 ml-1">
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                                            Official Rubber Stamp & Dater
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsStampCustomizerOpen(true)}
                                                            className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <span>⚙️ Configure Stamp</span>
                                                        </button>
                                                    </div>

                                                    <div className="p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between gap-4">
                                                        <div className="flex items-center gap-4">
                                                            <div className="w-16 h-16 bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center p-1 overflow-hidden shadow-sm">
                                                                <KenyanOfficialStamp
                                                                    institution={companyDetails as any}
                                                                    config={localCompanyInfo.letterheadConfig?.stampConfig}
                                                                    date={new Date()}
                                                                    size={56}
                                                                />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-black uppercase text-slate-900 dark:text-white">
                                                                    {localCompanyInfo.letterheadConfig?.stampConfig?.mode === 'uploaded' ? 'Uploaded Custom Stamp' : (localCompanyInfo.letterheadConfig?.stampConfig?.mode === 'none' ? 'No Stamp' : 'Dynamic Kenyan Dater Stamp')}
                                                                </p>
                                                                <p className="text-[10px] text-slate-400 font-medium">
                                                                    {localCompanyInfo.letterheadConfig?.stampConfig?.mode === 'uploaded' ? 'Custom image stamp active' : 'Auto-updates date on receipts & vouchers'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsStampCustomizerOpen(true)}
                                                            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                                                        >
                                                            Customize
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        {showDocumentPreview && (
                                            <div className="mt-12 border-4 border-dashed border-slate-100 rounded-[3.5rem] p-6 bg-slate-50 animate-scale-in origin-top">
                                                <BrandedPaper
                                                    institution={{
                                                        name: localCompanyInfo.name,
                                                        logoUrl: localCompanyInfo.logoUrl
                                                    } as any}
                                                    letterheadConfig={localCompanyInfo.letterheadConfig}
                                                    footerImageUrl={localCompanyInfo.footerImageUrl}
                                                >
                                                    <div className="h-96 flex flex-col items-center justify-center opacity-10 py-32">
                                                        <ClipboardListIcon className="w-24 h-24 text-slate-900 mb-6" />
                                                        <p className="text-2xl font-black text-slate-900 uppercase tracking-[0.2em]">Live Document Preview</p>
                                                    </div>
                                                </BrandedPaper>
                                            </div>
                                        )}

                                        <div className="mt-8 flex justify-end">
                                            <button onClick={handleSaveGlobalConfigs} className="btn-primary h-14 px-12 shadow-indigo-100 uppercase tracking-widest text-xs">Save Branding Map</button>
                                        </div>
                                    </div>

                                    {/* Bulk Align Sequences Card */}
                                    <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm mt-8 animate-fade-in">
                                        <div className="flex items-center gap-2 mb-6">
                                            <Cog8ToothIcon className="w-5 h-5 text-indigo-500" />
                                            <h4 className="font-bold text-lg">Document Numbering Maintenance</h4>
                                        </div>
                                        <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                                            If you have updated the Tenant Invoice or Receipt Prefix, you can bulk align previous documents to follow the new numbering scheme. This process updates existing invoice or receipt numbers sequentially starting from the oldest records.
                                        </p>
                                        <div className="flex flex-wrap gap-4">
                                            <button
                                                onClick={handleBulkAlignInvoices}
                                                disabled={isAligningInvoices}
                                                className="px-6 py-3.5 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center gap-2"
                                            >
                                                {isAligningInvoices ? 'Aligning Invoices...' : 'Align Invoices Sequentially'}
                                            </button>
                                            <button
                                                onClick={handleBulkAlignReceipts}
                                                disabled={isAligningReceipts}
                                                className="px-6 py-3.5 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-colors disabled:opacity-50 flex items-center gap-2"
                                            >
                                                {isAligningReceipts ? 'Aligning Receipts...' : 'Align Receipts Sequentially'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'sms' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-6 animate-fade-in shadow-xl shadow-indigo-50/20">
                                    <h3 className="text-xl font-black uppercase tracking-tight">SMS Gateway Configuration</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Input Format: 254XXXXXXXXX (No brackets or +)</p>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Service Provider</label>
                                            <select
                                                value={localSmsConfig.provider}
                                                onChange={e => setLocalSmsConfig({ ...localSmsConfig, provider: e.target.value })}
                                                className="form-select h-12 font-bold text-sm"
                                            >
                                                <option value="ABMIS">ABMIS (Standard)</option>
                                                <option value="Sematime">Sematime (Modern)</option>
                                                <option value="Zettatel">Zettatel Solutions</option>
                                            </select>
                                        </div>

                                        <div className="md:col-span-2 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-700/50 space-y-6">
                                            <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] mb-4">Connection Settings</h4>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <div className="md:col-span-2">
                                                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Gateway API URL</label>
                                                    <input
                                                        type="text"
                                                        value={localSmsConfig.baseUrl || ''}
                                                        placeholder="e.g., https://sms.abmis.co.ke/SMSApi/send"
                                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLocalSmsConfig({ ...localSmsConfig, baseUrl: e.target.value })}
                                                        className="form-input font-mono text-xs h-10"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">HTTP Method</label>
                                                    <select
                                                        value={localSmsConfig.method || 'GET'}
                                                        onChange={(e) => setLocalSmsConfig({ ...localSmsConfig, method: e.target.value as any })}
                                                        className="form-select h-10 text-xs font-bold"
                                                    >
                                                        <option value="GET">GET</option>
                                                        <option value="POST">POST</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="md:col-span-2"><hr className="border-slate-50 dark:border-slate-700" /></div>

                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">
                                                {localSmsConfig.provider === 'Sematime' ? 'Account ID' : localSmsConfig.provider === 'Zettatel' ? 'User ID' : 'User ID / API Key'}
                                            </label>
                                            <input type="text" autoComplete="off" value={localSmsConfig.apiKey || ''} onChange={e => setLocalSmsConfig({ ...localSmsConfig, apiKey: e.target.value })} className="form-input h-10" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">
                                                {localSmsConfig.provider === 'Sematime' ? 'Auth Token' : localSmsConfig.provider === 'Zettatel' ? 'Password' : 'API Password / Secret'}
                                            </label>
                                            <input type="password" autoComplete="new-password" value={localSmsConfig.apiSecret || ''} onChange={e => setLocalSmsConfig({ ...localSmsConfig, apiSecret: e.target.value })} className="form-input h-10" />
                                        </div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Sender ID / Shortcode</label><input type="text" value={localSmsConfig.fromNumber || ''} onChange={e => setLocalSmsConfig({ ...localSmsConfig, fromNumber: e.target.value })} className="form-input h-10" /></div>

                                        <div className="md:col-span-2 pt-4">
                                            <div className="flex justify-between items-center mb-3">
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest">Custom HTTP Headers</label>
                                                <button
                                                    onClick={() => setLocalSmsConfig(prev => ({ ...prev, headers: [...(prev.headers || []), { name: '', value: '' }] }))}
                                                    className="text-[10px] font-black uppercase text-indigo-600 flex items-center gap-1 hover:underline"
                                                >
                                                    <PlusIcon className="w-3 h-3" /> Add Header
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(localSmsConfig.headers || []).map((header, idx) => (
                                                    <div key={idx} className="flex gap-2 items-center animate-fade-in">
                                                        <input
                                                            type="text"
                                                            value={header.name}
                                                            placeholder="Name (e.g. Accept)"
                                                            onChange={(e) => {
                                                                const newHeaders = [...(localSmsConfig.headers || [])];
                                                                newHeaders[idx].name = e.target.value;
                                                                setLocalSmsConfig({ ...localSmsConfig, headers: newHeaders });
                                                            }}
                                                            className="form-input text-xs font-mono h-10"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={header.value}
                                                            placeholder="Value (e.g. application/json)"
                                                            onChange={(e) => {
                                                                const newHeaders = [...(localSmsConfig.headers || [])];
                                                                newHeaders[idx].value = e.target.value;
                                                                setLocalSmsConfig({ ...localSmsConfig, headers: newHeaders });
                                                            }}
                                                            className="form-input text-xs font-mono h-10"
                                                        />
                                                        <button
                                                            onClick={() => {
                                                                const newHeaders = (localSmsConfig.headers || []).filter((_, i) => i !== idx);
                                                                setLocalSmsConfig({ ...localSmsConfig, headers: newHeaders });
                                                            }}
                                                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                        >
                                                            <XIcon className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                ))}
                                                {(localSmsConfig.headers || []).length === 0 && (
                                                    <p className="text-[10px] text-slate-400 uppercase font-medium italic py-2 ml-1">No custom headers defined.</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="md:col-span-2 pt-4">
                                            <div className="flex justify-between items-center mb-3">
                                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest">Custom Parameters / Body</label>
                                                <button
                                                    onClick={() => setLocalSmsConfig(prev => ({ ...prev, params: [...(prev.params || []), { name: '', value: '' }] }))}
                                                    className="text-[10px] font-black uppercase text-indigo-600 flex items-center gap-1 hover:underline"
                                                >
                                                    <PlusIcon className="w-3 h-3" /> Add Parameter
                                                </button>
                                            </div>
                                            <div className="space-y-2">
                                                {(localSmsConfig.params || []).map((param, idx) => (
                                                    <div key={idx} className="flex gap-2 items-center animate-fade-in">
                                                        <input
                                                            type="text"
                                                            value={param.name}
                                                            placeholder="Parameter Name"
                                                            onChange={(e) => {
                                                                const newParams = [...(localSmsConfig.params || [])];
                                                                newParams[idx].name = e.target.value;
                                                                setLocalSmsConfig({ ...localSmsConfig, params: newParams });
                                                            }}
                                                            className="form-input text-xs font-mono h-10"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={param.value}
                                                            placeholder="Value"
                                                            onChange={(e) => {
                                                                const newParams = [...(localSmsConfig.params || [])];
                                                                newParams[idx].value = e.target.value;
                                                                setLocalSmsConfig({ ...localSmsConfig, params: newParams });
                                                            }}
                                                            className="form-input text-xs font-mono h-10"
                                                        />
                                                        <button
                                                            onClick={() => {
                                                                const newParams = (localSmsConfig.params || []).filter((_, i) => i !== idx);
                                                                setLocalSmsConfig({ ...localSmsConfig, params: newParams });
                                                            }}
                                                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                        >
                                                            <XIcon className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                ))}
                                                {(localSmsConfig.params || []).length === 0 && (
                                                    <p className="text-[10px] text-slate-400 uppercase font-medium italic py-2 ml-1">No custom parameters defined.</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t flex flex-col sm:flex-row justify-between items-center gap-4">
                                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-2 rounded-2xl border border-slate-100 dark:border-slate-800 w-full sm:w-auto">
                                            <input
                                                type="text"
                                                placeholder="Test Phone e.g. 2547XXXXXXXX"
                                                value={testRecipient}
                                                onChange={e => setTestRecipient(e.target.value)}
                                                className="bg-transparent border-none focus:ring-0 text-xs font-bold w-40"
                                            />
                                            <button
                                                onClick={handleTestSms}
                                                disabled={isTesting}
                                                className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-colors"
                                            >
                                                {isTesting ? 'Sending...' : 'Send Test SMS'}
                                            </button>
                                            <button
                                                onClick={handleTestOtp}
                                                disabled={isTesting}
                                                className="px-4 py-2 bg-amber-50 text-amber-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-100 transition-colors"
                                            >
                                                {isTesting ? 'Sending...' : 'Test OTP'}
                                            </button>
                                        </div>
                                        <button onClick={handleSaveGlobalConfigs} disabled={isSavingConfigs} className="btn-primary px-10 h-12 shadow-indigo-100 uppercase tracking-widest text-xs w-full sm:w-auto">Sync Gateway</button>
                                    </div>
                                </div>
                            )}


                            {settingsSubTab === 'email' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-6 animate-fade-in">
                                    <h3 className="text-xl font-black uppercase tracking-tight">Global Email Relay (SMTP)</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">SMTP Host</label><input type="text" value={localEmailConfig.host} onChange={e => setLocalEmailConfig({ ...localEmailConfig, host: e.target.value })} className="form-input" /></div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Port</label><input type="number" value={localEmailConfig.port} onChange={e => setLocalEmailConfig({ ...localEmailConfig, port: Number(e.target.value) })} className="form-input" /></div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Encryption</label><select value={localEmailConfig.encryption} onChange={e => setLocalEmailConfig({ ...localEmailConfig, encryption: e.target.value as any })} className="form-select"><option value="tls">TLS</option><option value="ssl">SSL</option><option value="none">None</option></select></div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Username</label><input type="text" value={localEmailConfig.username} onChange={e => setLocalEmailConfig({ ...localEmailConfig, username: e.target.value })} className="form-input" /></div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Password</label><input type="password" value={localEmailConfig.password} onChange={e => setLocalEmailConfig({ ...localEmailConfig, password: e.target.value })} className="form-input" /></div>
                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Sender Name</label><input type="text" value={localEmailConfig.fromName} onChange={e => setLocalEmailConfig({ ...localEmailConfig, fromName: e.target.value })} className="form-input" /></div>
                                        <div className="md:col-span-2"><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Sender Email</label><input type="email" value={localEmailConfig.fromEmail} onChange={e => setLocalEmailConfig({ ...localEmailConfig, fromEmail: e.target.value })} className="form-input" /></div>
                                    </div>
                                    <div className="pt-6 border-t flex flex-col sm:flex-row justify-between items-center gap-4">
                                        <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-2 rounded-2xl border border-slate-100 dark:border-slate-800 w-full sm:w-auto">
                                            <input
                                                type="email"
                                                placeholder="Test Email Address"
                                                value={testRecipient}
                                                onChange={e => setTestRecipient(e.target.value)}
                                                className="bg-transparent border-none focus:ring-0 text-xs font-bold w-48"
                                            />
                                            <button
                                                onClick={handleTestEmail}
                                                disabled={isTesting}
                                                className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-colors"
                                            >
                                                {isTesting ? 'Sending...' : 'Send Test Email'}
                                            </button>
                                        </div>
                                        <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-12 shadow-indigo-100 uppercase tracking-widest text-xs w-full sm:w-auto">Authorize SMTP</button>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'whatsapp' && (
                                <div className="space-y-6 animate-fade-in-up">
                                    <SuperAdminWhatsAppSettings
                                        companyDetails={companyDetails}
                                        onUpdateCompanyDetails={props.onUpdateCompanyDetails}
                                        institutions={institutions}
                                        currentUser={currentUser}
                                    />
                                </div>
                            )}

                            {settingsSubTab === 'billing' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-8 animate-fade-in">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-6 mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded-lg">
                                                <CreditCardIcon className="w-6 h-6 text-green-600" />
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-black uppercase tracking-tight">Platform Billing Map</h3>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Manage global payment gateways & subscription models</p>
                                            </div>
                                        </div>
                                        <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto overflow-x-auto no-scrollbar">
                                            <button 
                                                onClick={() => setBillingSubTab('mpesa')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'mpesa' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <MpesaIcon className="w-4 h-4" /> Global M-Pesa
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('gateways')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'gateways' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <Cog8ToothIcon className="w-4 h-4" /> Gateways Control
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('ncba')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'ncba' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <NcbaIcon className="w-4 h-4" /> NCBA Bank
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('kcb')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'kcb' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <KcbIcon className="w-4 h-4" /> KCB Integration
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('equity')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'equity' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span> Equity Biller API
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('im')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'im' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span> I&M Bank Collections
                                            </button>
                                            <button 
                                                onClick={() => setBillingSubTab('coop')} 
                                                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${billingSubTab === 'coop' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                                            >
                                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Co-op B2B Gateway
                                            </button>
                                        </div>
                                    </div>

                                    {/* Main Billing Content */}
                                    {billingSubTab === 'mpesa' && (
                                        <div className="animate-fade-in space-y-8">
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                                <div className="space-y-6">
                                                    <h4 className="text-sm font-bold uppercase text-slate-500 border-b pb-1">M-Pesa Daraja Gateway</h4>
                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Gateway Environment</label>
                                                        <select
                                                            value={localMpesaConfig.environment || 'sandbox'}
                                                            onChange={e => setLocalMpesaConfig({ ...localMpesaConfig, environment: e.target.value as any })}
                                                            className="form-select h-12 font-bold text-sm"
                                                        >
                                                            <option value="sandbox">Sandbox (Testing)</option>
                                                            <option value="production">Production (Live)</option>
                                                        </select>
                                                    </div>
                                                    <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Short Code (Paybill)</label><input type="text" value={localMpesaConfig.paybillNumber} onChange={e => setLocalMpesaConfig({ ...localMpesaConfig, paybillNumber: e.target.value })} className="form-input font-mono" placeholder="7-digit code" /></div>
                                                    <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Lipa Na M-Pesa Passkey</label><input type="password" value={localMpesaConfig.passkey} onChange={e => setLocalMpesaConfig({ ...localMpesaConfig, passkey: e.target.value })} className="form-input" /></div>
                                                    <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Consumer Key</label><input type="text" value={localMpesaConfig.consumerKey} onChange={e => setLocalMpesaConfig({ ...localMpesaConfig, consumerKey: e.target.value })} className="form-input" /></div>
                                                    <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Consumer Secret</label><input type="password" value={localMpesaConfig.consumerSecret} onChange={e => setLocalMpesaConfig({ ...localMpesaConfig, consumerSecret: e.target.value })} className="form-input" /></div>
                                                </div>

                                                <div className="space-y-6">
                                                    <h4 className="text-sm font-bold uppercase text-slate-500 border-b pb-1">Standard Subscription Pricing</h4>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Monthly License (KES)</label><input type="number" value={localSubConfig.defaultMonthlyPrice} onChange={e => setLocalSubConfig({ ...localSubConfig, defaultMonthlyPrice: Number(e.target.value) })} className="form-input font-bold text-lg" /></div>
                                                        <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Yearly License (KES)</label><input type="number" value={localSubConfig.defaultYearlyPrice} onChange={e => setLocalSubConfig({ ...localSubConfig, defaultYearlyPrice: Number(e.target.value) })} className="form-input font-bold text-lg" /></div>
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div><label className="block text-[10px] font-black uppercase text-indigo-600 mb-1.5 ml-1">Base Cost Per Additional Student (KES)</label><input type="number" value={localSubConfig.baseCostPerStudent || 0} onChange={e => setLocalSubConfig({ ...localSubConfig, baseCostPerStudent: Number(e.target.value) })} className="form-input font-bold text-lg border-indigo-200 focus:ring-indigo-500" /></div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-indigo-600 mb-1.5 ml-1">Default Student Billing Option</label>
                                                            <select
                                                                value={localSubConfig.studentBillingCycle || 'per_student_month'}
                                                                onChange={e => setLocalSubConfig({ ...localSubConfig, studentBillingCycle: e.target.value as StudentBillingCycle })}
                                                                className="form-select font-bold border-indigo-200 focus:ring-indigo-500"
                                                            >
                                                                {STUDENT_BILLING_CYCLE_OPTIONS.map(opt => (
                                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </div>
                                                    <EducationModulePricingEditor
                                                        rates={localSubConfig.educationModuleRates || {}}
                                                        baseSubConfig={localSubConfig}
                                                        defaultBillingCycle={localSubConfig.studentBillingCycle || 'per_student_month'}
                                                        onChange={(moduleId, next: EducationModuleRateConfig) => {
                                                            const nextRates = {
                                                                ...(localSubConfig.educationModuleRates || {}),
                                                                [moduleId]: next,
                                                            };
                                                            setLocalSubConfig({
                                                                ...localSubConfig,
                                                                educationModuleRates: nextRates,
                                                                ...(moduleId === 'library' ? { libraryCostPerStudent: next.rate } : {}),
                                                                ...(moduleId === 'boarding' ? { boardingCostPerStudent: next.rate } : {}),
                                                                ...(moduleId === 'transport' ? { transportCostPerStudent: next.rate } : {}),
                                                            });
                                                        }}
                                                    />
                                                    <div><label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Property Management Cost per Tenant/Month (KES)</label><input type="number" value={localSubConfig.propertyCostPerTenant || 0} onChange={e => setLocalSubConfig({ ...localSubConfig, propertyCostPerTenant: Number(e.target.value) })} className="form-input font-bold text-lg" /></div>
                                                    <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
                                                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-300">HR &amp; Payroll (Standalone Module Only)</p>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">Cost Per Employee (KES)</label>
                                                                <input type="number" value={localSubConfig.hrPayrollCostPerEmployee || 0} onChange={e => setLocalSubConfig({ ...localSubConfig, hrPayrollCostPerEmployee: Number(e.target.value) })} className="form-input font-bold text-lg" />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1.5 ml-1">HR &amp; Payroll Billing Option</label>
                                                                <select
                                                                    value={localSubConfig.hrPayrollBillingCycle || 'per_employee_month'}
                                                                    onChange={e => setLocalSubConfig({ ...localSubConfig, hrPayrollBillingCycle: e.target.value as StandaloneEmployeeBillingCycle })}
                                                                    className="form-select font-bold"
                                                                >
                                                                    {HR_PAYROLL_BILLING_CYCLE_OPTIONS.map(opt => (
                                                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                                    ))}
                                                                </select>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-[2rem] border border-slate-200">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <InformationCircleIcon className="w-5 h-5 text-indigo-500" />
                                                            <span className="text-[10px] font-black uppercase text-slate-600">Gateway Policy</span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 leading-relaxed">Incoming payments are validated against the Paybill and Account Reference (Institution Code). Subscriptions are automatically extended upon successful callback.</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Scan-to-Pay QR & Direct Client Checkout Studio */}
                                            <div className="p-6 sm:p-8 bg-gradient-to-br from-emerald-50/90 via-teal-50/40 to-slate-50 dark:from-emerald-950/30 dark:via-slate-900/60 dark:to-slate-900 rounded-[2.5rem] border border-emerald-200/80 dark:border-emerald-800/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm">
                                                <div className="flex items-start gap-4">
                                                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20 flex-shrink-0">
                                                        <QrCodeIcon className="w-8 h-8" />
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-[9px] font-black uppercase tracking-widest">
                                                                Scan & Pay STK Trigger
                                                            </span>
                                                            <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">Paybill: {localMpesaConfig.paybillNumber || '4086655'}</span>
                                                        </div>
                                                        <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                                                            Scan-to-Pay QR Code & Standee Generator
                                                        </h4>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl leading-relaxed">
                                                            Print counter standees or share payment links. When a client scans the QR code, they enter their mobile phone number to trigger an instant Safaricom M-Pesa STK PIN prompt.
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap sm:flex-nowrap gap-3 w-full md:w-auto">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const url = `${window.location.origin}/?view=scan-to-pay`;
                                                            navigator.clipboard.writeText(url);
                                                            alert('Public Scan-to-Pay URL copied to clipboard:\n' + url);
                                                        }}
                                                        className="flex-1 md:flex-none h-12 px-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-750 transition-all shadow-sm flex items-center justify-center gap-2"
                                                    >
                                                        Copy Link
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowScanToPayModal(true)}
                                                        className="flex-1 md:flex-none h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
                                                    >
                                                        <QrCodeIcon className="w-4 h-4" /> Standee Studio
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="pt-6 border-t flex flex-col sm:flex-row justify-between items-center gap-4">
                                                <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-2 rounded-2xl border border-slate-100 dark:border-slate-800 w-full sm:w-auto">
                                                    <input
                                                        type="text"
                                                        placeholder="Phone e.g. 2547XXXXXXXX"
                                                        value={testRecipient}
                                                        onChange={e => setTestRecipient(e.target.value)}
                                                        className="bg-transparent border-none focus:ring-0 text-xs font-bold w-40"
                                                    />
                                                    <button
                                                        onClick={handleTestMpesa}
                                                        disabled={isTesting}
                                                        className="px-4 py-2 bg-green-50 text-green-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-green-100 transition-colors"
                                                    >
                                                        {isTesting ? 'Testing...' : 'Test STK Push'}
                                                    </button>
                                                </div>
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-12 shadow-indigo-100 uppercase tracking-widest text-xs w-full sm:w-auto">Save Billing Map</button>
                                            </div>
                                        </div>
                                    )}


                                    {billingSubTab === 'gateways' && (
                                        <div className="animate-fade-in space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                {[
                                                    { id: 'mpesa', name: 'Safaricom M-Pesa', icon: MpesaIcon, color: 'text-green-600', bg: 'bg-green-50' },
                                                    { id: 'ncba', name: 'NCBA Bank (C2B & Open Banking)', icon: NcbaIcon, color: 'text-blue-600', bg: 'bg-blue-50' },
                                                    { id: 'airtel', name: 'Airtel Money', icon: CreditCardIcon, color: 'text-red-500', bg: 'bg-red-50' },
                                                    { id: 'intasend', name: 'Intasend (Card/Airtel)', icon: CreditCardIcon, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                                                    { id: 'equity', name: 'Equity Bank Biller', icon: CreditCardIcon, color: 'text-red-700', bg: 'bg-red-50' },
                                                    { id: 'im', name: 'I&M Bank Collections', icon: CreditCardIcon, color: 'text-blue-700', bg: 'bg-blue-50' },
                                                ].map(gw => (
                                                    <div 
                                                        key={gw.id}
                                                        onClick={() => {
                                                            const current = localCompanyInfo.enabledGateways || [];
                                                            const next = current.includes(gw.id) ? current.filter(id => id !== gw.id) : [...current, gw.id];
                                                            setLocalCompanyInfo({ ...localCompanyInfo, enabledGateways: next } as any);
                                                        }}
                                                        className={`p-6 rounded-[2.5rem] border-2 cursor-pointer transition-all ${
                                                            (localCompanyInfo.enabledGateways || []).includes(gw.id) 
                                                                ? 'border-indigo-500 bg-indigo-50/30' 
                                                                : 'border-slate-100 bg-white hover:border-slate-200'
                                                        }`}
                                                    >
                                                        <div className="flex justify-between items-center">
                                                            <div className="flex items-center gap-4">
                                                                <div className={`p-3 rounded-2xl ${gw.bg} ${gw.color}`}>
                                                                    <gw.icon className="w-6 h-6" />
                                                                </div>
                                                                <div>
                                                                    <h4 className="text-sm font-black uppercase tracking-tight">{gw.name}</h4>
                                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                                        {(localCompanyInfo.enabledGateways || []).includes(gw.id) ? 'Active' : 'Disabled'}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <div className={`w-12 h-6 rounded-full p-1 transition-all ${
                                                                (localCompanyInfo.enabledGateways || []).includes(gw.id) ? 'bg-indigo-500' : 'bg-slate-200'
                                                            }`}>
                                                                <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                                                                    (localCompanyInfo.enabledGateways || []).includes(gw.id) ? 'translate-x-6' : 'translate-x-0'
                                                                }`} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="p-6 bg-amber-50 dark:bg-amber-900/10 rounded-3xl border border-amber-100 dark:border-amber-900/20">
                                                <p className="text-xs text-amber-700 dark:text-amber-500 leading-relaxed font-bold">
                                                    Note: Disabled gateways will be hidden from the "Buy SMS" and "Subscription Renewal" screens for all tenants.
                                                </p>
                                            </div>
                                            <div className="pt-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary w-full h-14 shadow-indigo-100 dark:shadow-none uppercase tracking-widest text-xs">Update Gateway Visibility</button>
                                            </div>
                                        </div>
                                    )}

                                    
                                    {billingSubTab === 'ncba' && (
                                        <div className="animate-fade-in space-y-6">
                                            {/* NCBA Server Outbound IP for Whitelisting */}
                                            <div className="p-6 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent dark:from-amber-950/30 dark:via-amber-950/15 rounded-[2.5rem] border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                                                <div className="flex items-start sm:items-center gap-4">
                                                    <div className="p-3.5 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-2xl shrink-0 shadow-inner">
                                                        <GlobeAltIcon className="w-6 h-6" />
                                                    </div>
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                                            <h4 className="text-xs font-black uppercase tracking-wider text-amber-900 dark:text-amber-200">
                                                                NCBA Firewall Whitelisting Required
                                                            </h4>
                                                            <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-400/30 tracking-widest">
                                                                Mandatory for Live & UAT
                                                            </span>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                                            <span className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">Server Outbound IP:</span>
                                                            <code className="px-3 py-1 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700/60 rounded-xl font-mono text-amber-900 dark:text-amber-100 font-black select-all cursor-pointer shadow-sm text-xs">
                                                                {ncbaIps?.serverIp || (isLoadingNcbaIp ? 'Detecting server IP...' : '154.159.237.237')}
                                                            </code>
                                                            {ncbaIps?.clientIp && ncbaIps.clientIp !== ncbaIps.serverIp && (
                                                                <span className="text-[10px] text-slate-400 font-mono">
                                                                    (Your Client IP: {ncbaIps.clientIp})
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                                                            NCBA Bank enforces perimeter IP whitelisting on all gateway connections. Share this <strong>Server Outbound IP</strong> with your NCBA integration manager so outbound requests are allowed through the firewall.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 self-stretch sm:self-center shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={loadNcbaIps}
                                                        className="p-3 rounded-2xl border border-amber-400/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 transition-all text-xs"
                                                        title="Refresh IP Detection"
                                                    >
                                                        <ArrowPathIcon className={`w-4 h-4 ${isLoadingNcbaIp ? 'animate-spin' : ''}`} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const ipToCopy = ncbaIps?.serverIp || '154.159.237.237';
                                                            navigator.clipboard.writeText(ipToCopy);
                                                            alert(`📋 Copied NCBA Whitelist IP:\n\n${ipToCopy}\n\nShare this IP with the NCBA Integration Team.`);
                                                        }}
                                                        className="flex-1 sm:flex-initial px-5 py-3 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md flex items-center justify-center gap-2"
                                                    >
                                                        <ClipboardListIcon className="w-4 h-4" />
                                                        Copy Whitelist IP
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 space-y-5">
                                                    <div className="flex items-center gap-4 mb-2">
                                                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-2xl">
                                                            <NcbaIcon className="w-6 h-6 text-blue-600" />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-tight">NCBA C2B STK Push Gateway</h4>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Consumer-to-Business STK Initiation Credentials</p>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Environment</label>
                                                        <select
                                                            value={localNcbaConfig.environment || 'production'}
                                                            onChange={e => {
                                                                const env = e.target.value as any;
                                                                setLocalNcbaConfig({
                                                                    ...localNcbaConfig,
                                                                    environment: env,
                                                                    baseUrl: env === 'sandbox' ? 'https://sandbox.ncbagroup.com' : 'https://c2bapis.ncbagroup.com'
                                                                });
                                                            }}
                                                            className="form-select w-full rounded-2xl text-xs font-bold"
                                                        >
                                                            <option value="production">Production (Live - c2bapis.ncbagroup.com)</option>
                                                            <option value="sandbox">Sandbox (Test - sandbox.ncbagroup.com)</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Base URL</label>
                                                        <input
                                                            type="text"
                                                            value={localNcbaConfig.baseUrl || ''}
                                                            onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, baseUrl: e.target.value })}
                                                            className="form-input w-full rounded-2xl text-xs font-mono"
                                                            placeholder="https://c2bapis.ncbagroup.com"
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Username</label>
                                                            <input
                                                                type="text"
                                                                autoComplete="off"
                                                                name="ncba_c2b_username"
                                                                value={localNcbaConfig.username || localNcbaConfig.clientId || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, username: e.target.value, clientId: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-mono"
                                                                placeholder={(localNcbaConfig as any)?.isConfigured ? 'Saved on server (leave blank to keep)' : 'e.g. NCBA API Username'}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Secret Key</label>
                                                            <input
                                                                type="password"
                                                                autoComplete="new-password"
                                                                name="ncba_c2b_secret"
                                                                value={localNcbaConfig.clientSecret || localNcbaConfig.password || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, clientSecret: e.target.value, password: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-mono"
                                                                placeholder={(localNcbaConfig as any)?.isConfigured ? 'Saved on server (leave blank to keep)' : 'e.g. NCBA Secret Key'}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Paybill Number</label>
                                                            <input
                                                                type="text"
                                                                value={localNcbaConfig.paybill || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, paybill: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-mono"
                                                                placeholder="880100"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Account No / Reference</label>
                                                            <input
                                                                type="text"
                                                                value={localNcbaConfig.accountNumber || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, accountNumber: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-mono"
                                                                placeholder="e.g. 9115310018 or EDUAI"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 space-y-5">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></div>
                                                            <div>
                                                                <h4 className="text-sm font-black uppercase tracking-tight">NCBA Open Banking Gateway</h4>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">APIM Corporate B2C & Transfers</p>
                                                            </div>
                                                        </div>
                                                        <span className="text-[9px] font-black px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 uppercase tracking-widest">Enterprise</span>
                                                    </div>

                                                    {(localNcbaConfig as any)?.isConfigured && (
                                                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                                                            Credentials are stored securely on the server and hidden from browser responses. Leave fields blank to keep your existing live credentials, or enter new values to replace them.
                                                        </div>
                                                    )}

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Open Banking User ID</label>
                                                            <input
                                                                type="text"
                                                                autoComplete="off"
                                                                name="ncba_ob_user_id"
                                                                value={localNcbaConfig.openBankingUserId || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, openBankingUserId: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-bold"
                                                                placeholder={(localNcbaConfig as any)?.isConfigured ? 'Saved on server (leave blank to keep)' : 'e.g. NCBA_CORP_USER'}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Open Banking Password</label>
                                                            <input
                                                                type="password"
                                                                autoComplete="new-password"
                                                                name="ncba_ob_password"
                                                                value={localNcbaConfig.openBankingPassword || ''}
                                                                onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, openBankingPassword: e.target.value })}
                                                                className="form-input w-full rounded-2xl text-xs font-bold"
                                                                placeholder={(localNcbaConfig as any)?.isConfigured ? 'Saved on server (leave blank to keep)' : ''}
                                                            />
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Subscription Key (Ocp-Apim)</label>
                                                        <input
                                                            type="password"
                                                            autoComplete="new-password"
                                                            name="ncba_ob_subscription_key"
                                                            value={localNcbaConfig.subscriptionKey || ''}
                                                            onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, subscriptionKey: e.target.value })}
                                                            className="form-input w-full rounded-2xl text-xs font-mono"
                                                            placeholder={(localNcbaConfig as any)?.isConfigured ? 'Saved on server (leave blank to keep)' : 'Azure APIM Subscription Key'}
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Debit Account Number</label>
                                                        <input
                                                            type="text"
                                                            value={localNcbaConfig.debitAccount || ''}
                                                            onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, debitAccount: e.target.value, senderCif: e.target.value.slice(0, 6) })}
                                                            className="form-input w-full rounded-2xl text-xs font-mono"
                                                            placeholder="e.g. 9115310018"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Open Banking Gateway Base URL</label>
                                                        <input
                                                            type="text"
                                                            value={localNcbaConfig.openBankingBaseUrl || ''}
                                                            onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, openBankingBaseUrl: e.target.value })}
                                                            className="form-input w-full rounded-2xl text-xs font-mono"
                                                            placeholder="https://openbankingtest.api.ncbagroup.com/test/apigateway/"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">Token URL (Optional Override)</label>
                                                        <input
                                                            type="text"
                                                            value={localNcbaConfig.openBankingTokenUrl || ''}
                                                            onChange={e => setLocalNcbaConfig({ ...localNcbaConfig, openBankingTokenUrl: e.target.value })}
                                                            className="form-input w-full rounded-2xl text-xs font-mono"
                                                            placeholder="e.g. https://openbankingtest.api.ncbagroup.com/test/apigateway/token"
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Inbound C2B STK Testing */}
                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center gap-4 mb-6">
                                                    <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-2xl">
                                                        <NcbaIcon className="w-6 h-6 text-blue-600" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-black uppercase tracking-widest">NCBA C2B STK Push Testing (Inbound)</h4>
                                                        <p className="text-[10px] font-bold text-slate-400">Trigger a KES 1 C2B STK Push to verify customer collections</p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Test Phone Number</label>
                                                        <div className="flex gap-2">
                                                            <input
                                                                type="tel"
                                                                value={testRecipient}
                                                                onChange={e => setTestRecipient(e.target.value)}
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="2547XXXXXXXX"
                                                            />
                                                            <button
                                                                onClick={handleTestNcba}
                                                                disabled={isTestingNcba}
                                                                className="px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all shrink-0 shadow-lg shadow-blue-100 dark:shadow-none"
                                                            >
                                                                {isTestingNcba ? 'Pushing...' : 'STK Push'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-wrap gap-3">
                                                        <button
                                                            onClick={async () => {
                                                                setIsTestingNcba(true);
                                                                try {
                                                                    const res = await apiService.testNcbaAuth(localNcbaConfig);
                                                                    if (res.success) {
                                                                        alert('NCBA Auth Success: ' + (res.message || 'C2B Authentication successful'));
                                                                    } else {
                                                                        alert('NCBA Auth Failed: ' + (res.message || 'Check your credentials'));
                                                                    }
                                                                } catch (err: any) {
                                                                    alert('NCBA Connection Error: ' + err.message);
                                                                } finally {
                                                                    setIsTestingNcba(false);
                                                                }
                                                            }}
                                                            disabled={isTestingNcba}
                                                            className="h-12 px-5 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 text-xs font-black uppercase tracking-widest hover:bg-blue-100 transition-colors"
                                                        >
                                                            {isTestingNcba ? 'Verifying...' : 'Test NCBA C2B Auth'}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Outbound Real Funds Transfer Testing (Open Banking) */}
                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border-2 border-emerald-500/20 dark:border-emerald-500/30 space-y-6">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl text-emerald-600">
                                                            <BanknotesIcon className="w-6 h-6" />
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <h4 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-white">NCBA Real Funds Transfer Testing</h4>
                                                                <span className="text-[9px] font-black px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase tracking-widest">Real Outflow</span>
                                                            </div>
                                                            <p className="text-[10px] font-bold text-slate-400">
                                                                Execute live outward money transfers from Debit Account: <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{localNcbaConfig.debitAccount || '9115310018'}</span>
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {/* Transfer Type Selector */}
                                                    <div className="flex items-center bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => setNcbaTransferType('b2c')}
                                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                                                ncbaTransferType === 'b2c'
                                                                    ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-sm'
                                                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                                                            }`}
                                                        >
                                                            M-Pesa B2C
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setNcbaTransferType('ift')}
                                                            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                                                                ncbaTransferType === 'ift'
                                                                    ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-sm'
                                                                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                                                            }`}
                                                        >
                                                            Internal (NCBA to NCBA)
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 ml-1">
                                                            {ncbaTransferType === 'b2c' ? 'Recipient Phone (M-Pesa)' : 'Destination NCBA Account'}
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={ncbaTransferRecipient}
                                                            onChange={e => setNcbaTransferRecipient(e.target.value)}
                                                            className="form-input w-full rounded-2xl text-xs font-mono font-bold"
                                                            placeholder={ncbaTransferType === 'b2c' ? '2547XXXXXXXX' : 'e.g. 91153XXXXX'}
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 ml-1">Beneficiary Name</label>
                                                        <input
                                                            type="text"
                                                            value={ncbaBeneficiaryName}
                                                            onChange={e => setNcbaBeneficiaryName(e.target.value)}
                                                            className="form-input w-full rounded-2xl text-xs font-bold"
                                                            placeholder="e.g. Jane Doe"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 ml-1">
                                                            Amount (KES) {ncbaTransferType === 'b2c' && <span className="text-amber-500 font-normal">(Min 50)</span>}
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min={ncbaTransferType === 'b2c' ? 50 : 1}
                                                            value={ncbaTransferAmount}
                                                            onChange={e => setNcbaTransferAmount(e.target.value)}
                                                            className="form-input w-full rounded-2xl text-xs font-mono font-bold"
                                                            placeholder="50"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 ml-1">Narration / Note</label>
                                                        <input
                                                            type="text"
                                                            value={ncbaTransferNarration}
                                                            onChange={e => setNcbaTransferNarration(e.target.value)}
                                                            className="form-input w-full rounded-2xl text-xs"
                                                            placeholder="Test Real Funds Transfer"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                                    <div className="flex flex-wrap gap-2.5">
                                                        <button
                                                            type="button"
                                                            onClick={handleExecuteFundsTransfer}
                                                            disabled={isExecutingTransfer}
                                                            className="h-12 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/20"
                                                        >
                                                            <PaperAirplaneIcon className="w-4 h-4" />
                                                            {isExecutingTransfer ? 'Executing Transfer...' : `Send KES ${Number(ncbaTransferAmount || 0).toLocaleString()} Real Transfer`}
                                                        </button>

                                                        {ncbaTransferType === 'b2c' && (
                                                            <button
                                                                type="button"
                                                                onClick={handleValidateRecipient}
                                                                disabled={isValidatingRecipient}
                                                                className="h-12 px-5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all"
                                                            >
                                                                {isValidatingRecipient ? 'Validating...' : 'Validate M-Pesa Phone'}
                                                            </button>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap gap-2.5">
                                                        <button
                                                            type="button"
                                                            onClick={handleCheckAccountBalance}
                                                            disabled={isCheckingBalance}
                                                            className="h-12 px-5 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2"
                                                        >
                                                            <CurrencyIcon className="w-4 h-4 text-emerald-500" />
                                                            {isCheckingBalance ? 'Checking...' : 'Check Account Balance'}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleCheckTransactionChecker()}
                                                            disabled={isCheckingTxStatus}
                                                            className="h-12 px-5 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2"
                                                        >
                                                            <ShieldCheckIcon className="w-4 h-4 text-indigo-500" />
                                                            {isCheckingTxStatus ? 'Checking Status...' : 'Check Final Status (Checker)'}
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                setIsTestingNcba(true);
                                                                try {
                                                                    const res = await apiService.testNcbaOpenBankingAuth(localNcbaConfig);
                                                                    setNcbaTransferResult(res);
                                                                    if (res.success && res.accessToken) {
                                                                        alert(`🎉 Open Banking Gateway Connected!\n\nBearer Token issued successfully.${res.isMock ? ' (Mock Mode Active)' : ''}`);
                                                                    } else {
                                                                        alert(`Token Probe Complete.\nCheck the live results panel below to see the status and response for every endpoint tested.`);
                                                                    }
                                                                } catch (err: any) {
                                                                    alert(`Gateway Connection Error: ${err.message}`);
                                                                } finally {
                                                                    setIsTestingNcba(false);
                                                                }
                                                            }}
                                                            disabled={isTestingNcba}
                                                            className="h-12 px-5 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2"
                                                        >
                                                            <ShieldCheckIcon className="w-4 h-4 text-emerald-500" />
                                                            {isTestingNcba ? 'Probing Tokens...' : 'Test Gateway Auth'}
                                                        </button>

                                                        {/* ── NEW: Test B2C Auth ── */}
                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                setIsTestingB2cAuth(true);
                                                                setB2cAuthResult(null);
                                                                try {
                                                                    const res = await apiService.testNcbaB2cAuth(localNcbaConfig);
                                                                    setB2cAuthResult(res);
                                                                } catch (err: any) {
                                                                    setB2cAuthResult({ success: false, message: err.message || 'Network error during B2C probe.' });
                                                                } finally {
                                                                    setIsTestingB2cAuth(false);
                                                                }
                                                            }}
                                                            disabled={isTestingB2cAuth || isTestingNcba}
                                                            className="h-12 px-5 bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100 border border-sky-500/20 text-sky-700 dark:text-sky-300 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all flex items-center gap-2"
                                                        >
                                                            <BanknotesIcon className="w-4 h-4 text-sky-500" />
                                                            {isTestingB2cAuth ? 'Probing B2C...' : 'Test B2C Auth'}
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Live Result Display */}
                                                {ncbaTransferResult && (
                                                    <div className={`p-4 rounded-2xl border text-xs ${
                                                        ncbaTransferResult.success || ncbaTransferResult.succeeded
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                                                            : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                                                    }`}>
                                                        <div className="flex items-center justify-between font-bold mb-1 gap-2 flex-wrap">
                                                            <span className="uppercase tracking-wider">
                                                                {ncbaTransferResult.statusClass === 'final_success'
                                                                    ? '✅ Final Success (Transaction Checker)'
                                                                    : ncbaTransferResult.statusClass === 'final_failure'
                                                                        ? '❌ Final Failure (Transaction Checker)'
                                                                        : ncbaTransferResult.statusClass === 'pending' || ncbaTransferResult.statusClass === 'accepted'
                                                                            ? '⏳ Accepted — Pending Final Confirmation (Rule R11)'
                                                                            : ncbaTransferResult.isDuplicate
                                                                                ? '⚠️ Duplicate Reference (Code 115)'
                                                                                : (ncbaTransferResult.success || ncbaTransferResult.succeeded ? '✅ Succeeded / Active' : 'ℹ️ Bank Response / Status')}
                                                            </span>
                                                            <div className="flex items-center gap-3">
                                                                {(ncbaTransferResult.ftReference || ncbaTransferResult.data?.bankRef || ncbaTransferResult.txnReferenceNo) && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleCheckTransactionChecker(ncbaTransferResult.ftReference || ncbaTransferResult.data?.bankRef || ncbaTransferResult.txnReferenceNo)}
                                                                        disabled={isCheckingTxStatus}
                                                                        className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider"
                                                                    >
                                                                        {isCheckingTxStatus ? 'Checking...' : 'Verify on Transaction Checker'}
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setNcbaTransferResult(null)}
                                                                    className="text-slate-400 hover:text-slate-600 text-[10px] uppercase tracking-widest"
                                                                >
                                                                    Dismiss
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <p className="font-mono text-[11px] mb-2">{ncbaTransferResult.message || 'Response received'}</p>
                                                        <pre className="p-3 bg-black/5 dark:bg-black/30 rounded-xl overflow-x-auto text-[10px] font-mono leading-relaxed">
                                                            {JSON.stringify(ncbaTransferResult, null, 2)}
                                                        </pre>
                                                    </div>
                                                )}

                                                {/* ── B2C Auth Diagnostic Panel ── */}
                                                {b2cAuthResult && (
                                                    <div className={`p-4 rounded-2xl border text-xs ${
                                                        b2cAuthResult.success
                                                            ? 'bg-sky-50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
                                                            : 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                                                    }`}>
                                                        <div className="flex items-center justify-between font-bold mb-2">
                                                            <span className="uppercase tracking-widest text-[10px]">
                                                                {b2cAuthResult.success ? '✅ B2C Auth — Ready' : '⚠️ B2C Auth — Diagnostic'}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => setB2cAuthResult(null)}
                                                                className="text-slate-400 hover:text-slate-600 text-[10px] uppercase tracking-widest"
                                                            >
                                                                Dismiss
                                                            </button>
                                                        </div>
                                                        <p className="font-mono text-[11px] mb-3 font-semibold">{b2cAuthResult.message}</p>

                                                        {/* Step-by-step breakdown */}
                                                        {Array.isArray(b2cAuthResult.steps) && b2cAuthResult.steps.length > 0 && (
                                                            <div className="space-y-1.5 mb-3">
                                                                {b2cAuthResult.steps.map((s: any, i: number) => (
                                                                    <div key={i} className="flex items-start gap-2 p-2 bg-black/5 dark:bg-black/20 rounded-xl">
                                                                        <span className={`mt-0.5 inline-block w-2 h-2 rounded-full flex-shrink-0 ${
                                                                            s.status === 'OK' || s.status === 'REACHABLE' ? 'bg-emerald-500'
                                                                            : s.status === 'FALLBACK' || s.status === 'INFO' ? 'bg-sky-400'
                                                                            : s.status === 'BLOCKED' ? 'bg-red-500'
                                                                            : s.status === 'AUTH_FAIL' ? 'bg-amber-500'
                                                                            : 'bg-slate-400'
                                                                        }`} />
                                                                        <div className="min-w-0">
                                                                            <span className="font-black uppercase tracking-widest text-[9px] mr-2">{s.step}</span>
                                                                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-lg ${
                                                                                s.status === 'OK' || s.status === 'REACHABLE' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                                                                : s.status === 'BLOCKED' ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                                                                                : s.status === 'AUTH_FAIL' ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                                                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                                                            }`}>{s.status}</span>
                                                                            <p className="text-[10px] mt-0.5 font-mono leading-snug opacity-80">{s.detail}</p>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* Auth mode & endpoint info */}
                                                        <div className="text-[10px] font-mono opacity-70 space-y-0.5">
                                                            {b2cAuthResult.authMode && <p>Auth Mode: {b2cAuthResult.authMode}</p>}
                                                            {b2cAuthResult.tokenSourceUrl && <p>Token Source: {b2cAuthResult.tokenSourceUrl}</p>}
                                                            {b2cAuthResult.transferEndpoint && <p>Transfer Endpoint: {b2cAuthResult.transferEndpoint}</p>}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* ── Live NCBA Full Account Statement Generator ── */}
                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 space-y-5">
                                                <div className="flex flex-wrap items-center justify-between gap-3">
                                                    <div>
                                                        <h4 className="text-sm font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                                                            <BanknotesIcon className="w-5 h-5 text-emerald-600" />
                                                            Live NCBA Full Account Statement
                                                        </h4>
                                                        <p className="text-[11px] text-slate-500">
                                                            Pull real bank statement transactions directly from NCBA Open Banking for any date range, with CSV &amp; printable PDF export.
                                                        </p>
                                                    </div>
                                                    {ncbaStatement?.transactions?.length > 0 && (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={handleExportNcbaStatementCsv}
                                                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider"
                                                            >
                                                                Export CSV
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={handlePrintNcbaStatement}
                                                                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-black uppercase tracking-wider"
                                                            >
                                                                Print / PDF
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                                                    <label className="block">
                                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Account Number</span>
                                                        <input
                                                            type="text"
                                                            className="form-input w-full rounded-xl mt-1 text-xs font-mono"
                                                            placeholder={localNcbaConfig.debitAccount || 'e.g. 9115310018'}
                                                            value={ncbaStmtAccount}
                                                            onChange={e => setNcbaStmtAccount(e.target.value)}
                                                        />
                                                    </label>
                                                    <label className="block">
                                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">From Date</span>
                                                        <input
                                                            type="date"
                                                            className="form-input w-full rounded-xl mt-1 text-xs"
                                                            value={ncbaStmtFrom}
                                                            onChange={e => setNcbaStmtFrom(e.target.value)}
                                                        />
                                                    </label>
                                                    <label className="block">
                                                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">To Date</span>
                                                        <input
                                                            type="date"
                                                            className="form-input w-full rounded-xl mt-1 text-xs"
                                                            value={ncbaStmtTo}
                                                            onChange={e => setNcbaStmtTo(e.target.value)}
                                                        />
                                                    </label>
                                                    <button
                                                        type="button"
                                                        disabled={isLoadingNcbaStmt}
                                                        onClick={handleFetchNcbaStatement}
                                                        className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider disabled:opacity-50"
                                                    >
                                                        {isLoadingNcbaStmt ? 'Fetching Live...' : 'Generate Full Statement'}
                                                    </button>
                                                </div>

                                                {ncbaStatement && (
                                                    <div className="space-y-4">
                                                        {!ncbaStatement.success && (
                                                            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                                                                {ncbaStatement.message || ncbaStatement.ErrorMessage || 'Could not retrieve statement from NCBA.'}
                                                            </div>
                                                        )}

                                                        {ncbaStatement.success && (
                                                            <>
                                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                        <p className="text-[10px] font-black uppercase text-slate-400">Transactions</p>
                                                                        <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">{(ncbaStatement.transactions || []).length}</p>
                                                                    </div>
                                                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                        <p className="text-[10px] font-black uppercase text-slate-400">Total Credits</p>
                                                                        <p className="text-lg font-black text-emerald-600 mt-0.5">KES {Number(ncbaStatement.totalCredits || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                                                    </div>
                                                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                        <p className="text-[10px] font-black uppercase text-slate-400">Total Debits</p>
                                                                        <p className="text-lg font-black text-rose-600 mt-0.5">KES {Number(ncbaStatement.totalDebits || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                                                                    </div>
                                                                    <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                                        <p className="text-[10px] font-black uppercase text-slate-400">Available / Closing</p>
                                                                        <p className="text-lg font-black text-indigo-600 mt-0.5">
                                                                            {ncbaStatement.availableBalance ?? ncbaStatement.closingBalance ?? '—'}
                                                                        </p>
                                                                    </div>
                                                                </div>

                                                                <input
                                                                    type="text"
                                                                    placeholder="Filter by reference, narration, or amount..."
                                                                    className="form-input w-full sm:w-80 rounded-xl text-xs"
                                                                    value={ncbaStmtSearch}
                                                                    onChange={e => setNcbaStmtSearch(e.target.value)}
                                                                />

                                                                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-[420px]">
                                                                    <table className="w-full text-left text-xs">
                                                                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-black uppercase text-slate-500 sticky top-0">
                                                                            <tr>
                                                                                <th className="px-3.5 py-2.5">Date</th>
                                                                                <th className="px-3.5 py-2.5">Reference</th>
                                                                                <th className="px-3.5 py-2.5">Type</th>
                                                                                <th className="px-3.5 py-2.5 text-right">Amount</th>
                                                                                <th className="px-3.5 py-2.5 text-right">Balance</th>
                                                                                <th className="px-3.5 py-2.5">Narration</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                            {(ncbaStatement.transactions || [])
                                                                                .filter((r: any) => {
                                                                                    if (!ncbaStmtSearch.trim()) return true;
                                                                                    const q = ncbaStmtSearch.toLowerCase();
                                                                                    return `${r.date} ${r.reference} ${r.type} ${r.amount} ${r.narration}`.toLowerCase().includes(q);
                                                                                })
                                                                                .map((r: any, idx: number) => (
                                                                                    <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                                                        <td className="px-3.5 py-2 font-mono whitespace-nowrap">{r.date}</td>
                                                                                        <td className="px-3.5 py-2 font-mono text-indigo-600 whitespace-nowrap">{r.reference}</td>
                                                                                        <td className="px-3.5 py-2">
                                                                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${r.type === 'DEBIT' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                                                                                {r.type}
                                                                                            </span>
                                                                                        </td>
                                                                                        <td className={`px-3.5 py-2 text-right font-mono font-bold whitespace-nowrap ${r.type === 'DEBIT' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                                                            {r.type === 'DEBIT' ? '-' : '+'}{Number(r.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                                                        </td>
                                                                                        <td className="px-3.5 py-2 text-right font-mono text-slate-500 whitespace-nowrap">{r.runningBalance ?? '—'}</td>
                                                                                        <td className="px-3.5 py-2 text-slate-700 dark:text-slate-300">{r.narration}</td>
                                                                                    </tr>
                                                                                ))}
                                                                            {(ncbaStatement.transactions || []).length === 0 && (
                                                                                <tr>
                                                                                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                                                                        No transactions returned by NCBA for this date range.
                                                                                    </td>
                                                                                </tr>
                                                                            )}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="pt-6 border-t flex flex-col sm:flex-row justify-end items-center gap-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-12 shadow-indigo-100 uppercase tracking-widest text-xs w-full sm:w-auto">Save NCBA Settings</button>
                                            </div>
                                        </div>
                                    )}
                                    {billingSubTab === 'kcb' && (
                                        <div className="animate-fade-in space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl">
                                                            <KcbIcon className="w-6 h-6 text-indigo-600" />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">KCB Buni Credentials</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">Production and Sandbox API keys</p>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">App Key</label>
                                                            <input
                                                                type="text"
                                                                value={localKcbConfig.appKey}
                                                                onChange={e => setLocalKcbConfig({ ...localKcbConfig, appKey: e.target.value })}
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter KCB App Key"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">App Secret</label>
                                                            <input
                                                                type="password"
                                                                value={localKcbConfig.appSecret}
                                                                onChange={e => setLocalKcbConfig({ ...localKcbConfig, appSecret: e.target.value })}
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter KCB App Secret"
                                                            />
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-4">

                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Short Code / Paybill</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.shortCode || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, shortCode: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="e.g. 522533"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Till Number (Optional)</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.tillNumber || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, tillNumber: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="e.g. 876543"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Short Code Type</label>
                                                                <select
                                                                    value={localKcbConfig.sharedShortCode === false ? 'custom' : 'shared'}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, sharedShortCode: e.target.value === 'shared' })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                >
                                                                    <option value="shared">Shared Paybill (522533)</option>
                                                                    <option value="custom">Dedicated Paybill</option>
                                                                </select>
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Environment</label>
                                                                <select
                                                                    value={localKcbConfig.environment}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, environment: e.target.value as any })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                >
                                                                    <option value="sandbox">Sandbox</option>
                                                                    <option value="production">Production</option>
                                                                </select>
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Custom Base URL (Optional)</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.baseUrl || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, baseUrl: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="e.g. https://api.kcbgroup.com"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Custom STK Push URL (Optional)</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.stkPushUrl || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, stkPushUrl: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Custom STK Endpoint URL"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Custom STK Query URL (Optional)</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.queryUrl || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, queryUrl: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Custom Status Query URL"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Custom Authorize URL (Optional)</label>
                                                                <input
                                                                    type="text"
                                                                    value={localKcbConfig.authorizeUrl || ''}
                                                                    onChange={e => setLocalKcbConfig({ ...localKcbConfig, authorizeUrl: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="e.g. https://api.buni.kcbgroup.com/authorize"
                                                                />
                                                            </div>
                                                          <div className="grid grid-cols-3 gap-4">
                                                              <div>
                                                                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Custom Passkey / orgPassKey (Optional)</label>
                                                                  <input
                                                                      type="password"
                                                                      value={localKcbConfig.passkey || ''}
                                                                      onChange={e => setLocalKcbConfig({ ...localKcbConfig, passkey: e.target.value })}
                                                                      className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                      placeholder="Lipa Na M-Pesa Passkey (Required if Dedicated)"
                                                                  />
                                                              </div>
                                                              <div>
                                                                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Organization Short Code</label>
                                                                  <input
                                                                      type="text"
                                                                      value={localKcbConfig.organizationShortCode || ''}
                                                                      onChange={e => setLocalKcbConfig({ ...localKcbConfig, organizationShortCode: e.target.value })}
                                                                      className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                      placeholder="e.g. 777777"
                                                                  />
                                                              </div>
                                                              <div>
                                                                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Credit Account Identifier</label>
                                                                  <input
                                                                      type="text"
                                                                      value={localKcbConfig.creditAccountIdentifier || ''}
                                                                      onChange={e => setLocalKcbConfig({ ...localKcbConfig, creditAccountIdentifier: e.target.value })}
                                                                      className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 transition-all text-slate-900 dark:text-white"
                                                                      placeholder="e.g. JD001"
                                                                  />
                                                              </div>
                                                          </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-2xl">
                                                            <ZapIcon className="w-6 h-6 text-amber-600" />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">KCB Connectivity Testing</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">Trigger simulated KCB STK push</p>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-6">
                                                        <div className="p-6 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-4">Test Phone Number</p>
                                                            <div className="flex items-center gap-3">
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="2547XXXXXXXX"
                                                                    value={testRecipient}
                                                                    onChange={e => setTestRecipient(e.target.value)}
                                                                    className="flex-1 h-12 px-5 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                                                                />
                                                                <button 
                                                                    onClick={handleTestKcb}
                                                                    disabled={isTesting}
                                                                    className="h-12 px-6 bg-indigo-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-lg shadow-indigo-100 dark:shadow-none"
                                                                >
                                                                    {isTesting ? 'Sending...' : 'STK Push'}
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-900/30">
                                                            <InformationCircleIcon className="w-5 h-5 text-amber-600 mt-0.5" />
                                                            <p className="text-[10px] font-bold text-amber-800 dark:text-amber-200"> Ensure your callback URL is correctly whitelisted on KCB Buni for production tests.</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center justify-between mb-6">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl">
                                                            <ChartBarIcon className="w-6 h-6 text-emerald-600" />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">KCB Transaction Logs</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">Recent KCB STK Push and IPN activities</p>
                                                        </div>
                                                    </div>
                                                    <button onClick={() => props.onRefreshData?.()} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-all">
                                                        <ArrowPathIcon className={`w-5 h-5 text-slate-500 ${isTesting ? 'animate-spin' : ''}`} />
                                                    </button>
                                                </div>

                                                <div className="overflow-x-auto">
                                                    <table className="min-w-full">
                                                        <thead>
                                                                                         <tr className="border-b border-slate-200 dark:border-slate-700">
                                                                <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
                                                                <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Phone</th>
                                                                <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</th>
                                                                <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">M-Pesa Ref</th>
                                                                <th className="px-4 py-3 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                                                <th className="px-4 py-3 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                            {(props.transactions || [])
                                                                .filter(t => t.metadata?.provider === 'kcb' || t.checkoutRequestId?.startsWith('KCB_') || t.checkoutRequestId?.startsWith('KCB_CO_'))
                                                                .slice(0, 10)
                                                                .map((txn: MpesaTransaction) => (
                                                                    <tr key={txn.id} className="hover:bg-white/50 dark:hover:bg-white/5 transition-colors">
                                                                        <td className="px-4 py-4 whitespace-nowrap text-[10px] font-bold text-slate-500">{new Date(txn.timestamp).toLocaleDateString()}</td>
                                                                        <td className="px-4 py-4 whitespace-nowrap text-xs font-black">{txn.phoneNumber}</td>
                                                                        <td className="px-4 py-4 whitespace-nowrap text-xs font-black">KES {txn.amount?.toLocaleString()}</td>
                                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                                            {txn.transactionId && txn.transactionId !== txn.id ? (
                                                                                <span className="font-mono text-[10px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-lg">
                                                                                    {txn.transactionId}
                                                                                </span>
                                                                            ) : (
                                                                                <span className="text-[10px] text-slate-400 font-bold">—</span>
                                                                            )}
                                                                        </td>
                                                                        <td className="px-4 py-4 whitespace-nowrap">
                                                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tighter ${
                                                                                txn.status === 'completed' ? 'bg-green-100 text-green-700' :
                                                                                txn.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                                            }`}>
                                                                                {txn.status}
                                                                            </span>
                                                                        </td>
                                                                        <td className="px-4 py-4 whitespace-nowrap text-right">
                                                                            {txn.status === 'pending' && txn.checkoutRequestId && (
                                                                                <button
                                                                                    onClick={() => handleQueryKcbStatus(txn.checkoutRequestId!)}
                                                                                    className="text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-800 tracking-widest"
                                                                                >
                                                                                    Query Status
                                                                                </button>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            {(props.transactions || []).filter(t => t.metadata?.provider === 'kcb' || t.checkoutRequestId?.startsWith('KCB_') || t.checkoutRequestId?.startsWith('KCB_CO_')).length === 0 && (
                                                                <tr>
                                                                    <td colSpan={6} className="px-4 py-10 text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest opacity-50">
                                                                        No KCB transactions found.
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>

                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center gap-4 mb-6">
                                                    <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl">
                                                        <KcbIcon className="w-6 h-6 text-indigo-600" />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-black uppercase tracking-widest">KCB Callback Endpoints</h4>
                                                        <p className="text-[10px] font-bold text-slate-400">Provide these URLs to KCB for IPN and STK Push integrations</p>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to select">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">IPN Endpoint (B2C/C2B)</p>
                                                        <code className="text-xs font-mono text-indigo-600 dark:text-indigo-400 break-all">
                                                            {typeof window !== 'undefined' ? `${window.location.origin}/api/kcb-ipn` : 'https://yourdomain.com/api/kcb-ipn'}
                                                        </code>
                                                    </div>
                                                    <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to select">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">STK Push Callback Endpoint</p>
                                                        <code className="text-xs font-mono text-indigo-600 dark:text-indigo-400 break-all">
                                                            {typeof window !== 'undefined' ? `${window.location.origin}/api/kcb-stk-callback` : 'https://yourdomain.com/api/kcb-stk-callback'}
                                                        </code>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex justify-end pt-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-14 shadow-indigo-200 uppercase tracking-widest text-xs w-full sm:w-auto">Confirm KCB Configuration</button>
                                            </div>
                                        </div>
                                    )}

                                    {billingSubTab === 'equity' && (
                                        <div className="animate-fade-in space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-2xl">
                                                            <span className="w-6 h-6 text-red-600 font-black text-center block">EQ</span>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">Equity Bank Biller Credentials</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">JWT Authentication & Secret Key Configuration</p>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Biller Username</label>
                                                            <input
                                                                type="text"
                                                                defaultValue="equity_biller_user"
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-red-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="equity_biller_user"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Biller Password</label>
                                                            <input
                                                                type="password"
                                                                defaultValue="EquityBiller@2026!"
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-red-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter Biller Password"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">JWT HMAC Secret Key</label>
                                                            <input
                                                                type="password"
                                                                defaultValue="equity-biller-default-jwt-secret-2026"
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-red-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter JWT Signing Secret"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-2xl">
                                                            <span className="w-6 h-6 text-red-600 font-black text-center block">🔗</span>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">Equity Bank Integration Endpoints</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">Provide these REST URL endpoints to Equity Bank Integration Team</p>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-4">
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">1. JWT Token Endpoint (POST /token)</p>
                                                            <code className="text-xs font-mono text-red-600 dark:text-red-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/functions/v1/equity-biller-api/token` : 'https://yourdomain.com/functions/v1/equity-biller-api/token'}
                                                            </code>
                                                        </div>
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">2. Biller Validation Endpoint (POST /validation)</p>
                                                            <code className="text-xs font-mono text-red-600 dark:text-red-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/functions/v1/equity-biller-api/validation` : 'https://yourdomain.com/functions/v1/equity-biller-api/validation'}
                                                            </code>
                                                        </div>
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">3. Biller Notification Endpoint (POST /notification)</p>
                                                            <code className="text-xs font-mono text-red-600 dark:text-red-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/functions/v1/equity-biller-api/notification` : 'https://yourdomain.com/functions/v1/equity-biller-api/notification'}
                                                            </code>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex justify-end pt-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-14 bg-red-600 hover:bg-red-700 shadow-red-200 uppercase tracking-widest text-xs w-full sm:w-auto">Confirm Equity Biller Configuration</button>
                                            </div>
                                        </div>
                                    )}

                                    {billingSubTab === 'im' && (
                                        <div className="animate-fade-in space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-2xl">
                                                            <span className="w-6 h-6 text-blue-600 font-black text-center block">I&M</span>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">I&M Bank Collections Credentials</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">API Key & Basic Authentication credentials</p>
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">API Key (x-api-key Header)</label>
                                                            <input
                                                                type="text"
                                                                defaultValue="im-api-key-default-2026"
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter I&M API Key"
                                                            />
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Callback Username</label>
                                                                <input
                                                                    type="text"
                                                                    defaultValue="im_callback_user"
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Basic Auth Username"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Callback Secret</label>
                                                                <input
                                                                    type="password"
                                                                    defaultValue="im_callback_secret_2026"
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Basic Auth Password"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">I&M Account / Short Code</label>
                                                            <input
                                                                type="text"
                                                                defaultValue="01201928374"
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-blue-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="e.g. 01201928374"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex items-center gap-4 mb-6">
                                                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-2xl">
                                                            <span className="w-6 h-6 text-blue-600 font-black text-center block">🔗</span>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-black uppercase tracking-widest">I&M Bank Callback Endpoints</h4>
                                                            <p className="text-[10px] font-bold text-slate-400">Share these endpoints with I&M Integration Team</p>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-4">
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">1. Customer Validation Endpoint (POST /api/collections/validate)</p>
                                                            <code className="text-xs font-mono text-blue-600 dark:text-blue-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/api/collections/validate` : 'https://yourdomain.com/api/collections/validate'}
                                                            </code>
                                                        </div>
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">2. Payment Notification Endpoint (POST /api/collections/notify)</p>
                                                            <code className="text-xs font-mono text-blue-600 dark:text-blue-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/api/collections/notify` : 'https://yourdomain.com/api/collections/notify'}
                                                            </code>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex justify-end pt-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary px-10 h-14 bg-blue-600 hover:bg-blue-700 shadow-blue-200 uppercase tracking-widest text-xs w-full sm:w-auto">Confirm I&M Bank Configuration</button>
                                            </div>
                                        </div>
                                    )}

                                    {billingSubTab === 'coop' && (
                                        <div className="animate-fade-in space-y-6">
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="flex justify-between items-center mb-6">
                                                        <div className="flex items-center gap-4">
                                                            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl">
                                                                <span className="w-6 h-6 text-emerald-600 font-black text-center block">C</span>
                                                            </div>
                                                            <div>
                                                                <h4 className="text-sm font-black uppercase tracking-widest">Co-op Bank B2B Credentials</h4>
                                                                <p className="text-[10px] font-bold text-slate-400">Gateway Authentication settings</p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const randomId = 'COOP_B2B_' + Math.random().toString(36).substring(2, 10).toUpperCase();
                                                                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
                                                                let randomPassword = '';
                                                                for (let i = 0; i < 16; i++) {
                                                                    randomPassword += chars.charAt(Math.floor(Math.random() * chars.length));
                                                                }
                                                                setLocalCoopConfig({
                                                                    ...localCoopConfig,
                                                                    connectionID: randomId,
                                                                    connectionPassword: randomPassword
                                                                });
                                                            }}
                                                            className="text-[9px] font-black uppercase tracking-widest bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors"
                                                        >
                                                            Generate
                                                        </button>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Service Name</label>
                                                            <input
                                                                type="text"
                                                                value={localCoopConfig.serviceName}
                                                                onChange={e => setLocalCoopConfig({ ...localCoopConfig, serviceName: e.target.value })}
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter Service Name"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Connection ID (Username)</label>
                                                            <input
                                                                type="text"
                                                                value={localCoopConfig.connectionID}
                                                                onChange={e => setLocalCoopConfig({ ...localCoopConfig, connectionID: e.target.value })}
                                                                className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                                                                placeholder="Enter Connection ID"
                                                            />
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Connection Password</label>
                                                                <input
                                                                    type="password"
                                                                    value={localCoopConfig.connectionPassword}
                                                                    onChange={e => setLocalCoopConfig({ ...localCoopConfig, connectionPassword: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Password"
                                                                />
                                                            </div>
                                                            <div>
                                                                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Institution Code</label>
                                                                <input
                                                                    type="text"
                                                                    value={localCoopConfig.institutionCode}
                                                                    onChange={e => setLocalCoopConfig({ ...localCoopConfig, institutionCode: e.target.value })}
                                                                    className="w-full h-12 px-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white"
                                                                    placeholder="Institution Code"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 dark:bg-slate-900/50 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                                                    <div className="space-y-4">
                                                        <div className="flex items-center gap-4 mb-4">
                                                            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl">
                                                                <span className="w-6 h-6 text-emerald-600 font-black text-center block">ℹ</span>
                                                            </div>
                                                            <div>
                                                                <h4 className="text-sm font-black uppercase tracking-widest">Co-op Gateway Specs</h4>
                                                                <p className="text-[10px] font-bold text-slate-400">REST integration endpoints</p>
                                                            </div>
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed mb-2">
                                                            Configure the Co-operative Bank B2B Gateway callbacks. Point the respective bank API endpoints to the URLs below.
                                                        </p>
                                                        
                                                        {/* Server IP Display */}
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Server Outbound IP (For Whitelisting)</p>
                                                            <div className="flex items-center justify-between">
                                                                <code className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 break-all select-all cursor-pointer">
                                                                    {coopIps?.serverIp || 'Loading...'}
                                                                </code>
                                                                <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded text-emerald-600 dark:text-emerald-400 font-bold uppercase">Outbound IP</span>
                                                            </div>
                                                            <p className="text-[9px] font-medium text-slate-400 mt-2">
                                                                Provide this IP address to the Co-operative Bank team to whitelist outgoing callbacks from <strong className="text-slate-650 dark:text-slate-350">{typeof window !== 'undefined' ? window.location.hostname : 'yourdomain.com'}</strong>.
                                                            </p>
                                                        </div>

                                                        {/* Account Validation Endpoint */}
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Account Validation Endpoint</p>
                                                            <code className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/validation` : 'https://yourdomain.com/api/coop-b2b/validation'}
                                                            </code>
                                                        </div>

                                                        {/* Payment Advice Endpoint */}
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Payment Advice Endpoint</p>
                                                            <code className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 break-all">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/payment-advice` : 'https://yourdomain.com/api/coop-b2b/payment-advice'}
                                                            </code>
                                                        </div>

                                                        {/* Credentials Validation Endpoint */}
                                                        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Credentials Validation Endpoint</p>
                                                            <code className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 break-all block mb-2">
                                                                {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/validate-credentials` : 'https://yourdomain.com/api/coop-b2b/validate-credentials'}
                                                            </code>
                                                            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-[10px] font-bold text-slate-500">
                                                                <span className="bg-slate-100 dark:bg-slate-850 px-2 py-1 rounded">Username: <strong className="text-slate-800 dark:text-slate-200">{localCoopConfig.connectionID || 'Not Set'}</strong></span>
                                                                <span className="bg-slate-100 dark:bg-slate-850 px-2 py-1 rounded">Password: <strong className="text-slate-800 dark:text-slate-200">{localCoopConfig.connectionPassword || 'Not Set'}</strong></span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex justify-end pt-4">
                                                <button onClick={handleSaveGlobalConfigs} className="btn-primary bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700 px-10 h-14 shadow-emerald-200 uppercase tracking-widest text-xs w-full sm:w-auto border-emerald-500">Confirm Co-op Configuration</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            {settingsSubTab === 'sms_pricing' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-8 animate-fade-in shadow-xl shadow-indigo-50/20">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                            <CurrencyIcon className="w-6 h-6 text-indigo-600" />
                                        </div>
                                        <h3 className="text-xl font-black uppercase tracking-tight">Global SMS Pricing Rules</h3>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 ml-1">Default Unit Price (KES)</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                value={localSmsConfig.smsUnitPrice || ''}
                                                onChange={e => setLocalSmsConfig({ ...localSmsConfig, smsUnitPrice: parseFloat(e.target.value) })}
                                                className="form-input font-bold text-lg"
                                                placeholder="e.g. 1.00"
                                            />
                                            <p className="text-[10px] text-slate-400 mt-2 ml-1 italic">The standard cost per single SMS message (160 characters).</p>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 ml-1">Min Purchase Quantity</label>
                                            <input
                                                type="number"
                                                value={localSmsConfig.minSmsUnits || ''}
                                                onChange={e => setLocalSmsConfig({ ...localSmsConfig, minSmsUnits: parseInt(e.target.value) })}
                                                className="form-input font-bold text-lg"
                                                placeholder="e.g. 500"
                                            />
                                            <p className="text-[10px] text-slate-400 mt-2 ml-1 italic">Minimum number of units a tenant must buy at once.</p>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        <div className="flex justify-between items-end">
                                            <div>
                                                <h4 className="text-sm font-black uppercase tracking-tight">Institutional Overrides</h4>
                                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mt-1">Tenant-Specific Pricing Exceptions</p>
                                            </div>
                                        </div>

                                        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                                            <table className="min-w-full divide-y divide-slate-100 dark:divide-slate-800">
                                                <thead className="bg-slate-50 dark:bg-slate-950">
                                                    <tr>
                                                        <th className="px-6 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest">Institution</th>
                                                        <th className="px-6 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest">Standard Price</th>
                                                        <th className="px-6 py-3 text-left text-[10px] font-black text-slate-500 uppercase tracking-widest">Custom Price</th>
                                                        <th className="px-6 py-3 text-right text-[10px] font-black text-slate-500 uppercase tracking-widest">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                                                    {institutions.map(inst => (
                                                        <tr key={inst.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                            <td className="px-6 py-4 whitespace-nowrap">
                                                                <div className="text-sm font-bold text-slate-900 dark:text-white">{inst.name}</div>
                                                                <div className="text-[10px] text-slate-400 font-mono">{inst.institutionCode}</div>
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 font-mono">
                                                                KES {localSmsConfig.smsUnitPrice?.toFixed(2) || '1.00'}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap">
                                                                {(inst.customSmsPrice || (inst as any).custom_sms_price) ? (
                                                                    <span className="px-2 py-1 bg-green-50 text-green-700 rounded text-[10px] font-black uppercase tracking-tighter">
                                                                        KES {Number(inst.customSmsPrice || (inst as any).custom_sms_price).toFixed(2)}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-[10px] text-slate-300 uppercase font-bold tracking-widest italic">No Override</span>
                                                                )}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-right">
                                                                <button
                                                                    onClick={() => setEditingInstitution(inst)}
                                                                    className="text-indigo-600 hover:text-indigo-900 font-black text-[10px] uppercase tracking-tighter bg-indigo-50 px-3 py-1.5 rounded-xl transition-colors"
                                                                >
                                                                    Manage Price
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t flex justify-end">
                                        <button
                                            onClick={handleSaveGlobalConfigs}
                                            disabled={isSavingConfigs}
                                            className="btn-primary px-12 h-14 shadow-indigo-100 uppercase tracking-widest text-xs"
                                        >
                                            {isSavingConfigs ? 'Synchronizing...' : 'Sync Pricing Map'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'storage' && (
                                <div className="bg-white dark:bg-slate-800 p-10 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm animate-fade-in space-y-10">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <h3 className="text-2xl font-black uppercase tracking-tighter">Asset Storage Strategy</h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Configure cPanel FTP for high-volume video & image hosting</p>
                                        </div>
                                        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl">
                                            <ArrowUpTrayIcon className="w-8 h-8 text-indigo-600" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">FTP Hostname</label>
                                            <input 
                                                value={localFtpConfig.host} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, host: e.target.value})}
                                                placeholder="ftp.yourserver.com" 
                                                className="form-input" 
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">FTP Port</label>
                                            <input 
                                                type="number" 
                                                value={localFtpConfig.port} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, port: Number(e.target.value)})}
                                                className="form-input" 
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">FTP Username</label>
                                            <input 
                                                value={localFtpConfig.user} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, user: e.target.value})}
                                                className="form-input" 
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">FTP Password</label>
                                            <input 
                                                type="password" 
                                                value={localFtpConfig.password || ''} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, password: e.target.value})}
                                                className="form-input" 
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Remote Root Path</label>
                                            <input 
                                                value={localFtpConfig.remoteRoot} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, remoteRoot: e.target.value})}
                                                placeholder="/public_html/assets" 
                                                className="form-input" 
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Public URL Root</label>
                                            <input 
                                                value={localFtpConfig.publicUrlRoot} 
                                                onChange={e => setLocalFtpConfig({...localFtpConfig, publicUrlRoot: e.target.value})}
                                                placeholder="https://yourserver.com/assets" 
                                                className="form-input" 
                                            />
                                        </div>
                                    </div>

                                    <div className="pt-10 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex justify-between items-center mb-6">
                                            <div>
                                                <h4 className="text-lg font-black uppercase tracking-tighter italic">Google Drive Integration</h4>
                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Connect to Google Workspace for secure asset storage</p>
                                            </div>
                                            <button 
                                                onClick={() => setLocalGoogleDriveConfig({...localGoogleDriveConfig, isActive: !localGoogleDriveConfig.isActive})}
                                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${localGoogleDriveConfig.isActive ? 'bg-green-500 text-white shadow-lg shadow-green-100' : 'bg-slate-100 text-slate-400'}`}
                                            >
                                                {localGoogleDriveConfig.isActive ? 'ACTIVE' : 'INACTIVE'}
                                            </button>
                                        </div>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Client ID</label>
                                                <input 
                                                    value={localGoogleDriveConfig.clientId} 
                                                    onChange={e => setLocalGoogleDriveConfig({...localGoogleDriveConfig, clientId: e.target.value})}
                                                    className="form-input" 
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Client Secret</label>
                                                <input 
                                                    type="password"
                                                    value={localGoogleDriveConfig.clientSecret} 
                                                    onChange={e => setLocalGoogleDriveConfig({...localGoogleDriveConfig, clientSecret: e.target.value})}
                                                    className="form-input" 
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Refresh Token</label>
                                                <input 
                                                    type="password"
                                                    value={localGoogleDriveConfig.refreshToken} 
                                                    onChange={e => setLocalGoogleDriveConfig({...localGoogleDriveConfig, refreshToken: e.target.value})}
                                                    className="form-input" 
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Target Folder ID</label>
                                                <input 
                                                    value={localGoogleDriveConfig.folderId} 
                                                    onChange={e => setLocalGoogleDriveConfig({...localGoogleDriveConfig, folderId: e.target.value})}
                                                    placeholder="Google Drive Folder ID"
                                                    className="form-input" 
                                                />
                                            </div>
                                            <div className="space-y-1.5 flex flex-col pt-6">
                                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">Status</label>
                                                <button 
                                                    onClick={() => setLocalGoogleDriveConfig({...localGoogleDriveConfig, isActive: !localGoogleDriveConfig.isActive})}
                                                    className={`px-4 py-2 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all ${localGoogleDriveConfig.isActive ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}
                                                >
                                                    {localGoogleDriveConfig.isActive ? 'Integration Active' : 'Integration Inactive'}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="mt-6 flex justify-end">
                                            <button 
                                                onClick={async () => {
                                                    setIsTestingGoogleDrive(true);
                                                    try {
                                                        const res = await apiService.testGoogleDriveConnection(localGoogleDriveConfig);
                                                        if (res.success) {
                                                            alert(`Google Drive Handshake Successful!\n\nAccess: Verified\nAccount: ${res.details?.account}\nStorage: ${res.details?.storagePlan}`);
                                                        } else {
                                                            alert(`Google Drive Handshake Failed:\n${res.message}`);
                                                        }
                                                    } catch (e) {
                                                        alert(`Drive network error: ${e instanceof Error ? e.message : 'Unknown error'}`);
                                                    } finally {
                                                        setIsTestingGoogleDrive(false);
                                                    }
                                                }}
                                                disabled={isTestingGoogleDrive}
                                                className="px-6 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-slate-700 disabled:opacity-50"
                                            >
                                                {isTestingGoogleDrive ? 'Verifying...' : 'Test Handshake'}
                                            </button>


                                            <button 
                                                onClick={() => document.getElementById('super-admin-drive-test-upload')?.click()}
                                                disabled={isTestingDriveUpload || !localGoogleDriveConfig.isActive}
                                                className="px-6 py-2 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-indigo-100 disabled:opacity-50 flex items-center gap-2"
                                            >
                                                <ArrowUpTrayIcon className={`w-4 h-4 ${isTestingDriveUpload ? 'animate-bounce' : ''}`} />
                                                {isTestingDriveUpload ? 'Uploading...' : 'Test Photo Upload'}
                                            </button>
                                            <input 
                                                type="file" 
                                                id="super-admin-drive-test-upload" 
                                                className="hidden" 
                                                accept="image/*"
                                                onChange={handleGoogleDriveTestUpload}
                                            />
                                        </div>
                                    </div>

                                    <div className="pt-8 border-t border-slate-50 dark:border-slate-800 flex justify-end gap-4">
                                        <button 
                                            onClick={async () => {
                                                setIsTestingFtp(true);
                                                try {
                                                    const res = await apiService.testFtpConnection(localFtpConfig);
                                                    if (res.success) {
                                                        alert(`FTP Verification Successful!\n\nHost: ${res.details?.host}\nPort: ${res.details?.port}\nFiles visible: ${res.details?.filesFound}`);
                                                    } else {
                                                        alert(`FTP Verification Failed:\n${res.message}\n${res.details || ''}`);
                                                    }
                                                } catch (e) {
                                                    alert(`FTP handshake error: ${e instanceof Error ? e.message : 'Unknown error'}`);
                                                } finally {
                                                    setIsTestingFtp(false);
                                                }
                                            }}
                                            disabled={isTestingFtp}
                                            className="btn-secondary px-8 h-12 uppercase tracking-widest text-[10px]"
                                        >
                                            {isTestingFtp ? 'Testing...' : 'Test Connection'}
                                        </button>
                                        <button 
                                            onClick={handleSaveGlobalConfigs}
                                            disabled={isSavingConfigs}
                                            className="btn-primary px-10 h-12 shadow-indigo-100 uppercase tracking-widest text-[10px]"
                                        >
                                            {isSavingConfigs ? 'Synchronizing...' : 'Update Storage Strategy'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'marketplace' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-8 animate-fade-in shadow-xl shadow-orange-50/20">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-orange-50 dark:bg-orange-900/30 rounded-lg">
                                            <ShoppingCartIcon className="w-6 h-6 text-orange-600" />
                                        </div>
                                        <h3 className="text-xl font-black uppercase tracking-tight">Public Marketplace Settings</h3>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 ml-1">Marketplace URL</label>
                                            <input
                                                type="text"
                                                value={localCompanyInfo.marketplaceConfig?.customUrl || ''}
                                                onChange={e => setLocalCompanyInfo({
                                                    ...localCompanyInfo,
                                                    marketplaceConfig: {
                                                        pricingAmount: localCompanyInfo.marketplaceConfig?.pricingAmount || 150,
                                                        customUrl: e.target.value
                                                    }
                                                })}
                                                className="form-input"
                                                placeholder="e.g. https://marketplace.eduai.co.ke"
                                            />
                                            <div className="mt-3 p-4 bg-orange-50 dark:bg-orange-900/10 rounded-2xl border border-orange-100 dark:border-orange-900/20">
                                                <p className="text-[10px] text-orange-700 dark:text-orange-400 font-black uppercase tracking-widest mb-2">Hosting Configuration Required</p>
                                                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed italic">
                                                    If using a custom domain, you MUST add it to your project settings in Vercel/Netlify.
                                                    <br /><br />
                                                    <strong>Fallback Access:</strong> If the domain is not yet active, use the system URL with <span className="text-orange-600 font-bold">?view=marketplace</span> appended.
                                                </p>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black uppercase text-slate-500 mb-2 ml-1">Advertising / Lead Pricing (KES)</label>
                                            <input
                                                type="number"
                                                value={localCompanyInfo.marketplaceConfig?.pricingAmount || ''}
                                                onChange={e => setLocalCompanyInfo({
                                                    ...localCompanyInfo,
                                                    marketplaceConfig: {
                                                        customUrl: localCompanyInfo.marketplaceConfig?.customUrl || '',
                                                        pricingAmount: parseInt(e.target.value) || 0
                                                    }
                                                })}
                                                className="form-input font-bold text-lg"
                                                placeholder="e.g. 150"
                                            />
                                            <p className="text-[10px] text-slate-400 mt-2 ml-1 italic">Charge per ad or lead generated for tenants.</p>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t flex justify-end">
                                        <button
                                            onClick={handleSaveGlobalConfigs}
                                            disabled={isSavingConfigs}
                                            className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white px-12 h-14 rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-orange-100/50 dark:shadow-none transition-all"
                                        >
                                            {isSavingConfigs ? 'Synchronizing...' : 'Save Marketplace Config'}
                                        </button>
                                    </div>

                                    <div className="pt-12 border-t border-slate-200 dark:border-slate-700">
                                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6 italic">Live Preview</h3>
                                        <div className="h-[600px] border-[8px] border-slate-900 rounded-[3rem] overflow-hidden shadow-2xl relative bg-slate-50 dark:bg-slate-950">
                                            {/* Top bar simulating browser */}
                                            <div className="h-8 bg-slate-900 w-full flex items-center px-4 gap-2 absolute top-0 left-0 z-10">
                                                <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                                                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                                                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                                                <div className="ml-4 flex-1 h-5 bg-slate-800 rounded text-[9px] text-slate-400 flex items-center px-3 font-mono">
                                                    {localCompanyInfo.marketplaceConfig?.customUrl || 'https://marketplace.eduai.co.ke'}
                                                </div>
                                            </div>
                                            <div className="pt-8 h-full overflow-y-auto">
                                                <div className="origin-top scale-[0.80] w-[125%] h-[125%]">
                                                    <PropertyMarketplaceView />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {settingsSubTab === 'showcase' && (
                                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm space-y-8 animate-fade-in shadow-xl shadow-indigo-50/20">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                            <SparklesIcon className="w-6 h-6 text-indigo-600" />
                                        </div>
                                        <h3 className="text-xl font-black uppercase tracking-tight">Marketing Showcase Settings</h3>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
                                                    <SparklesIcon className="w-5 h-5 text-indigo-600" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Enable Showcase</h4>
                                                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Public Marketing Visibility</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setLocalCompanyInfo({
                                                        ...localCompanyInfo,
                                                        showcaseConfig: { ...localCompanyInfo.showcaseConfig, enabled: !localCompanyInfo.showcaseConfig?.enabled } as any
                                                    });
                                                }}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${localCompanyInfo.showcaseConfig?.enabled ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                            >
                                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${localCompanyInfo.showcaseConfig?.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                            </button>
                                        </div>

                                        <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
                                                    <UserIcon className="w-5 h-5 text-indigo-600" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Login Page Link</h4>
                                                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Display on Login Screen</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setLocalCompanyInfo({
                                                        ...localCompanyInfo,
                                                        showcaseConfig: { ...localCompanyInfo.showcaseConfig, showLoginLink: !localCompanyInfo.showcaseConfig?.showLoginLink } as any
                                                    });
                                                }}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${localCompanyInfo.showcaseConfig?.showLoginLink ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                            >
                                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${localCompanyInfo.showcaseConfig?.showLoginLink ? 'translate-x-6' : 'translate-x-1'}`} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-amber-50 dark:bg-amber-900/30 rounded-lg">
                                                <CommandLineIcon className="w-5 h-5 text-amber-600" />
                                            </div>
                                            <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight font-black">cPanel Storage Configuration</h4>
                                        </div>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Bridge URL (upload_showcase.php)</label>
                                                <input 
                                                    type="text" 
                                                    placeholder="https://yourdomain.com/api/upload_showcase.php"
                                                    value={localCompanyInfo.showcaseConfig?.cpanelUploadUrl || ''}
                                                    onChange={(e) => setLocalCompanyInfo({
                                                        ...localCompanyInfo,
                                                        showcaseConfig: { ...localCompanyInfo.showcaseConfig, cpanelUploadUrl: e.target.value } as any
                                                    })}
                                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-12 px-4 text-xs focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Secret Auth Token</label>
                                                <input 
                                                    type="password" 
                                                    placeholder="Enter your secure token"
                                                    value={localCompanyInfo.showcaseConfig?.cpanelSecret || ''}
                                                    onChange={(e) => setLocalCompanyInfo({
                                                        ...localCompanyInfo,
                                                        showcaseConfig: { ...localCompanyInfo.showcaseConfig, cpanelSecret: e.target.value } as any
                                                    })}
                                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-12 px-4 text-xs focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-6 pt-6 border-t border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-lg">
                                                    <SparklesIcon className="w-5 h-5 text-emerald-600" />
                                                </div>
                                                <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight font-black">Showcase Item Manager</h4>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    onClick={() => {
                                                        const dsItems: ShowcaseItem[] = [
                                                            { id: `ds_${Date.now()}_1`, title: 'Driving School V2', description: 'Silicon-valley grade automation for fleet and students.', imageUrl: '/marketing/driving_school_hero_3d_1778920419924.png', category: 'Premium Modules' },
                                                            { id: `ds_${Date.now()}_2`, title: 'Intelligent Scheduling', description: 'Digital clockwork mechanism for lesson mapping.', imageUrl: '/marketing/driving_school_scheduling_3d_1778920509602.png', category: 'Automation' },
                                                            { id: `ds_${Date.now()}_3`, title: 'Student Mastery', description: '3D visualization of driving progress.', imageUrl: '/marketing/driving_school_mastery_3d_1778920618450.png', category: 'Analytics' }
                                                        ];
                                                        const currentItems = localCompanyInfo.showcaseConfig?.items || [];
                                                        setLocalCompanyInfo({
                                                            ...localCompanyInfo,
                                                            showcaseConfig: { ...localCompanyInfo.showcaseConfig, items: [...currentItems, ...dsItems] } as any
                                                        });
                                                        success('Driving School Showcase Preset added successfully!');
                                                    }}
                                                    className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 px-4 h-10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                                                >
                                                    <SparklesIcon className="w-4 h-4" />
                                                    Add DS Preset
                                                </button>
                                                <button 
                                                    onClick={handleAddShowcaseItem}
                                                    className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-4 h-10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-200/50 dark:shadow-none"
                                                >
                                                    <PlusIcon className="w-4 h-4" />
                                                    Add Item
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {(localCompanyInfo.showcaseConfig?.items || []).map((item: ShowcaseItem) => (
                                                <div key={item.id} className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden hover:shadow-xl transition-all duration-300">
                                                    <div className="h-32 bg-slate-100 dark:bg-slate-800 relative">
                                                        {item.imageUrl ? (
                                                            <img loading="lazy" src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="flex items-center justify-center h-full text-slate-400">
                                                                <EyeIcon className="w-8 h-8 opacity-20" />
                                                            </div>
                                                        )}
                                                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button 
                                                                onClick={() => { setEditingShowcaseItem(item); setIsShowcaseItemModalOpen(true); }}
                                                                className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-lg shadow-sm hover:text-indigo-600"
                                                            >
                                                                <Cog8ToothIcon className="w-4 h-4" />
                                                            </button>
                                                            <button 
                                                                onClick={() => { if(confirm('Delete this item?')) handleDeleteShowcaseItem(item.id); }}
                                                                className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-lg shadow-sm hover:text-rose-600"
                                                            >
                                                                <XIcon className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="p-4">
                                                        <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate lg:whitespace-normal">{item.title || 'Untitled Item'}</h5>
                                                        <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">{item.description || 'No description provided.'}</p>
                                                    </div>
                                                </div>
                                            ))}
                                            {(localCompanyInfo.showcaseConfig?.items || []).length === 0 && (
                                                <div className="col-span-full py-12 flex flex-col items-center justify-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-[2.5rem] bg-slate-50/50 dark:bg-slate-900/20">
                                                    <SparklesIcon className="w-12 h-12 text-slate-300 mb-3" />
                                                    <p className="text-xs font-medium text-slate-400">No showcase items configured yet.</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t flex justify-end">
                                        <button
                                            onClick={handleSaveGlobalConfigs}
                                            disabled={isSavingConfigs}
                                            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-12 h-14 rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-indigo-100/50 dark:shadow-none transition-all"
                                        >
                                            {isSavingConfigs ? 'Synchronizing...' : 'Save Showcase Settings'}
                                        </button>
                                    </div>

                                    <div className="pt-12 border-t border-slate-200 dark:border-slate-700">
                                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 mb-6 italic">Live Preview</h3>
                                        <div className="h-[600px] border-[8px] border-slate-900 rounded-[3rem] overflow-hidden shadow-2xl relative bg-slate-950">
                                            {/* Top bar simulating browser */}
                                            <div className="h-8 bg-slate-900 w-full flex items-center px-4 gap-2 absolute top-0 left-0 z-10">
                                                <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                                                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                                                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                                                <div className="ml-4 flex-1 h-5 bg-slate-800 rounded text-[9px] text-slate-400 flex items-center px-3 font-mono">
                                                    {window.location.origin + '?view=showcase'}
                                                </div>
                                            </div>
                                                <div className="pt-8 h-full overflow-y-auto no-scrollbar">
                                                    <div className="origin-top scale-[0.65] w-[153%]">
                                                        <MarketingLandingPage 
                                                            onLogin={() => {}} 
                                                            onLaunchSimulator={(role, modId) => {
                                                                const demoInst = institutions.find(i => i.institutionCode === 'INST001') || institutions[0];
                                                                setSelectedTenantForPerspective(demoInst);
                                                                setIsPerspectiveModalOpen(true);
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
                {activeTab === 'portal_links' && (
                    <PortalLinksManager 
                        companyDetails={companyDetails}
                        onUpdateSettings={async (newSettings) => {
                            if (!companyDetails) return;
                            
                            const topLevelKeys = ['alumnaeJoiningFee', 'alumnaeFeatureFee', 'enforceGlobalOtp'];
                            const updated = { ...companyDetails };
                            const portalSettingsUpdates: any = {};

                            Object.keys(newSettings).forEach(key => {
                                if (topLevelKeys.includes(key)) {
                                    (updated as any)[key] = newSettings[key];
                                } else {
                                    portalSettingsUpdates[key] = newSettings[key];
                                    if (key === 'alumnaeRegistrationFeeEnabled') {
                                        portalSettingsUpdates['alumnae_registration_fee_enabled'] = newSettings[key];
                                    }
                                }
                            });

                            if (Object.keys(portalSettingsUpdates).length > 0) {
                                updated.portalSettings = {
                                    ...(companyDetails.portalSettings || {
                                        showAlumnaeHub: true,
                                        showTouristHub: true,
                                        showMarketplace: true,
                                        showCommunityHub: true,
                                        showTransportHub: true,
                                        publicRegistrationEnabled: true
                                    }),
                                    ...portalSettingsUpdates
                                };
                            }

                            await apiService.saveCompanySettings(updated);
                            onRefreshData?.();
                        }}
                    />
                )}
                {activeTab === 'pocket_money' && (
                    <div className="p-4 sm:p-6">
                        <SuperAdminPocketMoneyManager />
                    </div>
                )}

                {activeTab === 'expenses' && (
                    <SuperAdminExpenseManager 
                        institutions={institutions}
                        onLogAction={onLogAction}
                    />
                )}
                {activeTab === 'latency' && (
                    <SystemLatencyMonitor />
                )}
                {activeTab === 'photo_marketplace' && (
                    <React.Suspense fallback={<div className="p-12 text-center text-sm font-bold text-slate-400">Loading Photo Marketplace...</div>}>
                        <PhotoMarketplaceSettingsPanel
                            currentUserId={currentUser?.id}
                            ncbaConfig={companyDetails?.ncbaConfig}
                            onLogAction={onLogAction}
                        />
                    </React.Suspense>
                )}
                {activeTab === 'treasury' && (
                    <React.Suspense fallback={<div className="p-12 text-center text-sm font-bold text-slate-400">Loading Treasury &amp; Wallet Statements...</div>}>
                        <SuperAdminTreasuryPanel currentUser={currentUser} />
                    </React.Suspense>
                )}
            </main>

            {managingMarketplaceFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingMarketplaceFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-orange-50/50 dark:bg-orange-900/10">
                            <div>
                                <h3 className="text-xl font-black uppercase tracking-tight text-orange-900 dark:text-orange-200">Marketplace Governance</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingMarketplaceFor.name}</p>
                            </div>
                            <button onClick={() => setManagingMarketplaceFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                                        <ShoppingCartIcon className="w-5 h-5 text-orange-600" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Enable Marketplace</h4>
                                        <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tight">Public Advertising Access</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => {
                                        setManagingMarketplaceFor({
                                            ...managingMarketplaceFor,
                                            marketplaceEnabled: !managingMarketplaceFor.marketplaceEnabled
                                        });
                                    }}
                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${managingMarketplaceFor.marketplaceEnabled ? 'bg-orange-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                                >
                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${managingMarketplaceFor.marketplaceEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Listing Quota (Max Ads)</label>
                                <input
                                    type="number"
                                    value={managingMarketplaceFor.listingQuota || 0}
                                    onChange={e => setManagingMarketplaceFor({ ...managingMarketplaceFor, listingQuota: Number(e.target.value) })}
                                    className="form-input text-lg font-black"
                                    min="0"
                                    placeholder="e.g. 10"
                                />
                                <p className="text-[10px] text-slate-400 font-medium italic">Set to 0 for unlimited or based on subscription tier.</p>
                            </div>

                            <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-2xl border border-orange-100 dark:border-orange-800">
                                <p className="text-xs text-orange-700 dark:text-orange-300 font-medium leading-relaxed">
                                    Enabling the marketplace allows this institution to post properties on the platform's public sales page. Use the quota to limit their advertising reach.
                                </p>
                            </div>
                        </div>
                        <div className="p-8 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setManagingMarketplaceFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingMarketplaceFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingMarketplaceFor.id, {
                                            marketplaceEnabled: managingMarketplaceFor.marketplaceEnabled,
                                            listingQuota: managingMarketplaceFor.listingQuota
                                        });
                                        setManagingMarketplaceFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-orange-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Synchronizing…' : 'Update Marketplace Settings'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isDirectAssignOpen && (
                <DirectAssignModal
                    lecturers={(props.users || []).filter(u => u && u.role !== 'student' && u.role !== 'super_admin')}
                    subjects={props.subjects || []}
                    courses={props.courses || []}
                    onClose={() => setIsDirectAssignOpen(false)}
                    onAssign={props.onDirectAssign || (() => { })}
                />
            )}

            {isPerspectiveModalOpen && (
                <div className="fixed inset-0 bg-slate-900/90 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setIsPerspectiveModalOpen(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                            <div>
                                <h3 className="text-2xl font-black uppercase tracking-tight">Perspective Switcher</h3>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Institutional Module Simulator</p>
                            </div>
                            <button onClick={() => setIsPerspectiveModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-6 h-6" /></button>
                        </div>
                        <div className="relative group/modal">
                            <div 
                                ref={scrollRef}
                                className="p-8 flex gap-4 overflow-x-auto custom-scrollbar-horizontal pb-4 scroll-smooth snap-x snap-mandatory"
                            >
                                {perspectiveOptions.filter(o => o && !o.isService).map(opt => {
                                    if (!opt) return null;
                                    return (
                                        <button
                                            key={opt.role}
                                            onClick={() => {
                                                props.onSwitchPerspective?.(opt.role as Role);
                                                setIsPerspectiveModalOpen(false);
                                            }}
                                            className={`flex-none w-[200px] flex flex-col items-center justify-center gap-4 p-8 rounded-[3rem] border-2 border-transparent transition-all group hover:border-indigo-500 snap-center shadow-sm ${opt.color || ''}`}
                                        >
                                            <div className="p-4 bg-white dark:bg-slate-800 rounded-[1.5rem] shadow-sm transition-transform group-hover:scale-110">
                                                {opt.icon || null}
                                            </div>
                                            <span className="font-black text-[11px] uppercase tracking-widest text-center">{opt.label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <button 
                                onClick={() => handleScroll('left')}
                                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/90 dark:bg-slate-800/90 rounded-full shadow-xl border border-slate-100 dark:border-slate-700 opacity-0 group-hover/modal:opacity-100 transition-all hover:scale-110 active:scale-95 z-10"
                            >
                                <ChevronRightIcon className="w-6 h-6 rotate-180" />
                            </button>
                            <button 
                                onClick={() => handleScroll('right')}
                                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/90 dark:bg-slate-800/90 rounded-full shadow-xl border border-slate-100 dark:border-slate-700 opacity-0 group-hover/modal:opacity-100 transition-all hover:scale-110 active:scale-95 z-10"
                            >
                                <ChevronRightIcon className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Added return button - separate for prominence */}
                        {props.isImpersonating && (
                            <div className="px-8 pb-8">
                                <button
                                    onClick={() => {
                                        props.onSwitchPerspective?.(null as any);
                                        setIsPerspectiveModalOpen(false);
                                    }}
                                    className="w-full flex items-center justify-center gap-4 p-5 rounded-3xl border-2 border-red-200 bg-red-50 text-red-700 transition-all group hover:border-red-500"
                                >
                                    <div className="p-3 bg-white rounded-2xl shadow-sm transition-transform group-hover:scale-110">
                                        <ArrowRightOnRectangleIcon className="w-6 h-6 text-red-600" />
                                    </div>
                                    <span className="font-black text-sm uppercase tracking-tight">Return to Global Admin</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {editingInstitution && (
                <EditInstitutionModal
                    institution={editingInstitution}
                    onClose={() => setEditingInstitution(null)}
                    onSave={async (id, data) => {
                        try {
                            if (props.onUpdateInstitution) {
                                await props.onUpdateInstitution(id, data);
                            }
                            success?.('Tenant settings updated successfully.');
                            setEditingInstitution(null);
                        } catch (err: any) {
                            console.error('Failed to save tenant settings:', err);
                            toastError?.(`Failed to save tenant settings: ${err?.message || 'Unknown error'}`);
                        }
                    }}
                    defaultPrices={companyDetails.subscriptionConfig}
                    counties={counties}
                    onRefreshData={onRefreshData}
                    resellers={institutions.filter(i => i.institutionType === 'Reseller')}
                />
            )}

            {deletingTenant && (
                <DeleteTenantModal
                    isOpen={Boolean(deletingTenant)}
                    institution={deletingTenant}
                    users={users}
                    branches={[]}
                    onClose={() => setDeletingTenant(null)}
                    onConfirmDelete={async (instId) => {
                        if (props.onDeleteInstitution) {
                            await props.onDeleteInstitution(instId);
                        } else {
                            await apiService.purgeTenant(instId);
                        }
                        if (onRefreshData) {
                            await onRefreshData();
                        }
                        setDeletingTenant(null);
                    }}
                />
            )}

            {/* Full SQL Backup Ready Modal */}
            {isBackupReadyModalOpen && downloadReadyBackup && (
                <div className="fixed inset-0 z-[350] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in" onClick={() => setIsBackupReadyModalOpen(false)}>
                    <div className="bg-slate-900 border-2 border-indigo-500/40 rounded-[2.5rem] p-8 max-w-lg w-full shadow-2xl relative overflow-hidden space-y-6 animate-scale-up" onClick={e => e.stopPropagation()}>
                        <div className="flex items-start justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                                    <Database className="w-8 h-8" />
                                </div>
                                <div>
                                    <div className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400">Export Complete</div>
                                    <h3 className="text-xl font-black text-white">Full SQL Backup Ready</h3>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsBackupReadyModalOpen(false)}
                                className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors"
                            >
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 bg-slate-950/60 rounded-2xl border border-white/5 space-y-3 font-mono text-xs">
                            <div className="flex justify-between items-center text-slate-400">
                                <span>File Name:</span>
                                <span className="text-white font-bold">{downloadReadyBackup.fileName}</span>
                            </div>
                            <div className="flex justify-between items-center text-slate-400">
                                <span>Total Records:</span>
                                <span className="text-emerald-400 font-bold">{downloadReadyBackup.totalRecords.toLocaleString()} rows</span>
                            </div>
                            <div className="flex justify-between items-center text-slate-400">
                                <span>Tables Exported:</span>
                                <span className="text-indigo-300 font-bold">{downloadReadyBackup.totalTables} schemas</span>
                            </div>
                            <div className="flex justify-between items-center text-slate-400">
                                <span>Data Size:</span>
                                <span className="text-sky-300 font-bold">{(downloadReadyBackup.sqlContent.length / 1024).toFixed(1)} KB</span>
                            </div>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">
                            Your full multi-tenant PostgreSQL dump was generated. If the browser blocked the automated download, click <strong className="text-white">Save .sql File</strong> below to save it directly to your computer.
                        </p>

                        <div className="flex flex-col sm:flex-row gap-3 pt-2">
                            <button
                                onClick={() => {
                                    executeSafeBlobDownload(downloadReadyBackup.sqlContent, downloadReadyBackup.fileName);
                                    success("Downloading SQL backup file...");
                                }}
                                className="flex-1 flex items-center justify-center gap-2 py-4 px-6 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-indigo-600/30 transition-all active:scale-95 border border-indigo-400/30"
                            >
                                <DocumentArrowDownIcon className="w-5 h-5" />
                                Save .sql File
                            </button>
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(downloadReadyBackup.sqlContent);
                                    success("Full SQL backup copied to clipboard!");
                                }}
                                className="flex items-center justify-center gap-2 py-4 px-6 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl text-xs font-black uppercase tracking-widest transition-all active:scale-95"
                            >
                                <CheckIcon className="w-4 h-4" />
                                Copy SQL
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {assigningResellerFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setAssigningResellerFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-purple-50/50 dark:bg-purple-950/20">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/50 rounded-xl flex items-center justify-center text-purple-600 dark:text-purple-300">
                                    <UserGroupIcon className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-slate-900 dark:text-white">Assign Reseller Agency</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{assigningResellerFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setAssigningResellerFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
                                <XIcon className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Select Reseller Partner</label>
                                <select
                                    value={selectedResellerId}
                                    onChange={e => setSelectedResellerId(e.target.value)}
                                    className="form-select font-bold text-sm text-slate-900 dark:text-white"
                                >
                                    <option value="">-- Direct Institution (Unassigned / No Reseller) --</option>
                                    {institutions.filter(i => i.institutionType === 'Reseller' && i.id !== assigningResellerFor.id).map(r => (
                                        <option key={r.id} value={r.id}>
                                            {r.name} ({r.institutionCode || r.id})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {selectedResellerId ? (
                                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-300 font-medium leading-relaxed">
                                    ✓ Selected Agency: <strong>{institutions.find(r => r.id === selectedResellerId)?.name}</strong>. Commissions and referral analytics for {assigningResellerFor.name} will be routed to this reseller.
                                </div>
                            ) : (
                                <div className="p-4 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 font-medium leading-relaxed">
                                    ℹ This tenant will operate as a direct platform institution without an assigned reseller agency.
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAssigningResellerFor(null)}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-black text-xs uppercase tracking-wider rounded-xl transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (props.onUpdateInstitution) {
                                            try {
                                                await props.onUpdateInstitution(assigningResellerFor.id, { 
                                                    resellerId: selectedResellerId || null as any,
                                                    reseller_id: selectedResellerId || null as any
                                                });
                                                success(`Reseller assignment updated for ${assigningResellerFor.name}`);
                                                setAssigningResellerFor(null);
                                                if (onRefreshData) await onRefreshData();
                                            } catch (err: any) {
                                                toastError("Failed to update reseller assignment: " + (err.message || err));
                                            }
                                        }
                                    }}
                                    className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-purple-600/30 transition-all"
                                >
                                    Save Assignment
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {extendingInstitution && (() => {
                const currentExpiryRaw = (extendingInstitution as any)?.subscriptionEndsAt || (extendingInstitution as any)?.subscription_ends_at;
                const currentExpiryDate = currentExpiryRaw ? new Date(currentExpiryRaw) : null;
                const isCurrentExpired = !currentExpiryDate || currentExpiryDate.getTime() < Date.now();
                const isBillingSuspended = Boolean((extendingInstitution as any)?.isSuspendedForBilling || (extendingInstitution as any)?.is_suspended_for_billing);

                const getBaseDate = () => (currentExpiryDate && currentExpiryDate.getTime() > Date.now() ? currentExpiryDate.getTime() : Date.now());

                const handlePresetClick = (days: number) => {
                    const target = new Date(getBaseDate() + days * 24 * 60 * 60 * 1000);
                    setExtensionDays(days);
                    setCustomExpiryDate(target.toISOString().split('T')[0]);
                };

                const handleDaysChange = (days: number) => {
                    setExtensionDays(days);
                    if (days > 0) {
                        const target = new Date(getBaseDate() + days * 24 * 60 * 60 * 1000);
                        setCustomExpiryDate(target.toISOString().split('T')[0]);
                    }
                };

                const handleDateChange = (dateStr: string) => {
                    setCustomExpiryDate(dateStr);
                    if (dateStr) {
                        const target = new Date(`${dateStr}T23:59:59.999Z`);
                        const diffDays = Math.round((target.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
                        setExtensionDays(Math.max(1, diffDays));
                    }
                };

                const formattedPreviewDate = customExpiryDate
                    ? new Date(`${customExpiryDate}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
                    : 'Not specified';

                return (
                    <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => { setExtendingInstitution(null); setCustomExpiryDate(''); }}>
                        <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                            <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-black uppercase tracking-tight text-slate-800 dark:text-white">Tenant Expiry & Subscription</h3>
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${extendingInstitution.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                            {extendingInstitution.status}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{extendingInstitution.name}</p>
                                </div>
                                <button onClick={() => { setExtendingInstitution(null); setCustomExpiryDate(''); }} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"><XIcon className="w-5 h-5" /></button>
                            </div>

                            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                                {/* Current Expiry Banner */}
                                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                                    <div>
                                        <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Current Expiration Date</div>
                                        <div className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                                            {currentExpiryDate ? currentExpiryDate.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Never Set / Lifetime'}
                                        </div>
                                    </div>
                                    <span className={`text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-tight ${isCurrentExpired ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                        {isCurrentExpired ? 'Expired' : 'Active'}
                                    </span>
                                </div>

                                {isBillingSuspended && (
                                    <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium">
                                        Account is currently flagged for billing arrears. Saving will unlock access immediately.
                                    </div>
                                )}

                                {/* Exact Calendar Date Picker */}
                                <div>
                                    <div className="flex items-center justify-between mb-1.5 ml-1">
                                        <label className="text-[10px] font-black uppercase text-slate-600 dark:text-slate-400 tracking-widest flex items-center gap-1.5">
                                            <CalendarIcon className="w-3.5 h-3.5 text-indigo-500" />
                                            Select Exact Expiry Date
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => handleDateChange('2099-12-31')}
                                            className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest hover:underline"
                                        >
                                            Set Lifetime (2099)
                                        </button>
                                    </div>
                                    <input
                                        type="date"
                                        value={customExpiryDate}
                                        onChange={e => handleDateChange(e.target.value)}
                                        className="form-input text-base font-bold w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                                    />
                                </div>

                                {/* Quick Presets */}
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Quick Presets</label>
                                    <div className="grid grid-cols-5 gap-1.5">
                                        {[
                                            { label: '+30 D', days: 30 },
                                            { label: '+90 D', days: 90 },
                                            { label: '+6 Mo', days: 180 },
                                            { label: '+1 Yr', days: 365 },
                                            { label: '+2 Yrs', days: 730 },
                                        ].map(preset => (
                                            <button
                                                key={preset.days}
                                                type="button"
                                                onClick={() => handlePresetClick(preset.days)}
                                                className={`py-2 rounded-xl text-[10px] font-black uppercase tracking-tight border-2 transition-all ${
                                                    extensionDays === preset.days
                                                        ? 'border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400'
                                                        : 'border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Custom Days Counter */}
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Or Days From Current / Today</label>
                                    <input
                                        type="number"
                                        value={extensionDays}
                                        onChange={e => handleDaysChange(Number(e.target.value))}
                                        className="form-input text-base font-bold w-full rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                                        min="1"
                                    />
                                </div>

                                {/* Calculated Preview */}
                                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                        <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                                        <span>New Expiration Date:</span>
                                    </div>
                                    <div className="mt-1 text-sm font-black text-emerald-950 dark:text-emerald-100 ml-6">
                                        {formattedPreviewDate}
                                    </div>
                                    <p className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium ml-6 leading-relaxed">
                                        Saving will activate the account and extend access through end of day.
                                    </p>
                                </div>
                            </div>

                            <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    onClick={() => { setExtendingInstitution(null); setCustomExpiryDate(''); }}
                                    className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleExtendSubscription}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-600/20 transition-all"
                                >
                                    Save & Grant Access
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── Sender Gateway Modal ── */}
            {managingGatewayFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingGatewayFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-purple-50/50 dark:bg-purple-900/10">
                            <div>
                                <h3 className="text-lg font-black uppercase tracking-tight text-purple-900 dark:text-purple-200">Sender Gateway</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingGatewayFor.name}</p>
                            </div>
                            <button onClick={() => setManagingGatewayFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Provider</label>
                                    <select
                                        value={tenantSmsConfig.provider || 'Zettatel'}
                                        onChange={e => setTenantSmsConfig(prev => ({ ...prev, provider: e.target.value }))}
                                        className="form-select"
                                    >
                                        <option value="Zettatel">Zettatel</option>
                                        <option value="ABMIS">ABMIS</option>
                                        <option value="Sematime">Sematime</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Sender ID</label>
                                    <input type="text" value={tenantSmsConfig.fromNumber || ''} onChange={e => setTenantSmsConfig(prev => ({ ...prev, fromNumber: e.target.value }))} className="form-input" placeholder="e.g. EduAi" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">
                                        {tenantSmsConfig.provider === 'Sematime' ? 'Account ID' : 'API Key / Username'}
                                    </label>
                                    <input type="text" value={tenantSmsConfig.apiKey || ''} onChange={e => setTenantSmsConfig(prev => ({ ...prev, apiKey: e.target.value }))} className="form-input" placeholder={tenantSmsConfig.provider === 'Sematime' ? "Sematime Account ID" : "Gateway username"} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">
                                        {tenantSmsConfig.provider === 'Sematime' ? 'Auth Token' : 'API Secret / Password'}
                                    </label>
                                    <input type="password" value={tenantSmsConfig.apiSecret || ''} onChange={e => setTenantSmsConfig(prev => ({ ...prev, apiSecret: e.target.value }))} className="form-input" placeholder={tenantSmsConfig.provider === 'Sematime' ? "Sematime Auth Token" : "Gateway password"} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Request Method</label>
                                    <select
                                        value={tenantSmsConfig.method || 'GET'}
                                        onChange={e => setTenantSmsConfig(prev => ({ ...prev, method: e.target.value as any }))}
                                        className="form-select font-bold text-xs h-12"
                                    >
                                        <option value="GET">HTTP GET</option>
                                        <option value="POST">HTTP POST</option>
                                    </select>
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Gateway URL (optional override)</label>
                                    <input type="text" value={tenantSmsConfig.baseUrl || tenantSmsConfig.api_url || ''} onChange={e => setTenantSmsConfig(prev => ({ ...prev, baseUrl: e.target.value }))} className="form-input font-mono text-xs" placeholder="Leave blank to use default" />
                                </div>

                                <div className="sm:col-span-2 pt-4">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest">Custom HTTP Headers</label>
                                        <button
                                            onClick={() => setTenantSmsConfig(prev => ({ ...prev, headers: [...(prev.headers || []), { name: '', value: '' }] }))}
                                            className="text-[10px] font-black uppercase text-indigo-600 flex items-center gap-1 hover:underline"
                                        >
                                            <PlusIcon className="w-3 h-3" /> Add Header
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {(tenantSmsConfig.headers || []).map((header, idx) => (
                                            <div key={idx} className="flex gap-2 items-center animate-fade-in">
                                                <input
                                                    type="text"
                                                    value={header.name}
                                                    placeholder="Name"
                                                    onChange={(e) => {
                                                        const newHeaders = [...(tenantSmsConfig.headers || [])];
                                                        newHeaders[idx].name = e.target.value;
                                                        setTenantSmsConfig({ ...tenantSmsConfig, headers: newHeaders });
                                                    }}
                                                    className="form-input text-xs font-mono h-10"
                                                />
                                                <input
                                                    type="text"
                                                    value={header.value}
                                                    placeholder="Value"
                                                    onChange={(e) => {
                                                        const newHeaders = [...(tenantSmsConfig.headers || [])];
                                                        newHeaders[idx].value = e.target.value;
                                                        setTenantSmsConfig({ ...tenantSmsConfig, headers: newHeaders });
                                                    }}
                                                    className="form-input text-xs font-mono h-10"
                                                />
                                                <button
                                                    onClick={() => {
                                                        const newHeaders = (tenantSmsConfig.headers || []).filter((_, i) => i !== idx);
                                                        setTenantSmsConfig({ ...tenantSmsConfig, headers: newHeaders });
                                                    }}
                                                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                >
                                                    <XIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="sm:col-span-2 pt-4">
                                    <div className="flex justify-between items-center mb-3">
                                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest">Custom Parameters / Body</label>
                                        <button
                                            onClick={() => setTenantSmsConfig(prev => ({ ...prev, params: [...(prev.params || []), { name: '', value: '' }] }))}
                                            className="text-[10px] font-black uppercase text-indigo-600 flex items-center gap-1 hover:underline"
                                        >
                                            <PlusIcon className="w-3 h-3" /> Add Parameter
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {(tenantSmsConfig.params || []).map((param, idx) => (
                                            <div key={idx} className="flex gap-2 items-center animate-fade-in">
                                                <input
                                                    type="text"
                                                    value={param.name}
                                                    placeholder="Key"
                                                    onChange={(e) => {
                                                        const newParams = [...(tenantSmsConfig.params || [])];
                                                        newParams[idx].name = e.target.value;
                                                        setTenantSmsConfig({ ...tenantSmsConfig, params: newParams });
                                                    }}
                                                    className="form-input text-xs font-mono h-10"
                                                />
                                                <input
                                                    type="text"
                                                    value={param.value}
                                                    placeholder="Value"
                                                    onChange={(e) => {
                                                        const newParams = [...(tenantSmsConfig.params || [])];
                                                        newParams[idx].value = e.target.value;
                                                        setTenantSmsConfig({ ...tenantSmsConfig, params: newParams });
                                                    }}
                                                    className="form-input text-xs font-mono h-10"
                                                />
                                                <button
                                                    onClick={() => {
                                                        const newParams = (tenantSmsConfig.params || []).filter((_, i) => i !== idx);
                                                        setTenantSmsConfig({ ...tenantSmsConfig, params: newParams });
                                                    }}
                                                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                >
                                                    <XIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-800/80 space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Test SMS Delivery</label>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="text" 
                                        placeholder="Phone (e.g. 2547XXXXXXXX)"
                                        value={tenantSmsTestPhone}
                                        onChange={e => setTenantSmsTestPhone(e.target.value)}
                                        className="flex-1 h-10 px-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500"
                                    />
                                    <button 
                                        onClick={handleSendTenantTestSms}
                                        disabled={isTestingTenantSms}
                                        className="h-10 px-5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-50 transition-all shadow-md"
                                    >
                                        {isTestingTenantSms ? 'Sending...' : 'Test'}
                                    </button>
                                </div>
                            </div>
                            <div className="p-4 bg-purple-50/50 dark:bg-purple-900/10 rounded-2xl border border-purple-100 dark:border-purple-800/50 flex items-center justify-between gap-4">
                                <div>
                                    <h4 className="text-xs font-black uppercase text-purple-950 dark:text-purple-300 tracking-tight">Enable Low SMS Balance Alerts</h4>
                                    <p className="text-[10px] text-slate-500 font-medium">Send automatic email/SMS alerts to tenant admins when SMS balance is low.</p>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={tenantSmsConfig.enableLowSmsReminders === true}
                                    onChange={e => setTenantSmsConfig({ ...tenantSmsConfig, enableLowSmsReminders: e.target.checked })}
                                    className="w-5 h-5 rounded text-purple-600 focus:ring-purple-500 cursor-pointer shrink-0"
                                />
                            </div>

                            <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-2xl border border-purple-100 dark:border-purple-800">
                                <p className="text-xs text-purple-700 dark:text-purple-300 font-medium">This gateway config is saved directly on the tenant's institution record and overrides the global system gateway for this tenant only.</p>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setManagingGatewayFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingGatewayFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingGatewayFor.id, { 
                                            smsConfig: tenantSmsConfig,
                                            enableLowSmsReminders: tenantSmsConfig.enableLowSmsReminders 
                                        });
                                        setManagingGatewayFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-purple-100"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save Gateway'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── M-Pesa Configuration Modal ── */}
            {managingMpesaFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingMpesaFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-emerald-50/50 dark:bg-emerald-900/10">
                            <div>
                                <h3 className="text-xl font-black uppercase tracking-tight text-emerald-900 dark:text-emerald-200">M-Pesa Integration</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingMpesaFor.name}</p>
                            </div>
                            <button onClick={() => setManagingMpesaFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Paybill / Shortcode</label>
                                    <input
                                        type="text"
                                        value={tenantMpesaConfig.paybillNumber}
                                        onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, paybillNumber: e.target.value })}
                                        className="form-input text-sm font-mono"
                                        placeholder="e.g. 174379"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Account Number</label>
                                    <input
                                        type="text"
                                        value={tenantMpesaConfig.accountNumber}
                                        onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, accountNumber: e.target.value })}
                                        className="form-input text-sm font-mono"
                                        placeholder="e.g. Online"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Consumer Key</label>
                                <input
                                    type="text"
                                    value={tenantMpesaConfig.consumerKey}
                                    onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, consumerKey: e.target.value })}
                                    className="form-input text-xs font-mono"
                                    placeholder="Enter Consumer Key"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Consumer Secret</label>
                                <input
                                    type="password"
                                    value={tenantMpesaConfig.consumerSecret}
                                    onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, consumerSecret: e.target.value })}
                                    className="form-input text-xs font-mono"
                                    placeholder="Enter Consumer Secret"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Passkey</label>
                                <input
                                    type="password"
                                    value={tenantMpesaConfig.passkey}
                                    onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, passkey: e.target.value })}
                                    className="form-input text-xs font-mono"
                                    placeholder="Enter Passkey"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Environment</label>
                                <select
                                    value={tenantMpesaConfig.environment}
                                    onChange={e => setTenantMpesaConfig({ ...tenantMpesaConfig, environment: e.target.value as 'sandbox' | 'production' })}
                                    className="form-input text-sm"
                                >
                                    <option value="sandbox">Sandbox (Testing)</option>
                                    <option value="production">Production (Live)</option>
                                </select>
                            </div>

                            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800">
                                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Configure institution-specific M-Pesa details for STK push. These settings will override global M-Pesa configuration for this institution.</p>
                            </div>
                        </div>
                        <div className="p-8 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setManagingMpesaFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingMpesaFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingMpesaFor.id, { mpesaConfig: tenantMpesaConfig });
                                        setManagingMpesaFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-emerald-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save M-Pesa Config'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── KCB Integration Modal ── */}
            {managingKcbFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingKcbFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-indigo-50/50 dark:bg-indigo-900/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
                                    <KcbIcon className="w-5 h-5 text-indigo-600" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-indigo-900 dark:text-indigo-200">KCB Integration</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingKcbFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setManagingKcbFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">App Key</label>
                                    <input type="text" value={tenantKcbConfig.appKey} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, appKey: e.target.value }))} className="form-input" placeholder="KCB App Key" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">App Secret</label>
                                    <input type="password" value={tenantKcbConfig.appSecret} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, appSecret: e.target.value }))} className="form-input" placeholder="KCB App Secret" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Environment</label>
                                    <select value={tenantKcbConfig.environment || 'sandbox'} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, environment: e.target.value as any }))} className="form-select font-bold text-xs">
                                        <option value="sandbox">Sandbox (Testing)</option>
                                        <option value="production">Production (Live)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Short Code (Paybill)</label>
                                    <input type="text" value={tenantKcbConfig.shortCode || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, shortCode: e.target.value }))} className="form-input" placeholder="e.g. 522533" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Till Number (Optional)</label>
                                    <input type="text" value={tenantKcbConfig.tillNumber || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, tillNumber: e.target.value }))} className="form-input" placeholder="e.g. 876543" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Short Code Type</label>
                                    <select value={tenantKcbConfig.sharedShortCode === false ? 'custom' : 'shared'} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, sharedShortCode: e.target.value === 'shared' }))} className="form-select font-bold text-xs">
                                        <option value="shared">Shared Paybill (522533)</option>
                                        <option value="custom">Dedicated Paybill</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Organization Short Code</label>
                                    <input type="text" value={tenantKcbConfig.organizationShortCode || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, organizationShortCode: e.target.value }))} className="form-input" placeholder="e.g. 777777" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Credit Account Identifier</label>
                                    <input type="text" value={tenantKcbConfig.creditAccountIdentifier || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, creditAccountIdentifier: e.target.value }))} className="form-input" placeholder="e.g. JD001" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Custom Base URL (Optional)</label>
                                    <input type="text" value={tenantKcbConfig.baseUrl || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, baseUrl: e.target.value }))} className="form-input" placeholder="e.g. https://api.kcbgroup.com" />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Custom STK Push URL (Optional)</label>
                                    <input type="text" value={tenantKcbConfig.stkPushUrl || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, stkPushUrl: e.target.value }))} className="form-input" placeholder="Custom STK Endpoint URL" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Custom STK Query URL (Optional)</label>
                                    <input type="text" value={tenantKcbConfig.queryUrl || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, queryUrl: e.target.value }))} className="form-input" placeholder="Custom Status Query URL" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Custom Authorize URL (Optional)</label>
                                    <input type="text" value={tenantKcbConfig.authorizeUrl || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, authorizeUrl: e.target.value }))} className="form-input" placeholder="e.g. https://api.buni.kcbgroup.com/authorize" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Custom Passkey / orgPassKey (Optional)</label>
                                    <input type="password" value={tenantKcbConfig.passkey || ''} onChange={e => setTenantKcbConfig((prev: KcbConfig) => ({ ...prev, passkey: e.target.value }))} className="form-input" placeholder="Lipa Na M-Pesa Passkey (Required if Dedicated)" />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="Click to select">
                                    <p className="text-[10px] font-black uppercase text-slate-500 mb-2">Tenant IPN Endpoint</p>
                                    <code className="block text-[10px] font-mono text-indigo-600 dark:text-indigo-400 break-all">
                                        {typeof window !== 'undefined' ? `${window.location.origin}/api/kcb-ipn?institutionId=${managingKcbFor.id}` : `https://yourdomain.com/api/kcb-ipn?institutionId=${managingKcbFor.id}`}
                                    </code>
                                </div>
                                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="Click to select">
                                    <p className="text-[10px] font-black uppercase text-slate-500 mb-2">STK Push Callback</p>
                                    <code className="block text-[10px] font-mono text-indigo-600 dark:text-indigo-400 break-all">
                                        {typeof window !== 'undefined' ? `${window.location.origin}/api/kcb-stk-callback?institutionId=${managingKcbFor.id}` : `https://yourdomain.com/api/kcb-stk-callback?institutionId=${managingKcbFor.id}`}
                                    </code>
                                </div>
                            </div>


                            <div className="mt-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Simulate Tenant STK Push</p>
                                <div className="flex items-center gap-3">
                                    <input 
                                        type="text" 
                                        placeholder="2547XXXXXXXX"
                                        value={testRecipient}
                                        onChange={e => setTestRecipient(e.target.value)}
                                        className="flex-1 h-10 px-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <button 
                                        onClick={async () => {
                                            if (!testRecipient) return alert("Enter a phone number to test.");
                                            setIsTesting(true);
                                            try {
                                                const result = await apiService.post('/api/payments/kcb-stk-push', {
                                                    phoneNumber: testRecipient,
                                                    amount: 1,
                                                    accountReference: 'EduAI-KCB-Tenant',
                                                    transactionDesc: 'KCB Tenant Connectivity Test',
                                                    config: tenantKcbConfig,
                                                    institutionId: managingKcbFor.id
                                                });
                                                if (result.success || result.ResponseCode === '0') {
                                                    const checkoutRequestId = result.CheckoutRequestID || `KCB_CO_${Date.now()}`;
                                                    await apiService.saveModuleRecord('mpesa_transactions', {
                                                        id: `KCB_${Date.now()}`,
                                                        transactionId: result.CheckoutRequestID || `TXN_KCB_${Date.now()}`,
                                                        checkoutRequestId: checkoutRequestId,
                                                        institutionId: managingKcbFor.id,
                                                        amount: 1,
                                                        phoneNumber: testRecipient,
                                                        payerName: 'KCB Tenant Test Payer',
                                                        status: 'pending',
                                                        metadata: { provider: 'kcb' },
                                                        timestamp: new Date().toISOString()
                                                    });

                                                    alert(`KCB STK Push initiated successfully for this tenant. Check your phone (${testRecipient}).\n\nCheckout Request ID: ${checkoutRequestId}`);
                                                    if (props.onRefreshData) props.onRefreshData();
                                                } else {
                                                    const detailsLine = result.details ? `\n\nDetails:\n${typeof result.details === 'object' ? JSON.stringify(result.details) : result.details}` : '';
                                                    alert(`KCB STK Push failed: ${result.message || 'Unknown error'}${detailsLine}`);
                                                }
                                            } catch (e: any) {
                                                alert(`KCB Gateway test failed: ${e.message}`);
                                            } finally {
                                                setIsTesting(false);
                                            }
                                        }}
                                        disabled={isTesting}
                                        className="h-10 px-5 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 disabled:opacity-50 transition-all shadow-md shadow-indigo-100 dark:shadow-none"
                                    >
                                        {isTesting ? 'Sending...' : 'Test'}
                                    </button>
                                </div>
                            </div>

                            {/* Tenant Transaction Logs */}
                            <div className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-4">
                                <div className="flex items-center justify-between mb-3">
                                    <p className="text-[10px] font-black uppercase text-slate-500">Tenant KCB Logs</p>
                                    <button onClick={() => props.onRefreshData?.()} className="p-1 hover:bg-slate-100 rounded-lg">
                                        <ArrowPathIcon className={`w-3 h-3 text-slate-400 ${isTesting ? 'animate-spin' : ''}`} />
                                    </button>
                                </div>
                                <div className="max-h-48 overflow-y-auto space-y-2">
                                    {(() => {
                                        const kcbTxns = (props.transactions || []).filter(t => {
                                            const anyT = t as any;
                                            const isKcbTxn = t.id?.startsWith('KCB_') ||
                                                             t.checkoutRequestId?.startsWith('KCB_') ||
                                                             anyT.checkout_request_id?.startsWith('KCB_') ||
                                                             anyT.provider === 'kcb' ||
                                                             t.metadata?.provider === 'kcb' || 
                                                             (typeof t.metadata === 'string' && t.metadata.includes('"provider":"kcb"')) ||
                                                             (t.metadata && (t.metadata as any).provider === 'kcb');
                                            const txnInstId = t.institutionId || anyT.institution_id;
                                            return isKcbTxn && txnInstId === managingKcbFor.id;
                                        });

                                        return (
                                            <>
                                                {kcbTxns.map((txn: MpesaTransaction) => {
                                                    const anyTxn = txn as any;
                                                    const displayPhone = txn.phoneNumber || anyTxn.phone_number || 'N/A';
                                                    const rawTime = txn.timestamp || anyTxn.created_at;
                                                    const crid = txn.checkoutRequestId || anyTxn.checkout_request_id;
                                                    return (
                                                    <div key={txn.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700">
                                                        <div>
                                                            <div className="text-[10px] font-black text-slate-900 dark:text-white">{displayPhone}</div>
                                                            <div className="text-[8px] font-bold text-slate-400 uppercase">{rawTime ? new Date(rawTime).toLocaleString() : ''}</div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="text-[10px] font-black text-indigo-600">KES {txn.amount}</div>
                                                            <div className="flex items-center gap-2">
                                                                <span className={`text-[8px] font-black uppercase ${
                                                                    txn.status === 'completed' ? 'text-green-600' :
                                                                    txn.status === 'pending' ? 'text-amber-600' : 'text-red-600'
                                                                }`}>
                                                                    {txn.status}
                                                                </span>
                                                                {txn.status === 'pending' && crid && (
                                                                    <button 
                                                                        onClick={() => handleQueryKcbStatus(crid, tenantKcbConfig, managingKcbFor.id)}
                                                                        className="text-[8px] font-black uppercase text-slate-400 hover:text-indigo-600 underline"
                                                                    >
                                                                        Query
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    );
                                                })}
                                                {kcbTxns.length === 0 && (
                                                    <div className="text-center py-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest opacity-50 bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                                                        No logs for this tenant
                                                    </div>
                                                )}
                                            </>
                                        );
                                    })()}
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                            <button onClick={() => setManagingKcbFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingKcbFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingKcbFor.id, { kcbConfig: tenantKcbConfig });
                                        setManagingKcbFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save KCB Config'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Coop Configuration Modal ── */}
            {managingCoopFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingCoopFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-teal-50/50 dark:bg-teal-900/10">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-teal-100 dark:bg-teal-900/40 rounded-2xl text-teal-600">
                                    <CoopIcon className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black uppercase tracking-tight text-teal-900 dark:text-teal-200">Co-op Bank Configuration</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingCoopFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setManagingCoopFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>

                        <div className="p-8 overflow-y-auto max-h-[60vh] custom-scrollbar space-y-6">
                            <div className="bg-teal-50 dark:bg-teal-900/20 p-5 rounded-2xl border border-teal-100 dark:border-teal-900/50 flex items-center justify-between gap-4">
                                <div className="flex gap-4">
                                    <div className="text-teal-600 flex-shrink-0"><CoopIcon className="w-6 h-6" /></div>
                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-widest text-teal-900 dark:text-teal-400">Co-op B2B Direct Integration</h4>
                                        <p className="text-[10px] font-bold text-slate-500 mt-1 uppercase">Configure Co-operative Bank B2B credentials for direct tenant collections and reconciliation.</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const randomId = 'COOP_B2B_' + Math.random().toString(36).substring(2, 10).toUpperCase();
                                        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
                                        let randomPassword = '';
                                        for (let i = 0; i < 16; i++) {
                                            randomPassword += chars.charAt(Math.floor(Math.random() * chars.length));
                                        }
                                        setTenantCoopConfig({
                                            ...tenantCoopConfig,
                                            connectionID: randomId,
                                            connectionPassword: randomPassword
                                        });
                                    }}
                                    className="text-[9px] font-black uppercase tracking-widest bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors shrink-0"
                                >
                                    Generate
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Service Name / Provider</label>
                                    <input
                                        type="text"
                                        value={tenantCoopConfig.serviceName}
                                        onChange={e => setTenantCoopConfig({ ...tenantCoopConfig, serviceName: e.target.value })}
                                        className="form-input"
                                        placeholder="e.g. Edualloc B2B Services"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Connection ID</label>
                                    <input
                                        type="text"
                                        value={tenantCoopConfig.connectionID}
                                        onChange={e => setTenantCoopConfig({ ...tenantCoopConfig, connectionID: e.target.value })}
                                        className="form-input"
                                        placeholder="e.g. CoopAPI_12345"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Connection Password</label>
                                    <input
                                        type="password"
                                        value={tenantCoopConfig.connectionPassword}
                                        onChange={e => setTenantCoopConfig({ ...tenantCoopConfig, connectionPassword: e.target.value })}
                                        className="form-input"
                                        placeholder="Enter Connection Password"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Institution Code (School Code)</label>
                                    <input
                                        type="text"
                                        value={tenantCoopConfig.institutionCode}
                                        onChange={e => setTenantCoopConfig({ ...tenantCoopConfig, institutionCode: e.target.value })}
                                        className="form-input text-teal-600 font-mono text-lg font-black"
                                        placeholder="e.g. 210001918"
                                    />
                                </div>
                            </div>

                            <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl">
                                        <span className="w-5 h-5 text-emerald-600 font-black text-center block text-xs">ℹ</span>
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-black uppercase tracking-widest">Co-op Gateway Specs</h4>
                                        <p className="text-[9px] font-bold text-slate-400 uppercase">Tenant endpoints</p>
                                    </div>
                                </div>

                                {/* Outbound IP Display */}
                                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Server Outbound IP (For Whitelisting)</p>
                                    <div className="flex items-center justify-between">
                                        <code className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 break-all select-all cursor-pointer">
                                            {coopIps?.serverIp || 'Loading...'}
                                        </code>
                                        <span className="text-[8px] bg-emerald-50 dark:bg-emerald-950 px-1.5 py-0.5 rounded text-emerald-600 dark:text-emerald-400 font-bold uppercase">Outbound IP</span>
                                    </div>
                                    <p className="text-[8px] font-medium text-slate-400 mt-1.5">
                                        Provide this IP address to the Co-operative Bank team to whitelist outgoing callbacks from <strong className="text-slate-650 dark:text-slate-350">{typeof window !== 'undefined' ? window.location.hostname : 'yourdomain.com'}</strong>.
                                    </p>
                                </div>
                                
                                {/* Account Validation Endpoint */}
                                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Account Validation Endpoint</p>
                                    <code className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 break-all">
                                        {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/validation` : 'https://yourdomain.com/api/coop-b2b/validation'}
                                    </code>
                                </div>

                                {/* Payment Advice Endpoint */}
                                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Payment Advice Endpoint</p>
                                    <code className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 break-all">
                                        {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/payment-advice` : 'https://yourdomain.com/api/coop-b2b/payment-advice'}
                                    </code>
                                </div>

                                {/* Credentials Validation Endpoint */}
                                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 select-all cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors" title="Click to copy">
                                    <p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Credentials Validation Endpoint</p>
                                    <code className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 break-all block mb-2">
                                        {typeof window !== 'undefined' ? `${window.location.origin}/api/coop-b2b/validate-credentials` : 'https://yourdomain.com/api/coop-b2b/validate-credentials'}
                                    </code>
                                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700 text-[9px] font-bold text-slate-500">
                                        <span className="bg-slate-100 dark:bg-slate-850 px-2 py-1 rounded">Username: <strong className="text-slate-800 dark:text-slate-200">{tenantCoopConfig.connectionID || 'Not Set'}</strong></span>
                                        <span className="bg-slate-100 dark:bg-slate-850 px-2 py-1 rounded">Password: <strong className="text-slate-800 dark:text-slate-200">{tenantCoopConfig.connectionPassword || 'Not Set'}</strong></span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                            <button onClick={() => setManagingCoopFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingCoopFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingCoopFor.id, { coopConfig: tenantCoopConfig });
                                        setManagingCoopFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-teal-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save Co-op Config'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Equity Bank Integration Modal ── */}
            {managingEquityFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingEquityFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-red-50/50 dark:bg-red-900/10">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-2xl">
                                    <EquityIcon className="w-6 h-6 text-red-600" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-red-900 dark:text-red-200">Equity Bank Biller Integration</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingEquityFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setManagingEquityFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Biller Code / Institution Code</label>
                                    <input
                                        type="text"
                                        value={tenantEquityConfig.billerCode}
                                        onChange={e => setTenantEquityConfig({ ...tenantEquityConfig, billerCode: e.target.value })}
                                        className="form-input text-red-600 font-mono text-lg font-black"
                                        placeholder="e.g. EQ_BILLER_001"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">API Key</label>
                                    <input
                                        type="text"
                                        value={tenantEquityConfig.apiKey}
                                        onChange={e => setTenantEquityConfig({ ...tenantEquityConfig, apiKey: e.target.value })}
                                        className="form-input"
                                        placeholder="Enter Equity API Key"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Secret Key</label>
                                    <input
                                        type="password"
                                        value={tenantEquityConfig.secretKey}
                                        onChange={e => setTenantEquityConfig({ ...tenantEquityConfig, secretKey: e.target.value })}
                                        className="form-input"
                                        placeholder="Enter Equity Secret Key"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                            <button onClick={() => setManagingEquityFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingEquityFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingEquityFor.id, { equityConfig: tenantEquityConfig } as any);
                                        setManagingEquityFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-red-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save Equity Config'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── I&M Bank Integration Modal ── */}
            {managingImFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingImFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-blue-50/50 dark:bg-blue-900/10">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-2xl">
                                    <ImBankIcon className="w-6 h-6 text-blue-600" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-blue-900 dark:text-blue-200">I&M Bank Collections Integration</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingImFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setManagingImFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                            <div className="flex justify-between items-center bg-blue-50/60 dark:bg-blue-950/40 p-4 rounded-2xl border border-blue-100 dark:border-blue-900/50">
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-200">API Credentials Setup</h4>
                                    <p className="text-[10px] font-bold text-slate-500">Auto-generate secure keys for I&amp;M Integration</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const randHex = (len: number) => Array.from(crypto.getRandomValues(new Uint8Array(len)), b => b.toString(16).padStart(2, '0')).join('');
                                        const instSlug = (managingImFor?.name || 'inst').toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 8);
                                        setTenantImConfig({
                                            ...tenantImConfig,
                                            apiKey: `im_key_${instSlug}_${randHex(6)}`,
                                            callbackUser: `im_user_${instSlug}`,
                                            callbackSecret: `im_pass_${randHex(8)}!`
                                        });
                                    }}
                                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-blue-200 dark:shadow-none transition-all active:scale-95 cursor-pointer"
                                >
                                    ⚡ Auto-Generate
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">API Key (x-api-key)</label>
                                    <input
                                        type="text"
                                        value={tenantImConfig.apiKey}
                                        onChange={e => setTenantImConfig({ ...tenantImConfig, apiKey: e.target.value })}
                                        className="form-input text-blue-600 font-mono text-lg font-black"
                                        placeholder="Enter I&M API Key"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Callback Username</label>
                                    <input
                                        type="text"
                                        value={tenantImConfig.callbackUser}
                                        onChange={e => setTenantImConfig({ ...tenantImConfig, callbackUser: e.target.value })}
                                        className="form-input font-mono text-sm font-bold"
                                        placeholder="Basic Auth Username"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Callback Secret (Password)</label>
                                    <input
                                        type="text"
                                        value={tenantImConfig.callbackSecret}
                                        onChange={e => setTenantImConfig({ ...tenantImConfig, callbackSecret: e.target.value })}
                                        className="form-input font-mono text-sm font-bold"
                                        placeholder="Basic Auth Password/Secret"
                                    />
                                </div>
                            </div>

                            {/* Auto-generated Validation Endpoint */}
                            {managingImFor && (
                                <>
                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Customer Validation Endpoint (give to I&amp;M Bank)</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                readOnly
                                                value={`${window.location.origin}/api/im-validate/${managingImFor.id}`}
                                                className="form-input font-mono text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 pr-24 cursor-text select-all"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/api/im-validate/${managingImFor.id}`); }}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase tracking-widest rounded-lg transition-all active:scale-95"
                                            >Copy</button>
                                        </div>
                                        <p className="text-[10px] text-slate-400 ml-1">Provide this to I&amp;M Bank as the <span className="font-bold text-slate-600 dark:text-slate-300">Customer Validation URL</span> in their setup.</p>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Payment Notification Webhook (give to I&amp;M Bank)</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                readOnly
                                                value={`${window.location.origin}/api/im-notify/${managingImFor.id}`}
                                                className="form-input font-mono text-[11px] text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 pr-24 cursor-text select-all"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/api/im-notify/${managingImFor.id}`); }}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-black uppercase tracking-widest rounded-lg transition-all active:scale-95"
                                            >Copy</button>
                                        </div>
                                        <p className="text-[10px] text-slate-400 ml-1">Provide this to I&amp;M Bank as the <span className="font-bold text-slate-600 dark:text-slate-300">Payment Notification Callback URL</span> for automatic ledger updating.</p>
                                    </div>
                                </>
                            )}

                            {/* Custom Validation Endpoint Override */}
                            <div>
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Custom Validation Endpoint Override <span className="normal-case font-medium text-slate-400">(optional)</span></label>
                                <input
                                    type="text"
                                    value={tenantImConfig.validationEndpoint}
                                    onChange={e => setTenantImConfig({ ...tenantImConfig, validationEndpoint: e.target.value })}
                                    className="form-input font-mono text-sm"
                                    placeholder="https://custom-endpoint.example.com/validate"
                                />
                                <p className="text-[10px] text-slate-400 ml-1 mt-1">Leave blank to use the auto-generated URL above.</p>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                            <button onClick={() => setManagingImFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingImFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingImFor.id, { imConfig: tenantImConfig } as any);
                                        setManagingImFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-blue-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save I&M Config'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Module Specific Pricing Modal ── */}
            {managingPlansFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingPlansFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-sky-50/50 dark:bg-sky-900/10">
                            <div>
                                <h3 className="text-xl font-black uppercase tracking-tight text-sky-900 dark:text-sky-200">Module Subscription Plans</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingPlansFor.name}</p>
                            </div>
                            <button onClick={() => setManagingPlansFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            <div className="space-y-4">
                                {perspectiveOptions.map((opt) => {
                                    if (!opt) return null;
                                    return (
                                        <div key={opt.role} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-700/50">
                                            <div className={`w-12 h-12 rounded-2xl ${opt.color || ''} flex items-center justify-center shadow-sm`}>
                                                {opt.icon || null}
                                            </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">{opt.label}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pricing for {opt.role}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-3">
                                            <div className="w-24 space-y-1">
                                                <label className="block text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Monthly</label>
                                                <div className="relative">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400">KES</span>
                                                    <input
                                                        type="number"
                                                        value={tenantModulePricing[opt.role]?.monthly || ''}
                                                        onChange={e => setTenantModulePricing({
                                                            ...tenantModulePricing,
                                                            [opt.role]: { ...tenantModulePricing[opt.role], monthly: Number(e.target.value) }
                                                        })}
                                                        className="form-input text-xs font-black pl-9 h-10"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            </div>
                                            <div className="w-24 space-y-1">
                                                <label className="block text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Yearly</label>
                                                <div className="relative">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400">KES</span>
                                                    <input
                                                        type="number"
                                                        value={tenantModulePricing[opt.role]?.yearly || ''}
                                                        onChange={e => setTenantModulePricing({
                                                            ...tenantModulePricing,
                                                            [opt.role]: { ...tenantModulePricing[opt.role], yearly: Number(e.target.value) }
                                                        })}
                                                        className="form-input text-xs font-black pl-9 h-10"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            </div>
                                            <div className="w-24 space-y-1">
                                                <label className="block text-[9px] font-black uppercase text-indigo-500 tracking-widest ml-1">Per Student</label>
                                                <div className="relative">
                                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-400">KES</span>
                                                    <input
                                                        type="number"
                                                        value={tenantModulePricing[opt.role]?.perStudent || ''}
                                                        onChange={e => setTenantModulePricing({
                                                            ...tenantModulePricing,
                                                            [opt.role]: { ...tenantModulePricing[opt.role], perStudent: Number(e.target.value) }
                                                        })}
                                                        className="form-input text-xs font-black pl-9 h-10"
                                                        placeholder="0"
                                                    />
                                                </div>
                                            </div>
                                            <div className="w-36 space-y-1">
                                                <label className="block text-[9px] font-black uppercase text-indigo-500 tracking-widest ml-1">Billing Option</label>
                                                <select
                                                    value={tenantModulePricing[opt.role]?.billingCycle || 'per_student_month'}
                                                    onChange={e => setTenantModulePricing({
                                                        ...tenantModulePricing,
                                                        [opt.role]: { ...tenantModulePricing[opt.role], billingCycle: e.target.value as StudentBillingCycle }
                                                    })}
                                                    className="form-select text-[11px] font-bold h-10"
                                                >
                                                    {STUDENT_BILLING_CYCLE_OPTIONS.map(c => (
                                                        <option key={c.value} value={c.value}>{c.label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                    );
                                })}
                            </div>

                            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800">
                                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">Set 0 or leave empty to use system default pricing for that module. These prices are used when generating invoices for the tenant.</p>
                            </div>
                        </div>
                        <div className="p-8 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setManagingPlansFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig}
                                onClick={async () => {
                                    if (!managingPlansFor || !props.onUpdateInstitution) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        await props.onUpdateInstitution(managingPlansFor.id, { customModulePricing: tenantModulePricing });
                                        setManagingPlansFor(null);
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white px-10 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-sky-100/50 dark:shadow-none transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Save Module Plans'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── SMS Units Management Modal ── */}
            {managingSmsUnitsFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setManagingSmsUnitsFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-sky-50/50 dark:bg-sky-900/10">
                            <div>
                                <h3 className="text-lg font-black uppercase tracking-tight text-sky-900 dark:text-sky-200">SMS Units</h3>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{managingSmsUnitsFor.name}</p>
                            </div>
                            <button onClick={() => setManagingSmsUnitsFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                                <div>
                                    <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Current Balance</p>
                                    <p className="text-3xl font-black text-sky-600 tracking-tighter mt-1">{(managingSmsUnitsFor.smsBalance ?? 0)?.toLocaleString()}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">SMS units</p>
                                </div>
                                <CreditCardIcon className="w-10 h-10 text-sky-200" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Adjust Units (use negative to deduct)</label>
                                <input
                                    type="number"
                                    value={tenantSmsAdjustment.amount || ''}
                                    onChange={e => setTenantSmsAdjustment(prev => ({ ...prev, amount: Number(e.target.value) }))}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border-0 focus:ring-2 focus:ring-sky-500 rounded-2xl px-5 py-4 text-sm font-bold transition-all"
                                    placeholder="e.g. 500 or -100"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Adjustment Reason (optional)</label>
                                <input
                                    type="text"
                                    value={tenantSmsAdjustment.reason}
                                    onChange={e => setTenantSmsAdjustment(prev => ({ ...prev, reason: e.target.value }))}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border-0 focus:ring-2 focus:ring-sky-500 rounded-2xl px-5 py-4 text-sm font-bold transition-all"
                                    placeholder="e.g. Manual top-up, correction…"
                                />
                            </div>
                            {tenantSmsAdjustment.amount !== 0 && (
                                <div className={`p-3 rounded-xl border text-xs font-medium ${tenantSmsAdjustment.amount > 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-red-50 border-red-100 text-red-700'}`}>
                                    New balance will be: <strong>{(Math.max(0, (managingSmsUnitsFor.smsBalance ?? 0) + tenantSmsAdjustment.amount))?.toLocaleString()}</strong> units
                                </div>
                            )}
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setManagingSmsUnitsFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isSavingTenantConfig || tenantSmsAdjustment.amount === 0}
                                onClick={async () => {
                                    if (!managingSmsUnitsFor) return;
                                    setIsSavingTenantConfig(true);
                                    try {
                                        const currentBal = managingSmsUnitsFor.smsBalance ?? (managingSmsUnitsFor as any).sms_balance ?? 0;
                                        const newBalance = Math.max(0, currentBal + tenantSmsAdjustment.amount);

                                        // Use the dedicated, targeted endpoint that only updates sms_balance
                                        await apiService.adjustInstitutionSmsBalance(
                                            managingSmsUnitsFor.id,
                                            tenantSmsAdjustment.amount,
                                            newBalance,
                                            tenantSmsAdjustment.reason || undefined,
                                            managingSmsUnitsFor.name
                                        );

                                        // Update the local modal state so it shows the new balance if re-opened
                                        setManagingSmsUnitsFor(prev => prev ? { ...prev, smsBalance: newBalance } : prev);

                                        // Propagate up to App.tsx for in-memory state refresh (non-blocking)
                                        if (props.onUpdateInstitution) {
                                            props.onUpdateInstitution(managingSmsUnitsFor.id, {
                                                smsBalance: newBalance,
                                                sms_balance: newBalance
                                            }).catch(() => {});
                                        }

                                        success(`SMS units updated successfully to ${newBalance.toLocaleString()} units`);
                                        setManagingSmsUnitsFor(null);
                                        setTenantSmsAdjustment({ amount: 0, reason: '' });
                                    } catch (err: any) {
                                        toastError(err?.message || 'Failed to update SMS balance on database');
                                    } finally {
                                        setIsSavingTenantConfig(false);
                                    }
                                }}
                                className="bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-sky-100 transition-all active:scale-95"
                            >
                                {isSavingTenantConfig ? 'Saving…' : 'Apply Adjustment'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Commission Disbursement Modal ── */}
            {disburseReseller && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setDisburseReseller(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-emerald-50/50 dark:bg-emerald-900/10">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-2xl text-emerald-600">
                                    <CurrencyIcon className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black uppercase tracking-tight text-emerald-900 dark:text-emerald-200">Disburse Commission</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{disburseReseller.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setDisburseReseller(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleDisburseCommission} className="p-8 space-y-6">
                            <div className="grid grid-cols-1 gap-6">
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-700">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4 ml-1">Managed Portfolio Statistics</h4>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                                            <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Total Tenants</p>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                                {institutions.filter(i => (i.resellerId === disburseReseller.id || (i as any).reseller_id === disburseReseller.id)).length}
                                            </p>
                                        </div>
                                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                                            <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Base Rate (Monthly)</p>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                                                KES {localSubConfig.defaultMonthlyPrice?.toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Payout Amount (KES)</label>
                                        <input
                                            type="number"
                                            required
                                            min="0"
                                            value={disbursementAmount}
                                            onChange={(e) => setDisbursementAmount(Number(e.target.value))}
                                            placeholder="Enter amount to disburse"
                                            className="w-full bg-slate-50 dark:bg-slate-800/80 border-0 focus:ring-2 focus:ring-emerald-500 rounded-2xl px-5 py-4 text-sm font-bold transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Transaction Reference (e.g. M-Pesa Code)</label>
                                        <input
                                            type="text"
                                            required
                                            value={disbursementRef}
                                            onChange={(e) => setDisbursementRef(e.target.value.toUpperCase())}
                                            placeholder="BPG2X8JK9R"
                                            className="w-full bg-slate-50 dark:bg-slate-800/80 border-0 focus:ring-2 focus:ring-emerald-500 rounded-2xl px-5 py-4 text-sm font-mono font-bold transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-2 ml-1">Optional Notes</label>
                                        <textarea
                                            value={disbursementNotes}
                                            onChange={(e) => setDisbursementNotes(e.target.value)}
                                            placeholder="January 2024 Commission Payout"
                                            className="w-full bg-slate-50 dark:bg-slate-800/80 border-0 focus:ring-2 focus:ring-emerald-500 rounded-2xl px-5 py-4 text-sm font-bold transition-all min-h-[100px]"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setDisburseReseller(null)}
                                    className="flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isDisbursing || !disbursementAmount || !disbursementRef}
                                    className="flex-[2] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-emerald-200/50 flex items-center justify-center gap-2 transition-all"
                                >
                                    {isDisbursing ? (
                                        <>
                                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                                            Processing Payout…
                                        </>
                                    ) : (
                                        <>
                                            <PaperAirplaneIcon className="w-4 h-4" />
                                            Disburse & Notify Reseller
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Perspective Switching Modal */}
            {isPerspectiveModalOpen && selectedTenantForPerspective && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsPerspectiveModalOpen(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-200 dark:border-slate-700 animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                            <div>
                                <h3 className="text-2xl font-black uppercase tracking-tight text-slate-800 dark:text-white">Perspective Switcher</h3>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Impersonate {selectedTenantForPerspective.name}</p>
                            </div>
                            <button onClick={() => setIsPerspectiveModalOpen(false)} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                <XIcon className="w-6 h-6 text-slate-400" />
                            </button>
                        </div>
                        <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[70vh] overflow-y-auto custom-scrollbar">
                            {perspectiveOptions.map(opt => {
                                if (!opt) return null;
                                return (
                                    <button
                                        key={opt.role}
                                        onClick={() => {
                                            onLoginAsAdmin?.(selectedTenantForPerspective.id, opt.role as Role);
                                            setIsPerspectiveModalOpen(false);
                                        }}
                                        className={`flex flex-col items-center text-center gap-3 p-4 rounded-2xl border-2 border-transparent transition-all group hover:border-indigo-500 hover:shadow-lg ${opt.color || ''}`}
                                    >
                                        <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl shadow-sm transition-transform group-hover:scale-110">
                                            {opt.icon && React.isValidElement(opt.icon) && (opt.icon as any).type ? React.cloneElement(opt.icon as any, { className: 'w-5 h-5' }) : (opt.icon || null)}
                                        </div>
                                        <span className="font-bold text-[10px] uppercase tracking-tight leading-tight">{opt.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 text-center">
                            <p className="text-xs text-slate-400 font-medium">Selecting a perspective will instantly launch that module's view for this institution.</p>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Password Reset Confirmation Modal ── */}
            {resettingPasswordFor && (
                <div className="fixed inset-0 bg-slate-900/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setResettingPasswordFor(null)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 animate-fade-in-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-red-50/50 dark:bg-red-900/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-xl text-red-600">
                                    <LockClosedIcon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-red-900 dark:text-red-200">Reset Admin Password</h3>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{resettingPasswordFor.name}</p>
                                </div>
                            </div>
                            <button onClick={() => setResettingPasswordFor(null)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-4">
                            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800/50">
                                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                                    You are about to reset the primary administrator's password. A new random password will be generated and sent via **SMS** and **Email** to the tenant.
                                </p>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                This action is irreversible and will lock the user out of their current session until they use the new credentials.
                            </p>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setResettingPasswordFor(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button
                                disabled={isResettingPassword}
                                onClick={() => handleResetTenantPassword(resettingPasswordFor)}
                                className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-8 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-100 dark:shadow-none transition-all active:scale-95 flex items-center gap-2"
                            >
                                {isResettingPassword ? (
                                    <>
                                        <ArrowPathIcon className="w-4 h-4 animate-spin" />
                                        Resetting…
                                    </>
                                ) : (
                                    'Reset Password Now'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isShowcaseItemModalOpen && editingShowcaseItem && (
                <div className="fixed inset-0 bg-slate-900/60 z-[400] flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setIsShowcaseItemModalOpen(false)}>
                    <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-300" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-emerald-50/50 dark:bg-emerald-900/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500 rounded-xl">
                                    <SparklesIcon className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black uppercase tracking-tight text-emerald-900 dark:text-emerald-200">Showcase Item</h3>
                                    <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Dynamic Marketing Content</p>
                                </div>
                            </div>
                            <button onClick={() => setIsShowcaseItemModalOpen(false)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><XIcon className="w-5 h-5" /></button>
                        </div>
                        <div className="p-8 space-y-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Item Title</label>
                                <input 
                                    type="text" 
                                    value={editingShowcaseItem.title}
                                    onChange={(e) => setEditingShowcaseItem({ ...editingShowcaseItem, title: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-12 px-4 text-xs font-medium focus:ring-2 focus:ring-emerald-500 shadow-sm"
                                    placeholder="e.g. Smart Agriculture"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Description</label>
                                <textarea 
                                    value={editingShowcaseItem.description}
                                    onChange={(e) => setEditingShowcaseItem({ ...editingShowcaseItem, description: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-xs font-medium focus:ring-2 focus:ring-emerald-500 shadow-sm min-h-[80px]"
                                    placeholder="Briefly describe what this module does..."
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Category (Optional)</label>
                                    <input 
                                        type="text" 
                                        value={editingShowcaseItem.category || ''}
                                        onChange={(e) => setEditingShowcaseItem({ ...editingShowcaseItem, category: e.target.value })}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-11 px-4 text-xs font-medium focus:ring-2 focus:ring-emerald-500 shadow-sm"
                                        placeholder="e.g. Coop"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Action Link (Optional)</label>
                                    <input 
                                        type="text" 
                                        value={editingShowcaseItem.link || ''}
                                        onChange={(e) => setEditingShowcaseItem({ ...editingShowcaseItem, link: e.target.value })}
                                        className="w-full bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-11 px-4 text-xs font-medium focus:ring-2 focus:ring-emerald-500 shadow-sm"
                                        placeholder="e.g. /marketplace"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">Item Image (cPanel Storage)</label>
                                <div className="flex flex-col gap-3">
                                    {editingShowcaseItem.imageUrl && (
                                        <div className="w-full h-32 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 group relative">
                                            <img loading="lazy" src={editingShowcaseItem.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                                            <button 
                                                onClick={() => setEditingShowcaseItem({ ...editingShowcaseItem, imageUrl: '' })}
                                                className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                                            >
                                                <XIcon className="w-6 h-6" />
                                            </button>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-3">
                                        <input 
                                            type="text" 
                                            value={editingShowcaseItem.imageUrl}
                                            onChange={(e) => setEditingShowcaseItem({ ...editingShowcaseItem, imageUrl: e.target.value })}
                                            className="flex-1 bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 rounded-2xl h-11 px-4 text-[10px] font-medium focus:ring-2 focus:ring-emerald-500 shadow-sm"
                                            placeholder="Paste URL or upload..."
                                        />
                                        <div className="relative">
                                            <input 
                                                type="file" 
                                                id="showcase-img-upload-modal" 
                                                className="hidden" 
                                                accept="image/*"
                                                onChange={async (e) => {
                                                    const file = e.target.files?.[0];
                                                    if (!file) return;
                                                    if (!localCompanyInfo.showcaseConfig?.cpanelUploadUrl) return alert("Please configure the cPanel Bridge URL first in your showcase settings.");
                                                    
                                                    setIsUploadingShowcaseImage(true);
                                                    const publicUrl = await apiService.uploadToShowcaseCpanel(
                                                        file, 
                                                        localCompanyInfo.showcaseConfig.cpanelUploadUrl, 
                                                        localCompanyInfo.showcaseConfig.cpanelSecret || ''
                                                    );
                                                    setIsUploadingShowcaseImage(false);
                                                    
                                                    if (publicUrl) {
                                                        setEditingShowcaseItem({ ...editingShowcaseItem, imageUrl: publicUrl });
                                                    }
                                                }}
                                            />
                                            <label 
                                                htmlFor="showcase-img-upload-modal"
                                                className={`flex items-center justify-center px-4 h-11 rounded-2xl text-[10px] font-bold uppercase tracking-widest cursor-pointer transition-all ${isUploadingShowcaseImage ? 'bg-slate-200 text-slate-400' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'}`}
                                            >
                                                <ArrowUpTrayIcon className={`w-4 h-4 mr-2 ${isUploadingShowcaseImage ? 'animate-bounce' : ''}`} />
                                                {isUploadingShowcaseImage ? 'Uploading…' : 'Upload'}
                                            </label>
                                        </div>
                                    </div>
                                    <p className="text-[9px] text-slate-400 font-medium px-1 italic">The image will be stored on your cPanel server if configurations are correct.</p>
                                </div>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-3">
                            <button onClick={() => setIsShowcaseItemModalOpen(false)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                            <button 
                                onClick={() => handleSaveShowcaseItem(editingShowcaseItem)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-10 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-emerald-100/50 dark:shadow-none transition-all"
                            >
                                Confirm Item
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isAddListingModalOpen && (
                <AddCarListingModal
                    listing={selectedListingForEdit}
                    institution={currentInstitution || { id: 'superadmin', name: 'EduAI Hub' } as any}
                    onClose={() => { setIsAddListingModalOpen(false); setSelectedListingForEdit(null); }}
                    onSave={async (data) => {
                        if (onAddCarListing) await onAddCarListing(data);
                        setIsAddListingModalOpen(false);
                        setSelectedListingForEdit(null);
                    }}
                />
            )}
            {isAddCarInvoiceModalOpen && (
                <CreateCarInvoiceModal 
                    isOpen={isAddCarInvoiceModalOpen}
                    onClose={() => {
                        setIsAddCarInvoiceModalOpen(false);
                        setSelectedInvoiceForEdit(null);
                    }}
                    onSave={async (data) => {
                        if (props.onAddCarInvoice) await props.onAddCarInvoice(data);
                        setIsAddCarInvoiceModalOpen(false);
                        setSelectedInvoiceForEdit(null);
                    }}
                    listings={carListings || []}
                    currentUser={currentUser}
                    invoice={selectedInvoiceForEdit}
                    users={users || []}
                />
            )}
            {isAddCarPaymentModalOpen && (
                <RecordCarPaymentModal 
                    isOpen={isAddCarPaymentModalOpen}
                    onClose={() => {
                        setIsAddCarPaymentModalOpen(false);
                        setSelectedInvoiceForPayment(null);
                        setSelectedPaymentForEdit(null);
                    }}
                    onSave={async (data) => {
                        if (props.onAddCarPayment) await props.onAddCarPayment(data);
                        setIsAddCarPaymentModalOpen(false);
                        setSelectedPaymentForEdit(null);
                    }}
                    invoice={selectedInvoiceForPayment}
                    invoices={props.carInvoices || []}
                    currentUser={currentUser}
                    payment={selectedPaymentForEdit}
                />
            )}
            {viewingConstituencyUsers && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setViewingConstituencyUsers(null)}>
                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200 dark:border-slate-700 animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tight">Mapped Users</h3>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Constituency: {viewingConstituencyUsers.name}</p>
                            </div>
                            <button onClick={() => setViewingConstituencyUsers(null)} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                <XIcon className="w-6 h-6 text-slate-400" />
                            </button>
                        </div>
                        <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {(() => {
                                const mapped = getConstituencyUsers(viewingConstituencyUsers);
                                if (mapped.length === 0) {
                                    return (
                                        <div className="text-center py-10">
                                            <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">No users mapped to this constituency yet</p>
                                        </div>
                                    );
                                }
                                return (
                                    <div className="overflow-hidden border border-slate-100 dark:border-slate-700 rounded-2xl">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-100 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                                                    <th className="px-6 py-3">Name</th>
                                                    <th className="px-6 py-3">Email</th>
                                                    <th className="px-6 py-3">Phone</th>
                                                    <th className="px-6 py-3">Role</th>
                                                    <th className="px-6 py-3 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-slate-800 dark:text-slate-200 text-xs">
                                                {mapped.map(u => (
                                                    <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/20">
                                                        <td className="px-6 py-4 font-bold">{u.name}</td>
                                                        <td className="px-6 py-4 font-mono">{u.email}</td>
                                                        <td className="px-6 py-4">{u.phoneNumber || 'N/A'}</td>
                                                        <td className="px-6 py-4">
                                                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded-full font-black uppercase tracking-wider text-[9px]">
                                                                {formatRoleDisplayName(u.role, null)}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <button
                                                                onClick={() => {
                                                                    if (props.onLoginAsAdmin) {
                                                                        props.onLoginAsAdmin(viewingConstituencyUsers.name, u.role);
                                                                        setViewingConstituencyUsers(null);
                                                                    }
                                                                }}
                                                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors"
                                                            >
                                                                Impersonate
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                );
                            })()}
                        </div>
                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
                            <button 
                                onClick={() => {
                                    setIsAddingConstituencyUser(viewingConstituencyUsers);
                                    setViewingConstituencyUsers(null);
                                }} 
                                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100/50 dark:shadow-none transition-all"
                            >
                                Register Administrator
                            </button>
                            <button onClick={() => setViewingConstituencyUsers(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Close</button>
                        </div>
                    </div>
                </div>
            )}
            {isAddingConstituencyUser && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsAddingConstituencyUser(null)}>
                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-700 animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="p-8 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white uppercase tracking-tight">Register Constituency User</h3>
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Prefilled for: {isAddingConstituencyUser.name}</p>
                            </div>
                            <button onClick={() => setIsAddingConstituencyUser(null)} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                <XIcon className="w-6 h-6 text-slate-400" />
                            </button>
                        </div>
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            const emailVal = constUserForm.email.trim() || `${constUserForm.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@${isAddingConstituencyUser.name.toLowerCase().replace(/[^a-z0-9]/g, '')}.cdf.go.ke`;
                            const finalStaffId = constUserForm.staffId.trim() || `CDF-${isAddingConstituencyUser.name.substring(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`;

                            const userData = {
                                name: constUserForm.name,
                                email: emailVal,
                                phoneNumber: constUserForm.phoneNumber,
                                staffId: finalStaffId,
                                gender: constUserForm.gender,
                                role: constUserForm.role,
                                roles: [constUserForm.role],
                                institutionId: isAddingConstituencyUser.name,
                                countyId: isAddingConstituencyUser.countyId,
                                expertise: [],
                                createdAt: new Date().toISOString()
                            };

                            try {
                                if (props.onAddUser) {
                                    await props.onAddUser(userData);
                                    success("Constituency user registered successfully!");
                                    if (props.onLogAction) {
                                        props.onLogAction(`Registered user ${userData.name} for constituency ${isAddingConstituencyUser.name}`);
                                    }
                                    setIsAddingConstituencyUser(null);
                                    setConstUserForm({ name: '', email: '', phoneNumber: '', staffId: '', gender: 'Male', role: 'constituency_admin' });
                                }
                            } catch (err: any) {
                                alert("Failed to register constituency user: " + err.message);
                            }
                        }} className="p-8 space-y-4">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Full Name</label>
                                <input 
                                    type="text" 
                                    value={constUserForm.name} 
                                    onChange={e => setConstUserForm(prev => ({ ...prev, name: e.target.value }))}
                                    className="form-input w-full"
                                    required 
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Email Address</label>
                                <input 
                                    type="email" 
                                    value={constUserForm.email} 
                                    onChange={e => setConstUserForm(prev => ({ ...prev, email: e.target.value }))}
                                    placeholder="If empty, it will auto-generate"
                                    className="form-input w-full"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Phone Number</label>
                                <input 
                                    type="tel" 
                                    value={constUserForm.phoneNumber} 
                                    onChange={e => setConstUserForm(prev => ({ ...prev, phoneNumber: e.target.value }))}
                                    className="form-input w-full"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Staff ID</label>
                                <input 
                                    type="text" 
                                    value={constUserForm.staffId} 
                                    onChange={e => setConstUserForm(prev => ({ ...prev, staffId: e.target.value }))}
                                    placeholder="If empty, it will auto-generate"
                                    className="form-input w-full"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Gender</label>
                                    <select 
                                        value={constUserForm.gender} 
                                        onChange={e => setConstUserForm(prev => ({ ...prev, gender: e.target.value as any }))}
                                        className="form-select w-full"
                                    >
                                        <option value="Male">Male</option>
                                        <option value="Female">Female</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Role</label>
                                    <select 
                                        value={constUserForm.role} 
                                        onChange={e => setConstUserForm(prev => ({ ...prev, role: e.target.value as any }))}
                                        className="form-select w-full"
                                    >
                                        <option value="constituency_admin">Constituency Admin</option>
                                        <option value="constituency_staff">Constituency Staff</option>
                                    </select>
                                </div>
                            </div>
                            <div className="pt-6 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-700">
                                <button type="button" onClick={() => setIsAddingConstituencyUser(null)} className="px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 transition-colors">Cancel</button>
                                <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-indigo-100/50 dark:shadow-none transition-all">Register</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {pdfPreviewData && (
                <PdfPreviewModal
                    url={pdfPreviewData.uri}
                    filename={pdfPreviewData.title}
                    onClose={() => setPdfPreviewData(null)}
                />
            )}
            <StampCustomizerModal
                isOpen={isStampCustomizerOpen}
                onClose={() => setIsStampCustomizerOpen(false)}
                currentInstitution={companyDetails as any}
                letterheadConfig={localCompanyInfo.letterheadConfig}
                onSaveConfig={(updatedConfig) => {
                    const updated = {
                        ...localCompanyInfo,
                        letterheadConfig: updatedConfig
                    };
                    setLocalCompanyInfo(updated);
                    props.onUpdateCompanyDetails?.(updated);
                }}
            />
            <ScanToPayQrModal
                isOpen={showScanToPayModal}
                onClose={() => setShowScanToPayModal(false)}
                companyDetails={companyDetails}
                mpesaConfig={localMpesaConfig}
            />
            <TransactionOtpModal
                isOpen={!!pendingTransferOtp}
                request={pendingTransferOtp?.request || null}
                onClose={() => setPendingTransferOtp(null)}
                onAuthorized={executeAuthorizedFundsTransfer}
            />
            <FullSqlImportModal
                isOpen={isSqlImportModalOpen}
                onClose={() => setIsSqlImportModalOpen(false)}
                onSuccess={(res) => {
                    success?.(`Import complete! Executed ${res.executedCount.toLocaleString()} SQL statements.`);
                }}
            />
        </div>
    );
};




