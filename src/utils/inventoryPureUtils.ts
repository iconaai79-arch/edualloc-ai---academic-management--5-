import type { RetailInventoryItem } from '../types';

/**
 * Safely parses cached fallback retail inventory from localStorage.
 */
export function readLocalFallbackInventory(): RetailInventoryItem[] {
    if (typeof localStorage === 'undefined') return [];
    try {
        const parsed = JSON.parse(localStorage.getItem('eduai_fallback_retail_inventory') || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}
