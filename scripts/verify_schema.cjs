const fs = require('fs');
const path = require('path');

function walk(dir, exts, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, exts, out);
        } else if (exts.some(ext => entry.name.endsWith(ext))) {
            out.push(full);
        }
    }
    return out;
}

const sqlTables = new Set();
const sqlViews = new Set();
const sqlFiles = walk('database', ['.sql']);

for (const file of sqlFiles) {
    const txt = fs.readFileSync(file, 'utf8');
    const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?"?([a-zA-Z0-9_]+)"?/gi;
    let m;
    while ((m = tableRegex.exec(txt)) !== null) {
        sqlTables.add(m[1].toLowerCase());
    }
    const viewRegex = /CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+(?:public\.)?"?([a-zA-Z0-9_]+)"?/gi;
    while ((m = viewRegex.exec(txt)) !== null) {
        sqlViews.add(m[1].toLowerCase());
    }
}

const criticalTables = [
    // Core platform & auth
    'institutions',
    'users',
    'branches',
    'institution_module_states',
    'mpesa_transactions',
    // Academics & Finance
    'students',
    'student_enrollments',
    'invoices',
    'receipts',
    'expenses',
    'payroll_runs',
    // Library
    'books',
    'library_transactions',
    'library_fines',
    // Transport & Logistics
    'vehicles',
    'transport_bills',
    // Property Management
    'property_management_properties',
    'property_management_leases',
    // County
    'county_school_requisitions',
    // Retail & Layaway
    'retail_inventory_items',
    'retail_stores',
    'retail_layaway_plans',
    'retail_layaway_payments',
    // Driving School
    'ds_students',
    'ds_invoices',
    'ds_payments',
    'ds_lessons',
    // HIS / EduPulse
    'his_patients',
    'his_appointments',
    'his_prescriptions',
];

const missingCritical = criticalTables.filter(t => !sqlTables.has(t) && !sqlViews.has(t));

console.log(
    `Schema scan: ${sqlFiles.length} SQL files, ${sqlTables.size} tables, ${sqlViews.size} views defined.`
);

if (missingCritical.length > 0) {
    console.error('CRITICAL_MISSING_RELATIONS:', missingCritical.join(', '));
    process.exit(1);
}

console.log(
    `Schema parity passed: all ${criticalTables.length} critical core & vertical relations exist in database/ SQL schemas.`
);
