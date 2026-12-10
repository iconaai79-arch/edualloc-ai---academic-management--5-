import React, { useState } from 'react';
import { Sparkles, X, Scale, CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import type { RetailInventoryItem } from '../../types';

interface MarketplaceAiAdvisorModalProps {
    isOpen: boolean;
    initialTab?: 'advisor' | 'compare';
    onClose: () => void;
    storeName: string;
    products: RetailInventoryItem[];
    compareIds: string[];
    onToggleCompare: (id: string) => void;
    onSelectProduct: (product: RetailInventoryItem) => void;
}

interface AiRecommendation {
    productId: string;
    reason: string;
    highlight?: string;
}

const QUICK_PROMPTS = [
    'Best camera phone with long battery life',
    'Best phone for gaming & high performance',
    'Affordable everyday smartphone with good value',
    'Best flagship or foldable phone in stock',
];

const getSpecs = (p: any): Record<string, any> =>
    p?.metadata?.specs && typeof p.metadata.specs === 'object' ? p.metadata.specs : {};

export const MarketplaceAiAdvisorModal: React.FC<MarketplaceAiAdvisorModalProps> = ({
    isOpen,
    initialTab = 'advisor',
    onClose,
    storeName,
    products,
    compareIds,
    onToggleCompare,
    onSelectProduct,
}) => {
    const [tab, setTab] = useState<'advisor' | 'compare'>(initialTab);
    const [query, setQuery] = useState('');
    const [maxBudget, setMaxBudget] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [headline, setHeadline] = useState('');
    const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);
    const [compareVerdict, setCompareVerdict] = useState('');
    const [isComparing, setIsComparing] = useState(false);

    if (!isOpen) return null;

    const compareProducts = products.filter(p => compareIds.includes(p.id));

    const buildCatalogSnapshot = () => {
        const budgetNum = Number(maxBudget.replace(/[^0-9.]/g, '')) || 0;
        const pool = products
            .filter(p => Number(p.quantity || 0) > 0)
            .filter(p => !budgetNum || Number(p.srpPrice || p.basePrice || 0) <= budgetNum * 1.15);
        const list = (pool.length > 0 ? pool : products).slice(0, 45);
        return list.map(p => ({
            id: p.id,
            name: p.name,
            brand: (p as any).brand || (p as any).metadata?.brand || '',
            category: p.category,
            tier: (p as any).subCategory || (p as any).metadata?.subCategory || '',
            price: Number(p.srpPrice || p.basePrice || 0),
            specs: getSpecs(p),
            description: (p.description || '').slice(0, 140),
        }));
    };

    const runLocalAdvisorFallback = (userNeed: string): { headline: string; recs: AiRecommendation[] } => {
        const q = userNeed.toLowerCase();
        const budgetNum = Number(maxBudget.replace(/[^0-9.]/g, '')) || 0;
        const scored = products.map(p => {
            const price = Number(p.srpPrice || p.basePrice || 0);
            const specs = getSpecs(p);
            const blob = `${p.name} ${p.category} ${(p as any).subCategory || ''} ${(p as any).brand || ''} ${p.description || ''} ${Object.values(specs).join(' ')}`.toLowerCase();
            let score = Number(p.quantity || 0) > 0 ? 10 : 0;
            if (budgetNum > 0 && price > 0) {
                score += price <= budgetNum ? 25 : -15;
            }
            q.split(/\s+/).filter(w => w.length > 2).forEach(w => {
                if (blob.includes(w)) score += 8;
            });
            if (/gaming|performance|fast/.test(q) && /gaming|snapdragon|dimensity|144hz|185hz|16gb|24gb/.test(blob)) score += 15;
            if (/camera|photo/.test(q) && /200mp|108mp|50mp|leica|zeiss|hasselblad|periscope/.test(blob)) score += 15;
            if (/battery|long/.test(q) && /6,000|6000|6500|7000|7500|8000/.test(blob)) score += 15;
            if (/budget|cheap|afford/.test(q) && (/budget|mid-range/.test(blob) || (price > 0 && price < 35000))) score += 15;
            return { p, score };
        }).sort((a, b) => b.score - a.score).slice(0, 3);

        return {
            headline: `Top ${scored.length} matches from ${storeName} for your needs:`,
            recs: scored.map(({ p }) => ({
                productId: p.id,
                reason: p.description || `${p.category} (${(p as any).subCategory || 'In Stock'}) at KSh ${Number(p.srpPrice || p.basePrice || 0).toLocaleString()}.`,
                highlight: (p as any).subCategory || p.category,
            })),
        };
    };

    const handleAskAdvisor = async (promptOverride?: string) => {
        const finalQuery = (promptOverride ?? query).trim();
        if (!finalQuery) return;
        setQuery(finalQuery);
        setIsLoading(true);
        setHeadline('');
        setRecommendations([]);

        try {
            const catalog = buildCatalogSnapshot();
            const sysPrompt = `You are a helpful shopping advisor for "${storeName}". Recommend ONLY products from the provided JSON catalog. Respond in strict JSON: {"headline":"short 1-sentence summary","recommendations":[{"productId":"exact id","highlight":"2-4 word badge","reason":"1-2 concise sentences explaining why it fits the buyer"}]}. Pick at most 3 products.`;
            const userMsg = `Buyer request: "${finalQuery}"${maxBudget ? ` | Max Budget: KSh ${maxBudget}` : ''}\nCatalog:\n${JSON.stringify(catalog)}`;

            const resp = await fetch('/api/ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: `${sysPrompt}\n\n${userMsg}`,
                    config: { responseMimeType: 'application/json', temperature: 0.3 },
                }),
            });
            const data = await resp.json().catch(() => ({}));
            const rawText = String(data?.text || '');
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (resp.ok && jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                const validRecs = (Array.isArray(parsed.recommendations) ? parsed.recommendations : [])
                    .filter((r: any) => products.some(p => p.id === r.productId))
                    .slice(0, 3);
                if (validRecs.length > 0) {
                    setHeadline(parsed.headline || `Recommended for you at ${storeName}:`);
                    setRecommendations(validRecs);
                    setIsLoading(false);
                    return;
                }
            }
            const fb = runLocalAdvisorFallback(finalQuery);
            setHeadline(fb.headline);
            setRecommendations(fb.recs);
        } catch {
            const fb = runLocalAdvisorFallback(finalQuery);
            setHeadline(fb.headline);
            setRecommendations(fb.recs);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCompareWithAi = async () => {
        if (compareProducts.length < 2) return;
        setIsComparing(true);
        setCompareVerdict('');
        try {
            const summary = compareProducts.map(p => ({
                name: p.name,
                brand: (p as any).brand || (p as any).metadata?.brand || '',
                tier: (p as any).subCategory || (p as any).metadata?.subCategory || '',
                price: Number(p.srpPrice || p.basePrice || 0),
                specs: getSpecs(p),
                description: p.description || '',
            }));
            const resp = await fetch('/api/ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: `Compare these products for a buyer at ${storeName}. Give a clear, concise 4-5 bullet buying verdict covering best value, best performance/camera/battery, and who should pick each one:\n${JSON.stringify(summary)}`,
                }),
            });
            const data = await resp.json().catch(() => ({}));
            if (resp.ok && data?.text) {
                setCompareVerdict(String(data.text));
            } else {
                const cheapest = [...compareProducts].sort((a, b) => Number(a.srpPrice || 0) - Number(b.srpPrice || 0))[0];
                setCompareVerdict(`Best Value: ${cheapest.name} at KSh ${Number(cheapest.srpPrice || cheapest.basePrice || 0).toLocaleString()}. Compare RAM, battery, and camera specs above to pick the best fit for your daily use.`);
            }
        } catch {
            setCompareVerdict('Compare the key specs and price above — tap any item to order or send an inquiry.');
        } finally {
            setIsComparing(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[200] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="p-5 sm:p-6 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base sm:text-lg font-black uppercase tracking-tight">AI Shopping Assistant</h3>
                            <p className="text-[11px] text-indigo-100 font-medium">Smart recommendations &amp; comparisons from {storeName}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-white/15 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-6 pt-4 flex gap-2 border-b border-slate-100 pb-3">
                    <button
                        type="button"
                        onClick={() => setTab('advisor')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                            tab === 'advisor' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        Help Me Choose
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('compare')}
                        className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                            tab === 'compare' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                        <Scale className="w-3.5 h-3.5" />
                        Compare ({compareProducts.length}/3)
                    </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-5 flex-1">
                    {tab === 'advisor' ? (
                        <>
                            <div className="space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <input
                                        type="text"
                                        value={query}
                                        onChange={e => setQuery(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAskAdvisor()}
                                        placeholder="What are you looking for? e.g. best camera & big battery"
                                        className="sm:col-span-2 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                                    />
                                    <input
                                        type="number"
                                        value={maxBudget}
                                        onChange={e => setMaxBudget(e.target.value)}
                                        placeholder="Max Budget (KSh)"
                                        className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
                                    />
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_PROMPTS.map(qp => (
                                        <button
                                            key={qp}
                                            type="button"
                                            onClick={() => handleAskAdvisor(qp)}
                                            className="px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold transition-colors"
                                        >
                                            {qp}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    disabled={isLoading || !query.trim()}
                                    onClick={() => handleAskAdvisor()}
                                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-md transition-all"
                                >
                                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                    {isLoading ? 'Analyzing Catalog...' : 'Find Best Matches'}
                                </button>
                            </div>

                            {headline && (
                                <div className="space-y-3">
                                    <p className="text-xs font-black text-slate-800">{headline}</p>
                                    <div className="space-y-3">
                                        {recommendations.map(rec => {
                                            const prod = products.find(p => p.id === rec.productId);
                                            if (!prod) return null;
                                            const price = Number(prod.srpPrice || prod.basePrice || 0);
                                            return (
                                                <div key={rec.productId} className="p-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <h4 className="text-sm font-black text-slate-900">{prod.name}</h4>
                                                            {rec.highlight && (
                                                                <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-black uppercase tracking-wider">
                                                                    {rec.highlight}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-600 font-medium leading-relaxed">{rec.reason}</p>
                                                        <p className="text-xs font-black text-emerald-700">KSh {price.toLocaleString()}</p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => { onSelectProduct(prod); onClose(); }}
                                                        className="px-4 py-2.5 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors"
                                                    >
                                                        View &amp; Order <ArrowRight className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="space-y-4">
                            {compareProducts.length < 2 ? (
                                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 px-6">
                                    <Scale className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                                    <p className="text-sm font-black text-slate-700">Select 2 or 3 products to compare</p>
                                    <p className="text-xs text-slate-500 mt-1">Click the "Compare" button on product cards in the catalog, then open this tab for an AI side-by-side verdict.</p>
                                </div>
                            ) : (
                                <>
                                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 border-b border-slate-200">
                                                <tr>
                                                    <th className="p-3 font-black uppercase text-[10px] text-slate-500">Feature</th>
                                                    {compareProducts.map(p => (
                                                        <th key={p.id} className="p-3 font-black text-slate-900">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span>{p.name}</span>
                                                                <button type="button" onClick={() => onToggleCompare(p.id)} className="text-rose-500 text-[10px] hover:underline">Remove</button>
                                                            </div>
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">Price</td>
                                                    {compareProducts.map(p => <td key={p.id} className="p-3 font-black text-emerald-700">KSh {Number(p.srpPrice || p.basePrice || 0).toLocaleString()}</td>)}
                                                </tr>
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">Tier / Sub-Category</td>
                                                    {compareProducts.map(p => <td key={p.id} className="p-3 font-bold text-slate-800">{(p as any).subCategory || (p as any).metadata?.subCategory || p.category}</td>)}
                                                </tr>
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">RAM / Storage</td>
                                                    {compareProducts.map(p => {
                                                        const s = getSpecs(p);
                                                        return <td key={p.id} className="p-3 font-semibold text-slate-700">{[s.ramGb, s.storageGb].filter(Boolean).join(' / ') || '—'}</td>;
                                                    })}
                                                </tr>
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">Processor</td>
                                                    {compareProducts.map(p => <td key={p.id} className="p-3 font-semibold text-slate-700">{getSpecs(p).processor || '—'}</td>)}
                                                </tr>
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">Camera</td>
                                                    {compareProducts.map(p => <td key={p.id} className="p-3 font-semibold text-slate-700">{getSpecs(p).rearCamera || '—'}</td>)}
                                                </tr>
                                                <tr>
                                                    <td className="p-3 font-bold text-slate-500">Battery</td>
                                                    {compareProducts.map(p => <td key={p.id} className="p-3 font-semibold text-slate-700">{getSpecs(p).batteryMah || '—'}</td>)}
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isComparing}
                                        onClick={handleCompareWithAi}
                                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-md"
                                    >
                                        {isComparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                                        {isComparing ? 'Generating AI Verdict...' : 'Get AI Buying Verdict'}
                                    </button>

                                    {compareVerdict && (
                                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-slate-800 whitespace-pre-line leading-relaxed space-y-1">
                                            <div className="flex items-center gap-1.5 text-emerald-700 font-black uppercase text-[10px] tracking-wider mb-1">
                                                <CheckCircle2 className="w-4 h-4" /> AI Buying Verdict
                                            </div>
                                            {compareVerdict}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
