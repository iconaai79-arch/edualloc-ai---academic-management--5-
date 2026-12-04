import test from 'node:test';
import assert from 'node:assert/strict';
import { checkStoreHours } from './storeHours.ts';
import { readLocalFallbackInventory } from './inventoryPureUtils.ts';

test('checkStoreHours allows access when institution is missing or enforcement is disabled', () => {
    assert.deepEqual(checkStoreHours(null), { allowed: true });
    assert.deepEqual(checkStoreHours({ id: 'inst_1', storeHoursEnforced: false } as any), { allowed: true });
});

test('checkStoreHours enforces active store operational hours window', () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const curMins = now.getHours() * 60 + now.getMinutes();

    // Window guaranteed to include current minute (00:00 - 23:59)
    const openResult = checkStoreHours({
        id: 'inst_1',
        storeHoursEnforced: true,
        storeOpenTime: '00:00',
        storeCloseTime: '23:59',
    } as any);
    assert.equal(openResult.allowed, true);

    // Window guaranteed to exclude current minute
    const futureHour = (now.getHours() + 2) % 24;
    const futureEndHour = (now.getHours() + 3) % 24;
    if (futureHour < futureEndHour && curMins < futureHour * 60) {
        const closedResult = checkStoreHours({
            id: 'inst_1',
            storeHoursEnforced: true,
            storeOpenTime: `${pad(futureHour)}:00`,
            storeCloseTime: `${pad(futureEndHour)}:00`,
        } as any);
        assert.equal(closedResult.allowed, false);
        assert.ok(closedResult.reason?.includes('Store Operational Hours Policy violation'));
    } else {
        // Late evening fallback: set a narrow morning window 01:00-01:05 when not in it
        if (curMins > 65 || curMins < 60) {
            const closedResult = checkStoreHours({
                id: 'inst_1',
                storeHoursEnforced: true,
                storeOpenTime: '01:00',
                storeCloseTime: '01:05',
            } as any);
            assert.equal(closedResult.allowed, false);
        }
    }
});

test('readLocalFallbackInventory returns empty array safely when localStorage is absent or malformed', () => {
    assert.deepEqual(readLocalFallbackInventory(), []);

    const prevLocalStorage = (globalThis as any).localStorage;
    try {
        (globalThis as any).localStorage = {
            getItem: () => '{bad-json',
        };
        assert.deepEqual(readLocalFallbackInventory(), []);

        (globalThis as any).localStorage = {
            getItem: () => JSON.stringify([{ id: 'item_1', name: 'Exercise Books', quantity: 50 }]),
        };
        const items = readLocalFallbackInventory();
        assert.equal(items.length, 1);
        assert.equal(items[0].name, 'Exercise Books');
    } finally {
        if (prevLocalStorage === undefined) {
            delete (globalThis as any).localStorage;
        } else {
            (globalThis as any).localStorage = prevLocalStorage;
        }
    }
});
