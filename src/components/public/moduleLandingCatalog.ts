export type ModuleSlug = 'finance' | 'transport' | 'library' | 'inventory' | 'academics' | 'attendance';

export interface ModuleLandingData {
    slug: ModuleSlug;
    name: string;
    shortName: string;
    directUrl: string;
    subdomain: string;
    badge: string;
    tagline: string;
    heroHeadline: string;
    heroHighlight: string;
    heroDescription: string;
    accentColor: 'indigo' | 'amber' | 'emerald' | 'sky' | 'violet' | 'rose';
    accentHex: string;
    stats: { value: string; label: string }[];
    painPoints: { problem: string; solution: string }[];
    features: { title: string; desc: string; tag: string }[];
    workflowSteps: { step: string; title: string; desc: string }[];
    roleBenefits: { role: string; points: string[] }[];
    faqs: { q: string; a: string }[];
    demoMessage: string;
    registerModuleId: string;
}

export const MODULE_LANDING_CATALOG: Record<ModuleSlug, ModuleLandingData> = {
    finance: {
        slug: 'finance',
        name: 'Finance, M-Pesa & CPA Accounting',
        shortName: 'Finance & Billing',
        directUrl: '/finance',
        subdomain: 'finance.eduai.co.ke',
        badge: 'Autonomous School Finance OS',
        tagline: 'Automated Fee Billing, M-Pesa Auto-Reconciliation & AI Voucher Scanning',
        heroHeadline: 'Zero-Error School Finance,',
        heroHighlight: 'Reconciled in Real Time.',
        heroDescription:
            'Automate term fee structures, Safaricom M-Pesa & bank feeds, AI-scanned payment vouchers, Kenyan official rubber-stamped receipts, and Ministry/CPA-ready financial year reports — all in one clean workspace.',
        accentColor: 'indigo',
        accentHex: '#4f46e5',
        stats: [
            { value: '100%', label: 'M-Pesa & Bank Auto-Match' },
            { value: '38%', label: 'Faster Term Fee Collection' },
            { value: '< 5 sec', label: 'AI Voucher Scan to Draft' },
            { value: 'CPA Ready', label: 'Trial Balance & FY Statements' },
        ],
        painPoints: [
            {
                problem: 'Hours lost manually typing bank slips, M-Pesa codes, and paper payment vouchers',
                solution: 'Live M-Pesa/Bank feed reconciliation plus AI Photo-to-Excel Payment Voucher scanning with audit photo attachment.',
            },
            {
                problem: 'Parents disputing balances or requesting updated fee statements every week',
                solution: 'Instant official stamped PDF statements with live running balances and automated SMS payment receipts.',
            },
            {
                problem: 'Stressful end-of-year Ministry & CPA audits with mismatched vote heads',
                solution: 'Double-entry General Ledger, Trial Balance, Vote Head realization reports, and locked Financial Year roll-forwards.',
            },
        ],
        features: [
            {
                title: 'M-Pesa Paybill, STK Push & Bank Feeds',
                desc: 'Automatically matches incoming parent payments to the right student admission number and apportions fees across Vote Heads.',
                tag: 'Live Sync',
            },
            {
                title: 'AI Payment Voucher Scanner & Draft Grid',
                desc: 'Snap photos of paper payment vouchers — AI extracts date, PV #, payee, vote head, and amounts into an editable Excel-style verification sheet.',
                tag: 'AI Vision',
            },
            {
                title: 'Kenyan Official Dater Stamp & Receipts',
                desc: 'Generate authentic circular or oval institutional rubber stamps on every receipt, invoice, and student fee statement.',
                tag: 'Official PDF',
            },
            {
                title: 'Automated Term Billing & Fee Structures',
                desc: 'Set Day Scholar and Boarder fee structures per grade and bill the entire school in one click with zero duplicates.',
                tag: '1-Click Billing',
            },
            {
                title: 'Financial Year Reports & CPA Ledger',
                desc: 'Income & Expenditure, Cash Flow, Balance Sheet, Vote Head Analysis, and Financial Year Lock controls built for auditors.',
                tag: 'Audit Ready',
            },
            {
                title: 'Pocket Money & Bursary Management',
                desc: 'Track student pocket money wallets, NG-CDF / County bursaries, and promissory fee commitments effortlessly.',
                tag: 'Complete Suite',
            },
        ],
        workflowSteps: [
            { step: '01', title: 'Set Fee Structure & Bill', desc: 'Configure Day/Boarder vote heads and generate term invoices for every class in seconds.' },
            { step: '02', title: 'Auto-Match Payments', desc: 'M-Pesa & bank payments post automatically, issue stamped receipts, and SMS parents instantly.' },
            { step: '03', title: 'Scan & Post Expenses', desc: 'Snap paper payment vouchers into the AI draft sheet, verify vote heads, and post with photo proof.' },
            { step: '04', title: 'Export Audit Reports', desc: 'Download Trial Balance, Fee Collection by Class, and Financial Year statements anytime.' },
        ],
        roleBenefits: [
            {
                role: 'School Bursar / Accountant',
                points: ['Eliminate manual receipt writing', 'Batch-scan payment vouchers with AI', 'Instant daily & termly reconciliation'],
            },
            {
                role: 'Principal / Board of Management',
                points: ['Real-time collection % by class', 'Vote head budget vs. actual alerts', 'Closed Financial Year audit lock'],
            },
            {
                role: 'Parents & Guardians',
                points: ['Pay easily via M-Pesa Paybill/STK', 'Instant SMS confirmation & balance', 'Download official stamped statements'],
            },
        ],
        faqs: [
            {
                q: 'Does it work with our existing school M-Pesa Paybill and bank accounts?',
                a: 'Yes. EduAI integrates with Safaricom M-Pesa (C2B & STK Push), KCB, Co-op Bank, Equity, and NCBA, plus supports Excel/CSV bank statement auto-matching.',
            },
            {
                q: 'Can we separate Day Scholar and Boarder fee structures?',
                a: 'Yes. You can configure distinct fee structures by grade, residence status (Day vs. Boarder), and optional modules like Transport or Remedial.',
            },
            {
                q: 'Can we customize our official school stamp and letterhead?',
                a: 'Yes. Finance Branding includes a full Official Stamp Customizer (circle/oval rubber dater stamp or uploaded transparent PNG) plus letterhead and footer setup.',
            },
        ],
        demoMessage: 'Interested in the School Finance, M-Pesa Auto-Reconciliation & AI Voucher Scanner module.',
        registerModuleId: 'finance',
    },

    library: {
        slug: 'library',
        name: 'Smart Library & Barcode Resource OS',
        shortName: 'Library Management',
        directUrl: '/library',
        subdomain: 'library.eduai.co.ke',
        badge: 'Digital School Library OS',
        tagline: 'Barcode Book Circulation, Textbook Tracking & Automated Overdue Alerts',
        heroHeadline: 'Every Textbook & Book Tracked',
        heroHighlight: 'Down to the Barcode.',
        heroDescription:
            'Eliminate lost school textbooks and manual ledger books. Issue and return books in 2 seconds with barcode scanning, track class textbook sets, calculate overdue fines automatically, and clear graduating students in one click.',
        accentColor: 'emerald',
        accentHex: '#059669',
        stats: [
            { value: '2 sec', label: 'Barcode Issue / Return' },
            { value: '94%', label: 'Drop in Lost Textbooks' },
            { value: 'Auto SMS', label: 'Overdue Parent Reminders' },
            { value: '1-Click', label: 'End-of-Term Clearance' },
        ],
        painPoints: [
            {
                problem: 'Hundreds of textbooks go missing every term with no clear record of who holds them',
                solution: 'Every copy gets a unique accession/barcode ID linked directly to the student’s admission number.',
            },
            {
                problem: 'Long queues at the library desk during book issue and end-of-term return week',
                solution: 'Fast barcode & bulk class-set issuance cuts check-out time from minutes to 2 seconds per student.',
            },
            {
                problem: 'Students graduating or transferring with unreturned library books',
                solution: 'Automatic Library Clearance check flags unreturned books and syncs replacement fines directly to Finance.',
            },
        ],
        features: [
            {
                title: 'ISBN & Barcode Book Cataloging',
                desc: 'Catalog textbooks, set books, storybooks, and digital resources with automatic barcode label printing.',
                tag: 'Barcode Ready',
            },
            {
                title: '2-Second Issue, Return & Renewal',
                desc: 'Scan student ID and book barcode to issue or return instantly — works with USB scanners or phone cameras.',
                tag: 'Fast Desk',
            },
            {
                title: 'Automated Overdue & Fine Alerts',
                desc: 'Automatically calculates late/lost book fines and sends polite SMS reminders to students and parents.',
                tag: 'Auto SMS',
            },
            {
                title: 'Class Textbook Bulk Issuance',
                desc: 'Issue an entire Form/Grade set of KICD textbooks in one batch and track returns by stream.',
                tag: 'KICD Sets',
            },
            {
                title: 'Student Library Statements & Clearance',
                desc: 'Print official stamped Library Member Statements and verify zero pending books before exam/leaving clearance.',
                tag: 'Clearance',
            },
            {
                title: 'Stock-Taking & Damage Audit',
                desc: 'Run end-of-year inventory counts, log torn/lost copies, and generate replacement procurement lists.',
                tag: 'Audit Log',
            },
        ],
        workflowSteps: [
            { step: '01', title: 'Catalog & Print Barcodes', desc: 'Import your book register via Excel or ISBN and print barcode stickers for every copy.' },
            { step: '02', title: 'Scan to Issue', desc: 'Scan student Adm No. and book barcode to record lending with automatic due date.' },
            { step: '03', title: 'Auto-Track Overdues', desc: 'System highlights overdue books by class and notifies parents automatically.' },
            { step: '04', title: 'Instant Clearance', desc: 'Generate stamped clearance reports and sync lost-book replacement charges to Finance.' },
        ],
        roleBenefits: [
            {
                role: 'School Librarian',
                points: ['Zero paper register flipping', 'Instant search by title, author, or ISBN', 'One-click overdue list per class'],
            },
            {
                role: 'Principal & Finance',
                points: ['Full visibility of textbook asset value', 'Recover lost book costs automatically', 'Accurate reorder quantities'],
            },
            {
                role: 'Teachers & Students',
                points: ['Reserve popular set books easily', 'Clear record of borrowed textbooks', 'Faster end-of-term clearance'],
            },
        ],
        faqs: [
            {
                q: 'Do we need expensive barcode scanners to use the Library module?',
                a: 'No! Any standard affordable USB barcode scanner works out of the box, and you can also search by admission number or scan using a phone camera.',
            },
            {
                q: 'Can we import our existing Excel book list?',
                a: 'Yes. Upload your existing Excel catalog and EduAI automatically creates book titles, stock copies, and printable barcode labels.',
            },
        ],
        demoMessage: 'Interested in the Smart Library & Barcode Book Management module.',
        registerModuleId: 'library',
    },

    inventory: {
        slug: 'inventory',
        name: 'Stores, Inventory & LPO Procurement',
        shortName: 'Inventory & Stores',
        directUrl: '/inventory',
        subdomain: 'inventory.eduai.co.ke',
        badge: 'Zero-Leakage School Stores OS',
        tagline: 'Kitchen Foodstuff Tracking, Digital LPOs, Supplier Management & Stock Audits',
        heroHeadline: 'Stop Store Leakage with',
        heroHighlight: 'Real-Time Stock Control.',
        heroDescription:
            'Track every bag of maize, ream of paper, lab chemical, and uniform item from Supplier LPO to Goods Received Note (GRN) to daily department issuance — with automatic low-stock alerts and full audit trails.',
        accentColor: 'amber',
        accentHex: '#d97706',
        stats: [
            { value: '100%', label: 'GRN-to-Issue Traceability' },
            { value: 'Real-Time', label: 'Kitchen & Store Stock Levels' },
            { value: 'Stamped', label: 'Official LPO & Issue Notes' },
            { value: 'Auto Alert', label: 'Low-Stock Reorder Triggers' },
        ],
        painPoints: [
            {
                problem: 'Unexplained foodstuff and stationery depletion between bulk deliveries and term end',
                solution: 'Every issue out of stores requires a logged digital requisition linked to a department and custodian.',
            },
            {
                problem: 'Surprise stock-outs of essentials like printing paper, chalk, or kitchen supplies',
                solution: 'Configurable minimum reorder thresholds trigger instant alerts before items run dry.',
            },
            {
                problem: 'Disconnected paper LPOs, supplier invoices, and finance payments',
                solution: 'Generate official stamped LPOs, receive stock via GRN, and link supplier bills directly to Finance Expenses.',
            },
        ],
        features: [
            {
                title: 'Digital Requisitions & Approvals',
                desc: 'HODs, Cateress, and Lab Technicians submit item requests online for Principal/Bursar approval before store release.',
                tag: 'Workflow',
            },
            {
                title: 'Official Stamped LPO Generator',
                desc: 'Create and print professional Local Purchase Orders with your school letterhead and official store stamp.',
                tag: 'Procurement',
            },
            {
                title: 'Kitchen, Boarding & Lab Sub-Stores',
                desc: 'Manage separate inventories for Kitchen foodstuff, Stationery, Science Labs, Maintenance, and Uniforms.',
                tag: 'Multi-Store',
            },
            {
                title: 'Low-Stock & Expiry Alerts',
                desc: 'Automatic visual and notification alerts when stock drops below minimum levels or perishable items approach expiry.',
                tag: 'Smart Alerts',
            },
            {
                title: 'Supplier Directory & Price History',
                desc: 'Compare vendor quotes, track delivery history, and spot sudden supplier price spikes.',
                tag: 'Vendor Control',
            },
            {
                title: 'Bin Cards & Audit Valuation',
                desc: 'Instant digital Bin Cards showing Opening Stock, Receipts, Issues, and Closing Valuation for every SKU.',
                tag: 'Audit Ready',
            },
        ],
        workflowSteps: [
            { step: '01', title: 'Raise Requisition / LPO', desc: 'Department requests items and generates an approved, stamped LPO for the supplier.' },
            { step: '02', title: 'Receive Stock (GRN)', desc: 'Storekeeper logs delivered quantities; stock balances update immediately.' },
            { step: '03', title: 'Controlled Issuance', desc: 'Issue daily kitchen rations or stationery against approved department requests.' },
            { step: '04', title: 'Audit & Reconcile', desc: 'Export Bin Cards, stock movement history, and supplier balances for BOM/Ministry audits.' },
        ],
        roleBenefits: [
            {
                role: 'Storekeeper / Cateress',
                points: ['Instant stock balance lookup', 'Fast daily kitchen issue logs', 'No manual bin card arithmetic'],
            },
            {
                role: 'Principal & Procurement',
                points: ['Approve LPOs from anywhere', 'Compare historical supplier pricing', 'Detect unusual consumption spikes'],
            },
            {
                role: 'Finance & Auditors',
                points: ['Match LPO → GRN → Supplier Invoice', 'Accurate closing inventory valuation', 'Tamper-proof movement trail'],
            },
        ],
        faqs: [
            {
                q: 'Can we track school kitchen rations separately from stationery and lab supplies?',
                a: 'Yes. You can categorize items by store/department (Kitchen, Academic Stationery, Science Lab, Maintenance, Uniforms) with tailored units like kg, bags, litres, or reams.',
            },
            {
                q: 'Does it print official Local Purchase Orders (LPOs)?',
                a: 'Yes. Every LPO prints cleanly on your school letterhead with your official rubber stamp and authorization lines.',
            },
        ],
        demoMessage: 'Interested in the Inventory, School Stores & LPO Procurement module.',
        registerModuleId: 'inventory',
    },

    academics: {
        slug: 'academics',
        name: 'AI Timetables, CBC & Exam Analytics',
        shortName: 'Academics & Exams',
        directUrl: '/academics',
        subdomain: 'academics.eduai.co.ke',
        badge: 'Flagship Academic Engine',
        tagline: 'Zero-Conflict AI Timetabling, CBC Strands, Exam Broadsheets & Instant Report Cards',
        heroHeadline: 'Timetables in 5 Seconds.',
        heroHighlight: 'Report Cards in 1 Click.',
        heroDescription:
            'Built for Kenyan CBC Primary/Junior Secondary, 8-4-4 High Schools, and TVET Colleges. Generate clash-free master timetables automatically, capture marks from teachers’ phones, and produce ranked broadsheets and SMS result slips instantly.',
        accentColor: 'violet',
        accentHex: '#7c3aed',
        stats: [
            { value: '< 5 sec', label: 'AI Timetable Generation' },
            { value: 'CBC + 8-4-4', label: 'Dual Curriculum Native' },
            { value: '1-Click', label: 'Bulk PDF Report Cards' },
            { value: 'Auto SMS', label: 'Parent Result Slips' },
        ],
        painPoints: [
            {
                problem: 'Spending 2–3 weeks every term manually juggling teacher clashes on a whiteboard',
                solution: 'AI Timetable Engine schedules 2,000+ lessons in seconds with zero teacher, room, or stream conflicts.',
            },
            {
                problem: 'Teachers spending late nights manually averaging marks, grading, and ranking streams',
                solution: 'Teachers enter scores once; EduAI computes totals, mean grades, CBC rubrics, stream/class rank, and subject analysis automatically.',
            },
            {
                problem: 'Slow, costly printing and delayed delivery of end-of-term academic reports',
                solution: 'Generate bulk branded PDF report cards with Principal/Class Teacher remarks and send instant SMS/portal result slips to parents.',
            },
        ],
        features: [
            {
                title: 'Zero-Conflict AI Master Timetable',
                desc: 'Automatically balances teacher workloads, double science lessons, lab rooms, and remedial timetables with zero clashes.',
                tag: 'AI Engine',
            },
            {
                title: 'CBC & 8-4-4 Assessment Suite',
                desc: 'Supports EE/ME/AE/BE CBC rubric descriptors, formative strands, and KCSE grading scales seamlessly.',
                tag: 'KICD Aligned',
            },
            {
                title: 'Automatic Broadsheets & Merit Lists',
                desc: 'Instant class/stream broadsheets, subject mean scores, Most Improved student lists, and value-added analytics.',
                tag: 'Analytics',
            },
            {
                title: 'Branded PDF Report Cards & Transcripts',
                desc: 'Includes school logo, student photo, trend graphs, auto-generated remarks, and official Principal stamp.',
                tag: 'Bulk PDF',
            },
            {
                title: 'Remedial Lessons & Teacher Payouts',
                desc: 'Schedule remedial classes, track attendance/prefect confirmation, and compute teacher remedial payouts automatically.',
                tag: 'Remedials',
            },
            {
                title: 'Student Enrollment & Promotion Wizard',
                desc: 'Compact 4-step enrollment, Excel bulk import (with Boarder/Day Scholar tracking), and end-of-year class promotion.',
                tag: 'Registry',
            },
        ],
        workflowSteps: [
            { step: '01', title: 'Allocate Subjects & Teachers', desc: 'Assign teachers to classes and subjects once; update effortlessly each term.' },
            { step: '02', title: 'Generate AI Timetable', desc: 'Run the conflict-free solver and print Class, Teacher, and Master timetables.' },
            { step: '03', title: 'Enter Marks Online', desc: 'Teachers key in exam or CBC scores from phone or laptop with live progress tracking.' },
            { step: '04', title: 'Publish Reports & SMS', desc: 'Download ranked broadsheets, bulk PDF report cards, and dispatch parent SMS summaries.' },
        ],
        roleBenefits: [
            {
                role: 'Director of Studies (DOS)',
                points: ['Timetables ready in minutes, not weeks', 'Track mark-entry completion per teacher', 'Instant subject mean comparisons'],
            },
            {
                role: 'Subject & Class Teachers',
                points: ['Enter marks from any device', 'Zero manual grading or ranking math', 'Instant personal teaching timetable'],
            },
            {
                role: 'Parents & Students',
                points: ['Receive official SMS result slips', 'Track term-by-term progress trends', 'Clear CBC competency feedback'],
            },
        ],
        faqs: [
            {
                q: 'Does it support both CBC (Grade 1–9) and 8-4-4 (Form 1–4) in the same school?',
                a: 'Yes. Each grade/level can use its own grading system (CBC rubric levels or 8-4-4 points/grades) under one unified school account.',
            },
            {
                q: 'Can we import our existing student list from Excel?',
                a: 'Yes. Our smart Excel importer handles student details, parent contacts, and Day Scholar / Boarder status with progress tracking and summary reports.',
            },
        ],
        demoMessage: 'Interested in the Academics, AI Timetabling, CBC & Exam Management module.',
        registerModuleId: 'academics',
    },

    attendance: {
        slug: 'attendance',
        name: 'Biometrics, Attendance & Gate Security',
        shortName: 'Biometrics & Security',
        directUrl: '/attendance',
        subdomain: 'attendance.eduai.co.ke',
        badge: 'Smart Campus Safety OS',
        tagline: 'Face & Fingerprint Biometrics, Instant Parent Arrival SMS & Digital Gate Passes',
        heroHeadline: 'Know Who Is on Campus',
        heroHighlight: 'Every Single Second.',
        heroDescription:
            'Connect Dahua/ZKTeco biometric terminals or tablet check-ins directly to EduAI. Automate student roll-call, send instant parent SMS when learners arrive or depart, track staff clock-in for payroll, and secure your school gate with digital visitor passes.',
        accentColor: 'sky',
        accentHex: '#0284c7',
        stats: [
            { value: '< 1 sec', label: 'Biometric Face / Finger Scan' },
            { value: 'Instant', label: 'Parent Arrival/Exit SMS' },
            { value: 'Auto Sync', label: 'Staff Attendance → Payroll' },
            { value: 'QR Pass', label: 'Digital Gate & Leave-Out' },
        ],
        painPoints: [
            {
                problem: 'Paper attendance registers don’t alert parents when a student misses school or arrives late',
                solution: 'Biometric or digital class roll-call automatically sends real-time arrival, late, or absent SMS alerts to parents.',
            },
            {
                problem: 'Staff lateness and manual sign-in books that are easy to backdate',
                solution: 'Tamper-proof biometric clock-in logs exact arrival/departure times and feeds straight into HR & Payroll.',
            },
            {
                problem: 'Unverified visitors and handwritten leave-out chits at the school gate',
                solution: 'Digital Security Kiosk logs visitor IDs, vehicle plates, and QR-verified student leave-out passes.',
            },
        ],
        features: [
            {
                title: 'Dahua & ZKTeco Biometric Integration',
                desc: 'Direct cloud webhook sync from face-recognition and fingerprint terminals with zero manual USB downloads.',
                tag: 'Hardware IoT',
            },
            {
                title: 'Real-Time Parent Arrival & Absent SMS',
                desc: 'Parents immediately receive an SMS confirming the exact time their child checked in or left campus.',
                tag: 'Parent Peace',
            },
            {
                title: 'Digital Class Roll-Call & Boarding Count',
                desc: 'Class teachers and matrons mark morning, lesson, and evening prep/dorm attendance in seconds.',
                tag: 'Daily Roll',
            },
            {
                title: 'Staff Clock-In & Punctuality Reports',
                desc: 'Live dashboard of present, late, and on-leave staff with automated monthly attendance summaries.',
                tag: 'HR Sync',
            },
            {
                title: 'QR Leave-Out & Exeat Passes',
                desc: 'Issue approved digital leave-out slips that gate guards scan to verify authorization before release.',
                tag: 'Gate Control',
            },
            {
                title: 'Visitor & Vehicle Security Kiosk',
                desc: 'Log every visitor, host office, ID number, and check-out time in a searchable digital security logbook.',
                tag: 'Campus Safety',
            },
        ],
        workflowSteps: [
            { step: '01', title: 'Enroll Biometrics / IDs', desc: 'Link student and staff profiles to face/fingerprint terminals or QR ID cards.' },
            { step: '02', title: 'Scan at Gate or Class', desc: 'Learners and staff check in under 1 second with live cloud sync.' },
            { step: '03', title: 'Instant Parent & Admin Alerts', desc: 'Parents get arrival SMS; Principals see live attendance percentages by class.' },
            { step: '04', title: 'Monthly & Termly Audits', desc: 'Export punctuality reports, absenteeism flags, and staff attendance sheets.' },
        ],
        roleBenefits: [
            {
                role: 'Principal & Deputy',
                points: ['Live headcount of students & staff', 'Spot chronic absenteeism early', 'Verified student leave-out security'],
            },
            {
                role: 'Gate Security & Matrons',
                points: ['Fast visitor & vehicle check-in', 'Instant QR verification on leave-outs', 'Digital night/dorm roll-call'],
            },
            {
                role: 'Parents & Guardians',
                points: ['Real-time SMS on gate arrival & exit', 'Verified safety during school outings', 'Transparent attendance history'],
            },
        ],
        faqs: [
            {
                q: 'Which biometric devices are supported?',
                a: 'EduAI integrates natively with Dahua and ZKTeco face/fingerprint terminals over cloud webhooks, and also works without hardware via phone/tablet digital roll-call.',
            },
            {
                q: 'Can we control which parents receive arrival/departure SMS?',
                a: 'Yes. You can enable instant SMS for Day Scholars, Boarders on opening/closing days, or specific classes.',
            },
        ],
        demoMessage: 'Interested in the Biometrics, Attendance & Campus Gate Security module.',
        registerModuleId: 'attendance',
    },

    transport: {
        slug: 'transport',
        name: 'Education Transport & Fleet OS',
        shortName: 'School Transport',
        directUrl: '/transport',
        subdomain: 'transport.eduai.co.ke',
        badge: 'Dedicated Fleet & Bus OS',
        tagline: 'Live Bus Telemetry, Parent OTP Self-Enrollment & Automated Transport Fee Billing',
        heroHeadline: 'Safer School Buses,',
        heroHighlight: 'Zero Manual Transport Lists.',
        heroDescription:
            'Give parents a 1-tap OTP self-enrollment portal, assign pickup zones and morning/evening routes automatically, track buses live, and bill transport fees with M-Pesa reconciliation.',
        accentColor: 'amber',
        accentHex: '#f59e0b',
        stats: [
            { value: 'Live GPS', label: 'Bus Route Telemetry' },
            { value: 'OTP Auto-Fill', label: 'Parent Self-Enrollment' },
            { value: 'Zone Billing', label: 'Automated Bus Invoicing' },
            { value: '100%', label: 'Student Boarding Manifests' },
        ],
        painPoints: [],
        features: [],
        workflowSteps: [],
        roleBenefits: [],
        faqs: [],
        demoMessage: 'Interested in the Education Transport Module (Live GPS, Parent OTP Enrollment, Bus Routes & Fee Billing).',
        registerModuleId: 'transport',
    },
};

export const SHOWCASE_MODULES_ORDER: ModuleSlug[] = [
    'finance',
    'transport',
    'academics',
    'library',
    'inventory',
    'attendance',
];

export const resolveModuleSlugFromLocation = (): ModuleSlug | null => {
    if (typeof window === 'undefined') return null;
    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const viewParam = (new URLSearchParams(window.location.search).get('view') || '').toLowerCase();

    const slugs: ModuleSlug[] = ['finance', 'library', 'inventory', 'academics', 'attendance'];
    for (const slug of slugs) {
        if (
            host === `${slug}.eduai.co.ke` ||
            host.startsWith(`${slug}.`) ||
            path === `/${slug}` ||
            path === `/module/${slug}` ||
            viewParam === `module-${slug}` ||
            viewParam === slug
        ) {
            return slug;
        }
    }
    return null;
};
