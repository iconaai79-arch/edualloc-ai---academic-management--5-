const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/inventoryPureUtils.ts',
    'src/utils/inventorySync.ts',
    'src/utils/storeHours.ts',
    'src/utils/inventoryUtils.test.ts',
    'src/components/Finance/ProcurementHub.tsx',
    'src/components/ProcurementManager.tsx',
    'src/components/StoreIssuanceManager.tsx',
    'src/components/StoreItemForm.tsx',
    'src/components/SmartInventoryImporterModal.tsx',
    'src/components/SupplierView.tsx',
    'src/components/CountyInventoryRadar.tsx',
    'src/components/CountySchoolStockRadar.tsx',
    'src/components/public/SchoolStorefrontView.tsx',
    'src/components/retail/RetailInventoryManager.tsx',
    'src/components/retail/RetailRequisitions.tsx',
    'src/components/retail/RetailStockActionHistory.tsx',
    'src/components/retail/RetailStockReceipts.tsx',
    'src/components/retail/RetailStockTransfers.tsx',
    'src/components/retail/RetailStoresManager.tsx',
    'src/components/retail/SmartRetailInventoryImporterModal.tsx',
    'src/components/retail/StoreConfigManager.tsx',
    'src/components/retail/StoreOperationHoursConfig.tsx',
    'src/components/retail/SupplierForm.tsx',
    'src/components/retail/TenantStorefrontView.tsx',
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} Inventory & Procurement files.`);

const bundleEntries = [
    'src/components/Finance/ProcurementHub.tsx',
    'src/components/retail/RetailInventoryManager.tsx',
    'src/components/retail/RetailStockActionHistory.tsx',
    'src/components/retail/TenantStorefrontView.tsx',
    'src/components/StoreIssuanceManager.tsx',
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
        console.log(`Bundle check passed: all ${entries.length} Inventory & Procurement components bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
