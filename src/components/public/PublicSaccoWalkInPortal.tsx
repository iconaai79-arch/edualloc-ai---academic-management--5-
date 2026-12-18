import React, { useState } from 'react';
import { apiService } from '../../services/apiService';
import { CheckCircle2, ShieldCheck, Wallet, Phone, MessageCircle } from 'lucide-react';

interface PublicSaccoWalkInPortalProps {
    institutionId: string;
    institutionName?: string;
}

export const PublicSaccoWalkInPortal: React.FC<PublicSaccoWalkInPortalProps> = ({
    institutionId,
    institutionName = 'Financial SACCO',
}) => {
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [nationalId, setNationalId] = useState('');
    const [email, setEmail] = useState('');
    const [occupation, setOccupation] = useState('');
    const [desiredLoanAmount, setDesiredLoanAmount] = useState('');
    const [loanPurpose, setLoanPurpose] = useState('');
    const [monthlySavings, setMonthlySavings] = useState('2000');
    const [nextOfKinName, setNextOfKinName] = useState('');
    const [nextOfKinPhone, setNextOfKinPhone] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [submittedRef, setSubmittedRef] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!fullName.trim() || !phone.trim()) {
            setError('Please enter your full name and phone number.');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const nowIso = new Date().toISOString();
            const refCode = `SAC-W${Date.now().toString().slice(-4)}`;
            const record = {
                id: `sacco_mem_walkin_${Date.now()}`,
                institutionId,
                userId: '',
                memberNumber: refCode,
                name: fullName.trim(),
                role: 'prospect',
                phoneNumber: phone.trim(),
                email: email.trim() || undefined,
                nationalId: nationalId.trim() || undefined,
                occupation: occupation.trim() || undefined,
                shareCapital: 0,
                savingsBalance: 0,
                monthlyContribution: Math.max(0, Number(monthlySavings) || 0),
                nextOfKinName: nextOfKinName.trim() || undefined,
                nextOfKinPhone: nextOfKinPhone.trim() || undefined,
                status: 'prospect',
                notes: desiredLoanAmount ? `Walk-in loan inquiry: KES ${Number(desiredLoanAmount).toLocaleString()} (${loanPurpose || 'General'})` : 'Walk-in membership inquiry',
                joinedAt: nowIso,
                updatedAt: nowIso,
            };
            await apiService.saveModuleRecord('edu_sacco_members', record);
            setSubmittedRef(refCode);
        } catch (err: any) {
            setError(err?.message || 'Could not submit your inquiry right now. Please try again or speak to our desk officer.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white flex flex-col items-center justify-center p-4 sm:p-6">
            <div className="w-full max-w-xl bg-white text-slate-900 rounded-[2rem] shadow-2xl overflow-hidden border border-white/10">
                <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-teal-900 text-white p-6 sm:p-8">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300 text-[10px] font-black uppercase tracking-widest">
                        <ShieldCheck className="w-3.5 h-3.5" /> Official SACCO Onboarding
                    </span>
                    <h1 className="text-2xl font-black tracking-tight mt-2 flex items-center gap-2">
                        <Wallet className="w-6 h-6 text-teal-400" />
                        {institutionName}
                    </h1>
                    <p className="text-xs text-slate-300 mt-1">
                        Register as a new SACCO member or express interest in a loan. Our Credit Officer will review your details and reach out shortly.
                    </p>
                </div>

                {submittedRef ? (
                    <div className="p-8 text-center space-y-4">
                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                            <CheckCircle2 className="w-9 h-9" />
                        </div>
                        <h2 className="text-xl font-black text-slate-900">Registration Received!</h2>
                        <p className="text-sm text-slate-600">
                            Thank you, <strong>{fullName}</strong>. Your walk-in reference number is{' '}
                            <span className="font-mono font-black text-indigo-600">{submittedRef}</span>.
                            Our SACCO Credit Officer has received your details and will contact you on <strong>{phone}</strong>.
                        </p>
                        <button
                            type="button"
                            onClick={() => {
                                setSubmittedRef(null);
                                setFullName('');
                                setPhone('');
                                setNationalId('');
                                setEmail('');
                                setOccupation('');
                                setDesiredLoanAmount('');
                                setLoanPurpose('');
                            }}
                            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase"
                        >
                            Submit Another Inquiry
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
                        {error && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Full Name *</label>
                            <input required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="e.g. Grace Wanjiku Mwangi" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Phone Number (M-Pesa) *</label>
                                <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="07XX XXX XXX" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">National ID / Passport #</label>
                                <input value={nationalId} onChange={e => setNationalId(e.target.value)} placeholder="e.g. 32456789" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Email (Optional)</label>
                                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Occupation / Business</label>
                                <input value={occupation} onChange={e => setOccupation(e.target.value)} placeholder="e.g. Trader, Teacher, Nurse" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Planned Monthly Savings (KES)</label>
                                <input type="number" min={0} value={monthlySavings} onChange={e => setMonthlySavings(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold" />
                            </div>
                            <div>
                                <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Loan Amount Interested In (Optional)</label>
                                <input type="number" min={0} value={desiredLoanAmount} onChange={e => setDesiredLoanAmount(e.target.value)} placeholder="e.g. 50000" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[11px] font-black uppercase text-slate-500 mb-1">Loan Purpose / Notes (Optional)</label>
                            <input value={loanPurpose} onChange={e => setLoanPurpose(e.target.value)} placeholder="e.g. Business Expansion, Asset Finance, Emergency" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input value={nextOfKinName} onChange={e => setNextOfKinName(e.target.value)} placeholder="Next of Kin Name" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                            <input type="tel" value={nextOfKinPhone} onChange={e => setNextOfKinPhone(e.target.value)} placeholder="Next of Kin Phone" className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold" />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-black text-sm uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:opacity-60"
                        >
                            {submitting ? 'Submitting...' : 'Submit Registration & Loan Inquiry'}
                        </button>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-4 text-xs font-bold text-slate-500">
                            <a href="tel:+254723348912" className="inline-flex items-center gap-1 hover:text-indigo-600"><Phone className="w-3.5 h-3.5" /> 0723 348 912</a>
                            <a href="https://wa.me/254723348912" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800"><MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support</a>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default PublicSaccoWalkInPortal;
