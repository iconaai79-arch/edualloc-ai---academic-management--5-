export interface VoteHeadAllocationItem {
    voteHead: string;
    amount: number;
    invoiceId?: string;
    description?: string;
}

/**
 * Splits a fee payment across unpaid student invoice items according to configured votehead priorities.
 * Any leftover payment after clearing matched items is credited to the primary priority head.
 */
export const computeVoteHeadSplit = (
    studentInvoices: any[],
    amount: number,
    priorities: string[],
    enabled: boolean
): { allocations: VoteHeadAllocationItem[]; summary: string } => {
    if (!enabled || amount <= 0) {
        return {
            allocations: [{ voteHead: 'Tuition & School Fees', amount }],
            summary: `Tuition: ${amount.toLocaleString()}`,
        };
    }

    const unpaidInvs = (studentInvoices || []).filter(
        inv => inv && inv.status !== 'paid' && inv.status !== 'cancelled'
    );
    let remaining = amount;
    const allocations: VoteHeadAllocationItem[] = [];

    if (unpaidInvs.length > 0) {
        const pendingItems: Array<{
            invoiceId: string;
            description: string;
            voteHead: string;
            requiredAmount: number;
            priorityRank: number;
        }> = [];

        unpaidInvs.forEach(inv => {
            (inv.items || []).forEach((item: any) => {
                const desc = item.description || item.name || 'Tuition & School Fees';
                let bestIndex = 999;
                let matchedHead = priorities[0] || 'Tuition & Academic Fees';

                for (let hIdx = 0; hIdx < priorities.length; hIdx++) {
                    const cleanHead = priorities[hIdx].toLowerCase();
                    const cleanDesc = desc.toLowerCase();
                    if (
                        cleanDesc.includes(cleanHead.split(' ')[0].replace(/[^a-z]/g, '')) ||
                        (cleanHead.includes('tuition') && (cleanDesc.includes('fee') || cleanDesc.includes('academic') || cleanDesc.includes('course'))) ||
                        (cleanHead.includes('transport') && (cleanDesc.includes('bus') || cleanDesc.includes('van') || cleanDesc.includes('ride'))) ||
                        (cleanHead.includes('boarding') && (cleanDesc.includes('hostel') || cleanDesc.includes('dorm'))) ||
                        (cleanHead.includes('lunch') && (cleanDesc.includes('food') || cleanDesc.includes('meal'))) ||
                        (cleanHead.includes('exam') && (cleanDesc.includes('assessment') || cleanDesc.includes('test'))) ||
                        (cleanHead.includes('activity') && (cleanDesc.includes('sport') || cleanDesc.includes('club')))
                    ) {
                        bestIndex = hIdx;
                        matchedHead = priorities[hIdx];
                        break;
                    }
                }

                pendingItems.push({
                    invoiceId: inv.id,
                    description: desc,
                    voteHead: matchedHead,
                    requiredAmount: Number(item.amount || item.unitPrice || 0),
                    priorityRank: bestIndex,
                });
            });
        });

        pendingItems.sort((a, b) => a.priorityRank - b.priorityRank);

        for (const item of pendingItems) {
            if (remaining <= 0) break;
            const toAllocate = Math.min(remaining, item.requiredAmount);
            if (toAllocate > 0) {
                allocations.push({
                    voteHead: item.voteHead,
                    amount: toAllocate,
                    invoiceId: item.invoiceId,
                    description: item.description,
                });
                remaining -= toAllocate;
            }
        }
    }

    if (remaining > 0) {
        const primaryHead = priorities[0] || 'Tuition & Academic Fees';
        const existingPrimary = allocations.find(a => a.voteHead === primaryHead);
        if (existingPrimary) {
            existingPrimary.amount += remaining;
        } else {
            allocations.push({
                voteHead: primaryHead,
                amount: remaining,
                description: 'Prepaid / General Fee Credit',
            });
        }
        remaining = 0;
    }

    const summary = allocations
        .map(a => `${a.voteHead.split(' ')[0]}: ${a.amount.toLocaleString()}`)
        .join(' · ');

    return { allocations, summary: summary || 'Tuition' };
};
