import React, { useState, useEffect } from 'react';
import { Sparkles, X, Copy, Check, Share2, Loader2 } from 'lucide-react';
import type { RetailInventoryItem } from '../../types';

interface RetailAiMarketingModalProps {
    product: RetailInventoryItem | null;
    storeName: string;
    institutionId: string;
    onClose: () => void;
}

interface MarketingPack {
    whatsappPost: string;
    facebookInstagramPost: string;
    tiktokScript: string;
    seoHeadline: string;
}

export const RetailAiMarketingModal: React.FC<RetailAiMarketingModalProps> = ({
    product,
    storeName,
    institutionId,
    onClose,
}) => {
    const [pack, setPack] = useState<MarketingPack | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string>('');

    const storeUrl = typeof window !== 'undefined' ? `${window.location.origin}/?store=${encodeURIComponent(institutionId)}` : '';

    const buildFallbackPack = (p: RetailInventoryItem): MarketingPack => {
        const price = Number(p.srpPrice || p.basePrice || 0).toLocaleString();
        const sub = (p as any).subCategory || (p as any).metadata?.subCategory || p.category;
        const specs = (p as any).metadata?.specs || {};
        const specLine = [specs.ramGb && specs.storageGb ? `${specs.ramGb}/${specs.storageGb}` : '', specs.batteryMah, specs.rearCamera].filter(Boolean).join(' • ');
        return {
            whatsappPost: `🔥 *${p.name}* (${sub}) — NOW IN STOCK at *${storeName}*!\n💰 Price: *KSh ${price}*\n${specLine ? `✨ ${specLine}\n` : ''}📦 Order directly online: ${storeUrl}`,
            facebookInstagramPost: `Upgrade your experience with the ${p.name}! 🚀\n\n${p.description || specLine || 'Top quality, genuine stock, ready for fast delivery.'}\n\n💰 Only KSh ${price} at ${storeName}.\n🛒 Shop now: ${storeUrl}\n\n#${(p as any).brand || 'Smartphones'} #KenyaTech #OnlineShopping #${storeName.replace(/\s+/g, '')}`,
            tiktokScript: `[0-3s HOOK]: Stop scrolling! Check out the ${p.name} now available at ${storeName}!\n[3-10s SPECS]: ${specLine || p.description || 'Packed with top features for everyday use.'}\n[10-15s CTA]: Grab yours today for just KSh ${price} — link in bio or DM us to order!`,
            seoHeadline: `Buy ${p.name} in Kenya — KSh ${price} | ${storeName}`,
        };
    };

    const generatePack = async () => {
        if (!product) return;
        setIsLoading(true);
        try {
            const prompt = `Create an online marketing kit for a retail product sold in Kenya by "${storeName}".
Product: ${product.name}
Brand: ${(product as any).brand || (product as any).metadata?.brand || ''}
Category: ${product.category} / ${(product as any).subCategory || (product as any).metadata?.subCategory || ''}
Price: KSh ${Number(product.srpPrice || product.basePrice || 0).toLocaleString()}
Specs: ${JSON.stringify((product as any).metadata?.specs || {})}
Description: ${product.description || ''}
Store Link: ${storeUrl}

Return STRICT JSON with keys:
{
  "whatsappPost": "Punchy WhatsApp Status / Broadcast copy with emojis, price, top 3 specs, and the store link",
  "facebookInstagramPost": "Engaging Facebook/Instagram post with call-to-action and 5 relevant hashtags",
  "tiktokScript": "15-second TikTok/Reels video script with Hook, Key Highlights, and CTA",
  "seoHeadline": "SEO-friendly title under 65 characters"
}`;

            const resp = await fetch('/api/ai', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: prompt,
                    config: { responseMimeType: 'application/json', temperature: 0.7 },
                }),
            });
            const data = await resp.json().catch(() => ({}));
            const rawText = String(data?.text || '');
            const match = rawText.match(/\{[\s\S]*\}/);
            if (resp.ok && match) {
                const parsed = JSON.parse(match[0]);
                if (parsed.whatsappPost) {
                    setPack(parsed);
                    setIsLoading(false);
                    return;
                }
            }
            setPack(buildFallbackPack(product));
        } catch {
            setPack(buildFallbackPack(product));
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (product) generatePack();
    }, [product?.id]);

    if (!product) return null;

    const handleCopy = (key: string, text: string) => {
        navigator.clipboard?.writeText(text).catch(() => {});
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(''), 2000);
    };

    return (
        <div className="fixed inset-0 z-[650] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-base sm:text-lg font-black uppercase tracking-tight">AI Marketing Kit</h3>
                            <p className="text-[11px] text-emerald-100 font-medium">{product.name} • KSh {Number(product.srpPrice || product.basePrice || 0).toLocaleString()}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-white/15 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-4 flex-1">
                    {isLoading || !pack ? (
                        <div className="py-16 text-center space-y-3">
                            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
                            <p className="text-xs font-black uppercase tracking-widest text-slate-500">Crafting WhatsApp, Facebook &amp; TikTok campaigns...</p>
                        </div>
                    ) : (
                        <>
                            {[
                                { key: 'whatsapp', label: 'WhatsApp Status / Broadcast', text: pack.whatsappPost, isWhatsapp: true },
                                { key: 'fb', label: 'Facebook & Instagram Post', text: pack.facebookInstagramPost },
                                { key: 'tiktok', label: 'TikTok / Reels 15s Video Script', text: pack.tiktokScript },
                                { key: 'seo', label: 'Google / Link Preview Headline', text: pack.seoHeadline },
                            ].map(item => (
                                <div key={item.key} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">{item.label}</span>
                                        <div className="flex items-center gap-1.5">
                                            {item.isWhatsapp && (
                                                <a
                                                    href={`https://wa.me/?text=${encodeURIComponent(item.text)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                                                >
                                                    <Share2 className="w-3 h-3" /> Share
                                                </a>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(item.key, item.text)}
                                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1"
                                            >
                                                {copiedKey === item.key ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                                {copiedKey === item.key ? 'Copied' : 'Copy'}
                                            </button>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-medium">{item.text}</p>
                                </div>
                            ))}

                            <div className="flex justify-end pt-2">
                                <button
                                    type="button"
                                    onClick={generatePack}
                                    className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    <Sparkles className="w-3.5 h-3.5" /> Regenerate Copy
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
