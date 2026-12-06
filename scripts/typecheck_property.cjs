const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/propertyUtils.ts',
    'src/utils/propertyUtils.test.ts',
    'src/components/PropertyManagementView.tsx',
    'src/components/LandlordPortalView.tsx',
    'src/components/PropertyMarketplaceView.tsx',
    'src/components/TenantPortalView.tsx',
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} Property Management files.`);

const bundleEntries = [
    'src/components/PropertyManagementView.tsx',
    'src/components/LandlordPortalView.tsx',
    'src/components/PropertyMarketplaceView.tsx',
    'src/components/TenantPortalView.tsx',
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
        console.log(`Bundle check passed: all ${entries.length} Property Management components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
