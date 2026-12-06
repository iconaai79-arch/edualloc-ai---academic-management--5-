const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/dsUtils.ts',
    'src/utils/dsUtils.test.ts',
    'src/services/DrivingSchoolContext.tsx',
    'src/components/ds/dsExcelExport.ts',
    'src/components/ds/dsExcelImport.ts',
    'src/components/ds/DrivingSchoolManager.tsx',
    'src/components/ds/DSStudentPortal.tsx',
    'src/components/ds/DSStaffManager.tsx',
    'src/components/ds/DSAnalyticsView.tsx',
    'src/components/ds/DSBroadcasterView.tsx',
    'src/components/ds/DSCompleteExcelImportModal.tsx',
    'src/components/ds/DSExcelExportModal.tsx',
    'src/components/ds/DSFinanceFeeds.tsx',
    'src/components/ds/DSReportsView.tsx',
    'src/components/ds/PublicInvoiceView.tsx',
    'src/components/ds/PublicQuotationView.tsx',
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} Driving School files.`);

const bundleEntries = [
    'src/components/ds/DrivingSchoolManager.tsx',
    'src/components/ds/DSStudentPortal.tsx',
    'src/components/ds/DSStaffManager.tsx',
    'src/components/ds/DSAnalyticsView.tsx',
    'src/components/ds/DSReportsView.tsx',
];

Promise.all(
    bundleEntries.map(async entry => {
        const res = await esbuild.build({
            entryPoints: [entry],
            bundle: true,
            write: false,
            format: 'esm',
            jsx: 'automatic',
            external: ['react', 'react-dom', 'xlsx', 'lucide-react', 'jspdf', 'jspdf-autotable', 'react-webcam'],
        });
        if (res.warnings.length > 0) {
            throw new Error(`Bundle warnings in ${entry}: ${JSON.stringify(res.warnings)}`);
        }
        return entry;
    })
)
    .then(entries => {
        console.log(`Bundle check passed: all ${entries.length} Driving School components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
