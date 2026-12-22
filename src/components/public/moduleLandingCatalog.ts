export type ModuleSlug =
    | 'finance'
    | 'transport'
    | 'academics'
    | 'library'
    | 'inventory'
    | 'attendance'
    | 'hr_payroll'
    | 'parent_portal'
    | 'alumni'
    | 'ds'
    | 'his'
    | 'property'
    | 'retail'
    | 'coop'
    | 'fuel'
    | 'autoservice'
    | 'showroom'
    | 'legal'
    | 'civil'
    | 'logistics'
    | 'tourism'
    | 'community'
    | 'campaign'
    | 'event_photos';

export interface ModuleHeroFeedItem {
    label: string;
    title: string;
    sub: string;
    status: string;
}

export interface ModuleLandingData {
    slug: ModuleSlug;
    category: 'Education' | 'Enterprise';
    name: string;
    shortName: string;
    directUrl: string;
    aliases: string[];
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
    heroFeedTitle?: string;
    heroFeedBadge?: string;
    heroFeed?: ModuleHeroFeedItem[];
    demoMessage: string;
    registerModuleId: string;
}

export const MODULE_LANDING_CATALOG: Record<ModuleSlug, ModuleLandingData> = {
    // ═══════════════════════════════════════════════════════════════════════
    // EDUCATION SUITE (10 MODULES)
    // ═══════════════════════════════════════════════════════════════════════
    finance: {
        slug: 'finance',
        category: 'Education',
        name: 'Finance, M-Pesa & CPA Accounting',
        shortName: 'Finance & Billing',
        directUrl: '/finance',
        aliases: ['finance', 'billing', 'fees'],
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
            { title: 'M-Pesa Paybill, STK Push & Bank Feeds', desc: 'Automatically matches incoming parent payments to the right student admission number and apportions fees across Vote Heads.', tag: 'Live Sync' },
            { title: 'AI Payment Voucher Scanner & Draft Grid', desc: 'Snap photos of paper payment vouchers — AI extracts date, PV #, payee, vote head, and amounts into an editable Excel-style verification sheet.', tag: 'AI Vision' },
            { title: 'Kenyan Official Dater Stamp & Receipts', desc: 'Generate authentic circular or oval institutional rubber stamps on every receipt, invoice, and student fee statement.', tag: 'Official PDF' },
            { title: 'Automated Term Billing & Fee Structures', desc: 'Set Day Scholar and Boarder fee structures per grade and bill the entire school in one click with zero duplicates.', tag: '1-Click Billing' },
            { title: 'Financial Year Reports & CPA Ledger', desc: 'Income & Expenditure, Cash Flow, Balance Sheet, Vote Head Analysis, and Financial Year Lock controls built for auditors.', tag: 'Audit Ready' },
            { title: 'Pocket Money & Bursary Management', desc: 'Track student pocket money wallets, NG-CDF / County bursaries, and promissory fee commitments effortlessly.', tag: 'Complete Suite' },
        ],
        workflowSteps: [
            { step: '01', title: 'Set Fee Structure & Bill', desc: 'Configure Day/Boarder vote heads and generate term invoices for every class in seconds.' },
            { step: '02', title: 'Auto-Match Payments', desc: 'M-Pesa & bank payments post automatically, issue stamped receipts, and SMS parents instantly.' },
            { step: '03', title: 'Scan & Post Expenses', desc: 'Snap paper payment vouchers into the AI draft sheet, verify vote heads, and post with photo proof.' },
            { step: '04', title: 'Export Audit Reports', desc: 'Download Trial Balance, Fee Collection by Class, and Financial Year statements anytime.' },
        ],
        roleBenefits: [
            { role: 'School Bursar / Accountant', points: ['Eliminate manual receipt writing', 'Batch-scan payment vouchers with AI', 'Instant daily & termly reconciliation'] },
            { role: 'Principal / Board of Management', points: ['Real-time collection % by class', 'Vote head budget vs. actual alerts', 'Closed Financial Year audit lock'] },
            { role: 'Parents & Guardians', points: ['Pay easily via M-Pesa Paybill/STK', 'Instant SMS confirmation & balance', 'Download official stamped statements'] },
        ],
        faqs: [
            { q: 'Does it work with our existing school M-Pesa Paybill and bank accounts?', a: 'Yes. EduAI integrates with Safaricom M-Pesa (C2B & STK Push), KCB, Co-op Bank, Equity, and NCBA, plus supports Excel/CSV bank statement auto-matching.' },
            { q: 'Can we separate Day Scholar and Boarder fee structures?', a: 'Yes. You can configure distinct fee structures by grade, residence status (Day vs. Boarder), and optional modules like Transport or Remedial.' },
        ],
        demoMessage: 'Interested in the School Finance, M-Pesa Auto-Reconciliation & AI Voucher Scanner module.',
        registerModuleId: 'finance',
    },

    transport: {
        slug: 'transport',
        category: 'Education',
        name: 'Education Transport & Fleet OS',
        shortName: 'School Transport',
        directUrl: '/transport',
        aliases: ['transport', 'school-transport', 'bus'],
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

    academics: {
        slug: 'academics',
        category: 'Education',
        name: 'AI Timetables, CBC & Exam Analytics',
        shortName: 'Academics & Exams',
        directUrl: '/academics',
        aliases: ['academics', 'edu', 'exams', 'timetable'],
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
            { problem: 'Spending 2–3 weeks every term manually juggling teacher clashes on a whiteboard', solution: 'AI Timetable Engine schedules 2,000+ lessons in seconds with zero teacher, room, or stream conflicts.' },
            { problem: 'Teachers spending late nights manually averaging marks, grading, and ranking streams', solution: 'Teachers enter scores once; EduAI computes totals, mean grades, CBC rubrics, stream/class rank, and subject analysis automatically.' },
            { problem: 'Slow, costly printing and delayed delivery of end-of-term academic reports', solution: 'Generate bulk branded PDF report cards with Principal/Class Teacher remarks and send instant SMS/portal result slips to parents.' },
        ],
        features: [
            { title: 'Zero-Conflict AI Master Timetable', desc: 'Automatically balances teacher workloads, double science lessons, lab rooms, and remedial timetables with zero clashes.', tag: 'AI Engine' },
            { title: 'CBC & 8-4-4 Assessment Suite', desc: 'Supports EE/ME/AE/BE CBC rubric descriptors, formative strands, and KCSE grading scales seamlessly.', tag: 'KICD Aligned' },
            { title: 'Automatic Broadsheets & Merit Lists', desc: 'Instant class/stream broadsheets, subject mean scores, Most Improved student lists, and value-added analytics.', tag: 'Analytics' },
            { title: 'Branded PDF Report Cards & Transcripts', desc: 'Includes school logo, student photo, trend graphs, auto-generated remarks, and official Principal stamp.', tag: 'Bulk PDF' },
            { title: 'Remedial Lessons & Teacher Payouts', desc: 'Schedule remedial classes, track attendance/prefect confirmation, and compute teacher remedial payouts automatically.', tag: 'Remedials' },
            { title: 'Student Enrollment & Promotion Wizard', desc: 'Compact 4-step enrollment, Excel bulk import (with Boarder/Day Scholar tracking), and end-of-year class promotion.', tag: 'Registry' },
        ],
        workflowSteps: [
            { step: '01', title: 'Allocate Subjects & Teachers', desc: 'Assign teachers to classes and subjects once; update effortlessly each term.' },
            { step: '02', title: 'Generate AI Timetable', desc: 'Run the conflict-free solver and print Class, Teacher, and Master timetables.' },
            { step: '03', title: 'Enter Marks Online', desc: 'Teachers key in exam or CBC scores from phone or laptop with live progress tracking.' },
            { step: '04', title: 'Publish Reports & SMS', desc: 'Download ranked broadsheets, bulk PDF report cards, and dispatch parent SMS summaries.' },
        ],
        roleBenefits: [
            { role: 'Director of Studies (DOS)', points: ['Timetables ready in minutes, not weeks', 'Track mark-entry completion per teacher', 'Instant subject mean comparisons'] },
            { role: 'Subject & Class Teachers', points: ['Enter marks from any device', 'Zero manual grading or ranking math', 'Instant personal teaching timetable'] },
            { role: 'Parents & Students', points: ['Receive official SMS result slips', 'Track term-by-term progress trends', 'Clear CBC competency feedback'] },
        ],
        faqs: [
            { q: 'Does it support both CBC (Grade 1–9) and 8-4-4 (Form 1–4) in the same school?', a: 'Yes. Each grade/level can use its own grading system (CBC rubric levels or 8-4-4 points/grades) under one unified school account.' },
            { q: 'Can we import our existing student list from Excel?', a: 'Yes. Our smart Excel importer handles student details, parent contacts, and Day Scholar / Boarder status with progress tracking and summary reports.' },
        ],
        demoMessage: 'Interested in the Academics, AI Timetabling, CBC & Exam Management module.',
        registerModuleId: 'edu',
    },

    library: {
        slug: 'library',
        category: 'Education',
        name: 'Smart Library & Barcode Resource OS',
        shortName: 'Library Management',
        directUrl: '/library',
        aliases: ['library', 'books'],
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
            { problem: 'Hundreds of textbooks go missing every term with no clear record of who holds them', solution: 'Every copy gets a unique accession/barcode ID linked directly to the student’s admission number.' },
            { problem: 'Long queues at the library desk during book issue and end-of-term return week', solution: 'Fast barcode & bulk class-set issuance cuts check-out time from minutes to 2 seconds per student.' },
            { problem: 'Students graduating or transferring with unreturned library books', solution: 'Automatic Library Clearance check flags unreturned books and syncs replacement fines directly to Finance.' },
        ],
        features: [
            { title: 'ISBN & Barcode Book Cataloging', desc: 'Catalog textbooks, set books, storybooks, and digital resources with automatic barcode label printing.', tag: 'Barcode Ready' },
            { title: '2-Second Issue, Return & Renewal', desc: 'Scan student ID and book barcode to issue or return instantly — works with USB scanners or phone cameras.', tag: 'Fast Desk' },
            { title: 'Automated Overdue & Fine Alerts', desc: 'Automatically calculates late/lost book fines and sends polite SMS reminders to students and parents.', tag: 'Auto SMS' },
            { title: 'Class Textbook Bulk Issuance', desc: 'Issue an entire Form/Grade set of KICD textbooks in one batch and track returns by stream.', tag: 'KICD Sets' },
            { title: 'Student Library Statements & Clearance', desc: 'Print official stamped Library Member Statements and verify zero pending books before exam/leaving clearance.', tag: 'Clearance' },
            { title: 'Stock-Taking & Damage Audit', desc: 'Run end-of-year inventory counts, log torn/lost copies, and generate replacement procurement lists.', tag: 'Audit Log' },
        ],
        workflowSteps: [
            { step: '01', title: 'Catalog & Print Barcodes', desc: 'Import your book register via Excel or ISBN and print barcode stickers for every copy.' },
            { step: '02', title: 'Scan to Issue', desc: 'Scan student Adm No. and book barcode to record lending with automatic due date.' },
            { step: '03', title: 'Auto-Track Overdues', desc: 'System highlights overdue books by class and notifies parents automatically.' },
            { step: '04', title: 'Instant Clearance', desc: 'Generate stamped clearance reports and sync lost-book replacement charges to Finance.' },
        ],
        roleBenefits: [
            { role: 'School Librarian', points: ['Zero paper register flipping', 'Instant search by title, author, or ISBN', 'One-click overdue list per class'] },
            { role: 'Principal & Finance', points: ['Full visibility of textbook asset value', 'Recover lost book costs automatically', 'Accurate reorder quantities'] },
            { role: 'Teachers & Students', points: ['Reserve popular set books easily', 'Clear record of borrowed textbooks', 'Faster end-of-term clearance'] },
        ],
        faqs: [
            { q: 'Do we need expensive barcode scanners to use the Library module?', a: 'No! Any standard affordable USB barcode scanner works out of the box, and you can also search by admission number or scan using a phone camera.' },
            { q: 'Can we import our existing Excel book list?', a: 'Yes. Upload your existing Excel catalog and EduAI automatically creates book titles, stock copies, and printable barcode labels.' },
        ],
        demoMessage: 'Interested in the Smart Library & Barcode Book Management module.',
        registerModuleId: 'library',
    },

    inventory: {
        slug: 'inventory',
        category: 'Education',
        name: 'Stores, Inventory & LPO Procurement',
        shortName: 'Inventory & Stores',
        directUrl: '/inventory',
        aliases: ['inventory', 'stores', 'procurement'],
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
            { problem: 'Unexplained foodstuff and stationery depletion between bulk deliveries and term end', solution: 'Every issue out of stores requires a logged digital requisition linked to a department and custodian.' },
            { problem: 'Surprise stock-outs of essentials like printing paper, chalk, or kitchen supplies', solution: 'Configurable minimum reorder thresholds trigger instant alerts before items run dry.' },
            { problem: 'Disconnected paper LPOs, supplier invoices, and finance payments', solution: 'Generate official stamped LPOs, receive stock via GRN, and link supplier bills directly to Finance Expenses.' },
        ],
        features: [
            { title: 'Digital Requisitions & Approvals', desc: 'HODs, Cateress, and Lab Technicians submit item requests online for Principal/Bursar approval before store release.', tag: 'Workflow' },
            { title: 'Official Stamped LPO Generator', desc: 'Create and print professional Local Purchase Orders with your school letterhead and official store stamp.', tag: 'Procurement' },
            { title: 'Kitchen, Boarding & Lab Sub-Stores', desc: 'Manage separate inventories for Kitchen foodstuff, Stationery, Science Labs, Maintenance, and Uniforms.', tag: 'Multi-Store' },
            { title: 'Low-Stock & Expiry Alerts', desc: 'Automatic visual and notification alerts when stock drops below minimum levels or perishable items approach expiry.', tag: 'Smart Alerts' },
            { title: 'Supplier Directory & Price History', desc: 'Compare vendor quotes, track delivery history, and spot sudden supplier price spikes.', tag: 'Vendor Control' },
            { title: 'Bin Cards & Audit Valuation', desc: 'Instant digital Bin Cards showing Opening Stock, Receipts, Issues, and Closing Valuation for every SKU.', tag: 'Audit Ready' },
        ],
        workflowSteps: [
            { step: '01', title: 'Raise Requisition / LPO', desc: 'Department requests items and generates an approved, stamped LPO for the supplier.' },
            { step: '02', title: 'Receive Stock (GRN)', desc: 'Storekeeper logs delivered quantities; stock balances update immediately.' },
            { step: '03', title: 'Controlled Issuance', desc: 'Issue daily kitchen rations or stationery against approved department requests.' },
            { step: '04', title: 'Audit & Reconcile', desc: 'Export Bin Cards, stock movement history, and supplier balances for BOM/Ministry audits.' },
        ],
        roleBenefits: [
            { role: 'Storekeeper / Cateress', points: ['Instant stock balance lookup', 'Fast daily kitchen issue logs', 'No manual bin card arithmetic'] },
            { role: 'Principal & Procurement', points: ['Approve LPOs from anywhere', 'Compare historical supplier pricing', 'Detect unusual consumption spikes'] },
            { role: 'Finance & Auditors', points: ['Match LPO → GRN → Supplier Invoice', 'Accurate closing inventory valuation', 'Tamper-proof movement trail'] },
        ],
        faqs: [
            { q: 'Can we track school kitchen rations separately from stationery and lab supplies?', a: 'Yes. You can categorize items by store/department (Kitchen, Academic Stationery, Science Lab, Maintenance, Uniforms) with tailored units like kg, bags, litres, or reams.' },
            { q: 'Does it print official Local Purchase Orders (LPOs)?', a: 'Yes. Every LPO prints cleanly on your school letterhead with your official rubber stamp and authorization lines.' },
        ],
        demoMessage: 'Interested in the Inventory, School Stores & LPO Procurement module.',
        registerModuleId: 'inventory',
    },

    attendance: {
        slug: 'attendance',
        category: 'Education',
        name: 'Biometrics, Attendance & Gate Security',
        shortName: 'Biometrics & Security',
        directUrl: '/attendance',
        aliases: ['attendance', 'biometrics', 'security'],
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
            { problem: 'Paper attendance registers don’t alert parents when a student misses school or arrives late', solution: 'Biometric or digital class roll-call automatically sends real-time arrival, late, or absent SMS alerts to parents.' },
            { problem: 'Staff lateness and manual sign-in books that are easy to backdate', solution: 'Tamper-proof biometric clock-in logs exact arrival/departure times and feeds straight into HR & Payroll.' },
            { problem: 'Unverified visitors and handwritten leave-out chits at the school gate', solution: 'Digital Security Kiosk logs visitor IDs, vehicle plates, and QR-verified student leave-out passes.' },
        ],
        features: [
            { title: 'Dahua & ZKTeco Biometric Integration', desc: 'Direct cloud webhook sync from face-recognition and fingerprint terminals with zero manual USB downloads.', tag: 'Hardware IoT' },
            { title: 'Real-Time Parent Arrival & Absent SMS', desc: 'Parents immediately receive an SMS confirming the exact time their child checked in or left campus.', tag: 'Parent Peace' },
            { title: 'Digital Class Roll-Call & Boarding Count', desc: 'Class teachers and matrons mark morning, lesson, and evening prep/dorm attendance in seconds.', tag: 'Daily Roll' },
            { title: 'Staff Clock-In & Punctuality Reports', desc: 'Live dashboard of present, late, and on-leave staff with automated monthly attendance summaries.', tag: 'HR Sync' },
            { title: 'QR Leave-Out & Exeat Passes', desc: 'Issue approved digital leave-out slips that gate guards scan to verify authorization before release.', tag: 'Gate Control' },
            { title: 'Visitor & Vehicle Security Kiosk', desc: 'Log every visitor, host office, ID number, and check-out time in a searchable digital security logbook.', tag: 'Campus Safety' },
        ],
        workflowSteps: [
            { step: '01', title: 'Enroll Biometrics / IDs', desc: 'Link student and staff profiles to face/fingerprint terminals or QR ID cards.' },
            { step: '02', title: 'Scan at Gate or Class', desc: 'Learners and staff check in under 1 second with live cloud sync.' },
            { step: '03', title: 'Instant Parent & Admin Alerts', desc: 'Parents get arrival SMS; Principals see live attendance percentages by class.' },
            { step: '04', title: 'Monthly & Termly Audits', desc: 'Export punctuality reports, absenteeism flags, and staff attendance sheets.' },
        ],
        roleBenefits: [
            { role: 'Principal & Deputy', points: ['Live headcount of students & staff', 'Spot chronic absenteeism early', 'Verified student leave-out security'] },
            { role: 'Gate Security & Matrons', points: ['Fast visitor & vehicle check-in', 'Instant QR verification on leave-outs', 'Digital night/dorm roll-call'] },
            { role: 'Parents & Guardians', points: ['Real-time SMS on gate arrival & exit', 'Verified safety during school outings', 'Transparent attendance history'] },
        ],
        faqs: [
            { q: 'Which biometric devices are supported?', a: 'EduAI integrates natively with Dahua and ZKTeco face/fingerprint terminals over cloud webhooks, and also works without hardware via phone/tablet digital roll-call.' },
            { q: 'Can we control which parents receive arrival/departure SMS?', a: 'Yes. You can enable instant SMS for Day Scholars, Boarders on opening/closing days, or specific classes.' },
        ],
        demoMessage: 'Interested in the Biometrics, Attendance & Campus Gate Security module.',
        registerModuleId: 'attendance',
    },

    hr_payroll: {
        slug: 'hr_payroll',
        category: 'Education',
        name: 'HR & Kenyan Payroll Compliance',
        shortName: 'HR & Payroll',
        directUrl: '/hr-payroll',
        aliases: ['hr-payroll', 'hr_payroll', 'hr', 'payroll'],
        subdomain: 'hr.eduai.co.ke',
        badge: 'KRA & Statutory Compliant',
        tagline: 'Automated Kenyan Payroll (PAYE, SHIF, NSSF, Housing Levy), Leave & Staff Contracts',
        heroHeadline: 'Run Compliant Kenyan Payroll',
        heroHighlight: 'in Under 3 Minutes.',
        heroDescription:
            'Eliminate spreadsheet payroll errors and statutory penalties. Automatically compute PAYE, SHIF, NSSF Tier I & II, Affordable Housing Levy, SACCO deductions, and biometric attendance — then generate branded PDF payslips and bank salary schedules in one click.',
        accentColor: 'indigo',
        accentHex: '#4f46e5',
        stats: [
            { value: '100%', label: 'KRA / SHIF / NSSF Compliant' },
            { value: '1-Click', label: 'Bulk PDF Payslips & P9' },
            { value: 'Auto Sync', label: 'Biometric Clock-In to Pay' },
            { value: 'Bank Ready', label: 'Salary Schedule Export' },
        ],
        painPoints: [
            { problem: 'Recalculating PAYE brackets, SHIF, NSSF, and Housing Levy manually in Excel every month', solution: 'Built-in Kenyan statutory engine calculates every deduction and net pay automatically with zero formula errors.' },
            { problem: 'Tracking staff leave days, BOM contracts, and remedial allowances across scattered files', solution: 'Unified staff directory stores contracts, leave approvals, allowances, and payroll history in one secure record.' },
            { problem: 'Preparing bank payment schedules and individual staff payslips takes days', solution: 'Export bank-ready salary schedules and email/download stamped PDF payslips for all staff in one click.' },
        ],
        features: [
            { title: 'Kenyan Statutory Tax Engine', desc: 'Up-to-date PAYE bands, SHIF, NSSF Tier I & II, Affordable Housing Levy, and personal tax relief built in.', tag: 'KRA Ready' },
            { title: 'One-Click Bulk Payslips & P9 Forms', desc: 'Generate official stamped PDF payslips and annual KRA P9 tax deduction cards for every employee.', tag: 'Payslips' },
            { title: 'Leave & Time-Off Management', desc: 'Staff apply for annual, sick, or compassionate leave online with Principal/HR approval workflows.', tag: 'HR Workflow' },
            { title: 'Biometric Attendance Integration', desc: 'Link Dahua/ZKTeco clock-ins directly to payroll to monitor punctuality and overtime.', tag: 'Live Sync' },
            { title: 'Bank Schedules & Finance Posting', desc: 'Generate bank transfer schedules and post monthly payroll totals straight to Finance Expenses.', tag: 'Finance Sync' },
            { title: 'Employee Directory & Contracts', desc: 'Store TSC/BOM contract terms, KRA PINs, bank details, and appraisal history securely.', tag: 'Staff Vault' },
        ],
        workflowSteps: [
            { step: '01', title: 'Onboard Staff Profiles', desc: 'Import staff list with basic pay, allowances, KRA PIN, NSSF/SHIF, and bank details.' },
            { step: '02', title: 'Review Monthly Inputs', desc: 'Add any bonuses, remedial payouts, advances, or SACCO deductions.' },
            { step: '03', title: 'Run Payroll Engine', desc: 'Verify net pay and statutory totals across all departments in seconds.' },
            { step: '04', title: 'Dispatch Payslips & Bank File', desc: 'Download bank salary schedule, statutory returns, and staff PDF payslips.' },
        ],
        roleBenefits: [
            { role: 'HR & Bursar', points: ['Zero spreadsheet tax errors', 'Instant statutory summary reports', 'Fast monthly payroll closing'] },
            { role: 'Principal / Directors', points: ['Approve payroll runs with full audit log', 'Track department salary budgets', 'Digital leave oversight'] },
            { role: 'Teaching & Support Staff', points: ['Clean branded monthly payslips', 'Transparent deductions & leave balance', 'Instant P9 tax certificates'] },
        ],
        faqs: [
            { q: 'Does it include the latest SHIF and Affordable Housing Levy rates?', a: 'Yes. Statutory rates are configurable and pre-loaded for current Kenyan PAYE, SHIF, NSSF, and Housing Levy rules.' },
            { q: 'Can we run separate payrolls for BOM teachers and support staff?', a: 'Yes. You can group employees by department or contract type and generate consolidated or per-group schedules.' },
        ],
        heroFeedTitle: 'Monthly Payroll Run • Live',
        heroFeedBadge: 'KRA / SHIF Compliant',
        heroFeed: [
            { label: 'STATUTORY', title: 'PAYE, SHIF & NSSF Computed', sub: '48 Staff Members • 0 Discrepancies', status: 'Verified ✓' },
            { label: 'PAYSLIPS', title: '48 Branded PDF Payslips', sub: 'Official School Stamp Applied', status: 'Ready' },
            { label: 'BANK FILE', title: 'KCB / Co-op Salary Schedule', sub: 'Net Pay KES 1,842,500', status: 'Exported ✓' },
            { label: 'LEAVE', title: '3 Approved Leave Requests', sub: 'Synced to Attendance Roster', status: 'Updated' },
        ],
        demoMessage: 'Interested in the HR & Kenyan Payroll Compliance module (PAYE, SHIF, NSSF, Payslips).',
        registerModuleId: 'hr_payroll',
    },

    parent_portal: {
        slug: 'parent_portal',
        category: 'Education',
        name: 'Parent & Guardian Engagement Portal',
        shortName: 'Parent Portal',
        directUrl: '/parent-portal',
        aliases: ['parent-portal', 'parent_portal', 'parents'],
        subdomain: 'parents.eduai.co.ke',
        badge: 'Self-Service Family Hub',
        tagline: 'Live Fee Statements, M-Pesa Payments, Exam Results, Attendance & Bus Alerts',
        heroHeadline: 'Give Every Parent Instant',
        heroHighlight: '24/7 Visibility & Peace of Mind.',
        heroDescription:
            'Eliminate endless parent phone calls to the bursar and class teachers. Parents log in securely with 1-tap SMS OTP auto-fill to view live fee balances, pay via M-Pesa STK Push, download stamped receipts, check exam results, and track bus & gate alerts.',
        accentColor: 'emerald',
        accentHex: '#059669',
        stats: [
            { value: 'OTP Login', label: 'No Passwords to Forget' },
            { value: '24/7', label: 'Live Fee & Result Access' },
            { value: '1-Tap', label: 'M-Pesa STK Fee Payment' },
            { value: '-70%', label: 'Fewer Admin Phone Calls' },
        ],
        painPoints: [
            { problem: 'Bursars overwhelmed by hundreds of parents calling for fee balances and receipts', solution: 'Parents view real-time running statements and download official stamped receipts anytime on their phone.' },
            { problem: 'Paper circulars and report cards getting lost in students’ bags', solution: 'Digital circulars, exam result slips, and attendance alerts reach parents directly with read tracking.' },
            { problem: 'Parents forgetting portal passwords every term', solution: 'Smart SMS OTP auto-fill logs parents in securely in seconds using their registered phone number.' },
        ],
        features: [
            { title: 'Real-Time Fee Ledger & M-Pesa STK', desc: 'Parents inspect term invoices, payment history, and pay balances in 1 tap via M-Pesa STK Push.', tag: 'Payments' },
            { title: 'Exam Result Slips & CBC Progress', desc: 'Instant access to termly exam scores, CBC competency rubrics, and downloadable report cards.', tag: 'Academics' },
            { title: 'Transport Enrollment & Bus Alerts', desc: 'Self-enroll children for school transport, pick routes, and receive bus disruption notifications.', tag: 'Transport' },
            { title: 'Gate Arrival & Attendance Feed', desc: 'Live daily attendance log showing exact biometric gate check-in and departure times.', tag: 'Safety' },
            { title: 'Digital Leave-Out & Absence Requests', desc: 'Parents submit absence notices or approve student leave-out requests digitally.', tag: 'Approvals' },
            { title: 'School Circulars & Announcements', desc: 'Broadcast term dates, AGM notices, and event updates with instant parent acknowledgement.', tag: 'Comms' },
        ],
        workflowSteps: [
            { step: '01', title: 'Sync Parent Contacts', desc: 'Parent phone numbers are linked automatically from student enrollment.' },
            { step: '02', title: '1-Tap OTP Sign-In', desc: 'Parent enters phone number; SMS OTP auto-fills with zero password friction.' },
            { step: '03', title: 'View Child Dashboard', desc: 'Switch smoothly between siblings to see fees, results, attendance, and transport.' },
            { step: '04', title: 'Pay & Engage Instantly', desc: 'Pay fees via M-Pesa, download receipts, and receive real-time school updates.' },
        ],
        roleBenefits: [
            { role: 'Parents & Guardians', points: ['Manage all children from one phone login', 'Download official stamped fee statements', 'Instant exam & arrival updates'] },
            { role: 'School Administration', points: ['Dramatically fewer routine inquiries', 'Higher on-time fee collection', 'Paperless circular distribution'] },
            { role: 'Teachers & Matrons', points: ['Direct parent communication log', 'Clear absence & leave-out approvals', 'Stronger parent-school trust'] },
        ],
        faqs: [
            { q: 'Can one parent with 3 children in the school see all of them in one login?', a: 'Yes. All siblings linked to the same guardian phone number appear automatically under one unified Parent Portal login.' },
            { q: 'Do parents need to download a heavy app?', a: 'No. It works instantly in any mobile browser with SMS OTP auto-fill and feels just like a native app.' },
        ],
        heroFeedTitle: 'Parent Mobile Portal • Live',
        heroFeedBadge: 'OTP Auto-Fill Ready',
        heroFeed: [
            { label: 'FEES', title: 'Term 2 Balance: KES 8,500', sub: '1-Tap M-Pesa STK Push Available', status: 'Statement PDF' },
            { label: 'EXAMS', title: 'Mid-Term Results Published', sub: 'Grade 7 • Exceeding Expectations', status: 'View Slip' },
            { label: 'SAFETY', title: 'Arrived at Main Gate • 07:16 AM', sub: 'Biometric Face Verification', status: 'Verified ✓' },
            { label: 'BUS', title: 'Route A • Evening Drop-off', sub: 'ETA 4:35 PM at Westlands Stage', status: 'On Time' },
        ],
        demoMessage: 'Interested in the Parent & Guardian Engagement Portal module.',
        registerModuleId: 'parent_portal',
    },

    alumni: {
        slug: 'alumni',
        category: 'Education',
        name: 'Alumnae & Graduate Network',
        shortName: 'Alumni Network',
        directUrl: '/alumni',
        aliases: ['alumni', 'alumnae', 'graduates'],
        subdomain: 'alumni.eduai.co.ke',
        badge: 'Institutional Legacy Hub',
        tagline: 'Graduate Directory, Class Chapters, Mentorship, Reunions & Endowment Giving',
        heroHeadline: 'Turn Graduates Into a',
        heroHighlight: 'Lifelong School Community.',
        heroDescription:
            'Keep past students connected long after graduation. Build a searchable class-year directory, organize chapter reunions, run student mentorship programs, and raise transparent M-Pesa funds for school infrastructure and bursary endowments.',
        accentColor: 'violet',
        accentHex: '#7c3aed',
        stats: [
            { value: 'Searchable', label: 'Class-Year Directory' },
            { value: 'M-Pesa', label: 'Transparent Legacy Giving' },
            { value: 'Chapters', label: 'Regional & Cohort Groups' },
            { value: 'Events', label: 'Reunion RSVP & Ticketing' },
        ],
        painPoints: [
            { problem: 'Schools lose touch with graduates immediately after KCSE or graduation', solution: 'Graduating cohorts transition seamlessly into verified Alumni profiles with class-year tagging.' },
            { problem: 'Informal WhatsApp fundraising lacks transparency and donor receipts', solution: 'Dedicated M-Pesa giving campaigns track pledges, live progress bars, and issue automatic receipts.' },
            { problem: 'Hard to connect successful alumni with current students for career mentorship', solution: 'Built-in career directory and mentorship matching link professionals directly with learners.' },
        ],
        features: [
            { title: 'Verified Graduate Directory', desc: 'Filter alumni by graduation cohort, profession, university, or regional chapter.', tag: 'Directory' },
            { title: 'Legacy & Endowment Fundraising', desc: 'Launch library, lab, or bursary drives with live M-Pesa contribution trackers and receipts.', tag: 'Giving' },
            { title: 'Reunions & Event Ticketing', desc: 'Manage homecoming RSVPs, chapter meetups, and digital QR event check-ins.', tag: 'Events' },
            { title: 'Career & Mentorship Network', desc: 'Connect accomplished graduates with current students for career talks and internships.', tag: 'Mentorship' },
            { title: 'Alumni News & Milestones', desc: 'Celebrate alumni achievements, publish school updates, and share photo galleries.', tag: 'Engagement' },
            { title: 'Dedicated Alumni Subdomain', desc: 'Host your branded alumni portal directly under your school’s domain.', tag: 'Branded' },
        ],
        workflowSteps: [
            { step: '01', title: 'Launch Alumni Portal', desc: 'Activate your school’s branded Alumnae Hub and import past cohorts.' },
            { step: '02', title: 'Invite Graduates', desc: 'Share your direct registration link across class WhatsApp groups.' },
            { step: '03', title: 'Host Events & Drives', desc: 'Publish homecoming dates and M-Pesa infrastructure/bursary campaigns.' },
            { step: '04', title: 'Grow Legacy Impact', desc: 'Track donor recognition, mentorship hours, and thriving chapter activity.' },
        ],
        roleBenefits: [
            { role: 'Alumni Association', points: ['Central member database', 'Transparent fundraising ledger', 'Effortless reunion management'] },
            { role: 'School Principal & BOM', points: ['Mobilize endowment support', 'Invite accomplished guest speakers', 'Strengthen institutional prestige'] },
            { role: 'Graduates', points: ['Reconnect with classmates', 'Network across industries', 'Give back transparently'] },
        ],
        faqs: [
            { q: 'Can graduating Form 4 or Grade 9 students be converted to alumni automatically?', a: 'Yes. During end-of-year promotion, graduating classes can be archived straight into the Alumni Network.' },
        ],
        heroFeedTitle: 'Alumnae Network • Live',
        heroFeedBadge: 'Cohort Engagement',
        heroFeed: [
            { label: 'COHORT', title: 'Class of 2016 • 84 Verified Members', sub: 'Nairobi & Diaspora Chapters Active', status: 'Active' },
            { label: 'GIVING', title: 'Science Lab Endowment Drive', sub: 'KES 1,420,000 / 2,000,000 Raised', status: '71% Funded' },
            { label: 'EVENT', title: 'Annual Homecoming Dinner', sub: '215 Alumni RSVPs Confirmed', status: 'QR Tickets' },
            { label: 'MENTOR', title: 'Career Day • 18 Alumni Speakers', sub: 'Medicine, Tech, Law & Engineering', status: 'Scheduled' },
        ],
        demoMessage: 'Interested in the Alumnae & Graduate Network module.',
        registerModuleId: 'alumni',
    },

    ds: {
        slug: 'ds',
        category: 'Education',
        name: 'DS Pro Master — Driving School OS',
        shortName: 'Driving Schools',
        directUrl: '/driving-school',
        aliases: ['driving-school', 'ds', 'driving'],
        subdomain: 'driving.eduai.co.ke',
        badge: 'NTSA-Aligned Driving OS',
        tagline: 'Student Onboarding, Practical Lesson Scheduling, Fleet Logs & Installment Billing',
        heroHeadline: 'Run Your Driving School',
        heroHighlight: 'From Enrollment to NTSA Pass.',
        heroDescription:
            'Purpose-built for Kenyan driving schools. Manage Class A/B/C/D student admissions, schedule theory & practical driving lessons, track vehicle fuel/maintenance, collect installment fees via M-Pesa, and issue branded completion certificates.',
        accentColor: 'amber',
        accentHex: '#d97706',
        stats: [
            { value: 'NTSA', label: 'Class A/B/C/D Curriculum' },
            { value: 'Live Slot', label: 'Instructor & Car Booking' },
            { value: 'Installments', label: 'Automated Fee Tracking' },
            { value: 'PDF', label: 'Stamped Receipts & Logs' },
        ],
        painPoints: [
            { problem: 'Double-booked training cars and instructors causing frustrated learners', solution: 'Visual lesson scheduler assigns specific vehicles, instructors, and time slots with zero overlap.' },
            { problem: 'Losing track of installment payments and remaining practical lessons per student', solution: 'Every student card displays exact lessons completed vs. remaining alongside live M-Pesa fee balance.' },
            { problem: 'Unmonitored training vehicle fuel and repair expenses eating into profits', solution: 'Built-in fleet & expenditure tracking logs fuel, servicing, and insurance per training vehicle.' },
        ],
        features: [
            { title: 'Lead & Student Enrollment Pipeline', desc: 'Capture prospective learners, track branch inquiries, and convert to enrolled students in 1 click.', tag: 'CRM' },
            { title: 'Practical & Theory Lesson Scheduler', desc: 'Book driving slots per instructor and vehicle with student attendance and skill mastery checklists.', tag: 'Scheduling' },
            { title: 'Installment Invoicing & M-Pesa', desc: 'Track partial payments, PDL fees, and test-booking fees with official stamped PDF receipts.', tag: 'Billing' },
            { title: 'Training Fleet & Expense Logs', desc: 'Monitor fuel usage, servicing dates, NTSA inspection renewals, and vehicle profitability.', tag: 'Fleet' },
            { title: 'Student Self-Service Portal', desc: 'Learners check their upcoming practical slots, progress scores, and fee balance online.', tag: 'Student App' },
            { title: 'Multi-Branch Oversight', desc: 'Compare enrollments, revenue, and pass rates across all your driving school branches.', tag: 'Multi-Branch' },
        ],
        workflowSteps: [
            { step: '01', title: 'Enroll Learner & Package', desc: 'Select license class (A, B, C, D) and auto-generate the student fee invoice.' },
            { step: '02', title: 'Schedule Lessons', desc: 'Assign theory classes and practical road slots to available instructors and cars.' },
            { step: '03', title: 'Log Skill Progress', desc: 'Instructors score parallel parking, hill start, and highway readiness after each drive.' },
            { step: '04', title: 'Test Booking & Certification', desc: 'Verify full fee clearance and prepare students for NTSA exam booking.' },
        ],
        roleBenefits: [
            { role: 'Branch Manager', points: ['Full view of enrollments & collections', 'Zero double-booked cars', 'Track instructor utilization'] },
            { role: 'Driving Instructors', points: ['Daily practical schedule on phone', 'Digital student skill checklists', 'Fast lesson sign-off'] },
            { role: 'Students', points: ['Clear lesson progress tracker', 'Instant M-Pesa payment receipts', 'No missed driving slots'] },
        ],
        faqs: [
            { q: 'Does DS Pro Master support multiple driving school branches?', a: 'Yes. You can manage multiple branches, instructors, and vehicles under one dashboard with per-branch revenue reports.' },
        ],
        heroFeedTitle: 'Driving School Dispatch • Live',
        heroFeedBadge: 'NTSA Classes A–D',
        heroFeed: [
            { label: 'SLOT 09:00', title: 'KDJ 218M • Practical Road Session', sub: 'Student: Kelvin O. • Lesson 14/20', status: 'In Progress' },
            { label: 'PAYMENT', title: 'Installment KES 6,500 Received', sub: 'M-Pesa Auto-Matched • Balance KES 3,000', status: 'Receipt Sent ✓' },
            { label: 'SKILL', title: 'Hill Start & Reverse Parking', sub: 'Instructor Mr. Mwangi • Score 92%', status: 'Passed ✓' },
            { label: 'NTSA', title: '12 Students Ready for Test Booking', sub: '100% Fee Cleared & PDL Verified', status: 'Cleared' },
        ],
        demoMessage: 'Interested in DS Pro Master (Driving School Management System).',
        registerModuleId: 'ds',
    },

    // ═══════════════════════════════════════════════════════════════════════
    // ENTERPRISE & INDUSTRY SUITE (13 MODULES)
    // ═══════════════════════════════════════════════════════════════════════
    his: {
        slug: 'his',
        category: 'Enterprise',
        name: 'HealthCore Quantum — Hospital & Clinic OS',
        shortName: 'Healthcare & HIS',
        directUrl: '/healthcare',
        aliases: ['healthcare', 'his', 'hospital', 'clinic', 'pharmacy'],
        subdomain: 'health.eduai.co.ke',
        badge: 'AI Clinical & Hospital OS',
        tagline: 'OPD/IPD EMR, AI Clinical Triage, Pharmacy Inventory, Lab & SHA/Insurance Billing',
        heroHeadline: 'Intelligent Hospital Care,',
        heroHighlight: 'From Triage to Discharge.',
        heroDescription:
            'Unify outpatient queues, inpatient ward bed mapping, doctor EMR consultations, AI-assisted differential triage, lab requests, pharmacy batch/expiry control, and SHA/insurance + M-Pesa billing in one fast clinical platform.',
        accentColor: 'rose',
        accentHex: '#e11d48',
        stats: [
            { value: 'OPD + IPD', label: 'Complete EMR & Ward Beds' },
            { value: 'AI Triage', label: 'Clinical Decision Support' },
            { value: 'SHA / Cash', label: 'Unified Insurance & M-Pesa' },
            { value: 'Zero Expiry', label: 'Pharmacy Batch Tracking' },
        ],
        painPoints: [
            { problem: 'Patient files lost between reception, triage, lab, and pharmacy causing long queues', solution: 'Instant digital patient flow routes vitals, lab orders, and prescriptions across departments in real time.' },
            { problem: 'Revenue leakage from unbilled lab tests, ward consumables, and expired pharmacy stock', solution: 'Every lab order, prescription, and bed night bills automatically with FEFO batch & expiry tracking.' },
            { problem: 'Slow insurance and SHA claims preparation with missing clinical documentation', solution: 'Structured ICD-10 diagnosis codes, itemized bills, and stamped discharge summaries ready for claims.' },
        ],
        features: [
            { title: 'OPD Queue, Triage & Doctor EMR', desc: 'Capture vitals, chief complaints, ICD-10 diagnoses, and clinical notes cleanly.', tag: 'Clinical' },
            { title: 'Pharmacy POS & Batch/Expiry Control', desc: 'Track drug batches, prevent expired dispensing, and auto-deduct stock on prescription fill.', tag: 'Pharmacy' },
            { title: 'Laboratory & Radiology Workflow', desc: 'Doctors order tests digitally; lab technicians enter verified results straight to the patient chart.', tag: 'Diagnostics' },
            { title: 'IPD Admissions & Ward Bed Mapping', desc: 'Visual bed occupancy, nursing notes, daily ward charges, and automated discharge summaries.', tag: 'Inpatient' },
            { title: 'SHA, Insurance & M-Pesa Billing', desc: 'Split co-pays, corporate covers, and cash/M-Pesa receipts with official hospital stamp.', tag: 'Billing' },
            { title: 'Hospital Expenditure & CPA Reports', desc: 'Daily cash collection, department profitability, and supplier/drug procurement controls.', tag: 'Finance' },
        ],
        workflowSteps: [
            { step: '01', title: 'Register & Triage', desc: 'Reception checks patient in; nurse records vitals and routes to doctor queue.' },
            { step: '02', title: 'Consult & Order Labs', desc: 'Clinician reviews history, orders diagnostics, and writes digital prescriptions.' },
            { step: '03', title: 'Dispense & Bill', desc: 'Pharmacy dispenses exact batches while cashier collects M-Pesa or SHA cover.' },
            { step: '04', title: 'Analytics & Claims', desc: 'Export MOH reports, insurance claim packs, and daily hospital revenue summaries.' },
        ],
        roleBenefits: [
            { role: 'Doctors & Nurses', points: ['Instant patient history & lab results', 'Faster digital prescriptions', 'Clear ward bed status'] },
            { role: 'Pharmacists & Lab', points: ['Zero handwritten prescription errors', 'Batch & expiry warnings', 'Auto-billed test requests'] },
            { role: 'Hospital Administrators', points: ['Eliminate cash & drug leakage', 'Real-time daily revenue by department', 'Clean SHA/insurance audit trail'] },
        ],
        faqs: [
            { q: 'Can small clinics and standalone pharmacies use HealthCore?', a: 'Yes. You can activate just OPD + Pharmacy for a clinic or standalone chemist, or enable full IPD wards and lab for hospitals.' },
        ],
        heroFeedTitle: 'Hospital Clinical Flow • Live',
        heroFeedBadge: 'OPD • Lab • Pharmacy',
        heroFeed: [
            { label: 'TRIAGE', title: 'Patient #4092 • Vitals Logged', sub: 'BP 120/80 • Temp 37.1°C → Room 3', status: 'Queued' },
            { label: 'LAB', title: 'CBC & Malaria Rapid Test', sub: 'Results Verified by Lab Tech', status: 'Sent to MD ✓' },
            { label: 'PHARMACY', title: 'Prescription Dispensed', sub: 'Batch #B412 • Auto-Deducted Stock', status: 'Paid (M-Pesa)' },
            { label: 'WARD', title: 'IPD Occupancy: 18 / 24 Beds', sub: 'SHA Claim Pack Ready for Discharge', status: 'Active' },
        ],
        demoMessage: 'Interested in HealthCore Quantum (Hospital, Clinic & Pharmacy Management System).',
        registerModuleId: 'his',
    },

    property: {
        slug: 'property',
        category: 'Enterprise',
        name: 'Property Hub — Real Estate & Rental OS',
        shortName: 'Property Hub',
        directUrl: '/property',
        aliases: ['property', 'real-estate', 'rentals'],
        subdomain: 'property.eduai.co.ke',
        badge: 'Automated Landlord & Agency OS',
        tagline: 'Monthly Auto-Rent Invoicing, M-Pesa Reconciliation, Utility Billing & Tenant Portal',
        heroHeadline: 'Collect Rent on Time,',
        heroHighlight: 'With Zero Spreadsheet Chaos.',
        heroDescription:
            'Built for Kenyan landlords, property managers, and real estate agencies. Automate monthly rent & water/garbage billing, reconcile M-Pesa Paybill payments to the exact apartment unit, generate landlord remittance statements, and track maintenance.',
        accentColor: 'emerald',
        accentHex: '#059669',
        stats: [
            { value: 'Auto-Bill', label: 'Monthly Rent & Utilities' },
            { value: '100%', label: 'M-Pesa Unit Auto-Match' },
            { value: '1-Click', label: 'Landlord Statements' },
            { value: 'SMS Alerts', label: 'Rent & Arrears Reminders' },
        ],
        painPoints: [
            { problem: 'Manually matching M-Pesa messages to apartment numbers every 5th of the month', solution: 'Incoming M-Pesa payments auto-match by unit/phone number and issue stamped digital receipts immediately.' },
            { problem: 'Calculating agency commission, repair deductions, and landlord payouts in Excel', solution: 'One-click Landlord Remittance Statements calculate gross rent, management fees, expenses, and net payout automatically.' },
            { problem: 'Disputes over water meter readings, deposits, and lease expiry dates', solution: 'Log monthly meter readings, track security deposit refunds, and get automatic lease renewal alerts.' },
        ],
        features: [
            { title: 'Portfolio, Properties & Unit Registry', desc: 'Manage residential apartments, commercial offices, shops, and occupancy status in one place.', tag: 'Portfolio' },
            { title: 'Automated Rent & Utility Invoicing', desc: 'Generate monthly rent, water meter, service charge, and garbage bills in one click.', tag: 'Auto-Billing' },
            { title: 'M-Pesa & Bank Reconciliation', desc: 'Auto-allocate tenant payments to arrears first, then current month rent with instant SMS receipts.', tag: 'M-Pesa' },
            { title: 'Landlord Remittance Statements', desc: 'Professional stamped PDF statements detailing collections, agency commissions, and repairs.', tag: 'Landlords' },
            { title: 'Tenant Notices & Lease Tracking', desc: 'Issue digital demand notices, vacation notices, inspection reports, and deposit refund vouchers.', tag: 'Compliance' },
            { title: 'Maintenance Ticket Tracking', desc: 'Log plumbing/electrical repairs per unit and assign costs to landlord or tenant ledgers.', tag: 'Maintenance' },
        ],
        workflowSteps: [
            { step: '01', title: 'Add Properties & Tenants', desc: 'Set up apartments, rent amounts, deposits, and lease dates.' },
            { step: '02', title: 'Auto-Invoice Monthly', desc: 'Generate rent + water bills and send automated SMS reminders to all tenants.' },
            { step: '03', title: 'Auto-Reconcile M-Pesa', desc: 'Payments post automatically to each tenant ledger with stamped receipts.' },
            { step: '04', title: 'Remit to Landlords', desc: 'Export landlord statements with commission and expense breakdowns.' },
        ],
        roleBenefits: [
            { role: 'Property Agencies', points: ['Manage 10 to 5,000+ units effortlessly', 'Automated commission calculation', 'Instant arrears aging reports'] },
            { role: 'Landlords', points: ['Transparent monthly remittance statements', 'Real-time occupancy & collection %', 'Verified repair vouchers'] },
            { role: 'Tenants', points: ['Clear monthly rent & water bills', 'Instant M-Pesa payment receipts', 'Fast maintenance resolution'] },
        ],
        faqs: [
            { q: 'Can we bill water based on previous and current meter readings?', a: 'Yes. Enter current meter readings and Property Hub calculates units consumed, applies your per-unit rate, and adds it to the monthly invoice.' },
        ],
        heroFeedTitle: 'Rental Collection Engine • Live',
        heroFeedBadge: 'M-Pesa Auto-Match',
        heroFeed: [
            { label: 'UNIT B-04', title: 'Rent KES 32,000 + Water KES 1,450', sub: 'M-Pesa Ref TLK8P2 • Auto-Allocated', status: 'Paid ✓' },
            { label: 'REMINDER', title: '14 Polite Arrears SMS Dispatched', sub: 'Kilimani Heights • Day 6 Auto-Rule', status: 'Delivered' },
            { label: 'LANDLORD', title: 'Monthly Remittance Statement', sub: '96.4% Collected • Net KES 1.48M', status: 'PDF Ready' },
            { label: 'REPAIR', title: 'Unit A-12 Plumbing Ticket', sub: 'Assigned Technician • KES 2,800', status: 'Resolved ✓' },
        ],
        demoMessage: 'Interested in Property Hub (Real Estate & Rental Management System).',
        registerModuleId: 'property',
    },

    retail: {
        slug: 'retail',
        category: 'Enterprise',
        name: 'Retail, POS & Listfy Commerce',
        shortName: 'Retail & POS',
        directUrl: '/retail',
        aliases: ['retail', 'pos', 'agrovet', 'shop', 'listfy'],
        subdomain: 'retail.eduai.co.ke',
        badge: 'Smart POS & AI Storefront',
        tagline: 'Fast POS, Phone & Electronics Catalogs, AI Product Images, Layaway & Listfy Storefront',
        heroHeadline: 'Sell Faster In-Store & Online',
        heroHighlight: 'With AI-Powered Commerce.',
        heroDescription:
            'Run your retail shop, phone store, or agrovet with lightning-fast POS, Excel catalog imports, AI auto-generated product photos, AI social media marketing kits, customer layaway plans, and automatic publishing to the Listfy Marketplace.',
        accentColor: 'indigo',
        accentHex: '#4f46e5',
        stats: [
            { value: 'POS + Web', label: 'Unified Store & Listfy Sync' },
            { value: 'AI Studio', label: 'Auto Product Photos & Ads' },
            { value: 'Layaway', label: 'Installment Plan Tracking' },
            { value: 'Live Profit', label: 'Real-Time Margin & Stock' },
        ],
        painPoints: [
            { problem: 'Managing separate inventory spreadsheets for walk-in POS and online listings', solution: 'Every item added to Retail Inventory syncs straight to your POS and Listfy online storefront.' },
            { problem: 'Struggling to find clean product photos and write catchy WhatsApp/Facebook ads', solution: 'One-click AI Product Image Generator and AI Marketing Kit create studio visuals and promo copy in seconds.' },
            { problem: 'Tracking phone specs (RAM, storage, brand, tier) and customer layaway balances manually', solution: 'Built-in smartphone catalog importer, faceted spec filters, and automated layaway payment schedules.' },
        ],
        features: [
            { title: 'Fast Counter POS & M-Pesa Receipts', desc: 'Scan barcodes or search products, accept cash/M-Pesa split payments, and print thermal or PDF receipts.', tag: 'POS' },
            { title: 'AI Product Image Auto-Fill', desc: 'Automatically generate crisp studio product images for single items or entire catalogs in bulk.', tag: 'AI Vision' },
            { title: 'AI Marketing Kit & Shopping Advisor', desc: 'Generate WhatsApp, Instagram, and Facebook promo posts plus help online buyers compare products.', tag: 'AI Sales' },
            { title: 'Smartphone & Electronics Specs Engine', desc: 'Import phone Excel sheets with sub-categories (Flagship, Mid-Range, Budget, Foldable) and full specs.', tag: 'Smart Import' },
            { title: 'Customer Layaway / Lipa Pole Pole', desc: 'Create structured installment plans, track deposits, and release stock only upon full payment.', tag: 'Layaway' },
            { title: 'Multi-Branch Stock & Commissions', desc: 'Track cashier sales, agent commissions, daily expenses, and real-time profit margins.', tag: 'Analytics' },
        ],
        workflowSteps: [
            { step: '01', title: 'Import or Add Products', desc: 'Upload your Excel catalog or add items manually with cost & selling prices.' },
            { step: '02', title: 'Auto-Fill AI Photos', desc: 'Click AI Auto-Fill to populate studio images and publish straight to Listfy.' },
            { step: '03', title: 'Sell via POS or Online', desc: 'Process walk-in M-Pesa sales, layaway plans, and online customer inquiries.' },
            { step: '04', title: 'Track Profit & Market', desc: 'Monitor daily margins and generate AI promo posts to boost weekly sales.' },
        ],
        roleBenefits: [
            { role: 'Shop Owners', points: ['Know exact daily profit & stock value', 'Sell online via Listfy automatically', 'Stop cashier stock discrepancies'] },
            { role: 'Sales Agents & Cashiers', points: ['Fast checkout & receipt printing', 'Clear commission ledger', 'Instant layaway balance lookup'] },
            { role: 'Shoppers', points: ['Browse specs & compare with AI Advisor', 'Transparent pricing & layaway options', 'Instant WhatsApp order connect'] },
        ],
        faqs: [
            { q: 'Does it work for phone & electronics shops as well as agrovets and supermarkets?', a: 'Yes. It includes specialized phone sub-categories and spec fields as well as general retail, agrovet batch tracking, and multi-unit inventory.' },
        ],
        heroFeedTitle: 'Retail POS & Listfy • Live',
        heroFeedBadge: 'AI Commerce Ready',
        heroFeed: [
            { label: 'POS SALE', title: 'Samsung Galaxy A56 5G (256GB)', sub: 'M-Pesa KES 46,500 • Stock Auto-Updated', status: 'Receipt Printed' },
            { label: 'AI STUDIO', title: '24 Phone Images Auto-Generated', sub: 'Published Live to Listfy Storefront', status: 'Live ✓' },
            { label: 'LAYAWAY', title: 'Plan #LY-109 • 3rd Installment', sub: 'KES 12,000 Paid • 75% Complete', status: 'On Track' },
            { label: 'MARKETING', title: 'AI WhatsApp & IG Promo Kit', sub: 'Weekend Flash Offer Ready to Share', status: 'Generated' },
        ],
        demoMessage: 'Interested in the Retail POS, Smart Inventory & Listfy Commerce module.',
        registerModuleId: 'retail',
    },

    coop: {
        slug: 'coop',
        category: 'Enterprise',
        name: 'Coop Connect — Agricultural & SACCO OS',
        shortName: 'Coop & SACCO',
        directUrl: '/cooperative',
        aliases: ['cooperative', 'coop', 'sacco', 'farmers'],
        subdomain: 'coop.eduai.co.ke',
        badge: 'Cooperative & SACCO OS',
        tagline: 'Daily Farmer Produce Intake, Rider Collection, SACCO Loans & Batch M-Pesa Payouts',
        heroHeadline: 'Transparent Farmer Intake,',
        heroHighlight: 'Accurate Monthly Payouts.',
        heroDescription:
            'Digitize dairy, tea, coffee, and produce cooperatives alongside member SACCO savings and loans. Record daily rider/center collections, deduct agrovet advances automatically, notify farmers by SMS, and execute clean batch payouts.',
        accentColor: 'emerald',
        accentHex: '#059669',
        stats: [
            { value: 'Live Log', label: 'Daily Produce Intake' },
            { value: 'Auto SMS', label: 'Instant Farmer Weigh Slips' },
            { value: 'SACCO', label: 'Member Savings & Loans' },
            { value: '1-Click', label: 'Batch Farmer Payouts' },
        ],
        painPoints: [
            { problem: 'Disputes over handwritten milk/produce collection cards at month-end', solution: 'Every daily collection sends an instant SMS weigh-slip to the farmer showing today’s kg/litres and month-to-date total.' },
            { problem: 'Manual calculation of farmer payouts minus agrovet advances and SACCO loan deductions', solution: 'Automated payout engine computes gross earnings, subtracts advances/loans, and outputs net M-Pesa/bank schedules.' },
            { problem: 'Disconnected SACCO member deposits, guarantors, and loan repayment schedules', solution: 'Integrated SACCO ledger tracks member shares, loan products, interest, and monthly recovery automatically.' },
        ],
        features: [
            { title: 'Daily Farmer & Rider Intake Logs', desc: 'Capture morning/evening produce weights per farmer, collection route, and grader.', tag: 'Collection' },
            { title: 'Instant Farmer SMS Weigh Slips', desc: 'Build farmer trust with automated daily SMS confirming delivered quantity and cumulative total.', tag: 'Farmer SMS' },
            { title: 'Automated Monthly Batch Payouts', desc: 'Compute net farmer payouts after agrovet credit, transport, and SACCO loan deductions.', tag: 'Payouts' },
            { title: 'SACCO Savings & Loan Products', desc: 'Manage member accounts, deposits, loan applications, interest schedules, and statements.', tag: 'SACCO' },
            { title: 'Agrovet Credit & Advance Tracking', desc: 'Issue feeds/fertilizer on credit and recover automatically from the farmer’s monthly produce payout.', tag: 'Credit' },
            { title: 'Cooperative Audit & Route Analytics', desc: 'Monitor collection volume trends by route, rider performance, and seasonal output.', tag: 'Analytics' },
        ],
        workflowSteps: [
            { step: '01', title: 'Register Farmers & Routes', desc: 'Import member directory, phone numbers, and collection centers.' },
            { step: '02', title: 'Log Daily Intake', desc: 'Clerks/riders record weights; farmers receive instant SMS weigh slips.' },
            { step: '03', title: 'Track Advances & Loans', desc: 'Record agrovet inputs or SACCO loans linked to each member account.' },
            { step: '04', title: 'Run Monthly Payout', desc: 'Generate net payout schedules and member statements in one click.' },
        ],
        roleBenefits: [
            { role: 'Coop & SACCO Managers', points: ['Zero weigh-card tampering', 'Fast month-end payout runs', 'Complete loan recovery visibility'] },
            { role: 'Collection Riders & Clerks', points: ['Fast mobile intake logging', 'Route-by-route collection totals', 'Less end-of-day paperwork'] },
            { role: 'Farmers & Members', points: ['Instant daily SMS weigh confirmation', 'Clear monthly payout statements', 'Easy access to SACCO loans'] },
        ],
        faqs: [
            { q: 'Can we run just the SACCO module or just the Agricultural Cooperative module?', a: 'Yes. Both work independently or seamlessly together under one cooperative account.' },
        ],
        heroFeedTitle: 'Coop Intake & SACCO • Live',
        heroFeedBadge: 'Farmer SMS Active',
        heroFeed: [
            { label: 'INTAKE', title: 'Route North • 1,420 Litres Logged', sub: 'Morning Collection • 68 Farmers', status: 'SMS Sent ✓' },
            { label: 'ADVANCE', title: 'Dairy Meal 70kg • Farmer #F-204', sub: 'Auto-Linked to Month-End Deduction', status: 'Recorded' },
            { label: 'SACCO', title: 'Development Loan Disbursed', sub: 'Member #M-088 • KES 150,000 (12 Mo)', status: 'Active' },
            { label: 'PAYOUT', title: 'Monthly Batch Schedule Ready', sub: '312 Farmers • Net KES 4.26M', status: 'Approved ✓' },
        ],
        demoMessage: 'Interested in Coop Connect (Agricultural Cooperative & SACCO Management System).',
        registerModuleId: 'coop',
    },

    fuel: {
        slug: 'fuel',
        category: 'Enterprise',
        name: 'Fuel Command — Petrol Station OS',
        shortName: 'Fuel Stations',
        directUrl: '/fuel',
        aliases: ['fuel', 'petrol', 'station'],
        subdomain: 'fuel.eduai.co.ke',
        badge: 'Energy & Forecourt OS',
        tagline: 'Live Tank Dip Monitoring, Pump Meter Shifts, Fleet Credit & Daily Reconciliation',
        heroHeadline: 'Control Every Litre From',
        heroHighlight: 'Underground Tank to Shift Close.',
        heroDescription:
            'Eliminate forecourt variances and shift-handover losses. Track underground tank dips vs. pump meter readings, reconcile cash, M-Pesa, and card sales per attendant shift, and manage corporate fleet credit accounts effortlessly.',
        accentColor: 'amber',
        accentHex: '#d97706',
        stats: [
            { value: 'Live Dip', label: 'Tank vs. Pump Variance' },
            { value: 'Per Shift', label: 'Attendant Reconciliation' },
            { value: 'Fleet LPO', label: 'Corporate Credit Billing' },
            { value: 'Zero Loss', label: 'Real-Time Margin Tracking' },
        ],
        painPoints: [
            { problem: 'Unexplained fuel shortages between opening/closing pump meters and banked cash', solution: 'Automated shift closing compares meter litres × price directly against cash, M-Pesa, card, and credit totals.' },
            { problem: 'Manual tank dip sheets hiding underground leakage or delivery short-falls', solution: 'Live Tank Monitor compares physical dips, supplier deliveries, and pump sales to flag variances immediately.' },
            { problem: 'Delayed invoicing for corporate fleet credit customers', solution: 'Digital fleet fuel vouchers auto-compile into monthly corporate invoices with vehicle-by-vehicle logs.' },
        ],
        features: [
            { title: 'Tank Level & Delivery Reconciliation', desc: 'Track Super, Diesel, and Kerosene tank volumes, deliveries, and daily dip variances.', tag: 'Tanks' },
            { title: 'Pump Meter & Shift Closing', desc: 'Record opening/closing nozzle readings per attendant and detect cash/M-Pesa shortages instantly.', tag: 'Shifts' },
            { title: 'Corporate Fleet Credit & LPOs', desc: 'Issue fuel to approved fleet vehicles and generate itemized monthly corporate statements.', tag: 'Fleet Credit' },
            { title: 'Lubricants & Mart Inventory', desc: 'Sell engine oil, filters, and convenience items alongside forecourt fuel sales.', tag: 'Lubes & Shop' },
            { title: 'EPRA Price Update Controls', desc: 'Update pump prices across all nozzles cleanly on EPRA review dates with historical audit logs.', tag: 'Pricing' },
            { title: 'Multi-Station Owner Dashboard', desc: 'Monitor daily litres sold, tank stock, and cash banked across all your stations from your phone.', tag: 'Multi-Site' },
        ],
        workflowSteps: [
            { step: '01', title: 'Open Shift & Dip Tanks', desc: 'Record opening nozzle meters and morning tank dip readings.' },
            { step: '02', title: 'Log Sales & Credit', desc: 'Track M-Pesa, card, cash drops, and corporate fleet fuel tickets.' },
            { step: '03', title: 'Close Shift & Reconcile', desc: 'Enter closing meters; system flags any variance per attendant immediately.' },
            { step: '04', title: 'Audit & Restock', desc: 'Review daily profit, tank reorder levels, and fleet invoices.' },
        ],
        roleBenefits: [
            { role: 'Station Owners', points: ['Stop forecourt pilferage', 'Live tank & cash visibility anywhere', 'Accurate daily gross margin'] },
            { role: 'Station Managers', points: ['5-minute shift handovers', 'Instant attendant variance reports', 'Clean supplier delivery checks'] },
            { role: 'Corporate Fleet Clients', points: ['Itemized vehicle fuel statements', 'Strict LPO/plate verification', 'Transparent monthly billing'] },
        ],
        faqs: [
            { q: 'Can we manage multiple petrol stations under one owner dashboard?', a: 'Yes. Each station tracks its own tanks, pumps, and shifts while rolling up into one executive dashboard.' },
        ],
        heroFeedTitle: 'Forecourt Shift Monitor • Live',
        heroFeedBadge: 'Zero Variance Mode',
        heroFeed: [
            { label: 'TANK 01', title: 'Super Petrol • 18,450 Litres', sub: 'Variance: -4L (Within 0.02% Tolerance)', status: 'Healthy ✓' },
            { label: 'SHIFT A', title: 'Nozzles 1–4 Closed & Reconciled', sub: 'Cash + M-Pesa Matched KES 642,800', status: 'Balanced ✓' },
            { label: 'FLEET', title: 'KDG 882C • 120L Diesel Credit', sub: 'LPO #9021 • Added to Monthly Invoice', status: 'Logged' },
            { label: 'TANK 02', title: 'Automotive Diesel • 4,200 Litres', sub: 'Below 25% Reorder Threshold', status: 'Reorder Alert' },
        ],
        demoMessage: 'Interested in Fuel Command (Petrol Station & Forecourt Management System).',
        registerModuleId: 'fuel',
    },

    autoservice: {
        slug: 'autoservice',
        category: 'Enterprise',
        name: 'Auto Services & Car Wash OS',
        shortName: 'Auto & Car Wash',
        directUrl: '/autoservice',
        aliases: ['autoservice', 'carwash', 'garage'],
        subdomain: 'auto.eduai.co.ke',
        badge: 'Garage & Car Wash OS',
        tagline: 'Digital Job Cards, Bay Queues, Staff Commissions, Service History & Loyalty Rewards',
        heroHeadline: 'Faster Bay Turnaround,',
        heroHighlight: 'Zero Unaccounted Jobs.',
        heroDescription:
            'Digitize your car wash, detailing studio, or auto service bay. Open job cards by vehicle plate in 5 seconds, assign attendants with automatic commission calculation, collect M-Pesa payments, and notify customers when their car is ready.',
        accentColor: 'sky',
        accentHex: '#0284c7',
        stats: [
            { value: '5 sec', label: 'Plate-to-Job Card Entry' },
            { value: 'Auto %', label: 'Attendant Commissions' },
            { value: 'SMS Ready', label: 'Car Ready Alerts' },
            { value: 'Loyalty', label: 'Repeat Visit Rewards' },
        ],
        painPoints: [
            { problem: 'Cars washed or serviced off the books when the owner is away', solution: 'Every vehicle entering the bay gets a numbered digital job card with live owner dashboard visibility.' },
            { problem: 'End-of-day arguments calculating wash attendant commissions and daily expenses', solution: 'Commission percentages per package compute automatically alongside daily soap/chemical expenses.' },
            { problem: 'Customers waiting without knowing when their vehicle is finished', solution: 'One-click SMS notifies the customer the moment their car is ready for pickup.' },
        ],
        features: [
            { title: 'Instant Vehicle Job Cards', desc: 'Log plate number, vehicle type, wash/service package, and bay status in seconds.', tag: 'Operations' },
            { title: 'Attendant Commission & Payroll', desc: 'Auto-calculate per-job commissions and daily payouts for every wash attendant or mechanic.', tag: 'Payroll' },
            { title: 'M-Pesa & Cash Daily Closing', desc: 'Track cash, M-Pesa, and corporate fleet accounts with clean daily profit summaries.', tag: 'Accounting' },
            { title: 'Vehicle Service History', desc: 'Instant lookup of past oil changes, detailing packages, and customer preferences by plate.', tag: 'CRM' },
            { title: 'Customer Loyalty & Feedback', desc: 'Reward frequent clients (e.g., every 6th wash free) and capture post-service ratings.', tag: 'Retention' },
            { title: 'Consumables & Expense Tracking', desc: 'Track shampoo, wax, spare parts, water/power bills, and true net profit.', tag: 'Expenses' },
        ],
        workflowSteps: [
            { step: '01', title: 'Check-In Vehicle', desc: 'Enter plate number and select wash/service package to open a job card.' },
            { step: '02', title: 'Assign Bay & Attendant', desc: 'Track progress from Queue → Washing → Detailing → Ready.' },
            { step: '03', title: 'Collect Payment & SMS', desc: 'Accept M-Pesa/Cash, issue digital receipt, and SMS client.' },
            { step: '04', title: 'Close Daily Books', desc: 'Review total cars served, staff commissions, expenses, and net profit.' },
        ],
        roleBenefits: [
            { role: 'Business Owners', points: ['Remote live count of cars washed', 'Eliminate unrecorded cash jobs', 'Automatic daily net profit'] },
            { role: 'Supervisors & Attendants', points: ['Transparent commission earnings', 'Organized bay workflow', 'Fast repeat-customer lookup'] },
            { role: 'Car Owners', points: ['SMS alert when car is ready', 'Loyalty wash rewards', 'Digital service history'] },
        ],
        faqs: [
            { q: 'Does it work on a simple phone or tablet at the car wash bay?', a: 'Yes. Supervisors can open job cards, mark jobs complete, and check M-Pesa payments right from any smartphone.' },
        ],
        heroFeedTitle: 'Service Bay Board • Live',
        heroFeedBadge: '4 Bays Active',
        heroFeed: [
            { label: 'BAY 01', title: 'KDM 419X • Executive Full Detail', sub: 'Attendant: Peter • KES 2,500', status: 'Ready • SMS Sent' },
            { label: 'BAY 02', title: 'KCP 882G • Engine + Body Wash', sub: 'Attendant: John • KES 800', status: 'In Progress' },
            { label: 'PAYOUT', title: 'Daily Staff Commissions', sub: '28 Vehicles • KES 8,400 Accrued', status: 'Auto-Computed' },
            { label: 'LOYALTY', title: 'KDJ 104A • 6th Visit Unlocked', sub: 'Free Interior Vacuum Applied', status: 'VIP Client' },
        ],
        demoMessage: 'Interested in the Auto Services & Car Wash Management module.',
        registerModuleId: 'autoservice',
    },

    showroom: {
        slug: 'showroom',
        category: 'Enterprise',
        name: 'Car Showroom & Dealership OS',
        shortName: 'Car Showroom',
        directUrl: '/showroom',
        aliases: ['showroom', 'dealership', 'cars'],
        subdomain: 'showroom.eduai.co.ke',
        badge: 'Automotive Dealership OS',
        tagline: 'Vehicle Inventory, Test-Drive Logs, Hire-Purchase Invoicing & Listfy Auto Sync',
        heroHeadline: 'Close More Vehicle Deals,',
        heroHighlight: 'From Yard to Logbook.',
        heroDescription:
            'Built for Kenyan car yards and dealerships. Manage every unit’s import/landing cost, mileage, and specs, book customer test drives, generate proforma & sale invoices, track installment balances, and publish directly to Listfy Marketplace.',
        accentColor: 'rose',
        accentHex: '#e11d48',
        stats: [
            { value: 'Live Yard', label: 'Unit Stock & Margin' },
            { value: 'Listfy Sync', label: 'Instant Online Showroom' },
            { value: 'Test Drives', label: 'Digital Lead & ID Log' },
            { value: 'Stamped', label: 'Proforma & Sale Agreements' },
        ],
        painPoints: [
            { problem: 'Sales agents quoting outdated prices or showing already-sold vehicles', solution: 'Live yard inventory updates unit status (Available, Reserved, Sold) across all agents and Listfy instantly.' },
            { problem: 'Unclear true profit per vehicle after port clearance, duty, and yard repairs', solution: 'Track purchase cost, duty, clearing, and prep expenses per chassis number for exact net margin.' },
            { problem: 'Unstructured buyer follow-ups and test-drive scheduling', solution: 'Log buyer leads, schedule test drives with license verification, and send branded proforma quotes.' },
        ],
        features: [
            { title: 'Chassis-Level Vehicle Registry', desc: 'Store make, model, YOM, mileage, engine CC, chassis #, photos, and landing cost.', tag: 'Inventory' },
            { title: '1-Click Listfy Marketplace Publish', desc: 'Showcase your yard inventory online with AI buyer comparison and instant WhatsApp leads.', tag: 'Online Sales' },
            { title: 'Test-Drive & Buyer CRM', desc: 'Schedule test drives, capture buyer ID/DL details, and follow up on hot inquiries.', tag: 'CRM' },
            { title: 'Proforma, Hire-Purchase & Cash Sales', desc: 'Generate official stamped proforma invoices, deposit receipts, and installment schedules.', tag: 'Billing' },
            { title: 'Vehicle Prep & Duty Costing', desc: 'Attach port clearance, KRA duty, and workshop prep costs to each car for true ROI.', tag: 'Profitability' },
            { title: 'Sales Agent Commission Tracking', desc: 'Track closed deals per salesperson and calculate commissions automatically.', tag: 'Commissions' },
        ],
        workflowSteps: [
            { step: '01', title: 'Add Unit & Costs', desc: 'Upload car photos, specs, chassis number, and total landed cost.' },
            { step: '02', title: 'Publish to Listfy', desc: 'List live online with shareable links for WhatsApp and social media.' },
            { step: '03', title: 'Manage Test Drives', desc: 'Book test drives and issue instant proforma invoices to interested buyers.' },
            { step: '04', title: 'Close & Track Payments', desc: 'Record deposits/installments and mark unit sold with full profit report.' },
        ],
        roleBenefits: [
            { role: 'Dealership Owners', points: ['Exact profit per vehicle sold', 'Real-time yard valuation', 'Track installment receivables'] },
            { role: 'Sales Executives', points: ['Share live unit links in 1 tap', 'Instant proforma PDF quotes', 'Clear commission tracker'] },
            { role: 'Car Buyers', points: ['Verified specs & transparent pricing', 'Easy test-drive booking', 'Official stamped receipts'] },
        ],
        faqs: [
            { q: 'Do our showroom cars automatically appear on Listfy Marketplace?', a: 'Yes. Any available vehicle you toggle for public listing appears immediately in the Listfy automotive showroom.' },
        ],
        heroFeedTitle: 'Showroom Pipeline • Live',
        heroFeedBadge: 'Synced to Listfy',
        heroFeed: [
            { label: 'LISTED', title: '2019 Mazda CX-5 Diesel • KES 2.85M', sub: '42,000 km • Published to Listfy', status: 'Available' },
            { label: 'TEST DRIVE', title: '2018 Toyota Harrier Hybrid', sub: 'Client: David K. • 2:30 PM Slot', status: 'Confirmed ✓' },
            { label: 'DEPOSIT', title: '2020 Subaru Forester • KES 500k Paid', sub: 'Installment Plan Active • Reserved', status: 'Receipt Sent' },
            { label: 'MARGIN', title: 'Unit #CH-9082 Sold • +14.2% Net', sub: 'Duty & Prep Costs Reconciled', status: 'Closed ✓' },
        ],
        demoMessage: 'Interested in the Car Showroom & Dealership Management module.',
        registerModuleId: 'showroom',
    },

    legal: {
        slug: 'legal',
        category: 'Enterprise',
        name: 'LexLink Legal — Law Firm & Matter OS',
        shortName: 'LexLink Legal',
        directUrl: '/legal',
        aliases: ['legal', 'law', 'lexlink'],
        subdomain: 'legal.eduai.co.ke',
        badge: 'Modern Law Practice OS',
        tagline: 'Case & Matter Management, Court Diaries, Client Trust Accounting & Fee Notes',
        heroHeadline: 'Run Your Law Firm With',
        heroHighlight: 'Case Precision & Trust Compliance.',
        heroDescription:
            'Manage litigation, conveyancing, and corporate matters from intake to closure. Track court bring-up dates, store pleadings and agreements securely, maintain compliant Client Trust vs. Office accounts, and generate itemized Advocate Fee Notes.',
        accentColor: 'indigo',
        accentHex: '#4f46e5',
        stats: [
            { value: '0 Missed', label: 'Court & Bring-Up Dates' },
            { value: 'Compliant', label: 'Client Trust Accounting' },
            { value: '1-Click', label: 'Advocate Fee Notes' },
            { value: 'Vault', label: 'Secure Matter Documents' },
        ],
        painPoints: [
            { problem: 'Missed court mentions or bring-up dates buried in physical diaries', solution: 'Automated court diary alerts remind assigned advocates days in advance of every mention and hearing.' },
            { problem: 'Mixing client trust disbursements with firm operating funds', solution: 'Strict separation of Client Trust Ledgers and Office Accounts with full transaction audit trails.' },
            { problem: 'Slow preparation of itemized legal fee notes and conveyancing statements', solution: 'Generate branded Advocate Fee Notes, disbursements, and stamped client receipts in seconds.' },
        ],
        features: [
            { title: 'Matter & Case Registry', desc: 'Organize litigation, conveyancing, commercial, and family matters with status timelines.', tag: 'Matters' },
            { title: 'Court Diary & Bring-Up Alerts', desc: 'Track court dates, filing deadlines, and assigned advocates with automated reminders.', tag: 'Diary' },
            { title: 'Client Trust & Office Accounting', desc: 'Maintain compliant client deposit ledgers, disbursements, and office fee collections.', tag: 'Trust Ledger' },
            { title: 'Advocate Fee Notes & Billing', desc: 'Issue professional fee notes with VAT, disbursements, and M-Pesa/bank payment tracking.', tag: 'Billing' },
            { title: 'Document & Agreement Vault', desc: 'Store pleadings, titles, sale agreements, and templates securely per matter.', tag: 'Documents' },
            { title: 'Client Portal & Updates', desc: 'Keep corporate and individual clients informed on case milestones and fee statements.', tag: 'Client Care' },
        ],
        workflowSteps: [
            { step: '01', title: 'Open Matter File', desc: 'Log client details, opposing party, case number, and lead advocate.' },
            { step: '02', title: 'Schedule Court Dates', desc: 'Add mentions, hearings, and filing tasks with automatic alerts.' },
            { step: '03', title: 'Track Trust & Disbursements', desc: 'Record client deposits, court filing fees, and billable activities.' },
            { step: '04', title: 'Issue Fee Note & Close', desc: 'Generate stamped Advocate Fee Notes and archive the complete case file.' },
        ],
        roleBenefits: [
            { role: 'Managing Partners', points: ['Firm-wide case & billing overview', 'Compliant Trust Account oversight', 'Advocate workload visibility'] },
            { role: 'Associates & Clerks', points: ['Clear daily court diary', 'Instant document access', 'Easy disbursement logging'] },
            { role: 'Clients', points: ['Transparent fee & trust statements', 'Timely case progress updates', 'Official stamped receipts'] },
        ],
        faqs: [
            { q: 'Does LexLink separate Client Trust Accounts from Office Accounts?', a: 'Yes. Client trust monies and disbursements are tracked independently from firm operating revenue and expenses.' },
        ],
        heroFeedTitle: 'Law Firm Matter Desk • Live',
        heroFeedBadge: 'Trust Ledger Compliant',
        heroFeed: [
            { label: 'COURT', title: 'HCCC No. 412/2025 • Mention Tomorrow', sub: 'Milimani Commercial • Adv. Wanjiru', status: 'Alert Sent ✓' },
            { label: 'TRUST', title: 'Conveyancing Deposit KES 2.4M', sub: 'Matter #CV-088 • Client Trust Ledger', status: 'Reconciled' },
            { label: 'FEE NOTE', title: 'Itemized Advocate Fee Note #FN-219', sub: 'Professional Fees + Disbursements', status: 'PDF Sent' },
            { label: 'DOCS', title: 'Signed Sale Agreement Uploaded', sub: 'Encrypted Matter Vault • Verified', status: 'Archived ✓' },
        ],
        demoMessage: 'Interested in LexLink Legal (Law Firm & Matter Management System).',
        registerModuleId: 'legal',
    },

    civil: {
        slug: 'civil',
        category: 'Enterprise',
        name: 'CivicWorks Hub — Construction & Engineering OS',
        shortName: 'Civil Works',
        directUrl: '/civil-works',
        aliases: ['civil-works', 'civil', 'construction'],
        subdomain: 'civil.eduai.co.ke',
        badge: 'Site & Yard Operations OS',
        tagline: 'Project Costing, Heavy Equipment Logs, Material Issuance & Site Staff Duty Rotas',
        heroHeadline: 'Deliver Construction Projects',
        heroHighlight: 'On Budget & On Schedule.',
        heroDescription:
            'Control every site, yard, and machinery asset in real time. Track excavator/tipper fuel and hours, manage cement/steel site deliveries against BOQ budgets, log casual & artisan daily attendance, and prevent material shrinkage.',
        accentColor: 'amber',
        accentHex: '#d97706',
        stats: [
            { value: 'Live BOQ', label: 'Budget vs. Site Spend' },
            { value: 'Machinery', label: 'Fuel & Hours Tracking' },
            { value: 'Site Staff', label: 'Daily Casuals & Payroll' },
            { value: '100%', label: 'Material Delivery Proof' },
        ],
        painPoints: [
            { problem: 'Cost overruns discovered only after project funds are already exhausted', solution: 'Real-time site expense and material tracking compares actual spend against BOQ budgets daily.' },
            { problem: 'Unmonitored heavy machinery fuel consumption and idle yard equipment', solution: 'Digital equipment logs track operating hours, fuel issued, servicing, and site deployment per machine.' },
            { problem: 'Ghost workers on manual casual labor sheets at remote sites', solution: 'Verified site attendance rotas feed directly into weekly casual wage sheets.' },
        ],
        features: [
            { title: 'Project & Site Cost Tracking', desc: 'Monitor materials, labor, subcontractor bills, and milestones per active construction site.', tag: 'Projects' },
            { title: 'Heavy Equipment & Yard Logs', desc: 'Track excavators, mixers, tippers, fuel consumption, and maintenance schedules.', tag: 'Machinery' },
            { title: 'Site Material Requisitions & GRNs', desc: 'Approve cement, ballast, and steel orders and verify physical site delivery.', tag: 'Materials' },
            { title: 'Artisan & Casual Duty Rotas', desc: 'Log daily site attendance and generate accurate weekly casual wage schedules.', tag: 'Labor' },
            { title: 'Subcontractor & LPO Management', desc: 'Issue official LPOs, track milestone certificates, and manage supplier balances.', tag: 'Procurement' },
            { title: 'Executive Multi-Site Dashboard', desc: 'Compare budget burn, progress %, and equipment utilization across all active sites.', tag: 'Analytics' },
        ],
        workflowSteps: [
            { step: '01', title: 'Create Project & BOQ', desc: 'Set up site budgets, milestones, and assigned site engineers.' },
            { step: '02', title: 'Deploy Staff & Equipment', desc: 'Assign machinery and log daily artisan/casual attendance.' },
            { step: '03', title: 'Approve Materials & Fuel', desc: 'Control site requisitions, deliveries, and machine fuel logs.' },
            { step: '04', title: 'Track Margin & Bill', desc: 'Generate interim valuation reports and compare actual spend vs. BOQ.' },
        ],
        roleBenefits: [
            { role: 'Directors & Contractors', points: ['Stop site material & fuel leakage', 'Real-time project profitability', 'Multi-site visibility from office'] },
            { role: 'Site Engineers & Foremen', points: ['Fast mobile material requests', 'Clean daily site logs', 'Accurate casual wage sheets'] },
            { role: 'Quantity Surveyors & Finance', points: ['Live BOQ variance alerts', 'Verified supplier LPOs & GRNs', 'Audit-ready project ledgers'] },
        ],
        faqs: [
            { q: 'Can site foremen log daily casuals and material deliveries from their phones?', a: 'Yes. Foremen can submit daily logs, photos, and material receipts right from mobile browsers.' },
        ],
        heroFeedTitle: 'Active Site Operations • Live',
        heroFeedBadge: 'BOQ Cost Guard',
        heroFeed: [
            { label: 'SITE A', title: '200 Bags Cement Delivered (GRN #84)', sub: 'Verified by Foreman • Linked to BOQ', status: 'Received ✓' },
            { label: 'PLANT', title: 'CAT Excavator #EX-02 • 8.5 Hrs', sub: '110L Diesel Logged • Service in 40 Hrs', status: 'Active' },
            { label: 'LABOR', title: '34 Artisans & Casuals Clocked In', sub: 'Weekly Wage Sheet Auto-Updated', status: 'Verified' },
            { label: 'BUDGET', title: 'Phase 2 Spend: 68% of BOQ', sub: 'Milestone 74% Complete • Under Budget', status: 'On Track ✓' },
        ],
        demoMessage: 'Interested in CivicWorks Hub (Construction, Yard & Civil Works Management).',
        registerModuleId: 'civil',
    },

    logistics: {
        slug: 'logistics',
        category: 'Enterprise',
        name: 'Logistics Sync — Fleet & Freight OS',
        shortName: 'Logistics Sync',
        directUrl: '/logistics',
        aliases: ['logistics', 'freight', 'fleet'],
        subdomain: 'logistics.eduai.co.ke',
        badge: 'Fleet & Freight Control OS',
        tagline: 'Fleet Dispatch, Digital Waybills, Proof of Delivery, Fuel Logs & Client Billing',
        heroHeadline: 'Track Every Truck, Load &',
        heroHighlight: 'Delivery Proof in Real Time.',
        heroDescription:
            'Streamline haulage, courier, and distribution fleets. Dispatch trucks with digital waybills, capture driver proof-of-delivery (POD), monitor trip fuel & per-diem expenses, and invoice corporate clients the moment cargo arrives.',
        accentColor: 'sky',
        accentHex: '#0284c7',
        stats: [
            { value: 'Live Trip', label: 'Dispatch to POD Tracking' },
            { value: 'Waybills', label: 'Digital Consignment Notes' },
            { value: 'Per Truck', label: 'Fuel & Profit Analytics' },
            { value: '1-Click', label: 'POD-to-Client Invoicing' },
        ],
        painPoints: [
            { problem: 'Lost paper delivery notes delaying corporate client invoicing for weeks', solution: 'Digital waybills and mobile POD capture unlock immediate client invoicing upon delivery.' },
            { problem: 'Unclear profitability per truck after fuel, driver allowances, and tyre repairs', solution: 'Every trip links freight revenue directly against fuel, tolls, driver per-diem, and maintenance.' },
            { problem: 'Constant phone calls asking drivers where cargo currently is', solution: 'Live trip status milestones (Loaded → In Transit → Delivered) keep dispatchers and clients updated.' },
        ],
        features: [
            { title: 'Trip Dispatch & Digital Waybills', desc: 'Assign trucks, trailers, and drivers with printable QR waybills and cargo manifests.', tag: 'Dispatch' },
            { title: 'Proof of Delivery (POD) Capture', desc: 'Drivers upload signed delivery confirmation so finance can bill clients immediately.', tag: 'POD' },
            { title: 'Per-Vehicle Fuel & Maintenance', desc: 'Monitor km/litre efficiency, tyre changes, NTSA/insurance renewals, and repair costs.', tag: 'Fleet Health' },
            { title: 'Warehouse & Consignment Sync', desc: 'Track parcels and pallets from warehouse intake to final route dispatch.', tag: 'Warehouse' },
            { title: 'Corporate Freight Invoicing', desc: 'Convert completed trips into branded PDF invoices with attached waybill references.', tag: 'Billing' },
            { title: 'Route Profitability Reports', desc: 'Identify your most profitable corridors, clients, and fleet vehicles at a glance.', tag: 'Analytics' },
        ],
        workflowSteps: [
            { step: '01', title: 'Create Consignment', desc: 'Log shipper, receiver, cargo weight, agreed freight rate, and route.' },
            { step: '02', title: 'Dispatch Truck & Driver', desc: 'Issue digital waybill and approve trip fuel/allowance voucher.' },
            { step: '03', title: 'Confirm Delivery (POD)', desc: 'Capture recipient sign-off and delivery timestamp on arrival.' },
            { step: '04', title: 'Invoice & Measure Profit', desc: 'Bill client automatically and view net trip margin per truck.' },
        ],
        roleBenefits: [
            { role: 'Fleet Owners', points: ['Exact net profit per truck & route', 'Faster corporate payment cycles', 'Prevent fuel & tyre abuse'] },
            { role: 'Dispatchers', points: ['Live view of idle vs. active trucks', 'Zero lost waybills', 'Quick client status updates'] },
            { role: 'Corporate Clients', points: ['Reliable delivery updates', 'Verified POD attachments', 'Clean monthly freight statements'] },
        ],
        faqs: [
            { q: 'Does Logistics Sync track vehicle compliance renewals like insurance and NTSA inspection?', a: 'Yes. Automated reminders alert your fleet manager before insurance, speed governor, or inspection dates expire.' },
        ],
        heroFeedTitle: 'Fleet Dispatch Board • Live',
        heroFeedBadge: '18 Trucks Active',
        heroFeed: [
            { label: 'TRIP #409', title: 'Mombasa → Nairobi • KDM 902P', sub: '28T Container • Waybill #WB-8812', status: 'In Transit' },
            { label: 'POD ✓', title: 'Nakuru Depot Delivery Signed', sub: 'Auto-Converted to Client Invoice #INV-712', status: 'Billed ✓' },
            { label: 'FUEL', title: 'KCP 118B • 420L Trip Voucher', sub: 'Efficiency: 3.4 km/L (Normal)', status: 'Verified' },
            { label: 'COMPLIANCE', title: 'Trailer ZG 4410 Inspection', sub: 'Renewal Due in 14 Days', status: 'Reminder' },
        ],
        demoMessage: 'Interested in Logistics Sync (Fleet, Dispatch & Freight Management).',
        registerModuleId: 'logistics',
    },

    tourism: {
        slug: 'tourism',
        category: 'Enterprise',
        name: 'Tourism & Hospitality Hub',
        shortName: 'Tourism & Resorts',
        directUrl: '/tourism',
        aliases: ['tourism', 'hospitality', 'hotel', 'resort', 'safari'],
        subdomain: 'tourism.eduai.co.ke',
        badge: 'Hospitality & Safari OS',
        tagline: 'Room & Safari Bookings, Itinerary Planner, Guest Folios, Restaurant POS & M-Pesa',
        heroHeadline: 'Delight Every Guest From',
        heroHighlight: 'Booking to Five-Star Checkout.',
        heroDescription:
            'Built for Kenyan hotels, lodges, camps, and tour operators. Manage room occupancy and safari itineraries, take direct online bookings, track restaurant/bar guest folios, coordinate tour vehicles, and settle bills cleanly via M-Pesa, card, or USD/KES.',
        accentColor: 'emerald',
        accentHex: '#059669',
        stats: [
            { value: 'Live Map', label: 'Room & Tent Occupancy' },
            { value: 'Multi-FX', label: 'KES & USD Guest Billing' },
            { value: 'Itineraries', label: 'Safari & Tour Planner' },
            { value: 'Direct Web', label: 'Zero-Commission Storefront' },
        ],
        painPoints: [
            { problem: 'Double-booked rooms or safari vans during peak tourist season', solution: 'Real-time occupancy calendar and tour vehicle allocation prevent overlaps automatically.' },
            { problem: 'Messy checkout when combining room nights, bar/restaurant tabs, and excursions', solution: 'Unified Guest Folio consolidates accommodation, dining, and activities into one crisp invoice.' },
            { problem: 'Paying high OTA commissions with no direct online booking storefront', solution: 'Built-in Hospitality Storefront lets guests browse rooms/packages and book directly.' },
        ],
        features: [
            { title: 'Room, Cottage & Tent Calendar', desc: 'Visual front-desk grid for check-ins, check-outs, housekeeping status, and seasonal rates.', tag: 'Front Desk' },
            { title: 'Safari & Tour Itinerary Builder', desc: 'Build day-by-day safari packages with park fees, guides, vehicles, and instant client quotes.', tag: 'Tours' },
            { title: 'Unified Guest Folio & Multi-Currency', desc: 'Bill in KES or USD across rooms, restaurant, bar, and spa with M-Pesa & card receipts.', tag: 'Billing' },
            { title: 'Direct Online Hospitality Storefront', desc: 'Showcase rooms, amenities, and safari deals online to capture commission-free bookings.', tag: 'Bookings' },
            { title: 'Housekeeping & Kitchen Stock Sync', desc: 'Coordinate room turnovers and track kitchen/bar inventory consumption.', tag: 'Operations' },
            { title: 'Guest Feedback & Repeat CRM', desc: 'Collect checkout ratings and send seasonal offers to past guests and travel agents.', tag: 'Guest Care' },
        ],
        workflowSteps: [
            { step: '01', title: 'Publish Rooms & Packages', desc: 'Set seasonal room rates, safari itineraries, and high-res photos.' },
            { step: '02', title: 'Confirm Bookings', desc: 'Capture direct web, phone, or agent bookings with deposit tracking.' },
            { step: '03', title: 'Manage Stay & Dining', desc: 'Post restaurant/activity charges directly to the guest folio.' },
            { step: '04', title: 'Express Checkout', desc: 'Settle balance in KES/USD or M-Pesa and print stamped receipt.' },
        ],
        roleBenefits: [
            { role: 'Hotel & Lodge Owners', points: ['Maximize occupancy & direct bookings', 'Zero bar/restaurant billing leakage', 'Clear daily RevPAR & profit'] },
            { role: 'Front Desk & Tour Guides', points: ['Fast 1-minute check-ins', 'Clear daily safari dispatch sheets', 'Instant housekeeping status'] },
            { role: 'Guests', points: ['Smooth online booking experience', 'Clear itemized checkout folio', 'Personalized hospitality'] },
        ],
        faqs: [
            { q: 'Can tour operators use it without hotel rooms?', a: 'Yes. Tour companies can use the Safari Itinerary Planner, vehicle dispatch, and multi-currency client invoicing standalone.' },
        ],
        heroFeedTitle: 'Hospitality Front Desk • Live',
        heroFeedBadge: '86% Occupancy',
        heroFeed: [
            { label: 'CHECK-IN', title: 'Deluxe Villa #04 • 3 Nights', sub: 'Deposit Paid • Welcome Transfer Assigned', status: 'Arrived ✓' },
            { label: 'SAFARI', title: '3-Day Maasai Mara Package', sub: 'Land Cruiser #02 • Guide: Samuel', status: 'Confirmed' },
            { label: 'FOLIO', title: 'Room #12 • Dinner & Spa Posted', sub: 'Running Balance: USD 480 / KES 62k', status: 'Updated' },
            { label: 'BOOKING', title: 'Direct Web Reservation #BK-912', sub: 'Zero OTA Commission • M-Pesa Deposit', status: 'Confirmed ✓' },
        ],
        demoMessage: 'Interested in Tourism & Hospitality Hub (Hotels, Resorts & Tour Operators).',
        registerModuleId: 'tourism',
    },

    community: {
        slug: 'community',
        category: 'Enterprise',
        name: 'Community & Welfare Hub',
        shortName: 'Community Hub',
        directUrl: '/community',
        aliases: ['community', 'estate', 'welfare', 'chama', 'church'],
        subdomain: 'community.eduai.co.ke',
        badge: 'Member & Welfare OS',
        tagline: 'Member Registry, Monthly Contributions, Estate Service Charge, Events & Announcements',
        heroHeadline: 'Transparent Governance for',
        heroHighlight: 'Estates, Chamas & Associations.',
        heroDescription:
            'Unify gated estates, welfare groups, churches, and professional associations. Maintain a verified member directory, collect monthly dues or project contributions via M-Pesa with automatic receipts, manage visitor security, and publish official financial reports.',
        accentColor: 'violet',
        accentHex: '#7c3aed',
        stats: [
            { value: '100%', label: 'Transparent Member Ledger' },
            { value: 'M-Pesa', label: 'Auto Dues Reconciliation' },
            { value: 'Broadcast', label: 'Instant Member SMS' },
            { value: 'Events', label: 'AGM & RSVP Management' },
        ],
        painPoints: [
            { problem: 'Treasurers spending weekends manually updating Excel contribution sheets', solution: 'M-Pesa Paybill contributions post straight to each member’s ledger with instant SMS receipts.' },
            { problem: 'Low member trust when financial reports are delayed or unclear', solution: 'Publish real-time income, expenditure, and project contribution summaries for total transparency.' },
            { problem: 'Disorganized AGM attendance, estate security logs, and announcements', solution: 'Central Community Hub handles announcements, event RSVPs, polls, and gate visitor logs.' },
        ],
        features: [
            { title: 'Verified Member & Household Registry', desc: 'Organize members by house/plot number, committee, or membership tier.', tag: 'Registry' },
            { title: 'M-Pesa Dues & Contribution Ledger', desc: 'Track monthly service charges, welfare dues, and special project pledges automatically.', tag: 'Contributions' },
            { title: 'Transparent Financial Reports', desc: 'Share clean monthly income vs. expenditure statements with committee and members.', tag: 'Trust' },
            { title: 'Events, AGMs & RSVPs', desc: 'Schedule meetings, track attendance, and share minutes digitally.', tag: 'Events' },
            { title: 'Bulk SMS & Notice Board', desc: 'Send urgent security alerts, water/power notices, or payment reminders in 1 click.', tag: 'Comms' },
            { title: 'Estate Gate Visitor Security', desc: 'Optional digital gate kiosk for logging estate visitors and service vehicles.', tag: 'Security' },
        ],
        workflowSteps: [
            { step: '01', title: 'Import Member List', desc: 'Upload member names, phone numbers, and house/member IDs from Excel.' },
            { step: '02', title: 'Set Dues or Projects', desc: 'Configure monthly service charges or one-off welfare drives.' },
            { step: '03', title: 'Collect via M-Pesa', desc: 'Members pay easily; balances and receipts update automatically.' },
            { step: '04', title: 'Share Reports & Updates', desc: 'Publish transparent financial summaries and AGM notices.' },
        ],
        roleBenefits: [
            { role: 'Treasurers & Chairs', points: ['Zero manual reconciliation', 'Instant defaulter follow-up SMS', 'Audit-ready AGM reports'] },
            { role: 'Estate Security', points: ['Verified resident directory', 'Digital visitor & delivery logs', 'Fast incident reporting'] },
            { role: 'Members & Residents', points: ['Instant contribution receipts', 'Full visibility of group funds', 'Never miss community updates'] },
        ],
        faqs: [
            { q: 'Can churches, chamas, and residents associations all use Community Hub?', a: 'Yes. Labels and contribution categories are flexible for gated estates, welfare groups, chamas, clubs, and faith communities.' },
        ],
        heroFeedTitle: 'Community Ledger • Live',
        heroFeedBadge: 'Transparent Governance',
        heroFeed: [
            { label: 'DUES', title: 'House #42 • Service Charge Paid', sub: 'M-Pesa KES 5,000 • Receipt Sent', status: 'Cleared ✓' },
            { label: 'PROJECT', title: 'Solar Streetlights Fund', sub: 'KES 485,000 / 600,000 Collected', status: '81% Funded' },
            { label: 'NOTICE', title: 'Quarterly AGM Notice Sent', sub: 'Delivered to 186 Registered Members', status: 'SMS + Portal' },
            { label: 'SECURITY', title: 'Estate Gate • 24 Visitors Logged', sub: 'All Host Approvals Verified', status: 'Secure ✓' },
        ],
        demoMessage: 'Interested in Community & Welfare Hub (Estates, Associations & Groups).',
        registerModuleId: 'community',
    },

    campaign: {
        slug: 'campaign',
        category: 'Enterprise',
        name: 'Campaign AI — Political & Mobilization OS',
        shortName: 'Campaign AI',
        directUrl: '/campaign',
        aliases: ['campaign', 'politics', 'mobilization'],
        subdomain: 'campaign.eduai.co.ke',
        badge: 'Data-Driven Campaign OS',
        tagline: 'Ward & Polling-Station Mapping, Supporter Mobilization, Field Agents & Targeted SMS',
        heroHeadline: 'Win Ground Operations With',
        heroHighlight: 'Ward-Level Intelligence.',
        heroDescription:
            'Organize modern grassroots mobilization across counties, constituencies, and wards. Build a verified supporter network, coordinate polling-station agents, run targeted ward-level SMS/WhatsApp outreach, and track campaign budgets cleanly.',
        accentColor: 'rose',
        accentHex: '#e11d48',
        stats: [
            { value: 'Ward Map', label: 'Polling-Station Analytics' },
            { value: 'Agents', label: 'Live Field Coordination' },
            { value: 'Targeted', label: 'Ward-Level Bulk SMS' },
            { value: 'Portal', label: 'Supporter Self-Join Link' },
        ],
        painPoints: [
            { problem: 'Uncoordinated grassroots teams with no real count of verified supporters per ward', solution: 'Supporters join via direct ward links; dashboard maps real coverage across every polling center.' },
            { problem: 'Generic mass messages that fail to speak to local ward priorities', solution: 'Segment supporters by ward, youth/women groups, or polling station for hyper-local SMS mobilization.' },
            { problem: 'Opaque campaign spending across dozens of field coordinators', solution: 'Track field disbursements, event budgets, and agent stipends transparently in one ledger.' },
        ],
        features: [
            { title: 'County, Constituency & Ward Mapping', desc: 'Drill down supporter strength and coverage targets down to individual polling stations.', tag: 'Analytics' },
            { title: 'Supporter Self-Join & Mobilizer Tree', desc: 'Share campaign join links and track top mobilizers driving grassroots sign-ups.', tag: 'Growth' },
            { title: 'Targeted Ward-Level Bulk SMS', desc: 'Dispatch rally alerts and manifesto updates filtered by ward or demographic group.', tag: 'Outreach' },
            { title: 'Polling Agent Management', desc: 'Recruit, train, assign, and coordinate verified polling-station agents cleanly.', tag: 'Field Ops' },
            { title: 'Rally & Event Attendance Tracker', desc: 'Plan townhalls and roadshows with coordinator checklists and turnout logs.', tag: 'Events' },
            { title: 'Campaign Budget & Stipend Ledger', desc: 'Monitor printing, logistics, media, and field team disbursements transparently.', tag: 'Finance' },
        ],
        workflowSteps: [
            { step: '01', title: 'Configure Target Area', desc: 'Set up your county, constituency, wards, and polling stations.' },
            { step: '02', title: 'Mobilize & Register', desc: 'Deploy field coordinators and shareable supporter join links.' },
            { step: '03', title: 'Engage by Ward', desc: 'Send targeted SMS rally invites and monitor ward-level growth.' },
            { step: '04', title: 'Coordinate Election Day', desc: 'Assign verified agents to every station with live status reporting.' },
        ],
        roleBenefits: [
            { role: 'Candidates & Secretariat', points: ['Real-time ward strength map', 'Transparent campaign spend', 'Instant supporter mobilization'] },
            { role: 'Ward Coordinators', points: ['Clear mobilization targets', 'Easy mobile supporter sign-up', 'Direct secretariat channel'] },
            { role: 'Supporters & Volunteers', points: ['Fast 1-minute online join', 'Timely local event updates', 'Active manifesto engagement'] },
        ],
        faqs: [
            { q: 'Does Campaign AI include a public supporter join page?', a: 'Yes. Every campaign gets a branded public landing & join page where supporters register directly into their ward.' },
        ],
        heroFeedTitle: 'Grassroots Command • Live',
        heroFeedBadge: 'Ward Analytics Active',
        heroFeed: [
            { label: 'WARD 04', title: '+312 New Verified Supporters Today', sub: 'Top Mobilizer: Team East • 84% Target', status: 'Growing ↑' },
            { label: 'SMS', title: 'Townhall Invite • Central Ward', sub: '4,820 Targeted SMS Dispatched', status: 'Delivered ✓' },
            { label: 'AGENTS', title: '142 / 150 Polling Stations Covered', sub: '8 Stations Remaining for Assignment', status: '95% Ready' },
            { label: 'BUDGET', title: 'Field Logistics Reconciled', sub: 'All Coordinator Vouchers Verified', status: 'Audited ✓' },
        ],
        demoMessage: 'Interested in Campaign AI (Political Campaign & Mobilization Platform).',
        registerModuleId: 'campaign',
    },

    event_photos: {
        slug: 'event_photos',
        category: 'Enterprise',
        name: 'Event Photo Marketplace & Studio OS',
        shortName: 'Event Photos',
        directUrl: '/event-photos',
        aliases: ['event-photos', 'photo-marketplace', 'event_photos', 'photographers'],
        subdomain: 'photos.eduai.co.ke',
        badge: 'Studio OS • Cloud Vault • SMS • Team',
        tagline: 'M-Pesa Cloud Vault (100 GB for KES 300/mo), Automated Studio SMS, Team Roles & Payroll, Selfie Face Search, Prints & Partner Labs',
        heroHeadline: 'Your Complete Photo Studio OS.',
        heroHighlight: 'Cloud Vault, Team, SMS & Sales.',
        heroDescription:
            'Everything an African photography studio needs in one place: 100 GB–2 TB M-Pesa Cloud Vault with payment-locked branded delivery, automated client SMS & promo broadcasts, role-based staff management with job dispatch, production handoffs & payroll, plus Selfie Face Search soft-copy sales and partner Print Labs.',
        accentColor: 'rose',
        accentHex: '#e11d48',
        stats: [
            { value: 'KES 300/mo', label: '100 GB M-Pesa Cloud Vault' },
            { value: 'Auto-SMS', label: 'Gallery Links, Reminders & Promos' },
            { value: '5 Staff Roles', label: 'Dispatch, Queue, Payroll & Audit' },
            { value: 'NCBA Payout', label: 'Owner-Only M-Pesa Withdrawals' },
        ],
        painPoints: [
            {
                problem: 'Google Drive needs a USD card, leaks files before clients clear balances, and compresses nothing safely',
                solution: 'Studio Cloud Vault starts at KES 300/mo via M-Pesa (100 GB–2 TB), serves branded download links with PIN lock, client proofing hearts, RAW backups, and payment-locked downloads.',
            },
            {
                problem: 'Sharing the studio owner password with second shooters and editors risks revenue leaks and accidental deletions',
                solution: 'Invite staff into 5 dedicated roles (Manager, Field Photographer, Editor, Print Desk, Front Desk) with event-scoped access, activity audit logs, and owner-only M-Pesa withdrawals.',
            },
            {
                problem: 'Chasing clients on WhatsApp for bookings, shoot reminders, and print pickups wastes hours every week',
                solution: 'Built-in Studio SMS wallet automatically texts booking confirmations, shoot reminders, payment receipts, Vault delivery links, print-ready alerts, and holiday promo broadcasts.',
            },
        ],
        features: [
            { title: 'Studio Cloud Vault (100 GB–2 TB via M-Pesa)', desc: 'Store RAW (CR2/NEF/ARW/DNG) & HD JPEGs with branded download links, PIN protection, client proofing (hearts), 1-click event archiving, and payment-locked delivery.', tag: 'Online Storage' },
            { title: 'Studio Client SMS & Promo Broadcasts', desc: 'Top up SMS credits via M-Pesa or studio wallet. Auto-send gallery links, booking confirmations, shoot reminders, receipts, print-ready alerts & bulk client promos.', tag: 'Auto-SMS' },
            { title: 'Team Roles, Job Dispatch & Production Queue', desc: 'Invite shooters, editors, print desk & front desk via SMS. Scope event access, check availability conflicts, and track Shooting → RAWs → Editing → Print → Delivered with auto-SMS handoffs.', tag: 'Team & RBAC' },
            { title: 'Staff Payroll, Commissions & Audit Log', desc: 'Set per-shoot, per-photo, sales commission, or monthly retainer rates. Completed shoots auto-accrue to the payout ledger with M-Pesa receipt tracking and private staff "My Earnings".', tag: 'Payroll' },
            { title: 'Selfie Face Search, Soft Copies & Prints', desc: 'Guests scan a QR code and snap a private selfie to find their photos instantly, buying auto-watermarked soft copies alongside 4×6, 5×7, A4, Passports & Framed Prints.', tag: 'AI & Prints' },
            { title: 'Partner Print Labs, Branded Site & CRM', desc: 'Launch your branded studio page with portfolio, M-Pesa deposit bookings, letterhead invoices, and forward uncompressed batches straight to partner Print Labs.', tag: 'Studio CRM' },
        ],
        workflowSteps: [
            { step: '01', title: 'Book, Dispatch & Check Availability', desc: 'Accept M-Pesa deposit bookings on your branded studio page and dispatch shooters/editors via SMS with automatic conflict checks.' },
            { step: '02', title: 'Upload to Cloud Vault & QR Gallery', desc: 'Upload RAWs & HD photos to your M-Pesa Cloud Vault or auto-watermarked Selfie Face Search event gallery.' },
            { step: '03', title: 'Production Handoff & Auto-SMS', desc: 'Track Shooting → RAWs Uploaded → Editing → Print Desk with automatic SMS handoffs to staff and gallery/print alerts to clients.' },
            { step: '04', title: 'Get Paid & Settle Your Crew', desc: 'Clients unlock downloads via M-Pesa; earnings settle into the Owner wallet while completed staff gigs auto-accrue in your Payroll ledger.' },
        ],
        roleBenefits: [
            {
                role: 'Studio Owners & Lead Photographers',
                points: [
                    '100 GB–2 TB M-Pesa Cloud Vault with payment-locked client galleries and branded download links',
                    'Manage staff without sharing your password — withdrawals stay locked to the Studio Owner only',
                    'Automated client SMS reminders, promo broadcasts, full activity audit log & staff payout ledger',
                ],
            },
            {
                role: 'Second Shooters, Editors & Print Desk',
                points: [
                    'Receive SMS job dispatches with venue, call time & gear notes; Accept, Check In & Mark Done from mobile',
                    'Scoped access to assigned events & production queue with 1-click stage handoffs',
                    'Private "My Earnings" view showing pending, approved & paid M-Pesa payouts',
                ],
            },
            {
                role: 'Clients, Couples & Event Guests',
                points: [
                    'Own a 40 GB Personal Memory Vault (KES 150/mo) or 100 GB Family Vault (KES 300/mo) via M-Pesa — no USD card needed',
                    'Back up phone photos & videos with Month/Year timeline, multi-albums, full-screen swipe viewer, PIN lock & lost-phone recovery',
                    'Save studio galleries in 1 tap, heart favourites for album printing, and find event photos via private Selfie Face Search',
                ],
            },
        ],
        faqs: [
            { q: 'How does Studio Cloud Vault pricing and M-Pesa billing work?', a: 'Plans start at KES 300/month for 100 GB (up to 2 TB for RAW archives). Pay via 1-tap M-Pesa STK Push or auto-renew directly from your Photo Studio wallet earnings — no USD credit card needed.' },
            { q: 'Can my editors and second shooters use the system without seeing my money?', a: 'Yes! Invite them under Field Photographer, Editor, Print Desk, or Front Desk roles. You can restrict shooters/editors to specific assigned events, and M-Pesa withdrawals and studio revenue stay locked to the Studio Owner.' },
            { q: 'How does the Studio SMS engine work?', a: 'New studios receive welcome SMS credits and can top up bundles via M-Pesa or wallet. Enable automatic SMS for booking confirmations, shoot reminders, Vault gallery links, print-ready alerts, or send bulk promo broadcasts to past clients.' },
            { q: 'How are staff payments and commissions tracked?', a: 'Set each team member as Per Shoot, Per Photo, Sales Commission %, or Monthly Retainer. When a paid job is marked completed, it auto-accrues in the Payroll & Payouts ledger where the Owner marks it Paid with an M-Pesa reference and automatic SMS receipt.' },
            { q: 'How can any client enroll for the Personal Memory Vault Client Portal?', a: 'Clients can enroll in under 60 seconds: open any studio delivery gallery link and tap "Get 40 GB · KES 150/mo" (or 100 GB Family at KES 300/mo), enter an M-Pesa phone number + optional 4-digit PIN, and confirm the STK Push. All studio photos copy instantly with zero re-uploading, and the private portal link is texted via SMS. If you ever switch phones or lose the link, recover your vault anytime by phone number + PIN.' },
        ],
        heroFeedTitle: 'Live Photo Studio OS Stream',
        heroFeedBadge: 'Vault • SMS • Team • Sales',
        heroFeed: [
            { label: 'Cloud Vault', title: 'Studio Pro 250 GB • Branded Vault Live', sub: 'Payment-Locked Gallery + PIN • Paid KES 750 via M-Pesa', status: 'Vault Active ✓' },
            { label: 'Team Dispatch', title: 'Second Shooter & Editor Assigned', sub: 'Auto-SMS Dispatch Sent • Scoped to Wedding Gallery', status: 'Checked In ✓' },
            { label: 'Production Queue', title: 'RAWs Uploaded → Edits Ready', sub: 'Editor Handed Off to Print Desk • Auto-SMS Notified', status: 'In Print ✓' },
            { label: 'Staff Payroll', title: 'Shoot Fee KES 3,500 Accrued & Paid', sub: 'Owner Marked Paid • M-Pesa SMS Receipt Sent to Crew', status: 'Settled ✓' },
        ],
        demoMessage: 'Hello EduAI team, I would like a live walkthrough of the Event Photo Marketplace & Branded Photographer Studio.',
        registerModuleId: 'event_photos',
    },
};

export const EDUCATION_MODULES_ORDER: ModuleSlug[] = [
    'finance',
    'transport',
    'academics',
    'library',
    'inventory',
    'attendance',
    'hr_payroll',
    'parent_portal',
    'alumni',
    'ds',
];

export const ENTERPRISE_MODULES_ORDER: ModuleSlug[] = [
    'his',
    'property',
    'retail',
    'coop',
    'fuel',
    'autoservice',
    'showroom',
    'legal',
    'civil',
    'logistics',
    'tourism',
    'community',
    'campaign',
    'event_photos',
];

export const SHOWCASE_MODULES_ORDER: ModuleSlug[] = [
    ...EDUCATION_MODULES_ORDER,
    ...ENTERPRISE_MODULES_ORDER,
];

export const resolveModuleSlugFromLocation = (): ModuleSlug | null => {
    if (typeof window === 'undefined') return null;
    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const cleanPath = path.replace(/^\/module\//, '/').replace(/^\//, '');
    const viewParam = (new URLSearchParams(window.location.search).get('view') || '').toLowerCase().replace(/^module-/, '');

    const allSlugs = Object.keys(MODULE_LANDING_CATALOG) as ModuleSlug[];
    for (const slug of allSlugs) {
        if (slug === 'transport') continue; // Handled by dedicated TransportLandingPage route
        const mod = MODULE_LANDING_CATALOG[slug];
        const subPrefix = mod.subdomain.split('.')[0];
        if (
            host === mod.subdomain ||
            host.startsWith(`${subPrefix}.`) ||
            mod.aliases.includes(cleanPath) ||
            mod.aliases.includes(viewParam) ||
            cleanPath === slug ||
            viewParam === slug
        ) {
            return slug;
        }
    }
    return null;
};
