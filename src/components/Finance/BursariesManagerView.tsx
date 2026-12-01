import React, { useState } from 'react';

export interface BursariesManagerViewProps {
    bankAccounts: any[];
    bursaryAmount: string;
    setBursaryAmount: React.Dispatch<React.SetStateAction<string>>;
    bursaryBankAccountId: string;
    setBursaryBankAccountId: React.Dispatch<React.SetStateAction<string>>;
    bursaryChequeNumber: string;
    setBursaryChequeNumber: React.Dispatch<React.SetStateAction<string>>;
    bursaryConstituency: string;
    setBursaryConstituency: React.Dispatch<React.SetStateAction<string>>;
    bursaryNotes: string;
    setBursaryNotes: React.Dispatch<React.SetStateAction<string>>;
    bursaryRecords: any[];
    bursaryStudentId: string;
    setBursaryStudentId: React.Dispatch<React.SetStateAction<string>>;
    bursaryStudentSearch: string;
    setBursaryStudentSearch: React.Dispatch<React.SetStateAction<string>>;
    constituencyList: any[];
    filteredStudents: any[];
    handleInitiateBursaryApplication: () => Promise<void>;
    handlePostBursaryCheque: () => Promise<void>;
    isSavingBursary: boolean;
}

export const BursariesManagerView: React.FC<BursariesManagerViewProps> = ({
    bankAccounts,
    bursaryAmount,
    setBursaryAmount,
    bursaryBankAccountId,
    setBursaryBankAccountId,
    bursaryChequeNumber,
    setBursaryChequeNumber,
    bursaryConstituency,
    setBursaryConstituency,
    bursaryNotes,
    setBursaryNotes,
    bursaryRecords,
    bursaryStudentId,
    setBursaryStudentId,
    bursaryStudentSearch,
    setBursaryStudentSearch,
    constituencyList,
    filteredStudents,
    handleInitiateBursaryApplication,
    handlePostBursaryCheque,
    isSavingBursary,
}) => {
    const [constituencyDropdown1Open, setConstituencyDropdown1Open] = useState(false);
    const [constituencyDropdown2Open, setConstituencyDropdown2Open] = useState(false);
    const [bursaryFY, setBursaryFY] = useState('2025/2026');
    const [bursarySubTab, setBursarySubTab] = useState<'post_cheque' | 'initiate_app'>('post_cheque');

    return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Sub-Tabs & Forms */}
        <div className="lg:col-span-1 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm space-y-6">
            {/* Premium Sub-tabs navigation */}
            <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-100 gap-1">
                <button
                    onClick={() => setBursarySubTab('post_cheque')}
                    className={`flex-1 py-3 text-center rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-300 ${
                        bursarySubTab === 'post_cheque'
                            ? 'bg-white text-indigo-600 shadow-sm font-black'
                            : 'text-slate-400 hover:text-slate-600'
                    }`}
                >
                    Post Cheque
                </button>
                <button
                    onClick={() => setBursarySubTab('initiate_app')}
                    className={`flex-1 py-3 text-center rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-300 ${
                        bursarySubTab === 'initiate_app'
                            ? 'bg-white text-indigo-600 shadow-sm font-black'
                            : 'text-slate-400 hover:text-slate-600'
                    }`}
                >
                    Initiate CDF App
                </button>
            </div>

            {bursarySubTab === 'post_cheque' ? (
                <>
                    <div>
                        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Record NG-CDF Cheque</h3>
                        <p className="text-xs text-slate-400 font-medium">Post government bursary allocations directly to student accounts.</p>
                    </div>
                    
                    <div className="space-y-4">
                        {/* Student Search */}
                        <div className="space-y-1 relative">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Search Student</label>
                            <input 
                                type="text"
                                placeholder="Type student name or admission number..."
                                value={bursaryStudentSearch}
                                onChange={e => {
                                    setBursaryStudentSearch(e.target.value);
                                    if (bursaryStudentId) setBursaryStudentId('');
                                }}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                            {bursaryStudentSearch && !bursaryStudentId && (
                                <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-150 rounded-2xl shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                                    {filteredStudents.length === 0 ? (
                                        <div className="p-4 text-xs text-slate-400 font-medium">No students matched.</div>
                                    ) : (
                                        filteredStudents.map(student => (
                                            <button
                                                key={student.id}
                                                onClick={() => {
                                                    setBursaryStudentId(student.id);
                                                    setBursaryStudentSearch(`${student.name} (${student.admissionNumber || student.admission_number || 'No Adm'})`);
                                                }}
                                                className="w-full p-4 hover:bg-slate-50 text-left text-xs font-bold text-slate-700 flex flex-col"
                                            >
                                                <span>{student.name}</span>
                                                <span className="text-[9px] text-slate-400 uppercase font-black tracking-wider mt-0.5">Adm: {student.admissionNumber || student.admission_number || '—'}</span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Constituency */}
                        <div className="space-y-1 relative">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">NG-CDF / Constituency Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Kigumo"
                                value={bursaryConstituency}
                                onChange={e => {
                                    setBursaryConstituency(e.target.value);
                                    setConstituencyDropdown1Open(true);
                                }}
                                onFocus={() => setConstituencyDropdown1Open(true)}
                                onBlur={() => setTimeout(() => setConstituencyDropdown1Open(false), 200)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                            {constituencyDropdown1Open && bursaryConstituency && (
                                <div className="absolute z-10 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-2xl shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                    {constituencyList.filter(c => 
                                        c.name?.toLowerCase().includes(bursaryConstituency.toLowerCase())
                                    ).length === 0 ? (
                                        <div className="p-4 text-xs text-slate-400 font-medium">No matching constituencies.</div>
                                    ) : (
                                        constituencyList.filter(c => 
                                            c.name?.toLowerCase().includes(bursaryConstituency.toLowerCase())
                                        ).map(con => (
                                            <button
                                                key={con.id}
                                                type="button"
                                                onClick={() => {
                                                    setBursaryConstituency(con.name);
                                                    setConstituencyDropdown1Open(false);
                                                }}
                                                className="w-full p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex flex-col"
                                            >
                                                <span>{con.name}</span>
                                                {con.code && <span className="text-[9px] text-slate-400 uppercase font-black tracking-wider mt-0.5">Code: {con.code}</span>}
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Financial Year */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Financial Year</label>
                            <select 
                                value={bursaryFY}
                                onChange={e => setBursaryFY(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            >
                                <option value="2025/2026">2025/2026</option>
                                <option value="2026/2027">2026/2027</option>
                                <option value="2027/2028">2027/2028</option>
                            </select>
                        </div>

                        {/* Cheque Number */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Cheque / EFT Reference Number</label>
                            <input 
                                type="text" 
                                placeholder="e.g. CHQ-981273"
                                value={bursaryChequeNumber}
                                onChange={e => setBursaryChequeNumber(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                        </div>

                        {/* Amount */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Amount (KES)</label>
                            <input 
                                type="number" 
                                placeholder="Amount in KES"
                                value={bursaryAmount}
                                onChange={e => setBursaryAmount(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                        </div>

                        {/* Bank Account */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Destination Bank Account</label>
                            <select 
                                value={bursaryBankAccountId}
                                onChange={e => setBursaryBankAccountId(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm cursor-pointer"
                            >
                                <option value="">-- Select Bank Account (Optional) --</option>
                                {bankAccounts.map(ba => (
                                    <option key={ba.id} value={ba.id}>
                                        {ba.bankName} - {ba.accountNumber} ({ba.accountName})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Notes */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Allocations Remarks / Notes</label>
                            <textarea 
                                rows={3} 
                                placeholder="Brief comments/vouching status..."
                                value={bursaryNotes}
                                onChange={e => setBursaryNotes(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm resize-none"
                            />
                        </div>

                        <button
                            onClick={handlePostBursaryCheque}
                            disabled={isSavingBursary}
                            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                        >
                            {isSavingBursary ? "Processing Settlement..." : "Post Bursary Cheque →"}
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div>
                        <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Initiate CDF Application</h3>
                        <p className="text-xs text-slate-400 font-medium">Submit a digital bursary request on behalf of a parent or student to the CDF board.</p>
                    </div>
                    
                    <div className="space-y-4">
                        {/* Student Search */}
                        <div className="space-y-1 relative">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Select Student</label>
                            <input 
                                type="text"
                                placeholder="Type student name or admission number..."
                                value={bursaryStudentSearch}
                                onChange={e => {
                                    setBursaryStudentSearch(e.target.value);
                                    if (bursaryStudentId) setBursaryStudentId('');
                                }}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                            {bursaryStudentSearch && !bursaryStudentId && (
                                <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-150 rounded-2xl shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
                                    {filteredStudents.length === 0 ? (
                                        <div className="p-4 text-xs text-slate-400 font-medium">No students matched.</div>
                                    ) : (
                                        filteredStudents.map(student => (
                                            <button
                                                key={student.id}
                                                onClick={() => {
                                                    setBursaryStudentId(student.id);
                                                    setBursaryStudentSearch(`${student.name} (${student.admissionNumber || student.admission_number || 'No Adm'})`);
                                                }}
                                                className="w-full p-4 hover:bg-slate-50 text-left text-xs font-bold text-slate-700 flex flex-col"
                                            >
                                                <span>{student.name}</span>
                                                <span className="text-[9px] text-slate-400 uppercase font-black tracking-wider mt-0.5">Adm: {student.admissionNumber || student.admission_number || '—'}</span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Target Constituency */}
                        <div className="space-y-1 relative">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Target Constituency Name</label>
                            <input 
                                type="text" 
                                placeholder="e.g. Kigumo"
                                value={bursaryConstituency}
                                onChange={e => {
                                    setBursaryConstituency(e.target.value);
                                    setConstituencyDropdown2Open(true);
                                }}
                                onFocus={() => setConstituencyDropdown2Open(true)}
                                onBlur={() => setTimeout(() => setConstituencyDropdown2Open(false), 200)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                            {constituencyDropdown2Open && bursaryConstituency && (
                                <div className="absolute z-10 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-2xl shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                                    {constituencyList.filter(c => 
                                        c.name?.toLowerCase().includes(bursaryConstituency.toLowerCase())
                                    ).length === 0 ? (
                                        <div className="p-4 text-xs text-slate-400 font-medium">No matching constituencies.</div>
                                    ) : (
                                        constituencyList.filter(c => 
                                            c.name?.toLowerCase().includes(bursaryConstituency.toLowerCase())
                                        ).map(con => (
                                            <button
                                                key={con.id}
                                                type="button"
                                                onClick={() => {
                                                    setBursaryConstituency(con.name);
                                                    setConstituencyDropdown2Open(false);
                                                }}
                                                className="w-full p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left text-xs font-bold text-slate-700 dark:text-slate-300 flex flex-col"
                                            >
                                                <span>{con.name}</span>
                                                {con.code && <span className="text-[9px] text-slate-400 uppercase font-black tracking-wider mt-0.5">Code: {con.code}</span>}
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Financial Year */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Financial Year</label>
                            <select 
                                value={bursaryFY}
                                onChange={e => setBursaryFY(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            >
                                <option value="2025/2026">2025/2026</option>
                                <option value="2026/2027">2026/2027</option>
                                <option value="2027/2028">2027/2028</option>
                            </select>
                        </div>

                        {/* Amount Requested */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Amount Requested (KES)</label>
                            <input 
                                type="number" 
                                placeholder="Amount in KES"
                                value={bursaryAmount}
                                onChange={e => setBursaryAmount(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm"
                            />
                        </div>

                        {/* Application Notes */}
                        <div className="space-y-1">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block ml-1">Application Remarks / Notes</label>
                            <textarea 
                                rows={3} 
                                placeholder="Describe justification or special circumstances..."
                                value={bursaryNotes}
                                onChange={e => setBursaryNotes(e.target.value)}
                                className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-600 rounded-2xl outline-none font-bold text-slate-700 text-sm resize-none"
                            />
                        </div>

                        <button
                            onClick={handleInitiateBursaryApplication}
                            disabled={isSavingBursary}
                            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                        >
                            {isSavingBursary ? "Submitting Request..." : "Submit CDF Application →"}
                        </button>
                    </div>
                </>
            )}
        </div>

        {/* Right column: Ledger list */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm space-y-6">
            <div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Postings Ledger</h3>
                <p className="text-xs text-slate-400 font-medium">History of allocated government bursary allocations.</p>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b">
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Student</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Constituency</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Cheque #</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider text-right">Amount</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Status</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Date posted</th>
                            <th className="py-3 text-[10px] font-black uppercase text-slate-400 tracking-wider">Vetted By</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {bursaryRecords.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="py-8 text-center text-xs font-medium text-slate-400">No bursaries recorded in the ledger yet.</td>
                            </tr>
                        ) : (
                            bursaryRecords.map(rec => (
                                <tr key={rec.id}>
                                    <td className="py-4 text-xs font-bold text-slate-900">{rec.studentName}</td>
                                    <td className="py-4 text-xs text-slate-500">{rec.constituencyName}</td>
                                    <td className="py-4 text-xs font-mono text-indigo-600">{rec.chequeNumber || '—'}</td>
                                    <td className="py-4 text-xs text-right font-black text-slate-800">KES {(rec.amountApproved || rec.amountRequested || 0)?.toLocaleString()}</td>
                                    <td className="py-4 text-xs">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                            rec.status === 'disbursed' || rec.status === 'approved' ? 'bg-emerald-100 text-emerald-700' :
                                            rec.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                                        }`}>
                                            {rec.status || 'pending'}
                                        </span>
                                    </td>
                                    <td className="py-4 text-xs text-slate-400">{rec.disbursedAt ? new Date(rec.disbursedAt).toLocaleDateString() : (rec.appliedAt ? new Date(rec.appliedAt).toLocaleDateString() : '—')}</td>
                                    <td className="py-4 text-xs font-medium text-slate-500">{rec.vettedBy || '—'}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
    );
};
