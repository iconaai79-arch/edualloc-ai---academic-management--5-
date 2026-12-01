const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const esbuild = require('esbuild');

const tsTargets = [
    'src/utils/openingBalanceUtils.ts',
    'src/utils/openingBalanceUtils.test.ts',
    'src/utils/financeLedgerUtils.ts',
    'src/utils/financeLedgerUtils.test.ts',
    'src/utils/financialYearLock.ts',
    'src/utils/financialYearLock.test.ts',
    'src/utils/financeDateUtils.ts',
    'src/utils/financeDateUtils.test.ts',
    'src/utils/voteheadAllocationUtils.ts',
    'src/utils/voteheadAllocationUtils.test.ts',
    'src/utils/feeStructureBuilderUtils.ts',
    'src/utils/feeStructureBuilderUtils.test.ts',
    'src/utils/eduSaccoUtils.ts',
    'src/utils/eduSaccoUtils.test.ts',
    'src/components/Finance/EduStaffSaccoManager.tsx',
    'src/components/Finance/StaffSaccoSelfServicePanel.tsx',
    'src/components/SaccoDriverPortalView.tsx',
    'src/components/SaccoMemberStatementModal.tsx',
    'src/components/Finance/ReceiptsLedgerView.tsx',
    'src/components/Finance/CollectionReportsView.tsx',
    'src/components/Finance/OutstandingReportsView.tsx',
    'src/components/Finance/StudentStatementReportView.tsx',
    'src/components/Finance/InvoicesReportView.tsx',
    'src/components/Finance/FinanceHomeOverviewView.tsx',
    'src/components/Finance/PaymentInKindView.tsx',
    'src/components/Finance/BursariesManagerView.tsx',
    'src/components/Finance/GradesStreamsSettingsView.tsx',
    'src/components/Finance/AcademicCalendarSettingsView.tsx',
    'src/components/Finance/StudentInvoicesTabView.tsx',
    'src/components/Finance/GokCapitationView.tsx',
    'src/components/Finance/InterFundTransfersView.tsx',
    'src/components/Finance/OpeningBalanceSettingsView.tsx',
    'src/components/Finance/FinancialYearSettingsView.tsx',
    'src/components/Finance/AccountsGrantsSettingsView.tsx',
    'src/components/Finance/FeeStructureBuilderSettingsView.tsx',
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
console.log(`TS type-check passed: 0 diagnostics across ${tsTargets.length} Finance files.`);

// Check syntax of large host components
for (const hostFile of ['src/components/Finance/FinanceManager.tsx', 'src/components/Finance/ReceiveFeesModal.tsx']) {
    const code = fs.readFileSync(hostFile, 'utf8');
    const res = esbuild.transformSync(code, { loader: 'tsx', jsx: 'automatic' });
    if (res.warnings.length > 0) {
        console.error(`esbuild warnings in ${hostFile}:`, res.warnings);
        process.exit(1);
    }
    console.log(`Syntax check passed: ${hostFile} (0 warnings)`);
}

// Check FinanceManager.tsx has zero leftover references to moved state variables
const fmCode = fs.readFileSync('src/components/Finance/FinanceManager.tsx', 'utf8');
const movedVars = [
    'collectionClassFilter', 'setCollectionClassFilter',
    'collectionSearchQuery', 'setCollectionSearchQuery',
    'collectionStatusFilter', 'setCollectionStatusFilter',
    'collectionCurrentPage', 'setCollectionCurrentPage',
    'collectionPerPage', 'setCollectionPerPage',
    'collection3DMode', 'setCollection3DMode',
    'collection3DSelectedClass', 'setCollection3DSelectedClass',
    'transBalRouteFilter', 'setTransBalRouteFilter',
    'transBalVehicleFilter', 'setTransBalVehicleFilter',
    'transBalStatusFilter', 'setTransBalStatusFilter',
    'transBalSearch', 'setTransBalSearch',
    'voteheadDistSearch', 'setVoteheadDistSearch',
    'voteheadDistClassFilter', 'setVoteheadDistClassFilter',
    'voteheadDistPage', 'setVoteheadDistPage',
    'voteheadDistRowsPerPage', 'setVoteheadDistRowsPerPage',
    'slipSearch', 'setSlipSearch',
    'slipStudentId', 'setSlipStudentId',
    'balFilter', 'setBalFilter',
    'balStream', 'setBalStream',
    'balGraduatedFilter', 'setBalGraduatedFilter',
    'balCurrentPage', 'setBalCurrentPage',
    'balItemsPerPage', 'setBalItemsPerPage',
    'stmtSearch', 'setStmtSearch',
    'stmtViewMode', 'setStmtViewMode',
    'invoicesReportSubTab', 'setInvoicesReportSubTab',
    'invRepYear', 'setInvRepYear',
    'invRepSearch', 'setInvRepSearch',
    'invRepStatus', 'setInvRepStatus',
    'invRepClass', 'setInvRepClass',
    'invRepTerm', 'setInvRepTerm',
    'invRepShowFilters', 'setInvRepShowFilters',
    'invRepPage', 'setInvRepPage',
    'invRepPerPage', 'setInvRepPerPage',
    'homeSubTab', 'setHomeSubTab',
    'paymentInKindFilter', 'setPaymentInKindFilter',
    'constituencyDropdown1Open', 'setConstituencyDropdown1Open',
    'constituencyDropdown2Open', 'setConstituencyDropdown2Open',
    'bursaryFY', 'setBursaryFY',
    'bursarySubTab', 'setBursarySubTab',
    'newGradeName', 'setNewGradeName',
    'newGradeCode', 'setNewGradeCode',
    'isCreatingGrade', 'setIsCreatingGrade',
    'editingGradeId', 'setEditingGradeId',
    'editGradeName', 'setEditGradeName',
    'editGradeCode', 'setEditGradeCode',
    'newStreamName', 'setNewStreamName',
    'editingStreamId', 'setEditingStreamId',
    'editStreamName', 'setEditStreamName',
    'isSavingStream', 'setIsSavingStream',
    'isCreatingAy', 'setIsCreatingAy',
    'newAyName', 'setNewAyName',
    'newAyStartDate', 'setNewAyStartDate',
    'newAyEndDate', 'setNewAyEndDate',
    'aySearchQuery', 'setAySearchQuery',
    'editingAyId', 'setEditingAyId',
    'editingAyName', 'setEditingAyName',
    'editingAyStartDate', 'setEditingAyStartDate',
    'editingAyEndDate', 'setEditingAyEndDate',
    'isCreatingTerm', 'setIsCreatingTerm',
    'newTermAyId', 'setNewTermAyId',
    'newTermName', 'setNewTermName',
    'newTermStartDate', 'setNewTermStartDate',
    'newTermEndDate', 'setNewTermEndDate',
    'termSearchQuery', 'setTermSearchQuery',
    'termAyFilter', 'setTermAyFilter',
    'editingTermId', 'setEditingTermId',
    'editingTermName', 'setEditingTermName',
    'editingTermStartDate', 'setEditingTermStartDate',
    'editingTermEndDate', 'setEditingTermEndDate',
    'selectedInvoiceIds', 'setSelectedInvoiceIds',
    'isPrintingInvoiceId', 'setIsPrintingInvoiceId',
    'collapsedUninvoicedClasses', 'setCollapsedUninvoicedClasses',
    'transfersSubTab', 'setTransfersSubTab',
    'isSavingOwnership', 'setIsSavingOwnership',
    'newFyName', 'setNewFyName',
    'newFyStartDate', 'setNewFyStartDate',
    'newFyEndDate', 'setNewFyEndDate',
    'showDsFeeForm', 'setShowDsFeeForm',
    'editingDsFee', 'setEditingDsFee',
];
const leftover = movedVars.filter(v => new RegExp(`\\b${v}\\b`).test(fmCode));
if (leftover.length > 0) {
    console.error('Leftover moved variables in FinanceManager.tsx:', leftover);
    process.exit(1);
}
console.log('Reference check passed: 0 leftover moved variables in FinanceManager.tsx.');

// Bundle-verify all 17 lazy-loaded Finance views
const lazyViews = [
    'src/components/Finance/ReceiptsLedgerView.tsx',
    'src/components/Finance/CollectionReportsView.tsx',
    'src/components/Finance/OutstandingReportsView.tsx',
    'src/components/Finance/StudentStatementReportView.tsx',
    'src/components/Finance/InvoicesReportView.tsx',
    'src/components/Finance/FinanceHomeOverviewView.tsx',
    'src/components/Finance/PaymentInKindView.tsx',
    'src/components/Finance/BursariesManagerView.tsx',
    'src/components/Finance/GradesStreamsSettingsView.tsx',
    'src/components/Finance/AcademicCalendarSettingsView.tsx',
    'src/components/Finance/StudentInvoicesTabView.tsx',
    'src/components/Finance/GokCapitationView.tsx',
    'src/components/Finance/InterFundTransfersView.tsx',
    'src/components/Finance/OpeningBalanceSettingsView.tsx',
    'src/components/Finance/FinancialYearSettingsView.tsx',
    'src/components/Finance/AccountsGrantsSettingsView.tsx',
    'src/components/Finance/FeeStructureBuilderSettingsView.tsx',
];

Promise.all(
    lazyViews.map(async entry => {
        const res = await esbuild.build({
            entryPoints: [entry],
            bundle: true,
            write: false,
            format: 'esm',
            jsx: 'automatic',
            external: ['react', 'react-dom', 'jspdf', 'jspdf-autotable'],
        });
        if (res.warnings.length > 0) {
            throw new Error(`Bundle warnings in ${entry}: ${JSON.stringify(res.warnings)}`);
        }
        return entry;
    })
)
    .then(entries => {
        console.log(`Bundle check passed: all ${entries.length} lazy-loaded Finance views bundled with 0 warnings.`);
    })
    .catch(err => {
        console.error(err);
        process.exit(1);
    });
