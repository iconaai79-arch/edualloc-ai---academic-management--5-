import test from 'node:test';
import assert from 'node:assert/strict';
import {
    isElectronicOrSerializedItem,
    normalizeSerial,
    parseSerialBatch,
    validateReceiptScanning
} from './retailSerialUtils.ts';

test('normalizeSerial strips whitespace and control characters', () => {
    assert.equal(normalizeSerial('  356789012345678\r\n '), '356789012345678');
    assert.equal(normalizeSerial('\u0002SN-ABC-01\u0003'), 'SN-ABC-01');
});

test('parseSerialBatch splits newlines, commas, semicolons, and tabs', () => {
    assert.deepEqual(
        parseSerialBatch('SN1, SN2\nSN3;SN4\t SN5 \n\n'),
        ['SN1', 'SN2', 'SN3', 'SN4', 'SN5']
    );
});

test('isElectronicOrSerializedItem detects electronics and excludes cheap accessories', () => {
    assert.equal(isElectronicOrSerializedItem({ name: 'Samsung Galaxy A55 5G', category: 'Phones' }), true);
    assert.equal(isElectronicOrSerializedItem({ name: 'HP LaserJet Printer', category: 'Office' }), true);
    assert.equal(isElectronicOrSerializedItem({ name: 'Sony 55" Smart TV', category: 'Electronics' }), true);
    assert.equal(isElectronicOrSerializedItem({ name: 'Samsung Fast Charger 25W', category: 'Electronics' }), false);
    assert.equal(isElectronicOrSerializedItem({ name: 'iPhone 15 Silicone Case', category: 'Phones' }), false);
    assert.equal(isElectronicOrSerializedItem({ name: 'USB-C Cable 1m', category: 'Accessories' }), false);
    assert.equal(isElectronicOrSerializedItem({ name: 'Custom Widget', category: 'General', metadata: { trackSerial: true } }), true);
    assert.equal(isElectronicOrSerializedItem({ name: 'Samsung Galaxy A15', category: 'Phones', metadata: { trackSerial: false } }), false);
});

test('validateReceiptScanning blocks missing, extra, in-receipt duplicate, and in-stock duplicate serials', () => {
    const missing = validateReceiptScanning([
        { itemId: 'p1', itemName: 'iPhone 15', quantity: 2, unitCost: 100000, requiresSerialScan: true, serialNumbers: ['IMEI1'] }
    ]);
    assert.equal(missing.valid, false);
    assert.equal(missing.issues[0].type, 'missing_serials');
    assert.equal(missing.totalRequiredSerials, 2);
    assert.equal(missing.totalScannedSerials, 1);

    const dupStock = validateReceiptScanning(
        [{ itemId: 'p1', itemName: 'iPhone 15', quantity: 1, unitCost: 100000, requiresSerialScan: true, serialNumbers: ['IMEI-EXIST'] }],
        { existingSerials: new Set(['imei-exist']) }
    );
    assert.equal(dupStock.valid, false);
    assert.equal(dupStock.issues[0].type, 'duplicate_in_stock');

    const dupReceipt = validateReceiptScanning([
        { itemId: 'p1', itemName: 'iPhone 15', quantity: 1, unitCost: 100000, requiresSerialScan: true, serialNumbers: ['DUP-1'] },
        { itemId: 'p2', itemName: 'iPhone 16', quantity: 1, unitCost: 120000, requiresSerialScan: true, serialNumbers: ['dup-1'] }
    ]);
    assert.equal(dupReceipt.valid, false);
    assert.equal(dupReceipt.issues[0].type, 'duplicate_in_receipt');

    const ok = validateReceiptScanning(
        [
            { itemId: 'p1', itemName: 'iPhone 15', quantity: 2, unitCost: 100000, requiresSerialScan: true, serialNumbers: ['IMEI1', 'IMEI2'] },
            { itemId: 'a1', itemName: 'Screen Protector', quantity: 3, unitCost: 200, requiresSerialScan: false, scannedCount: 3 }
        ],
        { requireUnitScanForAll: true }
    );
    assert.equal(ok.valid, true);
    assert.equal(ok.issues.length, 0);
});

test('validateReceiptScanning enforces unit scan unless skipped or disabled', () => {
    const items = [{ itemId: 'a1', itemName: 'Notebook', quantity: 5, unitCost: 100, requiresSerialScan: false, scannedCount: 2 }];
    assert.equal(validateReceiptScanning(items, { requireUnitScanForAll: true }).valid, false);
    assert.equal(validateReceiptScanning(items, { requireUnitScanForAll: false }).valid, true);
    assert.equal(
        validateReceiptScanning([{ ...items[0], scanSkipped: true }], { requireUnitScanForAll: true }).valid,
        true
    );
});
