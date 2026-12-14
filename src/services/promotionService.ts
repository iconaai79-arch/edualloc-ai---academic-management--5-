import type { AcademicYear, Semester, User, Course, StudentPromotionRecord, PromotionAction } from '../types';
import { apiService } from './apiService';

export interface PromotionCandidate {
    student: User;
    currentClass: string;
    currentStream: string;
    targetClass: string;
    targetStream: string;
    action: PromotionAction;
    closingBalance: number;
    openingBf?: number;
    yearInvoiced?: number;
    yearPaid?: number;
    targetCourseId?: string;
    targetCourseLevelId?: string;
    notes?: string;
}

export interface BatchPromotionOptions {
    courses?: Course[];
    targetCalendarYear?: string;
    rollOverCalendarBalances?: boolean;
}

/**
 * Checks whether the Student Promotion Wizard can be unlocked.
 * Strictly active at the end of the academic year or when final term/semester ends.
 */
export const checkPromotionUnlockEligibility = (
    academicYear: AcademicYear | null | undefined,
    semesters: Semester[] = [],
    overrideUnlocked: boolean = false
): { canUnlock: boolean; reason: string } => {
    if (overrideUnlocked) {
        return { canUnlock: true, reason: 'Unlocked via Administrative Security Override.' };
    }

    if (!academicYear) {
        return { canUnlock: false, reason: 'No active academic year configured in system.' };
    }

    if (academicYear.isConcluded) {
        return { canUnlock: true, reason: `Academic Year ${academicYear.name} is officially concluded.` };
    }

    const now = new Date();
    const endDate = new Date(academicYear.endDate);

    if (!isNaN(endDate.getTime()) && now >= endDate) {
        return { canUnlock: true, reason: `Academic Year ${academicYear.name} end date (${academicYear.endDate}) has elapsed.` };
    }

    // Check if the final semester/term for this academic year is concluded/completed
    const yearSemesters = semesters.filter(s => s.academicYearId === academicYear.id);
    const finalSemester = yearSemesters[yearSemesters.length - 1];

    if (finalSemester && (finalSemester.status === 'archived' || (finalSemester.status as any) === 'completed')) {
        return { canUnlock: true, reason: `Final Term/Semester (${finalSemester.name}) is officially completed.` };
    }

    return {
        canUnlock: false,
        reason: `Promotion Wizard is locked during the active academic year (${academicYear.name}). It will activate at term conclusion on or after ${academicYear.endDate}.`
    };
};

const STANDARD_PROGRESSION_LOOKUP: Record<string, string> = (() => {
    const m: Record<string, string> = {
        'playgroup': 'PP1',
        'baby class': 'Middle Class',
        'middle class': 'Top Class',
        'top class': 'Grade 1',
        'pp1': 'PP2',
        'pp2': 'Grade 1',
        'form 1': 'Form 2',
        'form 2': 'Form 3',
        'form 3': 'Form 4',
        'form 4': 'Graduated',
    };
    for (let i = 1; i <= 12; i++) {
        m[`grade ${i}`] = i === 12 ? 'Graduated' : `Grade ${i + 1}`;
        m[`standard ${i}`] = i === 8 ? 'Graduated' : `Standard ${i + 1}`;
        m[`class ${i}`] = i === 8 ? 'Graduated' : `Class ${i + 1}`;
    }
    return m;
})();

const getClassSortWeight = (name: string): number => {
    const n = name.trim().toLowerCase();
    if (n === 'playgroup' || n === 'daycare' || n === 'creche') return 1;
    if (n === 'baby class' || n === 'kg1') return 2;
    if (n === 'middle class' || n === 'kg2') return 3;
    if (n === 'top class' || n === 'kg3') return 4;
    if (n === 'pp1' || n === 'pp 1') return 5;
    if (n === 'pp2' || n === 'pp 2') return 6;
    const gradeM = n.match(/^(?:grade|class|std|standard)\s*(\d+)/);
    if (gradeM) return 10 + Number(gradeM[1]);
    const formM = n.match(/^form\s*(\d+)/);
    if (formM) return 30 + Number(formM[1]);
    const yearM = n.match(/^year\s*(\d+)/);
    if (yearM) return 50 + Number(yearM[1]);
    return 100;
};

/**
 * Builds class progression rules from the institution's REAL configured courses/grades
 * and active student classes. Falls back to standard defaults ONLY when no real classes exist.
 */
export const buildDefaultClassProgressionMap = (
    courses: Course[] = [],
    students: User[] = []
): Record<string, string> => {
    const realClassSet = new Map<string, string>(); // lower -> display name
    const courseById = new Map<string, Course>();

    for (const c of courses || []) {
        if (!c?.name) continue;
        courseById.set(String(c.id), c);
        const clean = String(c.name).trim();
        if (clean && !realClassSet.has(clean.toLowerCase())) {
            realClassSet.set(clean.toLowerCase(), clean);
        }
    }

    for (const s of students || []) {
        if (s.role !== 'student') continue;
        if ((s as any).status === 'inactive' || (s as any).status === 'graduated') continue;
        const linkedCourse = (s as any).courseId ? courseById.get(String((s as any).courseId)) : undefined;
        const rawCls = (s as any).className || (s as any).gradeLevel || s.metadata?.gradeLevel || linkedCourse?.name || '';
        const clean = String(rawCls).trim();
        if (clean && clean.toLowerCase() !== 'unassigned' && !realClassSet.has(clean.toLowerCase())) {
            realClassSet.set(clean.toLowerCase(), clean);
        }
    }

    // If the institution has REAL grades/classes, build progression strictly from them
    if (realClassSet.size > 0) {
        const ordered = Array.from(realClassSet.values()).sort((a, b) => {
            const diff = getClassSortWeight(a) - getClassSortWeight(b);
            return diff !== 0 ? diff : a.localeCompare(b, undefined, { numeric: true });
        });

        const progressionMap: Record<string, string> = {};
        for (let i = 0; i < ordered.length; i++) {
            const cls = ordered[i];
            const lower = cls.toLowerCase();
            const stdNext = STANDARD_PROGRESSION_LOOKUP[lower];

            // 1. If standard next exists in THIS institution's real classes, use its exact casing
            if (stdNext && stdNext !== 'Graduated' && realClassSet.has(stdNext.toLowerCase())) {
                progressionMap[cls] = realClassSet.get(stdNext.toLowerCase())!;
                continue;
            }

            // 2. If it is the highest/final class in this institution (or explicitly Form 4 / Grade 12), mark Graduated
            if (i === ordered.length - 1 || stdNext === 'Graduated') {
                progressionMap[cls] = 'Graduated';
                continue;
            }

            // 3. Otherwise advance to the next real class in this institution's ordered sequence
            progressionMap[cls] = ordered[i + 1];
        }
        return progressionMap;
    }

    // Fallback ONLY when the institution has zero courses and zero students with classes
    return {
        'Playgroup': 'PP1',
        'PP1': 'PP2',
        'PP2': 'Grade 1',
        'Grade 1': 'Grade 2',
        'Grade 2': 'Grade 3',
        'Grade 3': 'Grade 4',
        'Grade 4': 'Grade 5',
        'Grade 5': 'Grade 6',
        'Grade 6': 'Grade 7',
        'Grade 7': 'Grade 8',
        'Grade 8': 'Grade 9',
        'Grade 9': 'Graduated',
        'Form 1': 'Form 2',
        'Form 2': 'Form 3',
        'Form 3': 'Form 4',
        'Form 4': 'Graduated',
    };
};

/**
 * Batch executes student promotion and carries forward opening financial balances.
 */
export const executeBatchStudentPromotion = async (
    candidates: PromotionCandidate[],
    fromAcademicYear: AcademicYear,
    toAcademicYearName: string,
    toStartDate: string,
    toEndDate: string,
    promotedByUserId: string,
    institutionId: string,
    options?: BatchPromotionOptions
): Promise<{ success: boolean; count: number; newAcademicYearId: string }> => {
    const nowIso = new Date().toISOString();
    const newAcademicYearId = `ay_${Date.now()}`;
    const currentYearStr = String(new Date().getFullYear());
    const targetCalYear = options?.targetCalendarYear || (toStartDate ? toStartDate.slice(0, 4) : String(new Date().getFullYear() + 1));
    const shouldRollBalances = options?.rollOverCalendarBalances !== false;
    const coursesList = options?.courses || [];

    const resolveTargetCourseAndLevel = (targetClass: string, targetStream: string) => {
        const clsNorm = String(targetClass || '').trim().toLowerCase();
        if (!clsNorm) return { courseId: undefined, courseLevelId: undefined };

        const matchedCourse = coursesList.find(c => {
            const cName = String(c.name || '').trim().toLowerCase();
            const cShort = String(c.shortName || '').trim().toLowerCase();
            return cName === clsNorm || (cShort && cShort === clsNorm);
        });

        if (!matchedCourse) return { courseId: undefined, courseLevelId: undefined };

        const levels = matchedCourse.levels || [];
        const streamNorm = String(targetStream || '').trim().toLowerCase();
        const matchedLevel =
            (streamNorm
                ? levels.find(l => String(l.name || '').trim().toLowerCase() === streamNorm)
                : undefined) ||
            (levels.length === 1 ? levels[0] : undefined);

        return {
            courseId: matchedCourse.id,
            courseLevelId: matchedLevel?.id,
        };
    };

    // 1. Save or Create the New Academic Year
    const newAcademicYear: AcademicYear = {
        id: newAcademicYearId,
        name: toAcademicYearName,
        startDate: toStartDate,
        endDate: toEndDate,
        institutionId: institutionId,
        status: 'active',
        isConcluded: false
    };

    await apiService.saveModuleRecord('academic_years', newAcademicYear);

    // 2. Mark previous Academic Year as concluded
    if (fromAcademicYear?.id) {
        await apiService.updateModuleRecord('academic_years', fromAcademicYear.id, {
            status: 'inactive',
            isConcluded: true
        });
    }

    // 3. Process candidate promotions & calendar balance carry-forwards (without overwriting audit FY balances)
    let processedCount = 0;

    for (const candidate of candidates) {
        const student = candidate.student;
        const targetClass = candidate.targetClass;
        const targetStream = candidate.targetStream || candidate.currentStream;

        // Calculate opening balance carry-forward
        const carriedBalance = Math.round(candidate.closingBalance || 0);

        // Create promotion ledger entry
        const record: StudentPromotionRecord = {
            id: `prom_${student.id}_${Date.now()}`,
            institutionId,
            studentId: student.id,
            fromAcademicYearId: fromAcademicYear.id,
            toAcademicYearId: newAcademicYearId,
            fromClass: candidate.currentClass,
            toClass: targetClass,
            fromStream: candidate.currentStream,
            toStream: targetStream,
            action: candidate.action,
            closingBalance: carriedBalance,
            carriedOpeningBalance: shouldRollBalances ? carriedBalance : 0,
            promotedBy: promotedByUserId,
            promotedAt: nowIso,
            metadata: {
                notes: candidate.notes || '',
                studentName: student.name,
                admNo: (student as any).admissionNumber || student.staffId || '',
                targetCalendarYear: targetCalYear,
                rollOverCalendarBalances: shouldRollBalances,
            }
        };

        await apiService.saveModuleRecord('student_promotion_history', record);

        // Update Student User profile
        const isGraduated = candidate.action === 'graduated';
        const isWithdrawn = candidate.action === 'withdrawn';

        const existingByYear: Record<string, number> = {
            ...(student.metadata?.openingBalancesByYear || student.metadata?.opening_balances_by_year || {}),
        };

        const updatedMetadata: Record<string, any> = {
            ...(student.metadata || {}),
            gradeLevel: targetClass,
            stream: targetStream,
            academicYearId: newAcademicYearId,
            previousClass: candidate.currentClass,
            lastPromotedAt: nowIso,
            lastPromotionAction: candidate.action,
        };

        if (shouldRollBalances) {
            existingByYear[targetCalYear] = carriedBalance;
            updatedMetadata.openingBalancesByYear = existingByYear;
            updatedMetadata.opening_balances_by_year = existingByYear;

            const shouldSyncLegacy =
                targetCalYear === currentYearStr ||
                (existingByYear[currentYearStr] === undefined &&
                    !student.metadata?.openingBalanceYear &&
                    !student.metadata?.opening_balance_year);

            if (shouldSyncLegacy) {
                const syncedLegacyBal =
                    existingByYear[currentYearStr] !== undefined
                        ? existingByYear[currentYearStr]
                        : carriedBalance;
                const syncedLegacyYear = existingByYear[currentYearStr] !== undefined ? currentYearStr : targetCalYear;
                updatedMetadata.openingBalanceYear = syncedLegacyYear;
                updatedMetadata.opening_balance_year = syncedLegacyYear;
                updatedMetadata.openingBalance = syncedLegacyBal;
                updatedMetadata.opening_balance = syncedLegacyBal;
            }
        }

        const userUpdatePayload: Record<string, any> = {
            gradeLevel: targetClass,
            className: targetClass,
            stream: targetStream,
            status: isGraduated ? 'graduated' : isWithdrawn ? 'inactive' : 'active',
            metadata: updatedMetadata
        };

        if (!isGraduated && !isWithdrawn) {
            const resolved = resolveTargetCourseAndLevel(targetClass, targetStream);
            const nextCourseId = candidate.targetCourseId || resolved.courseId;
            const nextLevelId = candidate.targetCourseLevelId || resolved.courseLevelId;
            if (nextCourseId) userUpdatePayload.courseId = nextCourseId;
            if (nextLevelId) userUpdatePayload.courseLevelId = nextLevelId;
        }

        await apiService.updateModuleRecord('users', student.id, userUpdatePayload);

        processedCount++;
    }

    return { success: true, count: processedCount, newAcademicYearId };
};
