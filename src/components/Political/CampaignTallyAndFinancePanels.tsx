import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    CheckCircle2, Clock, Plus, RefreshCw, Loader2, ShieldCheck, Wallet, TrendingUp, TrendingDown, Users, FileText
} from 'lucide-react';
import { apiService } from '../../services/apiService';

export interface PollingStationTally {
    id: string;
    stationName: string;
    stationCode: string;
    ward: string;
    agentName: string;
    agentPhone: string;
    agentStatus: 'pending' | 'checked_in' | 'reported';
    registeredVoters: number;
    candidateVotes: number;
    validVotes: number;
    form34ARef?: string;
    updatedAt: string;
}

export interface CampaignLedgerEntry {
    id: string;
    kind: 'contribution' | 'expense';
    category: string;
    partyName: string;
    phone?: string;
    method: 'M-Pesa' | 'Cash' | 'Bank';
    reference?: string;
    amount: number;
    status: 'completed' | 'pending';
    date: string;
}

const fetchImsList = async <T,>(instId: string, moduleKey: string): Promise<T[]> => {
    if (!instId) return [];
    const imsId = `ims_${moduleKey}_${instId}`;
    const rows = await apiService.fetchModuleRecords<any>('institution_module_states', instId).catch(() => []);
    const match = (rows || []).find((r: any) => r && (r.id === imsId || r.moduleId === moduleKey || r.module_id === moduleKey));
    const container = match?.stateData || match?.state_data || match?.data || match?.settings || {};
    return Array.isArray(container?.records) ? container.records : [];
};

const saveImsList = async <T,>(instId: string, moduleKey: string, moduleName: string, records: T[]): Promise<void> => {
    if (!instId) return;
    const payload = { records };
    await apiService.saveModuleRecord('institution_module_states', {
        id: `ims_${moduleKey}_${instId}`,
        institution_id: instId,
        institutionId: instId,
        module_id: moduleKey,
        moduleId: moduleKey,
        moduleName,
        status: 'active',
        data: payload,
        settings: payload,
        stateData: payload,
        updated_at: new Date().toISOString(),
    });
};

export const CampaignTallyPanel: React.FC<{
    institutionId: string;
    candidateName?: string;
    defaultWard?: string;
}> = ({ institutionId, candidateName = 'Candidate', defaultWard = '' }) => {
    const [stations, setStations] = useState<PollingStationTally[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showAdd, setShowAdd] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    const [stationName, setStationName] = useState('');
    const [stationCode, setStationCode] = useState('');
    const [ward, setWard] = useState(defaultWard);
    const [agentName, setAgentName] = useState('');
    const [agentPhone, setAgentPhone] = useState('');
    const [registeredVoters, setRegisteredVoters] = useState('');
    const [candidateVotes, setCandidateVotes] = useState('');
    const [validVotes, setValidVotes] = useState('');
    const [form34ARef, setForm34ARef] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        const list = await fetchImsList<PollingStationTally>(institutionId, 'campaign_tallies');
        setStations(list);
        setLoading(false);
    }, [institutionId]);

    useEffect(() => {
        load();
    }, [load]);

    const stats = useMemo(() => {
        const totalStations = stations.length;
        const checkedIn = stations.filter(s => s.agentStatus === 'checked_in' || s.agentStatus === 'reported').length;
        const reported = stations.filter(s => s.agentStatus === 'reported').length;
        const totalCandVotes = stations.reduce((sum, s) => sum + (Number(s.candidateVotes) || 0), 0);
        const totalValid = stations.reduce((sum, s) => sum + (Number(s.validVotes) || 0), 0);
        const totalReg = stations.reduce((sum, s) => sum + (Number(s.registeredVoters) || 0), 0);
        const voteShare = totalValid > 0 ? Math.round((totalCandVotes / totalValid) * 1000) / 10 : 0;
        const turnout = totalReg > 0 ? Math.round((totalValid / totalReg) * 1000) / 10 : 0;
        return { totalStations, checkedIn, reported, totalCandVotes, totalValid, voteShare, turnout };
    }, [stations]);

    const persistStations = async (next: PollingStationTally[]) => {
        setSaving(true);
        setStations(next);
        await saveImsList(institutionId, 'campaign_tallies', 'Campaign Polling Tallies', next).catch(() => {});
        setSaving(false);
    };

    const handleSaveStation = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!stationName.trim()) return;
        const cVotes = Number(candidateVotes) || 0;
        const vVotes = Number(validVotes) || 0;
        const status: PollingStationTally['agentStatus'] = vVotes > 0 || cVotes > 0 ? 'reported' : (agentName ? 'checked_in' : 'pending');

        const record: PollingStationTally = {
            id: editingId || `ps_${Date.now()}`,
            stationName: stationName.trim(),
            stationCode: stationCode.trim() || '—',
            ward: ward.trim() || defaultWard || 'Main Ward',
            agentName: agentName.trim() || 'Unassigned',
            agentPhone: agentPhone.trim(),
            agentStatus: status,
            registeredVoters: Number(registeredVoters) || 0,
            candidateVotes: cVotes,
            validVotes: vVotes,
            form34ARef: form34ARef.trim(),
            updatedAt: new Date().toISOString(),
        };

        const next = editingId
            ? stations.map(s => (s.id === editingId ? record : s))
            : [record, ...stations];
        await persistStations(next);
        setShowAdd(false);
        setEditingId(null);
        setStationName(''); setStationCode(''); setAgentName(''); setAgentPhone('');
        setRegisteredVoters(''); setCandidateVotes(''); setValidVotes(''); setForm34ARef('');
    };

    const startEdit = (s: PollingStationTally) => {
        setEditingId(s.id);
        setStationName(s.stationName);
        setStationCode(s.stationCode === '—' ? '' : s.stationCode);
        setWard(s.ward);
        setAgentName(s.agentName === 'Unassigned' ? '' : s.agentName);
        setAgentPhone(s.agentPhone);
        setRegisteredVoters(s.registeredVoters ? String(s.registeredVoters) : '');
        setCandidateVotes(s.candidateVotes ? String(s.candidateVotes) : '');
        setValidVotes(s.validVotes ? String(s.validVotes) : '');
        setForm34ARef(s.form34ARef || '');
        setShowAdd(true);
    };

    const toggleAgentCheckIn = async (s: PollingStationTally) => {
        const nextStatus: PollingStationTally['agentStatus'] =
            s.agentStatus === 'pending' ? 'checked_in' : (s.validVotes > 0 ? 'reported' : 'pending');
        const next = stations.map(item =>
            item.id === s.id ? { ...item, agentStatus: nextStatus, updatedAt: new Date().toISOString() } : item
        );
        await persistStations(next);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                            <ShieldCheck className="w-6 h-6 text-indigo-600" />
                            Polling Station Agents &amp; Parallel Tally
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                            Track agent deployment, Form 34A/34B submissions, and live vote tallies for {candidateName}.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={load}
                            className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingId(null);
                                setShowAdd(v => !v);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md"
                        >
                            <Plus className="w-4 h-4" />
                            Add Station / Tally
                        </button>
                    </div>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Stations Covered</p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.checkedIn} / {stats.totalStations}</p>
                        <p className="text-[11px] text-emerald-600 font-bold mt-0.5">{stats.reported} tallies submitted</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-300">{candidateName} Votes</p>
                        <p className="text-2xl font-black text-indigo-700 dark:text-indigo-200 mt-1">{stats.totalCandVotes.toLocaleString()}</p>
                        <p className="text-[11px] text-indigo-600/80 font-bold mt-0.5">Parallel tally total</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-300">Vote Share</p>
                        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-200 mt-1">{stats.voteShare}%</p>
                        <p className="text-[11px] text-emerald-600/80 font-bold mt-0.5">of {stats.totalValid.toLocaleString()} valid votes</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">Reported Turnout</p>
                        <p className="text-2xl font-black text-amber-700 dark:text-amber-200 mt-1">{stats.turnout}%</p>
                        <p className="text-[11px] text-amber-700/80 font-bold mt-0.5">Based on entered stations</p>
                    </div>
                </div>

                {/* Add / Edit Form */}
                {showAdd && (
                    <form onSubmit={handleSaveStation} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input required value={stationName} onChange={e => setStationName(e.target.value)} placeholder="Polling Station Name *" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input value={stationCode} onChange={e => setStationCode(e.target.value)} placeholder="Station Code (e.g. 042-01)" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input value={ward} onChange={e => setWard(e.target.value)} placeholder="Ward" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input value={agentName} onChange={e => setAgentName(e.target.value)} placeholder="Assigned Agent Name" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input value={agentPhone} onChange={e => setAgentPhone(e.target.value)} placeholder="Agent Phone (07xx...)" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input value={form34ARef} onChange={e => setForm34ARef(e.target.value)} placeholder="Form 34A / Serial Ref" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input type="number" min={0} value={registeredVoters} onChange={e => setRegisteredVoters(e.target.value)} placeholder="Registered Voters" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input type="number" min={0} value={candidateVotes} onChange={e => setCandidateVotes(e.target.value)} placeholder={`${candidateName} Votes`} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input type="number" min={0} value={validVotes} onChange={e => setValidVotes(e.target.value)} placeholder="Total Valid Votes Cast" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                        </div>
                        <div className="flex justify-end gap-2">
                            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider">
                                {saving ? 'Saving...' : editingId ? 'Update Station' : 'Save Station'}
                            </button>
                        </div>
                    </form>
                )}

                {/* Stations Table */}
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs min-w-[540px]">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th className="py-3 px-4">Polling Station</th>
                                <th className="py-3 px-4">Agent</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right">Votes</th>
                                <th className="py-3 px-4 text-right">Share</th>
                                <th className="py-3 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {stations.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-10 text-center text-slate-400 font-semibold">
                                        No polling stations added yet. Click &ldquo;Add Station / Tally&rdquo; to deploy agents and record tallies.
                                    </td>
                                </tr>
                            ) : (
                                stations.map(s => {
                                    const share = s.validVotes > 0 ? Math.round((s.candidateVotes / s.validVotes) * 100) : 0;
                                    return (
                                        <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-slate-900 dark:text-white">{s.stationName}</p>
                                                <p className="text-[10px] text-slate-400">{s.ward} • Code: {s.stationCode}{s.form34ARef ? ` • 34A: ${s.form34ARef}` : ''}</p>
                                            </td>
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-slate-700 dark:text-slate-200">{s.agentName}</p>
                                                {s.agentPhone && <p className="text-[10px] font-mono text-slate-400">{s.agentPhone}</p>}
                                            </td>
                                            <td className="py-3 px-4">
                                                <button type="button" onClick={() => toggleAgentCheckIn(s)}>
                                                    {s.agentStatus === 'reported' ? (
                                                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                                            <CheckCircle2 className="w-3 h-3" /> Reported
                                                        </span>
                                                    ) : s.agentStatus === 'checked_in' ? (
                                                        <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                                            <Users className="w-3 h-3" /> Checked In
                                                        </span>
                                                    ) : (
                                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[10px] font-black uppercase inline-flex items-center gap-1">
                                                            <Clock className="w-3 h-3" /> Pending
                                                        </span>
                                                    )}
                                                </button>
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                                                {s.candidateVotes.toLocaleString()} / {s.validVotes.toLocaleString()}
                                            </td>
                                            <td className="py-3 px-4 text-right font-black text-indigo-600">{share}%</td>
                                            <td className="py-3 px-4 text-right">
                                                <button type="button" onClick={() => startEdit(s)} className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 text-[10px] font-black uppercase text-indigo-600">
                                                    Enter Tally
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export const CampaignFinancePanel: React.FC<{
    institutionId: string;
}> = ({ institutionId }) => {
    const [entries, setEntries] = useState<CampaignLedgerEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showAdd, setShowAdd] = useState(false);

    const [kind, setKind] = useState<'contribution' | 'expense'>('contribution');
    const [category, setCategory] = useState('Supporter Contribution');
    const [partyName, setPartyName] = useState('');
    const [phone, setPhone] = useState('');
    const [method, setMethod] = useState<'M-Pesa' | 'Cash' | 'Bank'>('M-Pesa');
    const [reference, setReference] = useState('');
    const [amount, setAmount] = useState('');
    const [status, setStatus] = useState<'completed' | 'pending'>('completed');

    const load = useCallback(async () => {
        setLoading(true);
        const list = await fetchImsList<CampaignLedgerEntry>(institutionId, 'campaign_ledger');
        setEntries(list);
        setLoading(false);
    }, [institutionId]);

    useEffect(() => {
        load();
    }, [load]);

    const totals = useMemo(() => {
        const raised = entries.filter(e => e.kind === 'contribution' && e.status === 'completed').reduce((s, e) => s + Number(e.amount || 0), 0);
        const spent = entries.filter(e => e.kind === 'expense' && e.status === 'completed').reduce((s, e) => s + Number(e.amount || 0), 0);
        const pendingPayouts = entries.filter(e => e.kind === 'expense' && e.status === 'pending').reduce((s, e) => s + Number(e.amount || 0), 0);
        return { raised, spent, net: raised - spent, pendingPayouts };
    }, [entries]);

    const handleSaveEntry = async (e: React.FormEvent) => {
        e.preventDefault();
        const amt = Number(amount) || 0;
        if (!partyName.trim() || amt <= 0) return;
        setSaving(true);
        const rec: CampaignLedgerEntry = {
            id: `cfin_${Date.now()}`,
            kind,
            category: category.trim() || (kind === 'contribution' ? 'Contribution' : 'Agent Facilitation'),
            partyName: partyName.trim(),
            phone: phone.trim(),
            method,
            reference: reference.trim(),
            amount: amt,
            status,
            date: new Date().toISOString(),
        };
        const next = [rec, ...entries];
        setEntries(next);
        await saveImsList(institutionId, 'campaign_ledger', 'Campaign War Chest Ledger', next).catch(() => {});
        setSaving(false);
        setShowAdd(false);
        setPartyName(''); setPhone(''); setReference(''); setAmount('');
    };

    const markPaid = async (id: string) => {
        const next = entries.map(e => (e.id === id ? { ...e, status: 'completed' as const } : e));
        setEntries(next);
        await saveImsList(institutionId, 'campaign_ledger', 'Campaign War Chest Ledger', next).catch(() => {});
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2">
                            <Wallet className="w-6 h-6 text-emerald-600" />
                            Campaign War Chest &amp; Facilitation
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                            Track M-Pesa/donor contributions, rally budgets, and field agent facilitation payouts.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={load} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        </button>
                        <button type="button" onClick={() => setShowAdd(v => !v)} className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                            <Plus className="w-4 h-4" />
                            Record Entry
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-300 flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> Total Raised</p>
                        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-200 mt-1">KES {totals.raised.toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-rose-700 dark:text-rose-300 flex items-center gap-1"><TrendingDown className="w-3.5 h-3.5" /> Total Disbursed</p>
                        <p className="text-2xl font-black text-rose-700 dark:text-rose-200 mt-1">KES {totals.spent.toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700 dark:text-indigo-300">Net War Chest</p>
                        <p className="text-2xl font-black text-indigo-700 dark:text-indigo-200 mt-1">KES {totals.net.toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/50">
                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">Pending Payouts</p>
                        <p className="text-2xl font-black text-amber-700 dark:text-amber-200 mt-1">KES {totals.pendingPayouts.toLocaleString()}</p>
                    </div>
                </div>

                {showAdd && (
                    <form onSubmit={handleSaveEntry} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <select value={kind} onChange={e => {
                                const k = e.target.value as any;
                                setKind(k);
                                setCategory(k === 'contribution' ? 'Supporter Contribution' : 'Agent Facilitation');
                            }} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-black uppercase">
                                <option value="contribution">Contribution (Inflow)</option>
                                <option value="expense">Expense / Facilitation (Outflow)</option>
                            </select>
                            <input value={category} onChange={e => setCategory(e.target.value)} placeholder="Category" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input required type="number" min={1} value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount (KES) *" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <input required value={partyName} onChange={e => setPartyName(e.target.value)} placeholder={kind === 'contribution' ? 'Donor / Supporter Name *' : 'Agent / Vendor Name *'} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone (07xx...)" className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <select value={method} onChange={e => setMethod(e.target.value as any)} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
                                <option value="M-Pesa">M-Pesa</option>
                                <option value="Cash">Cash</option>
                                <option value="Bank">Bank Transfer</option>
                            </select>
                            <select value={status} onChange={e => setStatus(e.target.value as any)} className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold">
                                <option value="completed">Completed</option>
                                <option value="pending">Pending Payout</option>
                            </select>
                        </div>
                        <div className="flex justify-between items-center gap-3">
                            <input value={reference} onChange={e => setReference(e.target.value)} placeholder="M-Pesa Ref / Voucher No." className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold" />
                            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black uppercase tracking-wider">
                                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Entry'}
                            </button>
                        </div>
                    </form>
                )}

                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs min-w-[540px]">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th className="py-3 px-4">Party / Category</th>
                                <th className="py-3 px-4">Method &amp; Ref</th>
                                <th className="py-3 px-4">Type</th>
                                <th className="py-3 px-4 text-right">Amount</th>
                                <th className="py-3 px-4 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {entries.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-10 text-center text-slate-400 font-semibold">
                                        <FileText className="w-6 h-6 mx-auto mb-1 opacity-40" />
                                        No contributions or facilitation payouts recorded yet.
                                    </td>
                                </tr>
                            ) : (
                                entries.map(e => (
                                    <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="py-3 px-4">
                                            <p className="font-bold text-slate-900 dark:text-white">{e.partyName}</p>
                                            <p className="text-[10px] text-slate-400">{e.category}{e.phone ? ` • ${e.phone}` : ''}</p>
                                        </td>
                                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                                            {e.method}{e.reference ? ` (${e.reference})` : ''}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${e.kind === 'contribution' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                                {e.kind}
                                            </span>
                                        </td>
                                        <td className={`py-3 px-4 text-right font-mono font-black ${e.kind === 'contribution' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {e.kind === 'contribution' ? '+' : '-'} KES {e.amount.toLocaleString()}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            {e.status === 'completed' ? (
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase">Completed</span>
                                            ) : (
                                                <button type="button" onClick={() => markPaid(e.id)} className="px-2.5 py-1 rounded-full bg-amber-100 hover:bg-emerald-100 text-amber-700 hover:text-emerald-700 text-[10px] font-black uppercase">
                                                    Mark Paid
                                                </button>
                                            )}
                                        </td>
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
