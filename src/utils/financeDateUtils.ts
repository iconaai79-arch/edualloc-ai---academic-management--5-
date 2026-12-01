/**
 * Replaces only the 4-digit year in a canonical YYYY-MM-DD string (preserving month and day),
 * clamping Feb 29 to Feb 28 if the target year is not a leap year.
 */
export const applyYearOverride = (isoYmd: string, overrideYear?: string): string => {
    if (!overrideYear || !/^\d{4}$/.test(overrideYear.trim())) return isoYmd;
    const yr = Number(overrideYear.trim());
    const parts = isoYmd.split('-');
    if (parts.length !== 3) return isoYmd;
    const mm = parts[1];
    let dd = parts[2];
    if (mm === '02' && dd === '29') {
        const isLeap = (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
        if (!isLeap) dd = '28';
    }
    return `${yr}-${mm}-${dd}`;
};

/**
 * Robust Excel & Kenya Bank Statement Date Parser
 * Handles DD/MM/YYYY, DD-MM-YY, named months, Excel serial numbers, and local Date objects without UTC-shift.
 */
export const parseFinanceExcelDate = (
    val: any,
    overrideYear?: string,
    nowLocal: Date = new Date()
): string => {
    const todayIso = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const fmtYmd = (y: number, m: number, d: number): string | null => {
        if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        return `${y}-${pad2(m)}-${pad2(d)}`;
    };
    const expandYr = (yy: number) => (yy >= 70 ? 1900 + yy : 2000 + yy);
    const MONTHS: Record<string, number> = {
        jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
        may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
        sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
    };

    let resolved: string | null = null;

    if (!val && val !== 0) {
        return applyYearOverride(todayIso, overrideYear);
    }

    if (val instanceof Date && !isNaN(val.getTime())) {
        // SheetJS cellDates:true can emit dates 1-2 minutes before midnight (e.g. 23:59:16 of prior day)
        const adj = val.getHours() >= 22 ? new Date(val.getTime() + 3 * 3600 * 1000) : val;
        resolved = fmtYmd(adj.getFullYear(), adj.getMonth() + 1, adj.getDate());
    } else if (typeof val === 'number' || /^\d{5}(?:\.\d+)?$/.test(String(val).trim())) {
        const num = typeof val === 'number' ? val : Number(String(val).trim());
        if (!isNaN(num) && num > 1000 && num < 150000) {
            const utc = new Date(Date.UTC(1899, 11, 30) + Math.round(num) * 86400000);
            if (!isNaN(utc.getTime())) {
                resolved = fmtYmd(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
            }
        }
    }

    if (!resolved) {
        const str = String(val).trim();
        if (!str) return applyYearOverride(todayIso, overrideYear);

        // 1. YYYY-MM-DD or YYYY/MM/DD (with optional timestamp)
        const isoM = str.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:[T\s].*)?$/);
        if (isoM) {
            resolved = fmtYmd(Number(isoM[1]), Number(isoM[2]), Number(isoM[3]));
        }

        // 2. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (Kenya default DMY; auto-flips if middle part > 12)
        if (!resolved) {
            const dmy4 = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?:[T\s].*)?$/);
            if (dmy4) {
                const p1 = Number(dmy4[1]);
                const p2 = Number(dmy4[2]);
                const yr = Number(dmy4[3]);
                resolved = p2 > 12 && p1 <= 12 ? fmtYmd(yr, p1, p2) : fmtYmd(yr, p2, p1);
            }
        }

        // 3. 2-digit year: DD/MM/YY, DD-MM-YY, DD.MM.YY
        if (!resolved) {
            const dmy2 = str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2})(?:[T\s].*)?$/);
            if (dmy2) {
                const p1 = Number(dmy2[1]);
                const p2 = Number(dmy2[2]);
                const yr = expandYr(Number(dmy2[3]));
                resolved = p2 > 12 && p1 <= 12 ? fmtYmd(yr, p1, p2) : fmtYmd(yr, p2, p1);
            }
        }

        // 4. Named months: DD-MMM-YYYY, DD MMM YY, MMM DD YYYY, or yearless DD-MMM / DD/MM
        if (!resolved) {
            const dMonY = str.match(/^(\d{1,2})[\s,\/-]+([A-Za-z]{3,9})[\s,\/-]+(\d{2,4})(?:\s.*)?$/);
            if (dMonY) {
                const mNum = MONTHS[dMonY[2].toLowerCase()];
                const rawY = Number(dMonY[3]);
                const yr = dMonY[3].length === 2 ? expandYr(rawY) : rawY;
                if (mNum) resolved = fmtYmd(yr, mNum, Number(dMonY[1]));
            }
        }
        if (!resolved) {
            const monDY = str.match(/^([A-Za-z]{3,9})[\s,\/-]+(\d{1,2})(?:st|nd|rd|th)?[\s,\/-]+(\d{2,4})(?:\s.*)?$/);
            if (monDY) {
                const mNum = MONTHS[monDY[1].toLowerCase()];
                const rawY = Number(monDY[3]);
                const yr = monDY[3].length === 2 ? expandYr(rawY) : rawY;
                if (mNum) resolved = fmtYmd(yr, mNum, Number(monDY[2]));
            }
        }
        if (!resolved) {
            const fallbackYr = overrideYear && /^\d{4}$/.test(overrideYear) ? Number(overrideYear) : nowLocal.getFullYear();
            const dMonOnly = str.match(/^(\d{1,2})[\s,\/-]+([A-Za-z]{3,9})$/);
            if (dMonOnly && MONTHS[dMonOnly[2].toLowerCase()]) {
                resolved = fmtYmd(fallbackYr, MONTHS[dMonOnly[2].toLowerCase()], Number(dMonOnly[1]));
            } else {
                const monDOnly = str.match(/^([A-Za-z]{3,9})[\s,\/-]+(\d{1,2})$/);
                if (monDOnly && MONTHS[monDOnly[1].toLowerCase()]) {
                    resolved = fmtYmd(fallbackYr, MONTHS[monDOnly[1].toLowerCase()], Number(monDOnly[2]));
                } else {
                    const dmOnly = str.match(/^(\d{1,2})[\/-](\d{1,2})$/);
                    if (dmOnly) {
                        resolved = fmtYmd(fallbackYr, Number(dmOnly[2]), Number(dmOnly[1]));
                    }
                }
            }
        }

        // 5. Fallback native Date parse
        if (!resolved) {
            const d = new Date(str);
            if (!isNaN(d.getTime())) {
                resolved = fmtYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
            }
        }
    }

    return applyYearOverride(resolved || todayIso, overrideYear);
};
