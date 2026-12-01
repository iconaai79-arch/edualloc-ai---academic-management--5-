/**
 * Parses a fee structure input or database numeric value (number or string like "5800.00" / "KES 5,800")
 * into a finite non-negative number, preventing string concatenation in totals.
 */
export const parseFeeBuilderAmount = (val: any): number => {
    if (typeof val === 'number') {
        return isNaN(val) || !isFinite(val) || val < 0 ? 0 : val;
    }
    if (val === null || val === undefined || val === '') return 0;
    const cleaned = String(val).replace(/[^0-9.-]/g, '');
    if (!cleaned) return 0;
    const num = Number(cleaned);
    return isNaN(num) || !isFinite(num) || num < 0 ? 0 : num;
};

/**
 * Resolves the default Academic Year ID for the Fee Structure Builder,
 * prioritizing the current calendar year before falling back to active/first entries.
 */
export const resolveDefaultCalendarAcademicYearId = (
    academicYears: any[] | undefined,
    currentYearStr: string = String(new Date().getFullYear()),
    todayIso: string = new Date().toISOString().slice(0, 10)
): string => {
    const list = academicYears || [];
    if (list.length === 0) return '';

    const yr = String(currentYearStr || new Date().getFullYear()).trim();
    const yrBoundaryRe = new RegExp(`(^|\\D)${yr}(\\D|$)`);
    const isActiveOrCurrent = (ay: any) =>
        Boolean(ay?.isCurrent) || String(ay?.status || '').toLowerCase() === 'active';

    // 1. Exact name match (e.g. "2026")
    const exactMatch = list.find(ay => String(ay?.name || '').trim() === yr);
    if (exactMatch?.id) return exactMatch.id;

    // 2. Name contains the current calendar year as a whole token
    const nameMatches = list.filter(ay => yrBoundaryRe.test(String(ay?.name || '')));
    if (nameMatches.length > 0) {
        const preferred =
            nameMatches.find(ay => String(ay?.startDate || '').startsWith(yr) && isActiveOrCurrent(ay)) ||
            nameMatches.find(ay => String(ay?.startDate || '').startsWith(yr)) ||
            nameMatches.find(isActiveOrCurrent) ||
            nameMatches[0];
        if (preferred?.id) return preferred.id;
    }

    // 3. Start date in current year or date range spans today
    const dateMatch =
        list.find(ay => String(ay?.startDate || '').startsWith(yr) && isActiveOrCurrent(ay)) ||
        list.find(ay => String(ay?.startDate || '').startsWith(yr)) ||
        list.find(ay => {
            const s = String(ay?.startDate || '').slice(0, 10);
            const e = String(ay?.endDate || '').slice(0, 10);
            return Boolean(s && e && s <= todayIso && e >= todayIso);
        });
    if (dateMatch?.id) return dateMatch.id;

    // 4. Active / current academic year fallback
    const activeMatch = list.find(isActiveOrCurrent);
    if (activeMatch?.id) return activeMatch.id;

    // 5. First academic year fallback
    return list[0]?.id || '';
};

/**
 * Returns the semesters belonging to the target Academic Year (or falls back to all semesters if unlinked).
 */
export const resolveBuilderSemesters = (
    semesters: any[] | undefined,
    academicYearId: string
): any[] => {
    const list = semesters || [];
    if (!academicYearId) return list;
    const scoped = list.filter(
        s => s?.academicYearId === academicYearId || s?.academic_year_id === academicYearId
    );
    return scoped.length > 0 ? scoped : list;
};

/**
 * Picks the default course in the Fee Structure Builder, preferring the first course
 * that already has non-zero configured structures for the target academic year.
 */
export const resolveDefaultBuilderCourseId = (
    courses: any[] | undefined,
    feeStructures: any[] | undefined,
    academicYearId: string
): string => {
    const courseList = courses || [];
    if (courseList.length === 0) return '';

    if (academicYearId && feeStructures && feeStructures.length > 0) {
        const populatedCourseIds = new Set(
            feeStructures
                .filter(
                    fs =>
                        (fs?.academicYearId === academicYearId || fs?.academic_year_id === academicYearId) &&
                        parseFeeBuilderAmount(fs?.amount ?? fs?.allocatedAmount) > 0
                )
                .map(fs => fs?.courseId || fs?.course_id)
                .filter(Boolean)
        );
        const matched = courseList.find(c => populatedCourseIds.has(c?.id));
        if (matched?.id) return matched.id;
    }

    return courseList[0]?.id || '';
};

/**
 * Computes the numeric sum for a single term/semester across all voteheads in the grid.
 */
export const computeFeeBuilderTermTotal = (
    spreadsheetAmounts: Record<string, Record<string, any>>,
    semId: string
): number => {
    let total = 0;
    for (const vhId of Object.keys(spreadsheetAmounts || {})) {
        total += parseFeeBuilderAmount(spreadsheetAmounts[vhId]?.[semId]);
    }
    return Math.round(total * 100) / 100;
};

/**
 * Computes the numeric yearly cumulative sum across all active builder semesters.
 */
export const computeFeeBuilderYearlyTotal = (
    spreadsheetAmounts: Record<string, Record<string, any>>,
    semesters: any[] | undefined
): number => {
    let total = 0;
    for (const sem of semesters || []) {
        if (!sem?.id) continue;
        total += computeFeeBuilderTermTotal(spreadsheetAmounts, sem.id);
    }
    return Math.round(total * 100) / 100;
};
