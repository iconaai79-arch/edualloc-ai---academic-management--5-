import React from 'react';
import { ArrowUpTrayIcon } from '../icons/ArrowUpTrayIcon';
import { CheckIcon } from '../icons/CheckIcon';
import { DownloadIcon } from '../icons/DownloadIcon';
import { PencilIcon } from '../icons/PencilIcon';
import { PlusIcon } from '../icons/PlusIcon';
import { TrashIcon } from '../icons/TrashIcon';
import {
    DEFAULT_PAYMENT_NOTIFICATION_TEMPLATE,
    DEFAULT_SAMPLE_PAYMENT_INSTRUCTIONS,
    previewCustomPaymentNotification,
} from '../../utils/paymentNotificationHelper';

export interface AccountsGrantsSettingsViewProps {
    institution: any;
    bankAccounts: any[];
    editingBankAccountId: string | null;
    setEditingBankAccountId: React.Dispatch<React.SetStateAction<string | null>>;
    editingGrantId: string | null;
    setEditingGrantId: React.Dispatch<React.SetStateAction<string | null>>;
    gridVoteHeads: any[];
    setGridVoteHeads: React.Dispatch<React.SetStateAction<any[]>>;
    handleAddGridRow: () => void;
    handleDeleteBankAccount: (id: string) => Promise<void>;
    handleDeleteGridRow: (row: any) => Promise<void>;
    handleDeleteSchoolGrant: (id: string) => Promise<void>;
    handleDownloadVoteHeadTemplate: () => void;
    handleSaveAllVoteHeads: () => Promise<void>;
    handleSaveBankAccount: (accountData: any) => Promise<void>;
    handleSaveGridRow: (row: any) => Promise<void>;
    handleSaveSchoolGrant: (grantData: any) => Promise<void>;
    newAccountName: string;
    setNewAccountName: React.Dispatch<React.SetStateAction<string>>;
    newAccountNumber: string;
    setNewAccountNumber: React.Dispatch<React.SetStateAction<string>>;
    newBankName: string;
    setNewBankName: React.Dispatch<React.SetStateAction<string>>;
    newBranchName: string;
    setNewBranchName: React.Dispatch<React.SetStateAction<string>>;
    newCurrency: string;
    setNewCurrency: React.Dispatch<React.SetStateAction<string>>;
    newEnableCustomNotification: boolean;
    setNewEnableCustomNotification: React.Dispatch<React.SetStateAction<boolean>>;
    newGrantAmount: string;
    setNewGrantAmount: React.Dispatch<React.SetStateAction<string>>;
    newGrantCheque: string;
    setNewGrantCheque: React.Dispatch<React.SetStateAction<string>>;
    newGrantConstituency: string;
    setNewGrantConstituency: React.Dispatch<React.SetStateAction<string>>;
    newGrantFY: string;
    setNewGrantFY: React.Dispatch<React.SetStateAction<string>>;
    newGrantNotes: string;
    setNewGrantNotes: React.Dispatch<React.SetStateAction<string>>;
    newGrantPurpose: string;
    setNewGrantPurpose: React.Dispatch<React.SetStateAction<string>>;
    newIntegrationService: string;
    setNewIntegrationService: React.Dispatch<React.SetStateAction<string>>;
    newIntegrationStatus: string;
    setNewIntegrationStatus: React.Dispatch<React.SetStateAction<string>>;
    newPaymentInstructions: string;
    setNewPaymentInstructions: React.Dispatch<React.SetStateAction<string>>;
    newPaymentNotificationTemplate: string;
    setNewPaymentNotificationTemplate: React.Dispatch<React.SetStateAction<string>>;
    schoolGrants: any[];
    setShowVoteHeadImporter: React.Dispatch<React.SetStateAction<boolean>>;
}

export const AccountsGrantsSettingsView: React.FC<AccountsGrantsSettingsViewProps> = ({
    institution,
    bankAccounts,
    editingBankAccountId,
    setEditingBankAccountId,
    editingGrantId,
    setEditingGrantId,
    gridVoteHeads,
    setGridVoteHeads,
    handleAddGridRow,
    handleDeleteBankAccount,
    handleDeleteGridRow,
    handleDeleteSchoolGrant,
    handleDownloadVoteHeadTemplate,
    handleSaveAllVoteHeads,
    handleSaveBankAccount,
    handleSaveGridRow,
    handleSaveSchoolGrant,
    newAccountName,
    setNewAccountName,
    newAccountNumber,
    setNewAccountNumber,
    newBankName,
    setNewBankName,
    newBranchName,
    setNewBranchName,
    newCurrency,
    setNewCurrency,
    newEnableCustomNotification,
    setNewEnableCustomNotification,
    newGrantAmount,
    setNewGrantAmount,
    newGrantCheque,
    setNewGrantCheque,
    newGrantConstituency,
    setNewGrantConstituency,
    newGrantFY,
    setNewGrantFY,
    newGrantNotes,
    setNewGrantNotes,
    newGrantPurpose,
    setNewGrantPurpose,
    newIntegrationService,
    setNewIntegrationService,
    newIntegrationStatus,
    setNewIntegrationStatus,
    newPaymentInstructions,
    setNewPaymentInstructions,
    newPaymentNotificationTemplate,
    setNewPaymentNotificationTemplate,
    schoolGrants,
    setShowVoteHeadImporter,
}) => {
    return (
    <div className="space-y-8 text-left w-full">
        {/* SECTION 1: Vote Heads Spreadsheet Grid */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6 w-full">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Vote Heads Spreadsheet</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Manage priorities, allocation types (Fixed vs Percentage) and budgets in a spreadsheet grid</p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                        type="button"
                        onClick={handleDownloadVoteHeadTemplate}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                        title="Download Excel Template for Vote Heads"
                    >
                        <DownloadIcon className="w-3.5 h-3.5" />
                        Template
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowVoteHeadImporter(true)}
                        className="px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm flex items-center gap-1.5"
                        title="Import Vote Heads from Excel / CSV"
                    >
                        <ArrowUpTrayIcon className="w-3.5 h-3.5" />
                        Import Excel
                    </button>
                    <button
                        onClick={handleAddGridRow}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md flex items-center gap-1.5"
                    >
                        <PlusIcon className="w-3.5 h-3.5" />
                        Add Vote Head
                    </button>
                    <button
                        onClick={handleSaveAllVoteHeads}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md flex items-center gap-1.5"
                    >
                        <CheckIcon className="w-3.5 h-3.5" />
                        Save All Changes
                    </button>
                </div>
            </div>

            <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800">
                            <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-wider w-[40%]">Vote Head Name</th>
                            <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-wider text-center w-[15%]">Priority</th>
                            <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-wider text-center w-[20%]">Allocation Type</th>
                            <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-wider text-right w-[15%]">Value</th>
                            <th className="p-4 text-[10px] font-black uppercase text-slate-400 tracking-wider text-center w-[10%]">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {gridVoteHeads.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-950/30">
                                {/* Name Column */}
                                <td className="p-3">
                                    <input
                                        type="text"
                                        value={row.name}
                                        onChange={e => {
                                            const val = e.target.value;
                                            setGridVoteHeads(prev => prev.map(item => item.id === row.id ? { ...item, name: val } : item));
                                        }}
                                        placeholder="Enter Vote Head Name"
                                        className="w-full px-3 py-2 bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-slate-800 dark:focus:bg-slate-900 border border-transparent focus:border-indigo-500 rounded-lg outline-none font-semibold text-xs text-slate-800 dark:text-white transition-all"
                                    />
                                </td>
                                {/* Priority Column */}
                                <td className="p-3 text-center">
                                    <input
                                        type="number"
                                        value={row.priority}
                                        onChange={e => {
                                            const val = Number(e.target.value);
                                            setGridVoteHeads(prev => prev.map(item => item.id === row.id ? { ...item, priority: val } : item));
                                        }}
                                        className="w-20 px-2 py-2 bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-slate-800 dark:focus:bg-slate-900 border border-transparent focus:border-indigo-500 rounded-lg outline-none text-center font-bold text-xs text-slate-800 dark:text-white transition-all mx-auto"
                                    />
                                </td>
                                {/* Allocation Type Column */}
                                <td className="p-3 text-center">
                                    <select
                                        value={row.isPercentage ? 'percentage' : 'fixed'}
                                        onChange={e => {
                                            const val = e.target.value === 'percentage';
                                            setGridVoteHeads(prev => prev.map(item => item.id === row.id ? { ...item, isPercentage: val } : item));
                                        }}
                                        className="px-3 py-2 bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-slate-800 dark:focus:bg-slate-900 border border-transparent focus:border-indigo-500 rounded-lg outline-none font-bold text-xs text-slate-700 dark:text-slate-300 transition-all mx-auto"
                                    >
                                        <option value="fixed">💵 Fixed Amount</option>
                                        <option value="percentage">📊 Percentage Share</option>
                                    </select>
                                </td>
                                {/* Value Column */}
                                <td className="p-3 text-right">
                                    <div className="relative flex items-center justify-end">
                                        {!row.isPercentage && <span className="absolute left-3 text-[10px] font-black text-slate-400">KES</span>}
                                        <input
                                            type="number"
                                            value={row.isPercentage ? (row.percentage || '') : (row.allocatedAmount || '')}
                                            onChange={e => {
                                                const val = Number(e.target.value);
                                                setGridVoteHeads(prev => prev.map(item => item.id === row.id ? (
                                                    item.isPercentage ? { ...item, percentage: val } : { ...item, allocatedAmount: val }
                                                ) : item));
                                            }}
                                            placeholder="0.00"
                                            className={`w-32 px-3 py-2 bg-transparent hover:bg-slate-100 focus:bg-white dark:hover:bg-slate-800 dark:focus:bg-slate-900 border border-transparent focus:border-indigo-500 rounded-lg outline-none text-right font-bold text-xs text-slate-800 dark:text-white transition-all ${row.isPercentage ? 'pr-6' : 'pl-9'}`}
                                        />
                                        {row.isPercentage && <span className="absolute right-3 text-xs font-black text-slate-400">%</span>}
                                    </div>
                                </td>
                                {/* Actions Column */}
                                <td className="p-3 text-center">
                                    <div className="flex items-center justify-center gap-2">
                                        <button
                                            onClick={() => handleSaveGridRow(row)}
                                            className="p-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-600 hover:text-white dark:bg-emerald-950/40 dark:hover:bg-emerald-600 dark:text-emerald-400 rounded-md transition-colors"
                                            title="Save Vote Head"
                                        >
                                            <CheckIcon className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteGridRow(row)}
                                            className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white dark:bg-rose-955 dark:hover:bg-rose-600 dark:text-rose-400 rounded-md transition-colors"
                                            title="Delete"
                                        >
                                            <TrashIcon className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {gridVoteHeads.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-8 text-center text-xs text-slate-400 italic">No Vote Heads configured yet. Click "Add Vote Head" to begin.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Percentage Shares Validation Indicator */}
            {gridVoteHeads.some(v => v.isPercentage) && (
                <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800/60 rounded-2xl flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Total Percentage weight allocated:</span>
                    <span className={`font-black text-sm ${gridVoteHeads.filter(v => v.isPercentage).reduce((sum, v) => sum + (v.percentage || 0), 0) === 100 ? 'text-emerald-600' : 'text-amber-500'}`}>
                        {gridVoteHeads.filter(v => v.isPercentage).reduce((sum, v) => sum + (v.percentage || 0), 0)}%
                        {gridVoteHeads.filter(v => v.isPercentage).reduce((sum, v) => sum + (v.percentage || 0), 0) !== 100 && (
                            <span className="text-[10px] font-semibold text-slate-400 ml-2">(Note: Standard split weighting usually sums to 100%)</span>
                        )}
                    </span>
                </div>
            )}
        </div>

        {/* SECTION 2: Bank Accounts & Subsidies/Grants side-by-side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start w-full">
            {/* COLUMN 2: Bank Accounts Management */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Bank Accounts</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Manage School Accounts</p>
                </div>
                
                {/* Add / Edit Form */}
                <div className="space-y-4 p-5 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-slate-100 dark:border-slate-800/60">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        {editingBankAccountId ? ' Edit Account' : '+ Register Account'}
                    </h4>
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Bank Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Equity Bank" 
                                list="kenyan-banks"
                                value={newBankName}
                                onChange={e => setNewBankName(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                            <datalist id="kenyan-banks">
                                <option value="Equity Bank" />
                                <option value="KCB Bank" />
                                <option value="Co-operative Bank of Kenya" />
                                <option value="NCBA Bank" />
                                <option value="Absa Bank Kenya" />
                                <option value="Standard Chartered Bank" />
                                <option value="Diamond Trust Bank (DTB)" />
                                <option value="I&M Bank" />
                                <option value="Stanbic Bank" />
                                <option value="Family Bank" />
                                <option value="National Bank of Kenya" />
                                <option value="Sidian Bank" />
                                <option value="Credit Bank" />
                                <option value="Consolidated Bank of Kenya" />
                                <option value="M-Pesa (Safaricom)" />
                                <option value="Airtel Money" />
                            </datalist>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Account Holder Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Primary School Operations" 
                                value={newAccountName}
                                onChange={e => setNewAccountName(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Account Number</label>
                                <input 
                                    type="text" 
                                    placeholder="Account No." 
                                    value={newAccountNumber}
                                    onChange={e => setNewAccountNumber(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Branch Name</label>
                                <input 
                                    type="text" 
                                    placeholder="Branch (e.g. Nairobi)" 
                                    value={newBranchName}
                                    onChange={e => setNewBranchName(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Link Integration</label>
                                <select
                                    value={newIntegrationService}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setNewIntegrationService(val);
                                        if (val === 'None') {
                                            setNewIntegrationStatus('Not Configured');
                                        } else if (newIntegrationStatus === 'Not Configured') {
                                            setNewIntegrationStatus('Connected');
                                        }
                                    }}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer"
                                >
                                    <option value="None">None (Manual)</option>
                                    <option value="M-Pesa API">M-Pesa API</option>
                                    <option value="Equity API Feed">Equity API Feed</option>
                                    <option value="KCB Direct Feed">KCB Direct Feed</option>
                                    <option value="Co-op Webhook">Co-op Webhook</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Integration Status</label>
                                <select
                                    value={newIntegrationStatus}
                                    onChange={e => setNewIntegrationStatus(e.target.value)}
                                    disabled={newIntegrationService === 'None'}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer disabled:opacity-50"
                                >
                                    {newIntegrationService === 'None' ? (
                                        <option value="Not Configured">Not Configured</option>
                                    ) : (
                                        <>
                                            <option value="Connected">🟢 Connected</option>
                                            <option value="Disconnected">🔴 Disconnected</option>
                                        </>
                                    )}
                                </select>
                            </div>
                        </div>
                        {/* Custom Payment Notification & Receipt SMS Configuration */}
                        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <label className="text-[10px] font-black uppercase text-slate-700 dark:text-slate-200 tracking-wider flex items-center gap-1.5">
                                        <span>📱 Custom Payment Notification</span>
                                    </label>
                                    <p className="text-[9px] text-slate-400">Send custom receipt notification SMS when funds are credited to this account</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input 
                                        type="checkbox"
                                        checked={newEnableCustomNotification}
                                        onChange={e => setNewEnableCustomNotification(e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-8 h-4 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all dark:border-slate-600 peer-checked:bg-indigo-600"></div>
                                </label>
                            </div>

                            {newEnableCustomNotification && (
                                <div className="space-y-3 animate-in fade-in duration-200">
                                    {/* Account Payment Instructions */}
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">
                                                Deposit Instructions & Paybill ({'{payment_instructions}'})
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setNewPaymentInstructions(DEFAULT_SAMPLE_PAYMENT_INSTRUCTIONS)}
                                                className="text-[8px] font-extrabold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 underline"
                                            >
                                                Insert Sample Instructions
                                            </button>
                                        </div>
                                        <textarea
                                            rows={3}
                                            placeholder="e.g. Fees should be paid by Bankers cheque or direct deposit to KCB A/C 1107881838 or Mpesa paybill 522533 Account no. 7789000#admno.For those paying via bank transfer please send the message/proof of pay to 0729328079(patrick)"
                                            value={newPaymentInstructions}
                                            onChange={e => setNewPaymentInstructions(e.target.value)}
                                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-medium text-slate-800 dark:text-slate-200 text-xs leading-relaxed resize-none focus:border-indigo-500"
                                        />
                                    </div>

                                    {/* Custom SMS Template */}
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">
                                                Notification SMS Template
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setNewPaymentNotificationTemplate(DEFAULT_PAYMENT_NOTIFICATION_TEMPLATE)}
                                                className="text-[8px] font-extrabold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 underline"
                                            >
                                                Reset to Sample Template
                                            </button>
                                        </div>
                                        <textarea
                                            rows={8}
                                            placeholder={DEFAULT_PAYMENT_NOTIFICATION_TEMPLATE}
                                            value={newPaymentNotificationTemplate}
                                            onChange={e => setNewPaymentNotificationTemplate(e.target.value)}
                                            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-mono text-slate-800 dark:text-slate-200 text-[11px] leading-relaxed resize-none focus:border-indigo-500"
                                        />
                                        
                                        {/* Variable Token Chips */}
                                        <div className="pt-1">
                                            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Click to append variable tags:</p>
                                            <div className="flex flex-wrap gap-1">
                                                {[
                                                    '{student_name}', '{adm_no}', '{class_name}', '{term}', '{academic_year}',
                                                    '{charged}', '{adjusted}', '{paid}', '{balance}', '{timestamp}',
                                                    '{receipt_no}', '{receipt_url}', '{payment_instructions}', '{bank_name}', '{account_number}'
                                                ].map(token => (
                                                    <button
                                                        key={token}
                                                        type="button"
                                                        onClick={() => setNewPaymentNotificationTemplate(prev => (prev ? `${prev} ${token}` : token))}
                                                        className="px-1.5 py-0.5 bg-slate-200 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 rounded text-[9px] font-mono transition-colors"
                                                    >
                                                        {token}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Live SMS Preview */}
                                    <div className="p-3 bg-indigo-50/60 dark:bg-slate-900/90 border border-indigo-100 dark:border-indigo-950 rounded-2xl space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[9px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                                                <span>💬 Live SMS Preview</span>
                                            </span>
                                            <span className="text-[8px] font-extrabold text-slate-400 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                                                Kenyan Standard
                                            </span>
                                        </div>
                                        <div className="p-2.5 bg-white dark:bg-slate-950 border border-indigo-100 dark:border-slate-800 rounded-xl">
                                            <pre className="font-mono text-[10px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed select-text">
                                                {previewCustomPaymentNotification(
                                                    newPaymentNotificationTemplate || DEFAULT_PAYMENT_NOTIFICATION_TEMPLATE,
                                                    newPaymentInstructions || DEFAULT_SAMPLE_PAYMENT_INSTRUCTIONS,
                                                    { bankName: newBankName || 'KCB Bank', accountNumber: newAccountNumber || '1107881838', accountName: newAccountName },
                                                    institution?.name || 'School'
                                                )}
                                            </pre>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex gap-2 pt-2">
                            {editingBankAccountId ? (
                                <>
                                    <button 
                                        onClick={() => {
                                            setEditingBankAccountId(null);
                                            setNewBankName('');
                                            setNewAccountName('');
                                            setNewAccountNumber('');
                                            setNewBranchName('');
                                            setNewCurrency('KES');
                                            setNewIntegrationService('None');
                                            setNewIntegrationStatus('Not Configured');
                                            setNewPaymentNotificationTemplate('');
                                            setNewPaymentInstructions('');
                                            setNewEnableCustomNotification(true);
                                        }}
                                        className="flex-1 py-2.5 bg-slate-200 dark:bg-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        onClick={() => handleSaveBankAccount({ 
                                            id: editingBankAccountId, 
                                            bankName: newBankName, 
                                            accountName: newAccountName, 
                                            accountNumber: newAccountNumber, 
                                            branchName: newBranchName, 
                                            currency: newCurrency, 
                                            integrationService: newIntegrationService, 
                                            integrationStatus: newIntegrationStatus,
                                            paymentNotificationTemplate: newPaymentNotificationTemplate,
                                            paymentInstructions: newPaymentInstructions,
                                            enableCustomNotification: newEnableCustomNotification
                                        })}
                                        className="flex-1 py-2.5 bg-indigo-650 text-white rounded-xl text-[10px] font-black uppercase tracking-wider"
                                    >
                                        Save
                                    </button>
                                </>
                            ) : (
                                <button 
                                    onClick={() => handleSaveBankAccount({ 
                                        bankName: newBankName, 
                                        accountName: newAccountName, 
                                        accountNumber: newAccountNumber, 
                                        branchName: newBranchName, 
                                        currency: newCurrency, 
                                        integrationService: newIntegrationService, 
                                        integrationStatus: newIntegrationStatus,
                                        paymentNotificationTemplate: newPaymentNotificationTemplate,
                                        paymentInstructions: newPaymentInstructions,
                                        enableCustomNotification: newEnableCustomNotification
                                    })}
                                    className="w-full py-2.5 bg-slate-900 hover:bg-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                                >
                                    Register Account
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1 no-scrollbar">
                    {bankAccounts.map(ba => (
                        <div key={ba.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800/60 rounded-2xl flex justify-between items-center">
                            <div>
                                <div className="flex items-center gap-2">
                                    <p className="text-xs font-bold text-slate-800 dark:text-white">{ba.bankName}</p>
                                    {ba.integrationService && ba.integrationService !== 'None' && (
                                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider ${ba.integrationStatus === 'Connected' ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-450 border border-emerald-250 dark:border-emerald-800/65' : 'bg-rose-50 text-rose-600 dark:bg-rose-955 dark:text-rose-400 border border-rose-200 dark:border-rose-900'}`}>
                                            {ba.integrationStatus === 'Connected' ? '🟢 Connected' : '🔴 Disconnected'}
                                        </span>
                                    )}
                                    {(ba.enableCustomNotification !== false && (ba.paymentNotificationTemplate || ba.payment_notification_template || ba.paymentInstructions || ba.payment_instructions)) ? (
                                        <span className="px-2 py-0.5 rounded-full text-[8px] font-extrabold uppercase tracking-wider bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                                            📱 Custom SMS
                                        </span>
                                    ) : null}
                                </div>
                                <p className="text-[10px] font-extrabold text-indigo-600 dark:text-indigo-400 tracking-wider mt-0.5">{ba.accountNumber}</p>
                                <p className="text-[9px] text-slate-400 font-semibold">
                                    {ba.accountName} {ba.branchName && `(${ba.branchName} Branch)`}
                                    {ba.integrationService && ba.integrationService !== 'None' && (
                                        <span className="text-slate-450 dark:text-slate-500 font-bold ml-1.5">
                                            — Linked: {ba.integrationService}
                                        </span>
                                    )}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => {
                                        setEditingBankAccountId(ba.id);
                                        setNewBankName(ba.bankName);
                                        setNewAccountName(ba.accountName);
                                        setNewAccountNumber(ba.accountNumber);
                                        setNewBranchName(ba.branchName || '');
                                        setNewCurrency(ba.currency || 'KES');
                                        setNewIntegrationService(ba.integrationService || 'None');
                                        setNewIntegrationStatus(ba.integrationStatus || 'Not Configured');
                                        setNewPaymentNotificationTemplate(ba.paymentNotificationTemplate || ba.payment_notification_template || '');
                                        setNewPaymentInstructions(ba.paymentInstructions || ba.payment_instructions || '');
                                        setNewEnableCustomNotification(ba.enableCustomNotification !== undefined ? ba.enableCustomNotification : (ba.enable_custom_notification !== false));
                                    }}
                                    className="p-1 bg-slate-100 hover:bg-indigo-55/60 dark:bg-slate-800 dark:hover:bg-indigo-500/20 text-slate-500 hover:text-indigo-600 rounded"
                                >
                                    <PencilIcon className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                    onClick={() => handleDeleteBankAccount(ba.id)}
                                    className="p-1 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 rounded"
                                >
                                    <TrashIcon className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                    {bankAccounts.length === 0 && (
                        <p className="text-[11px] text-slate-400 italic text-center py-6">No bank accounts registered.</p>
                    )}
                </div>
            </div>

            {/* COLUMN 3: Subsidies & Grants Management */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800/60 shadow-sm space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">Subsidies & Grants</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Record Constituency & Gov Grants</p>
                </div>
                
                {/* Add / Edit Form */}
                <div className="space-y-4 p-5 bg-slate-50 dark:bg-slate-950 rounded-3xl border border-slate-100 dark:border-slate-800/60">
                    <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        {editingGrantId ? ' Edit Grant' : '+ Record Grant'}
                    </h4>
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Donor/Constituency Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Westlands Constituency NG-CDF" 
                                value={newGrantConstituency}
                                onChange={e => setNewGrantConstituency(e.target.value)}
                                className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Cheque/Ref Number</label>
                                <input 
                                    type="text" 
                                    placeholder="Cheque No." 
                                    value={newGrantCheque}
                                    onChange={e => setNewGrantCheque(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Grant Amount (KES)</label>
                                <input 
                                    type="number" 
                                    placeholder="0.00" 
                                    value={newGrantAmount}
                                    onChange={e => setNewGrantAmount(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Financial Year</label>
                                <select
                                    value={newGrantFY}
                                    onChange={e => setNewGrantFY(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                >
                                    <option value="2025/2026">2025/2026</option>
                                    <option value="2026/2027">2026/2027</option>
                                    <option value="2027/2028">2027/2028</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Purpose</label>
                                <input 
                                    type="text" 
                                    placeholder="e.g. Infrastructure Dev" 
                                    value={newGrantPurpose}
                                    onChange={e => setNewGrantPurpose(e.target.value)}
                                    className="w-full px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                                />
                            </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                            {editingGrantId ? (
                                <>
                                    <button 
                                        onClick={() => {
                                            setEditingGrantId(null);
                                            setNewGrantConstituency('');
                                            setNewGrantCheque('');
                                            setNewGrantAmount('');
                                            setNewGrantFY('2025/2026');
                                            setNewGrantPurpose('');
                                            setNewGrantNotes('');
                                        }}
                                        className="flex-1 py-2.5 bg-slate-200 dark:bg-slate-800 rounded-xl text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        onClick={() => handleSaveSchoolGrant({ id: editingGrantId, constituencyName: newGrantConstituency, chequeNumber: newGrantCheque, amount: newGrantAmount, financialYear: newGrantFY, purpose: newGrantPurpose, notes: newGrantNotes })}
                                        className="flex-1 py-2.5 bg-indigo-650 text-white rounded-xl text-[10px] font-black uppercase tracking-wider"
                                    >
                                        Save
                                    </button>
                                </>
                            ) : (
                                <button 
                                    onClick={() => handleSaveSchoolGrant({ constituencyName: newGrantConstituency, chequeNumber: newGrantCheque, amount: newGrantAmount, financialYear: newGrantFY, purpose: newGrantPurpose, notes: newGrantNotes })}
                                    className="w-full py-2.5 bg-slate-900 hover:bg-indigo-600 dark:bg-slate-800 dark:hover:bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors"
                                >
                                    Record Grant
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* List */}
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1 no-scrollbar">
                    {schoolGrants.map(sg => (
                        <div key={sg.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800/60 rounded-2xl flex justify-between items-center">
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <p className="text-xs font-bold text-slate-800 dark:text-white">{sg.constituencyName}</p>
                                    <span className="text-[8px] font-black px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-655 dark:text-slate-300 rounded uppercase">{sg.financialYear}</span>
                                </div>
                                <p className="text-[10px] font-extrabold text-emerald-600 tracking-wider mt-0.5">KES {sg.amount?.toLocaleString()}</p>
                                <p className="text-[9px] text-slate-400 font-semibold truncate max-w-[180px]">Purpose: {sg.purpose || 'General Funding'} {sg.chequeNumber && `(Cheque #${sg.chequeNumber})`}</p>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => {
                                        setEditingGrantId(sg.id);
                                        setNewGrantConstituency(sg.constituencyName);
                                        setNewGrantCheque(sg.chequeNumber);
                                        setNewGrantAmount(String(sg.amount));
                                        setNewGrantFY(sg.financialYear || '2025/2026');
                                        setNewGrantPurpose(sg.purpose || '');
                                        setNewGrantNotes(sg.notes || '');
                                    }}
                                    className="p-1 bg-slate-100 hover:bg-indigo-55/60 dark:bg-slate-800 dark:hover:bg-indigo-500/20 text-slate-500 hover:text-indigo-600 rounded"
                                >
                                    <PencilIcon className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                    onClick={() => handleDeleteSchoolGrant(sg.id)}
                                    className="p-1 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-500/20 text-slate-500 hover:text-rose-600 rounded"
                                >
                                    <TrashIcon className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                    {schoolGrants.length === 0 && (
                        <p className="text-[11px] text-slate-400 italic text-center py-6">No subsidies or grants recorded.</p>
                    )}
                </div>
            </div>
        </div>
    </div>
    );
};
