import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Upload, Trash2, Palette, Image as ImageIcon, FileText } from 'lucide-react';
import { photoMarketplaceService } from '../../services/photoMarketplaceService';
import type { Photographer } from '../../types';

interface Props {
    photographer: Photographer;
    onUpdated: (p: Photographer) => void;
    onFlash: (type: 'ok' | 'err', text: string) => void;
}

export const PhotographerBrandingTab: React.FC<Props> = ({ photographer, onUpdated, onFlash }) => {
    const defaultSlug = photographer.studioSlug
        || (photographer.businessName || photographer.displayName || 'studio').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    const [form, setForm] = useState({
        businessName: photographer.businessName || photographer.displayName || '',
        studioSlug: defaultSlug,
        location: photographer.location || '',
        bio: photographer.bio || '',
        instagramUrl: photographer.instagramUrl || '',
        accentColor: photographer.accentColor || '#4f46e5',
        logoUrl: photographer.logoUrl || null,
        coverUrl: photographer.coverUrl || null,
        letterheadUrl: photographer.letterheadUrl || null,
        footerImageUrl: photographer.footerImageUrl || null,
        footerNote: photographer.footerNote || '',
        portfolioPhotos: photographer.portfolioPhotos || [],
    });
    const [uploading, setUploading] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState(false);

    const studioUrl = `${window.location.origin}/?view=photos&studio=${encodeURIComponent(form.studioSlug || photographer.id)}`;

    const handleUpload = async (kind: 'logo' | 'cover' | 'letterhead' | 'footer', e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploading(kind);
        try {
            const url = await photoMarketplaceService.uploadBrandingAsset(photographer.id, kind, file);
            setForm(prev => ({
                ...prev,
                ...(kind === 'logo' ? { logoUrl: url } : {}),
                ...(kind === 'cover' ? { coverUrl: url } : {}),
                ...(kind === 'letterhead' ? { letterheadUrl: url } : {}),
                ...(kind === 'footer' ? { footerImageUrl: url } : {}),
            }));
            onFlash('ok', `${kind[0].toUpperCase() + kind.slice(1)} uploaded — click Save Branding to publish.`);
        } catch (err: any) {
            onFlash('err', err?.message || 'Upload failed.');
        } finally {
            setUploading(null);
        }
    };

    const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;
        setUploading('portfolio');
        try {
            const added: Array<{ url: string; caption?: string; category?: string }> = [];
            for (const f of files.slice(0, 8)) {
                const url = await photoMarketplaceService.uploadBrandingAsset(photographer.id, 'portfolio', f);
                added.push({ url, caption: f.name.replace(/\.[^.]+$/, '') });
            }
            setForm(prev => ({ ...prev, portfolioPhotos: [...prev.portfolioPhotos, ...added].slice(0, 24) }));
            onFlash('ok', `Added ${added.length} portfolio photo(s) — click Save Branding to publish.`);
        } catch (err: any) {
            onFlash('err', err?.message || 'Portfolio upload failed.');
        } finally {
            setUploading(null);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const updated = await photoMarketplaceService.updateBranding(photographer.id, form);
            onUpdated(updated);
            onFlash('ok', 'Studio branding, letterhead & public portfolio page saved!');
        } catch (err: any) {
            onFlash('err', err?.message || 'Could not save branding.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSave} className="space-y-6">
            {/* Dedicated Studio URL Banner */}
            <div className="p-5 rounded-3xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
                <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200">Your Dedicated Public Studio Page</p>
                    <p className="text-sm font-mono font-bold break-all mt-0.5">{studioUrl}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button type="button" onClick={() => { navigator.clipboard.writeText(studioUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-black">
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Copied' : 'Copy Link'}
                    </button>
                    <a href={studioUrl} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-indigo-700 text-xs font-black">
                        <ExternalLink className="w-4 h-4" /> Open Page
                    </a>
                </div>
            </div>

            {/* Identity & Theme */}
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                    <Palette className="w-4 h-4 text-indigo-600" /> Studio Profile &amp; Theme
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Studio / Brand Name</label>
                        <input required className="form-input w-full rounded-xl text-sm" value={form.businessName}
                            onChange={e => setForm({ ...form, businessName: e.target.value })} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Custom Studio Page Slug</label>
                        <input required className="form-input w-full rounded-xl text-sm font-mono" placeholder="e.g. rift-valley-lens" value={form.studioSlug}
                            onChange={e => setForm({ ...form, studioSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Location / City</label>
                        <input className="form-input w-full rounded-xl text-sm" placeholder="e.g. Nairobi & Mombasa, Kenya" value={form.location}
                            onChange={e => setForm({ ...form, location: e.target.value })} />
                    </div>
                    <div className="flex items-end gap-3">
                        <div className="flex-1">
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Instagram / Website URL</label>
                            <input className="form-input w-full rounded-xl text-sm" placeholder="https://instagram.com/yourstudio" value={form.instagramUrl}
                                onChange={e => setForm({ ...form, instagramUrl: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Brand Color</label>
                            <input type="color" className="w-12 h-10 rounded-xl cursor-pointer border" value={form.accentColor}
                                onChange={e => setForm({ ...form, accentColor: e.target.value })} />
                        </div>
                    </div>
                </div>
                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">About Your Studio (shown on your public page)</label>
                    <textarea rows={3} className="form-textarea w-full rounded-xl text-sm"
                        placeholder="Tell clients about your wedding, graduation, beach holiday & corporate photography style..."
                        value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} />
                </div>
            </section>

            {/* Logo, Cover & Official Letterhead */}
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" /> Logo, Cover Banner &amp; Branded Letterheads
                </h3>
                <p className="text-xs text-slate-500">Your logo and letterhead appear automatically on every Quotation, Invoice, and Receipt you print for clients.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {([
                        { key: 'logo', label: 'Studio Logo', val: form.logoUrl, hint: 'Square PNG/JPG (shown on page & invoices)' },
                        { key: 'cover', label: 'Hero Cover Banner', val: form.coverUrl, hint: 'Wide banner for top of your public page' },
                        { key: 'letterhead', label: 'Official Letterhead Header', val: form.letterheadUrl, hint: 'Full-width header banner for quotes & invoices' },
                        { key: 'footer', label: 'Document Footer Banner (optional)', val: form.footerImageUrl, hint: 'Bottom strip on printed quotes & receipts' },
                    ] as const).map(item => (
                        <div key={item.key} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-black">{item.label}</p>
                                    <p className="text-[11px] text-slate-400">{item.hint}</p>
                                </div>
                                {item.val && (
                                    <button type="button" onClick={() => setForm(prev => ({
                                        ...prev,
                                        ...(item.key === 'logo' ? { logoUrl: null } : {}),
                                        ...(item.key === 'cover' ? { coverUrl: null } : {}),
                                        ...(item.key === 'letterhead' ? { letterheadUrl: null } : {}),
                                        ...(item.key === 'footer' ? { footerImageUrl: null } : {}),
                                    }))} className="text-xs text-rose-600 font-bold">Remove</button>
                                )}
                            </div>
                            {item.val && (
                                <img src={item.val} alt={item.label} className="h-20 w-full object-contain rounded-xl bg-slate-50 dark:bg-slate-800 p-1" />
                            )}
                            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold cursor-pointer">
                                <Upload className="w-3.5 h-3.5" />
                                {uploading === item.key ? 'Uploading...' : item.val ? 'Replace Image' : 'Upload Image'}
                                <input type="file" accept="image/*" className="hidden" disabled={Boolean(uploading)} onChange={e => handleUpload(item.key, e)} />
                            </label>
                        </div>
                    ))}
                </div>

                <div>
                    <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Invoice / Quote Footer Note (Payment Details &amp; Terms)</label>
                    <textarea rows={2} className="form-textarea w-full rounded-xl text-sm"
                        placeholder="e.g. M-Pesa Till 123456 · 30% deposit confirms booking · Balance due before final delivery."
                        value={form.footerNote} onChange={e => setForm({ ...form, footerNote: e.target.value })} />
                </div>
            </section>

            {/* Portfolio Showcase Photos */}
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                            <ImageIcon className="w-4 h-4 text-indigo-600" /> Portfolio Showcase ({form.portfolioPhotos.length}/24)
                        </h3>
                        <p className="text-xs text-slate-500">Upload your best Weddings, Graduations, Beach &amp; Corporate shots to showcase on your public page.</p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase cursor-pointer">
                        <Upload className="w-4 h-4" />
                        {uploading === 'portfolio' ? 'Uploading...' : 'Add Portfolio Photos'}
                        <input type="file" multiple accept="image/*" className="hidden" disabled={Boolean(uploading)} onChange={handlePortfolioUpload} />
                    </label>
                </div>

                {form.portfolioPhotos.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                        {form.portfolioPhotos.map((p, idx) => (
                            <div key={`${p.url}-${idx}`} className="relative aspect-square rounded-2xl overflow-hidden bg-slate-100 group">
                                <img src={p.url} alt={p.caption || 'Portfolio'} className="w-full h-full object-cover" />
                                <button type="button"
                                    onClick={() => setForm(prev => ({ ...prev, portfolioPhotos: prev.portfolioPhotos.filter((_, i) => i !== idx) }))}
                                    className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <button type="submit" disabled={saving || Boolean(uploading)}
                className="px-8 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-60">
                {saving ? 'Saving Branding...' : 'Save Studio Branding & Portfolio'}
            </button>
        </form>
    );
};
