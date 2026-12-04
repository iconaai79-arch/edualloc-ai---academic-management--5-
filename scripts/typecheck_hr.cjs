const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/hrPayrollUtils.ts',
    'src/utils/hrPayrollUtils.test.ts',
    'src/components/HR/HRManager.tsx',
    'src/components/HR/BiometricAttendanceDashboard.tsx',
    'src/components/HR/PayrollEngine.tsx',
    'src/components/HR/SmartHRPayrollImporterModal.tsx',
    'src/components/HR/AllowanceDeductionManager.tsx',
    'src/components/HR/EmployeeDocumentsModal.tsx',
    'src/components/HR/StatutoryTaxSettingsModal.tsx',
    'src/components/HR/HROfficerView.tsx',
    'src/components/TeacherHRMobilePortal.tsx',
    'src/components/SupportStaffViews.tsx',
    'src/components/staff/SupportStaffMobileApp.tsx',
    'src/components/his/StaffAttendanceView.tsx',
    'src/components/Finance/EduStaffSaccoManager.tsx',
    'src/components/Finance/StaffSaccoSelfServicePanel.tsx',
];

const configPath = ts.findConfigFile('./', ts.sys.fileExists, 'tsconfig.json');
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, './');
const program = ts.createProgram(tsTargets, parsed.options);
const targetSet = new Set(tsTargets.map(t => path.resolve(t)));
const diags = ts
    .getPreEmitDiagnostics(program)
    .filter(d => d.file && targetSet.has(path.resolve(d.file.fileName)));

if (diags.length > 0) {
    for (const d of diags) {
        const pos = d.file.getLineAndCharacterOfPosition(d.start || 0);
        console.error(
            `${path.relative('.', d.file.fileName)}:${pos.line + 1}:${pos.character + 1} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`
        );
    }
    process.exit(1);
}
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} HR & Payroll files.`);

const bundleEntries = [
    'src/components/HR/HRManager.tsx',
    'src/components/HR/PayrollEngine.tsx',
    'src/components/HR/BiometricAttendanceDashboard.tsx',
    'src/components/TeacherHRMobilePortal.tsx',
    'src/components/staff/SupportStaffMobileApp.tsx',
];

Promise.all(
    bundleEntries.map(async entry => {
        const res = await esbuild.build({
            entryPoints: [entry],
            bundle: true,
            write: false,
            format: 'esm',
            jsx: 'automatic',
            external: ['react', 'react-dom', 'xlsx', 'lucide-react', 'jspdf', 'jspdf-autotable'],
        });
        if (res.warnings.length > 0) {
            throw new Error(`Bundle warnings in ${entry}: ${JSON.stringify(res.warnings)}`);
        }
        return entry;
    })
)
    .then(entries => {
        console.log(`Bundle check passed: all ${entries.length} HR & Payroll components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
