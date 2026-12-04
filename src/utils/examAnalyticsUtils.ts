/**
 * Pure Exam Analytics, User Classification, Subject Key Canonicalization, and CSV Helpers
 */

export interface ExamGradeInfo {
    grade: string;
    points: number;
    comment: string;
}

/**
 * Strictly identify staff/teachers/admins/parents across all schema variations.
 */
export const isNonStudentUser = (u: any): boolean => {
    if (!u) return false;
    const r = String(u.role || u.userType || u.type || '').toLowerCase().trim();
    const nonStudentRoles = [
        'teacher', 'lecturer', 'instructor', 'tutor', 'trainer',
        'admin', 'super_admin', 'superadmin', 'super-admin', 'institution_admin', 'system_admin',
        'staff', 'support_staff', 'support',
        'principal', 'deputy_principal', 'headmaster', 'headmistress', 'dean', 'director',
        'accountant', 'bursar', 'finance_officer', 'cashier',
        'librarian', 'driver', 'security', 'nurse', 'cook', 'janitor', 'boarding_master', 'matron',
        'parent', 'guardian', 'vendor', 'contractor',
    ];
    if (nonStudentRoles.includes(r)) return true;

    if (Array.isArray(u.roles)) {
        const hasStaffRole = u.roles.some((role: any) => nonStudentRoles.includes(String(role).toLowerCase().trim()));
        const hasStudentRole = u.roles.some((role: any) => ['student', 'learner', 'pupil'].includes(String(role).toLowerCase().trim()));
        if (hasStaffRole && !hasStudentRole) return true;
    }

    if (u.tscNumber || u.tsc_number || u.staffNumber || u.staff_number || u.employeeNumber || u.employee_number || u.payrollNumber) {
        return true;
    }
    if (u.isTeacher || u.isStaff || u.is_staff || u.is_teacher) {
        return true;
    }
    if (u.designation || u.department || u.qualifications) {
        if (r !== 'student' && r !== 'learner' && r !== 'pupil') {
            return true;
        }
    }

    return false;
};

/**
 * Strictly identify genuine students, excluding all teachers and staff.
 */
export const isStudentUser = (u: any): boolean => {
    if (!u) return false;
    if (isNonStudentUser(u)) return false;

    const r = String(u.role || u.userType || u.type || u.enrollmentType || '').toLowerCase().trim();
    if (r === 'student' || r === 'learner' || r === 'pupil' || r === 'student_enrollment') return true;
    if (Array.isArray(u.roles) && u.roles.some((role: any) => ['student', 'learner', 'pupil'].includes(String(role).toLowerCase().trim()))) return true;

    const adm = u.admissionNumber || u.admission_number || u.admNo || u.registrationNo || u.regNo || u.metadata?.admissionNumber;
    if (adm && typeof adm === 'string') {
        const cleanAdm = adm.trim().toLowerCase();
        if (
            cleanAdm &&
            !cleanAdm.startsWith('usr_') &&
            !cleanAdm.startsWith('user_') &&
            !cleanAdm.startsWith('teach_') &&
            !cleanAdm.startsWith('staff_') &&
            !cleanAdm.startsWith('emp_')
        ) {
            return true;
        }
    }

    if ((u.studentClass || u.metadata?.studentClass || u.enrollmentType === 'academic') && !isNonStudentUser(u)) {
        return true;
    }

    return false;
};

/**
 * Computes standard Kenyan CBC rubric or 8-4-4 KCSE 12-point grade info for a numeric percentage score.
 */
export const getExamGradeInfo = (score: number, isPrimaryOrCBC: boolean): ExamGradeInfo => {
    if (isPrimaryOrCBC) {
        if (score >= 80) return { grade: 'EE', points: 4.0, comment: 'Exceeding Expectations' };
        if (score >= 65) return { grade: 'ME', points: 3.0, comment: 'Meeting Expectations' };
        if (score >= 50) return { grade: 'AE', points: 2.0, comment: 'Approaching Expectations' };
        return { grade: 'BE', points: 1.0, comment: 'Below Expectations' };
    }
    if (score >= 80) return { grade: 'A', points: 12.0, comment: 'EXCELLENT' };
    if (score >= 75) return { grade: 'A-', points: 11.0, comment: 'EXCELLENT' };
    if (score >= 70) return { grade: 'B+', points: 10.0, comment: 'VERY GOOD' };
    if (score >= 65) return { grade: 'B', points: 9.0, comment: 'VERY GOOD' };
    if (score >= 60) return { grade: 'B-', points: 8.0, comment: 'GOOD' };
    if (score >= 55) return { grade: 'C+', points: 7.0, comment: 'AVERAGE' };
    if (score >= 50) return { grade: 'C', points: 6.0, comment: 'AVERAGE' };
    if (score >= 45) return { grade: 'C-', points: 5.0, comment: 'AVERAGE' };
    if (score >= 40) return { grade: 'D+', points: 4.0, comment: 'PUT MORE EFFORT' };
    if (score >= 35) return { grade: 'D', points: 3.0, comment: 'POOR' };
    if (score >= 30) return { grade: 'D-', points: 2.0, comment: 'POOR' };
    return { grade: 'E', points: 1.0, comment: 'VERY POOR' };
};

/**
 * Resolves a canonical unique subject identifier for strict deduplication.
 * Checks Creative Arts before CRE so 'creativearts' never falsely matches 'cre'.
 */
export const getCanonicalSubjectKey = (name?: string, code?: string): string => {
    const n = String(name || '').toLowerCase().trim();
    const c = String(code || '').toLowerCase().trim();
    const cleanN = n.replace(/[^a-z0-9]/g, '');
    const cleanC = c.replace(/[^a-z0-9]/g, '');

    if (cleanC.startsWith('math') || cleanC === 'mat' || cleanC === 'mth' || cleanN.includes('math') || cleanN.includes('numeracy')) return 'MATH';
    if (cleanC.startsWith('eng') || cleanN.includes('english') || cleanN.includes('literacy')) return 'ENG';
    if (cleanC.startsWith('kisw') || cleanC === 'kis' || cleanN.includes('kiswahili') || cleanN.includes('insha') || cleanN.includes('lugha')) return 'KISW';
    if (cleanC.startsWith('bio') || cleanN.includes('biology')) return 'BIO';
    if (cleanC.startsWith('chem') || cleanN.includes('chemistry')) return 'CHEM';
    if (cleanC.startsWith('phy') || cleanN.includes('physics')) return 'PHYS';

    // Check Creative Arts / Art / Craft / Music BEFORE CRE so "creative" / "creativearts" never hits CRE
    if (
        cleanC.startsWith('creat') ||
        cleanC === 'art' ||
        cleanC === 'ca' ||
        cleanC === 'cas' ||
        cleanC === 'arts' ||
        cleanN.includes('creative') ||
        cleanN.includes('art') ||
        cleanN.includes('craft') ||
        cleanN.includes('music')
    ) {
        return 'C/A';
    }

    if ((cleanC === 'cre' || (cleanC.startsWith('cre') && !cleanC.startsWith('creat'))) || cleanN.includes('christianreligious') || /\bc\.?r\.?e\.?\b/i.test(n)) {
        return 'CRE';
    }
    if (cleanC === 'ire' || cleanN.includes('islamicreligious') || /\bi\.?r\.?e\.?\b/i.test(n)) {
        return 'IRE';
    }
    if (cleanC === 'hre' || cleanN.includes('hindureligious') || /\bh\.?r\.?e\.?\b/i.test(n)) {
        return 'HRE';
    }

    if (cleanC.startsWith('env') || cleanN.includes('environment')) return 'ENV';
    if (cleanC.startsWith('agri') || cleanC === 'agr' || cleanN.includes('agriculture')) return 'AGR';
    if (cleanC.startsWith('hyg') || cleanN.includes('hygiene') || cleanN.includes('nutri')) return 'HYG';
    if (cleanC.startsWith('soc') || cleanN.includes('socialstudies')) return 'SOC';
    if (cleanC.startsWith('bst') || cleanC === 'bus' || cleanN.includes('business')) return 'BST';
    if (cleanC.startsWith('cmp') || cleanC === 'ict' || cleanC === 'comp' || cleanN.includes('computer')) return 'CMP';
    if (cleanC.startsWith('hist') || cleanN.includes('history')) return 'HIST';
    if (cleanC.startsWith('geo') || cleanN.includes('geography')) return 'GEO';
    if (cleanC.startsWith('hsci') || cleanN.includes('homescience')) return 'H/SCI';

    return cleanC || cleanN;
};

/**
 * Matches a candidate allocation/class key against a selected year group without numeric prefix collisions
 * (e.g., "Grade 10" matches "Grade 10", "Grade 10 East", and "grade10", but NEVER "Grade 1").
 */
export const matchesYearGroupKey = (candidateKey: string, selectedYearGroup: string): boolean => {
    const a = String(candidateKey || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const b = String(selectedYearGroup || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!a || !b) return false;
    if (a === b) return true;

    const aNorm = a.replace(/[^a-z0-9]/g, '');
    const bNorm = b.replace(/[^a-z0-9]/g, '');
    if (aNorm && bNorm && aNorm === bNorm) return true;

    return a.startsWith(`${b} `) || b.startsWith(`${a} `);
};

/**
 * Parses a single CSV line per RFC-4180 using double-quote delimiters only
 * (preserving apostrophes in names such as O'Brien or Abdalla's and handling "" escapes).
 */
export const parseExamCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
};
