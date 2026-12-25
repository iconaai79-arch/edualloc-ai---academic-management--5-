import type { StockReceiptItem } from '../types';

const ELECTRONIC_KEYWORDS = [
    'phone', 'smartphone', 'iphone', 'samsung', 'galaxy', 'tecno', 'infinix',
    'redmi', 'xiaomi', 'oppo', 'vivo', 'realme', 'nokia', 'pixel', 'huawei',
    'itel', 'honor', 'oneplus', 'motorola', 'laptop', 'macbook', 'notebook',
    'chromebook', 'ultrabook', 'desktop', 'computer', 'workstation', 'server',
    'tablet', 'ipad', 'kindle', 'monitor', 'screen', 'television', 'smart tv',
    'tv', 'led tv', 'oled', 'qled', 'printer', 'copier', 'scanner', 'plotter',
    'projector', 'router', 'modem', 'access point', 'network switch', 'camera',
    'dslr', 'mirrorless', 'camcorder', 'gopro', 'drone', 'console',
    'playstation', 'ps4', 'ps5', 'xbox', 'nintendo', 'speaker', 'soundbar',
    'woofer', 'subwoofer', 'amplifier', 'receiver', 'home theatre', 'home theater',
    'fridge', 'refrigerator', 'freezer', 'dispenser', 'water dispenser',
    'microwave', 'oven', 'cooker', 'blender', 'kettle', 'toaster', 'air fryer',
    'washing machine', 'washer', 'dryer', 'dishwasher', 'air conditioner',
    'ac unit', 'inverter', 'ups', 'solar panel', 'solar battery', 'generator',
    'pos terminal', 'pos machine', 'etr', 'tims', 'smartwatch', 'smart watch',
    'apple watch', 'airpods', 'earbuds', 'headphone', 'headset', 'ssd', 'hdd',
    'hard drive', 'graphics card', 'gpu', 'processor', 'cpu', 'motherboard',
    'electronic', 'electronics', 'appliance', 'gadget', 'audio', 'video'
];

const NON_SERIAL_ACCESSORY_KEYWORDS = [
    'cable', 'cord', 'charger', 'charging brick', 'adapter', 'adaptor',
    'case', 'cover', 'pouch', 'sleeve', 'skin', 'screen protector',
    'tempered glass', 'film', 'hydrogel', 'holder', 'stand', 'mount',
    'tripod', 'selfie stick', 'stylus tip', 'strap', 'band', 'lanyard',
    'cleaning kit', 'cloth', 'wipe', 'sticker', 'sim ejector', 'toner',
    'ink cartridge', 'ribbon', 'paper', 'batteries', 'aa battery', 'aaa battery'
];

const wordBoundaryMatch = (text: string, keyword: string): boolean => {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text);
};

/**
 * Normalizes a scanned or pasted serial number / IMEI / barcode string.
 */
export function normalizeSerial(raw: string): string {
    return String(raw || '')
        .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
        .trim();
}

/**
 * Parses a pasted batch of serial numbers (newline, comma, semicolon, or tab separated).
 */
export function parseSerialBatch(raw: string): string[] {
    return String(raw || '')
        .split(/[\r\n,;\t]+/)
        .map(normalizeSerial)
        .filter(Boolean);
}

/**
 * Determines whether a retail inventory item should require serial/IMEI scanning
 * on stock receipt. Respects explicit metadata flags first, then infers from
 * category/subCategory/name while avoiding false positives on cheap accessories.
 */
export function isElectronicOrSerializedItem(item: {
    name?: string;
    category?: string;
    subCategory?: string;
    metadata?: Record<string, any>;
}): boolean {
    const meta = item?.metadata || {};
    if (meta.trackSerial === true || meta.isSerialized === true || meta.requiresSerial === true) {
        return true;
    }
    if (meta.trackSerial === false || meta.isSerialized === false || meta.requiresSerial === false) {
        return false;
    }

    const name = String(item?.name || '').toLowerCase();
    const cat = String(item?.category || '').toLowerCase();
    const subCat = String(item?.subCategory || '').toLowerCase();
    const combined = `${name} ${cat} ${subCat}`;

    // Skip obvious non-serialized accessories even if the category is "Electronics" or "Phones"
    if (NON_SERIAL_ACCESSORY_KEYWORDS.some(kw => wordBoundaryMatch(name, kw))) {
        return false;
    }

    if (
        cat.includes('electronic') ||
        cat.includes('phone') ||
        cat.includes('mobile') ||
        cat.includes('computer') ||
        cat.includes('laptop') ||
        cat.includes('appliance') ||
        cat.includes('gadget') ||
        cat.includes('ict') ||
        cat.includes('tech') ||
        subCat.includes('electronic') ||
        subCat.includes('phone') ||
        subCat.includes('laptop') ||
        subCat.includes('appliance')
    ) {
        return true;
    }

    return ELECTRONIC_KEYWORDS.some(kw => wordBoundaryMatch(combined, kw));
}

export interface SerialValidationIssue {
    itemIndex: number;
    itemId: string;
    itemName: string;
    type: 'missing_serials' | 'extra_serials' | 'duplicate_in_receipt' | 'duplicate_in_stock' | 'missing_unit_scans';
    message: string;
    serials?: string[];
}

export interface SerialValidationResult {
    valid: boolean;
    issues: SerialValidationIssue[];
    totalRequiredSerials: number;
    totalScannedSerials: number;
}

/**
 * Validates that every serialized/electronic item has exactly `quantity` unique
 * serial numbers (with no duplicates inside the receipt or already in stock),
 * and optionally enforces unit-by-unit barcode scanning on non-serialized items.
 */
export function validateReceiptScanning(
    items: StockReceiptItem[],
    options: {
        existingSerials?: Set<string>;
        requireUnitScanForAll?: boolean;
    } = {}
): SerialValidationResult {
    const existingLower = new Set<string>();
    if (options.existingSerials) {
        options.existingSerials.forEach(s => {
            const norm = normalizeSerial(s).toLowerCase();
            if (norm) existingLower.add(norm);
        });
    }

    const seenInReceipt = new Map<string, string>(); // normalizedLower -> itemName
    const issues: SerialValidationIssue[] = [];
    let totalRequiredSerials = 0;
    let totalScannedSerials = 0;

    (items || []).forEach((item, index) => {
        const qty = Math.max(0, Number(item.quantity || 0));
        const serials = Array.isArray(item.serialNumbers)
            ? item.serialNumbers.map(normalizeSerial).filter(Boolean)
            : [];

        if (item.requiresSerialScan) {
            totalRequiredSerials += qty;
            totalScannedSerials += Math.min(serials.length, qty);

            const dupInReceipt: string[] = [];
            const dupInStock: string[] = [];
            const itemSeen = new Set<string>();

            for (const sn of serials) {
                const key = sn.toLowerCase();
                if (itemSeen.has(key) || seenInReceipt.has(key)) {
                    dupInReceipt.push(sn);
                } else {
                    itemSeen.add(key);
                    seenInReceipt.set(key, item.itemName);
                }
                if (existingLower.has(key)) {
                    dupInStock.push(sn);
                }
            }

            if (dupInReceipt.length > 0) {
                issues.push({
                    itemIndex: index,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    type: 'duplicate_in_receipt',
                    message: `${item.itemName}: duplicate serial/IMEI in this receipt (${Array.from(new Set(dupInReceipt)).join(', ')})`,
                    serials: Array.from(new Set(dupInReceipt))
                });
            }

            if (dupInStock.length > 0) {
                issues.push({
                    itemIndex: index,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    type: 'duplicate_in_stock',
                    message: `${item.itemName}: serial/IMEI already exists in stock (${Array.from(new Set(dupInStock)).join(', ')})`,
                    serials: Array.from(new Set(dupInStock))
                });
            }

            if (serials.length < qty) {
                const remaining = qty - serials.length;
                issues.push({
                    itemIndex: index,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    type: 'missing_serials',
                    message: `${item.itemName}: scan ${remaining} more serial/IMEI number${remaining === 1 ? '' : 's'} (${serials.length}/${qty})`
                });
            } else if (serials.length > qty) {
                const extra = serials.length - qty;
                issues.push({
                    itemIndex: index,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    type: 'extra_serials',
                    message: `${item.itemName}: ${extra} extra serial/IMEI number${extra === 1 ? '' : 's'} scanned (${serials.length}/${qty})`
                });
            }
        } else if (options.requireUnitScanForAll && !item.scanSkipped) {
            const scannedCount = Math.max(0, Number(item.scannedCount || 0));
            if (scannedCount < qty) {
                const remaining = qty - scannedCount;
                issues.push({
                    itemIndex: index,
                    itemId: item.itemId,
                    itemName: item.itemName,
                    type: 'missing_unit_scans',
                    message: `${item.itemName}: scan ${remaining} more unit${remaining === 1 ? '' : 's'} (${scannedCount}/${qty}) or mark "No Barcode"`
                });
            }
        }
    });

    return {
        valid: issues.length === 0,
        issues,
        totalRequiredSerials,
        totalScannedSerials
    };
}
