import React, { useMemo, useState } from 'react';
import { apiService } from '../../services/apiService';

export interface VendorReview {
    id: string;
    institutionId?: string;
    institution_id?: string;
    productId?: string;
    product_id?: string;
    productName?: string;
    product_name?: string;
    reviewerName?: string;
    reviewer_name?: string;
    reviewerPhone?: string;
    reviewer_phone?: string;
    rating: number;
    tags?: string[];
    comment?: string;
    verifiedBuyer?: boolean;
    verified_buyer?: boolean;
    createdAt?: string;
    created_at?: string;
    updatedAt?: string;
    updated_at?: string;
}

export interface VendorRatingSummary {
    average: number;
    count: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export const QUICK_REVIEW_TAGS = [
    'Genuine Product',
    'Fast Delivery',
    'Great Communication',
    'Fair Pricing',
    'Well Packaged',
    'Trusted Seller'
];

const STAR_LABELS: Record<number, string> = {
    1: 'Poor',
    2: 'Fair',
    3: 'Good',
    4: 'Very Good',
    5: 'Excellent'
};

export const normalizeReviewPhone = (phone: string): string => {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length >= 9) return digits.slice(-9);
    return digits;
};

export const computeVendorRatingsMap = (reviews: VendorReview[]): Record<string, VendorRatingSummary> => {
    const map: Record<string, { sum: number; count: number; distribution: Record<1 | 2 | 3 | 4 | 5, number> }> = {};
    for (const r of reviews || []) {
        const vendorId = String(r.institution_id || r.institutionId || '').trim();
        const score = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0))));
        if (!vendorId || !score) continue;
        if (!map[vendorId]) {
            map[vendorId] = { sum: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
        }
        map[vendorId].sum += score;
        map[vendorId].count += 1;
        map[vendorId].distribution[score as 1 | 2 | 3 | 4 | 5] += 1;
    }
    const result: Record<string, VendorRatingSummary> = {};
    for (const [vendorId, data] of Object.entries(map)) {
        result[vendorId] = {
            average: data.count > 0 ? Number((data.sum / data.count).toFixed(1)) : 0,
            count: data.count,
            distribution: data.distribution
        };
    }
    return result;
};

interface VendorRatingBadgeProps {
    summary?: VendorRatingSummary;
    onClick?: (e: React.MouseEvent) => void;
    compact?: boolean;
}

export const VendorRatingBadge: React.FC<VendorRatingBadgeProps> = ({ summary, onClick, compact = false }) => {
    const hasReviews = Boolean(summary && summary.count > 0);
    return (
        <button
            type="button"
            onClick={onClick}
            title={hasReviews ? `${summary!.average.toFixed(1)} out of 5 (${summary!.count} reviews) — Click to view or rate` : 'Be the first to rate this vendor'}
            className={`inline-flex items-center gap-1 rounded-full transition-colors ${
                hasReviews
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-600'
            } ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'} font-bold`}
        >
            <span className={hasReviews ? 'text-amber-500' : 'text-slate-400'}>★</span>
            {hasReviews ? (
                <>
                    <span>{summary!.average.toFixed(1)}</span>
                    <span className="opacity-70 font-semibold">({summary!.count})</span>
                </>
            ) : (
                <span>Rate</span>
            )}
        </button>
    );
};

interface VendorRatingModalProps {
    isOpen: boolean;
    onClose: () => void;
    vendorId: string;
    vendorName: string;
    productId?: string;
    productName?: string;
    reviews: VendorReview[];
    onReviewSaved: (review: VendorReview) => void;
    initialTab?: 'write' | 'list';
}

export const VendorRatingModal: React.FC<VendorRatingModalProps> = ({
    isOpen,
    onClose,
    vendorId,
    vendorName,
    productId,
    productName,
    reviews,
    onReviewSaved,
    initialTab = 'write'
}) => {
    const [activeTab, setActiveTab] = useState<'write' | 'list'>(initialTab);
    const [rating, setRating] = useState<number>(5);
    const [hoverRating, setHoverRating] = useState<number>(0);
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [reviewerName, setReviewerName] = useState('');
    const [reviewerPhone, setReviewerPhone] = useState('');
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const vendorReviews = useMemo(() => {
        return (reviews || [])
            .filter(r => String(r.institution_id || r.institutionId || '') === String(vendorId))
            .sort((a, b) => {
                const ta = new Date(a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0).getTime();
                const tb = new Date(b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0).getTime();
                return tb - ta;
            });
    }, [reviews, vendorId]);

    const summary = useMemo(() => {
        const map = computeVendorRatingsMap(vendorReviews);
        return map[vendorId] || { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
    }, [vendorReviews, vendorId]);

    if (!isOpen) return null;

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        const cleanName = reviewerName.trim();
        const normPhone = normalizeReviewPhone(reviewerPhone);
        if (!cleanName) {
            setErrorMsg('Please enter your name.');
            return;
        }
        if (normPhone.length < 9) {
            setErrorMsg('Please enter a valid phone number (e.g. 0712345678).');
            return;
        }
        if (rating < 1 || rating > 5) {
            setErrorMsg('Please select a star rating from 1 to 5.');
            return;
        }

        setSubmitting(true);
        try {
            // Check if this phone number has previously ordered from this vendor (Verified Buyer)
            let isVerifiedBuyer = false;
            try {
                const orders = await apiService.fetchModuleRecords<any>('retail_marketplace_orders', vendorId, undefined, {
                    limit: 200
                });
                if (Array.isArray(orders)) {
                    isVerifiedBuyer = orders.some((o: any) => {
                        const oPhone = normalizeReviewPhone(o.customer_phone || o.customerPhone || '');
                        return oPhone && oPhone === normPhone;
                    });
                }
            } catch {
                // Non-blocking: proceed even if order verification lookup fails
            }

            const nowIso = new Date().toISOString();
            // Deterministic ID per vendor + phone prevents duplicate spam (re-rating updates their previous review)
            const reviewId = `rev_${vendorId.replace(/[^a-zA-Z0-9_-]/g, '')}_${normPhone}`;
            const payload: VendorReview = {
                id: reviewId,
                institution_id: vendorId,
                institutionId: vendorId,
                product_id: productId || undefined,
                product_name: productName || undefined,
                reviewer_name: cleanName,
                reviewer_phone: normPhone,
                rating,
                tags: selectedTags,
                comment: comment.trim(),
                verified_buyer: isVerifiedBuyer,
                created_at: nowIso,
                updated_at: nowIso
            };

            await apiService.saveModuleRecord('marketplace_vendor_reviews', payload);
            onReviewSaved(payload);
            setSuccessMsg(
                isVerifiedBuyer
                    ? 'Thank you! Your Verified Buyer review has been published.'
                    : 'Thank you! Your vendor rating has been published.'
            );
            setComment('');
            setSelectedTags([]);
            setActiveTab('list');
        } catch (err: any) {
            setErrorMsg(err?.message || 'Could not submit your review right now. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const displayStar = hoverRating || rating;

    return (
        <div className="fixed inset-0 z-[220] flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-black/75 backdrop-blur-sm"
                onClick={onClose}
            />
            <div className="relative bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-[#FF6000] text-white flex items-center justify-between">
                    <div className="min-w-0">
                        <p className="text-[10px] font-black uppercase tracking-widest opacity-90">Vendor Rating & Reviews</p>
                        <h3 className="text-lg font-black truncate">{vendorName}</h3>
                        {productName && (
                            <p className="text-[11px] opacity-90 truncate">Product: {productName}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center font-black text-sm transition-colors shrink-0"
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </div>

                {/* Rating Summary Bar */}
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-4 text-center sm:border-r border-slate-200 dark:border-slate-700 sm:pr-4">
                        <div className="text-3xl font-black text-slate-900 dark:text-white leading-none">
                            {summary.count > 0 ? summary.average.toFixed(1) : '—'}
                        </div>
                        <div className="flex items-center justify-center gap-0.5 my-1 text-base">
                            {[1, 2, 3, 4, 5].map(s => (
                                <span
                                    key={s}
                                    className={s <= Math.round(summary.average) ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'}
                                >
                                    ★
                                </span>
                            ))}
                        </div>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {summary.count === 0 ? 'No reviews yet' : `${summary.count} ${summary.count === 1 ? 'review' : 'reviews'}`}
                        </p>
                    </div>
                    <div className="sm:col-span-8 space-y-1">
                        {([5, 4, 3, 2, 1] as const).map(star => {
                            const cnt = summary.distribution[star] || 0;
                            const pct = summary.count > 0 ? Math.round((cnt / summary.count) * 100) : 0;
                            return (
                                <div key={star} className="flex items-center gap-2 text-[11px]">
                                    <span className="w-7 font-bold text-slate-600 dark:text-slate-300">{star}★</span>
                                    <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-amber-500 transition-all duration-300"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <span className="w-7 text-right font-semibold text-slate-500 dark:text-slate-400">{cnt}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Tabs */}
                <div className="px-6 pt-3 flex gap-2 border-b border-slate-200 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={() => setActiveTab('write')}
                        className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-b-2 transition-colors ${
                            activeTab === 'write'
                                ? 'border-[#FF6000] text-[#FF6000]'
                                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                    >
                        ★ Rate Vendor
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('list')}
                        className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-b-2 transition-colors ${
                            activeTab === 'list'
                                ? 'border-[#FF6000] text-[#FF6000]'
                                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                    >
                        Customer Reviews ({vendorReviews.length})
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1">
                    {successMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                            ✓ {successMsg}
                        </div>
                    )}
                    {errorMsg && (
                        <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                            ⚠ {errorMsg}
                        </div>
                    )}

                    {activeTab === 'write' ? (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Interactive Star Picker */}
                            <div className="text-center bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 rounded-2xl py-4 px-3">
                                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                                    How was your experience with {vendorName}?
                                </p>
                                <div className="flex items-center justify-center gap-2">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button
                                            key={star}
                                            type="button"
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            onClick={() => setRating(star)}
                                            className={`text-3xl transition-transform hover:scale-125 focus:outline-none ${
                                                star <= displayStar ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'
                                            }`}
                                            aria-label={`Rate ${star} stars`}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>
                                <p className="text-xs font-black text-amber-600 dark:text-amber-400 mt-1">
                                    {STAR_LABELS[displayStar]} ({displayStar}/5)
                                </p>
                            </div>

                            {/* Quick Praise Tags */}
                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
                                    What stood out? (Optional)
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {QUICK_REVIEW_TAGS.map(tag => {
                                        const active = selectedTags.includes(tag);
                                        return (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => toggleTag(tag)}
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                                                    active
                                                        ? 'bg-[#FF6000] text-white border-[#FF6000]'
                                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#FF6000]'
                                                }`}
                                            >
                                                {active ? '✓ ' : '+ '}{tag}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Name & Phone */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                                        Your Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={reviewerName}
                                        onChange={e => setReviewerName(e.target.value)}
                                        placeholder="e.g. Jane Wanjiku"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF6000]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                                        Phone Number *
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        value={reviewerPhone}
                                        onChange={e => setReviewerPhone(e.target.value)}
                                        placeholder="e.g. 0712345678"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF6000]"
                                    />
                                    <p className="text-[10px] text-slate-400 mt-1">
                                        Kept private — used to verify purchases & prevent spam.
                                    </p>
                                </div>
                            </div>

                            {/* Written Review */}
                            <div>
                                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                                    Your Review (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={comment}
                                    onChange={e => setComment(e.target.value)}
                                    placeholder="Share details about product quality, delivery speed, or customer service..."
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FF6000] resize-none"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-[#FF6000] hover:opacity-95 text-white font-black text-xs uppercase tracking-wider shadow-lg disabled:opacity-50 transition-all"
                            >
                                {submitting ? 'Submitting Review...' : 'Submit Vendor Rating'}
                            </button>
                        </form>
                    ) : (
                        <div className="space-y-3">
                            {vendorReviews.length === 0 ? (
                                <div className="text-center py-10">
                                    <div className="text-4xl mb-2">⭐</div>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No reviews yet for {vendorName}</p>
                                    <p className="text-xs text-slate-500 mb-4">Be the first customer to share your experience!</p>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('write')}
                                        className="px-5 py-2 rounded-full bg-[#FF6000] text-white text-xs font-black uppercase tracking-wider"
                                    >
                                        Write First Review
                                    </button>
                                </div>
                            ) : (
                                vendorReviews.map(rev => {
                                    const isVerified = Boolean(rev.verified_buyer || rev.verifiedBuyer);
                                    const revTags = Array.isArray(rev.tags) ? rev.tags : [];
                                    const revDate = rev.updated_at || rev.updatedAt || rev.created_at || rev.createdAt;
                                    const revName = rev.reviewer_name || rev.reviewerName || 'Customer';
                                    const revProduct = rev.product_name || rev.productName;
                                    return (
                                        <div
                                            key={rev.id}
                                            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70"
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-sm text-slate-900 dark:text-white">{revName}</span>
                                                        {isVerified && (
                                                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">
                                                                ✓ Verified Buyer
                                                            </span>
                                                        )}
                                                    </div>
                                                    {revProduct && (
                                                        <p className="text-[10px] text-slate-500 mt-0.5">Reviewed on: {revProduct}</p>
                                                    )}
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <div className="text-amber-500 text-xs tracking-tight">
                                                        {'★'.repeat(Math.round(Number(rev.rating || 0)))}
                                                        <span className="text-slate-300 dark:text-slate-600">
                                                            {'★'.repeat(Math.max(0, 5 - Math.round(Number(rev.rating || 0))))}
                                                        </span>
                                                    </div>
                                                    {revDate && (
                                                        <p className="text-[10px] text-slate-400">
                                                            {new Date(revDate).toLocaleDateString()}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            {revTags.length > 0 && (
                                                <div className="flex flex-wrap gap-1 my-2">
                                                    {revTags.map(t => (
                                                        <span
                                                            key={t}
                                                            className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#FF6000] text-[10px] font-bold"
                                                        >
                                                            {t}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                            {rev.comment && (
                                                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-1">
                                                    {rev.comment}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
