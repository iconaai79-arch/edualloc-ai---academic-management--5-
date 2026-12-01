import React, { useState } from 'react';

export interface InterFundTransfersViewProps {
    voteHeads: any[];
    bankAccounts: any[];
    bankTransferAmount: number;
    setBankTransferAmount: React.Dispatch<React.SetStateAction<number>>;
    bankTransferDate: string;
    setBankTransferDate: React.Dispatch<React.SetStateAction<string>>;
    bankTransferDestId: string;
    setBankTransferDestId: React.Dispatch<React.SetStateAction<string>>;
    bankTransferNotes: string;
    setBankTransferNotes: React.Dispatch<React.SetStateAction<string>>;
    bankTransferRef: string;
    setBankTransferRef: React.Dispatch<React.SetStateAction<string>>;
    bankTransferSourceId: string;
    setBankTransferSourceId: React.Dispatch<React.SetStateAction<string>>;
    bankTransfersList: any[];
    handlePostBankTransfer: () => Promise<void>;
    isLoadingBankTransfers: boolean;
    isSavingBankTransfer: boolean;
    voteTransferAmount: number;
    setVoteTransferAmount: React.Dispatch<React.SetStateAction<number>>;
    voteTransferDate: string;
    setVoteTransferDate: React.Dispatch<React.SetStateAction<string>>;
    voteTransferDestId: string;
    setVoteTransferDestId: React.Dispatch<React.SetStateAction<string>>;
    voteTransferNotes: string;
    setVoteTransferNotes: React.Dispatch<React.SetStateAction<string>>;
    voteTransferRef: string;
    setVoteTransferRef: React.Dispatch<React.SetStateAction<string>>;
    voteTransferSourceId: string;
    setVoteTransferSourceId: React.Dispatch<React.SetStateAction<string>>;
    voteTransfersList: any[];
    handlePostVoteTransfer: () => Promise<void>;
    isLoadingVoteTransfers: boolean;
    isSavingVoteTransfer: boolean;
}

export const InterFundTransfersView: React.FC<InterFundTransfersViewProps> = ({
    voteHeads,
    bankAccounts,
    bankTransferAmount,
    setBankTransferAmount,
    bankTransferDate,
    setBankTransferDate,
    bankTransferDestId,
    setBankTransferDestId,
    bankTransferNotes,
    setBankTransferNotes,
    bankTransferRef,
    setBankTransferRef,
    bankTransferSourceId,
    setBankTransferSourceId,
    bankTransfersList,
    handlePostBankTransfer,
    isLoadingBankTransfers,
    isSavingBankTransfer,
    voteTransferAmount,
    setVoteTransferAmount,
    voteTransferDate,
    setVoteTransferDate,
    voteTransferDestId,
    setVoteTransferDestId,
    voteTransferNotes,
    setVoteTransferNotes,
    voteTransferRef,
    setVoteTransferRef,
    voteTransferSourceId,
    setVoteTransferSourceId,
    voteTransfersList,
    handlePostVoteTransfer,
    isLoadingVoteTransfers,
    isSavingVoteTransfer,
}) => {
    const [transfersSubTab, setTransfersSubTab] = useState<'bank' | 'vote'>('bank');

    return (
    <div className="space-y-8 animate-in fade-in duration-200">
        <div className="flex gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <button
                onClick={() => setTransfersSubTab('bank')}
                className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                    transfersSubTab === 'bank'
                        ? 'bg-slate-900 text-white dark:bg-indigo-650'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
                💵 Inter-Bank Transfers
            </button>
            <button
                onClick={() => setTransfersSubTab('vote')}
                className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                    transfersSubTab === 'vote'
                        ? 'bg-slate-900 text-white dark:bg-indigo-650'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
                📊 Inter-Vote Transfers
            </button>
        </div>

        {transfersSubTab === 'bank' ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-150 dark:border-slate-800/60 shadow-sm space-y-6 text-left">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Transfer Funds</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Move funds between registered bank accounts</p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Source Account *</label>
                            <select
                                value={bankTransferSourceId}
                                onChange={e => setBankTransferSourceId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer"
                            >
                                <option value="">-- Choose Source --</option>
                                {bankAccounts.map(ba => (
                                    <option key={ba.id} value={ba.id}>
                                        {ba.bankName} - {ba.accountNumber} ({ba.accountName})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Destination Account *</label>
                            <select
                                value={bankTransferDestId}
                                onChange={e => setBankTransferDestId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer"
                            >
                                <option value="">-- Choose Destination --</option>
                                {bankAccounts.map(ba => (
                                    <option key={ba.id} value={ba.id}>
                                        {ba.bankName} - {ba.accountNumber} ({ba.accountName})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Amount (KES) *</label>
                            <input
                                type="number"
                                placeholder="Enter amount"
                                value={bankTransferAmount || ''}
                                onChange={e => setBankTransferAmount(Number(e.target.value))}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Transfer Date *</label>
                            <input
                                type="date"
                                value={bankTransferDate}
                                onChange={e => setBankTransferDate(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Ref Number / Slip Code</label>
                            <input
                                type="text"
                                placeholder="e.g. TXN-100234"
                                value={bankTransferRef}
                                onChange={e => setBankTransferRef(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Notes</label>
                            <textarea
                                placeholder="Add transfer notes..."
                                value={bankTransferNotes}
                                onChange={e => setBankTransferNotes(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs h-20 resize-none"
                            />
                        </div>

                        <button
                            onClick={handlePostBankTransfer}
                            disabled={isSavingBankTransfer || !bankTransferSourceId || !bankTransferDestId || bankTransferAmount <= 0}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50 transition-colors shadow-md mt-2"
                        >
                            {isSavingBankTransfer ? 'Processing...' : 'Complete Transfer'}
                        </button>
                    </div>
                </div>

                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-150 dark:border-slate-800/60 shadow-sm space-y-6 text-left">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Transfer History</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Logs of past inter-bank transfers</p>
                    </div>

                    <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
                        <table className="w-full text-xs font-semibold text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 text-[9px] font-black uppercase text-slate-400 tracking-wider">
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Source Account</th>
                                    <th className="p-4">Destination Account</th>
                                    <th className="p-4">Reference</th>
                                    <th className="p-4 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {isLoadingBankTransfers ? (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">Loading transfers...</td>
                                    </tr>
                                ) : bankTransfersList.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">No inter-bank transfers logged.</td>
                                    </tr>
                                ) : (
                                    bankTransfersList.map(bt => {
                                        const srcAcc = bankAccounts.find(ba => ba.id === bt.sourceBankAccountId);
                                        const destAcc = bankAccounts.find(ba => ba.id === bt.destinationBankAccountId);
                                        return (
                                            <tr key={bt.id} className="hover:bg-slate-55/40 dark:hover:bg-slate-950/20">
                                                <td className="p-4 font-bold text-slate-700 dark:text-slate-350">{bt.transferDate}</td>
                                                <td className="p-4">
                                                    <div className="font-bold text-slate-900 dark:text-white">{srcAcc?.bankName || 'Unknown'}</div>
                                                    <div className="text-[8px] font-black text-slate-400 tracking-wider">{srcAcc?.accountNumber}</div>
                                                </td>
                                                <td className="p-4">
                                                    <div className="font-bold text-slate-900 dark:text-white">{destAcc?.bankName || 'Unknown'}</div>
                                                    <div className="text-[8px] font-black text-slate-400 tracking-wider">{destAcc?.accountNumber}</div>
                                                </td>
                                                <td className="p-4 font-mono text-[10px] text-slate-500">{bt.referenceNumber || '—'}</td>
                                                <td className="p-4 text-right font-black text-indigo-650 dark:text-indigo-400">KES {Number(bt.amount).toLocaleString()}</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-150 dark:border-slate-800/60 shadow-sm space-y-6 text-left">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Transfer Budget</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Move allocated budget between vote heads</p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Source Vote Head *</label>
                            <select
                                value={voteTransferSourceId}
                                onChange={e => setVoteTransferSourceId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer"
                            >
                                <option value="">-- Choose Source --</option>
                                {(voteHeads || []).map(vh => {
                                    const budget = Number(vh.allocatedAmount || (vh as any).allocated_amount || 0);
                                    return (
                                        <option key={vh.id} value={vh.id}>
                                            {vh.name} (Available: KES {budget.toLocaleString()})
                                        </option>
                                    );
                                })}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Destination Vote Head *</label>
                            <select
                                value={voteTransferDestId}
                                onChange={e => setVoteTransferDestId(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs cursor-pointer"
                            >
                                <option value="">-- Choose Destination --</option>
                                {(voteHeads || []).map(vh => {
                                    const budget = Number(vh.allocatedAmount || (vh as any).allocated_amount || 0);
                                    return (
                                        <option key={vh.id} value={vh.id}>
                                            {vh.name} (Current: KES {budget.toLocaleString()})
                                        </option>
                                    );
                                })}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Amount (KES) *</label>
                            <input
                                type="number"
                                placeholder="Enter amount to transfer"
                                value={voteTransferAmount || ''}
                                onChange={e => setVoteTransferAmount(Number(e.target.value))}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Transfer Date *</label>
                            <input
                                type="date"
                                value={voteTransferDate}
                                onChange={e => setVoteTransferDate(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Ref Number / Board Resolution Code</label>
                            <input
                                type="text"
                                placeholder="e.g. MIN-12/2026"
                                value={voteTransferRef}
                                onChange={e => setVoteTransferRef(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs"
                            />
                        </div>

                        <div className="space-y-1">
                            <label className="text-[9px] font-black uppercase text-slate-400 tracking-widest ml-1">Notes</label>
                            <textarea
                                placeholder="Add budget transfer rationale..."
                                value={voteTransferNotes}
                                onChange={e => setVoteTransferNotes(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl outline-none font-bold text-slate-900 dark:text-white text-xs h-20 resize-none"
                            />
                        </div>

                        <button
                            onClick={handlePostVoteTransfer}
                            disabled={isSavingVoteTransfer || !voteTransferSourceId || !voteTransferDestId || voteTransferAmount <= 0}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50 transition-colors shadow-md mt-2"
                        >
                            {isSavingVoteTransfer ? 'Processing...' : 'Complete Budget Transfer'}
                        </button>
                    </div>
                </div>

                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-150 dark:border-slate-800/60 shadow-sm space-y-6 text-left">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">Transfer History</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Logs of past inter-votehead budget transfers</p>
                    </div>

                    <div className="overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-2xl">
                        <table className="w-full text-xs font-semibold text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 text-[9px] font-black uppercase text-slate-400 tracking-wider">
                                    <th className="p-4">Date</th>
                                    <th className="p-4">Source Vote Head</th>
                                    <th className="p-4">Destination Vote Head</th>
                                    <th className="p-4">Reference</th>
                                    <th className="p-4 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {isLoadingVoteTransfers ? (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">Loading transfers...</td>
                                    </tr>
                                ) : voteTransfersList.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400 italic">No inter-vote transfers logged.</td>
                                    </tr>
                                ) : (
                                    voteTransfersList.map(vt => {
                                        const srcVH = (voteHeads || []).find(vh => vh.id === vt.sourceVoteHeadId);
                                        const destVH = (voteHeads || []).find(vh => vh.id === vt.destinationVoteHeadId);
                                        return (
                                            <tr key={vt.id} className="hover:bg-slate-55/40 dark:hover:bg-slate-950/20">
                                                <td className="p-4 font-bold text-slate-700 dark:text-slate-350">{vt.transferDate}</td>
                                                <td className="p-4 font-bold text-slate-900 dark:text-white">
                                                    {srcVH?.name || 'Unknown Vote Head'}
                                                </td>
                                                <td className="p-4 font-bold text-slate-900 dark:text-white">
                                                    {destVH?.name || 'Unknown Vote Head'}
                                                </td>
                                                <td className="p-4 font-mono text-[10px] text-slate-500">{vt.referenceNumber || '—'}</td>
                                                <td className="p-4 text-right font-black text-indigo-650 dark:text-indigo-400">KES {Number(vt.amount).toLocaleString()}</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        )}
    </div>
    );
};
