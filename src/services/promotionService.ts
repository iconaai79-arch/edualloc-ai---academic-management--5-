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

export type ClassFamily = 'ecde' | 'pp' | 'grade' | 'form' | 'standard' | 'year' | 'other';

export interface ParsedClassLevel {
    raw: string;
    normalized: string;
    family: ClassFamily;
    level: number | null;
    stream: string;
}

const GRADUATION_TARGET_SET = new Set(['graduated', 'alumni', 'graduate', 'completed']);

export const isGraduationTarget = (targetClass: string): boolean =>
    GRADUATION_TARGET_SET.has(String(targetClass || '').trim().toLowerCase());

/**
 * Parses a school class name (including optional streams and trailing year suffixes like "Form 4 B 2026")
 * into its base curriculum family, numeric level, and stream.
 */
export const parseClassLevelInfo = (raw: string): ParsedClassLevel => {
    const clean = String(raw || '').trim();
    // Strip trailing 4-digit academic year suffix (e.g. "Form 4 B 2026" -> "Form 4 B")
    const withoutYear = clean.replace(/\s+(?:19|20)\d{2}\s*$/, '').trim();
    const normalized = withoutYear.toLowerCase().replace(/\s+/g, ' ');

    if (/^(playgroup|daycare|creche)\b/.test(normalized)) {
        return { raw: clean, normalized, family: 'ecde', level: 1, stream: normalized.replace(/^(playgroup|daycare|creche)\s*/, '') };
    }
    if (/^(baby\s*class|kg\s*1)\b/.test(normalized)) {
        return { raw: clean, normalized, family: 'ecde', level: 2, stream: normalized.replace(/^(baby\s*class|kg\s*1)\s*/, '') };
    }
    if (/^(middle\s*class|kg\s*2)\b/.test(normalized)) {
        return { raw: clean, normalized, family: 'ecde', level: 3, stream: normalized.replace(/^(middle\s*class|kg\s*2)\s*/, '') };
    }
    if (/^(top\s*class|kg\s*3)\b/.test(normalized)) {
        return { raw: clean, normalized, family: 'ecde', level: 4, stream: normalized.replace(/^(top\s*class|kg\s*3)\s*/, '') };
    }
    const ppM = normalized.match(/^pp\s*(\d+)(?:\s*(.*))?$/);
    if (ppM) {
        return { raw: clean, normalized, family: 'pp', level: Number(ppM[1]), stream: (ppM[2] || '').trim() };
    }
    const gradeM = normalized.match(/^grade\s*(\d+)(?:\s*(.*))?$/);
    if (gradeM) {
        return { raw: clean, normalized, family: 'grade', level: Number(gradeM[1]), stream: (gradeM[2] || '').trim() };
    }
    const formM = normalized.match(/^form\s*(\d+)(?:\s*(.*))?$/);
    if (formM) {
        return { raw: clean, normalized, family: 'form', level: Number(formM[1]), stream: (formM[2] || '').trim() };
    }
    const stdM = normalized.match(/^(?:std|standard|class)\s*(\d+)(?:\s*(.*))?$/);
    if (stdM) {
        return { raw: clean, normalized, family: 'standard', level: Number(stdM[1]), stream: (stdM[2] || '').trim() };
    }
    const yearM = normalized.match(/^year\s*(\d+)(?:\s*(.*))?$/);
    if (yearM) {
        return { raw: clean, normalized, family: 'year', level: Number(yearM[1]), stream: (yearM[2] || '').trim() };
    }
    return { raw: clean, normalized, family: 'other', level: null, stream: '' };
};

const getClassSortWeight = (name: string): number => {
    const info = parseClassLevelInfo(name);
    if (info.family === 'ecde') return info.level || 1;
    if (info.family === 'pp') return 4 + (info.level || 1);
    if (info.family === 'standard') return 10 + (info.level || 0);
    if (info.family === 'grade') return 10 + (info.level || 0);
    if (info.family === 'form') return 30 + (info.level || 0);
    if (info.family === 'year') return 50 + (info.level || 0);
    return 100;
};

const getStandardNextLabel = (info: ParsedClassLevel): string | null => {
    if (info.family === 'ecde') {
        if (info.level === 1) return 'PP1';
        if (info.level === 2) return 'Middle Class';
        if (info.level === 3) return 'Top Class';
        if (info.level === 4) return 'Grade 1';
    }
    if (info.family === 'pp' && info.level != null) {
        return info.level === 1 ? 'PP2' : info.level === 2 ? 'Grade 1' : `PP${info.level + 1}`;
    }
    if (info.family === 'grade' && info.level != null) {
        return info.level >= 12 ? 'Graduated' : `Grade ${info.level + 1}`;
    }
    if (info.family === 'standard' && info.level != null) {
        return info.level >= 8 ? 'Form 1' : `Standard ${info.level + 1}`;
    }
    if (info.family === 'form' && info.level != null) {
        return info.level >= 4 ? 'Graduated' : `Form ${info.level + 1}`;
    }
    if (info.family === 'year' && info.level != null) {
        return info.level >= 13 ? 'Graduated' : `Year ${info.level + 1}`;
    }
    return null;
};

const getCrossFamilyRank = (info: ParsedClassLevel): number | null => {
    if (info.family === 'ecde' && info.level != null) return info.level; // 1..4
    if (info.family === 'pp' && info.level != null) return 4 + info.level; // 5..6
    if (info.family === 'standard' && info.level != null) return 6 + info.level; // 7..14 (Std 8 = 14)
    if (info.family === 'grade' && info.level != null) return 6 + info.level; // Grade 1=7 .. Grade 12=18
    if (info.family === 'form' && info.level != null) return 14 + info.level; // Form 1=15 .. Form 4=18
    if (info.family === 'year' && info.level != null) return 6 + info.level;
    return null;
};

/**
 * Validates that a promotion target is strictly higher than the source class
 * (prevents promoting e.g. Form 4 B -> Form 4 Y, Form 3 B -> Form 3 G, or backwards).
 */
export const validatePromotionTarget = (
    fromClass: string,
    toClass: string
): { valid: boolean; reason?: string } => {
    const cleanFrom = String(fromClass || '').trim();
    const cleanTo = String(toClass || '').trim();

    if (!cleanTo) {
        return { valid: false, reason: 'Please select a target class or Graduated.' };
    }
    if (isGraduationTarget(cleanTo)) {
        return { valid: true };
    }
    if (cleanFrom.toLowerCase() === cleanTo.toLowerCase()) {
        return { valid: false, reason: `Cannot promote ${cleanFrom} to the same class (${cleanTo}).` };
    }

    const fromInfo = parseClassLevelInfo(cleanFrom);
    const toInfo = parseClassLevelInfo(cleanTo);

    // Same curriculum family (e.g. Form -> Form, Grade -> Grade, PP -> PP)
    if (fromInfo.family !== 'other' && fromInfo.family === toInfo.family && fromInfo.level != null && toInfo.level != null) {
        if (toInfo.level === fromInfo.level) {
            return {
                valid: false,
                reason: `Cannot promote ${cleanFrom} to ${cleanTo} (same class level). Choose a higher class or Graduated.`
            };
        }
        if (toInfo.level < fromInfo.level) {
            return {
                valid: false,
                reason: `Cannot promote ${cleanFrom} backwards to ${cleanTo}.`
            };
        }
        return { valid: true };
    }

    // Known cross-family progression checks (e.g., PP2 -> Grade 1, Std 8 -> Form 1)
    if (fromInfo.family !== 'other' && toInfo.family !== 'other') {
        const fromRank = getCrossFamilyRank(fromInfo);
        const toRank = getCrossFamilyRank(toInfo);
        if (fromRank != null && toRank != null && toRank <= fromRank) {
            return {
                valid: false,
                reason: `Cannot promote ${cleanFrom} to ${cleanTo} (same or lower level). Choose a higher class or Graduated.`
            };
        }
        // Prevent confusing accidental jumps like Grade 10 -> Form 4 or Form 3 -> Grade 12
        if (
            (fromInfo.family === 'grade' && toInfo.family === 'form') ||
            (fromInfo.family === 'form' && toInfo.family === 'grade')
        ) {
            return {
                valid: false,
                reason: `Cannot promote across different tracks (${cleanFrom} → ${cleanTo}).`
            };
        }
    }

    return { valid: true };
};

/**
 * Returns valid dropdown target options for promoting students out of `fromClass`.
 * Never includes same-class, same-level (e.g. Form 4 B -> Form 4 Y), or lower-level classes.
 */
export const getValidPromotionTargetOptions = (
    fromClass: string,
    allClasses: string[] = []
): string[] => {
    const seen = new Set<string>();
    const options: string[] = [];

    const addIfValid = (candidate: string) => {
        const clean = String(candidate || '').trim();
        if (!clean || isGraduationTarget(clean)) return;
        const key = clean.toLowerCase();
        if (seen.has(key)) return;
        if (!validatePromotionTarget(fromClass, clean).valid) return;
        seen.add(key);
        options.push(clean);
    };

    const sortedAll = [...(allClasses || [])].sort((a, b) => {
        const diff = getClassSortWeight(a) - getClassSortWeight(b);
        return diff !== 0 ? diff : a.localeCompare(b, undefined, { numeric: true });
    });

    // Include strictly higher real classes from the institution
    sortedAll.forEach(addIfValid);

    // Also include the standard next level (e.g., Grade 12 for Grade 11, or Form 4 for Form 3)
    const fromInfo = parseClassLevelInfo(fromClass);
    const stdNext = getStandardNextLabel(fromInfo);
    if (stdNext && !isGraduationTarget(stdNext)) {
        addIfValid(stdNext);
    }

    options.push('Graduated');
    options.push('Alumni');
    return options;
};

/**
 * Builds class progression rules from the institution's REAL configured courses/grades
 * and active student classes. Never maps a class to another class of the same level or backwards.
 * Falls back to standard defaults ONLY when no real classes exist.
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

    // If the institution has REAL grades/classes, build progression strictly from higher levels (never same-level!)
    if (realClassSet.size > 0) {
        const ordered = Array.from(realClassSet.values()).sort((a, b) => {
            const diff = getClassSortWeight(a) - getClassSortWeight(b);
            return diff !== 0 ? diff : a.localeCompare(b, undefined, { numeric: true });
        });

        const parsedByClass = new Map<string, ParsedClassLevel>();
        ordered.forEach(c => parsedByClass.set(c, parseClassLevelInfo(c)));

        const progressionMap: Record<string, string> = {};
        for (const cls of ordered) {
            const info = parsedByClass.get(cls)!;
            const stdNext = getStandardNextLabel(info);

            // 1. Explicitly final class (e.g. Form 4, Form 4 B, Form 4 B 2026, Form 4 Y, Grade 12) -> Graduated
            if (stdNext === 'Graduated') {
                progressionMap[cls] = 'Graduated';
                continue;
            }

            // 2. Look for valid strictly-higher real classes in the institution (matching same family when possible)
            const higherReal = ordered.filter(candidate => {
                if (candidate.toLowerCase() === cls.toLowerCase()) return false;
                if (!validatePromotionTarget(cls, candidate).valid) return false;
                const cInfo = parsedByClass.get(candidate)!;
                if (info.family !== 'other') {
                    // Prefer same family for immediate next-level matching
                    if (info.family === cInfo.family && info.level != null && cInfo.level != null) {
                        return cInfo.level === info.level + 1;
                    }
                    // Allow ECDE/PP -> Grade 1, Std 8 -> Form 1
                    if (stdNext && cInfo.normalized === stdNext.toLowerCase()) return true;
                    return false;
                }
                return true;
            });

            if (higherReal.length > 0) {
                // Prefer exact stream match (e.g. Form 3 B -> Form 4 B, Form 3 G -> FORM 4 G)
                if (info.stream) {
                    const streamMatch = higherReal.find(
                        candidate => parsedByClass.get(candidate)?.stream === info.stream
                    );
                    if (streamMatch) {
                        progressionMap[cls] = streamMatch;
                        continue;
                    }
                }
                // Otherwise prefer the plain base class (no stream, e.g. FORM 4)
                const baseMatch = higherReal.find(
                    candidate => !parsedByClass.get(candidate)?.stream
                );
                progressionMap[cls] = baseMatch || higherReal[0];
                continue;
            }

            // 3. No higher real class configured yet for this family — use standard next level (e.g. Grade 11 -> Grade 12)
            if (stdNext) {
                progressionMap[cls] = stdNext;
                continue;
            }

            // 4. Unknown custom class with no valid higher option -> Graduated
            progressionMap[cls] = 'Graduated';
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

    // Detect if this institution's student cohort predominantly uses plain numeric admission numbers (without "ADM-" prefix)
    const cohortAdms = candidates
        .map(c => String((c.student as any).admissionNumber || (c.student as any).admission_number || (c.student as any).metadata?.admissionNumber || '').trim())
        .filter(a => a && a !== '—' && a !== '-');
    const plainNumericCount = cohortAdms.filter(a => /^\d+$/.test(a)).length;
    const cohortUsesPlainNumericAdm = cohortAdms.length >= 10 && plainNumericCount / cohortAdms.length >= 0.7;

    const resolveCleanStudentAdmNo = (s: any): string => {
        const meta = typeof s?.metadata === 'object' && s?.metadata ? s.metadata : {};
        const rawCands = [
            s?.admissionNumber,
            s?.admission_number,
            s?.admNo,
            s?.adm_no,
            meta.admissionNumber,
            meta.admission_number,
            meta.admNo,
            s?.staffId,
        ]
            .map(v => String(v || '').trim())
            .filter(v => v && v !== '—' && v !== '-' && !/^usr_|^user_|^st_|^enr_/i.test(v));

        if (rawCands.length === 0) return '';
        // Prefer any real admission number that does NOT have an auto-generated ADM- prefix
        const nonAdm = rawCands.find(v => !/^ADM-\d+$/i.test(v) && !/^ADM-\d{4}-[A-Za-z0-9]{4}$/i.test(v));
        const chosen = nonAdm || rawCands[0];
        if (cohortUsesPlainNumericAdm) {
            const m = chosen.match(/^ADM-(\d{3,6})$/i);
            if (m) return m[1];
        }
        return chosen;
    };

    // Guardrail: reject any promotion to the same class, same level (e.g. Form 4 B -> Form 4 Y), or lower level
    const invalidPromotions = candidates
        .filter(c => c.action === 'promoted')
        .map(c => ({ c, check: validatePromotionTarget(c.currentClass, c.targetClass) }))
        .filter(x => !x.check.valid);
    if (invalidPromotions.length > 0) {
        const preview = invalidPromotions
            .slice(0, 3)
            .map(x => `${x.c.student.name}: ${x.check.reason}`)
            .join('; ');
        throw new Error(`Invalid promotion target(s) blocked: ${preview}`);
    }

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
        const cleanAdmNo = resolveCleanStudentAdmNo(student);
        const targetUserId = String((student as any).userId || (student as any).user_id || student.id || '').trim();

        // Calculate opening balance carry-forward
        const carriedBalance = Math.round(candidate.closingBalance || 0);

        // Create promotion ledger entry
        const record: StudentPromotionRecord = {
            id: `prom_${targetUserId || student.id}_${Date.now()}`,
            institutionId,
            studentId: targetUserId || student.id,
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
                admNo: cleanAdmNo,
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
            ...(cleanAdmNo ? { admissionNumber: cleanAdmNo } : {}),
            ...(!isGraduated && !isWithdrawn ? { academicYear: targetCalYear, academic_year: targetCalYear } : {}),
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

        let nextCourseId: string | undefined;
        let nextLevelId: string | undefined;
        if (!isGraduated && !isWithdrawn) {
            const resolved = resolveTargetCourseAndLevel(targetClass, targetStream);
            nextCourseId = candidate.targetCourseId || resolved.courseId;
            nextLevelId = candidate.targetCourseLevelId || resolved.courseLevelId;
            if (nextCourseId) userUpdatePayload.courseId = nextCourseId;
            if (nextLevelId) userUpdatePayload.courseLevelId = nextLevelId;
        }

        if (targetUserId && !targetUserId.startsWith('enr_')) {
            await apiService.updateModuleRecord('users', targetUserId, userUpdatePayload);
        }

        // Also keep matching student_enrollments record in sync without mutating or prefixing admission number
        const rawEnrId = (student as any).enrollmentId || (String(student.id || '').startsWith('enr_') ? student.id : `enr_${targetUserId.replace(/^u_/, '')}`);
        if (rawEnrId) {
            const enrPatch: Record<string, any> = {
                status: isGraduated ? 'Graduated' : isWithdrawn ? 'Inactive' : 'Active',
                metadata: updatedMetadata,
                ...(cleanAdmNo ? { admissionNumber: cleanAdmNo } : {}),
                ...(nextCourseId ? { courseId: nextCourseId } : {}),
                ...(nextLevelId ? { classId: nextLevelId } : {}),
            };
            await apiService.updateModuleRecord('student_enrollments', rawEnrId, enrPatch).catch(() => {});
        }

        processedCount++;
    }

    return { success: true, count: processedCount, newAcademicYearId };
};
