const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const hisComponents = fs
    .readdirSync('src/components/his')
    .filter(f => f.endsWith('.ts') || f.endsWith('.tsx'))
    .map(f => path.join('src/components/his', f).replace(/\\/g, '/'));

const tsTargets = [
    'src/utils/hisUtils.ts',
    'src/utils/hisUtils.test.ts',
    'src/utils/hisFeeUtils.ts',
    ...hisComponents,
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} HIS files.`);

const bundleEntries = [
    'src/components/his/HealthCoreView.tsx',
    'src/components/his/DoctorDashboard.tsx',
    'src/components/his/NursePortalView.tsx',
    'src/components/his/HISBillingView.tsx',
    'src/components/his/PharmacyView.tsx',
    'src/components/his/ModernPharmacyManager.tsx',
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
        console.log(`Bundle check passed: all ${entries.length} HIS components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
