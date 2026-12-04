const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/academicUtils.ts',
    'src/utils/academicUtils.test.ts',
    'src/utils/academicSubjectUtils.ts',
    'src/utils/academicSubjectUtils.test.ts',
    'src/utils/examAnalyticsUtils.ts',
    'src/utils/examAnalyticsUtils.test.ts',
    'src/components/common/KenyanOfficialStamp.tsx',
    'src/components/Academics/MarkInputCell.tsx',
    'src/components/Academics/ExamOverviewPrintModal.tsx',
    'src/components/Academics/CBCReportCard.tsx',
    'src/components/Academics/StudentProgressReportView.tsx',
    'src/components/Academics/StudentClearanceSheet.tsx',
    'src/components/Academics/AcademicTranscriptView.tsx',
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} Academics files.`);

// Syntax & zero-warning checks for large Academics components
const syntaxTargets = [
    'src/components/Academics/ExamOverviewDashboard.tsx',
    'src/components/Academics/ExamUnitsManager.tsx',
    'src/components/Academics/AcademicReportsHub.tsx',
    'src/components/Academics/BroadsheetReportView.tsx',
    'src/components/Academics/OfficialResultSlipView.tsx',
    'src/components/Academics/FuturisticReportCardView.tsx',
    'src/components/Academics/LessonsAllocationManager.tsx',
];

for (const file of syntaxTargets) {
    if (!fs.existsSync(file)) {
        console.error(`Missing Academics file: ${file}`);
        process.exit(1);
    }
    const code = fs.readFileSync(file, 'utf8');
    const res = esbuild.transformSync(code, { loader: 'tsx', jsx: 'automatic' });
    if (res.warnings.length > 0) {
        console.error(`esbuild warnings in ${file}:`, res.warnings);
        process.exit(1);
    }
    console.log(`Syntax check passed: ${file} (0 warnings)`);
}

// Bundle-verify upgraded Academics report & extracted UI components
const bundleEntries = [
    'src/components/Academics/MarkInputCell.tsx',
    'src/components/Academics/ExamOverviewPrintModal.tsx',
    'src/components/Academics/CBCReportCard.tsx',
    'src/components/Academics/StudentProgressReportView.tsx',
    'src/components/Academics/StudentClearanceSheet.tsx',
    'src/components/Academics/AcademicTranscriptView.tsx',
    'src/components/Academics/OfficialResultSlipView.tsx',
    'src/components/Academics/BroadsheetReportView.tsx',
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
        console.log(`Bundle check passed: all ${entries.length} Academics report components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
